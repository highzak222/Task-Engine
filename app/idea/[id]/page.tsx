'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';

interface Idea {
  id: string;
  content: string;
  feature_tag: string | null;
  status: string;
  created_at: string;
}

interface Relationship {
  id: string;
  idea_a: string;
  idea_b: string;
  relationship_type: string;
  explanation: string | null;
  resolved: boolean;
  idea_a_content: string;
  idea_b_content: string;
  idea_a_tag: string | null;
  idea_b_tag: string | null;
  similarity_score: number;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

interface Session {
  id: string;
  title: string | null;
  created_at: string;
  messages: Message[];
}

export default function IdeaDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [idea, setIdea] = useState<Idea | null>(null);
  const [relationships, setRelationships] = useState<Relationship[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);

  const [chatOpen, setChatOpen] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<{ role: string; content: string }[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadIdea = useCallback(async () => {
    const res = await fetch(`/api/ideas/${id}`);
    if (!res.ok) return;
    const data = await res.json();
    setIdea(data.idea);
    setRelationships(data.relationships ?? []);
  }, [id]);

  const loadSessions = useCallback(async () => {
    const res = await fetch(`/api/chat/${id}`);
    if (!res.ok) return;
    const data = await res.json();
    setSessions(data.sessions ?? []);
  }, [id]);

  useEffect(() => {
    Promise.all([loadIdea(), loadSessions()]).finally(() => setLoading(false));
  }, [loadIdea, loadSessions]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const openNewChat = () => {
    setActiveSessionId(null);
    setMessages([]);
    setChatOpen(true);
  };

  const openSession = (session: Session) => {
    setActiveSessionId(session.id);
    setMessages(session.messages.map((m) => ({ role: m.role, content: m.content })));
    setChatOpen(true);
  };

  const sendMessage = async () => {
    if (!chatInput.trim() || chatLoading) return;
    const userMsg = chatInput.trim();
    setChatInput('');
    setChatLoading(true);
    setMessages((m) => [...m, { role: 'user', content: userMsg }]);

    let assistantContent = '';
    setMessages((m) => [...m, { role: 'assistant', content: '' }]);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ideaId: id, sessionId: activeSessionId, message: userMsg }),
      });

      if (!res.ok || !res.body) throw new Error('Chat failed');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value);
        const lines = chunk.split('\n');
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          try {
            const parsed = JSON.parse(line.slice(6));
            if (parsed.sessionId && !activeSessionId) {
              setActiveSessionId(parsed.sessionId);
            }
            if (parsed.text) {
              assistantContent += parsed.text;
              setMessages((m) => {
                const updated = [...m];
                updated[updated.length - 1] = { role: 'assistant', content: assistantContent };
                return updated;
              });
            }
            if (parsed.done) {
              await loadSessions();
            }
          } catch {
            // ignore parse errors on partial chunks
          }
        }
      }
    } catch (err) {
      setMessages((m) => {
        const updated = [...m];
        updated[updated.length - 1] = { role: 'assistant', content: 'Error: chat failed. Try again.' };
        return updated;
      });
    } finally {
      setChatLoading(false);
    }
  };

  const handleChatKey = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      sendMessage();
    }
  };

  const related = relationships.filter((r) => r.relationship_type === 'similar');
  const contradictions = relationships.filter((r) => r.relationship_type === 'contradicts' && !r.resolved);

  if (loading) return <p className="text-gray-600 text-sm animate-pulse">Loading...</p>;
  if (!idea) return <p className="text-gray-600 text-sm">Idea not found.</p>;

  const otherIdeaContent = (r: Relationship) =>
    r.idea_a === idea.id ? r.idea_b_content : r.idea_a_content;
  const otherIdeaId = (r: Relationship) => (r.idea_a === idea.id ? r.idea_b : r.idea_a);
  const otherIdeaTag = (r: Relationship) => (r.idea_a === idea.id ? r.idea_b_tag : r.idea_a_tag);

  return (
    <div className="space-y-8">
      {/* Idea header */}
      <div className="space-y-3">
        <div className="flex items-center gap-3 flex-wrap">
          {idea.feature_tag && (
            <Link
              href={`/features`}
              className="px-2 py-0.5 bg-blue-950 border border-blue-800 text-blue-300 rounded text-xs font-mono hover:border-blue-600 transition-colors"
            >
              {idea.feature_tag}
            </Link>
          )}
          <span className={`px-2 py-0.5 rounded text-xs ${
            idea.status === 'active'
              ? 'bg-green-950 border border-green-800 text-green-400'
              : 'bg-gray-800 border border-gray-700 text-gray-500'
          }`}>
            {idea.status}
          </span>
          <span className="text-xs text-gray-600 ml-auto">
            {new Date(idea.created_at).toLocaleString()}
          </span>
        </div>
        <p className="text-gray-100 text-lg leading-relaxed">{idea.content}</p>
        <button
          onClick={openNewChat}
          className="text-sm px-4 py-2 bg-blue-800 hover:bg-blue-700 text-white rounded transition-colors"
        >
          Think this through →
        </button>
      </div>

      {/* Contradictions */}
      {contradictions.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-orange-400">Contradictions</h2>
          {contradictions.map((r) => (
            <div key={r.id} className="border border-orange-900 rounded p-3 space-y-2">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="text-gray-300">{idea.content.slice(0, 100)}</div>
                <Link href={`/idea/${otherIdeaId(r)}`} className="text-gray-300 hover:text-gray-100">
                  {otherIdeaContent(r).slice(0, 100)}
                  {otherIdeaTag(r) && <span className="text-gray-500 ml-1">[{otherIdeaTag(r)}]</span>}
                </Link>
              </div>
              {r.explanation && <p className="text-xs text-orange-300">{r.explanation}</p>}
              <Link href="/contradictions" className="text-xs text-orange-400 underline">Resolve →</Link>
            </div>
          ))}
        </div>
      )}

      {/* Related ideas */}
      {related.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-gray-400">Related ideas</h2>
          {related.map((r) => (
            <Link
              key={r.id}
              href={`/idea/${otherIdeaId(r)}`}
              className="block text-sm text-gray-300 bg-gray-900 border border-gray-800 hover:border-gray-600 rounded px-3 py-2 transition-colors"
            >
              {otherIdeaTag(r) && (
                <span className="text-xs text-blue-400 font-mono mr-2">[{otherIdeaTag(r)}]</span>
              )}
              {otherIdeaContent(r).slice(0, 140)}
              <span className="text-xs text-gray-600 ml-2">
                {(r.similarity_score * 100).toFixed(0)}% similar
              </span>
            </Link>
          ))}
        </div>
      )}

      {/* Past chat sessions */}
      {sessions.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-gray-400">Chat sessions</h2>
          {sessions.map((s) => (
            <button
              key={s.id}
              onClick={() => openSession(s)}
              className="w-full text-left text-sm text-gray-300 bg-gray-900 border border-gray-800 hover:border-gray-600 rounded px-3 py-2 transition-colors"
            >
              <span className="text-gray-500 text-xs mr-2">{new Date(s.created_at).toLocaleDateString()}</span>
              {s.title || 'Untitled session'}
              <span className="text-xs text-gray-600 ml-2">
                {s.messages.length} message{s.messages.length !== 1 ? 's' : ''}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Chat panel */}
      {chatOpen && (
        <div className="border border-blue-900 rounded-lg overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2 bg-blue-950/50 border-b border-blue-900">
            <span className="text-sm text-blue-300 font-medium">Thinking partner</span>
            <button
              onClick={() => setChatOpen(false)}
              className="text-gray-500 hover:text-gray-300 text-xs"
            >
              ✕ close
            </button>
          </div>
          <div className="h-80 overflow-y-auto p-4 space-y-3 bg-gray-950">
            {messages.length === 0 && (
              <p className="text-gray-600 text-sm">
                Send a message to start thinking through this idea.
              </p>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                className={`text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'text-gray-200 bg-gray-800 rounded px-3 py-2 ml-8'
                    : 'text-gray-300 pr-8'
                }`}
              >
                {m.role === 'assistant' && (
                  <span className="text-blue-400 text-xs font-medium block mb-1">agent</span>
                )}
                <span style={{ whiteSpace: 'pre-wrap' }}>{m.content}</span>
                {m.role === 'assistant' && !m.content && chatLoading && (
                  <span className="text-gray-600 animate-pulse">▋</span>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
          <div className="border-t border-gray-800 p-3 flex gap-2 bg-gray-900">
            <textarea
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={handleChatKey}
              placeholder="Type your message... (Cmd+Enter to send)"
              className="flex-1 bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm text-gray-100 placeholder-gray-600 resize-none focus:outline-none focus:border-blue-600 h-16"
              disabled={chatLoading}
            />
            <button
              onClick={sendMessage}
              disabled={!chatInput.trim() || chatLoading}
              className="px-4 py-2 bg-blue-700 hover:bg-blue-600 disabled:bg-gray-800 disabled:text-gray-600 text-white rounded text-sm font-medium transition-colors self-end"
            >
              Send
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
