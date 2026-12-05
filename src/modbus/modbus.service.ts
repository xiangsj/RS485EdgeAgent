import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import ModbusRTU from 'modbus-serial';

export interface ModbusSnapshot {
  gateway: { host: string; port: number };
  unitId: number;
  queueDelayMs: number;
  startAddress: number;
  quantity: number;
  connected: boolean;
  lastReadAt: string | null;
  registers: number[] | null;
  error: string | null;
}

export interface TemperatureWriteResult {
  topic: string;
  messageId: string;
  payload: {
    value: number;
    unitid: string;
    fc: 6;
    address: number;
    quantity: '1';
    messageId: string;
  };
  unitId: number;
  responseBuffer: { address: number; value: number };
  input: {
    topic: string;
    messageId: string;
    payload: TemperatureWriteResult['payload'];
    unitId: number;
    responseBuffer: { address: number; value: number };
  };
  register: number;
  requestedValue: number;
  writtenValue: number;
  readBackValue: number | null;
  verified: boolean;
  verificationError?: string;
  writtenAt: string;
}

export interface TemperatureReadResult {
  register: number;
  value: number;
  readAt: string;
}

@Injectable()
export class ModbusService implements OnModuleInit, OnModuleDestroy {
  private readonly temperatureRegister = 4002;
  private readonly logger = new Logger(ModbusService.name);
  private readonly host = process.env.MB_TCP_HOST ?? '192.168.1.200';
  private readonly port = this.readInteger('MB_TCP_PORT', 505, 1, 65535);
  private readonly unitId = this.readInteger('MB_UNIT_ID', 1, 0, 247);
  private readonly startAddress = this.readInteger(
    'MB_START_ADDRESS',
    0,
    0,
    65535,
  );
  private readonly quantity = this.readInteger('MB_QUANTITY', 7, 1, 125);
  private readonly pollIntervalMs = this.readInteger(
    'MB_POLL_INTERVAL_MS',
    2000,
    250,
    3600000,
  );
  private readonly timeoutMs = this.readInteger(
    'MB_TIMEOUT_MS',
    3000,
    100,
    60000,
  );
  private readonly queueDelayMs = this.readInteger(
    'MB_QUEUE_DELAY_MS',
    300,
    0,
    60000,
  );

  private client?: ModbusRTU;
  private pollTimer?: NodeJS.Timeout;
  private currentPoll?: Promise<void>;
  private operationQueue: Promise<unknown> = Promise.resolve();
  private lastRequestFinishedAt = 0;
  private snapshot: ModbusSnapshot = {
    gateway: { host: this.host, port: this.port },
    unitId: this.unitId,
    queueDelayMs: this.queueDelayMs,
    startAddress: this.startAddress,
    quantity: this.quantity,
    connected: false,
    lastReadAt: null,
    registers: null,
    error: null,
  };

