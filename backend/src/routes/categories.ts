import { Router } from 'express';
import { query } from '../db/pool';
import { cacheGet, cacheSet } from '../services/redis';

const router = Router();
const CACHE_KEY = 'categories:all';

router.get('/', async (_req, res, next) => {
  try {
    const cached = await cacheGet<unknown[]>(CACHE_KEY);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      res.json({ categories: cached });
      return;
    }

    const result = await query<{
      id: string;
      name: string;
      slug: string;
      description: string;
      image_url: string;
      display_order: number;
      product_count: string;
    }>(
      `SELECT c.id, c.name, c.slug, c.description, c.image_url, c.display_order,
              COUNT(p.id)::text AS product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       GROUP BY c.id
       ORDER BY c.display_order ASC, c.name ASC`
    );

    const categories = result.rows.map((r) => ({
      ...r,
      product_count: Number(r.product_count),
    }));

    await cacheSet(CACHE_KEY, categories, 600);
    res.setHeader('X-Cache', 'MISS');
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

export default router;
