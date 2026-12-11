import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUp,
  ArrowUpRight,
  ChevronUp,
  Clock,
  Minus,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { AppView, Player } from '../types/statcast';

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  latencyMs?: number;
}

interface ChatAiDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  players: Player[];
  rosterSeason: number;
  activeView: AppView;
  selectedPlayer?: Player;
  matchupPlayerA?: Player;
  matchupPlayerB?: Player;
}

const LATENCY_STORAGE_KEY = 'baseball_ai_est_latency_ms';
const DEFAULT_EST_LATENCY_MS = 2400;

const BASE_RECOMMENDED_QUESTIONS = [
  "Who's the best MLB player right now?",
  'Who threw the fastest pitch in MLB?',
  'Compare Shohei Ohtani and Aaron Judge',
  'Who leads MLB in home runs and ERA?',
];

function readEstimatedLatencyMs(): number {
  try {
    const raw = localStorage.getItem(LATENCY_STORAGE_KEY);
    if (!raw) return DEFAULT_EST_LATENCY_MS;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 800 && parsed <= 15000) {
      return Math.round(parsed);
    }
  } catch {
    // Ignore storage read errors
  }
  return DEFAULT_EST_LATENCY_MS;
}

function saveEstimatedLatencyMs(nextMs: number): void {
  try {
    localStorage.setItem(LATENCY_STORAGE_KEY, String(Math.round(nextMs)));
  } catch {
    // Ignore storage write errors
  }
}

function buildRosterContext(players: Player[]): string {
  if (players.length === 0) return '';

  const hitters = players
    .filter((p) => (p.role === 'Hitter' || p.role === 'Two-Way') && (p.ops ?? 0) > 0 && (p.atBats ?? 50) >= 20)
    .sort((a, b) => (b.ops ?? 0) - (a.ops ?? 0))
    .slice(0, 5);

  const hrLeaders = players
    .filter((p) => (p.homeRuns ?? 0) > 0)
    .sort((a, b) => (b.homeRuns ?? 0) - (a.homeRuns ?? 0))
    .slice(0, 5);

  const pitchers = players
    .filter((p) => (p.role === 'Pitcher' || p.role === 'Two-Way') && (p.era ?? 99) < 20 && (p.inningsPitchedNum ?? 10) >= 10)
    .sort((a, b) => (a.era ?? 99) - (b.era ?? 99))
    .slice(0, 5);

  const veloLeaders = players
    .filter((p) => (p.fastballMph ?? 0) > 0)
    .sort((a, b) => (b.fastballMph ?? 0) - (a.fastballMph ?? 0))
    .slice(0, 5);

  const kLeaders = players
    .filter((p) => (p.strikeouts ?? 0) > 0)
    .sort((a, b) => (b.strikeouts ?? 0) - (a.strikeouts ?? 0))
    .slice(0, 5);

  const lines: string[] = [`Tracked active MLB players: ${players.length}`];

  if (hitters.length > 0) {
    lines.push(
      'Top Hitters (OPS): ' +
        hitters
          .map(
            (p) =>
              `${p.name} (${p.team}, ${p.position}): ${(p.ops ?? 0).toFixed(3)} OPS, ${(p.avg ?? 0).toFixed(3)} AVG, ${p.homeRuns ?? 0} HR, ${p.rbi ?? 0} RBI`
          )
          .join(' | ')
    );
  }

  if (hrLeaders.length > 0) {
    lines.push(
      'Home Run Leaders: ' +
        hrLeaders.map((p) => `${p.name} (${p.team}): ${p.homeRuns ?? 0} HR`).join(' | ')
    );
  }

  if (pitchers.length > 0) {
    lines.push(
      'Top Pitchers (ERA): ' +
        pitchers
          .map(
            (p) =>
              `${p.name} (${p.team}): ${(p.era ?? 0).toFixed(2)} ERA, ${(p.whip ?? 0).toFixed(2)} WHIP, ${p.strikeouts ?? 0} SO${p.fastballMph ? `, ${p.fastballMph.toFixed(1)} mph FB` : ''}`
          )
          .join(' | ')
    );
  }

  if (kLeaders.length > 0) {
    lines.push(
      'Strikeout Leaders: ' +
        kLeaders.map((p) => `${p.name} (${p.team}): ${p.strikeouts ?? 0} SO`).join(' | ')
    );
  }

  if (veloLeaders.length > 0) {
    lines.push(
      'Fastball Velocity Leaders: ' +
        veloLeaders.map((p) => `${p.name} (${p.team}): ${p.fastballMph?.toFixed(1)} mph`).join(' | ')
    );
  }

  return lines.join('\n');
}

