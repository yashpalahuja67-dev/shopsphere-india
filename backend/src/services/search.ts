import { Client } from '@opensearch-project/opensearch';
import { env } from '../config/env';
import { query } from '../db/pool';

export interface IndexedProduct {
  id: string;
  sku: string;
  title: string;
  slug: string;
  brand: string;
  description: string;
  price: number;
  original_price: number | null;
  stock: number;
  category_id: string | null;
  category_name: string;
  category_slug: string;
  image_url: string;
  tags: string[];
  is_prime: boolean;
  is_featured: boolean;
  rating_avg: number;
  review_count: number;
  created_at: string;
}

export interface SearchParams {
  q?: string;
  category?: string;
  brand?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  primeOnly?: boolean;
  inStockOnly?: boolean;
  sort?: 'relevance' | 'price_asc' | 'price_desc' | 'rating' | 'newest';
  page?: number;
  limit?: number;
}

export interface SearchResult {
  engine: 'opensearch' | 'postgres-fallback';
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  items: IndexedProduct[];
  facets: {
    categories: Array<{ slug: string; name: string; count: number }>;
    brands: Array<{ name: string; count: number }>;
  };
}

let client: Client | null = null;

function getOpenSearchClient(): Client | null {
  if (!env.OPENSEARCH_ENABLED) return null;
  if (!client) {
    const auth =
      env.OPENSEARCH_USERNAME && env.OPENSEARCH_PASSWORD
        ? { username: env.OPENSEARCH_USERNAME, password: env.OPENSEARCH_PASSWORD }
        : undefined;

    client = new Client({
      node: env.OPENSEARCH_NODE,
      auth,
      requestTimeout: 5000,
      maxRetries: 1,
    });
  }
  return client;
}

export async function ensureProductIndex(): Promise<boolean> {
  const os = getOpenSearchClient();
  if (!os) return false;
  try {
    const existsRes = await os.indices.exists({ index: env.OPENSEARCH_INDEX });
    const exists = existsRes.body === true;
    if (!exists) {
      await os.indices.create({
        index: env.OPENSEARCH_INDEX,
        body: {
          settings: {
            number_of_shards: 1,
            number_of_replicas: 0,
            analysis: {
              analyzer: {
                autocomplete_analyzer: {
                  type: 'custom',
                  tokenizer: 'standard',
                  filter: ['lowercase', 'autocomplete_filter'],
                },
              },
              filter: {
                autocomplete_filter: {
                  type: 'edge_ngram',
                  min_gram: 2,
                  max_gram: 15,
                },
              },
            },
          },
          mappings: {
            properties: {
              id: { type: 'keyword' },
              sku: { type: 'keyword' },
              title: {
                type: 'text',
                analyzer: 'standard',
                fields: {
                  keyword: { type: 'keyword' },
                  autocomplete: {
                    type: 'text',
                    analyzer: 'autocomplete_analyzer',
                    search_analyzer: 'standard',
                  },
                },
              },
              slug: { type: 'keyword' },
              brand: {
                type: 'text',
                fields: { keyword: { type: 'keyword' } },
              },
              description: { type: 'text' },
              price: { type: 'double' },
              original_price: { type: 'double' },
              stock: { type: 'integer' },
              category_id: { type: 'keyword' },
              category_name: { type: 'text', fields: { keyword: { type: 'keyword' } } },
              category_slug: { type: 'keyword' },
              image_url: { type: 'keyword', index: false },
              tags: { type: 'keyword' },
              is_prime: { type: 'boolean' },
              is_featured: { type: 'boolean' },
              rating_avg: { type: 'float' },
              review_count: { type: 'integer' },
              created_at: { type: 'date' },
            },
          },
        },
      });
      console.log(`[OpenSearch] Created index "${env.OPENSEARCH_INDEX}"`);
    }
    return true;
  } catch (err) {
    console.warn(
      '[OpenSearch] Unavailable while ensuring index (using PostgreSQL fallback):',
      err instanceof Error ? err.message : err
    );
    return false;
  }
}

