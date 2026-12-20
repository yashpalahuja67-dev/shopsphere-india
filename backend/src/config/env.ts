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
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),

  JWT_SECRET: z
    .string()
    .min(16, 'JWT_SECRET must be at least 16 characters')
    .default('dev_shopsphere_secret_change_me_in_production_2026'),
  JWT_EXPIRES_IN: z.string().default('7d'),

  DATABASE_URL: z
    .string()
    .default('postgresql://shopsphere:shopsphere_dev_password@localhost:5432/shopsphere'),

  REDIS_URL: z.string().default('redis://localhost:6379'),
  REDIS_ENABLED: boolFromEnv(true),

  OPENSEARCH_NODE: z.string().default('http://localhost:9200'),
  OPENSEARCH_USERNAME: z.string().optional().default(''),
  OPENSEARCH_PASSWORD: z.string().optional().default(''),
  OPENSEARCH_INDEX: z.string().default('products'),
  OPENSEARCH_ENABLED: boolFromEnv(true),

  S3_BUCKET: z.string().default('shopsphere-media'),
  S3_REGION: z.string().default('us-east-1'),
  S3_ENDPOINT: z.string().optional().default('http://localhost:9000'),
  S3_FORCE_PATH_STYLE: boolFromEnv(true),
  S3_PUBLIC_URL: z.string().optional().default('http://localhost:9000/shopsphere-media'),
  AWS_ACCESS_KEY_ID: z.string().optional().default('minioadmin'),
  AWS_SECRET_ACCESS_KEY: z.string().optional().default('minioadmin_password'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
