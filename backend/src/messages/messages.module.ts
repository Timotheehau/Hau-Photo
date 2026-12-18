import { Module } from '@nestjs/common';
import { AdminConversationsController, ConversationsController } from './messages.controller';
import { MessagesService } from './messages.service';

@Module({
  controllers: [ConversationsController, AdminConversationsController],
  providers: [MessagesService],
})
export class MessagesModule {}
