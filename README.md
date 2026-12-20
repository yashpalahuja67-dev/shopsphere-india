# ShopSphere.in — Full-Stack Amazon-Like E-Commerce Platform (India)

A production-structured, Amazon.in-inspired online marketplace localized for India (`₹` INR, M.R.P., ₹499 free delivery, 18% GST, UPI / Card / COD checkout) with **37 seeded products**, built with:

- **Frontend:** Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS
- **Backend:** Node.js + Express.js + TypeScript + Zod
- **Database:** PostgreSQL 16 (normalized relational schema + atomic transactions)
- **Caching:** Redis 7 (product/category/cart caching + targeted invalidation)
- **File Storage:** Amazon S3 (`@aws-sdk/client-s3` + presigned URLs, pre-wired with **RustFS** S3 locally with automatic bucket creation)
- **Product Search:** OpenSearch 2.17 (full-text fuzzy search, autocomplete suggestions, faceted filters & aggregations, with automatic PostgreSQL fallback)

---

## Architecture

```
Browser (Next.js / React :3000)
          │
          ▼  REST API (JSON + JWT)
Express.js Backend (:4000)
   ├── PostgreSQL (:5432)  ── Primary store (users, catalog, reviews, carts, orders)
   ├── Redis (:6379)       ── Read-through cache & invalidation
   ├── OpenSearch (:9200)  ── Fuzzy search, facets, autocomplete
   └── S3 / MinIO (:9000)  ── Product images (direct upload & presigned PUT URLs)
```

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js 20+** and **npm 10+**
- **Docker Desktop** (for PostgreSQL, Redis, OpenSearch, and MinIO)

> On Windows PowerShell you can install them with:
> ```powershell
> winget install OpenJS.NodeJS.LTS
> winget install Docker.DockerDesktop
> ```

### 1. Start infrastructure services
```bash
docker compose up -d
```
Wait ~30 seconds for OpenSearch to report healthy:
```bash
docker compose ps
```
MinIO Console is available at http://localhost:9001 (`minioadmin` / `minioadmin_password`).

### 2. Start the Backend (Express + TypeScript)
```bash
cd backend
cp .env.example .env
npm install
npm run db:migrate
npm run db:seed
npm run dev
```
The API runs at `http://localhost:4000`. Check service health at `http://localhost:4000/api/health`.

### 3. Start the Frontend (Next.js + React)
```bash
cd frontend
cp .env.local.example .env.local
npm install
npm run dev
```
Open http://localhost:3000 in your browser.

---

## Demo Accounts (Created by `npm run db:seed`)

| Role     | Email                    | Password     |
| -------- | ------------------------ | ------------ |
| Customer | `customer@shopsphere.dev`| `Customer123!`|
| Admin    | `admin@shopsphere.dev`   | `Admin123!`  |

Use the **Admin** account to access `/admin` (add/edit/delete products, upload product images to S3/MinIO, reindex OpenSearch, and monitor service health).

---

## Switching from MinIO to Real Amazon S3

Update `backend/.env`:
```env
S3_BUCKET=your-real-bucket-name
S3_REGION=us-east-1
S3_ENDPOINT=
S3_FORCE_PATH_STYLE=false
S3_PUBLIC_URL=https://your-real-bucket-name.s3.us-east-1.amazonaws.com
AWS_ACCESS_KEY_ID=your-access-key
AWS_SECRET_ACCESS_KEY=your-secret-key
```

---

## Switching to Managed OpenSearch / Elasticsearch

Update `backend/.env`:
```env
OPENSEARCH_NODE=https://your-domain.us-east-1.es.amazonaws.com
OPENSEARCH_USERNAME=admin
OPENSEARCH_PASSWORD=your-password
OPENSEARCH_INDEX=products
```

---

## Key API Endpoints

| Method | Path | Description |
| ------ | ---- | ----------- |
| `GET` | `/api/health` | Status of PostgreSQL, Redis, OpenSearch, and S3 |
| `POST` | `/api/auth/register` | Register a new customer account |
| `POST` | `/api/auth/login` | Sign in and receive JWT |
| `GET` | `/api/auth/me` | Get authenticated user profile |
| `GET` | `/api/categories` | List all categories (Redis cached) |
| `GET` | `/api/products` | List products with pagination/filters (Redis cached) |
| `GET` | `/api/products/featured` | Homepage deals, top-rated, and trending products |
| `GET` | `/api/products/search` | OpenSearch faceted full-text search (with PG fallback) |
| `GET` | `/api/products/suggest?q=` | Autocomplete product title suggestions |
| `GET` | `/api/products/:idOrSlug` | Product detail with gallery & reviews (Redis cached) |
| `POST` | `/api/products` | *(Admin)* Create product + index in OpenSearch + invalidate cache |
| `PUT` | `/api/products/:id` | *(Admin)* Update product + reindex + invalidate cache |
| `DELETE` | `/api/products/:id` | *(Admin)* Delete product + remove from index + invalidate cache |
| `POST` | `/api/products/reindex` | *(Admin)* Rebuild full OpenSearch index from PostgreSQL |
| `POST` | `/api/products/:id/reviews` | Add or update a product review (recomputes rating) |
| `GET` | `/api/cart` | Get current user's cart (Redis cached) |
| `POST` | `/api/cart/items` | Add item to cart |
| `PATCH` | `/api/cart/items/:productId` | Update item quantity |
| `DELETE` | `/api/cart/items/:productId` | Remove item from cart |
| `DELETE` | `/api/cart` | Clear cart |
| `GET` | `/api/orders` | List user's orders |
| `GET` | `/api/orders/:id` | Get single order details |
| `POST` | `/api/orders` | Place order (atomic PG transaction + stock decrement) |
| `POST` | `/api/uploads/presign` | *(Admin)* Generate S3 presigned PUT URL |
| `POST` | `/api/uploads/direct` | *(Admin)* Upload image file directly to S3/MinIO |

---

## Folder Structure

```
amazon-clone/
├── docker-compose.yml       # PostgreSQL, Redis, OpenSearch, MinIO
├── backend/                 # Express.js + TypeScript API
│   └── src/
│       ├── config/          # Environment validation (Zod)
│       ├── db/              # PG pool, schema.sql, migrate, seed
│       ├── services/        # redis.ts, s3.ts, search.ts, auth.ts
│       ├── middleware/      # JWT auth, validation, error handling
│       └── routes/          # REST endpoints
└── frontend/                # Next.js 15 App Router + React 19
    └── src/
        ├── app/             # Storefront, search, product, cart, checkout, orders, auth, admin
        ├── components/      # Navbar, Footer, ProductCard, StarRating, ImageUploader
        ├── context/         # AuthContext, CartContext
        └── lib/             # Typed API client & shared TypeScript types
```