function normalizeProductRow(row: Record<string, unknown>): IndexedProduct {
  return {
    id: String(row.id),
    sku: String(row.sku),
    title: String(row.title),
    slug: String(row.slug),
    brand: String(row.brand ?? 'ShopSphere'),
    description: String(row.description ?? ''),
    price: Number(row.price),
    original_price: row.original_price != null ? Number(row.original_price) : null,
    stock: Number(row.stock ?? 0),
    category_id: row.category_id ? String(row.category_id) : null,
    category_name: String(row.category_name ?? 'General'),
    category_slug: String(row.category_slug ?? 'general'),
    image_url: String(row.image_url ?? ''),
    tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
    is_prime: Boolean(row.is_prime),
    is_featured: Boolean(row.is_featured),
    rating_avg: Number(row.rating_avg ?? 0),
    review_count: Number(row.review_count ?? 0),
    created_at:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at ?? new Date().toISOString()),
  };
}

export async function indexProduct(product: IndexedProduct): Promise<void> {
  const os = getOpenSearchClient();
  if (!os) return;
  try {
    await os.index({
      index: env.OPENSEARCH_INDEX,
      id: product.id,
      body: product,
      refresh: true,
    });
  } catch (err) {
    console.warn('[OpenSearch] Failed to index product:', product.id, err instanceof Error ? err.message : err);
  }
}

export async function deleteProductFromIndex(productId: string): Promise<void> {
  const os = getOpenSearchClient();
  if (!os) return;
  try {
    await os.delete({
      index: env.OPENSEARCH_INDEX,
      id: productId,
      refresh: true,
    });
  } catch {
    // Ignore 404 or offline errors
  }
}

