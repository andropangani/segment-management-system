import { Controller, Post, Res, Body } from '@nestjs/common';
import { Response } from 'express';
import { TransactionsService } from './transactions/transactions.service';
import { DatabaseService } from '@optio/database';
import { IsNumber, IsOptional } from 'class-validator';

class TriggerTransactionsDto {
  @IsNumber()
  @IsOptional()
  count?: number;
}

@Controller('system')
export class SystemController {
  constructor(
    private readonly transactionsService: TransactionsService,
    private readonly db: DatabaseService,
  ) { }

  @Post('stress-test')
  async startStressTest(@Body() dto: TriggerTransactionsDto, @Res() res: Response) {
    let transactionsCount = dto.count

    // Get all existing clients from the database
    const existingClients = await this.db.client.findMany({
      select: { id: true },
    });

    if (existingClients.length === 0) {
      return res.status(400).json({
        error: 'No clients available for stress testing. Please seed clients first.',
      });
    }

    const clientCount = existingClients.length;
    transactionsCount = transactionsCount < clientCount ? transactionsCount : clientCount;
    // Process them asynchronously in the background so we don't block the HTTP response
    setImmediate(async () => {
      for (let i = 0; i < transactionsCount; i++) {
        try {
          const randomClient = existingClients[Math.floor(Math.random() * transactionsCount)];
          const isRefund = Math.random() < 0.3;
          const amount = isRefund
            ? -(Math.floor(Math.random() * 8000) + 1000)
            : Math.floor(Math.random() * 14000) + 1000;

          await this.transactionsService.createTransaction(randomClient.id, amount, 'GEL');
        } catch (err) {
          console.error(`Error sending trigger transaction: ${err.message}`);
        }
      }
    });

    return res.status(202).json({
      message: `Triggered ${transactionsCount} transactions using ${clientCount} existing clients`
    });
  }
}
