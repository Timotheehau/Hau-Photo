import { Injectable, Logger, NotFoundException, OnApplicationBootstrap } from '@nestjs/common';
import { Role } from '@prisma/client';
import { hashPassword } from '../common/password';
import { config } from '../config';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';

const PUBLIC_FIELDS = { id: true, email: true, role: true, createdAt: true } as const;

@Injectable()
export class UsersService implements OnApplicationBootstrap {
  private readonly logger = new Logger(UsersService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Crée le compte du photographe au premier démarrage (ADMIN_EMAIL / ADMIN_PASSWORD). */
  async onApplicationBootstrap() {
    const { email, password } = config().admin;
    if ((await this.prisma.user.count({ where: { role: Role.ADMIN } })) > 0) return;
    if (!email || !password) {
      this.logger.warn('Aucun administrateur : définissez ADMIN_EMAIL et ADMIN_PASSWORD');
      return;
    }
    if (password.length < 12) throw new Error('ADMIN_PASSWORD doit faire au moins 12 caractères');
    await this.create({ email, password, role: Role.ADMIN });
    this.logger.log('Compte administrateur initial créé');
  }

  findAll() {
    return this.prisma.user.findMany({ select: PUBLIC_FIELDS, orderBy: { createdAt: 'asc' } });
  }

  async findPublicById(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: PUBLIC_FIELDS });
    if (!user) throw new NotFoundException();
    return user;
  }

  async create(dto: CreateUserDto) {
    return this.prisma.user.create({
      data: {
        email: dto.email.toLowerCase(),
        passwordHash: await hashPassword(dto.password),
        role: dto.role,
      },
      select: PUBLIC_FIELDS,
    });
  }

  async remove(id: string) {
    await this.prisma.user.delete({ where: { id } });
  }
}
