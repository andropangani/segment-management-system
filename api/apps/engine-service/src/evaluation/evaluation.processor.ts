import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job, Queue } from 'bullmq';
import { InjectQueue } from '@nestjs/bullmq';
import { DatabaseService } from '@optio/database';
import { ClientEvaluationPayload, ClientUpdatePayload, OutboxStatus } from '@optio/shared';
import { DeltaOperation, RuleField, RuleOperator, SegmentBehavior, SegmentRule, SegmentType, Client, ClientStats, OUTBOX_EVENT_TYPE } from '@prisma/client';
import { Emitter } from '@socket.io/redis-emitter';
import Redis from 'ioredis';

@Processor('evaluation-queue', { concurrency: 50 })
export class EvaluationProcessor extends WorkerHost {
  private readonly logger = new Logger(EvaluationProcessor.name);
  private io: Emitter;

  constructor(
    private readonly db: DatabaseService,
    @InjectQueue('evaluation-queue') private readonly evalQueue: Queue,
  ) {
    super();

    const host = process.env.REDIS_HOST || 'localhost';
    const port = parseInt(process.env.REDIS_PORT || '6379', 10);
    const redisClient = new Redis({ host, port });
    this.io = new Emitter(redisClient);
  }

  async process(job: Job<any, any, string>): Promise<any> {
    if (job.name === OUTBOX_EVENT_TYPE.TRANSACTION_RECEIVED || job.name === OUTBOX_EVENT_TYPE.CLIENT_UPDATED) {
      await this.handleEvaluation(job);
    } else if (job.name === OUTBOX_EVENT_TYPE.SEGMENT_RULES_UPDATED) {
      await this.handleSegmentRulesUpdated(job);
    }
  }

  private async handleSegmentRulesUpdated(job: Job) {
    const { segmentId } = job.data;
    this.logger.log(`[QUEUE] Processing SEGMENT_RULES_UPDATED for segment ${segmentId}...`);

    let lastId: string | undefined = undefined;
    let hasMore = true;

    // We must evaluate ALL clients in the system against the new rules,
    // not just the existing memberships. This ensures new people who now
    // qualify are added, and members who no longer qualify are removed.
    while (hasMore) {
      const clients = await this.db.client.findMany({
        select: { id: true },
        take: 500,
        skip: lastId ? 1 : 0,
        ...(lastId ? { cursor: { id: lastId } } : {}),
        orderBy: { id: 'asc' }
      });

      if (clients.length === 0) {
        hasMore = false;
        break;
      }

      // Add them directly to the BullMQ evaluation queue
      const jobs = clients.map((c) => ({
        name: OUTBOX_EVENT_TYPE.CLIENT_UPDATED,
        data: { clientId: c.id, targetSegmentId: segmentId, timestamp: new Date() }
      }));
      await this.evalQueue.addBulk(jobs);

      lastId = clients[clients.length - 1].id;
    }

    this.logger.log(`[QUEUE] Finished pushing client evaluations for segment ${segmentId}.`);
  }

  async handleEvaluation(job: Job<ClientEvaluationPayload>) {
    const { clientId, targetSegmentId } = job.data;
    // this.logger.debug(`* 1 * -> Starting evaluation for client ${clientId} with target segment ${targetSegmentId || 'ALL'}`);
    const client = await this.db.client.findUnique({
      where: { id: clientId },
      include: { stats: true },
    });

    if (!client) return;

    const currentMemberships = await this.getClientMembershipSet(clientId);

    // If targetSegmentId is provided, we only evaluate that one (Cascade mode)
    // Otherwise, we evaluate all dynamic segments (Initial Trigger mode)
    const segmentsToEvaluate = targetSegmentId
      ? await this.db.segment.findMany({
        where: { id: targetSegmentId, behavior: SegmentBehavior.DYNAMIC },
        include: { rules: true }
      })
      : await this.db.segment.findMany({
        where: { behavior: SegmentBehavior.DYNAMIC },
        include: { rules: true }
      });

    for (const segment of segmentsToEvaluate) {
      const isQualified = this.evaluateRules(client, segment.rules, currentMemberships);
      const isAlreadyMember = currentMemberships.has(segment.type);

      if (isQualified && !isAlreadyMember) {
        await this.updateMembership(client.id, client.name, segment.id, segment.type, DeltaOperation.ADDED);
        // Add to our local set so subsequent segments in THIS loop know about it!
        currentMemberships.add(segment.type);

        // Trigger children because they might now qualify
        await this.triggerCascade(segment.id, clientId);
      } else if (!isQualified && isAlreadyMember) {
        await this.updateMembership(client.id, client.name, segment.id, segment.type, DeltaOperation.REMOVED);
        // Remove from our local set
        currentMemberships.delete(segment.type);

        // Trigger children because they might now fail
        await this.triggerCascade(segment.id, clientId);
      }
    }
  }

