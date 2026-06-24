'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';

interface Contradiction {
  id: string;
  idea_a: string;
  idea_b: string;
  idea_a_content: string;
  idea_b_content: string;
  idea_a_tag: string;
  idea_b_tag: string;
  explanation: string;
}

export default function ContradictionsPage() {
  const [contradictions, setContradictions] = useState<Contradiction[]>([]);
  const [loading, setLoading] = useState(true);
  const [resolving, setResolving] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch('/api/contradictions');
    const data = await res.json();
    setContradictions(data.contradictions ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const resolve = async (id: string) => {
    setResolving(id);
    await fetch(`/api/relationships/${id}`, { method: 'PATCH' });
    setContradictions((c) => c.filter((x) => x.id !== id));
    setResolving(null);
  };

  const archive = async (ideaId: string, relId: string) => {
    setResolving(relId);
    await fetch(`/api/ideas/${ideaId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'archived' }),
    });
    await fetch(`/api/relationships/${relId}`, { method: 'PATCH' });
    setContradictions((c) => c.filter((x) => x.id !== relId));
    setResolving(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-100 mb-1">Contradictions</h1>
        <p className="text-gray-500 text-sm">
          Unresolved conflicts between ideas. Resolve them, archive one, or think it through.
        </p>
      </div>

      {loading && <p className="text-gray-600 text-sm animate-pulse">Loading...</p>}

      {!loading && contradictions.length === 0 && (
        <div className="text-gray-600 text-sm py-8 text-center">
          No unresolved contradictions. <Link href="/" className="underline text-gray-400">Add ideas →</Link>
        </div>
      )}

      <div className="space-y-4">
        {contradictions.map((c) => (
          <div key={c.id} className="border border-orange-900 rounded-lg overflow-hidden">
            <div className="grid grid-cols-2 divide-x divide-orange-900/50">
              <Link href={`/idea/${c.idea_a}`} className="block p-4 bg-gray-900 hover:bg-gray-800 transition-colors">
                <p className="text-xs text-orange-400 mb-2 font-medium">Idea A</p>
                {c.idea_a_tag && (
                  <span className="text-xs text-blue-400 font-mono mr-2">[{c.idea_a_tag}]</span>
                )}
                <p className="text-sm text-gray-200 leading-relaxed">{c.idea_a_content}</p>
              </Link>
              <Link href={`/idea/${c.idea_b}`} className="block p-4 bg-gray-900 hover:bg-gray-800 transition-colors">
                <p className="text-xs text-orange-400 mb-2 font-medium">Idea B</p>
                {c.idea_b_tag && (
                  <span className="text-xs text-blue-400 font-mono mr-2">[{c.idea_b_tag}]</span>
                )}
                <p className="text-sm text-gray-200 leading-relaxed">{c.idea_b_content}</p>
              </Link>
            </div>
            <div className="px-4 py-3 border-t border-orange-900/50 bg-orange-950/30">
              <p className="text-xs text-orange-300 mb-3">{c.explanation}</p>
              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={() => resolve(c.id)}
                  disabled={resolving === c.id}
                  className="text-xs px-3 py-1.5 bg-green-900 border border-green-700 text-green-300 hover:bg-green-800 rounded transition-colors disabled:opacity-50"
                >
                  Mark resolved
                </button>
                <button
                  onClick={() => archive(c.idea_a, c.id)}
                  disabled={resolving === c.id}
                  className="text-xs px-3 py-1.5 bg-gray-800 border border-gray-700 text-gray-400 hover:bg-gray-700 rounded transition-colors disabled:opacity-50"
                >
                  Archive idea A
                </button>
                <button
                  onClick={() => archive(c.idea_b, c.id)}
                  disabled={resolving === c.id}
                  className="text-xs px-3 py-1.5 bg-gray-800 border border-gray-700 text-gray-400 hover:bg-gray-700 rounded transition-colors disabled:opacity-50"
                >
                  Archive idea B
                </button>
                <Link
                  href={`/idea/${c.idea_a}`}
                  className="text-xs px-3 py-1.5 bg-blue-950 border border-blue-800 text-blue-300 hover:bg-blue-900 rounded transition-colors"
                >
                  Think it through →
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
