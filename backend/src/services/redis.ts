import Redis from 'ioredis';
import { env } from '../config/env';

let client: Redis | null = null;
let lastErrorLogged = 0;

function getClient(): Redis | null {
  if (!env.REDIS_ENABLED) return null;
  if (!client) {
    client = new Redis(env.REDIS_URL, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      connectTimeout: 2000,
      retryStrategy(times) {
        if (times > 5) return null;
        return Math.min(times * 500, 3000);
      },
    });

    client.on('error', (err) => {
      const now = Date.now();
      if (now - lastErrorLogged > 15_000) {
        console.warn('[Redis] Connection warning (falling back to DB):', err.message);
        lastErrorLogged = now;
      }
    });

    client.connect().catch(() => {
      // Handled gracefully by error listener & callers
    });
  }
  return client;
}

export async function connectRedis(): Promise<void> {
  const redis = getClient();
  if (!redis) {
    console.log('[Redis] Disabled via REDIS_ENABLED=false');
    return;
  }
  try {
    if (redis.status === 'wait') {
      await redis.connect();
    }
    await redis.ping();
    console.log('[Redis] Connected to', env.REDIS_URL);
  } catch (err) {
    console.warn('[Redis] Unavailable at startup, continuing without cache:', err instanceof Error ? err.message : err);
  }
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const redis = getClient();
  if (!redis || redis.status !== 'ready') return null;
  try {
    const raw = await redis.get(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds = 300): Promise<void> {
  const redis = getClient();
  if (!redis || redis.status !== 'ready') return;
  try {
    await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch {
    // Non-fatal cache write failure
  }
}

export async function cacheDel(...keys: string[]): Promise<void> {
  const redis = getClient();
  if (!redis || redis.status !== 'ready' || keys.length === 0) return;
  try {
    await redis.del(...keys);
  } catch {
    // Non-fatal
  }
}

export async function cacheInvalidatePattern(pattern: string): Promise<void> {
  const redis = getClient();
  if (!redis || redis.status !== 'ready') return;
  try {
    let cursor = '0';
    do {
      const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
      cursor = nextCursor;
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } while (cursor !== '0');
  } catch {
    // Non-fatal
  }
}

export async function checkRedisHealth(): Promise<{ ok: boolean; latencyMs?: number; error?: string }> {
  if (!env.REDIS_ENABLED) {
    return { ok: false, error: 'disabled' };
  }
  const redis = getClient();
  if (!redis) return { ok: false, error: 'not initialized' };
  const start = Date.now();
  try {
    const res = await redis.ping();
    return { ok: res === 'PONG', latencyMs: Date.now() - start };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function closeRedis(): Promise<void> {
  if (client) {
    try {
      await client.quit();
    } catch {
      client.disconnect();
    }
    client = null;
  }
}
