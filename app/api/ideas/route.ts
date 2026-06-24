import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { generateEmbedding, analyzeIdea, RelatedIdea } from '@/lib/gemini';

export async function POST(req: NextRequest) {
  try {
    const { content } = await req.json();
    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      return NextResponse.json({ error: 'Content is required' }, { status: 400 });
    }
    const trimmed = content.trim().slice(0, 2000);

    // 1. Save raw idea
    const insertResult = await query<{ id: string }>(
      `INSERT INTO ideas (content) VALUES ($1) RETURNING id`,
      [trimmed]
    );
    const ideaId = insertResult.rows[0].id;

    // 2. Generate embedding
    const embedding = await generateEmbedding(trimmed);
    const embeddingStr = `[${embedding.join(',')}]`;

    // 3. Update idea with embedding
    await query(
      `UPDATE ideas SET embedding = $1 WHERE id = $2`,
      [embeddingStr, ideaId]
    );

    // 4. Find similar ideas (top 10, then filter > 0.75)
    const similarResult = await query<RelatedIdea & { similarity: number }>(
      `SELECT id, content, feature_tag,
              1 - (embedding <=> $1::vector) AS similarity
       FROM ideas
       WHERE id != $2
         AND embedding IS NOT NULL
       ORDER BY embedding <=> $1::vector
       LIMIT 10`,
      [embeddingStr, ideaId]
    );
    const closeMatches = similarResult.rows.filter((r) => r.similarity > 0.75);

    // 5. Gemini analysis
    const analysis = await analyzeIdea(trimmed, closeMatches);
    const { feature_tag, contradictions } = analysis;

    // 6. Save relationships
    for (const match of closeMatches) {
      const contradiction = contradictions.find((c) => c.idea_id === match.id);
      await query(
        `INSERT INTO idea_relationships
           (idea_a, idea_b, relationship_type, similarity_score, explanation)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          ideaId,
          match.id,
          contradiction ? 'contradicts' : 'similar',
          match.similarity,
          contradiction?.explanation ?? null,
        ]
      );
    }

    // 7. Update idea with feature_tag
    await query(
      `UPDATE ideas SET feature_tag = $1, updated_at = NOW() WHERE id = $2`,
      [feature_tag, ideaId]
    );

    const ideaResult = await query(
      `SELECT * FROM ideas WHERE id = $1`,
      [ideaId]
    );

    return NextResponse.json({
      idea: ideaResult.rows[0],
      related: closeMatches,
      contradictions,
      feature_tag,
    });
  } catch (err) {
    console.error('POST /api/ideas error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const feature_tag = searchParams.get('feature_tag');
    const status = searchParams.get('status') ?? 'active';

    let sql = `SELECT * FROM ideas WHERE status = $1`;
    const params: unknown[] = [status];

    if (feature_tag) {
      sql += ` AND feature_tag = $2`;
      params.push(feature_tag);
    }
    sql += ` ORDER BY created_at DESC`;

    const result = await query(sql, params);
    return NextResponse.json({ ideas: result.rows });
  } catch (err) {
    console.error('GET /api/ideas error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
