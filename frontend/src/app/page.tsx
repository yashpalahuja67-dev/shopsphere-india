'use client';

import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Truck,
  ShieldCheck,
  RotateCcw,
  Headphones,
  ArrowRight,
  Package,
  ShoppingCart,
} from 'lucide-react';
import { apiFetch, formatCurrency, getDiscountPercent } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { ProductCard } from '@/components/ProductCard';
import type { Category, Product } from '@/lib/types';

const HERO_SLIDES = [
  {
    id: 'tech',
    eyebrow: 'Great Indian Tech Festival',
    title: 'Up to 30% off top headphones, laptops & more',
    subtitle: 'Upgrade your everyday sound, workflow, and creator setup with next-day delivery across India.',
    ctaLabel: 'Shop Tech Deals',
    ctaHref: '/search?category=electronics',
    image: 'https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=1800&q=85',
    accent: 'from-[#0f172a]/90 via-[#0f172a]/60 to-transparent',
  },
  {
    id: 'home',
    eyebrow: 'Home & Kitchen Refresh',
    title: 'Craft café-quality mornings right at home',
    subtitle: 'Espresso machines, tri-ply cookware, and modern desk lighting at everyday low prices.',
    ctaLabel: 'Explore Home & Kitchen',
    ctaHref: '/search?category=home-kitchen',
    image: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1800&q=85',
    accent: 'from-[#1f1610]/90 via-[#1f1610]/55 to-transparent',
  },
  {
    id: 'style',
    eyebrow: 'Active & Everyday Style',
    title: 'Built to move — footwear, travel packs & gear',
    subtitle: 'Free delivery on orders over ₹499 and effortless 30-day returns on every item.',
    ctaLabel: 'Shop New Arrivals',
    ctaHref: '/search?category=fashion',
    image: 'https://images.unsplash.com/photo-1556906781-9a412961c28c?w=1800&q=85',
    accent: 'from-[#111827]/90 via-[#111827]/55 to-transparent',
  },
];

