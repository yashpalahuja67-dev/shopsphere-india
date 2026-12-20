'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Search,
  ShoppingCart,
  MapPin,
  ChevronDown,
  Menu,
  User as UserIcon,
  ShieldCheck,
  LogOut,
  Package,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { apiFetch, formatCurrency } from '@/lib/api';
import type { Category, Suggestion } from '@/lib/types';

export function Navbar() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const { cart } = useCart();

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [showSuggest, setShowSuggest] = useState(false);
  const [showAccountMenu, setShowAccountMenu] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiFetch<{ categories: Category[] }>('/api/categories')
      .then((res) => setCategories(res.categories))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      apiFetch<{ suggestions: Suggestion[] }>(
        `/api/products/suggest?q=${encodeURIComponent(trimmed)}`
      )
        .then((res) => setSuggestions(res.suggestions))
        .catch(() => setSuggestions([]));
    }, 160);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSuggest(false);
      }
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setShowAccountMenu(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (selectedCategory) params.set('category', selectedCategory);
    setShowSuggest(false);
    router.push(`/search${params.toString() ? `?${params.toString()}` : ''}`);
  };

  return (
    <header className="sticky top-0 z-40 w-full shadow-md select-none">
      {/* Main Top Navigation */}
      <div className="bg-[#131921] text-white">
        <div className="max-w-[1520px] mx-auto px-3 sm:px-4 h-[60px] flex items-center gap-2 sm:gap-3">
          {/* Brand Logo */}
          <Link
            href="/"
            className="flex flex-col justify-center px-2 py-1 rounded border border-transparent hover:border-white/80 shrink-0 transition-colors"
          >
            <span className="text-xl sm:text-[22px] font-extrabold tracking-tight leading-none">
              shop<span className="text-[#ff9900]">sphere</span>
              <span className="text-xs font-semibold text-gray-300">.in</span>
            </span>
            <span className="h-[3px] w-full rounded-full bg-gradient-to-r from-transparent via-[#ff9900] to-[#febd69] mt-0.5" />
          </Link>

          {/* Deliver To */}
          <Link
            href="/search"
            className="hidden xl:flex items-center gap-1 px-2 py-1.5 rounded border border-transparent hover:border-white/80 text-xs shrink-0 transition-colors"
          >
            <MapPin className="w-4 h-4 text-gray-200 mt-1.5 shrink-0" />
            <div className="leading-tight">
              <p className="text-gray-300 text-[11px]">Deliver to</p>
              <p className="font-bold text-white whitespace-nowrap">India</p>
            </div>
          </Link>

          {/* Search Bar */}
          <div ref={searchRef} className="relative flex-1 min-w-0">
            <form
              onSubmit={handleSearch}
              className="flex h-10 rounded-md overflow-hidden focus-within:ring-[3px] focus-within:ring-[#ff9900] bg-white shadow-inner"
            >
              {/* Clean single-line category selector (bulletproof single caret across all browsers) */}
              <div className="hidden sm:flex items-center relative bg-[#e6e6e6] hover:bg-[#dadada] border-r border-gray-300 shrink-0 transition-colors h-full px-3 gap-1.5 cursor-pointer">
                <span className="text-[#333] text-xs font-medium whitespace-nowrap leading-none pointer-events-none">
                  {selectedCategory
                    ? categories.find((c) => c.slug === selectedCategory)?.name ?? 'All'
                    : 'All'}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-gray-600 pointer-events-none shrink-0" />
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  aria-label="Search category"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                >
                  <option value="">All</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.slug}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowSuggest(true);
                }}
                onFocus={() => setShowSuggest(true)}
                placeholder="Search ShopSphere.in"
                className="flex-1 min-w-0 px-3 text-[14px] text-[#0f1111] placeholder:text-gray-500 focus:outline-none"
              />

              <button
                type="submit"
                aria-label="Search"
                className="bg-[#febd69] hover:bg-[#f3a847] active:bg-[#e89c3a] text-[#131921] px-3.5 sm:px-4 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <Search className="w-5 h-5 stroke-[2.25]" />
              </button>
            </form>

            {/* Live Autocomplete Dropdown */}
            {showSuggest && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-[44px] bg-white rounded-md shadow-2xl border border-gray-200 overflow-hidden z-50">
                <div className="px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-gray-500 bg-gray-50 border-b flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-[#ff9900]" /> Popular matches
                </div>
                {suggestions.map((item) => (
                  <Link
                    key={item.id}
                    href={`/products/${item.slug}`}
                    onClick={() => setShowSuggest(false)}
                    className="flex items-center gap-3 px-3.5 py-2.5 hover:bg-amber-50/70 text-[#0f1111] transition-colors border-b last:border-b-0 border-gray-100"
                  >
                    <img
                      src={item.image_url}
                      alt={item.title}
                      className="w-10 h-10 rounded object-cover bg-gray-100 shrink-0 border border-gray-200"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{item.title}</p>
                      <p className="text-xs text-gray-500">in {item.category_name}</p>
                    </div>
                    <span className="text-sm font-bold text-[#0f1111] shrink-0">
                      {formatCurrency(item.price)}
                    </span>
                  </Link>
                ))}
                <button
                  type="button"
                  onClick={handleSearch}
                  className="w-full py-2 text-xs font-semibold text-[#007185] hover:bg-gray-50 text-center cursor-pointer"
                >
                  See all results for &ldquo;{query}&rdquo; →
                </button>
              </div>
            )}
          </div>

          {/* Account Menu */}
          <div ref={accountRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setShowAccountMenu((v) => !v)}
              className="flex items-center gap-1 px-2 py-1.5 rounded border border-transparent hover:border-white/80 text-left cursor-pointer transition-colors"
            >
              <UserIcon className="w-5 h-5 sm:hidden" />
              <div className="hidden sm:block leading-tight text-xs">
                <p className="text-gray-200 text-[11px] truncate max-w-[110px]">
                  {user ? `Hello, ${user.name.split(' ')[0]}` : 'Hello, sign in'}
                </p>
                <p className="font-bold text-[13px] flex items-center gap-0.5 whitespace-nowrap">
                  Account &amp; Lists <ChevronDown className="w-3 h-3 text-gray-300" />
                </p>
              </div>
            </button>

            {showAccountMenu && (
              <div className="absolute right-0 top-[50px] w-60 bg-white text-[#0f1111] rounded-md shadow-2xl border border-gray-200 py-2 z-50">
                {!user ? (
                  <div className="px-4 py-2.5 border-b border-gray-100">
                    <Link
                      href="/login"
                      onClick={() => setShowAccountMenu(false)}
                      className="block w-full text-center bg-[#ffd814] hover:bg-[#f7ca00] py-1.5 rounded-lg text-sm font-semibold border border-[#fcd200] shadow-xs"
                    >
                      Sign in
                    </Link>
                    <p className="text-[11px] text-center mt-2 text-gray-600">
                      New customer?{' '}
                      <Link
                        href="/register"
                        onClick={() => setShowAccountMenu(false)}
                        className="text-[#007185] hover:underline font-medium"
                      >
                        Start here.
                      </Link>
                    </p>
                  </div>
                ) : (
                  <div className="px-4 py-2.5 border-b border-gray-100">
                    <p className="font-bold text-sm truncate">{user.name}</p>
                    <p className="text-xs text-gray-500 truncate">{user.email}</p>
                  </div>
                )}

                <div className="py-1">
                  <Link
                    href="/orders"
                    onClick={() => setShowAccountMenu(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-gray-100"
                  >
                    <Package className="w-4 h-4 text-gray-500" /> Your Orders
                  </Link>
                  <Link
                    href="/cart"
                    onClick={() => setShowAccountMenu(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-gray-100"
                  >
                    <ShoppingCart className="w-4 h-4 text-gray-500" /> Shopping Cart ({cart.itemCount})
                  </Link>
                  {user?.role === 'admin' && (
                    <Link
                      href="/admin"
                      onClick={() => setShowAccountMenu(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-gray-100 text-[#007185] font-semibold"
                    >
                      <ShieldCheck className="w-4 h-4" /> Seller Admin Console
                    </Link>
                  )}
                </div>

                {user && (
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setShowAccountMenu(false);
                      router.push('/');
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-sm hover:bg-red-50 text-red-600 border-t border-gray-100 mt-1 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" /> Sign Out
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Orders shortcut */}
          <Link
            href="/orders"
            className="hidden lg:block px-2 py-1.5 rounded border border-transparent hover:border-white/80 text-xs leading-tight shrink-0 transition-colors"
          >
            <p className="text-gray-200 text-[11px]">Returns</p>
            <p className="font-bold text-[13px] whitespace-nowrap">&amp; Orders</p>
          </Link>

          {/* Cart */}
          <Link
            href="/cart"
            className="flex items-end gap-1 px-2 py-1.5 rounded border border-transparent hover:border-white/80 shrink-0 transition-colors"
          >
            <div className="relative">
              <ShoppingCart className="w-7 h-7 stroke-[1.8]" />
              <span className="absolute -top-1.5 left-3 min-w-[19px] h-[19px] px-1 rounded-full bg-[#ff9900] text-[#131921] text-[11px] font-extrabold flex items-center justify-center shadow-sm">
                {cart.itemCount}
              </span>
            </div>
            <span className="hidden sm:inline text-[13px] font-bold pb-0.5">Cart</span>
          </Link>
        </div>
      </div>

      {/* Clean Secondary Navigation Bar (zero scrollbars!) */}
      <nav className="bg-[#232f3e] text-white text-[13px] overflow-hidden">
        <div className="max-w-[1520px] mx-auto px-3 sm:px-4 h-[38px] flex items-center gap-0.5 overflow-x-auto no-scrollbar">
          <Link
            href="/search"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded border border-transparent hover:border-white/80 font-bold whitespace-nowrap shrink-0"
          >
            <Menu className="w-4 h-4" /> All
          </Link>
          <Link
            href="/search?sort=price_asc"
            className="px-2.5 py-1 rounded border border-transparent hover:border-white/80 whitespace-nowrap shrink-0 text-[#febd69] font-semibold"
          >
            Today&apos;s Deals
          </Link>
          <Link
            href="/search?sort=rating"
            className="px-2.5 py-1 rounded border border-transparent hover:border-white/80 whitespace-nowrap shrink-0 text-gray-100"
          >
            Best Sellers
          </Link>
          {categories.slice(0, 6).map((cat) => (
            <Link
              key={cat.id}
              href={`/search?category=${encodeURIComponent(cat.slug)}`}
              className="px-2.5 py-1 rounded border border-transparent hover:border-white/80 whitespace-nowrap shrink-0 text-gray-100 hover:text-white"
            >
              {cat.name}
            </Link>
          ))}
          {user?.role === 'admin' && (
            <Link
              href="/admin"
              className="ml-auto px-2.5 py-0.5 rounded bg-[#ff9900]/15 border border-[#ff9900]/60 text-[#febd69] hover:bg-[#ff9900]/25 whitespace-nowrap shrink-0 font-semibold text-xs"
            >
              Admin Console
            </Link>
          )}
        </div>
      </nav>
    </header>
  );
}
