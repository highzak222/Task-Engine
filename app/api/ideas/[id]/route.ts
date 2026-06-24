import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const ideaResult = await query(
      `SELECT * FROM ideas WHERE id = $1`,
      [params.id]
    );
    if (ideaResult.rows.length === 0) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const relResult = await query(
      `SELECT r.*,
              a.content AS idea_a_content, a.feature_tag AS idea_a_tag,
              b.content AS idea_b_content, b.feature_tag AS idea_b_tag
       FROM idea_relationships r
       JOIN ideas a ON a.id = r.idea_a
       JOIN ideas b ON b.id = r.idea_b
       WHERE r.idea_a = $1 OR r.idea_b = $1
       ORDER BY r.created_at DESC`,
      [params.id]
    );

    const sessionsResult = await query(
      `SELECT cs.*,
              (SELECT COUNT(*) FROM chat_messages WHERE session_id = cs.id) AS message_count
       FROM chat_sessions cs
       WHERE cs.idea_id = $1
       ORDER BY cs.created_at DESC`,
      [params.id]
    );

    return NextResponse.json({
      idea: ideaResult.rows[0],
      relationships: relResult.rows,
      sessions: sessionsResult.rows,
    });
  } catch (err) {
    console.error('GET /api/ideas/[id] error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json();
    const allowed = ['status', 'feature_tag'];
    const updates: string[] = [];
    const values: unknown[] = [];

    for (const key of allowed) {
      if (key in body) {
        updates.push(`${key} = $${values.length + 1}`);
        values.push(body[key]);
      }
    }
    if (updates.length === 0) {
      return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
    }
    updates.push(`updated_at = NOW()`);
    values.push(params.id);

    const result = await query(
      `UPDATE ideas SET ${updates.join(', ')} WHERE id = $${values.length} RETURNING *`,
      values
    );
    return NextResponse.json({ idea: result.rows[0] });
  } catch (err) {
    console.error('PATCH /api/ideas/[id] error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await query(
      `UPDATE ideas SET status = 'archived', updated_at = NOW() WHERE id = $1`,
      [params.id]
    );
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('DELETE /api/ideas/[id] error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
