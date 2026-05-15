import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { DatabaseModule } from '@optio/database';
import { BullBoardModule } from '@bull-board/nestjs';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { EvaluationProcessor } from './evaluation.processor';
import { SweeperService } from './sweeper.service';

@Module({
  imports: [
    DatabaseModule,
    BullModule.registerQueue({
      name: 'evaluation-queue',
    }),
    BullBoardModule.forFeature({
      name: 'evaluation-queue',
      adapter: BullMQAdapter,
    }),
  ],
  providers: [EvaluationProcessor, SweeperService],
})
export class EvaluationModule { }
