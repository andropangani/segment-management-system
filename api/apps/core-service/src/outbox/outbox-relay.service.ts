import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DatabaseService } from '@optio/database';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { OutboxStatus } from '@prisma/client';

@Injectable()
export class OutboxRelayService {
  private readonly logger = new Logger(OutboxRelayService.name);

  constructor(
    private readonly db: DatabaseService,
    @InjectQueue('evaluation-queue') private readonly evaluationQueue: Queue,
  ) { }

  @Cron('* * * * * *') // Run every second
  async relayOutbox() {
    // 1. Fetch up to 1000 PENDING outbox records per second
    const outboxRecords = await this.db.outbox.findMany({
      where: {
        status: OutboxStatus.PENDING,
      },
      take: 1000,
      orderBy: {
        createdAt: 'asc',
      },
    });

    if (outboxRecords.length === 0) {
      return;
    }

    this.logger.debug(`Relaying ${outboxRecords.length} outbox messages...`);

    // 2. Add them to evaluation-queue and collect their ids
    const jobRecordIds: string[] = [];
    const jobs = outboxRecords.map((record) => {
      jobRecordIds.push(record.id);
      return {
        name: record.type,
        data: record.payload,
      };
    });

    try {
      await this.evaluationQueue.addBulk(jobs);

      // 3. Update records to SENT
      await this.db.outbox.updateMany({
        where: {
          id: { in: jobRecordIds },
        },
        data: {
          status: OutboxStatus.SENT,
        },
      });
      this.logger.debug(`Successfully relayed ${outboxRecords.length} messages.`);
    } catch (error) {
      this.logger.error('Failed to relay outbox messages', error);
    }
  }
}
