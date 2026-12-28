import { GalleryVisibility } from '@prisma/client';
import { PartialType } from '@nestjs/mapped-types';
import {
  IsBoolean,
  IsDateString,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateGalleryDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  title: string;

  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { message: 'slug : minuscules, chiffres et tirets uniquement' })
  @MaxLength(80)
  slug: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsEnum(GalleryVisibility)
  visibility: GalleryVisibility;

  @IsOptional()
  @IsBoolean()
  isSensitive?: boolean;

  /** Facultatif : protection supplémentaire d'une galerie client (accès principal : lien e-mail). */
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password?: string;

  @IsOptional()
  @IsBoolean()
  removePassword?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  clientName?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  clientEmail?: string;

  @IsOptional()
  @IsDateString()
  expiresAt?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class UpdateGalleryDto extends PartialType(CreateGalleryDto) {}

export class UnlockGalleryDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password: string;
}

export class ReorderPhotosDto {
  @IsString({ each: true })
  photoIds: string[];
}
