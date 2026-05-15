import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting to seed 50,000 clients...');
  
  const BATCH_SIZE = 5000; // Chunk size to avoid Node Out-Of-Memory
  const TOTAL_USERS = 50000;

  for (let i = 0; i < TOTAL_USERS; i += BATCH_SIZE) {
    const clients = Array.from({ length: BATCH_SIZE }).map((_, index) => {
      const clientIndex = i + index;
      return {
        // We give them a predictable ID format so the k6 script can find them randomly
        id: `stress-client-${clientIndex}`,
        name: `Stress User ${clientIndex}`,
        email: `stress${clientIndex}@test.com`,
      };
    });

    await prisma.client.createMany({
      data: clients,
      skipDuplicates: true, // Prevents crashing if you re-run it
    });

    console.log(`Successfully inserted ${i + BATCH_SIZE} clients...`);
  }

  console.log('✅ 50,000 users seeded successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });