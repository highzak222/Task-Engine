'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import Link from 'next/link';

interface RelatedIdea {
  id: string;
  content: string;
  feature_tag: string | null;
  similarity: number;
}

interface Contradiction {
  idea_id: string;
  explanation: string;
}

interface SubmitResult {
  idea: { id: string; content: string; feature_tag: string };
  related: RelatedIdea[];
  contradictions: Contradiction[];
  feature_tag: string;
}

export default function Home() {
  const [content, setContent] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [error, setError] = useState('');
  const [listening, setListening] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  const submit = useCallback(async () => {
    if (!content.trim() || loading) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await fetch('/api/ideas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Submission failed');
      }
      const data = await res.json();
      setResult(data);
      setContent('');
      setTimeout(() => textareaRef.current?.focus(), 100);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }, [content, loading]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      submit();
    }
  };

  const toggleVoice = () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if (!('SpeechRecognition' in window || 'webkitSpeechRecognition' in (window as any))) {
      setError('Voice input not supported in this browser.');
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SR();
    recognition.continuous = true;
    recognition.interimResults = true;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const transcript = Array.from(event.results as any[])
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((r: any) => r[0].transcript)
        .join('');
      setContent(transcript);
    };
    recognition.onend = () => setListening(false);
    recognition.start();
    recognitionRef.current = recognition;
    setListening(true);
  };

  const relatedMap: Record<string, string> = {};
  result?.related.forEach((r) => { relatedMap[r.id] = r.content; });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-100 mb-1">Idea Inbox</h1>
        <p className="text-gray-500 text-sm">Get it out of your head. The system does the rest.</p>
      </div>

      <div className="space-y-3">
        <textarea
          ref={textareaRef}
          value={content}
          onChange={(e) => setContent(e.target.value.slice(0, 2000))}
          onKeyDown={handleKeyDown}
          placeholder="What's the idea?"
          className="w-full h-40 bg-gray-900 border border-gray-700 rounded-lg px-4 py-3 text-gray-100 placeholder-gray-600 resize-none focus:outline-none focus:border-blue-600 text-base leading-relaxed"
          disabled={loading}
        />

        <div className="flex items-center justify-between">
          <span className="text-xs text-gray-600">{content.length}/2000 · Cmd+Enter to submit</span>
          <div className="flex gap-2">
            <button
              onClick={toggleVoice}
              className={`px-3 py-2 rounded text-sm border transition-colors ${
                listening
                  ? 'bg-red-900 border-red-700 text-red-300'
                  : 'bg-gray-900 border-gray-700 text-gray-400 hover:border-gray-500'
              }`}
              title="Voice input"
            >
              {listening ? '⏹ Stop' : '🎙 Voice'}
            </button>
            <button
              onClick={submit}
              disabled={!content.trim() || loading}
              className="px-5 py-2 bg-blue-700 hover:bg-blue-600 disabled:bg-gray-800 disabled:text-gray-600 text-white rounded text-sm font-medium transition-colors"
            >
              {loading ? 'Processing...' : 'Submit'}
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-950 border border-red-800 text-red-300 px-4 py-3 rounded text-sm">
          {error}
        </div>
      )}

      {loading && (
        <div className="text-gray-500 text-sm animate-pulse">
          Running pipeline: embedding → similarity search → Gemini analysis...
        </div>
      )}

      {result && (
        <div className="space-y-4 border-t border-gray-800 pt-6">
          <div className="flex items-center gap-3">
            <span className="text-gray-400 text-sm">Tagged as</span>
            <span className="px-2 py-0.5 bg-blue-950 border border-blue-800 text-blue-300 rounded text-xs font-mono">
              {result.feature_tag}
            </span>
            <Link
              href={`/idea/${result.idea.id}`}
              className="text-xs text-gray-500 hover:text-gray-300 ml-auto"
            >
              View idea →
            </Link>
          </div>

          {result.related.length > 0 && (
            <div>
              <p className="text-sm text-gray-400 mb-2">Related ideas</p>
              <div className="space-y-1.5">
                {result.related.map((r) => (
                  <Link
                    key={r.id}
                    href={`/idea/${r.id}`}
                    className="block text-sm text-gray-300 bg-gray-900 border border-gray-800 hover:border-gray-600 rounded px-3 py-2 transition-colors"
                  >
                    <span className="text-gray-500 mr-2 text-xs">
                      {(r.similarity * 100).toFixed(0)}%
                    </span>
                    {r.content.slice(0, 120)}{r.content.length > 120 ? '…' : ''}
                    {r.feature_tag && (
                      <span className="ml-2 text-xs text-gray-600">[{r.feature_tag}]</span>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {result.contradictions.length > 0 && (
            <div className="bg-orange-950 border border-orange-800 rounded-lg p-4 space-y-3">
              <p className="text-orange-300 font-medium text-sm">
                ⚠ Contradiction{result.contradictions.length > 1 ? 's' : ''} detected
              </p>
              {result.contradictions.map((c) => (
                <div key={c.idea_id} className="space-y-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-orange-900/30 border border-orange-800/50 rounded p-2 text-xs text-orange-200">
                      <p className="text-orange-400 mb-1 font-medium">New idea</p>
                      {result.idea.content.slice(0, 150)}
                    </div>
                    <div className="bg-orange-900/30 border border-orange-800/50 rounded p-2 text-xs text-orange-200">
                      <p className="text-orange-400 mb-1 font-medium">Conflicts with</p>
                      {relatedMap[c.idea_id]?.slice(0, 150) ?? c.idea_id}
                    </div>
                  </div>
                  <p className="text-xs text-orange-300">{c.explanation}</p>
                  <div className="flex gap-2 text-xs">
                    <Link
                      href={`/contradictions`}
                      className="text-orange-400 hover:text-orange-200 underline"
                    >
                      Resolve →
                    </Link>
                    <Link
                      href={`/idea/${result.idea.id}`}
                      className="text-orange-400 hover:text-orange-200 underline"
                    >
                      Think it through →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
