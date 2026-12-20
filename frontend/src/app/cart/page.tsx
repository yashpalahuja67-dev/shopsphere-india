'use client';

import Link from 'next/link';
import { Trash2, ShoppingBag, ShieldCheck, CheckCircle2, Zap } from 'lucide-react';
import { useCart } from '@/context/CartContext';
import { formatCurrency } from '@/lib/api';
import { useToast } from '@/components/Providers';

export default function CartPage() {
  const { cart, updateQuantity, removeItem, clearCart } = useCart();
  const { showToast } = useToast();

  const freeShippingRemaining = Math.max(0, 499 - cart.subtotal);

  const handleQty = async (productId: string, qty: number) => {
    try {
      await updateQuantity(productId, qty);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update quantity', 'error');
    }
  };

  if (cart.items.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-14">
        <div className="bg-white rounded-md border border-gray-200 p-10 text-center space-y-4">
          <ShoppingBag className="w-14 h-14 mx-auto text-gray-300" />
          <h1 className="text-2xl font-bold">Your ShopSphere Cart is empty</h1>
          <p className="text-sm text-gray-600 max-w-md mx-auto">
            Browse deals on electronics, laptops, espresso gear, fashion, and books to add items to your cart.
          </p>
          <Link
            href="/search"
            className="inline-block bg-[#ffd814] hover:bg-[#f7ca00] border border-[#fcd200] px-6 py-2.5 rounded-full text-sm font-semibold"
          >
            Continue Shopping
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
      {/* Cart Items */}
      <section className="bg-white rounded-md border border-gray-200 p-5 sm:p-6">
        <div className="flex items-end justify-between border-b pb-3 mb-4">
          <h1 className="text-2xl font-semibold">Shopping Cart</h1>
          <button
            type="button"
            onClick={() => clearCart()}
            className="text-xs text-[#007185] hover:underline cursor-pointer"
          >
            Clear cart
          </button>
        </div>

        <div className="divide-y">
          {cart.items.map((item) => (
            <div key={item.product_id} className="py-5 flex gap-4 sm:gap-6">
              <Link href={`/products/${item.slug}`} className="w-24 h-24 sm:w-32 sm:h-32 shrink-0 bg-gray-100 rounded overflow-hidden">
                <img src={item.image_url} alt={item.title} className="w-full h-full object-cover" />
              </Link>

              <div className="flex-1 min-w-0 flex flex-col">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <Link
                    href={`/products/${item.slug}`}
                    className="font-medium text-sm sm:text-base text-[#0f1111] hover:text-[#c7511f] line-clamp-2"
                  >
                    {item.title}
                  </Link>
                  <p className="text-lg font-bold shrink-0">{formatCurrency(item.line_total)}</p>
                </div>

                <p className="text-xs text-gray-500 mt-0.5">{item.brand}</p>
                <p className="text-xs text-emerald-700 font-medium mt-1">In Stock</p>
                {item.is_prime && (
                  <span className="inline-flex items-center gap-0.5 text-xs font-extrabold italic text-[#00a8e1] mt-1">
                    <Zap className="w-3 h-3 fill-[#ff9900] text-[#ff9900]" />
                    express
                  </span>
                )}

                <div className="flex flex-wrap items-center gap-4 mt-auto pt-3">
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-gray-600">Qty:</label>
                    <select
                      value={item.quantity}
                      onChange={(e) => handleQty(item.product_id, Number(e.target.value))}
                      className="border border-gray-300 rounded-md px-2 py-1 text-sm bg-[#f0f2f2]"
                    >
                      {Array.from({ length: Math.min(20, Math.max(item.quantity, item.stock || 10)) }).map((_, i) => (
                        <option key={i + 1} value={i + 1}>
                          {i + 1}
                        </option>
                      ))}
                    </select>
                  </div>

                  <span className="text-gray-300">|</span>

                  <button
                    type="button"
                    onClick={() => removeItem(item.product_id)}
                    className="text-xs text-[#007185] hover:text-red-600 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="text-right pt-4 border-t text-lg">
          Subtotal ({cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'}):{' '}
          <strong className="font-bold">{formatCurrency(cart.subtotal)}</strong>
        </div>
      </section>

      {/* Summary Sidebar */}
      <aside className="bg-white rounded-md border border-gray-200 p-5 h-fit space-y-4">
        {freeShippingRemaining === 0 ? (
          <p className="text-xs text-emerald-700 flex items-start gap-1.5 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            Your order qualifies for FREE Express Shipping!
          </p>
        ) : (
          <p className="text-xs text-gray-700">
            Add <strong>{formatCurrency(freeShippingRemaining)}</strong> more to qualify for FREE Shipping.
          </p>
        )}

        <div className="space-y-1.5 text-sm border-t pt-3">
          <div className="flex justify-between">
            <span className="text-gray-600">Subtotal ({cart.itemCount} items):</span>
            <span>{formatCurrency(cart.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Shipping:</span>
            <span className={cart.shippingFee === 0 ? 'text-emerald-700 font-medium' : ''}>
              {cart.shippingFee === 0 ? 'FREE' : formatCurrency(cart.shippingFee)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">Estimated GST (18%):</span>
            <span>{formatCurrency(cart.tax)}</span>
          </div>
          <div className="flex justify-between font-bold text-lg border-t pt-2 mt-2">
            <span>Total:</span>
            <span>{formatCurrency(cart.total)}</span>
          </div>
        </div>

        <Link
          href="/checkout"
          className="block w-full text-center bg-[#ffd814] hover:bg-[#f7ca00] border border-[#fcd200] py-2.5 rounded-full text-sm font-semibold transition-colors"
        >
          Proceed to Checkout
        </Link>

        <p className="text-[11px] text-gray-500 flex items-center justify-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5" /> Protected by ShopSphere Guarantee
        </p>
      </aside>
    </div>
  );
}
