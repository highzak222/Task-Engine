import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { generateFeatureSummary } from '@/lib/gemini';

export async function GET(
  _req: NextRequest,
  { params }: { params: { tag: string } }
) {
  try {
    const tag = decodeURIComponent(params.tag);

    const ideasResult = await query(
      `SELECT * FROM ideas WHERE feature_tag = $1 AND status = 'active' ORDER BY created_at DESC`,
      [tag]
    );
    const ideas = ideasResult.rows;

    // Check summary cache (10-min TTL)
    const cacheResult = await query(
      `SELECT summary, generated_at FROM feature_summaries
       WHERE feature_tag = $1
         AND generated_at > NOW() - INTERVAL '10 minutes'`,
      [tag]
    );

    let summary: string;
    if (cacheResult.rows.length > 0) {
      summary = cacheResult.rows[0].summary;
    } else {
      summary = ideas.length >= 2 ? await generateFeatureSummary(tag, ideas as { content: string }[]) : '';

      if (summary) {
        await query(
          `INSERT INTO feature_summaries (feature_tag, summary, generated_at)
           VALUES ($1, $2, NOW())
           ON CONFLICT (feature_tag) DO UPDATE
             SET summary = EXCLUDED.summary, generated_at = NOW()`,
          [tag, summary]
        );
      }
    }

    return NextResponse.json({ tag, ideas, summary });
  } catch (err) {
    console.error('GET /api/features/[tag] error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
