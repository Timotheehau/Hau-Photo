import {
  CreateBucketCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import type { Readable } from 'node:stream';
import { config } from '../config';

const HOUR = 3600 * 1000;

/**
 * Accès au bucket S3 (privé). Le navigateur ne voit jamais les identifiants :
 * il reçoit des URLs signées à durée limitée.
 */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly s3 = config().s3;
  private readonly client = this.makeClient(this.s3.endpoint);
  private readonly presignClient = this.makeClient(this.s3.publicEndpoint);

  private makeClient(endpoint: string) {
    return new S3Client({
      endpoint,
      region: this.s3.region,
      forcePathStyle: this.s3.forcePathStyle,
      credentials: { accessKeyId: this.s3.accessKeyId, secretAccessKey: this.s3.secretAccessKey },
    });
  }

  /** En local (RustFS), crée le bucket s'il n'existe pas. En production, le bucket est créé chez l'hébergeur. */
  async onModuleInit() {
    if (!this.s3.autoCreateBucket) return;
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.s3.bucket }));
    } catch {
      await this.client.send(new CreateBucketCommand({ Bucket: this.s3.bucket }));
      this.logger.log(`Bucket ${this.s3.bucket} créé`);
    }
  }

  async put(key: string, body: Buffer, contentType: string) {
    await this.client.send(
      new PutObjectCommand({ Bucket: this.s3.bucket, Key: key, Body: body, ContentType: contentType }),
    );
  }

  async getStream(key: string): Promise<Readable> {
    const res = await this.client.send(new GetObjectCommand({ Bucket: this.s3.bucket, Key: key }));
    return res.Body as Readable;
  }

  async deleteMany(keys: string[]) {
    for (let i = 0; i < keys.length; i += 1000) {
      const chunk = keys.slice(i, i + 1000);
      if (!chunk.length) continue;
      await this.client.send(
        new DeleteObjectsCommand({
          Bucket: this.s3.bucket,
          Delete: { Objects: chunk.map((Key) => ({ Key })), Quiet: true },
        }),
      );
    }
  }

  /**
   * URL signée de lecture. La date de signature est arrondie à l'heure : l'URL reste
   * identique pendant une heure, ce qui permet au navigateur de mettre l'image en cache.
   */
  signedUrl(key: string, opts: { downloadName?: string } = {}) {
    const signingDate = new Date(Math.floor(Date.now() / HOUR) * HOUR);
    const command = new GetObjectCommand({
      Bucket: this.s3.bucket,
      Key: key,
      ResponseCacheControl: 'private, max-age=3600',
      ResponseContentDisposition: opts.downloadName
        ? `attachment; filename="${opts.downloadName.replace(/[^\w.\-]/g, '_')}"`
        : undefined,
    });
    return getSignedUrl(this.presignClient, command, { expiresIn: 2 * 3600, signingDate });
  }
}