  onModuleInit(): void {
    // Start one read immediately, then continue polling in the background.
    void this.poll();
    this.pollTimer = setInterval(() => void this.poll(), this.pollIntervalMs);
    this.pollTimer.unref();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.pollTimer) clearInterval(this.pollTimer);
    await this.closeClient();
  }

  getSnapshot(): ModbusSnapshot {
    return {
      ...this.snapshot,
      registers: this.snapshot.registers?.slice() ?? null,
    };
  }

  async readNow(): Promise<ModbusSnapshot> {
    await this.poll();
    return this.getSnapshot();
  }

  async setTemperature(value: unknown): Promise<TemperatureWriteResult> {
    if (
      typeof value !== 'number' ||
      !Number.isInteger(value) ||
      value < 16 ||
      value > 30
    ) {
      throw new BadRequestException(
        'temperature must be an integer from 16 to 30',
      );
    }

    return this.enqueue(async () => {
      try {
        const client = await this.getClient();
        const writeResult = await this.sendModbusRequest(() =>
          client.writeRegister(this.temperatureRegister, value),
        );
        const topic = `modbus/temperature/${this.temperatureRegister}`;
        const messageId = randomBytes(12).toString('hex');
        const payload: TemperatureWriteResult['payload'] = {
          value: writeResult.value,
          unitid: String(this.unitId),
          fc: 6,
          address: this.temperatureRegister,
          quantity: '1',
          messageId,
        };
        const result: TemperatureWriteResult = {
          topic,
          messageId,
          payload,
          unitId: this.unitId,
          responseBuffer: {
            address: this.temperatureRegister,
            value: writeResult.value,
          },
          input: {
            topic,
            messageId,
            payload,
            unitId: this.unitId,
            responseBuffer: {
              address: this.temperatureRegister,
              value: writeResult.value,
            },
          },
          register: this.temperatureRegister,
          requestedValue: value,
          writtenValue: writeResult.value,
          readBackValue: null,
          verified: false,
          writtenAt: new Date().toISOString(),
        };

        this.logger.log(
          `Temperature register ${this.temperatureRegister} write acknowledged with value ${writeResult.value}`,
        );
        return result;
      } catch (error) {
        if (error instanceof BadGatewayException) throw error;
        const message = this.errorMessage(error);
        const diagnostic = error as Error & {
          modbusRequest?: number[];
          modbusResponses?: number[][];
        };
        this.snapshot = { ...this.snapshot, connected: false, error: message };
        if (diagnostic.modbusRequest || diagnostic.modbusResponses) {
          this.logger.error(
            `Modbus write frames: ${JSON.stringify({ request: diagnostic.modbusRequest, responses: diagnostic.modbusResponses })}`,
          );
        }
        await this.closeClient();
        throw new BadGatewayException({
          message: `Modbus temperature write failed: ${message}`,
          modbusRequest: diagnostic.modbusRequest,
          modbusResponses: diagnostic.modbusResponses,
        });
      }
    });
  }

  async readTemperature(): Promise<TemperatureReadResult> {
    return this.enqueue(async () => {
      try {
        const client = await this.getClient();
        const result = await this.sendModbusRequest(() =>
          client.readHoldingRegisters(this.temperatureRegister, 1),
        );
        return {
          register: this.temperatureRegister,
          value: result.data[0],
          readAt: new Date().toISOString(),
        };
      } catch (error) {
        const message = this.errorMessage(error);
        const diagnostic = error as Error & {
          modbusRequest?: number[];
          modbusResponses?: number[][];
        };
        this.snapshot = { ...this.snapshot, connected: false, error: message };
        await this.closeClient();
        throw new BadGatewayException({
          message: `Modbus temperature read failed: ${message}`,
          modbusRequest: diagnostic.modbusRequest,
          modbusResponses: diagnostic.modbusResponses,
        });
      }
    });
  }

  private poll(): Promise<void> {
    if (this.currentPoll) return this.currentPoll;
    this.currentPoll = this.enqueue(() => this.performPoll()).finally(() => {
      this.currentPoll = undefined;
    });
    return this.currentPoll;
  }

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.operationQueue.then(operation, operation);
    this.operationQueue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  private async sendModbusRequest<T>(request: () => Promise<T>): Promise<T> {
    const waitMs = Math.max(
      0,
      this.lastRequestFinishedAt + this.queueDelayMs - Date.now(),
    );
    if (waitMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }

    try {
      return await request();
    } finally {
      this.lastRequestFinishedAt = Date.now();
    }
  }

  private async performPoll(): Promise<void> {
    try {
      const client = await this.getClient();
      const result = await this.sendModbusRequest(() =>
        client.readHoldingRegisters(this.startAddress, this.quantity),
      );
      this.snapshot = {
        ...this.snapshot,
        connected: true,
        lastReadAt: new Date().toISOString(),
        registers: result.data,
        error: null,
      };
    } catch (error) {
      const message = this.errorMessage(error);
      this.snapshot = { ...this.snapshot, connected: false, error: message };
      this.logger.warn(`Modbus read failed: ${message}`);
      await this.closeClient();
    }
  }

  private async getClient(): Promise<ModbusRTU> {
    if (this.client?.isOpen) return this.client;

    const client = new ModbusRTU();
    client.setTimeout(this.timeoutMs);
    (client as ModbusRTU & { isDebugEnabled: boolean }).isDebugEnabled =
      process.env.MB_CAPTURE_FRAMES === 'true';
    await client.connectTCP(this.host, { port: this.port });
    client.setID(this.unitId);
    client.on('close', () => {
      if (this.client === client) {
        this.snapshot = { ...this.snapshot, connected: false };
      }
    });
    this.client = client;
    this.logger.log(
      `Connected to Modbus TCP gateway ${this.host}:${this.port}`,
    );
    return client;
  }

  private async closeClient(): Promise<void> {
    const client = this.client;
    this.client = undefined;
    if (!client?.isOpen) return;

    await new Promise<void>((resolve) => {
      client.close(() => resolve());
    });
  }

  private readInteger(
    name: string,
    fallback: number,
    min: number,
    max: number,
  ): number {
    const raw = process.env[name];
    if (raw === undefined || raw === '') return fallback;
    const value = Number(raw);
    if (!Number.isInteger(value) || value < min || value > max) {
      throw new Error(`${name} must be an integer from ${min} to ${max}`);
    }
    return value;
  }

  private errorMessage(error: unknown): string {
    if (error instanceof Error) return error.message;
    if (typeof error === 'string') return error;
    try {
      return JSON.stringify(error);
    } catch {
      return String(error);
    }
  }
}
