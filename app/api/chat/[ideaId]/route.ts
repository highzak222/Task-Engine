import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET(
  _req: NextRequest,
  { params }: { params: { ideaId: string } }
) {
  try {
    const sessionsResult = await query(
      `SELECT cs.*
       FROM chat_sessions cs
       WHERE cs.idea_id = $1
       ORDER BY cs.created_at DESC`,
      [params.ideaId]
    );

    const sessions = await Promise.all(
      sessionsResult.rows.map(async (session) => {
        const msgsResult = await query(
          `SELECT * FROM chat_messages WHERE session_id = $1 ORDER BY created_at ASC`,
          [session.id]
        );
        return { ...session, messages: msgsResult.rows };
      })
    );

    return NextResponse.json({ sessions });
  } catch (err) {
    console.error('GET /api/chat/[ideaId] error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
