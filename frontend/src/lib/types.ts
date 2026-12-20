export interface User {
  id: string;
  email: string;
  name: string;
  role: 'customer' | 'admin';
  created_at?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image_url: string;
  display_order: number;
  product_count: number;
}

export interface Product {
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
  gallery?: string[];
  specs?: Record<string, string>;
  highlights?: string[];
  tags: string[];
  is_prime: boolean;
  is_featured: boolean;
  rating_avg: number;
  review_count: number;
  created_at: string;
}

export interface Review {
  id: string;
  rating: number;
  title: string;
  body: string;
  verified_purchase: boolean;
  author_name: string;
  created_at: string;
}

export interface SearchResponse {
  engine: 'opensearch' | 'postgres-fallback';
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  items: Product[];
  facets: {
    categories: Array<{ slug: string; name: string; count: number }>;
    brands: Array<{ name: string; count: number }>;
  };
}

export interface Suggestion {
  id: string;
  slug: string;
  title: string;
  category_name: string;
  price: number;
  image_url: string;
}

export interface CartItem {
  product_id: string;
  slug: string;
  title: string;
  brand: string;
  image_url: string;
  price: number;
  original_price: number | null;
  stock: number;
  is_prime: boolean;
  quantity: number;
  line_total: number;
}

export interface Cart {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  tax: number;
  total: number;
}

export interface ShippingAddress {
  fullName: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
}

export interface OrderItem {
  product_id: string | null;
  title: string;
  image_url: string;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface Order {
  id: string;
  order_number: string;
  status: 'pending' | 'confirmed' | 'packed' | 'shipped' | 'delivered' | 'cancelled';
  subtotal: number;
  shipping_fee: number;
  tax: number;
  total: number;
  shipping_address: ShippingAddress;
  payment_method: 'upi' | 'card' | 'cod' | 'wallet';
  payment_status: 'pending' | 'paid' | 'refunded';
  estimated_delivery: string;
  created_at: string;
  items: OrderItem[];
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  timestamp: string;
  services: {
    postgres: { ok: boolean; latencyMs?: number; error?: string };
    redis: { ok: boolean; latencyMs?: number; error?: string };
    opensearch: { ok: boolean; status?: string; index?: string; error?: string };
    s3: { ok: boolean; bucket: string; endpoint?: string; error?: string };
  };
}
