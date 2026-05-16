import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '@optio/database';

@Injectable()
export class ClientsService {
  constructor(private readonly db: DatabaseService) { }

  async getAllClients() {
    return this.db.client.findMany();
  }

  async getPaginatedClients(page: number = 1, pageSize: number = 20) {
    const skip = (page - 1) * pageSize;

    // Get total count for pagination
    const totalCount = await this.db.client.count();
    const totalPages = Math.ceil(totalCount / pageSize);

    // Fetch clients with stats joined
    const clients = await this.db.client.findMany({
      skip,
      take: pageSize,
      include: {
        stats: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    return {
      items: clients,
      totalPages,
      currentPage: page,
      pageSize,
      total: totalCount,
    };
  }

  async seedClients(count: number) {
    console.log(`Starting to seed ${count} clients...`);
    const BATCH_SIZE = 5000;
    let seededCount = 0;

    for (let i = 0; i < count; i += BATCH_SIZE) {
      const batchCount = Math.min(BATCH_SIZE, count - i);
      const clients = Array.from({ length: batchCount }).map((_, index) => {
        const clientIndex = seededCount + index;
        return {
          id: `client-seed-${Date.now()}-${clientIndex}`,
          name: `Seed User ${clientIndex}`,
          email: `seed${clientIndex}@test.com`,
        };
      });

      await this.db.client.createMany({
        data: clients,
        skipDuplicates: true,
      });

      seededCount += batchCount;
      console.log(`Successfully inserted ${seededCount}/${count} clients...`);
    }

    return {
      message: `Successfully seeded ${seededCount} clients`,
      count: seededCount,
    };
  }

  async searchClients(query: string, page: number = 1, pageSize: number = 20) {
    const skip = (page - 1) * pageSize;

    const totalCount = await this.db.client.count({
      where: {
        OR: [
          { id: { contains: query, mode: 'insensitive' } },
          { name: { contains: query, mode: 'insensitive' } },
        ],
      },
    });

    const clients = await this.db.client.findMany({
      where: {
        OR: [
          { id: { contains: query, mode: 'insensitive' } },
          { name: { contains: query, mode: 'insensitive' } },
        ],
      },
      include: {
        stats: true,
      },
      skip,
      take: pageSize,
      orderBy: {
        createdAt: 'desc',
      },
    });

    return {
      items: clients,
      totalPages: Math.ceil(totalCount / pageSize),
      currentPage: page,
      pageSize,
      total: totalCount,
    };
  }

  async getClientWithMemberships(clientId: string) {
    const client = await this.db.client.findUnique({
      where: { id: clientId },
      include: {
        stats: true,
        memberships: {
          include: {
            segment: {
              select: {
                id: true,
                name: true,
                type: true,
                behavior: true,
              },
            },
          },
        },
      },
    });

    if (!client) {
      throw new NotFoundException(`Client with ID ${clientId} not found`);
    }

    return client;
  }
}
