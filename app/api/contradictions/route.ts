import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const result = await query(
      `SELECT r.*,
              a.content AS idea_a_content, a.feature_tag AS idea_a_tag, a.status AS idea_a_status,
              b.content AS idea_b_content, b.feature_tag AS idea_b_tag, b.status AS idea_b_status
       FROM idea_relationships r
       JOIN ideas a ON a.id = r.idea_a
       JOIN ideas b ON b.id = r.idea_b
       WHERE r.relationship_type = 'contradicts'
         AND r.resolved = false
         AND a.status = 'active'
         AND b.status = 'active'
       ORDER BY r.created_at DESC`
    );
    return NextResponse.json({ contradictions: result.rows });
  } catch (err) {
    console.error('GET /api/contradictions error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
