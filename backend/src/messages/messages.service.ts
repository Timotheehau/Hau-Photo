import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { type Conversation, ConversationStatus, MessageAuthor } from '@prisma/client';
import { config } from '../config';
import { randomToken, sha256 } from '../common/crypto';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateConversationDto } from './dto/messages.dto';

const MESSAGE_FIELDS = { id: true, author: true, body: true, createdAt: true, readAt: true } as const;

@Injectable()
export class MessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  private conversationLink(token: string) {
    // Le jeton est dans le fragment (#) : il n'est jamais envoyé au serveur ni journalisé.
    return `${config().publicUrl}/messages#${token}`;
  }

  // ---------------------------------------------------------------- Côté prospect

  async create(dto: CreateConversationDto) {
    const token = randomToken();
    const conversation = await this.prisma.conversation.create({
      data: {
        accessTokenHash: sha256(token),
        name: dto.name.trim(),
        email: dto.email.toLowerCase(),
        subject: dto.subject.trim(),
        consentAt: new Date(),
        messages: { create: { author: MessageAuthor.PROSPECT, body: dto.message.trim() } },
      },
    });
    const link = this.conversationLink(token);
    await Promise.all([
      this.mail.send(
        conversation.email,
        'Votre message a bien été reçu',
        `Bonjour ${conversation.name},\n\nMerci pour votre message. Vous pourrez lire la réponse et poursuivre l'échange ici :\n${link}\n\nCe lien est personnel : ne le partagez pas.`,
      ),
      this.mail.notifyAdmin(
        `Nouveau message : ${conversation.subject}`,
        `De ${conversation.name} <${conversation.email}>\n\n${dto.message}\n\n${config().publicUrl}/admin/messages`,
      ),
    ]);
    return { id: conversation.id, accessToken: token, link };
  }

  async getForProspect(conversation: Conversation) {
    const messages = await this.prisma.message.findMany({
      where: { conversationId: conversation.id },
      orderBy: { createdAt: 'asc' },
      select: MESSAGE_FIELDS,
    });
    // Les réponses du photographe sont marquées lues par le prospect.
    await this.prisma.message.updateMany({
      where: { conversationId: conversation.id, author: MessageAuthor.STAFF, readAt: null },
      data: { readAt: new Date() },
    });
    return {
      id: conversation.id,
      name: conversation.name,
      subject: conversation.subject,
      status: conversation.status,
      createdAt: conversation.createdAt,
      messages,
    };
  }

  async replyAsProspect(conversation: Conversation, body: string) {
    if (conversation.status === ConversationStatus.CLOSED) {
      throw new BadRequestException('Cette conversation est close');
    }
    const message = await this.addMessage(conversation.id, MessageAuthor.PROSPECT, body);
    await this.mail.notifyAdmin(
      `Nouvelle réponse : ${conversation.subject}`,
      `${conversation.name} a répondu.\n\n${config().publicUrl}/admin/messages`,
    );
    return message;
  }

  /** Droit d'accès / portabilité (RGPD art. 15 et 20). */
  async exportForProspect(conversation: Conversation) {
    const messages = await this.prisma.message.findMany({
      where: { conversationId: conversation.id },
      orderBy: { createdAt: 'asc' },
      select: MESSAGE_FIELDS,
    });
    const { accessTokenHash, ...data } = conversation;
    return { exportedAt: new Date(), conversation: data, messages };
  }

  /** Droit à l'effacement (RGPD art. 17). */
  async eraseForProspect(conversation: Conversation) {
    await this.prisma.conversation.delete({ where: { id: conversation.id } });
  }

  // ---------------------------------------------------------------- Côté photographe

  async adminList() {
    const conversations = await this.prisma.conversation.findMany({
      orderBy: { lastActivityAt: 'desc' },
      select: {
        id: true,
        name: true,
        email: true,
        subject: true,
        status: true,
        lastActivityAt: true,
        createdAt: true,
        _count: { select: { messages: { where: { author: MessageAuthor.PROSPECT, readAt: null } } } },
      },
    });
    return conversations.map(({ _count, ...c }) => ({ ...c, unread: _count.messages }));
  }

  /** Messages de prospects pas encore lus par le photographe (badge de l'interface admin). */
  async unreadCount() {
    const unread = await this.prisma.message.count({ where: { author: MessageAuthor.PROSPECT, readAt: null } });
    return { unread };
  }

  async adminGet(id: string) {
    const conversation = await this.prisma.conversation.findUnique({
      where: { id },
      include: { messages: { orderBy: { createdAt: 'asc' }, select: MESSAGE_FIELDS } },
    });
    if (!conversation) throw new NotFoundException();
    await this.prisma.message.updateMany({
      where: { conversationId: id, author: MessageAuthor.PROSPECT, readAt: null },
      data: { readAt: new Date() },
    });
    const { accessTokenHash, ...data } = conversation;
    return data;
  }

  async replyAsStaff(id: string, body: string) {
    const conversation = await this.prisma.conversation.findUnique({ where: { id } });
    if (!conversation) throw new NotFoundException();
    const message = await this.addMessage(id, MessageAuthor.STAFF, body);
    await this.mail.send(
      conversation.email,
      `Réponse à votre message : ${conversation.subject}`,
      `Bonjour ${conversation.name},\n\nVous avez reçu une réponse. Consultez-la avec le lien personnel reçu lors de votre premier message.`,
    );
    return message;
  }

  setStatus(id: string, status: ConversationStatus) {
    return this.prisma.conversation.update({ where: { id }, data: { status }, select: { id: true, status: true } });
  }

  async remove(id: string) {
    await this.prisma.conversation.delete({ where: { id } });
  }

  private async addMessage(conversationId: string, author: MessageAuthor, body: string) {
    const [message] = await this.prisma.$transaction([
      this.prisma.message.create({
        data: { conversationId, author, body: body.trim() },
        select: MESSAGE_FIELDS,
      }),
      this.prisma.conversation.update({
        where: { id: conversationId },
        data: { lastActivityAt: new Date() },
      }),
    ]);
    return message;
  }
}
