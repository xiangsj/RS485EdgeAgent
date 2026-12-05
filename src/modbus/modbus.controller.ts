import { Body, Controller, Get, Post } from '@nestjs/common';
import { ModbusService } from './modbus.service';

@Controller('modbus')
export class ModbusController {
  constructor(private readonly modbusService: ModbusService) {}

  /** Return the most recent background poll result. */
  @Get('status')
  getStatus() {
    return this.modbusService.getSnapshot();
  }

  /** Trigger a fresh read of the configured holding registers. */
  @Post('read')
  readNow() {
    return this.modbusService.readNow();
  }

  /** Write FC6 to the confirmed temperature setpoint register and verify it. */
  @Post('temperature')
  setTemperature(@Body() body: { temperature?: unknown }) {
    return this.modbusService.setTemperature(body?.temperature);
  }

  /** Read the setpoint register without issuing a write. */
  @Get('temperature')
  readTemperature() {
    return this.modbusService.readTemperature();
  }
}
