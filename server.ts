import express from 'express';
import path from 'node:path';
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

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const MODEL_NAME = 'gemini-4-hydrogen';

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

function prepareConversation(body: ChatRequestBody): {
  error?: string;
  latestText?: string;
  history?: { role: 'user' | 'model'; parts: { text: string }[] }[];
} {
  const rawMessages = Array.isArray(body.messages) ? body.messages : [];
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
    return { error: 'Please enter a message before sending.' };
  }

  const latest = cleaned[cleaned.length - 1];
  if (latest.role !== 'user') {
    return { error: 'The latest message must come from the user.' };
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

  return { latestText: latest.text, history };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, model: MODEL_NAME, configured: Boolean(process.env.GEMINI_API_KEY) });
  });

  app.post('/api/chat', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(500).json({
        error: 'Baseball AI service is not configured yet for this app environment.',
      });
      return;
    }

    const body = (req.body ?? {}) as ChatRequestBody;
    const { error, latestText, history } = prepareConversation(body);
    if (error || !latestText || !history) {
      res.status(400).json({ error: error ?? 'Invalid message payload.' });
      return;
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
        message: latestText,
      });

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      let fullReply = '';
      for await (const chunk of streamResponse) {
        const text = chunk.text;
        if (text) {
          fullReply += text;
          res.write(`data: ${JSON.stringify({ chunk: text })}\n\n`);
        }
      }

      if (!fullReply.trim()) {
        res.write(
          `data: ${JSON.stringify({ error: 'Received an empty response from Baseball AI.' })}\n\n`
        );
      } else {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      }
      res.end();
    } catch (err) {
      console.error('Gemini /api/chat error:', err);
      const { status, message } = getErrorStatusAndMessage(err);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.end();
      } else {
        res.status(status).json({ error: message });
      }
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Baseball server running on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Baseball server:', err);
  process.exit(1);
});