  private async updateMembership(clientId: string, clientName: string, segmentId: string, segmentType: SegmentType, operation: DeltaOperation) {
    await this.db.$transaction(async (prisma) => {
      if (operation === DeltaOperation.ADDED) {
        await prisma.segmentMembership.upsert({
          where: {
            clientId_segmentId: { clientId, segmentId },
          },
          create: { clientId, segmentId },
          update: {},
        });
      } else if (operation === DeltaOperation.REMOVED) {
        await prisma.segmentMembership.deleteMany({
          where: { clientId, segmentId },
        });
      }

      await prisma.membershipHistory.create({
        data: {
          clientId,
          segmentId,
          operation,
        },
      });

      await prisma.outbox.create({
        data: {
          type: OUTBOX_EVENT_TYPE.SEGMENT_UPDATED, // e.g., 'SEGMENT_ADDED'
          payload: { clientId, segmentId, timestamp: new Date() },
          status: OutboxStatus.PENDING
        }
      });

    });

    // this.logger.log(`* !!! * client ${clientId} ${operation}`);

    // Also emit broadly to the admin dashboard
    this.io.to(`admin_dashboard`).emit('segment_updated', {
      clientId,
      clientName,
      segmentId,
      segmentType,
      operation,
      timestamp: new Date().toISOString()
    });
  }

  private evaluateRules(
    client: Client & { stats?: ClientStats },
    rules: SegmentRule[],
    memberships: Set<SegmentType>
  ): boolean {
    if (!rules.length || !client) return false;

    return rules.every((rule) => {
      // Type-safe field resolution
      // this.logger.debug(`Evaluating rule for client ${client.id}: Field=${rule.field}, Operator=${rule.operator}, Value=${rule.value}`);
      switch (rule.field) {
        case RuleField.TOTAL_SPENT:
          const totalSpent = client.stats?.totalSpent ? Number(client.stats.totalSpent.toString()) : 0;
          return this.compare(totalSpent, rule.operator, Number(rule.value));

        case RuleField.SEGMENT_TYPE:
          return rule.operator === RuleOperator.IN_SEGMENT
            ? memberships.has(rule.value as SegmentType)
            : false;

        case RuleField.LAST_TRANSACTION_DATE:
          const lastDate = client.stats?.lastTransactionDate;
          const userTime = lastDate ? new Date(lastDate).getTime() : 0;

          let targetTime: number;
          const numericValue = parseInt(rule.value, 10);

          if (!isNaN(numericValue) && numericValue.toString() === rule.value) {
            targetTime = Date.now() + numericValue; // Relative offset (e.g., -30000)
          } else {
            targetTime = new Date(rule.value).getTime(); // Absolute Date string
          }

          return this.compare(userTime, rule.operator, targetTime);

        default:
          return false;
      }
    });
  }

  private compare(actual: any, operator: RuleOperator, target: any): boolean {
    switch (operator) {
      case RuleOperator.GT: return actual > target;
      case RuleOperator.LT: return actual < target;
      case RuleOperator.EQ: return actual === target;
      default: return false;
    }
  }

  private async triggerCascade(segmentId: string, clientId: string) {
    // 1. Find all segments where THIS segment is the PARENT (Downwards)
    const children = await this.db.segmentDependency.findMany({
      where: { parentSegmentId: segmentId },
    });

    const dependencies = [...children];

    for (const dep of dependencies) {
      // Since we only query `children` now where `parentSegmentId === segmentId`,
      // the affected segment we need to evaluate is always the child:
      const nextSegmentId = dep.childSegmentId;

      await this.evalQueue.add(OUTBOX_EVENT_TYPE.CLIENT_UPDATED, {
        clientId,
        targetSegmentId: nextSegmentId
      });
    }

    // this.logger.debug(`Triggered cascade for client ${clientId} due to segment ${segmentId} change. Affected segments: ${dependencies.length}`);
  }

  private async getClientMembershipSet(clientId: string): Promise<Set<SegmentType>> {
    const memberships = await this.db.segmentMembership.findMany({
      where: { clientId },
      include: { segment: true },
    });
    return new Set(memberships.map((m) => m.segment.type));
  }
}