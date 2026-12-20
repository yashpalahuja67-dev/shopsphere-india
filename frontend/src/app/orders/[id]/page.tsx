'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { CheckCircle2, Truck, Package, Box } from 'lucide-react';
import { apiFetch, formatCurrency } from '@/lib/api';
import type { Order } from '@/lib/types';

const STEPS = [
  { key: 'confirmed', label: 'Order Confirmed', icon: CheckCircle2 },
  { key: 'packed', label: 'Packed', icon: Box },
  { key: 'shipped', label: 'Shipped', icon: Truck },
  { key: 'delivered', label: 'Delivered', icon: Package },
];

export default function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ order: Order }>(`/api/orders/${id}`)
      .then((res) => setOrder(res.order))
      .catch(() => setOrder(null))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-10">
        <div className="h-72 bg-white rounded-md border animate-pulse" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-lg mx-auto px-4 py-14 text-center">
        <div className="bg-white rounded-md border p-8 space-y-3">
          <h1 className="text-xl font-bold">Order not found</h1>
          <Link href="/orders" className="text-sm text-[#007185] hover:underline">
            Back to Your Orders
          </Link>
        </div>
      </div>
    );
  }

  const activeIdx = Math.max(
    0,
    STEPS.findIndex((s) => s.key === order.status)
  );

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-6 space-y-5">
      <div className="bg-emerald-50 border border-emerald-200 rounded-md p-5 flex items-center gap-3">
        <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
        <div>
          <h1 className="text-xl font-bold text-emerald-900">
            Thank you! Order {order.order_number} is {order.status}.
          </h1>
          <p className="text-sm text-emerald-800">
            Estimated delivery: <strong>{new Date(order.estimated_delivery).toLocaleDateString()}</strong>
          </p>
        </div>
      </div>

      {/* Progress Tracker */}
      <div className="bg-white rounded-md border border-gray-200 p-6">
        <div className="grid grid-cols-4 gap-2">
          {STEPS.map((step, i) => {
            const Icon = step.icon;
            const done = i <= activeIdx;
            return (
              <div key={step.key} className="flex flex-col items-center text-center">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center mb-2 ${
                    done ? 'bg-[#007185] text-white' : 'bg-gray-100 text-gray-400'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className={`text-xs font-semibold ${done ? 'text-[#0f1111]' : 'text-gray-400'}`}>
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white rounded-md border border-gray-200 p-5 text-sm space-y-1">
          <h2 className="font-bold mb-2">Shipping Address</h2>
          <p className="font-medium">{order.shipping_address.fullName}</p>
          <p>{order.shipping_address.street}</p>
          <p>
            {order.shipping_address.city}, {order.shipping_address.state}{' '}
            {order.shipping_address.postalCode}
          </p>
          <p>{order.shipping_address.country}</p>
          <p className="text-gray-500 pt-1">{order.shipping_address.phone}</p>
        </div>

        <div className="bg-white rounded-md border border-gray-200 p-5 text-sm space-y-1.5">
          <h2 className="font-bold mb-2">Payment Summary</h2>
          <div className="flex justify-between">
            <span className="text-gray-600">Method:</span>
            <span className="uppercase font-medium">{order.payment_method}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Subtotal:</span>
            <span>{formatCurrency(order.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Shipping:</span>
            <span>{order.shipping_fee === 0 ? 'FREE' : formatCurrency(order.shipping_fee)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">GST (18%):</span>
            <span>{formatCurrency(order.tax)}</span>
          </div>
          <div className="flex justify-between font-bold text-base border-t pt-2">
            <span>Total:</span>
            <span>{formatCurrency(order.total)}</span>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-md border border-gray-200 p-5">
        <h2 className="font-bold mb-3">Items in this order</h2>
        <div className="divide-y">
          {order.items.map((item, idx) => (
            <div key={idx} className="py-3 flex items-center gap-4 text-sm">
              <img
                src={item.image_url}
                alt={item.title}
                className="w-16 h-16 rounded object-cover bg-gray-100 shrink-0"
              />
              <div className="flex-1 min-w-0">
                <p className="font-medium">{item.title}</p>
                <p className="text-xs text-gray-500">
                  Qty {item.quantity} × {formatCurrency(item.unit_price)}
                </p>
              </div>
              <p className="font-semibold">{formatCurrency(item.line_total)}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex gap-3">
        <Link
          href="/orders"
          className="px-5 py-2 rounded-full border border-gray-300 bg-white hover:bg-gray-50 text-sm font-medium"
        >
          All Orders
        </Link>
        <Link
          href="/search"
          className="px-5 py-2 rounded-full bg-[#ffd814] hover:bg-[#f7ca00] text-sm font-semibold"
        >
          Continue Shopping
        </Link>
      </div>
    </div>
  );
}
