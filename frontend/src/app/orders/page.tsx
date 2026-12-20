'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Package, ArrowRight } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiFetch, formatCurrency } from '@/lib/api';
import type { Order } from '@/lib/types';

const STATUS_BADGE: Record<string, string> = {
  confirmed: 'bg-blue-100 text-blue-800',
  packed: 'bg-indigo-100 text-indigo-800',
  shipped: 'bg-amber-100 text-amber-800',
  delivered: 'bg-emerald-100 text-emerald-800',
  pending: 'bg-gray-100 text-gray-800',
  cancelled: 'bg-red-100 text-red-800',
};

export default function OrdersPage() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    apiFetch<{ orders: Order[] }>('/api/orders')
      .then((res) => setOrders(res.orders))
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, [user, authLoading]);

  if (!authLoading && !user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-14 text-center">
        <div className="bg-white rounded-md border p-8 space-y-4">
          <Package className="w-12 h-12 mx-auto text-gray-300" />
          <h1 className="text-xl font-bold">Sign in to view your orders</h1>
          <Link
            href="/login?next=/orders"
            className="inline-block bg-[#ffd814] hover:bg-[#f7ca00] border border-[#fcd200] px-6 py-2 rounded-full text-sm font-semibold"
          >
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-6 space-y-5">
      <h1 className="text-2xl font-bold">Your Orders</h1>

      {loading ? (
        <div className="space-y-4">
          <div className="h-36 bg-white rounded-md border animate-pulse" />
          <div className="h-36 bg-white rounded-md border animate-pulse" />
        </div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-md border p-12 text-center space-y-3">
          <Package className="w-12 h-12 mx-auto text-gray-300" />
          <h2 className="font-bold text-lg">You haven&apos;t placed any orders yet</h2>
          <Link
            href="/search"
            className="inline-block bg-[#ffd814] hover:bg-[#f7ca00] px-6 py-2 rounded-full text-sm font-semibold"
          >
            Start shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <div key={order.id} className="bg-white rounded-md border border-gray-200 overflow-hidden">
              <div className="bg-[#f0f2f2] px-5 py-3 border-b flex flex-wrap items-center justify-between gap-3 text-xs text-gray-700">
                <div className="flex flex-wrap gap-6">
                  <div>
                    <p className="uppercase text-[10px] font-semibold text-gray-500">Order Placed</p>
                    <p className="font-medium">{new Date(order.created_at).toLocaleDateString()}</p>
                  </div>
                  <div>
                    <p className="uppercase text-[10px] font-semibold text-gray-500">Total</p>
                    <p className="font-semibold">{formatCurrency(order.total)}</p>
                  </div>
                  <div>
                    <p className="uppercase text-[10px] font-semibold text-gray-500">Ship To</p>
                    <p className="font-medium">{order.shipping_address.fullName}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="uppercase text-[10px] font-semibold text-gray-500">
                    Order # {order.order_number}
                  </p>
                  <Link
                    href={`/orders/${order.id}`}
                    className="text-[#007185] hover:underline font-semibold inline-flex items-center gap-0.5"
                  >
                    View details <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>

              <div className="p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-semibold uppercase px-2.5 py-0.5 rounded-full ${
                      STATUS_BADGE[order.status] ?? 'bg-gray-100 text-gray-800'
                    }`}
                  >
                    {order.status}
                  </span>
                  <span className="text-xs text-gray-500">
                    Est. delivery: {new Date(order.estimated_delivery).toLocaleDateString()}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {order.items.map((item, idx) => (
                    <div key={idx} className="flex items-center gap-3 text-sm">
                      <img
                        src={item.image_url}
                        alt={item.title}
                        className="w-16 h-16 rounded object-cover bg-gray-100 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-medium line-clamp-2">{item.title}</p>
                        <p className="text-xs text-gray-500">
                          Qty {item.quantity} × {formatCurrency(item.unit_price)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
