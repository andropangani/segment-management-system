import { Controller, Get, Query, Param, Post } from '@nestjs/common';
import { ClientsService } from './clients.service';

@Controller('clients')
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) { }

  @Get('/all')
  async getAllClients(): Promise<any> {
    return await this.clientsService.getAllClients();
  }

  @Get('/search')
  async searchClients(
    @Query('query') query: string = '',
    @Query('page') page: string = '1',
    @Query('pageSize') pageSize: string = '20',
  ): Promise<any> {
    if (!query.trim()) {
      return [];
    }
    return await this.clientsService.searchClients(
      query,
      Math.max(1, parseInt(page, 10)),
      Math.max(1, parseInt(pageSize, 10)),
    );
  }

  @Get('/:id')
  async getClientWithMemberships(
    @Param('id') id: string,
  ): Promise<any> {
    return await this.clientsService.getClientWithMemberships(id);
  }

  @Get()
  async getPaginatedClients(
    @Query('page') page: string = '1',
    @Query('pageSize') pageSize: string = '20',
  ): Promise<any> {
    return await this.clientsService.getPaginatedClients(
      Math.max(1, parseInt(page, 10)),
      Math.max(1, parseInt(pageSize, 10)),
    );
  }

  @Post('seed')
  async seedClients(@Query('count') count: string = '1000'): Promise<any> {
    const numCount = Math.max(1, parseInt(count, 10));
    return await this.clientsService.seedClients(numCount);
  }
}
