'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock, CreditCard, Banknote, Smartphone } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/components/Providers';
import { apiFetch, formatCurrency } from '@/lib/api';
import type { Order } from '@/lib/types';

export default function CheckoutPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { cart, refreshCart } = useCart();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(user?.name ?? '');

  useEffect(() => {
    if (user?.name && !fullName) {
      setFullName(user.name);
    }
  }, [user, fullName]);
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('India');
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'cod' | 'wallet'>('upi');
  const [placing, setPlacing] = useState(false);

  if (!authLoading && !user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-14">
        <div className="bg-white rounded-md border border-gray-200 p-8 text-center space-y-4">
          <Lock className="w-10 h-10 mx-auto text-[#ff9900]" />
          <h1 className="text-xl font-bold">Sign in to complete checkout</h1>
          <p className="text-sm text-gray-600">
            Your cart items will automatically stay saved when you sign in.
          </p>
          <div className="flex justify-center gap-3">
            <Link
              href="/login?next=/checkout"
              className="bg-[#ffd814] hover:bg-[#f7ca00] border border-[#fcd200] px-6 py-2 rounded-full text-sm font-semibold"
            >
              Sign in
            </Link>
            <Link
              href="/register?next=/checkout"
              className="bg-white hover:bg-gray-50 border border-gray-300 px-6 py-2 rounded-full text-sm font-semibold"
            >
              Create account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (cart.items.length === 0) {
    return (
      <div className="max-w-lg mx-auto px-4 py-14">
        <div className="bg-white rounded-md border border-gray-200 p-8 text-center space-y-4">
          <h1 className="text-xl font-bold">Nothing to check out yet</h1>
          <Link
            href="/search"
            className="inline-block bg-[#ffd814] hover:bg-[#f7ca00] px-6 py-2 rounded-full text-sm font-semibold"
          >
            Shop Products
          </Link>
        </div>
      </div>
    );
  }

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlacing(true);
    try {
      const res = await apiFetch<{ order: Order }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          shippingAddress: {
            fullName: fullName || user?.name || 'Customer',
            phone,
            street,
            city,
            state,
            postalCode,
            country,
          },
          paymentMethod,
        }),
      });
      await refreshCart();
      showToast(`Order ${res.order.order_number} confirmed!`);
      router.push(`/orders/${res.order.id}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Checkout failed', 'error');
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-6 py-6">
      <h1 className="text-2xl font-bold mb-5">Checkout ({cart.itemCount} items)</h1>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
        <div className="space-y-5">
          {/* Shipping Address */}
          <section className="bg-white rounded-md border border-gray-200 p-6 space-y-4">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#131921] text-white text-xs flex items-center justify-center">1</span>
              Shipping Address
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Full Name</label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Mobile Number</label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1">Flat, House no., Building, Street</label>
                <input
                  required
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="42 MG Road, Indiranagar"
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Town / City</label>
                <input
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Bengaluru"
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">State</label>
                <input
                  required
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="Karnataka"
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">PIN Code</label>
                <input
                  required
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="560038"
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Country</label>
                <input
                  required
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                />
              </div>
            </div>
          </section>

          {/* Payment Method */}
          <section className="bg-white rounded-md border border-gray-200 p-6 space-y-3">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#131921] text-white text-xs flex items-center justify-center">2</span>
              Payment Method
            </h2>
            <p className="text-xs text-gray-500">Demo checkout — no real card will be charged.</p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              {[
                { id: 'upi', label: 'UPI (GPay / PhonePe)', icon: Smartphone },
                { id: 'card', label: 'Credit / Debit Card', icon: CreditCard },
                { id: 'cod', label: 'Cash on Delivery', icon: Banknote },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = paymentMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPaymentMethod(opt.id as 'upi' | 'card' | 'cod' | 'wallet')}
                    className={`flex items-center gap-2.5 p-3.5 rounded-md border text-sm font-medium cursor-pointer transition-colors ${
                      active
                        ? 'border-[#e77600] bg-amber-50 text-[#0f1111]'
                        : 'border-gray-300 hover:bg-gray-50 text-gray-700'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Review Items */}
          <section className="bg-white rounded-md border border-gray-200 p-6 space-y-3">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-[#131921] text-white text-xs flex items-center justify-center">3</span>
              Review Items
            </h2>
            <div className="divide-y">
              {cart.items.map((item) => (
                <div key={item.product_id} className="py-3 flex items-center gap-3 text-sm">
                  <img
                    src={item.image_url}
                    alt={item.title}
                    className="w-14 h-14 rounded object-cover bg-gray-100 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate">{item.title}</p>
                    <p className="text-xs text-gray-500">Qty: {item.quantity}</p>
                  </div>
                  <p className="font-semibold">{formatCurrency(item.line_total)}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Order Summary */}
        <aside className="bg-white rounded-md border border-gray-200 p-5 h-fit space-y-4">
          <button
            type="submit"
            disabled={placing}
            className="w-full py-2.5 rounded-full bg-[#ffd814] hover:bg-[#f7ca00] border border-[#fcd200] text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {placing ? 'Placing order...' : 'Place your order'}
          </button>

          <p className="text-[11px] text-center text-gray-500">
            By placing your order, stock is reserved and decremented inside a PostgreSQL transaction.
          </p>

          <div className="border-t pt-3 space-y-2 text-sm">
            <h3 className="font-bold">Order Summary</h3>
            <div className="flex justify-between text-gray-600">
              <span>Items ({cart.itemCount}):</span>
              <span>{formatCurrency(cart.subtotal)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Shipping &amp; handling:</span>
              <span>{cart.shippingFee === 0 ? 'FREE' : formatCurrency(cart.shippingFee)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Estimated GST (18%):</span>
              <span>{formatCurrency(cart.tax)}</span>
            </div>
            <div className="flex justify-between font-bold text-lg text-[#b12704] border-t pt-2">
              <span>Order total:</span>
              <span>{formatCurrency(cart.total)}</span>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
