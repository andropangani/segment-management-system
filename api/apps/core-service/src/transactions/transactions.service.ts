import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService, OUTBOX_EVENT_TYPE } from '@optio/database';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class TransactionsService {
  constructor(
    private readonly db: DatabaseService,
    @InjectQueue('evaluation-queue') private readonly evaluationQueue: Queue,
  ) { }

  async createTransaction(clientId: string, amount: number, currency: string = 'GEL') {
    // Check if client exists
    const client = await this.db.client.findUnique({
      where: { id: clientId },
    });

    if (!client) {
      throw new NotFoundException(`Client with ID ${clientId} not found`);
    }

    await this.db.$transaction(async (prisma) => {
      // 1. Create Transaction record
      await prisma.transaction.create({
        data: {
          clientId,
          amount,
          currency,
        },
      });

      // 2. Upsert ClientStats
      await prisma.clientStats.upsert({
        where: { clientId },
        create: {
          clientId,
          totalSpent: amount,
          transactionCount: 1,
          lastTransactionDate: new Date(),
        },
        update: {
          totalSpent: { increment: amount },
          transactionCount: { increment: 1 },
          lastTransactionDate: new Date(),
        },
      });

      // 3. Create an Outbox entry for evaluation
      await prisma.outbox.create({
        data: {
          type: OUTBOX_EVENT_TYPE.TRANSACTION_RECEIVED,
          payload: { clientId, amount, currency, timestamp: new Date() },
          status: 'PENDING',
        },

      });


      return { success: true, message: 'Transaction processed and client queued for evaluation' };
    });
  }

}
