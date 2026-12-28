import { Module } from '@nestjs/common';
import { AdminClientAccessController, ClientAccessController } from './client-access.controller';
import { ClientAccessService } from './client-access.service';

@Module({
  controllers: [ClientAccessController, AdminClientAccessController],
  providers: [ClientAccessService],
})
export class ClientAccessModule {}
