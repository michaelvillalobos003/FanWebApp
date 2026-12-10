import { FormEvent, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { Player, ScoutUser, ScoutingNote } from '../types/statcast';
import PlayerAvatar from './PlayerAvatar';
import TeamLogo from './TeamLogo';
import ScrollReveal from './ScrollReveal';
import SpotlightCard from './SpotlightCard';

interface WatchlistViewProps {
  players: Player[];
  favorites: string[];
  notes: ScoutingNote[];
  user: ScoutUser | null;
  onSelectPlayer: (playerId: string) => void;
  onRemoveFavorite: (playerId: string) => Promise<void>;
  onCreateNote: (playerId: string, content: string) => Promise<void>;
  onUpdateNote: (noteId: string, content: string) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
  onExplorePlayers: () => void;
  onOpenAuth: () => void;
}

export default function WatchlistView({
  players,
  favorites,
  notes,
  user,
  onSelectPlayer,
  onRemoveFavorite,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onExplorePlayers,
  onOpenAuth,
}: WatchlistViewProps) {
  const [composerOpen, setComposerOpen] = useState(false);
  const [playerQuery, setPlayerQuery] = useState('');
  const [selectedPlayerId, setSelectedPlayerId] = useState(players[0]?.id ?? '');
  const [noteInput, setNoteInput] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const favoritePlayers = players.filter((p) => favorites.includes(p.id));

  const selectablePlayers = useMemo(() => {
    const q = playerQuery.trim().toLowerCase();
    const list = q
      ? players.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.team.toLowerCase().includes(q) ||
            p.position.toLowerCase().includes(q)
        )
      : players;
    const sliced = list.slice(0, 150);
    if (!sliced.some((p) => p.id === selectedPlayerId)) {
      const current = players.find((p) => p.id === selectedPlayerId);
      if (current) return [current, ...sliced];
    }
    return sliced;
  }, [players, playerQuery, selectedPlayerId]);

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = noteInput.trim();
    if (!trimmed) {
      setValidationError('Enter a scouting note before saving.');
      return;
    }
    if (trimmed.length < 3) {
      setValidationError('Scouting note must be at least 3 characters.');
      return;
    }
    setValidationError(null);
    setSubmitting(true);
    try {
      await onCreateNote(selectedPlayerId, trimmed);
      setNoteInput('');
      setPlayerQuery('');
      setComposerOpen(false);
    } catch {
      // Error toast handled by parent
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (noteId: string) => {
    const trimmed = editingText.trim();
    if (!trimmed) {
      setEditError('Scouting note cannot be empty.');
      return;
    }
    if (trimmed.length < 3) {
      setEditError('Scouting note must be at least 3 characters.');
      return;
    }
    setEditError(null);
    setSubmitting(true);
    try {
      await onUpdateNote(noteId, trimmed);
      setEditingId(null);
      setEditingText('');
    } catch {
      // Error toast handled by parent
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="animate-theater-view">
      {/* Top True Black Band: Saved Players */}
      <section className="bg-[#000000] py-14 sm:py-20 px-5 sm:px-10 border-b border-[#86868b]/25">
        <div className="max-w-[1280px] mx-auto">
          <p className="text-[12px] font-semibold text-[#b64400] mb-1.5">Saved Players</p>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div className="overflow-hidden">
              <h1 className="apple-display text-[40px] sm:text-[56px] leading-[1.07] tracking-[-0.28px] text-[#f5f5f7] animate-theater-text">
                My Watchlist &amp; Notebook
              </h1>
            </div>
            {user && (
              <p className="text-[14px] text-[#86868b] tabular-nums">
                {favoritePlayers.length} saved · {notes.length} notes
              </p>
            )}
          </div>

          {!user ? (
            <SpotlightCard surface="charcoal" className="p-8 max-w-[600px]">
              <h2 className="apple-display text-[28px] text-[#f5f5f7] mb-2">
                Log in or sign up to access your Watchlist
              </h2>
              <p className="text-[15px] text-[#86868b] mb-6">
                Favorite players and write persistent scouting reports across sessions. Use Google,
                Email, or the 1-click Demo Scout Account.
              </p>
              <button
                type="button"
                onClick={onOpenAuth}
                className="rounded-full bg-[#0071e3] text-[#ffffff] px-5 py-2.5 text-[15px] hover:brightness-110 cursor-pointer transition-all"
              >
                Log In / Sign Up
              </button>
            </SpotlightCard>
          ) : favoritePlayers.length === 0 ? (
            <SpotlightCard
              surface="charcoal"
              className="p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
            >
              <div>
                <h2 className="apple-display text-[24px] text-[#f5f5f7] mb-1">
                  Your watchlist is empty
                </h2>
                <p className="text-[15px] text-[#86868b]">
                  Star any player in the directory to track their MLB metrics here.
                </p>
              </div>
              <button
                type="button"
                onClick={onExplorePlayers}
                className="rounded-full bg-[#0071e3] text-[#ffffff] px-5 py-2.5 text-[14px] hover:brightness-110 cursor-pointer transition-all whitespace-nowrap shrink-0 self-start sm:self-center"
              >
                Explore Players
              </button>
            </SpotlightCard>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {favoritePlayers.map((player, idx) => {
                const isPitcher = player.role === 'Pitcher';
                const primaryMetric = isPitcher
                  ? player.era !== undefined
                    ? `${player.era.toFixed(2)} ERA`
                    : '— ERA'
                  : player.ops !== undefined
                  ? `${player.ops.toFixed(3)} OPS`
                  : '— OPS';
                const secondaryMetric = isPitcher
                  ? player.whip !== undefined
                    ? `${player.whip.toFixed(2)} WHIP · ${player.strikeouts ?? 0} SO`
                    : 'MLB Pitcher'
                  : player.avg !== undefined
                  ? `${player.avg.toFixed(3).replace(/^0/, '')} AVG · ${player.homeRuns ?? 0} HR`
                  : 'MLB Roster';

                return (
                  <ScrollReveal key={player.id} delayMs={idx * 45}>
                    <SpotlightCard
                      interactive
                      surface="charcoal"
                      onClick={() => onSelectPlayer(player.id)}
                      className="p-7 flex flex-col justify-between h-full"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-4">
                          <PlayerAvatar
                            mlbId={player.mlbId}
                            name={player.name}
                            headshotUrl={player.headshotUrl}
                            team={player.team}
                            teamId={player.teamId}
                            size="lg"
                          />
                          <div>
                            <div className="inline-flex items-center gap-1.5 text-[12px] text-[#86868b]">
                              <TeamLogo
                                team={player.team}
                                teamId={player.teamId}
                                size="xs"
                                surface="dark"
                              />
                              <span>
                                {player.team} · {player.position}
                              </span>
                            </div>
                            <h3 className="apple-display text-[21px] tracking-[0.011em] text-[#f5f5f7] mt-0.5 leading-tight">
                              {player.name}
                            </h3>
                          </div>
                        </div>

                        <button
                          type="button"
                          aria-label={`Remove ${player.name} from watchlist`}
                          onClick={async (e) => {
                            e.stopPropagation();
                            await onRemoveFavorite(player.id);
                          }}
                          className="w-8 h-8 rounded-full bg-[#333336] flex items-center justify-center text-[#cccccc] hover:text-[#b64400] hover:bg-[#424245] cursor-pointer transition-colors shrink-0"
                        >
                          <X size={14} />
                        </button>
                      </div>

                      <div className="flex items-baseline justify-between gap-4 pt-5 mt-5 border-t border-[#86868b]/25 tabular-nums">
                        <span className="text-[19px] font-semibold text-[#f5f5f7]">
                          {primaryMetric}
                        </span>
                        <span className="text-[13px] text-[#86868b]">{secondaryMetric}</span>
                      </div>
                    </SpotlightCard>
                  </ScrollReveal>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Bottom True Black Band: Full CRUD Scouting Notebook */}
      <section className="bg-[#000000] py-14 sm:py-20 px-5 sm:px-10 min-h-[380px]">
        <div className="max-w-[1280px] mx-auto">
          <ScrollReveal>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
              <h2 className="apple-display text-[32px] sm:text-[40px] leading-[1.1] text-[#f5f5f7]">
                Scouting Notebook
              </h2>

              {user && (
                <button
                  type="button"
                  onClick={() => {
                    setComposerOpen((prev) => !prev);
                    setValidationError(null);
                  }}
                  className="rounded-full bg-[#0071e3] text-[#ffffff] px-5 py-2.5 text-[14px] hover:brightness-110 cursor-pointer transition-all inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-center active:scale-[0.98]"
                >
                  <Plus size={14} /> New Note
                </button>
              )}
            </div>
          </ScrollReveal>

          {user && composerOpen && (
            <form
              onSubmit={handleCreateSubmit}
              noValidate
              className="bg-[#1d1d1f] rounded-[28px] p-7 border border-[#86868b]/25 mb-6 animate-theater-modal"
            >
              <div className="grid grid-cols-1 md:grid-cols-[280px_1fr] gap-5 mb-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="notebook-player-select"
                      className="block text-[12px] text-[#86868b] px-1"
                    >
                      Player
                    </label>
                    <div className="relative w-40">
                      <Search
                        size={11}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#86868b] pointer-events-none"
                      />
                      <input
                        type="search"
                        value={playerQuery}
                        onChange={(e) => {
                          const next = e.target.value;
                          setPlayerQuery(next);
                          const q = next.trim().toLowerCase();
                          if (q.length >= 2) {
                            const match = players.find((p) => p.name.toLowerCase().includes(q));
                            if (match) setSelectedPlayerId(match.id);
                          }
                        }}
                        placeholder="Filter name..."
                        aria-label="Filter players for note"
                        className="w-full rounded-[210px] border border-[#86868b]/60 bg-[#000000] pl-7 pr-2.5 py-1 text-[11px] text-[#f5f5f7] placeholder:text-[#86868b] focus:outline-none focus:border-[#0071e3]"
                      />
                    </div>
                  </div>
                  <select
                    id="notebook-player-select"
                    value={selectedPlayerId}
                    onChange={(e) => setSelectedPlayerId(e.target.value)}
                    className="w-full rounded-[210px] border border-[#86868b]/60 bg-[#000000] px-4 py-2.5 text-[14px] text-[#f5f5f7] focus:outline-none focus:border-[#0071e3] cursor-pointer"
                  >
                    {selectablePlayers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.team})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="notebook-note-input"
                    className="block text-[12px] text-[#86868b] mb-2 px-1"
                  >
                    Observation
                  </label>
                  <input
                    id="notebook-note-input"
                    type="text"
                    value={noteInput}
                    onChange={(e) => {
                      setNoteInput(e.target.value);
                      if (validationError) setValidationError(null);
                    }}
                    placeholder="Write concise mechanical, pitch-mix, or approach note..."
                    className="w-full rounded-[210px] border border-[#86868b]/60 bg-[#000000] px-5 py-2.5 text-[14px] text-[#f5f5f7] placeholder:text-[#86868b] focus:outline-none focus:border-[#0071e3]"
                  />
                </div>
              </div>

              {validationError && (
                <p role="alert" className="text-[12px] text-[#b64400] mb-3">
                  {validationError}
                </p>
              )}

              <div className="flex items-center gap-2.5">
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-full bg-[#0071e3] text-[#ffffff] px-5 py-2 text-[13px] hover:brightness-110 cursor-pointer transition-all disabled:opacity-60"
                >
                  {submitting ? 'Saving...' : 'Save Note'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setComposerOpen(false);
                    setValidationError(null);
                  }}
                  className="rounded-full bg-[#333336] text-[#f5f5f7] px-5 py-2 text-[13px] hover:bg-[#424245] cursor-pointer transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {!user ? (
            <SpotlightCard surface="charcoal" className="p-7">
              <p className="text-[15px] text-[#86868b]">
                Sign in to create, edit, and organize scouting notes across players.
              </p>
            </SpotlightCard>
          ) : notes.length === 0 ? (
            <SpotlightCard
              surface="charcoal"
              className="p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div>
                <h3 className="apple-display text-[21px] text-[#f5f5f7]">No scouting notes yet</h3>
                <p className="text-[14px] text-[#86868b] mt-1">
                  Add your first observation for any MLB player in the notebook.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                className="rounded-full bg-[#333336] px-5 py-2 text-[13px] text-[#f5f5f7] hover:bg-[#424245] cursor-pointer self-start sm:self-center whitespace-nowrap shrink-0"
              >
                Create First Note
              </button>
            </SpotlightCard>
          ) : (
            <div className="space-y-4">
              {notes.map((note, idx) => {
                const player = players.find((p) => p.id === note.playerId);
                const isEditing = editingId === note.id;
                const isConfirming = confirmDeleteId === note.id;

                return (
                  <ScrollReveal key={note.id} delayMs={Math.min(idx, 6) * 40}>
                    <SpotlightCard surface="charcoal" className="p-7">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-[13px] text-[#86868b] mb-2">
                            <button
                              type="button"
                              onClick={() => onSelectPlayer(note.playerId)}
                              className="text-[#2997ff] hover:underline transition-colors cursor-pointer"
                            >
                              {player?.name ?? note.playerId}
                            </button>
                            {player && (
                              <span className="inline-flex items-center gap-1.5">
                                <TeamLogo
                                  team={player.team}
                                  teamId={player.teamId}
                                  size="xs"
                                  surface="dark"
                                />
                                <span>
                                  {player.team} · {player.position}
                                </span>
                              </span>
                            )}
                            <span>·</span>
                            <span className="tabular-nums">
                              {new Date(note.updatedAt).toLocaleDateString()}
                            </span>
                          </div>

                          {isEditing ? (
                            <div className="space-y-3 mt-2">
                              <input
                                type="text"
                                value={editingText}
                                onChange={(e) => {
                                  setEditingText(e.target.value);
                                  if (editError) setEditError(null);
                                }}
                                className="w-full rounded-[210px] border border-[#0071e3] bg-[#000000] px-4 py-2 text-[14px] text-[#f5f5f7] focus:outline-none"
                              />
                              {editError && (
                                <p role="alert" className="text-[12px] text-[#b64400]">
                                  {editError}
                                </p>
                              )}
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={submitting}
                                  onClick={() => handleSaveEdit(note.id)}
                                  className="rounded-full bg-[#0071e3] text-[#ffffff] px-4 py-1.5 text-[12px] cursor-pointer disabled:opacity-60"
                                >
                                  Save Changes
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(null);
                                    setEditError(null);
                                  }}
                                  className="rounded-full bg-[#333336] px-4 py-1.5 text-[12px] text-[#f5f5f7] hover:bg-[#424245] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="text-[16px] text-[#f5f5f7] leading-relaxed">
                              {note.content}
                            </p>
                          )}
                        </div>

                        {!isEditing && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {isConfirming ? (
                              <>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await onDeleteNote(note.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="rounded-full bg-[#b64400] text-[#ffffff] px-3.5 py-1.5 text-[12px] cursor-pointer"
                                >
                                  Confirm Delete
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-full bg-[#333336] px-3.5 py-1.5 text-[12px] text-[#f5f5f7] cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  aria-label="Edit scouting note"
                                  onClick={() => {
                                    setEditingId(note.id);
                                    setEditingText(note.content);
                                    setConfirmDeleteId(null);
                                    setEditError(null);
                                  }}
                                  className="w-8 h-8 rounded-full bg-[#333336] flex items-center justify-center text-[#cccccc] hover:text-[#ffffff] hover:bg-[#424245] cursor-pointer transition-colors"
                                >
                                  <Pencil size={13} />
                                </button>
                                <button
                                  type="button"
                                  aria-label="Delete scouting note"
                                  onClick={() => setConfirmDeleteId(note.id)}
                                  className="w-8 h-8 rounded-full bg-[#333336] flex items-center justify-center text-[#cccccc] hover:text-[#b64400] hover:bg-[#424245] cursor-pointer transition-colors"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    </SpotlightCard>
                  </ScrollReveal>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
