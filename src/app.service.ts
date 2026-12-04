import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getHello(): string {
    return 'Hello World! --- rs485-edge-agent -V0.0.1';
  }
}
