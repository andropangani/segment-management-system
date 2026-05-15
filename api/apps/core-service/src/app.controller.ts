import { Controller, Get, Inject } from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';

@Controller('health')
export class AppController {
  constructor(@Inject('ENGINE_SERVICE') private client: ClientProxy) {}

  @Get()
  async checkHealth() {
    this.client.emit('health_check', { message: 'Hello from core-service', timestamp: new Date() });
    return { status: 'ok', message: 'Health check passed and message sent to engine-service.' };
  }
}
