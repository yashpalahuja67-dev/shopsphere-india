import { Router } from 'express';
import { checkPostgresHealth } from '../db/pool';
import { checkRedisHealth } from '../services/redis';
import { checkOpenSearchHealth } from '../services/search';
import { checkS3Health } from '../services/s3';

const router = Router();

router.get('/', async (_req, res) => {
  const [postgres, redis, opensearch, s3] = await Promise.all([
    checkPostgresHealth(),
    checkRedisHealth(),
    checkOpenSearchHealth(),
    checkS3Health(),
  ]);

  const status = postgres.ok ? 'ok' : 'degraded';
  res.status(postgres.ok ? 200 : 503).json({
    status,
    timestamp: new Date().toISOString(),
    services: {
      postgres,
      redis,
      opensearch,
      s3,
    },
  });
});

export default router;
