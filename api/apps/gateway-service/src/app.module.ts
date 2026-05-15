import { Module } from '@nestjs/common';
import { DatabaseModule } from '@optio/database';
import { WebsocketModule } from './websocket/websocket.module';
import { CascadingModule } from './cascading/cascading.module';

@Module({
  imports: [DatabaseModule, WebsocketModule, CascadingModule],
})
export class AppModule { }
