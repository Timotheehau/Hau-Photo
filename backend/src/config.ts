/**
 * Configuration centralisée, validée au démarrage : l'API refuse de démarrer
 * si un secret manque ou est trop faible.
 */
function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variable d'environnement manquante : ${name}`);
  return value;
}

function secret(name: string): string {
  const value = required(name);
  if (value.length < 32) throw new Error(`${name} doit faire au moins 32 caractères`);
  return value;
}

/** Variable facultative : une valeur vide équivaut à une valeur absente. */
function optional(name: string): string | undefined {
  return process.env[name]?.trim() || undefined;
}

function int(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number.parseInt(raw, 10);
  if (Number.isNaN(value)) throw new Error(`${name} doit être un entier`);
  return value;
}

function loadConfig() {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    isProd,
    port: int('PORT', 3000),
    publicUrl: required('PUBLIC_URL').replace(/\/$/, ''),
    jwt: {
      accessSecret: secret('JWT_ACCESS_SECRET'),
      gallerySecret: secret('JWT_GALLERY_SECRET'),
      accessTtlSeconds: 15 * 60,
      refreshTtlDays: 30,
      galleryTtlSeconds: 2 * 60 * 60,
      /** Session client après clic sur un lien e-mail */
      clientSessionDays: int('CLIENT_SESSION_DAYS', 7),
      /** Lien demandé depuis /client */
      loginLinkTtlMinutes: 30,
      /** Lien de l'e-mail "vos photos sont prêtes" */
      invitationTtlDays: 7,
    },
    s3: {
      endpoint: required('S3_ENDPOINT'),
      /** Endpoint vu par le navigateur pour les URLs signées (différent en local avec MinIO) */
      publicEndpoint: process.env.S3_PUBLIC_ENDPOINT || required('S3_ENDPOINT'),
      region: process.env.S3_REGION || 'us-east-1',
      bucket: required('S3_BUCKET'),
      accessKeyId: required('S3_ACCESS_KEY'),
      secretAccessKey: required('S3_SECRET_KEY'),
      forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
      autoCreateBucket: process.env.S3_AUTO_CREATE_BUCKET === 'true',
    },
    admin: {
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    },
    limits: {
      maxPortfolioPhotos: int('MAX_PORTFOLIO_PHOTOS', 50),
      maxUploadBytes: int('MAX_UPLOAD_MB', 40) * 1024 * 1024,
    },
    gdpr: {
      conversationRetentionMonths: int('CONVERSATION_RETENTION_MONTHS', 12),
      galleryPurgeDaysAfterExpiry: int('GALLERY_PURGE_DAYS_AFTER_EXPIRY', 30),
    },
    /** Mentions légales (LCEN) : renseignées dans le .env du serveur, jamais dans le dépôt Git. */
    legal: {
      name: optional('LEGAL_NAME'),
      status: optional('LEGAL_STATUS'),
      siret: optional('LEGAL_SIRET'),
      address: optional('LEGAL_ADDRESS'),
      email: optional('LEGAL_EMAIL'),
      hostName: optional('LEGAL_HOST_NAME'),
      hostAddress: optional('LEGAL_HOST_ADDRESS'),
      hostPhone: optional('LEGAL_HOST_PHONE'),
    },
    mail: {
      host: process.env.SMTP_HOST,
      port: int('SMTP_PORT', 587),
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
      from: process.env.MAIL_FROM,
      adminNotify: process.env.ADMIN_NOTIFY_EMAIL,
    },
  };
}

export type AppConfig = ReturnType<typeof loadConfig>;

let cached: AppConfig | undefined;
export function config(): AppConfig {
  cached ??= loadConfig();
  return cached;
}
