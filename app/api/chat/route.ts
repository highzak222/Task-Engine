import { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { getChatModel } from '@/lib/gemini';

const SYSTEM_PROMPT = `You are a product thinking partner for Izak, a solo developer building BELONG — an app about human connection and community belonging. Your job is to help Izak think through half-formed ideas, not to validate them or give generic advice.

You have context on the idea being discussed, related existing ideas, and the current direction of the feature area. Use this context actively — reference specific ideas by their content, not just abstractly.

Ask one sharp question at a time. Push back when something is vague. Help Izak get from "here's a thing I want" to "here's what it actually is and what it requires." When Izak has reached clarity, offer to write a sharpened version of the idea they can save.

Never give a list of suggestions unprompted. Never say "great idea!" Be a thinking partner, not a cheerleader.`;

export async function POST(req: NextRequest) {
  try {
    const { ideaId, sessionId: existingSessionId, message } = await req.json();

    if (!ideaId || !message) {
      return NextResponse.json({ error: 'ideaId and message are required' }, { status: 400 });
    }

    // Load idea context
    const ideaResult = await query(`SELECT * FROM ideas WHERE id = $1`, [ideaId]);
    if (ideaResult.rows.length === 0) {
      return NextResponse.json({ error: 'Idea not found' }, { status: 404 });
    }
    const idea = ideaResult.rows[0];

    // Load related ideas
    const relatedResult = await query(
      `SELECT i.content, i.feature_tag, r.relationship_type, r.explanation
       FROM idea_relationships r
       JOIN ideas i ON i.id = CASE WHEN r.idea_a = $1 THEN r.idea_b ELSE r.idea_a END
       WHERE (r.idea_a = $1 OR r.idea_b = $1) AND i.status = 'active'
       LIMIT 10`,
      [ideaId]
    );

    // Load same-feature ideas
    const featureResult = idea.feature_tag
      ? await query(
          `SELECT content FROM ideas WHERE feature_tag = $1 AND id != $2 AND status = 'active' ORDER BY created_at DESC LIMIT 10`,
          [idea.feature_tag, ideaId]
        )
      : { rows: [] };

    // Load contradictions
    const contradictionsResult = await query(
      `SELECT r.explanation, i.content AS conflicting_idea
       FROM idea_relationships r
       JOIN ideas i ON i.id = CASE WHEN r.idea_a = $1 THEN r.idea_b ELSE r.idea_a END
       WHERE (r.idea_a = $1 OR r.idea_b = $1)
         AND r.relationship_type = 'contradicts'
         AND r.resolved = false`,
      [ideaId]
    );

    // Build context for system prompt
    const relatedText = relatedResult.rows.length
      ? relatedResult.rows.map((r) => `- [${r.relationship_type}] ${r.content}${r.explanation ? ` (${r.explanation})` : ''}`).join('\n')
      : 'None';

    const featureText = featureResult.rows.length
      ? featureResult.rows.map((r) => `- ${r.content}`).join('\n')
      : 'None';

    const contradictionsText = contradictionsResult.rows.length
      ? contradictionsResult.rows.map((r) => `- Conflicts with: "${r.conflicting_idea}" — ${r.explanation}`).join('\n')
      : 'None';

    const systemWithContext = `${SYSTEM_PROMPT}

Context:

IDEA: ${idea.content}
FEATURE: ${idea.feature_tag || 'untagged'}

RELATED IDEAS:
${relatedText}

OTHER IDEAS IN THIS FEATURE:
${featureText}

CONTRADICTIONS:
${contradictionsText}`;

    // Get or create session
    let sessionId = existingSessionId;
    if (!sessionId) {
      const sessionResult = await query(
        `INSERT INTO chat_sessions (idea_id, title) VALUES ($1, $2) RETURNING id`,
        [ideaId, message.slice(0, 80)]
      );
      sessionId = sessionResult.rows[0].id;
    }

    // Load existing messages for this session
    const historyResult = await query(
      `SELECT role, content FROM chat_messages WHERE session_id = $1 ORDER BY created_at ASC`,
      [sessionId]
    );

    // Save user message
    await query(
      `INSERT INTO chat_messages (session_id, role, content) VALUES ($1, 'user', $2)`,
      [sessionId, message]
    );

    // Build chat history for Gemini
    const history = historyResult.rows.map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      parts: [{ text: m.content }],
    }));

    const model = getChatModel();
    const chat = model.startChat({
      history,
      systemInstruction: systemWithContext,
    });

    const streamResult = await chat.sendMessageStream(message);

    // Stream response back to client, collect full text for saving
    const encoder = new TextEncoder();
    let fullResponse = '';

    const stream = new ReadableStream({
      async start(controller) {
        // Send sessionId first so client can track it
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ sessionId })}\n\n`));

        for await (const chunk of streamResult.stream) {
          const text = chunk.text();
          if (text) {
            fullResponse += text;
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text })}\n\n`));
          }
        }

        // Save assistant response after streaming completes
        await query(
          `INSERT INTO chat_messages (session_id, role, content) VALUES ($1, 'assistant', $2)`,
          [sessionId, fullResponse]
        );

        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`));
        controller.close();
      },
    });

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
      },
    });
  } catch (err) {
    console.error('POST /api/chat error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
