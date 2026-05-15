import { Controller, Post, Res, Body } from '@nestjs/common';
import { Response } from 'express';
import { TransactionsService } from './transactions/transactions.service';
import { IsNumber, IsOptional } from 'class-validator';

class TriggerTransactionsDto {
  @IsNumber()
  @IsOptional()
  count?: number;
}

@Controller('system')
export class SystemController {
  constructor(private readonly transactionsService: TransactionsService) { }

  @Post('stress-test')
  async startStressTest(@Body() dto: TriggerTransactionsDto, @Res() res: Response) {
    const count = dto.count || 1000;

    // Process them asynchronously in the background so we don't block the HTTP response
    setImmediate(async () => {
      for (let i = 0; i < count; i++) {
        try {
          const randomUserId = `stress-client-${Math.floor(Math.random() * 50000)}`;
          const isRefund = Math.random() < 0.3;
          const amount = isRefund
            ? -(Math.floor(Math.random() * 8000) + 1000)
            : Math.floor(Math.random() * 14000) + 1000;

          await this.transactionsService.createTransaction(randomUserId, amount, 'GEL');
        } catch (err) {
          console.error(`Error sending trigger transaction: ${err.message}`);
        }
      }
    });

    return res.status(202).json({ message: `Triggered ${count} transactions` });
  }
}
