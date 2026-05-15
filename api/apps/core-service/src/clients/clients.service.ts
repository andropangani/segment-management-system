import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '@optio/database';
import { ClientUpdatePayload, IUpdateClientPayload } from '@optio/shared';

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
}
