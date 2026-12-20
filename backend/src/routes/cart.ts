import { Router } from 'express';
import { z } from 'zod';
import { query } from '../db/pool';
import { requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { HttpError } from '../middleware/errorHandler';
import { cacheGet, cacheSet, cacheDel } from '../services/redis';

const router = Router();

const addItemSchema = z.object({
  productId: z.string().uuid('Invalid product ID'),
  quantity: z.coerce.number().int().min(1).max(99).default(1),
});

const updateItemSchema = z.object({
  quantity: z.coerce.number().int().min(1).max(99),
});

function cartCacheKey(userId: string): string {
  return `cart:${userId}`;
}

export async function loadUserCart(userId: string) {
  const res = await query<{
    product_id: string;
    quantity: number;
    title: string;
    slug: string;
    brand: string;
    price: string;
    original_price: string | null;
    stock: number;
    image_url: string;
    is_prime: boolean;
  }>(
    `SELECT ci.product_id, ci.quantity, p.title, p.slug, p.brand,
            p.price, p.original_price, p.stock, p.image_url, p.is_prime
     FROM cart_items ci
     JOIN products p ON ci.product_id = p.id
     WHERE ci.user_id = $1
     ORDER BY ci.created_at ASC`,
    [userId]
  );

  const items = res.rows.map((r) => {
    const unitPrice = Number(r.price);
    return {
      product_id: r.product_id,
      slug: r.slug,
      title: r.title,
      brand: r.brand,
      image_url: r.image_url,
      price: unitPrice,
      original_price: r.original_price != null ? Number(r.original_price) : null,
      stock: Number(r.stock),
      is_prime: Boolean(r.is_prime),
      quantity: Number(r.quantity),
      line_total: Number((unitPrice * Number(r.quantity)).toFixed(2)),
    };
  });

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = Number(items.reduce((sum, item) => sum + item.line_total, 0).toFixed(2));
  const shippingFee = subtotal === 0 || subtotal >= 499 ? 0 : 49;
  const tax = Number((subtotal * 0.18).toFixed(2));
  const total = Number((subtotal + shippingFee + tax).toFixed(2));

  return { items, itemCount, subtotal, shippingFee, tax, total };
}

router.use(requireAuth);

// GET /api/cart
router.get('/', async (req, res, next) => {
  try {
    const key = cartCacheKey(req.user!.id);
    const cached = await cacheGet<Record<string, unknown>>(key);
    if (cached) {
      res.setHeader('X-Cache', 'HIT');
      res.json(cached);
      return;
    }
    const cart = await loadUserCart(req.user!.id);
    await cacheSet(key, cart, 300);
    res.setHeader('X-Cache', 'MISS');
    res.json(cart);
  } catch (err) {
    next(err);
  }
});

// POST /api/cart/items
router.post('/items', validateBody(addItemSchema), async (req, res, next) => {
  try {
    const { productId, quantity } = req.body as z.infer<typeof addItemSchema>;

    const prodRes = await query<{ id: string; stock: number }>('SELECT id, stock FROM products WHERE id = $1', [productId]);
    if (prodRes.rows.length === 0) {
      throw new HttpError(404, 'Product not found');
    }
    if (prodRes.rows[0].stock <= 0) {
      throw new HttpError(400, 'This product is currently out of stock');
    }

    const existing = await query<{ quantity: number }>(
      'SELECT quantity FROM cart_items WHERE user_id = $1 AND product_id = $2',
      [req.user!.id, productId]
    );
    const nextQty = Math.min(99, (existing.rows[0]?.quantity ?? 0) + quantity);
    if (nextQty > prodRes.rows[0].stock) {
      throw new HttpError(400, `Only ${prodRes.rows[0].stock} units available in stock`);
    }

    await query(
      `INSERT INTO cart_items (user_id, product_id, quantity)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, product_id) DO UPDATE SET quantity = EXCLUDED.quantity`,
      [req.user!.id, productId, nextQty]
    );

    const cart = await loadUserCart(req.user!.id);
    await cacheSet(cartCacheKey(req.user!.id), cart, 300);
    res.status(201).json(cart);
  } catch (err) {
    next(err);
  }
});

// PATCH /api/cart/items/:productId
router.patch('/items/:productId', validateBody(updateItemSchema), async (req, res, next) => {
  try {
    const productId = req.params.productId;
    const { quantity } = req.body as z.infer<typeof updateItemSchema>;

    const prodRes = await query<{ stock: number }>('SELECT stock FROM products WHERE id = $1', [productId]);
    if (prodRes.rows.length === 0) {
      throw new HttpError(404, 'Product not found');
    }
    if (quantity > prodRes.rows[0].stock) {
      throw new HttpError(400, `Only ${prodRes.rows[0].stock} units available in stock`);
    }

    const updated = await query(
      'UPDATE cart_items SET quantity = $1 WHERE user_id = $2 AND product_id = $3 RETURNING id',
      [quantity, req.user!.id, productId]
    );
    if (updated.rows.length === 0) {
      throw new HttpError(404, 'Item not in cart');
    }

    const cart = await loadUserCart(req.user!.id);
    await cacheSet(cartCacheKey(req.user!.id), cart, 300);
    res.json(cart);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/cart/items/:productId
router.delete('/items/:productId', async (req, res, next) => {
  try {
    await query('DELETE FROM cart_items WHERE user_id = $1 AND product_id = $2', [
      req.user!.id,
      req.params.productId,
    ]);
    const cart = await loadUserCart(req.user!.id);
    await cacheSet(cartCacheKey(req.user!.id), cart, 300);
    res.json(cart);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/cart
router.delete('/', async (req, res, next) => {
  try {
    await query('DELETE FROM cart_items WHERE user_id = $1', [req.user!.id]);
    await cacheDel(cartCacheKey(req.user!.id));
    res.json({ items: [], itemCount: 0, subtotal: 0, shippingFee: 0, tax: 0, total: 0 });
  } catch (err) {
    next(err);
  }
});

export default router;
