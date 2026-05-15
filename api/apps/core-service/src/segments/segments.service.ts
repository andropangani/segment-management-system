import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { DatabaseService } from '@optio/database';
import { Prisma, SegmentRule } from '@prisma/client';
import { SegmentRuleDto } from './dto/update-rules.dto';
import { CreateSegmentDto } from './dto/create-segment.dto';

@Injectable()
export class SegmentsService {
  constructor(private readonly db: DatabaseService) { }

  async findAllWithCounts() {
    return this.db.segment.findMany({
      include: {
        _count: {
          select: { memberships: true }
        }
      }
    });
  }

  async findOneWithRules(id: string) {
    const segment = await this.db.segment.findUnique({
      where: { id },
      include: {
        rules: true,
        _count: { select: { memberships: true } }
      }
    });
    if (!segment) throw new NotFoundException('Segment not found');
    return segment;
  }

  async createSegment(data: CreateSegmentDto) {
    const { name, type, behavior, rules } = data;

    // Check if segment name already exists
    const existingSegment = await this.db.segment.findUnique({
      where: { name }
    }).catch(() => null);

    if (existingSegment) {
      throw new BadRequestException('Segment with this name already exists');
    }

    // Check if segment type already exists (type is unique)
    const existingType = await this.db.segment.findUnique({
      where: { type }
    }).catch(() => null);

    if (existingType) {
      throw new BadRequestException(`Segment type "${type}" already exists`);
    }

    // Create segment with rules in a transaction
    const segment = await this.db.$transaction(async (tx) => {
      const newSegment = await tx.segment.create({
        data: {
          name,
          type,
          behavior,
          rules: {
            createMany: {
              data: rules.map(r => ({
                field: r.field,
                operator: r.operator,
                value: r.value
              }))
            }
          }
        },
        include: {
          rules: true,
          _count: { select: { memberships: true } }
        }
      });

      return newSegment;
    });

    return segment;
  }

  async updateRules(id: string, rules: SegmentRuleDto[]) {
    // Basic update: delete existing rules and recreate
    await this.db.$transaction([
      this.db.segmentRule.deleteMany({ where: { segmentId: id } }),
      this.db.segmentRule.createMany({
        data: rules.map(r => ({
          segmentId: id,
          field: r.field,
          operator: r.operator,
          value: r.value
        }))
      })
    ]);
    return this.findOneWithRules(id);
  }
}
