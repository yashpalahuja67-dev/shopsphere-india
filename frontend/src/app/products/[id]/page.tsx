'use client';

import { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Truck,
  CheckCircle2,
  ShoppingCart,
  Zap,
  ChevronRight,
} from 'lucide-react';
import { apiFetch, formatCurrency, getDiscountPercent } from '@/lib/api';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/Providers';
import { StarRating } from '@/components/StarRating';
import { ProductCard } from '@/components/ProductCard';
import type { Product, Review } from '@/lib/types';

interface ProductDetailPayload {
  product: Product;
  reviews: Review[];
  ratingBreakdown: Record<string, number>;
  related: Product[];
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { addToCart } = useCart();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [data, setData] = useState<ProductDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [submittingCart, setSubmittingCart] = useState(false);

  // Review form state
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProduct = () => {
    setLoading(true);
    apiFetch<ProductDetailPayload>(`/api/products/${encodeURIComponent(id)}`)
      .then((res) => {
        setData(res);
        setActiveImage(res.product.gallery?.[0] ?? res.product.image_url);
      })
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProduct();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-10">
        <div className="bg-white rounded-md p-8 h-[480px] animate-pulse border" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center bg-white mt-8 rounded-md border">
        <h1 className="text-2xl font-bold mb-2">Product not found</h1>
        <p className="text-sm text-gray-600 mb-6">
          This item may have been removed or the URL is incorrect.
        </p>
        <Link
          href="/search"
          className="inline-block bg-[#ffd814] hover:bg-[#f7ca00] px-6 py-2.5 rounded-full text-sm font-semibold"
        >
          Browse Products
        </Link>
      </div>
    );
  }

  const { product, reviews, ratingBreakdown, related } = data;
  const gallery = product.gallery && product.gallery.length > 0 ? product.gallery : [product.image_url];
  const discount = getDiscountPercent(product.price, product.original_price);
  const totalReviews = Math.max(1, reviews.length);

  const handleAddToCart = async (goToCheckout = false) => {
    setSubmittingCart(true);
    try {
      await addToCart(product, quantity);
      showToast(`Added ${quantity} item(s) to cart`);
      if (goToCheckout) {
        router.push('/checkout');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add to cart', 'error');
    } finally {
      setSubmittingCart(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push('/login');
      return;
    }
    setSubmittingReview(true);
    try {
      await apiFetch(`/api/products/${product.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ rating: reviewRating, title: reviewTitle, body: reviewBody }),
      });
      setReviewTitle('');
      setReviewBody('');
      setReviewRating(5);
      showToast('Review submitted — thank you!');
      loadProduct();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit review', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-5 space-y-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1 text-xs text-gray-600">
        <Link href="/" className="hover:underline">Home</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link
          href={`/search?category=${encodeURIComponent(product.category_slug)}`}
          className="hover:underline"
        >
          {product.category_name}
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-gray-900 truncate max-w-xs">{product.title}</span>
      </nav>

      {/* Main Product Grid */}
      <div className="bg-white rounded-md border border-gray-200 p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-[1fr_1.1fr_310px] gap-8">
        {/* Image Gallery */}
        <div className="flex flex-col-reverse sm:flex-row gap-3">
          {gallery.length > 1 && (
            <div className="flex sm:flex-col gap-2">
              {gallery.map((imgUrl, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImage(imgUrl)}
                  className={`w-16 h-16 rounded border-2 overflow-hidden shrink-0 cursor-pointer ${
                    activeImage === imgUrl ? 'border-[#e77600]' : 'border-gray-200'
                  }`}
                >
                  <img src={imgUrl} alt={`${product.title} thumbnail ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
          <div className="flex-1 bg-[#f8f9fa] rounded-md border border-gray-100 overflow-hidden aspect-square">
            <img
              src={activeImage || product.image_url}
              alt={product.title}
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* Center Info */}
        <div className="space-y-4">
          <div>
            <Link
              href={`/search?brand=${encodeURIComponent(product.brand)}`}
              className="text-xs font-semibold text-[#007185] hover:underline"
            >
              Visit the {product.brand} Store
            </Link>
            <h1 className="text-2xl font-semibold text-[#0f1111] leading-snug mt-1">
              {product.title}
            </h1>
          </div>

          <div className="flex items-center gap-3 pb-3 border-b">
            <span className="text-sm font-medium">{product.rating_avg.toFixed(1)}</span>
            <StarRating rating={product.rating_avg} size="md" />
            <a href="#reviews" className="text-sm text-[#007185] hover:underline">
              {product.review_count} {product.review_count === 1 ? 'rating' : 'ratings'}
            </a>
          </div>

          <div>
            <div className="flex items-baseline gap-2.5">
              {discount !== null && (
                <span className="text-2xl font-light text-[#cc0c39]">-{discount}%</span>
              )}
              <span className="text-3xl font-semibold text-[#0f1111]">
                {formatCurrency(product.price)}
              </span>
            </div>
            {product.original_price && product.original_price > product.price && (
              <p className="text-xs text-gray-500 mt-1">
                M.R.P.: <span className="line-through">{formatCurrency(product.original_price)}</span>
                <span className="ml-2 text-gray-600">Inclusive of all taxes</span>
              </p>
            )}
            {product.is_prime && (
              <div className="mt-2 inline-flex items-center gap-1 text-xs">
                <span className="inline-flex items-center gap-0.5 font-extrabold italic text-[#00a8e1]">
                  <Zap className="w-3.5 h-3.5 fill-[#ff9900] text-[#ff9900]" />
                  express
                </span>
                <span className="text-gray-600">FREE Next-Day Delivery eligible</span>
              </div>
            )}
          </div>

          <p className="text-sm text-gray-700 leading-relaxed">{product.description}</p>

          {product.highlights && product.highlights.length > 0 && (
            <div className="pt-2">
              <h2 className="font-bold text-sm mb-2">About this item</h2>
              <ul className="list-disc pl-5 space-y-1.5 text-sm text-gray-700">
                {product.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>
          )}

          {product.specs && Object.keys(product.specs).length > 0 && (
            <div className="pt-3">
              <h2 className="font-bold text-sm mb-2">Specifications</h2>
              <dl className="grid grid-cols-2 gap-y-1.5 text-xs border-t pt-2">
                {Object.entries(product.specs).map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="font-semibold text-gray-600 pr-2">{k}</dt>
                    <dd className="text-gray-900">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>

        {/* Buy Box */}
        <aside className="border border-gray-300 rounded-lg p-5 h-fit space-y-4">
          <p className="text-2xl font-semibold text-[#0f1111]">
            {formatCurrency(product.price)}
          </p>

          <div className="text-sm space-y-1">
            <p className="text-gray-700 flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-[#007185]" />
              <span>
                FREE delivery <strong className="text-gray-900">Tomorrow</strong>
              </span>
            </p>
            {product.stock > 0 ? (
              <p className="text-emerald-700 font-semibold">
                In Stock ({product.stock} available)
              </p>
            ) : (
              <p className="text-red-600 font-semibold">Currently unavailable</p>
            )}
          </div>

          {product.stock > 0 && (
            <div>
              <label htmlFor="qty-select" className="text-xs font-medium text-gray-600 block mb-1">
                Quantity
              </label>
              <select
                id="qty-select"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="w-full border border-gray-300 rounded-md px-3 py-1.5 bg-[#f0f2f2] text-sm"
              >
                {Array.from({ length: Math.min(10, product.stock) }).map((_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {i + 1}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={product.stock <= 0 || submittingCart}
              onClick={() => handleAddToCart(false)}
              className="w-full py-2.5 rounded-full bg-[#ffd814] hover:bg-[#f7ca00] border border-[#fcd200] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <ShoppingCart className="w-4 h-4" /> Add to Cart
            </button>
            <button
              type="button"
              disabled={product.stock <= 0 || submittingCart}
              onClick={() => handleAddToCart(true)}
              className="w-full py-2.5 rounded-full bg-[#ffa41c] hover:bg-[#fa8900] border border-[#ff8f00] text-sm font-semibold cursor-pointer disabled:opacity-50"
            >
              Buy Now
            </button>
          </div>

          <div className="pt-3 border-t text-xs text-gray-600 space-y-1.5">
            <p className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-gray-500" /> Secure transaction
            </p>
            <p>SKU: {product.sku}</p>
            <p>Ships from &amp; sold by ShopSphere</p>
          </div>
        </aside>
      </div>

      {/* Customer Reviews */}
      <section id="reviews" className="bg-white rounded-md border border-gray-200 p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-8">
        <div>
          <h2 className="text-xl font-bold mb-2">Customer Reviews</h2>
          <div className="flex items-center gap-2 mb-1">
            <StarRating rating={product.rating_avg} size="md" />
            <span className="font-semibold text-sm">{product.rating_avg.toFixed(1)} out of 5</span>
          </div>
          <p className="text-xs text-gray-500 mb-4">{product.review_count} global ratings</p>

          <div className="space-y-2 mb-6">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = ratingBreakdown[String(star)] ?? 0;
              const pct = reviews.length > 0 ? Math.round((count / totalReviews) * 100) : 0;
              return (
                <div key={star} className="flex items-center gap-2 text-xs">
                  <span className="w-10 text-[#007185] font-medium">{star} star</span>
                  <div className="flex-1 h-4 bg-gray-100 rounded border border-gray-200 overflow-hidden">
                    <div className="h-full bg-[#ffa41c]" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="w-9 text-right text-gray-600">{pct}%</span>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleReviewSubmit} className="border-t pt-5 space-y-3">
            <h3 className="font-bold text-sm">Review this product</h3>
            <div>
              <span className="text-xs text-gray-600 block mb-1">Your rating</span>
              <StarRating rating={reviewRating} interactive onChange={setReviewRating} size="lg" />
            </div>
            <input
              type="text"
              required
              placeholder="Headline for your review"
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={3}
              placeholder="What did you like or dislike?"
              value={reviewBody}
              onChange={(e) => setReviewBody(e.target.value)}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-2 rounded-full bg-white hover:bg-gray-50 border border-gray-300 text-sm font-medium cursor-pointer disabled:opacity-50"
            >
              {user ? (submittingReview ? 'Submitting...' : 'Submit Review') : 'Sign in to write a review'}
            </button>
          </form>
        </div>

        <div className="space-y-5">
          <h3 className="font-bold text-base">Top Reviews</h3>
          {reviews.length === 0 ? (
            <p className="text-sm text-gray-500">No reviews yet. Be the first to review this product!</p>
          ) : (
            reviews.map((rev) => (
              <article key={rev.id} className="border-b last:border-b-0 pb-5 last:pb-0 space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-[#232f3e] text-white text-xs font-bold flex items-center justify-center">
                    {rev.author_name.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-sm font-medium">{rev.author_name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <StarRating rating={rev.rating} />
                  <h4 className="font-bold text-sm">{rev.title}</h4>
                </div>
                <div className="flex items-center gap-3 text-xs text-gray-500">
                  <span>{new Date(rev.created_at).toLocaleDateString()}</span>
                  {rev.verified_purchase && (
                    <span className="text-[#c45500] font-semibold flex items-center gap-0.5">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Verified Purchase
                    </span>
                  )}
                </div>
                <p className="text-sm text-gray-700 leading-relaxed">{rev.body}</p>
              </article>
            ))
          )}
        </div>
      </section>

      {/* Related products */}
      {related.length > 0 && (
        <section className="bg-white rounded-md border border-gray-200 p-5">
          <h2 className="text-xl font-bold mb-4">Products related to this item</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
