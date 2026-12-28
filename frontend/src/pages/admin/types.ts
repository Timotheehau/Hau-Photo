import type { PhotoDto } from '../../api';

export interface AdminGallery {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  visibility: 'PUBLIC' | 'PRIVATE';
  isSensitive: boolean;
  hasPassword: boolean;
  clientName: string | null;
  clientEmail: string | null;
  expiresAt: string | null;
  firstOpenedAt: string | null;
  lastOpenedAt: string | null;
  accessSentAt: string | null;
  sortOrder: number;
  photoCount?: number;
  photos?: PhotoDto[];
}
