import { useEffect, useState } from 'react';
import { api } from './api';

export interface SiteInfo {
  legal: {
    name?: string;
    status?: string;
    siret?: string;
    address?: string;
    email?: string;
    hostName?: string;
    hostAddress?: string;
    hostPhone?: string;
  };
  retention: { conversationMonths: number; galleryDaysAfterExpiry: number };
}

const DEFAULT: SiteInfo = { legal: {}, retention: { conversationMonths: 12, galleryDaysAfterExpiry: 30 } };
let cache: Promise<SiteInfo> | null = null;

/** Chargé une seule fois par visite : ces informations changent rarement. */
export function useSiteInfo(): SiteInfo {
  const [info, setInfo] = useState(DEFAULT);
  useEffect(() => {
    cache ??= api<SiteInfo>('/site-info').catch(() => DEFAULT);
    cache.then(setInfo);
  }, []);
  return info;
}
