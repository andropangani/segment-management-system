import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { DatabaseService, OUTBOX_EVENT_TYPE } from '@optio/database';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { RuleField } from '@prisma/client';

@Injectable()
export class SweeperService {
  private readonly logger = new Logger(SweeperService.name);

  constructor(
    private readonly db: DatabaseService,
    @InjectQueue('evaluation-queue') private readonly evalQueue: Queue,
  ) { }

  // Runs every 5 seconds to accurately check dynamic time-based rules
  @Cron('*/5 * * * * *')
  async sweepTimeBasedRules() {

    // Find all dynamic segments with time-based rules
    const segments = await this.db.segment.findMany({
      where: {
        behavior: 'DYNAMIC',
        rules: {
          some: { field: RuleField.LAST_TRANSACTION_DATE },
        },
      },
      include: { rules: true },
    });

    for (const segment of segments) {
      const timeRule = segment.rules.find((r) => r.field === RuleField.LAST_TRANSACTION_DATE);
      if (!timeRule || !timeRule.value) continue;

      let targetDate: Date;

      // Check if the value is a pure numeric string (e.g., Unix timestamp in milliseconds)
      const numericValue = Number(timeRule.value);
      if (!isNaN(numericValue) && numericValue.toString() === timeRule.value) {
        targetDate = new Date(numericValue);
      } else {
        // Parse it as a raw date string, appending 'Z' to force it to treat the input
        // exactly as standard GMT/UTC time, ignoring any local server timezone shifts.
        const dateString = timeRule.value.endsWith('Z') ? timeRule.value : `${timeRule.value}Z`;
        targetDate = new Date(dateString);
      }

      // If it's an invalid date, skip to prevent crashing
      if (isNaN(targetDate.getTime())) continue;

      // We only fetch clients whose state is OUT OF SYNC with the segment to keep it O(1) performance.

      if (timeRule.operator === 'LT') {
        // Condition: lastTx < targetDate
        // OUT OF SYNC: lastTx < targetDate AND client is NOT in segment
        const clientsToAdd = await this.db.clientStats.findMany({
          where: {
            OR: [
              { lastTransactionDate: { lt: targetDate } },
              { lastTransactionDate: null }
            ],
            client: {
              NOT: { memberships: { some: { segmentId: segment.id } } },
            },
          },
          select: { clientId: true, lastTransactionDate: true },
          take: 500, // Batch limit to prevent memory spikes
        });

        // OUT OF SYNC: lastTx >= targetDate AND client IS in segment
        const clientsToRemove = await this.db.clientStats.findMany({
          where: {
            lastTransactionDate: { gte: targetDate },
            client: {
              memberships: { some: { segmentId: segment.id } },
            },
          },
          select: { clientId: true, lastTransactionDate: true },
          take: 500,
        });

        const clientsToUpdate = [...clientsToAdd, ...clientsToRemove];
        this.enqueueUpdates(clientsToUpdate, segment.id);
      } else if (timeRule.operator === 'GT') {
        // Condition: lastTx > targetDate
        // OUT OF SYNC: lastTx > targetDate AND client is NOT in segment
        const clientsToAdd = await this.db.clientStats.findMany({
          where: {
            lastTransactionDate: { gt: targetDate },
            client: {
              NOT: { memberships: { some: { segmentId: segment.id } } },
            },
          },
          select: { clientId: true },
          take: 500, // Batch limit to prevent memory spikes
        });

        // OUT OF SYNC: lastTx <= targetDate AND client IS in segment
        const clientsToRemove = await this.db.clientStats.findMany({
          where: {
            OR: [
              { lastTransactionDate: { lte: targetDate } },
              { lastTransactionDate: null }
            ],
            client: {
              memberships: { some: { segmentId: segment.id } },
            },
          },
          select: { clientId: true },
          take: 500,
        });


        this.enqueueUpdates([...clientsToAdd, ...clientsToRemove], segment.id);
      }
    }
  }

  private async enqueueUpdates(clients: { clientId: string }[], targetSegmentId: string) {
    if (!clients.length) return;

    this.logger.log(`Sweeper queuing ${clients.length} clients for Segment ID: ${targetSegmentId}`);

    const jobs = clients.map((c) => ({
      name: OUTBOX_EVENT_TYPE.CLIENT_UPDATED,
      data: { clientId: c.clientId, targetSegmentId }
    }));

    await this.evalQueue.addBulk(jobs);
  }
}
