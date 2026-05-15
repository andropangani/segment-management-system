import { Controller, Post, Param, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { TransactionsService } from './transactions.service';
import { IsNumber, IsOptional, IsString } from 'class-validator';

class CreateTransactionDto {
  @IsNumber()
  amount: number;

  @IsString()
  @IsOptional()
  currency?: string;
}

@Controller('clients')
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) { }

  @Post(':id/transactions')
  @HttpCode(HttpStatus.CREATED)
  async createTransaction(
    @Param('id') clientId: string,
    @Body() dto: CreateTransactionDto,
  ) {
    return this.transactionsService.createTransaction(clientId, dto.amount, dto.currency);
  }
}