function formatPlayerBrief(player: Player): string {
  const stats: string[] = [
    `${player.name} (#${player.jersey}, ${player.teamName ?? player.team}, ${player.position}, ${player.role})`,
  ];
  if (player.role !== 'Pitcher') {
    stats.push(
      `Hitting: ${(player.avg ?? 0).toFixed(3)} AVG, ${(player.obp ?? 0).toFixed(3)} OBP, ${(player.slg ?? 0).toFixed(3)} SLG, ${(player.ops ?? 0).toFixed(3)} OPS, ${player.homeRuns ?? 0} HR, ${player.rbi ?? 0} RBI, ${player.stolenBases ?? 0} SB`
    );
    if (player.exitVelo) {
      stats.push(`Exit Velo: ${player.exitVelo.toFixed(1)} mph, Barrel%: ${player.barrelPct ?? 'N/A'}%`);
    }
  }
  if (player.role !== 'Hitter') {
    stats.push(
      `Pitching: ${(player.era ?? 0).toFixed(2)} ERA, ${(player.whip ?? 0).toFixed(2)} WHIP, ${player.wins ?? 0}-${player.losses ?? 0}, ${player.strikeouts ?? 0} SO, ${player.inningsPitched ?? '0.0'} IP`
    );
    if (player.fastballMph) {
      stats.push(`Fastball: ${player.fastballMph.toFixed(1)} mph, Spin: ${player.spinRate ?? 'N/A'} rpm`);
    }
  }
  return stats.join(' | ');
}

function renderFormattedText(text: string) {
  const lines = text.split('\n');

  const renderInlineBold = (line: string) => {
    const segments = line.split(/(\*\*[^*]+\*\*)/g);
    return segments.map((seg, idx) => {
      if (seg.startsWith('**') && seg.endsWith('**') && seg.length > 4) {
        return (
          <strong key={idx} className="font-semibold text-[#ffffff]">
            {seg.slice(2, -2)}
          </strong>
        );
      }
      return <Fragment key={idx}>{seg}</Fragment>;
    });
  };

  return (
    <div className="space-y-1.5 text-[13px] leading-[1.48] tracking-[-0.01em] text-[#f5f5f7]">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={i} className="h-1" />;
        }
        if (/^[-*•]\s+/.test(trimmed)) {
          const content = trimmed.replace(/^[-*•]\s+/, '');
          return (
            <div key={i} className="flex items-start gap-2 pl-0.5">
              <span className="mt-[7px] h-1.5 w-1.5 rounded-full bg-[#2997ff] shrink-0" />
              <span>{renderInlineBold(content)}</span>
            </div>
          );
        }
        return <p key={i}>{renderInlineBold(trimmed)}</p>;
      })}
    </div>
  );
}

