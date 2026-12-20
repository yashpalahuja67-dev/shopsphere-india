'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/components/Providers';

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams?.get('next') ?? '/';
  const { register } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user = await register(name, email, password);
      showToast(`Account created — welcome, ${user.name}!`);
      router.push(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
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
        <h1 className="text-2xl font-semibold">Create account</h1>

        {error && (
          <div className="bg-red-50 border border-red-300 text-red-700 text-sm rounded px-3 py-2">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="name" className="block text-xs font-bold mb-1">
              Your name
            </label>
            <input
              id="name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="First and last name"
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#ff9900]"
            />
          </div>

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
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full border border-gray-300 rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#ff9900]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2 rounded-md bg-[#ffd814] hover:bg-[#f7ca00] border border-[#fcd200] text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'Creating account...' : 'Create your ShopSphere account'}
          </button>
        </form>

        <p className="text-xs text-gray-600 border-t pt-4">
          Already have an account?{' '}
          <Link href="/login" className="text-[#007185] hover:underline font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm">Loading...</div>}>
      <RegisterForm />
    </Suspense>
  );
}
