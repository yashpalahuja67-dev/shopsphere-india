'use client';

import Link from 'next/link';
import { Globe, IndianRupee } from 'lucide-react';

export function Footer() {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="mt-10 text-white">
      <button
        type="button"
        onClick={scrollToTop}
        className="w-full bg-[#37475a] hover:bg-[#485769] text-[13px] py-3.5 font-medium transition-colors cursor-pointer"
      >
        Back to top
      </button>

      <div className="bg-[#232f3e]">
        <div className="max-w-6xl mx-auto px-6 py-12 grid grid-cols-2 md:grid-cols-4 gap-8 text-sm">
          <div>
            <h3 className="font-bold mb-3 text-white">Get to Know Us</h3>
            <ul className="space-y-2 text-gray-300 text-[13px]">
              <li><Link href="/search" className="hover:underline">About ShopSphere</Link></li>
              <li><Link href="/search?sort=rating" className="hover:underline">Customer Favorites</Link></li>
              <li><Link href="/search?prime=true" className="hover:underline">Express Delivery</Link></li>
              <li><Link href="/search?sort=newest" className="hover:underline">New Releases</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="font-bold mb-3 text-white">Shop Departments</h3>
            <ul className="space-y-2 text-gray-300 text-[13px]">
              <li><Link href="/search?category=electronics" className="hover:underline">Electronics</Link></li>
              <li><Link href="/search?category=computers" className="hover:underline">Computers &amp; Accessories</Link></li>
              <li><Link href="/search?category=home-kitchen" className="hover:underline">Home &amp; Kitchen</Link></li>
              <li><Link href="/search?category=fashion" className="hover:underline">Fashion &amp; Style</Link></li>
              <li><Link href="/search?category=sports-fitness" className="hover:underline">Sports &amp; Fitness</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="font-bold mb-3 text-white">Your Account</h3>
            <ul className="space-y-2 text-gray-300 text-[13px]">
              <li><Link href="/orders" className="hover:underline">Track Your Orders</Link></li>
              <li><Link href="/cart" className="hover:underline">Shopping Cart</Link></li>
              <li><Link href="/login" className="hover:underline">Sign In</Link></li>
              <li><Link href="/register" className="hover:underline">Create Account</Link></li>
            </ul>
          </div>
          <div>
            <h3 className="font-bold mb-3 text-white">Sell on ShopSphere</h3>
            <ul className="space-y-2 text-gray-300 text-[13px]">
              <li><Link href="/admin" className="hover:underline">Seller Central</Link></li>
              <li><Link href="/admin" className="hover:underline">Manage Inventory</Link></li>
              <li><Link href="/admin" className="hover:underline">Upload Product Media</Link></li>
            </ul>
          </div>
        </div>

        <div className="border-t border-white/10 py-6">
          <div className="max-w-5xl mx-auto px-6 flex flex-wrap items-center justify-center gap-4">
            <Link href="/" className="text-xl font-extrabold tracking-tight mr-4">
              shop<span className="text-[#ff9900]">sphere</span>
              <span className="text-xs font-semibold text-gray-300">.in</span>
            </Link>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-white/25 text-xs text-gray-200">
              <Globe className="w-3.5 h-3.5" /> English
            </span>
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-white/25 text-xs text-gray-200">
              <IndianRupee className="w-3.5 h-3.5" /> INR - Indian Rupee
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-white/25 text-xs text-gray-200">
              🇮🇳 India
            </span>
          </div>
        </div>
      </div>

      <div className="bg-[#131921] py-5 text-center text-xs text-gray-400">
        <p>© {new Date().getFullYear()} ShopSphere.in — Online Shopping India.</p>
      </div>
    </footer>
  );
}
