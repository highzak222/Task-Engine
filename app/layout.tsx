import type { Metadata } from 'next';
import './globals.css';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Idea Engine',
  description: 'Personal idea management for BELONG',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-950 text-gray-100">
        <nav className="border-b border-gray-800 px-6 py-3 flex gap-6 text-sm text-gray-400">
          <Link href="/" className="hover:text-gray-100 transition-colors font-semibold tracking-wide">
            IDEA ENGINE
          </Link>
          <span className="text-gray-700">|</span>
          <Link href="/" className="hover:text-gray-100 transition-colors">inbox</Link>
          <Link href="/features" className="hover:text-gray-100 transition-colors">features</Link>
          <Link href="/contradictions" className="hover:text-gray-100 transition-colors">contradictions</Link>
          <Link href="/search" className="hover:text-gray-100 transition-colors">search</Link>
        </nav>
        <main className="max-w-4xl mx-auto px-6 py-8">
          {children}
        </main>
      </body>
    </html>
  );
}