export default function ChatAiDrawer({
  isOpen,
  onClose,
  players,
  rosterSeason,
  activeView,
  selectedPlayer,
  matchupPlayerA,
  matchupPlayerB,
}: ChatAiDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [estimatedLatencyMs, setEstimatedLatencyMs] = useState<number>(() =>
    readEstimatedLatencyMs()
  );
  const [elapsedMs, setElapsedMs] = useState(0);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isMinimized, setIsMinimized] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const requestStartRef = useRef<number>(0);

  const rosterContext = useMemo(() => buildRosterContext(players), [players]);

  const activePlayerSummary = useMemo(() => {
    if (activeView === 'profile' && selectedPlayer) {
      return formatPlayerBrief(selectedPlayer);
    }
    if (activeView === 'matchup' && matchupPlayerA && matchupPlayerB) {
      return `Matchup A: ${formatPlayerBrief(matchupPlayerA)}\nMatchup B: ${formatPlayerBrief(matchupPlayerB)}`;
    }
    return '';
  }, [activeView, selectedPlayer, matchupPlayerA, matchupPlayerB]);

  const recommendedQuestions = useMemo(() => {
    if (activeView === 'profile' && selectedPlayer) {
      return [
        `Break down ${selectedPlayer.name}'s strengths`,
        ...BASE_RECOMMENDED_QUESTIONS.slice(0, 3),
      ];
    }
    if (activeView === 'matchup' && matchupPlayerA && matchupPlayerB) {
      return [
        `Who wins a ${matchupPlayerA.name} vs ${matchupPlayerB.name} matchup?`,
        ...BASE_RECOMMENDED_QUESTIONS.slice(0, 3),
      ];
    }
    return BASE_RECOMMENDED_QUESTIONS;
  }, [activeView, selectedPlayer, matchupPlayerA, matchupPlayerB]);

  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, streamingText, isSending, isOpen, isMinimized]);

  useEffect(() => {
    if (isOpen && !isMinimized) {
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen, isMinimized]);

  useEffect(() => {
    if (isOpen) {
      setIsMinimized(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isSending) {
      setElapsedMs(0);
      return;
    }

    const start = requestStartRef.current || performance.now();
    const intervalId = window.setInterval(() => {
      setElapsedMs(performance.now() - start);
    }, 100);

    return () => window.clearInterval(intervalId);
  }, [isSending]);

  const streamChatReply = async (conversation: ChatMessage[]) => {
    const startTime = performance.now();
    requestStartRef.current = startTime;
    setElapsedMs(0);
    setStreamingText('');

    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messages: conversation.map((m) => ({ role: m.role, text: m.text })),
        season: rosterSeason,
        rosterContext,
        activePlayerSummary,
        activeView,
      }),
    });

    const contentType = response.headers.get('content-type') || '';

    if (response.ok && contentType.includes('text/event-stream') && response.body) {
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let assembled = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() ?? '';

        for (const evt of events) {
          const lines = evt.split('\n');
          for (const line of lines) {
            if (!line.startsWith('data:')) continue;
            const rawJson = line.slice(5).trim();
            if (!rawJson) continue;

            let parsed: { chunk?: string; done?: boolean; error?: string };
            try {
              parsed = JSON.parse(rawJson) as {
                chunk?: string;
                done?: boolean;
                error?: string;
              };
            } catch {
              continue;
            }

            if (parsed.error) {
              throw new Error(parsed.error);
            }
            if (parsed.chunk) {
              assembled += parsed.chunk;
              setStreamingText(assembled);
            }
          }
        }
      }

      if (!assembled.trim()) {
        throw new Error('Received an empty response from Baseball AI.');
      }

      const totalMs = Math.round(performance.now() - startTime);
      const nextEst = Math.round(estimatedLatencyMs * 0.45 + totalMs * 0.55);
      setEstimatedLatencyMs(nextEst);
      saveEstimatedLatencyMs(nextEst);

      return { reply: assembled, latencyMs: totalMs };
    }

    // Fallback for JSON error/reply responses
    const rawBody = await response.text();
    let payload: { reply?: string; error?: string } = {};
    try {
      payload = JSON.parse(rawBody) as { reply?: string; error?: string };
    } catch {
      throw new Error(
        response.ok
          ? 'Baseball AI returned an unexpected response format.'
          : `Baseball AI request failed (HTTP ${response.status}).`
      );
    }

    if (!response.ok || !payload.reply) {
      throw new Error(payload.error || `Baseball AI could not answer (HTTP ${response.status}).`);
    }

    const totalMs = Math.round(performance.now() - startTime);
    const nextEst = Math.round(estimatedLatencyMs * 0.45 + totalMs * 0.55);
    setEstimatedLatencyMs(nextEst);
    saveEstimatedLatencyMs(nextEst);

    return { reply: payload.reply, latencyMs: totalMs };
  };

  const sendQuestion = async (rawPrompt: string) => {
    const trimmed = rawPrompt.trim();
    if (!trimmed || isSending) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInputValue('');
    setErrorText(null);
    setShowSuggestions(false);
    setIsSending(true);

    try {
      const { reply, latencyMs } = await streamChatReply(nextMessages);
      const aiMsg: ChatMessage = {
        id: `model-${Date.now()}`,
        role: 'model',
        text: reply,
        latencyMs,
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      setErrorText(
        err instanceof Error ? err.message : 'Unable to connect to Baseball AI.'
      );
    } finally {
      setStreamingText('');
      setIsSending(false);
    }
  };

  const handleRetry = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (!lastUser || isSending) return;
    setErrorText(null);
    setIsSending(true);

    void streamChatReply(messages)
      .then(({ reply, latencyMs }) => {
        setMessages((prev) => [
          ...prev,
          { id: `model-${Date.now()}`, role: 'model', text: reply, latencyMs },
        ]);
      })
      .catch((err) => {
        setErrorText(
          err instanceof Error ? err.message : 'Unable to connect to Baseball AI.'
        );
      })
      .finally(() => {
        setStreamingText('');
        setIsSending(false);
      });
  };

  const estSecondsLabel = Math.max(1, Math.round(estimatedLatencyMs / 1000));
  const remainingSec = Math.max(0, (estimatedLatencyMs - elapsedMs) / 1000);
  const progressPct = Math.min(92, Math.max(8, (elapsedMs / estimatedLatencyMs) * 100));

  if (!isOpen) return null;

  if (isMinimized) {
    return (
      <aside
        aria-label="Baseball AI assistant dock"
        className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 animate-theater-modal"
      >
        <div className="flex items-center gap-2 rounded-full bg-[#1d1d1f]/95 backdrop-blur-xl border border-[#86868b]/35 pl-3.5 pr-2 py-2">
          <button
            type="button"
            onClick={() => setIsMinimized(false)}
            className="flex items-center gap-2.5 text-left cursor-pointer group"
          >
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#0071e3]/20 text-[#2997ff]">
              <Sparkles size={13} />
            </span>
            <span className="text-[13px] font-medium text-[#f5f5f7] group-hover:text-[#ffffff] whitespace-nowrap">
              {isSending ? `Baseball AI · ~${estSecondsLabel}s` : 'Baseball AI'}
            </span>
            <ChevronUp size={15} className="text-[#86868b] group-hover:text-[#f5f5f7]" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Baseball AI"
            className="p-1 rounded-full text-[#86868b] hover:text-[#f5f5f7] hover:bg-[#333336] cursor-pointer transition-colors"
          >
            <X size={14} />
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Baseball AI chat"
      className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-[396px] h-[min(74vh,600px)] flex flex-col rounded-[28px] bg-[#1d1d1f]/95 backdrop-blur-xl border border-[#86868b]/30 overflow-hidden animate-theater-modal"
    >
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#86868b]/20 bg-[#000000]/45 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0071e3]/20 border border-[#2997ff]/35 text-[#2997ff] shrink-0">
            <Sparkles size={15} />
          </span>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold tracking-[-0.015em] text-[#f5f5f7] leading-tight truncate">
              Baseball AI
            </p>
            <p className="text-[11px] text-[#86868b] leading-tight truncate tabular-nums">
              {rosterSeason} MLB Scout · Est. ~{estSecondsLabel}s reply
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setErrorText(null);
              }}
              aria-label="New chat"
              title="New chat"
              className="p-1.5 rounded-full text-[#86868b] hover:text-[#f5f5f7] hover:bg-[#333336] cursor-pointer transition-colors"
            >
              <RotateCcw size={14} />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsMinimized(true)}
            aria-label="Minimize chat"
            title="Minimize"
            className="p-1.5 rounded-full text-[#86868b] hover:text-[#f5f5f7] hover:bg-[#333336] cursor-pointer transition-colors"
          >
            <Minus size={15} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            title="Close"
            className="p-1.5 rounded-full text-[#86868b] hover:text-[#f5f5f7] hover:bg-[#333336] cursor-pointer transition-colors"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Conversation Area */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col justify-between gap-5">
            <div className="pt-2 px-1">
              <p className="text-[11px] uppercase tracking-[0.06em] text-[#2997ff] font-medium mb-1.5">
                Fast Live Scouting Desk
              </p>
              <h3 className="apple-display text-[22px] leading-[1.15] tracking-[-0.02em] text-[#f5f5f7]">
                Ask anything about MLB.
              </h3>
              <p className="mt-2 text-[13px] leading-[1.45] text-[#86868b]">
                Instant breakdowns on players, pitch velocity, {rosterSeason} stat leaders, matchups, and baseball history. Typical reply time: ~{estSecondsLabel}s.
              </p>
            </div>

            <div className="space-y-2">
              <p className="px-1 text-[11px] uppercase tracking-[0.05em] text-[#86868b]">
                Recommended Questions
              </p>
              <div className="flex flex-col gap-2">
                {recommendedQuestions.map((question) => (
                  <button
                    key={question}
                    type="button"
                    onClick={() => void sendQuestion(question)}
                    className="group flex items-center justify-between gap-2.5 text-left rounded-[16px] bg-[#000000]/65 hover:bg-[#333336]/80 border border-[#86868b]/25 hover:border-[#2997ff]/50 px-3.5 py-2.5 text-[13px] text-[#f5f5f7] cursor-pointer transition-all duration-200"
                  >
                    <span className="leading-[1.35]">{question}</span>
                    <ArrowUpRight
                      size={14}
                      className="text-[#86868b] group-hover:text-[#2997ff] shrink-0 transition-colors"
                    />
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                {msg.role === 'user' ? (
                  <div className="max-w-[85%] rounded-[20px] rounded-br-[6px] bg-[#0071e3] px-3.5 py-2.5 text-[13px] leading-[1.45] text-[#ffffff]">
                    {msg.text}
                  </div>
                ) : (
                  <>
                    <div className="max-w-[92%] rounded-[20px] rounded-bl-[6px] bg-[#000000]/75 border border-[#86868b]/25 px-3.5 py-3">
                      {renderFormattedText(msg.text)}
                    </div>
                    {typeof msg.latencyMs === 'number' && (
                      <span className="mt-1 px-1.5 text-[10px] text-[#86868b] tabular-nums">
                        Responded in {(msg.latencyMs / 1000).toFixed(1)}s
                      </span>
                    )}
                  </>
                )}
              </div>
            ))}

            {isSending && (
              <div className="flex justify-start">
                {streamingText ? (
                  <div className="max-w-[92%] rounded-[20px] rounded-bl-[6px] bg-[#000000]/75 border border-[#2997ff]/40 px-3.5 py-3 space-y-2">
                    {renderFormattedText(streamingText)}
                    <div className="flex items-center gap-1.5 text-[10px] text-[#2997ff] tabular-nums">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#2997ff] animate-pulse" />
                      <span>Streaming · {(elapsedMs / 1000).toFixed(1)}s</span>
                    </div>
                  </div>
                ) : (
                  <div className="w-[82%] rounded-[20px] rounded-bl-[6px] bg-[#000000]/75 border border-[#86868b]/25 px-3.5 py-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[12px]">
                      <span className="inline-flex items-center gap-1.5 text-[#f5f5f7]">
                        <Clock size={12} className="text-[#2997ff]" />
                        <span>Scouting answer...</span>
                      </span>
                      <span className="text-[11px] text-[#2997ff] tabular-nums">
                        {remainingSec > 0.2
                          ? `~${Math.ceil(remainingSec)}s left`
                          : 'Almost ready...'}
                      </span>
                    </div>
                    <div className="h-1 w-full rounded-full bg-[#333336] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0071e3] transition-[width] duration-150 ease-out"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <p className="text-[10px] text-[#86868b] tabular-nums">
                      Est. ~{estSecondsLabel}s total · {(elapsedMs / 1000).toFixed(1)}s elapsed
                    </p>
                  </div>
                )}
              </div>
            )}

            {errorText && (
              <div className="rounded-[16px] bg-[#b64400]/20 border border-[#b64400]/50 px-3.5 py-2.5 text-[12px] text-[#f5f5f7] flex items-center justify-between gap-2">
                <span>{errorText}</span>
                <button
                  type="button"
                  onClick={handleRetry}
                  className="rounded-full bg-[#333336] hover:bg-[#424245] px-2.5 py-1 text-[11px] text-[#ffffff] shrink-0 cursor-pointer transition-colors"
                >
                  Retry
                </button>
              </div>
            )}

            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Optional Quick Suggestions Drawer When Mid-Chat */}
      {messages.length > 0 && showSuggestions && (
        <div className="px-4 py-2 border-t border-[#86868b]/20 bg-[#000000]/50 flex flex-wrap gap-1.5 shrink-0">
          {recommendedQuestions.map((question) => (
            <button
              key={question}
              type="button"
              onClick={() => void sendQuestion(question)}
              disabled={isSending}
              className="rounded-full bg-[#333336]/80 hover:bg-[#424245] border border-[#86868b]/25 px-3 py-1 text-[11px] text-[#f5f5f7] cursor-pointer transition-colors disabled:opacity-50"
            >
              {question}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendQuestion(inputValue);
        }}
        className="px-3.5 py-3 border-t border-[#86868b]/20 bg-[#000000]/55 shrink-0"
      >
        {messages.length > 0 && (
          <div className="mb-2 flex items-center justify-between px-1">
            <button
              type="button"
              onClick={() => setShowSuggestions((prev) => !prev)}
              className="text-[11px] text-[#2997ff] hover:underline cursor-pointer"
            >
              {showSuggestions ? 'Hide recommended questions' : 'Recommended questions'}
            </button>
            {activeView === 'profile' && selectedPlayer && (
              <span className="text-[11px] text-[#86868b] truncate max-w-[170px]">
                Viewing: {selectedPlayer.name}
              </span>
            )}
          </div>
        )}

        <div className="flex items-center gap-2 rounded-full bg-[#000000] border border-[#86868b]/35 focus-within:border-[#2997ff] pl-4 pr-1.5 py-1.5 transition-colors">
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Ask about any player, pitch, or stat..."
            disabled={isSending}
            className="flex-1 bg-transparent text-[13px] text-[#f5f5f7] placeholder:text-[#86868b] focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!inputValue.trim() || isSending}
            aria-label="Send message"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0071e3] text-[#ffffff] hover:brightness-110 active:scale-[0.95] disabled:bg-[#333336] disabled:text-[#86868b] cursor-pointer disabled:cursor-not-allowed transition-all shrink-0"
          >
            <ArrowUp size={15} />
          </button>
        </div>
      </form>
    </aside>
  );
}
