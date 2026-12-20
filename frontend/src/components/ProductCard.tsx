'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ShoppingCart, Check, Heart } from 'lucide-react';
import { StarRating } from './StarRating';
import { formatCurrency, getDiscountPercent } from '@/lib/api';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/components/Providers';
import type { Product } from '@/lib/types';

function getDeliveryDateLabel(): string {
  const d = new Date();
  d.setDate(d.getDate() + 2);
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

interface ProductCardProps {
  product: Product;
  badge?: 'best-seller' | 'deal' | 'overall-pick';
  compact?: boolean;
}

export function ProductCard({ product, badge, compact = false }: ProductCardProps) {
  const { addToCart } = useCart();
  const { showToast } = useToast();
  const [adding, setAdding] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [saved, setSaved] = useState(false);
  const [imgError, setImgError] = useState(false);

  const discount = getDiscountPercent(product.price, product.original_price);
  const deliveryLabel = getDeliveryDateLabel();

  const formattedInr = new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(product.price);

  const handleAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (product.stock <= 0 || adding) return;
    setAdding(true);
    try {
      await addToCart(product, 1);
      setJustAdded(true);
      showToast(`Added "${product.title.slice(0, 32)}..." to cart`);
      setTimeout(() => setJustAdded(false), 1400);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add to cart', 'error');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="group bg-white rounded-lg border border-gray-200/90 hover:border-gray-300 hover:shadow-lg transition-all duration-200 flex flex-col overflow-hidden h-full">
      {/* Crisp Product Image Stage */}
      <Link
        href={`/products/${product.slug}`}
        className={`relative block bg-[#f7f8f8] overflow-hidden shrink-0 ${
          compact ? 'h-44' : 'h-52'
        }`}
      >
        {/* Top-left merchandising badge */}
        <div className="absolute top-2 left-2 z-10 flex flex-col gap-1 items-start">
          {badge === 'best-seller' && (
            <span className="bg-[#e67a00] text-white text-[10px] font-bold px-2 py-0.5 rounded-sm uppercase tracking-wide shadow-xs">
              Best Seller
            </span>
          )}
          {badge === 'overall-pick' && (
            <span className="bg-[#232f3e] text-white text-[10px] font-bold px-2 py-0.5 rounded-sm tracking-wide shadow-xs">
              Overall <span className="text-[#ff9900]">Pick</span>
            </span>
          )}
          {discount !== null && (
            <span className="bg-[#cc0c39] text-white text-[11px] font-bold px-2 py-0.5 rounded-sm shadow-xs">
              -{discount}%
            </span>
          )}
        </div>

        {/* Hover wishlist toggle */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setSaved((s) => !s);
            showToast(saved ? 'Removed from saved items' : 'Saved to your list');
          }}
          aria-label="Save item"
          className="absolute top-2 right-2 z-10 w-8 h-8 rounded-full bg-white/90 hover:bg-white shadow-sm border border-gray-200 flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
        >
          <Heart className={`w-4 h-4 ${saved ? 'fill-[#cc0c39] text-[#cc0c39]' : 'text-gray-600'}`} />
        </button>

        {!imgError ? (
          <img
            src={product.image_url}
            alt={product.title}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400 text-sm font-medium p-4 text-center">
            {product.brand}
          </div>
        )}
      </Link>

      {/* Content — flex-1 + mt-auto guarantees perfectly aligned CTAs across rows */}
      <div className="p-3.5 flex flex-col flex-1">
        <span className="text-[11px] text-[#565959] font-medium mb-0.5 truncate">
          {product.brand}
        </span>

        <Link
          href={`/products/${product.slug}`}
          className="text-[13.5px] font-medium text-[#0f1111] hover:text-[#c7511f] line-clamp-2 leading-[1.35] min-h-[2.7em] mb-1.5"
        >
          {product.title}
        </Link>

        {/* Rating row */}
        <div className="flex items-center gap-1.5 mb-2">
          <span className="text-xs font-semibold text-[#0f1111]">
            {product.rating_avg > 0 ? product.rating_avg.toFixed(1) : 'New'}
          </span>
          <StarRating rating={product.rating_avg} />
          <span className="text-xs text-[#007185]">
            ({product.review_count})
          </span>
        </div>

        {/* Footer anchored to bottom so every button aligns horizontally */}
        <div className="mt-auto space-y-2">
          <div>
            {badge === 'deal' && discount !== null && (
              <p className="text-[11px] font-bold text-[#cc0c39] mb-0.5">Limited time deal</p>
            )}
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-[#0f1111] flex items-start font-semibold leading-none">
                <span className="text-xs mt-0.5 font-medium mr-0.5">₹</span>
                <span className="text-[22px] tracking-tight">{formattedInr}</span>
              </span>
              {product.original_price && product.original_price > product.price && (
                <span className="text-xs text-[#565959]">
                  M.R.P.: <span className="line-through">{formatCurrency(product.original_price)}</span>
                </span>
              )}
            </div>
          </div>

          {/* Express / Delivery Promise */}
          <div className="text-[11.5px] text-[#0f1111] leading-snug">
            {product.is_prime ? (
              <p>
                <span className="font-extrabold italic text-[#00a8e1] tracking-tight mr-1">
                  ✓express
                </span>
                <span className="text-gray-600">FREE delivery </span>
                <strong className="font-semibold">{deliveryLabel}</strong>
              </p>
            ) : (
              <p className="text-gray-600">Standard shipping available</p>
            )}
            {product.stock > 0 && product.stock <= 15 && (
              <p className="text-[11px] font-medium text-[#b12704] mt-0.5">
                Only {product.stock} left in stock
              </p>
            )}
          </div>

          <button
            onClick={handleAdd}
            disabled={product.stock <= 0 || adding}
            className={`w-full py-2 px-3 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs ${
              justAdded
                ? 'bg-emerald-600 text-white'
                : 'bg-[#ffd814] hover:bg-[#f7ca00] active:bg-[#f0b800] text-[#0f1111] border border-[#fcd200]'
            }`}
          >
            {product.stock <= 0 ? (
              'Out of Stock'
            ) : justAdded ? (
              <>
                <Check className="w-3.5 h-3.5" /> Added to Cart
              </>
            ) : (
              <>
                <ShoppingCart className="w-3.5 h-3.5" />
                {adding ? 'Adding...' : 'Add to Cart'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
