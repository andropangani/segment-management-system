import { Controller, Get, Post, Param, Put, Body, UsePipes, ValidationPipe } from '@nestjs/common';
import { SegmentsService } from './segments.service';
import { UpdateRulesDto } from './dto/update-rules.dto';
import { CreateSegmentDto } from './dto/create-segment.dto';

@Controller('segments')
export class SegmentsController {
  constructor(private readonly segmentsService: SegmentsService) { }

  @Get()
  async getAllSegments() {
    return this.segmentsService.findAllWithCounts();
  }

  @Post()
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async createSegment(@Body() data: CreateSegmentDto) {
    return this.segmentsService.createSegment(data);
  }

  @Get(':id')
  async getSegment(@Param('id') id: string) {
    return this.segmentsService.findOneWithRules(id);
  }

  @Put(':id/rules')
  @UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
  async updateSegmentRules(@Param('id') id: string, @Body() data: UpdateRulesDto) {
    return this.segmentsService.updateRules(id, data.rules);
  }

  @Post('seed/initial')
  async seedInitialData() {
    return this.segmentsService.seedInitialSegments();
  }
}
