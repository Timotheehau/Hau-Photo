import { ConversationStatus } from '@prisma/client';
import { Equals, IsEmail, IsEnum, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateConversationDto {
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @IsEmail()
  @MaxLength(254)
  email: string;

  @IsString()
  @MinLength(2)
  @MaxLength(150)
  subject: string;

  @IsString()
  @MinLength(2)
  @MaxLength(5000)
  message: string;

  /** Consentement explicite au traitement des données (RGPD art. 6-1-a). */
  @Equals(true, { message: 'Le consentement est requis pour envoyer un message' })
  consent: boolean;

  /** Champ piège anti-spam : invisible pour un humain, doit rester vide. */
  @IsString()
  @MaxLength(0, { message: 'Requête refusée' })
  website = '';
}

export class PostMessageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  body: string;
}

export class UpdateConversationDto {
  @IsEnum(ConversationStatus)
  status: ConversationStatus;
}
