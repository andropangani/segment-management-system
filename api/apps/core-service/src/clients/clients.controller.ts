import { Controller, Get, Query } from '@nestjs/common';
import { ClientsService } from './clients.service';

@Controller('clients')
export class ClientsController {
  constructor(private readonly clientsService: ClientsService) { }

  @Get('/all')
  async getAllClients(): Promise<any> {
    return await this.clientsService.getAllClients();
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
}
