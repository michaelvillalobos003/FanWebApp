import { GoogleGenAI, ThinkingLevel } from '@google/genai';

interface ChatTurnInput {
  role: 'user' | 'model';
  text: string;
}

interface ChatRequestBody {
  messages?: ChatTurnInput[];
  season?: number;
  rosterContext?: string;
  activePlayerSummary?: string;
  activeView?: string;
}

const MODEL_NAME = 'gemini-4-hydrogen';

function jsonResponse(payload: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

function buildSystemInstruction(body: ChatRequestBody): string {
  const season = body.season || 2026;
  const parts: string[] = [
    `You are the Baseball Scout AI built into the Baseball MLB Analytics & Scouting platform.`,
    `Answer any baseball question — ${season} MLB season leaders, player breakdowns, Statcast metrics (exit velocity, barrel%, sprint speed, fastball mph, spin rate, whiff%), historical records (e.g., fastest pitches ever like Aroldis Chapman at 105.8 mph, Ben Joyce, Jordan Hicks, Mason Miller, Paul Skenes), rules, strategy, and player comparisons.`,
    `Style:`,
    `- Be fast, crisp, and direct like an MLB front-office analyst.`,
    `- Keep answers concise (2–4 short sentences or up to 5 crisp bullet points) unless the user asks for a deep breakdown.`,
    `- Ground ${season} stats in the live MLB roster snapshot below whenever relevant, and clearly separate all-time records from ${season} season figures.`,
    `- Never invent exact current-day game scores you do not have.`,
  ];

  if (body.activeView) {
    parts.push(`Current screen: "${body.activeView}".`);
  }

  if (body.activePlayerSummary && body.activePlayerSummary.trim()) {
    parts.push(`Focused player:\n${body.activePlayerSummary.trim()}`);
  }

  if (body.rosterContext && body.rosterContext.trim()) {
    parts.push(`Live ${season} MLB snapshot:\n${body.rosterContext.trim()}`);
  }

  return parts.join('\n\n');
}

function getErrorStatusAndMessage(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('API key not valid')) {
    return { status: 401, message: 'The configured Gemini API key is invalid.' };
  }
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return { status: 401, message: 'Gemini API access was denied for this project.' };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return { status: 429, message: 'AI rate limit reached. Please wait a moment and try again.' };
  }
  return {
    status: 500,
    message: raw || 'Unable to reach Baseball AI right now.',
  };
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed. Use POST.' }, 405);
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return jsonResponse(
      { error: 'Baseball AI service is not configured yet for this app environment.' },
      500
    );
  }

  let body: ChatRequestBody;
  try {
    body = (await req.json()) as ChatRequestBody;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
  const cleaned = rawMessages
    .filter(
      (m): m is ChatTurnInput =>
        Boolean(m) &&
        (m.role === 'user' || m.role === 'model') &&
        typeof m.text === 'string' &&
        m.text.trim().length > 0
    )
    .slice(-12)
    .map((m) => ({
      role: m.role,
      text: m.text.trim().slice(0, 4000),
    }));

  if (cleaned.length === 0) {
    return jsonResponse({ error: 'Please enter a message before sending.' }, 400);
  }

  const latest = cleaned[cleaned.length - 1];
  if (latest.role !== 'user') {
    return jsonResponse({ error: 'The latest message must come from the user.' }, 400);
  }

  const prior = cleaned.slice(0, -1);
  const history: { role: 'user' | 'model'; parts: { text: string }[] }[] = [];
  for (const msg of prior) {
    if (history.length === 0 && msg.role !== 'user') {
      continue;
    }
    const prev = history[history.length - 1];
    if (prev && prev.role === msg.role) {
      prev.parts[0].text += `\n\n${msg.text}`;
    } else {
      history.push({ role: msg.role, parts: [{ text: msg.text }] });
    }
  }
  if (history.length > 0 && history[history.length - 1].role === 'user') {
    history.pop();
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const chat = ai.chats.create({
      model: MODEL_NAME,
      config: {
        systemInstruction: buildSystemInstruction(body),
        thinkingConfig: {
          thinkingLevel: ThinkingLevel.LOW,
        },
      },
      history,
    });

    const streamResponse = await chat.sendMessageStream({
      message: latest.text,
    });

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let fullReply = '';
        try {
          for await (const chunk of streamResponse) {
            const text = chunk.text;
            if (text) {
              fullReply += text;
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ chunk: text })}\n\n`)
              );
            }
          }
          if (!fullReply.trim()) {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ error: 'Received an empty response from Baseball AI.' })}\n\n`
              )
            );
          } else {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify({ done: true })}\n\n`));
          }
        } catch (streamErr) {
          const { message } = getErrorStatusAndMessage(streamErr);
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ error: message })}\n\n`));
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
      },
    });
  } catch (err) {
    console.error('Netlify Gemini chat error:', err);
    const { status, message } = getErrorStatusAndMessage(err);
    return jsonResponse({ error: message }, status);
  }
}