export async function bulkReindexProducts(): Promise<{ indexed: number; ok: boolean; error?: string }> {
  const os = getOpenSearchClient();
  if (!os) {
    return { indexed: 0, ok: false, error: 'OpenSearch is disabled' };
  }
  try {
    const ready = await ensureProductIndex();
    if (!ready) {
      return { indexed: 0, ok: false, error: 'OpenSearch is unreachable' };
    }

    const res = await query(
      `SELECT p.*, COALESCE(c.name, 'General') AS category_name, COALESCE(c.slug, 'general') AS category_slug
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       ORDER BY p.created_at DESC`
    );
    const docs = res.rows.map((r) => normalizeProductRow(r));

    if (docs.length === 0) {
      return { indexed: 0, ok: true };
    }

    const body: Array<Record<string, unknown>> = [];
    for (const doc of docs) {
      body.push({ index: { _index: env.OPENSEARCH_INDEX, _id: doc.id } });
      body.push({ ...doc });
    }

    await os.bulk({ refresh: true, body });
    return { indexed: docs.length, ok: true };
  } catch (err) {
    return {
      indexed: 0,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function searchProducts(params: SearchParams): Promise<SearchResult> {
  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(48, Math.max(1, params.limit ?? 16));
  const from = (page - 1) * limit;

  const os = getOpenSearchClient();
  if (os) {
    try {
      const must: unknown[] = [];
      const filter: unknown[] = [];

      if (params.q && params.q.trim().length > 0) {
        must.push({
          multi_match: {
            query: params.q.trim(),
            fields: ['title^4', 'title.autocomplete^2', 'brand^3', 'category_name^2', 'tags^2', 'description'],
            fuzziness: 'AUTO',
            operator: 'or',
          },
        });
      } else {
        must.push({ match_all: {} });
      }

      if (params.category) filter.push({ term: { category_slug: params.category } });
      if (params.brand) filter.push({ term: { 'brand.keyword': params.brand } });
      if (params.minPrice != null || params.maxPrice != null) {
        const range: Record<string, number> = {};
        if (params.minPrice != null) range.gte = params.minPrice;
        if (params.maxPrice != null) range.lte = params.maxPrice;
        filter.push({ range: { price: range } });
      }
      if (params.minRating != null) {
        filter.push({ range: { rating_avg: { gte: params.minRating } } });
      }
      if (params.primeOnly) filter.push({ term: { is_prime: true } });
      if (params.inStockOnly) filter.push({ range: { stock: { gt: 0 } } });

      let sort: unknown[] = [{ _score: 'desc' }, { rating_avg: 'desc' }];
      if (params.sort === 'price_asc') sort = [{ price: 'asc' }];
      else if (params.sort === 'price_desc') sort = [{ price: 'desc' }];
      else if (params.sort === 'rating') sort = [{ rating_avg: 'desc' }, { review_count: 'desc' }];
      else if (params.sort === 'newest') sort = [{ created_at: 'desc' }];

      const response = await os.search({
        index: env.OPENSEARCH_INDEX,
        body: {
          from,
          size: limit,
          query: { bool: { must, filter } },
          sort,
          aggs: {
            categories: { terms: { field: 'category_slug', size: 25 } },
            brands: { terms: { field: 'brand.keyword', size: 25 } },
          },
        },
      });

      const body = response.body as {
        hits: {
          total: number | { value: number };
          hits: Array<{ _source: IndexedProduct }>;
        };
        aggregations?: {
          categories?: { buckets: Array<{ key: string; doc_count: number }> };
          brands?: { buckets: Array<{ key: string; doc_count: number }> };
        };
      };

      const total = typeof body.hits.total === 'number' ? body.hits.total : body.hits.total.value;
      const items = body.hits.hits.map((h) => h._source);

      // Map category slugs to display names from DB (tiny fast lookup)
      const catRes = await query<{ slug: string; name: string }>('SELECT slug, name FROM categories');
      const catMap = new Map(catRes.rows.map((r) => [r.slug, r.name]));

      const categories = (body.aggregations?.categories?.buckets ?? []).map((b) => ({
        slug: b.key,
        name: catMap.get(b.key) ?? b.key,
        count: b.doc_count,
      }));
      const brands = (body.aggregations?.brands?.buckets ?? []).map((b) => ({
        name: b.key,
        count: b.doc_count,
      }));

      return {
        engine: 'opensearch',
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        items,
        facets: { categories, brands },
      };
    } catch (err) {
      console.warn(
        '[OpenSearch] Search error, falling back to PostgreSQL:',
        err instanceof Error ? err.message : err
      );
    }
  }

  return searchProductsPostgresFallback({ ...params, page, limit });
}

async function searchProductsPostgresFallback(
  params: Required<Pick<SearchParams, 'page' | 'limit'>> & SearchParams
): Promise<SearchResult> {
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (params.q && params.q.trim().length > 0) {
    values.push(`%${params.q.trim()}%`);
    const idx = values.length;
    conditions.push(
      `(p.title ILIKE $${idx} OR p.description ILIKE $${idx} OR p.brand ILIKE $${idx} OR c.name ILIKE $${idx})`
    );
  }
  if (params.category) {
    values.push(params.category);
    conditions.push(`c.slug = $${values.length}`);
  }
  if (params.brand) {
    values.push(params.brand);
    conditions.push(`p.brand = $${values.length}`);
  }
  if (params.minPrice != null) {
    values.push(params.minPrice);
    conditions.push(`p.price >= $${values.length}`);
  }
  if (params.maxPrice != null) {
    values.push(params.maxPrice);
    conditions.push(`p.price <= $${values.length}`);
  }
  if (params.minRating != null) {
    values.push(params.minRating);
    conditions.push(`p.rating_avg >= $${values.length}`);
  }
  if (params.primeOnly) {
    conditions.push(`p.is_prime = TRUE`);
  }
  if (params.inStockOnly) {
    conditions.push(`p.stock > 0`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  let orderBy = 'ORDER BY p.is_featured DESC, p.rating_avg DESC, p.review_count DESC';
  if (params.sort === 'price_asc') orderBy = 'ORDER BY p.price ASC';
  else if (params.sort === 'price_desc') orderBy = 'ORDER BY p.price DESC';
  else if (params.sort === 'rating') orderBy = 'ORDER BY p.rating_avg DESC, p.review_count DESC';
  else if (params.sort === 'newest') orderBy = 'ORDER BY p.created_at DESC';

  const countRes = await query<{ count: string }>(
    `SELECT COUNT(*)::text AS count
     FROM products p
     LEFT JOIN categories c ON p.category_id = c.id
     ${whereClause}`,
    values
  );
  const total = Number(countRes.rows[0]?.count ?? 0);

  const offset = (params.page - 1) * params.limit;
  values.push(params.limit, offset);
  const dataRes = await query(
    `SELECT p.*, COALESCE(c.name, 'General') AS category_name, COALESCE(c.slug, 'general') AS category_slug
     FROM products p
     LEFT JOIN categories c ON p.category_id = c.id
     ${whereClause}
     ${orderBy}
     LIMIT $${values.length - 1} OFFSET $${values.length}`,
    values
  );

  const [catFacets, brandFacets] = await Promise.all([
    query<{ slug: string; name: string; count: string }>(
      `SELECT c.slug, c.name, COUNT(p.id)::text AS count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id
       GROUP BY c.slug, c.name
       ORDER BY count DESC`
    ),
    query<{ name: string; count: string }>(
      `SELECT brand AS name, COUNT(*)::text AS count
       FROM products
       GROUP BY brand
       ORDER BY count DESC
       LIMIT 20`
    ),
  ]);

  return {
    engine: 'postgres-fallback',
    total,
    page: params.page,
    limit: params.limit,
    totalPages: Math.max(1, Math.ceil(total / params.limit)),
    items: dataRes.rows.map((r) => normalizeProductRow(r)),
    facets: {
      categories: catFacets.rows.map((r) => ({ slug: r.slug, name: r.name, count: Number(r.count) })),
      brands: brandFacets.rows.map((r) => ({ name: r.name, count: Number(r.count) })),
    },
  };
}

export async function suggestProducts(
  prefix: string,
  limit = 6
): Promise<Array<{ id: string; slug: string; title: string; category_name: string; price: number; image_url: string }>> {
  const q = prefix.trim();
  if (!q) return [];

  const os = getOpenSearchClient();
  if (os) {
    try {
      const res = await os.search({
        index: env.OPENSEARCH_INDEX,
        body: {
          size: limit,
          _source: ['id', 'slug', 'title', 'category_name', 'price', 'image_url'],
          query: {
            multi_match: {
              query: q,
              fields: ['title.autocomplete^3', 'title^2', 'brand'],
              fuzziness: 'AUTO',
            },
          },
        },
      });
      const hits = (res.body as { hits: { hits: Array<{ _source: IndexedProduct }> } }).hits.hits;
      return hits.map((h) => ({
        id: h._source.id,
        slug: h._source.slug,
        title: h._source.title,
        category_name: h._source.category_name,
        price: h._source.price,
        image_url: h._source.image_url,
      }));
    } catch {
      // Fallback to Postgres below
    }
  }

  const res = await query<{
    id: string;
    slug: string;
    title: string;
    category_name: string;
    price: string;
    image_url: string;
  }>(
    `SELECT p.id, p.slug, p.title, COALESCE(c.name, 'General') AS category_name, p.price, p.image_url
     FROM products p
     LEFT JOIN categories c ON p.category_id = c.id
     WHERE p.title ILIKE $1 OR p.brand ILIKE $1
     ORDER BY p.review_count DESC, p.rating_avg DESC
     LIMIT $2`,
    [`%${q}%`, limit]
  );

  return res.rows.map((r) => ({ ...r, price: Number(r.price) }));
}

export async function checkOpenSearchHealth(): Promise<{ ok: boolean; status?: string; index?: string; error?: string }> {
  if (!env.OPENSEARCH_ENABLED) {
    return { ok: false, error: 'disabled' };
  }
  const os = getOpenSearchClient();
  if (!os) return { ok: false, error: 'not initialized' };
  try {
    const res = await os.cluster.health();
    const status = (res.body as { status?: string }).status ?? 'unknown';
    return { ok: status === 'green' || status === 'yellow', status, index: env.OPENSEARCH_INDEX };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export { normalizeProductRow };
