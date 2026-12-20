'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/Providers';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams?.get('next') ?? '/';
  const { login } = useAuth();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await login(email, password);
      showToast(`Welcome back, ${user.name}!`);
      router.push(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="text-center mb-5">
        <Link href="/" className="text-3xl font-extrabold text-[#131921]">
          shop<span className="text-[#ff9900]">sphere</span>
          <span className="text-base font-semibold text-gray-500">.in</span>
        </Link>
      </div>

      <div className="bg-white rounded-md border border-gray-300 p-6 space-y-5 shadow-sm">
        <h1 className="text-2xl font-semibold">Sign in</h1>

        {error && (
          <div className="bg-red-50 border border-red-300 text-red-700 text-sm rounded px-3 py-2">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-xs font-bold mb-1">
              Email
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#ff9900]"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-bold mb-1">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#ff9900]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2 rounded-md bg-[#ffd814] hover:bg-[#f7ca00] border border-[#fcd200] text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <div className="bg-gray-50 border border-gray-200 rounded p-3 text-xs space-y-2">
          <p className="font-semibold text-gray-700">Quick-fill demo accounts:</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setEmail('customer@shopsphere.dev');
                setPassword('Customer123!');
              }}
              className="flex-1 py-1.5 rounded border border-gray-300 bg-white hover:bg-gray-100 font-medium cursor-pointer"
            >
              Demo Customer
            </button>
            <button
              type="button"
              onClick={() => {
                setEmail('admin@shopsphere.dev');
                setPassword('Admin123!');
              }}
              className="flex-1 py-1.5 rounded border border-gray-300 bg-white hover:bg-gray-100 font-medium cursor-pointer"
            >
              Demo Admin
            </button>
          </div>
        </div>
      </div>

      <div className="mt-5 text-center space-y-2">
        <p className="text-xs text-gray-500">New to ShopSphere?</p>
        <Link
          href={`/register${next !== '/' ? `?next=${encodeURIComponent(next)}` : ''}`}
          className="block w-full py-2 rounded-md bg-white hover:bg-gray-50 border border-gray-300 text-sm font-medium"
        >
          Create your ShopSphere account
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm">Loading...</div>}>
      <LoginForm />
    </Suspense>
  );
}
