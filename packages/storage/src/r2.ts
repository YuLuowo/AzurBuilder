import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import sharp from "sharp";

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  keyPrefix?: string;
  cdnBaseUrl?: string;
}

export interface WebpConvertOptions {
  quality?: number;
  maxWidth?: number;
  maxHeight?: number;
}

export async function convertToWebp(
  input: Buffer,
  options: WebpConvertOptions = {},
): Promise<Buffer> {
  let pipeline = sharp(input);

  if (options.maxWidth || options.maxHeight) {
    pipeline = pipeline.resize({
      width: options.maxWidth,
      height: options.maxHeight,
      fit: "inside",
      withoutEnlargement: true,
    });
  }

  return pipeline
    .webp({
      quality: options.quality ?? 85,
      effort: 4,
    })
    .toBuffer();
}

export class R2Storage {
  private readonly client: S3Client;
  private readonly bucketName: string;
  private readonly keyPrefix: string;
  private readonly cdnBaseUrl: string;

  constructor(config: R2Config) {
    this.bucketName = config.bucketName;
    this.keyPrefix = (config.keyPrefix ?? "").replace(/^\/+|\/+$/g, "");
    this.cdnBaseUrl = (config.cdnBaseUrl ?? "").replace(/\/+$/, "");

    this.client = new S3Client({
      region: "auto",
      endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  buildKey(relativePath: string): string {
    const clean = relativePath.replace(/^\/+/, "");
    return this.keyPrefix ? `${this.keyPrefix}/${clean}` : clean;
  }

  buildPublicUrl(relativePath: string): string {
    const key = this.buildKey(relativePath);
    return this.cdnBaseUrl ? `${this.cdnBaseUrl}/${key}` : `/${key}`;
  }

  async exists(relativePath: string): Promise<boolean> {
    try {
      await this.client.send(
        new HeadObjectCommand({
          Bucket: this.bucketName,
          Key: this.buildKey(relativePath),
        }),
      );
      return true;
    } catch {
      return false;
    }
  }

  async uploadWebp(
    relativePath: string,
    rawBuffer: Buffer,
    options: WebpConvertOptions = {},
  ): Promise<{ r2Key: string; sizeBytes: number }> {
    const webpBuffer = await convertToWebp(rawBuffer, options);
    const r2Key = this.buildKey(relativePath);

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucketName,
        Key: r2Key,
        Body: webpBuffer,
        ContentType: "image/webp",
        CacheControl: "public, max-age=31536000, immutable",
      }),
    );

    return { r2Key, sizeBytes: webpBuffer.byteLength };
  }
}

export function createR2StorageFromEnv(): R2Storage | null {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
  const bucketName = process.env.R2_BUCKET_NAME;

  if (!accountId || !accessKeyId || !secretAccessKey || !bucketName) {
    return null;
  }

  return new R2Storage({
    accountId,
    accessKeyId,
    secretAccessKey,
    bucketName,
    keyPrefix: process.env.R2_KEY_PREFIX ?? "",
    cdnBaseUrl: process.env.CDN_BASE_URL ?? "",
  });
}
