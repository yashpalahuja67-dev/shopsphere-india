'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { apiFetch } from '@/lib/api';
import { useAuth } from './AuthContext';
import type { Cart, CartItem, Product } from '@/lib/types';

const GUEST_CART_KEY = 'shopsphere_guest_cart';

const EMPTY_CART: Cart = {
  items: [],
  itemCount: 0,
  subtotal: 0,
  shippingFee: 0,
  tax: 0,
  total: 0,
};

function computeCart(items: CartItem[]): Cart {
  const itemCount = items.reduce((s, i) => s + i.quantity, 0);
  const subtotal = Number(items.reduce((s, i) => s + i.price * i.quantity, 0).toFixed(2));
  const shippingFee = subtotal === 0 || subtotal >= 499 ? 0 : 49;
  const tax = Number((subtotal * 0.18).toFixed(2));
  const total = Number((subtotal + shippingFee + tax).toFixed(2));
  return {
    items: items.map((i) => ({ ...i, line_total: Number((i.price * i.quantity).toFixed(2)) })),
    itemCount,
    subtotal,
    shippingFee,
    tax,
    total,
  };
}

function readGuestCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GUEST_CART_KEY);
    return raw ? (JSON.parse(raw) as CartItem[]) : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items: CartItem[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
}

interface CartContextValue {
  cart: Cart;
  loading: boolean;
  refreshCart: () => Promise<void>;
  addToCart: (product: Product, quantity?: number) => Promise<void>;
  updateQuantity: (productId: string, quantity: number) => Promise<void>;
  removeItem: (productId: string) => Promise<void>;
  clearCart: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user, token, loading: authLoading } = useAuth();
  const [cart, setCart] = useState<Cart>(EMPTY_CART);
  const [loading, setLoading] = useState(false);

  const refreshCart = useCallback(async () => {
    if (!token) {
      setCart(computeCart(readGuestCart()));
      return;
    }
    setLoading(true);
    try {
      const serverCart = await apiFetch<Cart>('/api/cart', { token });
      setCart(serverCart);
    } catch {
      // Keep current cart state on transient failure
    } finally {
      setLoading(false);
    }
  }, [token]);

  // Sync guest cart items into backend cart upon login
  useEffect(() => {
    if (authLoading) return;
    if (user && token) {
      const guestItems = readGuestCart();
      if (guestItems.length > 0) {
        Promise.allSettled(
          guestItems.map((gi) =>
            apiFetch<Cart>('/api/cart/items', {
              method: 'POST',
              token,
              body: JSON.stringify({ productId: gi.product_id, quantity: gi.quantity }),
            })
          )
        ).then(() => {
          writeGuestCart([]);
          refreshCart();
        });
      } else {
        refreshCart();
      }
    } else {
      setCart(computeCart(readGuestCart()));
    }
  }, [user, token, authLoading, refreshCart]);

  const addToCart = useCallback(
    async (product: Product, quantity = 1) => {
      if (token) {
        const updated = await apiFetch<Cart>('/api/cart/items', {
          method: 'POST',
          token,
          body: JSON.stringify({ productId: product.id, quantity }),
        });
        setCart(updated);
        return;
      }

      const current = readGuestCart();
      const idx = current.findIndex((i) => i.product_id === product.id);
      if (idx >= 0) {
        current[idx].quantity = Math.min(product.stock || 99, current[idx].quantity + quantity);
      } else {
        current.push({
          product_id: product.id,
          slug: product.slug,
          title: product.title,
          brand: product.brand,
          image_url: product.image_url,
          price: product.price,
          original_price: product.original_price,
          stock: product.stock,
          is_prime: product.is_prime,
          quantity,
          line_total: product.price * quantity,
        });
      }
      writeGuestCart(current);
      setCart(computeCart(current));
    },
    [token]
  );

  const updateQuantity = useCallback(
    async (productId: string, quantity: number) => {
      if (quantity < 1) return;
      if (token) {
        const updated = await apiFetch<Cart>(`/api/cart/items/${productId}`, {
          method: 'PATCH',
          token,
          body: JSON.stringify({ quantity }),
        });
        setCart(updated);
        return;
      }
      const current = readGuestCart().map((i) =>
        i.product_id === productId ? { ...i, quantity } : i
      );
      writeGuestCart(current);
      setCart(computeCart(current));
    },
    [token]
  );

  const removeItem = useCallback(
    async (productId: string) => {
      if (token) {
        const updated = await apiFetch<Cart>(`/api/cart/items/${productId}`, {
          method: 'DELETE',
          token,
        });
        setCart(updated);
        return;
      }
      const current = readGuestCart().filter((i) => i.product_id !== productId);
      writeGuestCart(current);
      setCart(computeCart(current));
    },
    [token]
  );

  const clearCart = useCallback(async () => {
    if (token) {
      const updated = await apiFetch<Cart>('/api/cart', { method: 'DELETE', token });
      setCart(updated);
      return;
    }
    writeGuestCart([]);
    setCart(EMPTY_CART);
  }, [token]);

  return (
    <CartContext.Provider
      value={{ cart, loading, refreshCart, addToCart, updateQuantity, removeItem, clearCart }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used inside CartProvider');
  }
  return ctx;
}
