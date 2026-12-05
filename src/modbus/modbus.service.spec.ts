import { BadGatewayException } from '@nestjs/common';
import ModbusRTU from 'modbus-serial';
import { ModbusService } from './modbus.service';

describe('ModbusService temperature operations', () => {
  let service: ModbusService;

  beforeEach(() => {
    service = new ModbusService();
  });

  afterEach(async () => {
    await service.onModuleDestroy();
    jest.restoreAllMocks();
  });

  it('returns after one acknowledged FC6 write without reading back', async () => {
    const client = {
      writeRegister: jest.fn().mockResolvedValue({ address: 4002, value: 25 }),
      readHoldingRegisters: jest.fn(),
    } as unknown as ModbusRTU;
    jest.spyOn(service as any, 'getClient').mockResolvedValue(client);

    const result = await service.setTemperature(25);

    expect(client.writeRegister).toHaveBeenCalledTimes(1);
    expect(client.writeRegister).toHaveBeenCalledWith(4002, 25);
    expect(client.readHoldingRegisters).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      payload: {
        value: 25,
        unitid: '1',
        fc: 6,
        address: 4002,
        quantity: '1',
      },
      responseBuffer: { address: 4002, value: 25 },
      writtenValue: 25,
      readBackValue: null,
      verified: false,
    });
    expect(result.messageId).toHaveLength(24);
    expect(result.payload.messageId).toBe(result.messageId);
    expect(result).not.toHaveProperty('verificationError');
  });

  it('still fails when the FC6 write is rejected', async () => {
    const client = {
      writeRegister: jest.fn().mockRejectedValue(new Error('write timeout')),
      readHoldingRegisters: jest.fn(),
    } as unknown as ModbusRTU;
    jest.spyOn(service as any, 'getClient').mockResolvedValue(client);

    await expect(service.setTemperature(25)).rejects.toBeInstanceOf(
      BadGatewayException,
    );
    expect(client.writeRegister).toHaveBeenCalledTimes(1);
    expect(client.readHoldingRegisters).not.toHaveBeenCalled();
  });

  it('keeps the independent temperature read endpoint functional', async () => {
    const client = {
      readHoldingRegisters: jest.fn().mockResolvedValue({ data: [22] }),
    } as unknown as ModbusRTU;
    jest.spyOn(service as any, 'getClient').mockResolvedValue(client);

    await expect(service.readTemperature()).resolves.toMatchObject({
      register: 4002,
      value: 22,
    });
    expect(client.readHoldingRegisters).toHaveBeenCalledWith(4002, 1);
  });
});
