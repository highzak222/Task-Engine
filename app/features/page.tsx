'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';

interface Feature {
  feature_tag: string;
  idea_count: string;
}

interface Idea {
  id: string;
  content: string;
  created_at: string;
}

interface FeatureDetail {
  ideas: Idea[];
  summary: string;
}

export default function FeaturesPage() {
  const [features, setFeatures] = useState<Feature[]>([]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [details, setDetails] = useState<Record<string, FeatureDetail>>({});
  const [loading, setLoading] = useState(true);
  const [loadingTag, setLoadingTag] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/features')
      .then((r) => r.json())
      .then((d) => setFeatures(d.features ?? []))
      .finally(() => setLoading(false));
  }, []);

  const toggle = async (tag: string) => {
    const next = !expanded[tag];
    setExpanded((e) => ({ ...e, [tag]: next }));
    if (next && !details[tag]) {
      setLoadingTag(tag);
      try {
        const res = await fetch(`/api/features/${encodeURIComponent(tag)}`);
        const data = await res.json();
        setDetails((d) => ({ ...d, [tag]: { ideas: data.ideas, summary: data.summary } }));
      } finally {
        setLoadingTag(null);
      }
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-100 mb-1">Feature Board</h1>
        <p className="text-gray-500 text-sm">Ideas grouped by auto-detected feature tag.</p>
      </div>

      {loading && <p className="text-gray-600 text-sm animate-pulse">Loading features...</p>}

      {!loading && features.length === 0 && (
        <p className="text-gray-600 text-sm">No ideas yet. <Link href="/" className="underline text-gray-400">Add one →</Link></p>
      )}

      <div className="space-y-2">
        {features.map((f) => (
          <div key={f.feature_tag} className="border border-gray-800 rounded-lg overflow-hidden">
            <button
              onClick={() => toggle(f.feature_tag)}
              className="w-full flex items-center justify-between px-4 py-3 bg-gray-900 hover:bg-gray-800 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <span className="font-mono text-blue-300 text-sm">{f.feature_tag}</span>
                <span className="text-xs text-gray-500">{f.idea_count} idea{Number(f.idea_count) !== 1 ? 's' : ''}</span>
              </div>
              <span className="text-gray-600 text-xs">{expanded[f.feature_tag] ? '▲' : '▼'}</span>
            </button>

            {expanded[f.feature_tag] && (
              <div className="px-4 py-3 border-t border-gray-800 bg-gray-950 space-y-4">
                {loadingTag === f.feature_tag && (
                  <p className="text-gray-600 text-xs animate-pulse">Generating summary...</p>
                )}
                {details[f.feature_tag] && (
                  <>
                    {details[f.feature_tag].summary && (
                      <div className="bg-gray-900 border border-gray-700 rounded px-3 py-2 text-xs text-gray-300 leading-relaxed italic">
                        {details[f.feature_tag].summary}
                      </div>
                    )}
                    <div className="space-y-1.5">
                      {details[f.feature_tag].ideas.map((idea) => (
                        <Link
                          key={idea.id}
                          href={`/idea/${idea.id}`}
                          className="block text-sm text-gray-300 bg-gray-900 border border-gray-800 hover:border-gray-600 rounded px-3 py-2 transition-colors"
                        >
                          <span className="text-gray-600 text-xs mr-2">
                            {new Date(idea.created_at).toLocaleDateString()}
                          </span>
                          {idea.content.slice(0, 140)}{idea.content.length > 140 ? '…' : ''}
                        </Link>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
