'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Database,
  Zap,
  Search,
  HardDrive,
  RefreshCw,
  Plus,
  Trash2,
  Pencil,
  ShieldAlert,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/Providers';
import { apiFetch, formatCurrency } from '@/lib/api';
import { ImageUploader } from '@/components/ImageUploader';
import type { Category, HealthResponse, Product } from '@/lib/types';

const INITIAL_FORM = {
  sku: '',
  title: '',
  brand: '',
  description: '',
  price: '',
  original_price: '',
  stock: '10',
  category_id: '',
  image_url: '',
  is_prime: true,
  is_featured: false,
  tags: '',
};

export default function AdminPage() {
  const { user, loading: authLoading } = useAuth();
  const { showToast } = useToast();

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [reindexing, setReindexing] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [hRes, pRes, cRes] = await Promise.all([
        apiFetch<HealthResponse>('/api/health').catch(() => null),
        apiFetch<{ items: Product[] }>('/api/products?limit=48'),
        apiFetch<{ categories: Category[] }>('/api/categories'),
      ]);
      setHealth(hRes);
      setProducts(pRes.items);
      setCategories(cRes.categories);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load admin data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && user?.role === 'admin') {
      loadAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  if (!authLoading && user?.role !== 'admin') {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-md border p-8 space-y-4">
          <ShieldAlert className="w-12 h-12 mx-auto text-[#ff9900]" />
          <h1 className="text-xl font-bold">Admin access required</h1>
          <p className="text-sm text-gray-600">
            Sign in with the demo admin account (<code>admin@shopsphere.dev</code> /{' '}
            <code>Admin123!</code>) to manage inventory, S3 uploads, and OpenSearch indexing.
          </p>
          <Link
            href="/login?next=/admin"
            className="inline-block bg-[#ffd814] hover:bg-[#f7ca00] px-6 py-2 rounded-full text-sm font-semibold border border-[#fcd200]"
          >
            Go to Sign In
          </Link>
        </div>
      </div>
    );
  }

  const handleReindex = async () => {
    setReindexing(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/products/reindex', { method: 'POST' });
      showToast(res.message);
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'OpenSearch reindex failed', 'error');
    } finally {
      setReindexing(false);
    }
  };

  const handleEdit = (p: Product) => {
    setEditingId(p.id);
    setForm({
      sku: p.sku,
      title: p.title,
      brand: p.brand,
      description: p.description,
      price: String(p.price),
      original_price: p.original_price != null ? String(p.original_price) : '',
      stock: String(p.stock),
      category_id: p.category_id ?? '',
      image_url: p.image_url,
      is_prime: p.is_prime,
      is_featured: p.is_featured,
      tags: (p.tags ?? []).join(', '),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Delete "${title}"?`)) return;
    try {
      await apiFetch(`/api/products/${id}`, { method: 'DELETE' });
      showToast('Product deleted & caches invalidated');
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        sku: form.sku,
        title: form.title,
        brand: form.brand || 'ShopSphere',
        description: form.description,
        price: Number(form.price),
        original_price: form.original_price ? Number(form.original_price) : null,
        stock: Number(form.stock),
        category_id: form.category_id || null,
        image_url: form.image_url,
        is_prime: form.is_prime,
        is_featured: form.is_featured,
        tags: form.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      };

      if (editingId) {
        await apiFetch(`/api/products/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('Product updated, reindexed, and cache refreshed!');
      } else {
        await apiFetch('/api/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Product created & indexed in OpenSearch!');
      }

      setEditingId(null);
      setForm(INITIAL_FORM);
      loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save product', 'error');
    } finally {
      setSaving(false);
    }
  };

  const serviceCards = [
    {
      name: 'PostgreSQL',
      icon: Database,
      ok: health?.services.postgres.ok ?? false,
      detail: health?.services.postgres.ok
        ? `${health.services.postgres.latencyMs ?? 0}ms ping`
        : health?.services.postgres.error ?? 'offline',
    },
    {
      name: 'Redis Cache',
      icon: Zap,
      ok: health?.services.redis.ok ?? false,
      detail: health?.services.redis.ok
        ? `${health.services.redis.latencyMs ?? 0}ms ping`
        : health?.services.redis.error ?? 'fallback active',
    },
    {
      name: 'OpenSearch',
      icon: Search,
      ok: health?.services.opensearch.ok ?? false,
      detail: health?.services.opensearch.ok
        ? `cluster: ${health.services.opensearch.status}`
        : health?.services.opensearch.error ?? 'PG fallback',
    },
    {
      name: 'S3 / MinIO',
      icon: HardDrive,
      ok: health?.services.s3.ok ?? false,
      detail: health?.services.s3.ok
        ? `bucket: ${health.services.s3.bucket}`
        : health?.services.s3.error ?? 'offline',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Seller &amp; Platform Admin Console</h1>
          <p className="text-sm text-gray-600">
            Manage catalog inventory, upload images to S3, and monitor PostgreSQL, Redis &amp; OpenSearch.
          </p>
        </div>
        <button
          type="button"
          onClick={handleReindex}
          disabled={reindexing}
          className="inline-flex items-center gap-2 bg-[#232f3e] hover:bg-[#131921] text-white px-4 py-2 rounded-md text-sm font-semibold cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${reindexing ? 'animate-spin' : ''}`} />
          Reindex OpenSearch
        </button>
      </div>

      {/* Infrastructure Health */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {serviceCards.map((svc) => {
          const Icon = svc.icon;
          return (
            <div key={svc.name} className="bg-white rounded-md border border-gray-200 p-4 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${svc.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-sm">{svc.name}</p>
                  {svc.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-amber-500 shrink-0" />
                  )}
                </div>
                <p className="text-xs text-gray-500 truncate">{svc.detail}</p>
              </div>
            </div>
          );
        })}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-[400px_1fr] gap-6">
        {/* Create / Edit Product Form */}
        <section className="bg-white rounded-md border border-gray-200 p-5 h-fit">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-lg flex items-center gap-1.5">
              <Plus className="w-5 h-5 text-[#ff9900]" />
              {editingId ? 'Edit Product' : 'Add New Product'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(INITIAL_FORM);
                }}
                className="text-xs text-[#007185] hover:underline cursor-pointer"
              >
                Cancel edit
              </button>
            )}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">SKU</label>
                <input
                  required
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                  placeholder="EL-NEW-01"
                  className="w-full border border-gray-300 rounded px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Brand</label>
                <input
                  required
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  placeholder="AcousticPro"
                  className="w-full border border-gray-300 rounded px-2.5 py-1.5"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Title</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Product name"
                className="w-full border border-gray-300 rounded px-2.5 py-1.5"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Category</label>
              <select
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                className="w-full border border-gray-300 rounded px-2.5 py-1.5 bg-white"
              >
                <option value="">Select category...</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-semibold mb-1">Price (₹)</label>
                <input
                  required
                  type="number"
                  step="1"
                  min={0}
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  className="w-full border border-gray-300 rounded px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">M.R.P. (₹)</label>
                <input
                  type="number"
                  step="1"
                  min={0}
                  value={form.original_price}
                  onChange={(e) => setForm({ ...form, original_price: e.target.value })}
                  className="w-full border border-gray-300 rounded px-2.5 py-1.5"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Stock</label>
                <input
                  required
                  type="number"
                  min={0}
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  className="w-full border border-gray-300 rounded px-2.5 py-1.5"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Upload Image to Amazon S3 / MinIO</label>
              <ImageUploader onUploaded={(url) => setForm((prev) => ({ ...prev, image_url: url }))} />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Image URL</label>
              <input
                required
                type="url"
                value={form.image_url}
                onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                placeholder="https://... or auto-filled by S3 upload"
                className="w-full border border-gray-300 rounded px-2.5 py-1.5"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Description</label>
              <textarea
                required
                minLength={10}
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full border border-gray-300 rounded px-2.5 py-1.5"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Tags (comma separated)</label>
              <input
                value={form.tags}
                onChange={(e) => setForm({ ...form, tags: e.target.value })}
                placeholder="wireless, deal, audio"
                className="w-full border border-gray-300 rounded px-2.5 py-1.5"
              />
            </div>

            <div className="flex gap-5 pt-1 text-xs">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_prime}
                  onChange={(e) => setForm({ ...form, is_prime: e.target.checked })}
                />
                Express shipping
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_featured}
                  onChange={(e) => setForm({ ...form, is_featured: e.target.checked })}
                />
                Featured on homepage
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-full bg-[#ffd814] hover:bg-[#f7ca00] border border-[#fcd200] font-semibold cursor-pointer disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Product'}
            </button>
          </form>
        </section>

        {/* Catalog Table */}
        <section className="bg-white rounded-md border border-gray-200 overflow-hidden">
          <div className="px-5 py-3.5 border-b flex items-center justify-between">
            <h2 className="font-bold">Catalog Inventory ({products.length})</h2>
          </div>

          {loading ? (
            <div className="p-8 text-center text-sm text-gray-500">Loading catalog...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 text-xs uppercase text-gray-500 border-b">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Price</th>
                    <th className="px-4 py-3">Stock</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <img
                            src={p.image_url}
                            alt={p.title}
                            className="w-10 h-10 rounded object-cover bg-gray-100 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="font-medium truncate max-w-[220px]">{p.title}</p>
                            <p className="text-xs text-gray-500">{p.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600 whitespace-nowrap">
                        {p.category_name}
                      </td>
                      <td className="px-4 py-3 font-semibold whitespace-nowrap">
                        {formatCurrency(p.price)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                            p.stock > 10
                              ? 'bg-emerald-50 text-emerald-700'
                              : p.stock > 0
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {p.stock}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleEdit(p)}
                          className="p-1.5 text-gray-600 hover:text-[#007185] cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id, p.title)}
                          className="p-1.5 text-gray-600 hover:text-red-600 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
