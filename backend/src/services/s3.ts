import crypto from 'crypto';
import path from 'path';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
  PutBucketPolicyCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env';

const s3Config: ConstructorParameters<typeof S3Client>[0] = {
  region: env.S3_REGION || 'us-east-1',
  forcePathStyle: env.S3_FORCE_PATH_STYLE,
};

if (env.S3_ENDPOINT) {
  s3Config.endpoint = env.S3_ENDPOINT;
}

if (env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY) {
  s3Config.credentials = {
    accessKeyId: env.AWS_ACCESS_KEY_ID,
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
  };
}

export const s3Client = new S3Client(s3Config);

export function isS3Configured(): boolean {
  return Boolean(env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY && env.S3_BUCKET);
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

export function isAllowedImageType(mimeType: string): boolean {
  return ALLOWED_MIME_TYPES.has(mimeType.toLowerCase());
}

export function buildPublicUrl(key: string): string {
  const base = env.S3_PUBLIC_URL
    ? env.S3_PUBLIC_URL.replace(/\/+$/, '')
    : `https://${env.S3_BUCKET}.s3.${env.S3_REGION}.amazonaws.com`;
  return `${base}/${key}`;
}

export function generateObjectKey(originalName: string, folder = 'products'): string {
  const ext = path.extname(originalName || '.jpg').toLowerCase().replace(/[^a-z0-9.]/g, '') || '.jpg';
  const safeExt = ext.length <= 5 ? ext : '.jpg';
  const unique = crypto.randomBytes(12).toString('hex');
  const datePrefix = new Date().toISOString().slice(0, 10);
  return `${folder}/${datePrefix}/${unique}${safeExt}`;
}

export async function uploadObjectToS3(params: {
  buffer: Buffer;
  contentType: string;
  originalName: string;
  folder?: string;
}): Promise<{ key: string; url: string; bucket: string }> {
  const key = generateObjectKey(params.originalName, params.folder);
  await s3Client.send(
    new PutObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
      Body: params.buffer,
      ContentType: params.contentType,
      CacheControl: 'public, max-age=31536000, immutable',
    })
  );
  return {
    key,
    url: buildPublicUrl(key),
    bucket: env.S3_BUCKET,
  };
}

export async function getPresignedUploadUrl(params: {
  fileName: string;
  contentType: string;
  folder?: string;
  expiresInSeconds?: number;
}): Promise<{ uploadUrl: string; key: string; publicUrl: string; bucket: string }> {
  const key = generateObjectKey(params.fileName, params.folder);
  const command = new PutObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: key,
    ContentType: params.contentType,
  });
  const uploadUrl = await getSignedUrl(s3Client, command, {
    expiresIn: params.expiresInSeconds ?? 300,
  });
  return {
    uploadUrl,
    key,
    publicUrl: buildPublicUrl(key),
    bucket: env.S3_BUCKET,
  };
}

export async function deleteObjectFromS3(key: string): Promise<void> {
  await s3Client.send(
    new DeleteObjectCommand({
      Bucket: env.S3_BUCKET,
      Key: key,
    })
  );
}

export async function ensureS3Bucket(): Promise<boolean> {
  try {
    await s3Client.send(new HeadBucketCommand({ Bucket: env.S3_BUCKET }));
    return true;
  } catch {
    try {
      await s3Client.send(new CreateBucketCommand({ Bucket: env.S3_BUCKET }));
      const policy = {
        Version: '2012-10-17',
        Statement: [
          {
            Effect: 'Allow',
            Principal: '*',
            Action: ['s3:GetObject'],
            Resource: [`arn:aws:s3:::${env.S3_BUCKET}/*`],
          },
        ],
      };
      await s3Client.send(
        new PutBucketPolicyCommand({
          Bucket: env.S3_BUCKET,
          Policy: JSON.stringify(policy),
        })
      ).catch(() => {});
      console.log(`[S3] Created bucket "${env.S3_BUCKET}"`);
      return true;
    } catch (err) {
      console.warn('[S3] Unable to ensure bucket at startup:', err instanceof Error ? err.message : err);
      return false;
    }
  }
}

export async function checkS3Health(): Promise<{ ok: boolean; bucket: string; endpoint?: string; error?: string }> {
  if (!isS3Configured()) {
    return { ok: false, bucket: env.S3_BUCKET, endpoint: env.S3_ENDPOINT || 'aws-s3', error: 'not configured' };
  }
  try {
    await s3Client.send(new HeadBucketCommand({ Bucket: env.S3_BUCKET }));
    return { ok: true, bucket: env.S3_BUCKET, endpoint: env.S3_ENDPOINT || 'aws-s3' };
  } catch (err) {
    return {
      ok: false,
      bucket: env.S3_BUCKET,
      endpoint: env.S3_ENDPOINT || 'aws-s3',
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
