import { Module } from '@nestjs/common';
import { ClientsModule as MicroservicesClientsModule, Transport } from '@nestjs/microservices';
import { DatabaseModule } from '@optio/database';
import { ScheduleModule } from '@nestjs/schedule';
import { BullModule } from '@nestjs/bullmq';
import { ClientsModule } from './clients/clients.module';
import { SegmentsModule } from './segments/segments.module';
import { AppController } from './app.controller';
import { OutboxModule } from './outbox/outbox.module';
import { TransactionsModule } from './transactions/transactions.module';
import { SystemController } from './system.controller';

@Module({
  imports: [
    DatabaseModule,
    ScheduleModule.forRoot(),
    BullModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379', 10),
      },
    }),
    ClientsModule,
    SegmentsModule,
    OutboxModule,
    TransactionsModule,
    MicroservicesClientsModule.register([
      {
        name: 'ENGINE_SERVICE',
        transport: Transport.REDIS,
        options: {
          host: process.env.REDIS_HOST || 'localhost',
          port: parseInt(process.env.REDIS_PORT || '6379', 10),
        },
      },
    ]),
  ],
  controllers: [AppController, SystemController],
})
export class AppModule { }
