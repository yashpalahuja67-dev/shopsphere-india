import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { query, withTransaction } from '../db/pool';
import { requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { HttpError } from '../middleware/errorHandler';
import { cacheDel, cacheInvalidatePattern } from '../services/redis';
import { indexProduct, normalizeProductRow } from '../services/search';

const router = Router();

const createOrderSchema = z.object({
  shippingAddress: z.object({
    fullName: z.string().trim().min(2).max(120),
    street: z.string().trim().min(4).max(200),
    city: z.string().trim().min(2).max(100),
    state: z.string().trim().min(2).max(100),
    postalCode: z.string().trim().min(3).max(20),
    country: z.string().trim().min(2).max(80).default('India'),
    phone: z.string().trim().min(7).max(30),
  }),
  paymentMethod: z.enum(['upi', 'card', 'cod', 'wallet']).default('upi'),
});

router.use(requireAuth);

// GET /api/orders
router.get('/', async (req, res, next) => {
  try {
    const ordersRes = await query<{
      id: string;
      order_number: string;
      status: string;
      subtotal: string;
      shipping_fee: string;
      tax: string;
      total: string;
      shipping_address: Record<string, string>;
      payment_method: string;
      payment_status: string;
      estimated_delivery: string;
      created_at: Date;
    }>(
      `SELECT id, order_number, status, subtotal, shipping_fee, tax, total,
              shipping_address, payment_method, payment_status, estimated_delivery, created_at
       FROM orders
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [req.user!.id]
    );

    const orderIds = ordersRes.rows.map((o) => o.id);
    const itemsByOrder = new Map<string, unknown[]>();

    if (orderIds.length > 0) {
      const itemsRes = await query(
        `SELECT order_id, product_id, title, image_url, unit_price, quantity, line_total
         FROM order_items
         WHERE order_id = ANY($1::uuid[])`,
        [orderIds]
      );
      for (const item of itemsRes.rows) {
        const key = String(item.order_id);
        const list = itemsByOrder.get(key) ?? [];
        list.push({
          ...item,
          unit_price: Number(item.unit_price),
          line_total: Number(item.line_total),
        });
        itemsByOrder.set(key, list);
      }
    }

    const orders = ordersRes.rows.map((o) => ({
      ...o,
      subtotal: Number(o.subtotal),
      shipping_fee: Number(o.shipping_fee),
      tax: Number(o.tax),
      total: Number(o.total),
      items: itemsByOrder.get(o.id) ?? [],
    }));

    res.json({ orders });
  } catch (err) {
    next(err);
  }
});

// GET /api/orders/:id
router.get('/:id', async (req, res, next) => {
  try {
    const orderRes = await query(
      `SELECT id, order_number, status, subtotal, shipping_fee, tax, total,
              shipping_address, payment_method, payment_status, estimated_delivery, created_at
       FROM orders
       WHERE id = $1 AND user_id = $2`,
      [req.params.id, req.user!.id]
    );

    if (orderRes.rows.length === 0) {
      throw new HttpError(404, 'Order not found');
    }

    const itemsRes = await query(
      `SELECT product_id, title, image_url, unit_price, quantity, line_total
       FROM order_items
       WHERE order_id = $1`,
      [req.params.id]
    );

    const o = orderRes.rows[0];
    res.json({
      order: {
        ...o,
        subtotal: Number(o.subtotal),
        shipping_fee: Number(o.shipping_fee),
        tax: Number(o.tax),
        total: Number(o.total),
        items: itemsRes.rows.map((i) => ({
          ...i,
          unit_price: Number(i.unit_price),
          line_total: Number(i.line_total),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/orders — transactional checkout
router.post('/', validateBody(createOrderSchema), async (req, res, next) => {
  try {
    const { shippingAddress, paymentMethod } = req.body as z.infer<typeof createOrderSchema>;
    const userId = req.user!.id;

    const { order, affectedProductIds } = await withTransaction(async (client) => {
      const cartRes = await client.query<{
        product_id: string;
        quantity: number;
        title: string;
        image_url: string;
        price: string;
        stock: number;
      }>(
        `SELECT ci.product_id, ci.quantity, p.title, p.image_url, p.price, p.stock
         FROM cart_items ci
         JOIN products p ON ci.product_id = p.id
         WHERE ci.user_id = $1
         FOR UPDATE OF p`,
        [userId]
      );

      if (cartRes.rows.length === 0) {
        throw new HttpError(400, 'Your cart is empty');
      }

      let subtotal = 0;
      const lineItems: Array<{
        product_id: string;
        title: string;
        image_url: string;
        unit_price: number;
        quantity: number;
        line_total: number;
      }> = [];

      for (const row of cartRes.rows) {
        if (row.quantity > row.stock) {
          throw new HttpError(400, `Insufficient stock for "${row.title}" (${row.stock} left)`);
        }
        const unitPrice = Number(row.price);
        const lineTotal = Number((unitPrice * row.quantity).toFixed(2));
        subtotal += lineTotal;
        lineItems.push({
          product_id: row.product_id,
          title: row.title,
          image_url: row.image_url,
          unit_price: unitPrice,
          quantity: row.quantity,
          line_total: lineTotal,
        });

        await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [
          row.quantity,
          row.product_id,
        ]);
      }

      subtotal = Number(subtotal.toFixed(2));
      const shippingFee = subtotal >= 499 ? 0 : 49;
      const tax = Number((subtotal * 0.18).toFixed(2));
      const total = Number((subtotal + shippingFee + tax).toFixed(2));
      const orderNumber = `SS-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

      const orderRes = await client.query(
        `INSERT INTO orders (
           order_number, user_id, status, subtotal, shipping_fee, tax, total,
           shipping_address, payment_method, payment_status
         ) VALUES ($1,$2,'confirmed',$3,$4,$5,$6,$7::jsonb,$8,$9)
         RETURNING id, order_number, status, subtotal, shipping_fee, tax, total,
                   shipping_address, payment_method, payment_status, estimated_delivery, created_at`,
        [
          orderNumber,
          userId,
          subtotal,
          shippingFee,
          tax,
          total,
          JSON.stringify(shippingAddress),
          paymentMethod,
          paymentMethod === 'cod' ? 'pending' : 'paid',
        ]
      );

      const createdOrder = orderRes.rows[0];

      for (const item of lineItems) {
        await client.query(
          `INSERT INTO order_items (order_id, product_id, title, image_url, unit_price, quantity, line_total)
           VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [
            createdOrder.id,
            item.product_id,
            item.title,
            item.image_url,
            item.unit_price,
            item.quantity,
            item.line_total,
          ]
        );
      }

      await client.query('DELETE FROM cart_items WHERE user_id = $1', [userId]);

      return {
        order: {
          ...createdOrder,
          subtotal: Number(createdOrder.subtotal),
          shipping_fee: Number(createdOrder.shipping_fee),
          tax: Number(createdOrder.tax),
          total: Number(createdOrder.total),
          items: lineItems,
        },
        affectedProductIds: lineItems.map((i) => i.product_id),
      };
    });

    // Refresh Redis caches & OpenSearch stock counts asynchronously
    await Promise.all([
      cacheDel(`cart:${userId}`),
      cacheInvalidatePattern('products:*'),
    ]);

    if (affectedProductIds.length > 0) {
      const updatedRes = await query(
        `SELECT p.*, COALESCE(c.name, 'General') AS category_name, COALESCE(c.slug, 'general') AS category_slug
         FROM products p
         LEFT JOIN categories c ON p.category_id = c.id
         WHERE p.id = ANY($1::uuid[])`,
        [affectedProductIds]
      );
      await Promise.all(updatedRes.rows.map((r) => indexProduct(normalizeProductRow(r))));
    }

    res.status(201).json({ order });
  } catch (err) {
    next(err);
  }
});

export default router;
