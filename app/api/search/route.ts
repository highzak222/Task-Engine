import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { generateEmbedding } from '@/lib/gemini';

export async function POST(req: NextRequest) {
  try {
    const { q } = await req.json();
    if (!q || typeof q !== 'string' || q.trim().length === 0) {
      return NextResponse.json({ error: 'Query is required' }, { status: 400 });
    }

    const embedding = await generateEmbedding(q.trim());
    const embeddingStr = `[${embedding.join(',')}]`;

    const result = await query(
      `SELECT id, content, feature_tag, status, created_at,
              1 - (embedding <=> $1::vector) AS similarity
       FROM ideas
       WHERE embedding IS NOT NULL AND status = 'active'
       ORDER BY embedding <=> $1::vector
       LIMIT 20`,
      [embeddingStr]
    );

    return NextResponse.json({ results: result.rows });
  } catch (err) {
    console.error('POST /api/search error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
