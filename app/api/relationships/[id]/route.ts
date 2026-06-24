import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function PATCH(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const result = await query(
      `UPDATE idea_relationships SET resolved = true WHERE id = $1 RETURNING *`,
      [params.id]
    );
    if (result.rows.length === 0) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ relationship: result.rows[0] });
  } catch (err) {
    console.error('PATCH /api/relationships/[id] error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
