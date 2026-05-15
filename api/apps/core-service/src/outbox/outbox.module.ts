import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { OutboxRelayService } from './outbox-relay.service';
import { DatabaseModule } from '@optio/database';

@Module({
  imports: [
    DatabaseModule,
    BullModule.registerQueue({
      name: 'evaluation-queue',
    }),
  ],
  providers: [OutboxRelayService],
})
export class OutboxModule { }
