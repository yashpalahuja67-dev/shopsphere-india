import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const boolFromEnv = (fallback: boolean) =>
  z
    .string()
    .optional()
    .transform((val) => {
      if (val === undefined || val === '') return fallback;
      return val === 'true' || val === '1';
    });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).catch('production'),
  PORT: z.coerce.number().int().positive().catch(4000),
  CORS_ORIGIN: z.string().catch('*'),

  JWT_SECRET: z
    .string()
    .min(1)
    .catch('dev_shopsphere_secret_change_me_in_production_2026'),
  JWT_EXPIRES_IN: z.string().catch('7d'),

  DATABASE_URL: z
    .string()
    .catch('postgresql://shopsphere:shopsphere_dev_password@localhost:5432/shopsphere'),

  REDIS_URL: z.string().catch('redis://localhost:6379'),
  REDIS_ENABLED: boolFromEnv(false),

  OPENSEARCH_NODE: z.string().catch('http://localhost:9200'),
  OPENSEARCH_USERNAME: z.string().optional().catch(''),
  OPENSEARCH_PASSWORD: z.string().optional().catch(''),
  OPENSEARCH_INDEX: z.string().catch('products'),
  OPENSEARCH_ENABLED: boolFromEnv(false),

  S3_BUCKET: z.string().catch('shopsphere-media'),
  S3_REGION: z.string().catch('us-east-1'),
  S3_ENDPOINT: z.string().optional().catch(''),
  S3_FORCE_PATH_STYLE: boolFromEnv(false),
  S3_PUBLIC_URL: z.string().optional().catch(''),
  AWS_ACCESS_KEY_ID: z.string().optional().catch(''),
  AWS_SECRET_ACCESS_KEY: z.string().optional().catch(''),
});

const rawEnv = envSchema.parse(process.env);

export const env = {
  ...rawEnv,
  REDIS_ENABLED:
    process.env.REDIS_ENABLED !== undefined
      ? process.env.REDIS_ENABLED === 'true' || process.env.REDIS_ENABLED === '1'
      : !process.env.VERCEL,
  OPENSEARCH_ENABLED:
    process.env.OPENSEARCH_ENABLED !== undefined
      ? process.env.OPENSEARCH_ENABLED === 'true' || process.env.OPENSEARCH_ENABLED === '1'
      : !process.env.VERCEL,
  OPENSEARCH_USERNAME: rawEnv.OPENSEARCH_USERNAME ?? '',
  OPENSEARCH_PASSWORD: rawEnv.OPENSEARCH_PASSWORD ?? '',
  S3_ENDPOINT: rawEnv.S3_ENDPOINT ?? '',
  S3_PUBLIC_URL: rawEnv.S3_PUBLIC_URL ?? '',
  AWS_ACCESS_KEY_ID: rawEnv.AWS_ACCESS_KEY_ID ?? '',
  AWS_SECRET_ACCESS_KEY: rawEnv.AWS_SECRET_ACCESS_KEY ?? '',
};
