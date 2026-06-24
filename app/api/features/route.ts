import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const result = await query(
      `SELECT feature_tag, COUNT(*) AS idea_count
       FROM ideas
       WHERE status = 'active' AND feature_tag IS NOT NULL
       GROUP BY feature_tag
       ORDER BY idea_count DESC, feature_tag ASC`
    );
    return NextResponse.json({ features: result.rows });
  } catch (err) {
    console.error('GET /api/features error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
