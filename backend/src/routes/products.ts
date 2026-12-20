import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool';
import { cacheGet, cacheSet, cacheInvalidatePattern, cacheDel } from '../services/redis';
import {
  searchProducts,
  suggestProducts,
  indexProduct,
  deleteProductFromIndex,
  bulkReindexProducts,
  normalizeProductRow,
} from '../services/search';
import { requireAuth, requireAdmin } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { HttpError } from '../middleware/errorHandler';

const router = Router();

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 200);
}

const productBodySchema = z.object({
  sku: z.string().trim().min(2).max(64),
  title: z.string().trim().min(3).max(255),
  brand: z.string().trim().min(1).max(100).default('ShopSphere'),
  description: z.string().trim().min(10),
  price: z.coerce.number().min(0),
  original_price: z.coerce.number().min(0).nullable().optional(),
  stock: z.coerce.number().int().min(0).default(0),
  category_id: z.string().uuid().nullable().optional(),
  image_url: z.string().url('Image URL must be a valid URL'),
  gallery: z.array(z.string().url()).optional().default([]),
  specs: z.record(z.string(), z.string()).optional().default({}),
  highlights: z.array(z.string()).optional().default([]),
  tags: z.array(z.string()).optional().default([]),
  is_prime: z.boolean().optional().default(true),
  is_featured: z.boolean().optional().default(false),
});

const reviewBodySchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(180),
  body: z.string().trim().min(5).max(3000),
});

async function fetchFullProduct(id: string) {
  const res = await query(
    `SELECT p.*, COALESCE(c.name, 'General') AS category_name, COALESCE(c.slug, 'general') AS category_slug
     FROM products p
     LEFT JOIN categories c ON p.category_id = c.id
     WHERE p.id = $1`,
    [id]
  );
  return res.rows[0] ?? null;
}

// GET /api/products/featured — homepage sections (Redis cached)
router.get('/featured', async (_req, res, next) => {
  try {
    const cacheKey = 'products:featured';
    const cached = await cacheGet<Record<string, unknown>>(cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      res.json(cached);
      return;
    }

    const baseSelect = `
      SELECT p.*, COALESCE(c.name, 'General') AS category_name, COALESCE(c.slug, 'general') AS category_slug
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
    `;

    const [featuredRes, dealsRes, topRatedRes] = await Promise.all([
      query(`${baseSelect} WHERE p.is_featured = TRUE ORDER BY p.rating_avg DESC, p.review_count DESC LIMIT 8`),
      query(
        `${baseSelect}
         WHERE p.original_price IS NOT NULL AND p.original_price > p.price
         ORDER BY ((p.original_price - p.price) / p.original_price) DESC
         LIMIT 8`
      ),
      query(`${baseSelect} ORDER BY p.rating_avg DESC, p.review_count DESC LIMIT 8`),
    ]);

    const payload = {
      featured: featuredRes.rows.map(normalizeProductRow),
      deals: dealsRes.rows.map(normalizeProductRow),
      topRated: topRatedRes.rows.map(normalizeProductRow),
    };

    await cacheSet(cacheKey, payload, 180);
    res.setHeader('X-Cache', 'MISS');
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// GET /api/products/search — OpenSearch full-text faceted search (with PG fallback)
router.get('/search', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const category = typeof req.query.category === 'string' && req.query.category ? req.query.category : undefined;
    const brand = typeof req.query.brand === 'string' && req.query.brand ? req.query.brand : undefined;
    const minPrice = req.query.minPrice != null && req.query.minPrice !== '' ? Number(req.query.minPrice) : undefined;
    const maxPrice = req.query.maxPrice != null && req.query.maxPrice !== '' ? Number(req.query.maxPrice) : undefined;
    const minRating = req.query.minRating != null && req.query.minRating !== '' ? Number(req.query.minRating) : undefined;
    const primeOnly = req.query.prime === 'true';
    const inStockOnly = req.query.inStock === 'true';
    const sortParam = typeof req.query.sort === 'string' ? req.query.sort : 'relevance';
    const allowedSorts = ['relevance', 'price_asc', 'price_desc', 'rating', 'newest'] as const;
    const sort = (allowedSorts as readonly string[]).includes(sortParam)
      ? (sortParam as (typeof allowedSorts)[number])
      : 'relevance';
    const page = req.query.page ? Number(req.query.page) : 1;
    const limit = req.query.limit ? Number(req.query.limit) : 16;

    const result = await searchProducts({
      q,
      category,
      brand,
      minPrice: Number.isFinite(minPrice) ? minPrice : undefined,
      maxPrice: Number.isFinite(maxPrice) ? maxPrice : undefined,
      minRating: Number.isFinite(minRating) ? minRating : undefined,
      primeOnly,
      inStockOnly,
      sort,
      page: Number.isFinite(page) ? page : 1,
      limit: Number.isFinite(limit) ? limit : 16,
    });

    res.setHeader('X-Search-Engine', result.engine);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/products/suggest?q= — Autocomplete suggestions
router.get('/suggest', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const suggestions = await suggestProducts(q, 6);
    res.json({ suggestions });
  } catch (err) {
    next(err);
  }
});

// POST /api/products/reindex — Admin bulk OpenSearch reindex
router.post('/reindex', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const result = await bulkReindexProducts();
    if (!result.ok) {
      res.status(503).json({ error: result.error ?? 'Reindex failed', indexed: 0 });
      return;
    }
    res.json({ message: `Indexed ${result.indexed} products into OpenSearch`, indexed: result.indexed });
  } catch (err) {
    next(err);
  }
});

