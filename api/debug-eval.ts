import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  const c = await prisma.client.findFirst({ include: { stats: true, memberships: { include: { segment: true } } }});
  console.log('Client:', JSON.stringify(c, null, 2));

  const s = await prisma.segment.findMany({ include: { rules: true }});
  console.log('Segments:', JSON.stringify(s, null, 2));
}
main().finally(() => prisma.$disconnect());
