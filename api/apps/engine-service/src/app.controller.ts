import { Controller, Logger } from '@nestjs/common';
import { EventPattern, Payload } from '@nestjs/microservices';

@Controller()
export class AppController {
  private readonly logger = new Logger(AppController.name);

  @EventPattern('health_check')
  handleHealthCheck(@Payload() data: any) {
    this.logger.log(`Received health check ping from core via Redis: ${JSON.stringify(data)}`);
  }
}
