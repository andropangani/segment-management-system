import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { DatabaseService } from '@optio/database';
import { Prisma, SegmentRule, SegmentBehavior, RuleField, RuleOperator, SegmentType } from '@prisma/client';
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
    await this.db.$transaction(async (tx) => {
      await tx.segmentRule.deleteMany({ where: { segmentId: id } });
      await tx.segmentRule.createMany({
        data: rules.map(r => ({
          segmentId: id,
          field: r.field,
          operator: r.operator,
          value: r.value
        }))
      });

      // Insert EXACTLY ONE EVENT to let the engine evaluate the changes asynchronously
      await tx.outbox.create({
        data: {
          type: 'SEGMENT_RULES_UPDATED',
          payload: { segmentId: id, timestamp: new Date() },
          status: 'PENDING'
        }
      });
    });

    return this.findOneWithRules(id);
  }

  async seedInitialSegments() {
    const now = new Date();
    const riskGroupTime = new Date(now.getTime() + 10 * 60 * 1000);

    const result = await this.db.$transaction(async (tx) => {
      // 1. Create a Test Client
      const client = await tx.client.create({
        data: {
          id: 'test-client-001',
          name: 'Andro Pangani',
        },
      }).catch(() => ({ id: 'test-client-001', name: 'Andro Pangani' })); // Client may already exist

      // 2. Create Segment A (Active) - Requires Transactions in the last 30 days
      const segmentA = await tx.segment.create({
        data: {
          name: 'Active Client',
          type: SegmentType.ACTIVE,
          behavior: SegmentBehavior.DYNAMIC,
          rules: {
            create: [
              {
                field: RuleField.LAST_TRANSACTION_DATE,
                operator: RuleOperator.GT,
                value: now.toISOString(),
              },
            ],
          },
        },
      });

      // 3. Create Segment B (VIP) - Requires > 10000 Total Spent AND membership in Active
      const segmentB = await tx.segment.create({
        data: {
          name: 'Vip Client',
          type: SegmentType.VIP,
          behavior: SegmentBehavior.DYNAMIC,
          rules: {
            create: [
              {
                field: RuleField.TOTAL_SPENT,
                operator: RuleOperator.GT,
                value: '10000',
              },
              {
                field: RuleField.SEGMENT_TYPE,
                operator: RuleOperator.IN_SEGMENT,
                value: SegmentType.ACTIVE,
              },
            ],
          },
        },
      });

      // 4. Create the Dependency Link for the Cascade Trigger
      await tx.segmentDependency.create({
        data: {
          parentSegmentId: segmentA.id,
          childSegmentId: segmentB.id,
        },
      });

      // 5. Create Segment C (Risk Group) - No transactions in the last 30 seconds
      const segmentC = await tx.segment.create({
        data: {
          name: 'Risk Group',
          type: SegmentType.RISK_GROUP,
          behavior: SegmentBehavior.DYNAMIC,
          rules: {
            create: [
              {
                field: RuleField.LAST_TRANSACTION_DATE,
                operator: RuleOperator.LT,
                value: riskGroupTime.toISOString(),
              },
            ],
          },
        },
      });

      return { client, segments: [segmentA, segmentB, segmentC] };
    });

    return {
      message: 'Initial segments seeded successfully',
      data: result,
    };
  }
}
