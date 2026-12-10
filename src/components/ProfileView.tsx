import { FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { Player, PlayerDetailData, ScoutUser, ScoutingNote } from '../types/statcast';
import { fetchPlayerDetail } from '../services/mlbApi';
import PlayerAvatar from './PlayerAvatar';
import TeamLogo from './TeamLogo';
import ScrollReveal from './ScrollReveal';
import SpotlightCard from './SpotlightCard';

interface ProfileViewProps {
  player: Player;
  isFavorite: boolean;
  user: ScoutUser | null;
  notes: ScoutingNote[];
  onBack: () => void;
  onToggleFavorite: (playerId: string) => void;
  onCompare: (playerId: string) => void;
  onCreateNote: (playerId: string, content: string) => Promise<void>;
  onUpdateNote: (noteId: string, content: string) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
  onOpenAuth: () => void;
}

export default function ProfileView({
  player,
  isFavorite,
  user,
  notes,
  onBack,
  onToggleFavorite,
  onCompare,
  onCreateNote,
  onUpdateNote,
  onDeleteNote,
  onOpenAuth,
}: ProfileViewProps) {
  const [detail, setDetail] = useState<PlayerDetailData | null>(null);
  const [detailLoading, setDetailLoading] = useState(true);
  const [newContent, setNewContent] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setDetail(null);
    setDetailLoading(true);

    fetchPlayerDetail(player.mlbId)
      .then((res) => {
        if (!active) return;
        setDetail(res);
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });

    return () => {
      active = false;
    };
  }, [player.mlbId]);

  const playerNotes = notes.filter((n) => n.playerId === player.id);
  const isPitcher = player.role === 'Pitcher';

  const statBlocks = isPitcher
    ? [
        { label: 'ERA', value: player.era !== undefined ? player.era.toFixed(2) : '—' },
        { label: 'WHIP', value: player.whip !== undefined ? player.whip.toFixed(2) : '—' },
        {
          label: 'Strikeouts',
          value: player.strikeouts !== undefined ? `${player.strikeouts}` : '—',
        },
        {
          label: 'K / 9 IP',
          value: player.kPer9 !== undefined ? player.kPer9.toFixed(1) : '—',
        },
      ]
    : [
        {
          label: 'Batting AVG',
          value: player.avg !== undefined ? player.avg.toFixed(3).replace(/^0/, '') : '—',
        },
        {
          label: 'OPS',
          value: player.ops !== undefined ? player.ops.toFixed(3) : '—',
        },
        {
          label: 'Home Runs',
          value: player.homeRuns !== undefined ? `${player.homeRuns}` : '—',
        },
        {
          label: 'RBI',
          value: player.rbi !== undefined ? `${player.rbi}` : '—',
        },
      ];

  const isoValue =
    player.slg !== undefined && player.avg !== undefined
      ? Math.max(0, player.slg - player.avg).toFixed(3).replace(/^0/, '')
      : null;

  const bbKRatio =
    player.walksPitching !== undefined &&
    player.strikeouts !== undefined &&
    player.walksPitching > 0
      ? (player.strikeouts / player.walksPitching).toFixed(2)
      : null;

  const secondaryMetrics = isPitcher
    ? [
        player.wins !== undefined && player.losses !== undefined
          ? { label: 'W-L', value: `${player.wins}-${player.losses}` }
          : null,
        player.inningsPitched ? { label: 'IP', value: player.inningsPitched } : null,
        player.gamesStarted !== undefined ? { label: 'GS', value: `${player.gamesStarted}` } : null,
        player.saves !== undefined && player.saves > 0
          ? { label: 'SV', value: `${player.saves}` }
          : null,
        bbKRatio ? { label: 'K/BB', value: bbKRatio } : null,
        player.fastballMph !== undefined
          ? { label: 'Max Fastball', value: `${player.fastballMph.toFixed(1)} MPH` }
          : null,
        player.spinRate !== undefined
          ? { label: 'Spin', value: `${player.spinRate.toLocaleString()} RPM` }
          : null,
        player.whiffPct !== undefined
          ? { label: 'Whiff %', value: `${player.whiffPct.toFixed(1)}%` }
          : null,
      ].filter((item): item is { label: string; value: string } => item !== null)
    : [
        player.obp !== undefined && player.slg !== undefined
          ? {
              label: 'OBP / SLG',
              value: `${player.obp.toFixed(3).replace(/^0/, '')} / ${player.slg
                .toFixed(3)
                .replace(/^0/, '')}`,
            }
          : null,
        isoValue ? { label: 'ISO', value: isoValue } : null,
        player.hits !== undefined ? { label: 'Hits', value: `${player.hits}` } : null,
        player.doubles !== undefined ? { label: '2B', value: `${player.doubles}` } : null,
        player.walks !== undefined ? { label: 'BB', value: `${player.walks}` } : null,
        player.stolenBases !== undefined
          ? { label: 'Stolen Bases', value: `${player.stolenBases}` }
          : null,
        player.exitVelo !== undefined
          ? { label: 'Max Exit Velo', value: `${player.exitVelo.toFixed(1)} MPH` }
          : null,
        player.barrelPct !== undefined
          ? { label: 'Barrel %', value: `${player.barrelPct.toFixed(1)}%` }
          : null,
        player.sprintSpeed !== undefined
          ? { label: 'Sprint Speed', value: `${player.sprintSpeed.toFixed(1)} ft/s` }
          : null,
      ].filter((item): item is { label: string; value: string } => item !== null);

  const metadataParts = [
    player.batSide && player.pitchHand ? `Bats/Throws ${player.batSide}/${player.pitchHand}` : null,
    player.height && player.weight ? `${player.height} · ${player.weight} lbs` : null,
    player.age ? `Age ${player.age}` : null,
    ...player.tags,
  ].filter(Boolean);

  const splits = isPitcher ? detail?.pitchingSplits ?? [] : detail?.hittingSplits ?? [];
  const seasons = isPitcher ? detail?.pitchingSeasons ?? [] : detail?.hittingSeasons ?? [];
  const careerRow = isPitcher ? detail?.pitchingCareer : detail?.hittingCareer;

  const birthplace = [detail?.birthCity, detail?.birthStateProvince, detail?.birthCountry ?? player.birthCountry]
    .filter(Boolean)
    .join(', ');

  const handleAddSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newContent.trim();
    if (!trimmed) {
      setFormError('Enter a scouting note before saving.');
      return;
    }
    if (trimmed.length < 3) {
      setFormError('Scouting note must be at least 3 characters.');
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      await onCreateNote(player.id, trimmed);
      setNewContent('');
    } catch {
      // Error toast handled by parent
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (noteId: string) => {
    const trimmed = editingContent.trim();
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
      setEditingContent('');
    } catch {
      // Error toast handled by parent
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div key={player.id} className="animate-theater-profile">
      {/* Band 1: True Black Theater Player Hero */}
      <section className="bg-[#000000] py-12 sm:py-16 px-5 sm:px-10">
        <div className="max-w-[1280px] mx-auto">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-[15px] text-[#2997ff] hover:underline cursor-pointer mb-8 transition-colors"
          >
            <ArrowLeft size={15} /> All Players
          </button>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 pb-12 border-b border-[#86868b]/25">
            <div className="flex flex-col sm:flex-row items-center sm:items-center gap-6 sm:gap-8 text-center sm:text-left">
              <div className="animate-theater-portrait shrink-0">
                <PlayerAvatar
                  mlbId={player.mlbId}
                  name={player.name}
                  headshotUrl={player.headshotUrl}
                  team={player.team}
                  teamId={player.teamId}
                  size="portrait"
                />
              </div>

              <div>
                <div className="overflow-hidden">
                  <div className="inline-flex items-center justify-center sm:justify-start gap-2 text-[14px] text-[#86868b] mb-2 animate-theater-text tabular-nums">
                    <TeamLogo
                      team={player.team}
                      teamId={player.teamId}
                      size="sm"
                      surface="dark"
                    />
                    <span>
                      {player.teamName ?? player.team} · {player.position}
                      {player.jersey > 0 ? ` · #${player.jersey}` : ''}
                      {detail?.nickName ? ` · “${detail.nickName}”` : ''}
                    </span>
                  </div>
                </div>

                <div className="overflow-hidden">
                  <h1
                    className="apple-display text-[40px] sm:text-[56px] lg:text-[64px] leading-[1.06] tracking-[-0.009em] text-[#f5f5f7] animate-theater-text"
                    style={{ animationDelay: '70ms' }}
                  >
                    {player.name}
                  </h1>
                </div>

                {metadataParts.length > 0 && (
                  <p
                    className="text-[15px] text-[#86868b] mt-3 tabular-nums animate-theater-text"
                    style={{ animationDelay: '130ms' }}
                  >
                    {metadataParts.join(' · ')}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center lg:justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onToggleFavorite(player.id)}
                className={`rounded-full px-6 py-2.5 text-[15px] whitespace-nowrap cursor-pointer transition-all inline-flex items-center gap-2 active:scale-[0.98] ${
                  isFavorite
                    ? 'bg-[#333336] text-[#ffffff]'
                    : 'bg-[#0071e3] text-[#ffffff] hover:brightness-110'
                }`}
              >
                {isFavorite && <Check size={15} className="text-[#2997ff]" />}
                {isFavorite ? 'Saved to Watchlist' : 'Save to Watchlist'}
              </button>

              <button
                type="button"
                onClick={() => onCompare(player.id)}
                className="rounded-full bg-[#333336] text-[#f5f5f7] px-6 py-2.5 text-[15px] whitespace-nowrap cursor-pointer hover:bg-[#424245] transition-colors active:scale-[0.98]"
              >
                Compare
              </button>
            </div>
          </div>

          {/* 4 Oversized KPI Stat Blocks */}
          <div className="grid grid-cols-2 lg:grid-cols-4 pt-10 gap-y-8 lg:gap-y-0 lg:divide-x lg:divide-[#86868b]/25">
            {statBlocks.map((stat, idx) => (
              <div
                key={stat.label}
                style={{ animationDelay: `${140 + idx * 60}ms` }}
                className={`animate-theater-text ${
                  idx === 0
                    ? 'lg:pr-8'
                    : idx === statBlocks.length - 1
                    ? 'lg:pl-8'
                    : 'lg:px-8'
                }`}
              >
                <p className="apple-display text-[40px] sm:text-[56px] leading-[1.07] tracking-[-0.28px] text-[#f5f5f7] tabular-nums">
                  {stat.value}
                </p>
                <p className="text-[14px] text-[#86868b] mt-2">{stat.label}</p>
              </div>
            ))}
          </div>

          {secondaryMetrics.length > 0 && (
            <div className="mt-10 pt-6 border-t border-[#86868b]/25 flex flex-wrap items-center gap-x-8 gap-y-3">
              {secondaryMetrics.map((m) => (
                <div key={m.label} className="flex items-baseline gap-2">
                  <span className="text-[13px] text-[#86868b]">{m.label}</span>
                  <span className="text-[15px] font-semibold text-[#f5f5f7] tabular-nums">
                    {m.value}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Band 2: True Black Theater — Situational Splits & Career Bio */}
      <section className="bg-[#000000] text-[#f5f5f7] py-20 sm:py-24 px-5 sm:px-10 border-t border-[#86868b]/20">
        <div className="max-w-[1280px] mx-auto">
          <ScrollReveal>
            <div className="mb-10">
              <p className="text-[12px] font-semibold text-[#b64400] mb-1.5">Splits &amp; Context</p>
              <h2 className="apple-display text-[36px] sm:text-[40px] leading-[1.1] text-[#f5f5f7]">
                Performance breakdown.
              </h2>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            {/* Left Card: Situational Splits (Home / Away / vs LHP / vs RHP) */}
            <ScrollReveal delayMs={60}>
              <SpotlightCard surface="charcoal" className="p-7 h-full flex flex-col justify-between">
                <div>
                  <h3 className="apple-display text-[28px] leading-[1.14] tracking-[0.196px] text-[#f5f5f7] mb-2">
                    Situational Splits
                  </h3>
                  <p className="text-[15px] text-[#86868b] mb-6">
                    Home, road, and handedness matchups from this season.
                  </p>

                  {detailLoading ? (
                    <div className="space-y-4">
                      {[0, 1, 2, 3].map((row) => (
                        <div key={row} className="h-14 rounded-[18px] bg-[#333336] animate-pulse" />
                      ))}
                    </div>
                  ) : splits.length === 0 ? (
                    <div className="rounded-[18px] bg-[#000000] border border-[#86868b]/20 p-5 text-[15px] text-[#86868b]">
                      No situational splits recorded yet for the current MLB season.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {splits.map((sp) => {
                        const primary = isPitcher ? sp.era ?? '—' : sp.ops ?? '—';
                        const secondary = isPitcher
                          ? `${sp.whip ?? '—'} WHIP · ${sp.ip ?? '0'} IP · ${sp.so ?? 0} SO`
                          : `${sp.avg ?? '—'} AVG · ${sp.hr ?? 0} HR · ${sp.rbi ?? 0} RBI`;
                        const numVal = isPitcher
                          ? Math.max(15, Math.min(100, ((5.2 - Number.parseFloat(sp.era ?? '4.0')) / 3.8) * 100))
                          : Math.max(15, Math.min(100, (Number.parseFloat(sp.ops ?? '0.7') / 1.2) * 100));

                        return (
                          <div
                            key={sp.label}
                            className="rounded-[18px] bg-[#000000] border border-[#86868b]/20 p-4"
                          >
                            <div className="flex items-baseline justify-between gap-4 mb-2">
                              <span className="text-[15px] font-semibold text-[#f5f5f7]">
                                {sp.label}
                              </span>
                              <span className="text-[18px] font-semibold text-[#2997ff] tabular-nums">
                                {primary}{' '}
                                <span className="text-[12px] font-normal text-[#86868b]">
                                  {isPitcher ? 'ERA' : 'OPS'}
                                </span>
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-[#333336] overflow-hidden mb-2">
                              <div
                                className="h-full rounded-full bg-[#0071e3] animate-theater-bar"
                                style={{ width: `${Math.round(numVal)}%` }}
                              />
                            </div>
                            <p className="text-[12px] text-[#86868b] tabular-nums">{secondary}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </SpotlightCard>
            </ScrollReveal>

            {/* Right Card: Career Totals & Official Bio */}
            <ScrollReveal delayMs={120}>
              <SpotlightCard surface="charcoal" className="p-7 h-full flex flex-col justify-between">
                <div>
                  <h3 className="apple-display text-[28px] leading-[1.14] tracking-[0.196px] text-[#f5f5f7] mb-2">
                    Career &amp; Player Profile
                  </h3>
                  <p className="text-[15px] text-[#86868b] mb-6">
                    Lifetime MLB production and scouting vitals.
                  </p>

                  {careerRow && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
                      {isPitcher ? (
                        <>
                          <div className="rounded-[18px] bg-[#000000] border border-[#86868b]/20 p-4">
                            <p className="apple-display text-[24px] text-[#f5f5f7] tabular-nums">
                              {careerRow.wins ?? 0}-{careerRow.losses ?? 0}
                            </p>
                            <p className="text-[12px] text-[#86868b] mt-1">Career W-L</p>
                          </div>
                          <div className="rounded-[18px] bg-[#000000] border border-[#86868b]/20 p-4">
                            <p className="apple-display text-[24px] text-[#2997ff] tabular-nums">
                              {careerRow.era ?? '—'}
                            </p>
                            <p className="text-[12px] text-[#86868b] mt-1">Career ERA</p>
                          </div>
                          <div className="rounded-[18px] bg-[#000000] border border-[#86868b]/20 p-4">
                            <p className="apple-display text-[24px] text-[#f5f5f7] tabular-nums">
                              {careerRow.so ?? 0}
                            </p>
                            <p className="text-[12px] text-[#86868b] mt-1">Career SO</p>
                          </div>
                          <div className="rounded-[18px] bg-[#000000] border border-[#86868b]/20 p-4">
                            <p className="apple-display text-[24px] text-[#f5f5f7] tabular-nums">
                              {careerRow.ip ?? '—'}
                            </p>
                            <p className="text-[12px] text-[#86868b] mt-1">Career IP</p>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="rounded-[18px] bg-[#000000] border border-[#86868b]/20 p-4">
                            <p className="apple-display text-[24px] text-[#f5f5f7] tabular-nums">
                              {careerRow.avg ?? '—'}
                            </p>
                            <p className="text-[12px] text-[#86868b] mt-1">Career AVG</p>
                          </div>
                          <div className="rounded-[18px] bg-[#000000] border border-[#86868b]/20 p-4">
                            <p className="apple-display text-[24px] text-[#2997ff] tabular-nums">
                              {careerRow.ops ?? '—'}
                            </p>
                            <p className="text-[12px] text-[#86868b] mt-1">Career OPS</p>
                          </div>
                          <div className="rounded-[18px] bg-[#000000] border border-[#86868b]/20 p-4">
                            <p className="apple-display text-[24px] text-[#f5f5f7] tabular-nums">
                              {careerRow.hr ?? 0}
                            </p>
                            <p className="text-[12px] text-[#86868b] mt-1">Career HR</p>
                          </div>
                          <div className="rounded-[18px] bg-[#000000] border border-[#86868b]/20 p-4">
                            <p className="apple-display text-[24px] text-[#f5f5f7] tabular-nums">
                              {careerRow.hits ?? 0}
                            </p>
                            <p className="text-[12px] text-[#86868b] mt-1">Career Hits</p>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  <div className="divide-y divide-[#86868b]/25 border-t border-b border-[#86868b]/25 text-[15px]">
                    <div className="py-3 flex justify-between items-center gap-4">
                      <span className="text-[#86868b]">Club</span>
                      <span className="inline-flex items-center gap-2 text-[#f5f5f7] font-semibold">
                        <TeamLogo
                          team={player.team}
                          teamId={player.teamId}
                          size="sm"
                          surface="dark"
                        />
                        <span>{player.teamName ?? player.team}</span>
                      </span>
                    </div>
                    <div className="py-3 flex justify-between gap-4">
                      <span className="text-[#86868b]">Position &amp; Role</span>
                      <span className="text-[#f5f5f7]">
                        {player.position} ({player.role})
                      </span>
                    </div>
                    <div className="py-3 flex justify-between gap-4">
                      <span className="text-[#86868b]">Bats / Throws</span>
                      <span className="text-[#f5f5f7] tabular-nums">
                        {player.batSide ?? '—'} / {player.pitchHand ?? '—'}
                      </span>
                    </div>
                    <div className="py-3 flex justify-between gap-4">
                      <span className="text-[#86868b]">Height &amp; Weight</span>
                      <span className="text-[#f5f5f7] tabular-nums">
                        {player.height ?? '—'} · {player.weight ? `${player.weight} lbs` : '—'}
                      </span>
                    </div>
                    <div className="py-3 flex justify-between gap-4">
                      <span className="text-[#86868b]">MLB Debut</span>
                      <span className="text-[#f5f5f7] tabular-nums">
                        {player.mlbDebutDate ?? '—'}
                      </span>
                    </div>
                    {birthplace && (
                      <div className="py-3 flex justify-between gap-4">
                        <span className="text-[#86868b]">Birthplace</span>
                        <span className="text-[#f5f5f7] text-right">{birthplace}</span>
                      </div>
                    )}
                    {detail?.draftYear && (
                      <div className="py-3 flex justify-between gap-4">
                        <span className="text-[#86868b]">Draft Year</span>
                        <span className="text-[#f5f5f7] tabular-nums">{detail.draftYear}</span>
                      </div>
                    )}
                  </div>
                </div>
              </SpotlightCard>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Band 3: True Black Theater — Year-by-Year Career Log & Personal Scouting Notes */}
      <section className="bg-[#000000] py-20 sm:py-24 px-5 sm:px-10 border-t border-[#86868b]/20">
        <div className="max-w-[1280px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          {/* Left 28px Card: Year-by-Year MLB History */}
          <ScrollReveal>
            <SpotlightCard surface="charcoal" className="p-7 h-full">
              <p className="text-[12px] font-semibold text-[#b64400] mb-1">Career Timeline</p>
              <h2 className="apple-display text-[28px] leading-[1.14] tracking-[0.196px] text-[#f5f5f7] mb-5">
                Year-by-Year MLB Stats
              </h2>

              {detailLoading ? (
                <div className="space-y-3">
                  {[0, 1, 2, 3, 4].map((r) => (
                    <div key={r} className="h-10 rounded-[12px] bg-[#333336] animate-pulse" />
                  ))}
                </div>
              ) : seasons.length === 0 ? (
                <p className="text-[15px] text-[#86868b]">
                  No prior MLB season logs available for this player yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px] tabular-nums">
                    <thead>
                      <tr className="border-b border-[#86868b]/30 text-[#86868b]">
                        <th className="py-2.5 pr-3 font-normal">Year</th>
                        <th className="py-2.5 px-2 font-normal">Team</th>
                        <th className="py-2.5 px-2 font-normal">G</th>
                        {isPitcher ? (
                          <>
                            <th className="py-2.5 px-2 font-normal">W-L</th>
                            <th className="py-2.5 px-2 font-normal">ERA</th>
                            <th className="py-2.5 px-2 font-normal">IP</th>
                            <th className="py-2.5 px-2 font-normal">SO</th>
                            <th className="py-2.5 pl-2 font-normal">WHIP</th>
                          </>
                        ) : (
                          <>
                            <th className="py-2.5 px-2 font-normal">AB</th>
                            <th className="py-2.5 px-2 font-normal">HR</th>
                            <th className="py-2.5 px-2 font-normal">RBI</th>
                            <th className="py-2.5 px-2 font-normal">AVG</th>
                            <th className="py-2.5 pl-2 font-normal">OPS</th>
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#86868b]/20">
                      {seasons.slice(0, 10).map((row, idx) => (
                        <tr key={`${row.season}-${row.team}-${idx}`} className="text-[#f5f5f7]">
                          <td className="py-2.5 pr-3 font-semibold">{row.season}</td>
                          <td className="py-2.5 px-2 text-[#86868b]">{row.team}</td>
                          <td className="py-2.5 px-2">{row.games}</td>
                          {isPitcher ? (
                            <>
                              <td className="py-2.5 px-2">
                                {row.wins ?? 0}-{row.losses ?? 0}
                              </td>
                              <td className="py-2.5 px-2 text-[#2997ff]">{row.era ?? '—'}</td>
                              <td className="py-2.5 px-2">{row.ip ?? '—'}</td>
                              <td className="py-2.5 px-2">{row.so ?? 0}</td>
                              <td className="py-2.5 pl-2">{row.whip ?? '—'}</td>
                            </>
                          ) : (
                            <>
                              <td className="py-2.5 px-2">{row.ab ?? 0}</td>
                              <td className="py-2.5 px-2">{row.hr ?? 0}</td>
                              <td className="py-2.5 px-2">{row.rbi ?? 0}</td>
                              <td className="py-2.5 px-2">{row.avg ?? '—'}</td>
                              <td className="py-2.5 pl-2 text-[#2997ff]">{row.ops ?? '—'}</td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SpotlightCard>
          </ScrollReveal>

          {/* Right 28px Card: Personal Scouting Notes */}
          <ScrollReveal delayMs={80}>
            <SpotlightCard surface="charcoal" className="p-7 h-full flex flex-col justify-between">
              <div>
                <p className="text-[12px] font-semibold text-[#b64400] mb-1">Scout Notebook</p>
                <h2 className="apple-display text-[28px] leading-[1.14] tracking-[0.196px] text-[#f5f5f7] mb-5">
                  Personal Scouting Notes
                </h2>

                {!user ? (
                  <div className="border border-[#86868b]/25 rounded-[20px] p-6 bg-[#000000]">
                    <p className="text-[17px] text-[#f5f5f7] font-semibold mb-1.5">
                      Log in or sign up to save scouting notes
                    </p>
                    <p className="text-[14px] text-[#86868b] mb-5">
                      Keep private mechanical notes and pitch-read observations saved for{' '}
                      {player.name}.
                    </p>
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="rounded-full bg-[#0071e3] text-[#ffffff] px-5 py-2.5 text-[14px] hover:brightness-110 cursor-pointer transition-all"
                    >
                      Log In / Sign Up
                    </button>
                  </div>
                ) : (
                  <>
                    <form onSubmit={handleAddSubmit} noValidate className="mb-6">
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <input
                          type="text"
                          value={newContent}
                          onChange={(e) => {
                            setNewContent(e.target.value);
                            if (formError) setFormError(null);
                          }}
                          placeholder={`Add scouting note for ${player.name}...`}
                          aria-label={`Add scouting note for ${player.name}`}
                          className="flex-1 rounded-[210px] border border-[#86868b]/60 bg-[#000000] px-5 py-2.5 text-[14px] text-[#f5f5f7] placeholder:text-[#86868b] focus:outline-none focus:border-[#0071e3] transition-colors"
                        />
                        <button
                          type="submit"
                          disabled={submitting}
                          className="rounded-full bg-[#0071e3] text-[#ffffff] px-5 py-2.5 text-[14px] hover:brightness-110 cursor-pointer transition-all inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60 active:scale-[0.98]"
                        >
                          <Plus size={14} /> Save Note
                        </button>
                      </div>
                      {formError && (
                        <p role="alert" className="text-[12px] text-[#b64400] mt-2 px-2">
                          {formError}
                        </p>
                      )}
                    </form>

                    {playerNotes.length === 0 ? (
                      <div className="border-t border-[#86868b]/25 pt-5">
                        <p className="text-[15px] text-[#f5f5f7]">No notes yet</p>
                        <p className="text-[14px] text-[#86868b] mt-1">
                          Save your first mechanical or pitch-mix note for {player.name} above.
                        </p>
                      </div>
                    ) : (
                      <ul className="divide-y divide-[#86868b]/25 border-t border-[#86868b]/25">
                        {playerNotes.map((note) => {
                          const isEditing = editingId === note.id;
                          const isConfirming = confirmDeleteId === note.id;

                          return (
                            <li key={note.id} className="py-4">
                              {isEditing ? (
                                <div className="space-y-3">
                                  <input
                                    type="text"
                                    value={editingContent}
                                    onChange={(e) => {
                                      setEditingContent(e.target.value);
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
                                      Save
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
                                <div className="flex items-start justify-between gap-4">
                                  <div>
                                    <p className="text-[15px] text-[#f5f5f7] leading-relaxed">
                                      {note.content}
                                    </p>
                                    <p className="text-[12px] text-[#86868b] mt-1.5 tabular-nums">
                                      Updated {new Date(note.updatedAt).toLocaleDateString()}
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {isConfirming ? (
                                      <>
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            await onDeleteNote(note.id);
                                            setConfirmDeleteId(null);
                                          }}
                                          className="rounded-full bg-[#b64400] text-[#ffffff] px-3.5 py-1 text-[12px] cursor-pointer"
                                        >
                                          Delete
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteId(null)}
                                          className="rounded-full bg-[#333336] px-3.5 py-1 text-[12px] text-[#f5f5f7] cursor-pointer"
                                        >
                                          Cancel
                                        </button>
                                      </>
                                    ) : (
                                      <>
                                        <button
                                          type="button"
                                          aria-label="Edit note"
                                          onClick={() => {
                                            setEditingId(note.id);
                                            setEditingContent(note.content);
                                            setEditError(null);
                                            setConfirmDeleteId(null);
                                          }}
                                          className="w-8 h-8 rounded-full bg-[#333336] flex items-center justify-center text-[#cccccc] hover:text-[#ffffff] hover:bg-[#424245] cursor-pointer transition-colors"
                                        >
                                          <Pencil size={13} />
                                        </button>
                                        <button
                                          type="button"
                                          aria-label="Delete note"
                                          onClick={() => setConfirmDeleteId(note.id)}
                                          className="w-8 h-8 rounded-full bg-[#333336] flex items-center justify-center text-[#cccccc] hover:text-[#b64400] hover:bg-[#424245] cursor-pointer transition-colors"
                                        >
                                          <Trash2 size={13} />
                                        </button>
                                      </>
                                    )}
                                  </div>
                                </div>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </>
                )}
              </div>
            </SpotlightCard>
          </ScrollReveal>
        </div>
      </section>
    </div>
  );
}
