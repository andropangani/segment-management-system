import { PrismaClient, SegmentBehavior, RuleField, RuleOperator, SegmentType } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const now = new Date();
  const riskGroupTime = new Date(now.getTime() + 10 * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    // 1. Create a Test Client
    const client = await tx.client.create({
      data: {
        id: 'test-client-001',
        name: 'Andro Pangani', //
      },
    });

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
        parentSegmentId: segmentA.id, // ACTIVE is the parent/prerequisite
        childSegmentId: segmentB.id,  // VIP is the child/dependent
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

    console.log('Seed completed: Client, Segments, Rules, and Dependencies created.');
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
