'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';

interface SearchResult {
  id: string;
  content: string;
  feature_tag: string | null;
  similarity: number;
  created_at: string;
}

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const search = async () => {
    if (!query.trim() || loading) return;
    setLoading(true);
    setSearched(true);
    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ q: query }),
      });
      const data = await res.json();
      setResults(data.results ?? []);
    } finally {
      setLoading(false);
    }
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') search();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-100 mb-1">Semantic Search</h1>
        <p className="text-gray-500 text-sm">
          Results ranked by meaning, not keywords. Powered by text-embedding-004.
        </p>
      </div>

      <div className="flex gap-2">
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKey}
          placeholder="Search across all ideas..."
          className="flex-1 bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-gray-100 placeholder-gray-600 focus:outline-none focus:border-blue-600 text-sm"
          autoFocus
        />
        <button
          onClick={search}
          disabled={!query.trim() || loading}
          className="px-5 py-3 bg-blue-700 hover:bg-blue-600 disabled:bg-gray-800 disabled:text-gray-600 text-white rounded-lg text-sm font-medium transition-colors"
        >
          {loading ? 'Searching...' : 'Search'}
        </button>
      </div>

      {searched && !loading && results.length === 0 && (
        <p className="text-gray-600 text-sm">No results. Try a different query.</p>
      )}

      <div className="space-y-2">
        {results.map((r) => (
          <Link
            key={r.id}
            href={`/idea/${r.id}`}
            className="block bg-gray-900 border border-gray-800 hover:border-gray-600 rounded-lg px-4 py-3 transition-colors"
          >
            <div className="flex items-center gap-2 mb-1.5">
              {r.feature_tag && (
                <span className="text-xs font-mono text-blue-400">[{r.feature_tag}]</span>
              )}
              <span className="text-xs text-gray-600 ml-auto">
                {(r.similarity * 100).toFixed(0)}% match · {new Date(r.created_at).toLocaleDateString()}
              </span>
            </div>
            <p className="text-sm text-gray-300 leading-relaxed">
              {r.content.slice(0, 200)}{r.content.length > 200 ? '…' : ''}
            </p>
          </Link>
        ))}
      </div>
    </div>
  );
}
