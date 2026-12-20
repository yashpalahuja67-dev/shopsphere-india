'use client';

import { Suspense, useEffect, useState, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { SlidersHorizontal, Sparkles, Database } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { ProductCard } from '@/components/ProductCard';
import { StarRating } from '@/components/StarRating';
import type { SearchResponse } from '@/lib/types';

function SearchContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const q = searchParams?.get('q') ?? '';
  const category = searchParams?.get('category') ?? '';
  const brand = searchParams?.get('brand') ?? '';
  const minPrice = searchParams?.get('minPrice') ?? '';
  const maxPrice = searchParams?.get('maxPrice') ?? '';
  const minRating = searchParams?.get('minRating') ?? '';
  const prime = searchParams?.get('prime') === 'true';
  const sort = searchParams?.get('sort') ?? 'relevance';
  const page = Number(searchParams?.get('page') ?? '1') || 1;

  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [priceFrom, setPriceFrom] = useState(minPrice);
  const [priceTo, setPriceTo] = useState(maxPrice);

  useEffect(() => {
    setPriceFrom(minPrice);
    setPriceTo(maxPrice);
  }, [minPrice, maxPrice]);

  useEffect(() => {
    setLoading(true);
    const qs = searchParams?.toString() ?? '';
    apiFetch<SearchResponse>(`/api/products/search${qs ? `?${qs}` : ''}`)
      .then((res) => setData(res))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [searchParams]);

  const updateFilters = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams?.toString() ?? '');
      for (const [k, v] of Object.entries(updates)) {
        if (v === null || v === '') params.delete(k);
        else params.set(k, v);
      }
      if (!('page' in updates)) {
        params.delete('page');
      }
      router.push(`/search${params.toString() ? `?${params.toString()}` : ''}`);
    },
    [router, searchParams]
  );

  return (
    <div className="max-w-[1500px] mx-auto px-3 sm:px-6 py-5">
      {/* Top results summary bar */}
      <div className="bg-white rounded-md border border-gray-200 px-4 py-3 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-wrap">
          <p className="text-sm text-[#0f1111]">
            {loading ? (
              'Searching catalog...'
            ) : (
              <>
                <span className="font-bold">{data?.total ?? 0}</span> results
                {q && (
                  <>
                    {' '}
                    for <span className="font-bold text-[#c7511f]">&ldquo;{q}&rdquo;</span>
                  </>
                )}
                {category && (
                  <>
                    {' '}
                    in <span className="font-semibold">{category}</span>
                  </>
                )}
              </>
            )}
          </p>

          {data && (
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                data.engine === 'opensearch'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-blue-50 text-blue-700 border border-blue-200'
              }`}
            >
              {data.engine === 'opensearch' ? (
                <>
                  <Sparkles className="w-3 h-3" /> OpenSearch
                </>
              ) : (
                <>
                  <Database className="w-3 h-3" /> PostgreSQL fallback
                </>
              )}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-sm">
          <label htmlFor="sort-select" className="text-gray-600">
            Sort by:
          </label>
          <select
            id="sort-select"
            value={sort}
            onChange={(e) => updateFilters({ sort: e.target.value })}
            className="border border-gray-300 rounded-md px-2.5 py-1.5 bg-[#f0f2f2] text-sm focus:outline-none focus:ring-2 focus:ring-[#ff9900]"
          >
            <option value="relevance">Featured / Relevance</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Avg. Customer Review</option>
            <option value="newest">Newest Arrivals</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-5">
        {/* Faceted Filters Sidebar */}
        <aside className="bg-white rounded-md border border-gray-200 p-4 h-fit space-y-5">
          <div className="flex items-center justify-between border-b pb-2.5">
            <h2 className="font-bold text-sm flex items-center gap-1.5">
              <SlidersHorizontal className="w-4 h-4" /> Filters
            </h2>
            {(category || brand || minPrice || maxPrice || minRating || prime) && (
              <button
                type="button"
                onClick={() => router.push(q ? `/search?q=${encodeURIComponent(q)}` : '/search')}
                className="text-xs text-[#007185] hover:underline cursor-pointer"
              >
                Clear all
              </button>
            )}
          </div>

          {/* Prime Express toggle */}
          <div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={prime}
                onChange={(e) => updateFilters({ prime: e.target.checked ? 'true' : null })}
                className="rounded border-gray-300 accent-[#00a8e1]"
              />
              <span className="font-extrabold italic text-[#00a8e1]">express</span>
              <span className="text-xs text-gray-600">Free next-day</span>
            </label>
          </div>

          {/* Categories facet */}
          <div>
            <h3 className="font-bold text-sm mb-2">Department</h3>
            <ul className="space-y-1.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => updateFilters({ category: null })}
                  className={`hover:text-[#c7511f] cursor-pointer ${!category ? 'font-bold text-[#0f1111]' : 'text-gray-700'}`}
                >
                  All Departments
                </button>
              </li>
              {data?.facets.categories.map((cat) => (
                <li key={cat.slug}>
                  <button
                    type="button"
                    onClick={() => updateFilters({ category: cat.slug })}
                    className={`w-full flex items-center justify-between hover:text-[#c7511f] cursor-pointer ${
                      category === cat.slug ? 'font-bold text-[#c7511f]' : 'text-gray-700'
                    }`}
                  >
                    <span className="truncate">{cat.name}</span>
                    <span className="text-xs text-gray-400">({cat.count})</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Price Range */}
          <div>
            <h3 className="font-bold text-sm mb-2">Price Range (₹)</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateFilters({ minPrice: priceFrom || null, maxPrice: priceTo || null });
              }}
              className="flex items-center gap-2"
            >
              <input
                type="number"
                min={0}
                placeholder="Min"
                value={priceFrom}
                onChange={(e) => setPriceFrom(e.target.value)}
                className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
              />
              <span className="text-gray-400">-</span>
              <input
                type="number"
                min={0}
                placeholder="Max"
                value={priceTo}
                onChange={(e) => setPriceTo(e.target.value)}
                className="w-full border border-gray-300 rounded px-2 py-1 text-sm"
              />
              <button
                type="submit"
                className="px-2.5 py-1 bg-[#f0f2f2] hover:bg-gray-200 border border-gray-300 rounded text-xs font-medium cursor-pointer"
              >
                Go
              </button>
            </form>
          </div>

          {/* Rating filter */}
          <div>
            <h3 className="font-bold text-sm mb-2">Customer Review</h3>
            <div className="space-y-1.5">
              {[4, 3, 2].map((stars) => (
                <button
                  key={stars}
                  type="button"
                  onClick={() => updateFilters({ minRating: minRating === String(stars) ? null : String(stars) })}
                  className={`flex items-center gap-1.5 text-xs w-full px-1.5 py-1 rounded cursor-pointer ${
                    minRating === String(stars) ? 'bg-amber-50 font-bold' : 'hover:bg-gray-50'
                  }`}
                >
                  <StarRating rating={stars} />
                  <span>&amp; Up</span>
                </button>
              ))}
            </div>
          </div>

          {/* Brand facet */}
          {data && data.facets.brands.length > 0 && (
            <div>
              <h3 className="font-bold text-sm mb-2">Brand</h3>
              <ul className="space-y-1.5 text-sm max-h-56 overflow-y-auto pr-1">
                {data.facets.brands.map((b) => (
                  <li key={b.name}>
                    <button
                      type="button"
                      onClick={() => updateFilters({ brand: brand === b.name ? null : b.name })}
                      className={`w-full flex items-center justify-between hover:text-[#c7511f] cursor-pointer ${
                        brand === b.name ? 'font-bold text-[#c7511f]' : 'text-gray-700'
                      }`}
                    >
                      <span className="truncate">{b.name}</span>
                      <span className="text-xs text-gray-400">({b.count})</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>

        {/* Results Grid */}
        <section>
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="bg-white h-80 rounded-md border animate-pulse" />
              ))}
            </div>
          ) : !data || data.items.length === 0 ? (
            <div className="bg-white rounded-md border border-gray-200 p-12 text-center">
              <h3 className="text-lg font-bold mb-2">No products found</h3>
              <p className="text-sm text-gray-600 mb-5">
                Try adjusting your search query or clearing some filters.
              </p>
              <button
                type="button"
                onClick={() => router.push('/search')}
                className="bg-[#ffd814] hover:bg-[#f7ca00] px-5 py-2 rounded-full text-sm font-semibold border border-[#fcd200] cursor-pointer"
              >
                Reset Search
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {data.items.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {data.totalPages > 1 && (
                <div className="mt-8 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => updateFilters({ page: String(page - 1) })}
                    className="px-4 py-2 bg-white border border-gray-300 rounded-md text-sm font-medium hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <span className="text-sm px-3 text-gray-700">
                    Page <strong>{page}</strong> of <strong>{data.totalPages}</strong>
                  </span>
                  <button
                    type="button"
                    disabled={page >= data.totalPages}
                    onClick={() => updateFilters({ page: String(page + 1) })}
                    className="px-4 py-2 bg-white border border-gray-300 rounded-md text-sm font-medium hover:bg-gray-50 disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-[1500px] mx-auto px-6 py-12 text-sm text-gray-600">
          Loading search results...
        </div>
      }
    >
      <SearchContent />
    </Suspense>
  );
}
