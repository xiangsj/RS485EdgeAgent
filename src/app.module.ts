import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ModbusController } from './modbus/modbus.controller';
import { ModbusService } from './modbus/modbus.service';

@Module({
  imports: [],
  controllers: [AppController, ModbusController],
  providers: [AppService, ModbusService],
})
export class AppModule {}