// GET /api/products — paginated listing (Redis cached)
router.get('/', async (req, res, next) => {
  try {
    const category = typeof req.query.category === 'string' && req.query.category ? req.query.category : undefined;
    const page = Math.max(1, Number(req.query.page ?? 1) || 1);
    const limit = Math.min(48, Math.max(1, Number(req.query.limit ?? 16) || 16));
    const offset = (page - 1) * limit;

    const cacheKey = `products:list:${category ?? 'all'}:p${page}:l${limit}`;
    const cached = await cacheGet<Record<string, unknown>>(cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      res.json(cached);
      return;
    }

    const params: unknown[] = [];
    let where = '';
    if (category) {
      params.push(category);
      where = `WHERE c.slug = $1`;
    }

    const countRes = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM products p LEFT JOIN categories c ON p.category_id = c.id ${where}`,
      params
    );
    const total = Number(countRes.rows[0]?.count ?? 0);

    params.push(limit, offset);
    const listRes = await query(
      `SELECT p.*, COALESCE(c.name, 'General') AS category_name, COALESCE(c.slug, 'general') AS category_slug
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       ${where}
       ORDER BY p.is_featured DESC, p.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    const payload = {
      items: listRes.rows.map(normalizeProductRow),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };

    await cacheSet(cacheKey, payload, 120);
    res.setHeader('X-Cache', 'MISS');
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// GET /api/products/:idOrSlug — product detail + reviews (Redis cached)
router.get('/:idOrSlug', async (req, res, next) => {
  try {
    const idOrSlug = req.params.idOrSlug;
    const cacheKey = `products:detail:${idOrSlug}`;
    const cached = await cacheGet<Record<string, unknown>>(cacheKey);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      res.json(cached);
      return;
    }

    const isUuid = UUID_REGEX.test(idOrSlug);
    const prodRes = await query(
      `SELECT p.*, COALESCE(c.name, 'General') AS category_name, COALESCE(c.slug, 'general') AS category_slug
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE ${isUuid ? 'p.id = $1' : 'p.slug = $1'}`,
      [idOrSlug]
    );

    if (prodRes.rows.length === 0) {
      throw new HttpError(404, 'Product not found');
    }

    const row = prodRes.rows[0];
    const [reviewsRes, relatedRes] = await Promise.all([
      query(
        `SELECT r.id, r.rating, r.title, r.body, r.verified_purchase, r.created_at,
                u.name AS author_name
         FROM reviews r
         JOIN users u ON r.user_id = u.id
         WHERE r.product_id = $1
         ORDER BY r.created_at DESC`,
        [row.id]
      ),
      query(
        `SELECT p.*, COALESCE(c.name, 'General') AS category_name, COALESCE(c.slug, 'general') AS category_slug
         FROM products p
         LEFT JOIN categories c ON p.category_id = c.id
         WHERE p.category_id = $1 AND p.id <> $2
         ORDER BY p.rating_avg DESC
         LIMIT 4`,
        [row.category_id, row.id]
      ),
    ]);

    const ratingBreakdown: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of reviewsRes.rows) {
      const star = Number(r.rating);
      if (star >= 1 && star <= 5) ratingBreakdown[star] += 1;
    }

    const product = {
      ...normalizeProductRow(row),
      gallery: Array.isArray(row.gallery) && row.gallery.length > 0 ? row.gallery : [row.image_url],
      specs: row.specs ?? {},
      highlights: Array.isArray(row.highlights) ? row.highlights : [],
    };

    const payload = {
      product,
      reviews: reviewsRes.rows,
      ratingBreakdown,
      related: relatedRes.rows.map(normalizeProductRow),
    };

    await cacheSet(cacheKey, payload, 180);
    res.setHeader('X-Cache', 'MISS');
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// POST /api/products — Admin create
router.post('/', requireAuth, requireAdmin, validateBody(productBodySchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof productBodySchema>;
    const slug = `${slugify(body.title)}-${Date.now().toString(36).slice(-4)}`;
    const gallery = body.gallery.length > 0 ? body.gallery : [body.image_url];

    const insertRes = await query<{ id: string }>(
      `INSERT INTO products (
         sku, title, slug, brand, description, price, original_price, stock,
         category_id, image_url, gallery, specs, highlights, tags, is_prime, is_featured
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13::jsonb,$14,$15,$16)
       RETURNING id`,
      [
        body.sku,
        body.title,
        slug,
        body.brand,
        body.description,
        body.price,
        body.original_price ?? null,
        body.stock,
        body.category_id ?? null,
        body.image_url,
        JSON.stringify(gallery),
        JSON.stringify(body.specs),
        JSON.stringify(body.highlights),
        body.tags,
        body.is_prime,
        body.is_featured,
      ]
    );

    const fullRow = await fetchFullProduct(insertRes.rows[0].id);
    if (fullRow) {
      await indexProduct(normalizeProductRow(fullRow));
    }

    await Promise.all([cacheInvalidatePattern('products:*'), cacheDel('categories:all')]);

    res.status(201).json({ product: fullRow ? { ...normalizeProductRow(fullRow), gallery, specs: body.specs, highlights: body.highlights } : null });
  } catch (err) {
    next(err);
  }
});

// PUT /api/products/:id — Admin update
router.put('/:id', requireAuth, requireAdmin, validateBody(productBodySchema.partial()), async (req, res, next) => {
  try {
    const id = req.params.id;
    const body = req.body as Partial<z.infer<typeof productBodySchema>>;

    const existing = await fetchFullProduct(id);
    if (!existing) {
      throw new HttpError(404, 'Product not found');
    }

    const updatedGallery = body.gallery ?? (existing.gallery as string[] | undefined) ?? [body.image_url ?? existing.image_url];
    const updatedSpecs = body.specs ?? (existing.specs as Record<string, string>) ?? {};
    const updatedHighlights = body.highlights ?? (existing.highlights as string[]) ?? [];

    await query(
      `UPDATE products SET
         sku = $1,
         title = $2,
         brand = $3,
         description = $4,
         price = $5,
         original_price = $6,
         stock = $7,
         category_id = $8,
         image_url = $9,
         gallery = $10::jsonb,
         specs = $11::jsonb,
         highlights = $12::jsonb,
         tags = $13,
         is_prime = $14,
         is_featured = $15
       WHERE id = $16`,
      [
        body.sku ?? existing.sku,
        body.title ?? existing.title,
        body.brand ?? existing.brand,
        body.description ?? existing.description,
        body.price ?? existing.price,
        body.original_price !== undefined ? body.original_price : existing.original_price,
        body.stock ?? existing.stock,
        body.category_id !== undefined ? body.category_id : existing.category_id,
        body.image_url ?? existing.image_url,
        JSON.stringify(updatedGallery),
        JSON.stringify(updatedSpecs),
        JSON.stringify(updatedHighlights),
        body.tags ?? existing.tags,
        body.is_prime ?? existing.is_prime,
        body.is_featured ?? existing.is_featured,
        id,
      ]
    );

    const fullRow = await fetchFullProduct(id);
    if (fullRow) {
      await indexProduct(normalizeProductRow(fullRow));
    }
    await Promise.all([cacheInvalidatePattern('products:*'), cacheDel('categories:all')]);

    res.json({
      product: fullRow
        ? { ...normalizeProductRow(fullRow), gallery: updatedGallery, specs: updatedSpecs, highlights: updatedHighlights }
        : null,
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/products/:id — Admin delete
router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = req.params.id;
    const deleted = await query<{ id: string }>('DELETE FROM products WHERE id = $1 RETURNING id', [id]);
    if (deleted.rows.length === 0) {
      throw new HttpError(404, 'Product not found');
    }

    await deleteProductFromIndex(id);
    await Promise.all([cacheInvalidatePattern('products:*'), cacheDel('categories:all')]);

    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
});

// POST /api/products/:id/reviews — Add or update review
router.post('/:id/reviews', requireAuth, validateBody(reviewBodySchema), async (req, res, next) => {
  try {
    const productId = req.params.id;
    const { rating, title, body } = req.body as z.infer<typeof reviewBodySchema>;

    const exists = await query<{ id: string; slug: string }>('SELECT id, slug FROM products WHERE id = $1', [productId]);
    if (exists.rows.length === 0) {
      throw new HttpError(404, 'Product not found');
    }

    const purchasedRes = await query(
      `SELECT 1 FROM order_items oi
       JOIN orders o ON oi.order_id = o.id
       WHERE o.user_id = $1 AND oi.product_id = $2
       LIMIT 1`,
      [req.user!.id, productId]
    );
    const verifiedPurchase = purchasedRes.rows.length > 0;

    const reviewRes = await query(
      `INSERT INTO reviews (product_id, user_id, rating, title, body, verified_purchase)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (product_id, user_id) DO UPDATE SET
         rating = EXCLUDED.rating,
         title = EXCLUDED.title,
         body = EXCLUDED.body,
         verified_purchase = EXCLUDED.verified_purchase
       RETURNING id, rating, title, body, verified_purchase, created_at`,
      [productId, req.user!.id, rating, title, body, verifiedPurchase]
    );

    await query(
      `UPDATE products SET
         rating_avg = COALESCE((SELECT ROUND(AVG(rating)::numeric, 2) FROM reviews WHERE product_id = $1), 0),
         review_count = (SELECT COUNT(*)::int FROM reviews WHERE product_id = $1)
       WHERE id = $1`,
      [productId]
    );

    const updatedProduct = await fetchFullProduct(productId);
    if (updatedProduct) {
      await indexProduct(normalizeProductRow(updatedProduct));
    }

    await Promise.all([
      cacheDel(`products:detail:${productId}`, `products:detail:${exists.rows[0].slug}`, 'products:featured'),
    ]);

    res.status(201).json({
      review: { ...reviewRes.rows[0], author_name: req.user!.name },
      rating_avg: updatedProduct ? Number(updatedProduct.rating_avg) : rating,
      review_count: updatedProduct ? Number(updatedProduct.review_count) : 1,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
