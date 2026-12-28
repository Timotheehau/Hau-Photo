import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class RequestLoginLinkDto {
  @IsEmail()
  @MaxLength(254)
  email: string;
}

export class ClientLoginDto {
  @IsString()
  @MinLength(20)
  @MaxLength(128)
  token: string;
}
