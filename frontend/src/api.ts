/** Client HTTP minimal : jeton d'accès en mémoire (jamais en localStorage), refresh via cookie httpOnly. */

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

let accessToken: string | null = null;
let refreshInFlight: Promise<AuthUser | null> | null = null;

export type Role = 'ADMIN' | 'EDITOR';
export interface AuthUser {
  id: string;
  email: string;
  role: Role;
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  /** Envoie le jeton d'accès admin et tente un refresh si nécessaire. */
  auth?: boolean;
}

async function rawRequest(path: string, opts: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = { ...opts.headers };
  let body: BodyInit | undefined;
  if (opts.body instanceof FormData) body = opts.body;
  else if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(opts.body);
  }
  if (opts.auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;
  return fetch(`/api${path}`, { method: opts.method ?? 'GET', headers, body, credentials: 'same-origin' });
}

export async function api<T = unknown>(path: string, opts: RequestOptions = {}): Promise<T> {
  let res = await rawRequest(path, opts);
  if (res.status === 401 && opts.auth && (await refreshSession())) {
    res = await rawRequest(path, opts);
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    const message = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new ApiError(res.status, message || 'Une erreur est survenue', data.code);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

interface TokenResponse {
  accessToken: string;
  user: AuthUser;
}

export async function login(email: string, password: string) {
  const data = await api<TokenResponse>('/auth/login', { method: 'POST', body: { email, password } });
  accessToken = data.accessToken;
  return data.user;
}

/** Plusieurs appels simultanés partagent le même refresh (le jeton est à usage unique). */
export function refreshSession(): Promise<AuthUser | null> {
  refreshInFlight ??= rawRequest('/auth/refresh', { method: 'POST' })
    .then(async (res) => {
      if (!res.ok) {
        accessToken = null;
        return null;
      }
      const data = (await res.json()) as TokenResponse;
      accessToken = data.accessToken;
      return data.user;
    })
    .finally(() => {
      refreshInFlight = null;
    });
  return refreshInFlight;
}

export async function logout() {
  await rawRequest('/auth/logout', { method: 'POST' });
  accessToken = null;
}

// ------------------------------------------------------------------ Types partagés

export interface PhotoDto {
  id: string;
  filename: string;
  width: number;
  height: number;
  sortOrder: number;
  thumbUrl: string;
  displayUrl: string;
}

export interface PublicGallerySummary {
  slug: string;
  title: string;
  description: string | null;
  isSensitive: boolean;
  photoCount: number;
  coverUrl: string | null;
}

export interface GalleryDetail {
  slug: string;
  title: string;
  description: string | null;
  isSensitive?: boolean;
  clientName?: string | null;
  expiresAt?: string | null;
  photos: PhotoDto[];
}

export interface MessageDto {
  id: string;
  author: 'PROSPECT' | 'STAFF';
  body: string;
  createdAt: string;
  readAt: string | null;
}