function useDealCountdown() {
  const [secondsLeft, setSecondsLeft] = useState(4 * 3600 + 27 * 60 + 18);
  useEffect(() => {
    const id = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 4 * 3600 + 59 * 60 + 59));
    }, 1000);
    return () => clearInterval(id);
  }, []);
  const h = String(Math.floor(secondsLeft / 3600)).padStart(2, '0');
  const m = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, '0');
  const s = String(secondsLeft % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export default function HomePage() {
  const { user } = useAuth();
  const { cart } = useCart();
  const countdown = useDealCountdown();
  const dealsScrollRef = useRef<HTMLDivElement>(null);

  const [slideIdx, setSlideIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setSlideIdx((i) => (i + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [paused]);

  useEffect(() => {
    Promise.all([
      apiFetch<{ categories: Category[] }>('/api/categories'),
      apiFetch<{ items: Product[] }>('/api/products?limit=48'),
    ])
      .then(([catRes, prodRes]) => {
        setCategories(catRes.categories);
        setAllProducts(prodRes.items);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to reach store server');
      })
      .finally(() => setLoading(false));
  }, []);

  // Smart curation so product cards don't repeat identically across sections
  const sortedByDiscount = [...allProducts]
    .filter((p) => p.original_price && p.original_price > p.price)
    .sort((a, b) => {
      const da = ((a.original_price ?? a.price) - a.price) / (a.original_price ?? 1);
      const db = ((b.original_price ?? b.price) - b.price) / (b.original_price ?? 1);
      return db - da;
    });

  const dealOfDay = sortedByDiscount[0];
  const techItems = allProducts.filter(
    (p) => p.category_slug === 'electronics' || p.category_slug === 'computers'
  );
  const lifestyleItems = allProducts.filter(
    (p) =>
      p.category_slug === 'home-kitchen' ||
      p.category_slug === 'fashion' ||
      p.category_slug === 'books' ||
      p.category_slug === 'sports-fitness'
  );

  // Deduplicate featured rows so every section feels fresh
  const techShelf = techItems.slice(0, 4);
  const usedIds = new Set(techShelf.map((p) => p.id));
  const homeAndStyleShelf = lifestyleItems.filter((p) => !usedIds.has(p.id)).slice(0, 4);
  homeAndStyleShelf.forEach((p) => usedIds.add(p.id));
  const moreToExplore = allProducts.filter((p) => !usedIds.has(p.id)).slice(0, 4);

  const lightningDeals = sortedByDiscount.slice(0, 10);

  const scrollDeals = (dir: 'left' | 'right') => {
    dealsScrollRef.current?.scrollBy({
      left: dir === 'left' ? -560 : 560,
      behavior: 'smooth',
    });
  };

  const activeSlide = HERO_SLIDES[slideIdx];

  return (
    <div className="max-w-[1520px] mx-auto pb-4">
      {/* Full-Bleed Photographic Hero Carousel */}
      <section
        className="relative h-[320px] sm:h-[420px] lg:h-[470px] overflow-hidden bg-[#131921]"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        {HERO_SLIDES.map((slide, idx) => (
          <div
            key={slide.id}
            className={`absolute inset-0 transition-opacity duration-700 ${
              idx === slideIdx ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
            }`}
          >
            <img
              src={slide.image}
              alt={slide.title}
              className="w-full h-full object-cover object-center"
            />
            <div className={`absolute inset-0 bg-gradient-to-r ${slide.accent}`} />
            <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#e3e6e6] via-[#e3e6e6]/55 to-transparent" />
          </div>
        ))}

        {/* Slide Copy */}
        <div className="relative z-20 h-full flex flex-col justify-start pt-8 sm:pt-14 px-14 sm:px-20 max-w-2xl text-white">
          <span className="inline-block w-fit text-[11px] font-bold uppercase tracking-widest bg-[#ff9900] text-[#131921] px-2.5 py-1 rounded-sm mb-3">
            {activeSlide.eyebrow}
          </span>
          <h1 className="text-2xl sm:text-4xl lg:text-[42px] font-extrabold leading-[1.12] tracking-tight drop-shadow-sm mb-3">
            {activeSlide.title}
          </h1>
          <p className="text-sm sm:text-base text-gray-100/95 mb-5 max-w-lg drop-shadow-sm hidden sm:block">
            {activeSlide.subtitle}
          </p>
          <div className="flex items-center gap-3">
            <Link
              href={activeSlide.ctaHref}
              className="inline-flex items-center gap-2 bg-[#ffd814] hover:bg-[#f7ca00] text-[#0f1111] font-bold text-sm px-6 py-2.5 rounded-full shadow-md transition-colors"
            >
              {activeSlide.ctaLabel} <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/search"
              className="inline-flex items-center gap-1.5 bg-white/90 hover:bg-white text-[#0f1111] font-semibold text-sm px-5 py-2.5 rounded-full shadow-sm transition-colors"
            >
              Browse All
            </Link>
          </div>
        </div>

        {/* Left / Right Controls */}
        <button
          type="button"
          onClick={() => setSlideIdx((i) => (i - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
          aria-label="Previous slide"
          className="absolute left-2 sm:left-3 top-1/3 -translate-y-1/2 z-30 w-10 h-16 rounded-md hover:bg-black/25 text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-8 h-8 drop-shadow" />
        </button>
        <button
          type="button"
          onClick={() => setSlideIdx((i) => (i + 1) % HERO_SLIDES.length)}
          aria-label="Next slide"
          className="absolute right-2 sm:right-3 top-1/3 -translate-y-1/2 z-30 w-10 h-16 rounded-md hover:bg-black/25 text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <ChevronRight className="w-8 h-8 drop-shadow" />
        </button>

        {/* Slide Indicator Dots */}
        <div className="absolute right-6 sm:right-10 bottom-24 sm:bottom-36 z-30 flex items-center gap-2">
          {HERO_SLIDES.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSlideIdx(idx)}
              aria-label={`Go to slide ${idx + 1}`}
              className={`h-2 rounded-full transition-all cursor-pointer ${
                idx === slideIdx ? 'w-7 bg-[#ff9900]' : 'w-2 bg-white/60 hover:bg-white'
              }`}
            />
          ))}
        </div>
      </section>

      {/* Main Content Container Overlapping Hero Fade */}
      <div className="px-3 sm:px-5 -mt-16 sm:-mt-28 lg:-mt-32 relative z-20 space-y-5">
        {error && (
          <div className="bg-amber-50 border border-amber-300 text-amber-900 rounded-md p-4 text-sm shadow-sm">
            <strong>Storefront offline:</strong> {error}. Make sure the backend server is running on port 4000.
          </div>
        )}

        {/* Iconic Amazon-Style 4-Card Overlapping Grid */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Tech 4-Quadrant Mosaic */}
          <div className="bg-white rounded-md p-4 shadow-sm flex flex-col">
            <h2 className="text-[19px] font-bold text-[#0f1111] mb-3 leading-tight">
              Upgrade your tech setup
            </h2>
            <div className="grid grid-cols-2 gap-2.5 flex-1">
              {loading
                ? Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="bg-gray-100 rounded h-28 animate-pulse" />
                  ))
                : techItems.slice(0, 4).map((item) => (
                    <Link key={item.id} href={`/products/${item.slug}`} className="group block">
                      <div className="h-24 rounded bg-[#f7f8f8] overflow-hidden mb-1">
                        <img
                          src={item.image_url}
                          alt={item.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                      </div>
                      <p className="text-[11px] font-medium text-gray-800 truncate group-hover:text-[#c7511f]">
                        {item.brand}
                      </p>
                    </Link>
                  ))}
            </div>
            <Link
              href="/search?category=computers"
              className="text-[13px] font-medium text-[#007185] hover:text-[#c7511f] hover:underline mt-3 inline-block"
            >
              Shop computers &amp; tech
            </Link>
          </div>

          {/* Card 2: Home & Lifestyle 4-Quadrant Mosaic */}
          <div className="bg-white rounded-md p-4 shadow-sm flex flex-col">
            <h2 className="text-[19px] font-bold text-[#0f1111] mb-3 leading-tight">
              Refresh your home &amp; style
            </h2>
            <div className="grid grid-cols-2 gap-2.5 flex-1">
              {loading
                ? Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="bg-gray-100 rounded h-28 animate-pulse" />
                  ))
                : lifestyleItems.slice(0, 4).map((item) => (
                    <Link key={item.id} href={`/products/${item.slug}`} className="group block">
                      <div className="h-24 rounded bg-[#f7f8f8] overflow-hidden mb-1">
                        <img
                          src={item.image_url}
                          alt={item.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                      </div>
                      <p className="text-[11px] font-medium text-gray-800 truncate group-hover:text-[#c7511f]">
                        {item.category_name}
                      </p>
                    </Link>
                  ))}
            </div>
            <Link
              href="/search?category=home-kitchen"
              className="text-[13px] font-medium text-[#007185] hover:text-[#c7511f] hover:underline mt-3 inline-block"
            >
              Explore home &amp; style
            </Link>
          </div>

          {/* Card 3: Deal of the Day Spotlight */}
          <div className="bg-white rounded-md p-4 shadow-sm flex flex-col">
            <h2 className="text-[19px] font-bold text-[#0f1111] mb-3 leading-tight">
              Deal of the day
            </h2>
            {loading || !dealOfDay ? (
              <div className="flex-1 bg-gray-100 rounded animate-pulse min-h-[220px]" />
            ) : (
              <Link href={`/products/${dealOfDay.slug}`} className="group flex-1 flex flex-col">
                <div className="relative h-44 rounded bg-[#f7f8f8] overflow-hidden mb-2.5">
                  <span className="absolute top-2 left-2 z-10 bg-[#cc0c39] text-white text-xs font-bold px-2 py-0.5 rounded-sm">
                    -{getDiscountPercent(dealOfDay.price, dealOfDay.original_price)}% OFF
                  </span>
                  <img
                    src={dealOfDay.image_url}
                    alt={dealOfDay.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                </div>
                <p className="text-xs font-medium text-[#0f1111] line-clamp-2 group-hover:text-[#c7511f] mb-1">
                  {dealOfDay.title}
                </p>
                <div className="flex items-baseline gap-2">
                  <span className="text-lg font-bold text-[#cc0c39]">
                    {formatCurrency(dealOfDay.price)}
                  </span>
                  {dealOfDay.original_price && (
                    <span className="text-xs text-gray-500 line-through">
                      {formatCurrency(dealOfDay.original_price)}
                    </span>
                  )}
                </div>
              </Link>
            )}
            <Link
              href="/search?sort=price_asc"
              className="text-[13px] font-medium text-[#007185] hover:text-[#c7511f] hover:underline mt-3 inline-block"
            >
              See all deals
            </Link>
          </div>

          {/* Card 4: Personalized Welcome / Sign-In Card */}
          <div className="bg-white rounded-md p-4 shadow-sm flex flex-col justify-between gap-4">
            {user ? (
              <div className="space-y-3">
                <h2 className="text-[19px] font-bold text-[#0f1111] leading-tight">
                  Welcome back, {user.name.split(' ')[0]}
                </h2>
                <p className="text-xs text-gray-600">
                  Pick up where you left off with express checkout and live order tracking.
                </p>
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <Link
                    href="/orders"
                    className="border border-gray-200 rounded-md p-3 hover:bg-gray-50 text-center transition-colors"
                  >
                    <Package className="w-6 h-6 mx-auto text-[#007185] mb-1" />
                    <span className="text-xs font-semibold">Your Orders</span>
                  </Link>
                  <Link
                    href="/cart"
                    className="border border-gray-200 rounded-md p-3 hover:bg-gray-50 text-center transition-colors"
                  >
                    <ShoppingCart className="w-6 h-6 mx-auto text-[#ff9900] mb-1" />
                    <span className="text-xs font-semibold">Cart ({cart.itemCount})</span>
                  </Link>
                </div>
                {user.role === 'admin' && (
                  <Link
                    href="/admin"
                    className="block w-full text-center bg-[#232f3e] hover:bg-[#131921] text-white text-xs font-semibold py-2 rounded-md"
                  >
                    Open Seller Admin Console
                  </Link>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <h2 className="text-[19px] font-bold text-[#0f1111] leading-tight">
                  Sign in for the best experience
                </h2>
                <Link
                  href="/login"
                  className="block w-full text-center bg-[#ffd814] hover:bg-[#f7ca00] text-[#0f1111] text-[13px] font-semibold py-2 rounded-full border border-[#fcd200] shadow-xs transition-colors"
                >
                  Sign in securely
                </Link>
                <p className="text-xs text-center text-gray-600">
                  New to ShopSphere?{' '}
                  <Link href="/register" className="text-[#007185] hover:underline font-medium">
                    Create account
                  </Link>
                </p>
              </div>
            )}

            <div className="rounded-md bg-gradient-to-br from-[#232f3e] to-[#0f4c5c] p-4 text-white">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#febd69]">
                Express Benefit
              </p>
              <p className="text-sm font-bold leading-snug mt-0.5">
                Free Delivery on orders over ₹499 across India
              </p>
              <Link
                href="/search?prime=true"
                className="text-xs text-white/90 hover:text-white underline mt-2 inline-block"
              >
                Shop eligible items →
              </Link>
            </div>
          </div>
        </section>

        {/* Horizontal Lightning Deals Carousel with Countdown Timer */}
        <section className="bg-white rounded-md shadow-sm p-5 relative group/deals">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-xl font-bold text-[#0f1111]">Today&apos;s Lightning Deals</h2>
              <span className="inline-flex items-center gap-1.5 bg-[#cc0c39] text-white text-xs font-bold px-2.5 py-1 rounded-sm">
                <Clock className="w-3.5 h-3.5" /> Ends in {countdown}
              </span>
            </div>
            <Link
              href="/search?sort=price_asc"
              className="text-[13px] font-medium text-[#007185] hover:text-[#c7511f] hover:underline"
            >
              See all deals
            </Link>
          </div>

          <button
            type="button"
            onClick={() => scrollDeals('left')}
            aria-label="Scroll deals left"
            className="hidden sm:flex absolute left-2 top-[56%] -translate-y-1/2 z-10 w-10 h-16 bg-white/95 hover:bg-white border border-gray-200 shadow-md rounded-md items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-6 h-6 text-gray-700" />
          </button>

          <div
            ref={dealsScrollRef}
            className="flex gap-3.5 overflow-x-auto no-scrollbar pb-1 scroll-smooth"
          >
            {loading
              ? Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="w-[210px] h-64 shrink-0 bg-gray-100 rounded-md animate-pulse" />
                ))
              : lightningDeals.map((product) => {
                  const pct = getDiscountPercent(product.price, product.original_price);
                  return (
                    <Link
                      key={product.id}
                      href={`/products/${product.slug}`}
                      className="w-[205px] shrink-0 flex flex-col group"
                    >
                      <div className="h-40 rounded-md bg-[#f7f8f8] overflow-hidden mb-2 border border-gray-100">
                        <img
                          src={product.image_url}
                          alt={product.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                        />
                      </div>
                      <div className="flex items-center gap-1.5 mb-1">
                        {pct !== null && (
                          <span className="bg-[#cc0c39] text-white text-[11px] font-bold px-1.5 py-0.5 rounded-sm">
                            {pct}% off
                          </span>
                        )}
                        <span className="text-[11px] font-bold text-[#cc0c39]">
                          Limited time deal
                        </span>
                      </div>
                      <p className="text-sm font-bold text-[#0f1111]">
                        {formatCurrency(product.price)}{' '}
                        {product.original_price && (
                          <span className="text-xs font-normal text-gray-500 line-through">
                            {formatCurrency(product.original_price)}
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-gray-700 line-clamp-2 mt-0.5 group-hover:text-[#c7511f]">
                        {product.title}
                      </p>
                    </Link>
                  );
                })}
          </div>

          <button
            type="button"
            onClick={() => scrollDeals('right')}
            aria-label="Scroll deals right"
            className="hidden sm:flex absolute right-2 top-[56%] -translate-y-1/2 z-10 w-10 h-16 bg-white/95 hover:bg-white border border-gray-200 shadow-md rounded-md items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-6 h-6 text-gray-700" />
          </button>
        </section>

        {/* Best Sellers in Electronics & Tech (distinct items) */}
        <section className="bg-white rounded-md shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-[#0f1111]">Best Sellers in Electronics &amp; Tech</h2>
            <Link
              href="/search?category=electronics"
              className="text-[13px] font-medium text-[#007185] hover:text-[#c7511f] hover:underline"
            >
              Shop all tech
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {loading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-80 bg-gray-100 rounded-md animate-pulse" />
                ))
              : techShelf.map((product, i) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    badge={i === 0 ? 'best-seller' : i === 1 ? 'overall-pick' : undefined}
                  />
                ))}
          </div>
        </section>

        {/* 2-Column Editorial Promo Banners */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Link
            href="/search?category=home-kitchen"
            className="relative h-56 rounded-md overflow-hidden group shadow-sm"
          >
            <img
              src="https://images.unsplash.com/photo-1517668808822-9ebb02f2a0e6?w=1200&q=80"
              alt="Upgrade your morning coffee"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-transparent flex flex-col justify-center p-7 text-white">
              <p className="text-xs font-bold uppercase tracking-wider text-[#febd69] mb-1">
                Kitchen Picks
              </p>
              <h3 className="text-2xl font-extrabold leading-tight max-w-xs mb-3">
                Barista-grade coffee at home
              </h3>
              <span className="text-sm font-semibold underline underline-offset-4">
                Shop espresso &amp; cookware →
              </span>
            </div>
          </Link>

          <Link
            href="/search?category=sports-fitness"
            className="relative h-56 rounded-md overflow-hidden group shadow-sm"
          >
            <img
              src="https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=1200&q=80"
              alt="Home fitness essentials"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/45 to-transparent flex flex-col justify-center p-7 text-white">
              <p className="text-xs font-bold uppercase tracking-wider text-[#febd69] mb-1">
                Sports &amp; Wellness
              </p>
              <h3 className="text-2xl font-extrabold leading-tight max-w-xs mb-3">
                Build your dream home gym
              </h3>
              <span className="text-sm font-semibold underline underline-offset-4">
                Shop fitness gear →
              </span>
            </div>
          </Link>
        </section>

        {/* Home, Style & Everyday Essentials (distinct items) */}
        <section className="bg-white rounded-md shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-[#0f1111]">Home, Style &amp; Everyday Essentials</h2>
            <Link
              href="/search?category=home-kitchen"
              className="text-[13px] font-medium text-[#007185] hover:text-[#c7511f] hover:underline"
            >
              View more
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {loading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-80 bg-gray-100 rounded-md animate-pulse" />
                ))
              : homeAndStyleShelf.map((product, i) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    badge={i === 0 ? 'overall-pick' : 'deal'}
                  />
                ))}
          </div>
        </section>

        {/* Shop by Department Strip */}
        <section className="bg-white rounded-md shadow-sm p-5">
          <h2 className="text-xl font-bold text-[#0f1111] mb-4">Shop by Department</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                href={`/search?category=${encodeURIComponent(cat.slug)}`}
                className="group flex flex-col items-center text-center"
              >
                <div className="w-full h-32 rounded-lg overflow-hidden bg-[#f7f8f8] border border-gray-200 mb-2">
                  <img
                    src={cat.image_url}
                    alt={cat.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <p className="text-sm font-semibold text-[#0f1111] group-hover:text-[#c7511f]">
                  {cat.name}
                </p>
                <p className="text-[11px] text-gray-500">
                  {cat.product_count} {cat.product_count === 1 ? 'product' : 'products'}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* More to Explore (distinct items) */}
        {moreToExplore.length > 0 && (
          <section className="bg-white rounded-md shadow-sm p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-bold text-[#0f1111]">More to Explore</h2>
              <Link
                href="/search"
                className="text-[13px] font-medium text-[#007185] hover:text-[#c7511f] hover:underline"
              >
                Browse full catalog
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {moreToExplore.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          </section>
        )}

        {/* Clean Shopper-Focused Trust Bar */}
        <section className="bg-white rounded-md shadow-sm px-6 py-5 grid grid-cols-2 md:grid-cols-4 gap-5 text-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-amber-50 flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5 text-[#e47911]" />
            </div>
            <div>
              <p className="font-bold text-[#0f1111]">Free Express Delivery</p>
              <p className="text-xs text-gray-500">On all orders over ₹499</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-cyan-50 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-[#007185]" />
            </div>
            <div>
              <p className="font-bold text-[#0f1111]">Secure Payments</p>
              <p className="text-xs text-gray-500">100% buyer protection</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center shrink-0">
              <RotateCcw className="w-5 h-5 text-emerald-700" />
            </div>
            <div>
              <p className="font-bold text-[#0f1111]">Easy 30-Day Returns</p>
              <p className="text-xs text-gray-500">Free doorstep pickup</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center shrink-0">
              <Headphones className="w-5 h-5 text-[#232f3e]" />
            </div>
            <div>
              <p className="font-bold text-[#0f1111]">24/7 Customer Support</p>
              <p className="text-xs text-gray-500">Real help when you need it</p>
            </div>
          </div>
        </section>

        {/* Bottom Personalized Sign-in Bar (classic Amazon touch) */}
        {!user && (
          <section className="bg-white rounded-md shadow-sm border border-gray-200 py-7 px-4 text-center space-y-2.5">
            <h2 className="text-lg font-bold text-[#0f1111]">See personalized recommendations</h2>
            <Link
              href="/login"
              className="inline-block bg-[#ffd814] hover:bg-[#f7ca00] border border-[#fcd200] text-[#0f1111] font-semibold text-sm px-14 py-2 rounded-full shadow-xs transition-colors"
            >
              Sign in
            </Link>
            <p className="text-xs text-gray-600">
              New customer?{' '}
              <Link href="/register" className="text-[#007185] hover:underline font-medium">
                Start here.
              </Link>
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
