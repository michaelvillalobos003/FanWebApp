import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Pause, Play } from 'lucide-react';
import { Player } from '../types/statcast';
import { TRIVIA_QUESTIONS } from '../data/trivia';
import { getWorkspaceState, saveWorkspaceState } from '../services/dataService';
import type { RosterStatus } from '../App';
import PlayerAvatar from './PlayerAvatar';
import TeamLogo from './TeamLogo';
import ScrollReveal from './ScrollReveal';
import SpotlightCard from './SpotlightCard';

interface ClubhouseViewProps {
  players: Player[];
  rosterStatus: RosterStatus;
  rosterSeason: number;
  onExplorePlayers: () => void;
  onSelectPlayer: (playerId: string) => void;
}

type LeaderboardTab = 'ops' | 'homeRuns' | 'era' | 'strikeouts';

const LEADERBOARD_TABS: { id: LeaderboardTab; label: string }[] = [
  { id: 'ops', label: 'OPS' },
  { id: 'homeRuns', label: 'Home Runs' },
  { id: 'era', label: 'ERA' },
  { id: 'strikeouts', label: 'Strikeouts' },
];

interface HighlightSlide {
  kicker: string;
  headline: string;
  metricValue: string;
  metricLabel: string;
  subMetric: string;
  player: Player;
  barPct: number;
}

export default function ClubhouseView({
  players,
  rosterStatus,
  rosterSeason,
  onExplorePlayers,
  onSelectPlayer,
}: ClubhouseViewProps) {
  const [questionIndex, setQuestionIndex] = useState(() => getWorkspaceState().triviaIndex);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [leaderTab, setLeaderTab] = useState<LeaderboardTab>('ops');
  const [slideIndex, setSlideIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  const ohtani = players.find((p) => p.id === 'shohei-ohtani') ?? players[0];

  const qualifiedHitters = useMemo(() => {
    const q = players.filter((p) => p.role !== 'Pitcher' && (p.atBats ?? 0) >= 200);
    return q.length >= 10
      ? q
      : players.filter((p) => p.role !== 'Pitcher' && p.ops !== undefined);
  }, [players]);

  const qualifiedPitchers = useMemo(() => {
    const q = players.filter((p) => p.role !== 'Hitter' && (p.inningsPitchedNum ?? 0) >= 100);
    return q.length >= 10
      ? q
      : players.filter((p) => p.role !== 'Hitter' && p.era !== undefined);
  }, [players]);

  const highlightSlides: HighlightSlide[] = useMemo(() => {
    const opsLeader =
      [...qualifiedHitters].sort((a, b) => (b.ops ?? 0) - (a.ops ?? 0))[0] ?? ohtani;
    const hrLeader =
      [...qualifiedHitters].sort((a, b) => (b.homeRuns ?? 0) - (a.homeRuns ?? 0))[0] ?? ohtani;
    const eraLeader =
      [...qualifiedPitchers].sort((a, b) => (a.era ?? 99) - (b.era ?? 99))[0] ?? ohtani;
    const kLeader =
      [...qualifiedPitchers].sort(
        (a, b) => (b.strikeouts ?? b.kPer9 ?? 0) - (a.strikeouts ?? a.kPer9 ?? 0)
      )[0] ?? ohtani;

    return [
      {
        kicker: 'OPS Leader',
        headline: opsLeader.name,
        metricValue: opsLeader.ops !== undefined ? opsLeader.ops.toFixed(3) : '—',
        metricLabel: `${rosterSeason} On-Base Plus Slugging`,
        subMetric: `${opsLeader.team} · ${opsLeader.position} · ${
          opsLeader.avg ? `${opsLeader.avg.toFixed(3).replace(/^0/, '')} AVG` : 'Active'
        }`,
        player: opsLeader,
        barPct: Math.min(100, Math.round(((opsLeader.ops ?? 0.9) / 1.15) * 100)),
      },
      {
        kicker: 'Power Pace',
        headline: hrLeader.name,
        metricValue: `${hrLeader.homeRuns ?? 0} HR`,
        metricLabel: `${rosterSeason} Home Run Leader`,
        subMetric: `${hrLeader.team} · ${hrLeader.position} · ${hrLeader.rbi ?? 0} RBI`,
        player: hrLeader,
        barPct: Math.min(100, Math.round(((hrLeader.homeRuns ?? 30) / 60) * 100)),
      },
      {
        kicker: 'Run Prevention',
        headline: eraLeader.name,
        metricValue: eraLeader.era !== undefined ? eraLeader.era.toFixed(2) : '—',
        metricLabel: `${rosterSeason} Earned Run Average`,
        subMetric: `${eraLeader.team} · ${eraLeader.position} · ${
          eraLeader.whip !== undefined ? `${eraLeader.whip.toFixed(2)} WHIP` : 'Pitching'
        }`,
        player: eraLeader,
        barPct: Math.max(
          24,
          Math.min(100, Math.round(((4.8 - (eraLeader.era ?? 2.8)) / 3.4) * 100))
        ),
      },
      {
        kicker: 'Strikeout Command',
        headline: kLeader.name,
        metricValue: `${kLeader.strikeouts ?? 0} SO`,
        metricLabel: `${rosterSeason} Strikeout Leader`,
        subMetric: `${kLeader.team} · ${kLeader.position} · ${
          kLeader.kPer9 !== undefined ? `${kLeader.kPer9.toFixed(1)} K/9` : 'Pitching'
        }`,
        player: kLeader,
        barPct: Math.min(100, Math.round(((kLeader.strikeouts ?? 180) / 260) * 100)),
      },
    ];
  }, [qualifiedHitters, qualifiedPitchers, ohtani, rosterSeason]);

  useEffect(() => {
    if (!isPlaying || highlightSlides.length <= 1) return;
    const id = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % highlightSlides.length);
    }, 5200);
    return () => window.clearInterval(id);
  }, [isPlaying, highlightSlides.length]);

  const activeSlide = highlightSlides[slideIndex % highlightSlides.length];

  const leaderboard = useMemo(() => {
    if (leaderTab === 'ops') {
      return [...qualifiedHitters].sort((a, b) => (b.ops ?? 0) - (a.ops ?? 0)).slice(0, 10);
    }
    if (leaderTab === 'homeRuns') {
      return [...qualifiedHitters]
        .sort((a, b) => (b.homeRuns ?? 0) - (a.homeRuns ?? 0))
        .slice(0, 10);
    }
    if (leaderTab === 'era') {
      return [...qualifiedPitchers]
        .sort((a, b) => (a.era ?? 99) - (b.era ?? 99))
        .slice(0, 10);
    }
    return [...qualifiedPitchers]
      .sort((a, b) => (b.strikeouts ?? b.kPer9 ?? 0) - (a.strikeouts ?? a.kPer9 ?? 0))
      .slice(0, 10);
  }, [qualifiedHitters, qualifiedPitchers, leaderTab]);

  const maxLeaderVal = useMemo(() => {
    if (leaderTab === 'ops') {
      return Math.max(...leaderboard.map((p) => p.ops ?? 0), 1.1);
    }
    if (leaderTab === 'homeRuns') {
      return Math.max(...leaderboard.map((p) => p.homeRuns ?? 0), 50);
    }
    if (leaderTab === 'strikeouts') {
      return Math.max(...leaderboard.map((p) => p.strikeouts ?? p.kPer9 ?? 0), 220);
    }
    return 4.5;
  }, [leaderboard, leaderTab]);

  const currentQuestion = TRIVIA_QUESTIONS[questionIndex % TRIVIA_QUESTIONS.length];
  const isAnswered = selectedChoice !== null;
  const isCorrect = selectedChoice === currentQuestion.correctIndex;

  const handleNextQuestion = () => {
    setSelectedChoice(null);
    setQuestionIndex((prev) => {
      const next = (prev + 1) % TRIVIA_QUESTIONS.length;
      saveWorkspaceState({ triviaIndex: next });
      return next;
    });
  };

  return (
    <div className="animate-theater-view">
      {/* Band 1: True Black Theater Hero */}
      <section className="bg-[#000000] pt-16 pb-20 sm:pt-24 sm:pb-28 px-5 sm:px-10">
        <div className="max-w-[1280px] mx-auto">
          <div className="max-w-[820px]">
            <div className="overflow-hidden">
              <p className="text-[17px] text-[#f5f5f7] tracking-[-0.374px] mb-3 animate-theater-text">
                {rosterStatus === 'loading'
                  ? `Syncing MLB ${rosterSeason} Roster`
                  : `MLB ${rosterSeason} · ${players.length.toLocaleString()} Active Players`}
              </p>
            </div>

            <div className="overflow-hidden">
              <h1
                className="apple-display text-[48px] sm:text-[64px] lg:text-[80px] leading-[1.05] tracking-[-0.015em] text-[#f5f5f7] animate-theater-text"
                style={{ animationDelay: '70ms' }}
              >
                Baseball, measured.
              </h1>
            </div>

            <div className="overflow-hidden">
              <p
                className="text-[19px] sm:text-[21px] font-semibold leading-[1.19] tracking-[0.231px] text-[#86868b] mt-4 max-w-[620px] animate-theater-text"
                style={{ animationDelay: '150ms' }}
              >
                Live MLB telemetry, player faces, career splits, and head-to-head scouting all in
                one dark theater.
              </p>
            </div>
          </div>

          {/* Centerpiece Player Showcase + Floating Glassmorphic Bar */}
          <div className="mt-14 sm:mt-16 animate-theater-profile" style={{ animationDelay: '220ms' }}>
            <SpotlightCard
              interactive
              surface="charcoal"
              onClick={() => onSelectPlayer(ohtani.id)}
              className="p-7 sm:p-12"
            >
              <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr_auto] items-center gap-8 sm:gap-10 pb-10 border-b border-[#86868b]/25">
                <div className="animate-theater-portrait justify-self-center lg:justify-self-start">
                  <PlayerAvatar
                    mlbId={ohtani.mlbId}
                    name={ohtani.name}
                    headshotUrl={ohtani.headshotUrl}
                    team={ohtani.team}
                    teamId={ohtani.teamId}
                    size="portrait"
                  />
                </div>

                <div className="text-center lg:text-left">
                  <div className="inline-flex items-center gap-2.5 mb-2.5 flex-wrap justify-center lg:justify-start">
                    <span className="m5-spectrum-bg rounded-[20%] px-2.5 py-0.5 text-[11px] font-semibold text-[#ffffff]">
                      {rosterSeason}
                    </span>
                    <TeamLogo
                      team={ohtani.team}
                      teamId={ohtani.teamId}
                      size="sm"
                      surface="dark"
                    />
                    <span className="text-[14px] text-[#86868b]">
                      {ohtani.teamName ?? ohtani.team} · {ohtani.position} · #{ohtani.jersey}
                    </span>
                  </div>
                  <h2 className="apple-display text-[34px] sm:text-[48px] leading-[1.08] tracking-[-0.01em] text-[#f5f5f7]">
                    {ohtani.name}
                  </h2>
                  <p className="text-[17px] text-[#86868b] mt-2">
                    Click to open complete career splits, year-by-year progression, and scouting
                    notes.
                  </p>
                </div>

                {/* Apple Glassmorphic Floating Action Bar */}
                <div
                  className="apple-glass inline-flex flex-wrap items-center justify-center gap-3 rounded-[36px] px-4 py-2.5 self-center"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={onExplorePlayers}
                    className="rounded-full bg-[#0071e3] text-[#ffffff] px-5 py-2.5 text-[15px] tracking-[-0.374px] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap active:scale-[0.98]"
                  >
                    Explore Players
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectPlayer(ohtani.id)}
                    className="inline-flex items-center gap-1 px-3 py-2 text-[15px] text-[#2997ff] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    View Profile <ArrowRight size={15} />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 pt-8 gap-6 sm:gap-0 sm:divide-x sm:divide-[#86868b]/25">
                <div className="sm:pr-8">
                  <p className="apple-display text-[40px] sm:text-[56px] leading-[1.07] tracking-[-0.28px] text-[#f5f5f7] tabular-nums">
                    {ohtani.homeRuns ?? '—'}
                  </p>
                  <p className="text-[14px] text-[#86868b] mt-2">{rosterSeason} Home Runs</p>
                </div>
                <div className="sm:px-8">
                  <p className="apple-display text-[40px] sm:text-[56px] leading-[1.07] tracking-[-0.28px] text-[#2997ff] tabular-nums">
                    {ohtani.exitVelo ? (
                      <>
                        {ohtani.exitVelo.toFixed(1)}{' '}
                        <span className="text-[20px] font-normal text-[#86868b]">MPH</span>
                      </>
                    ) : (
                      ohtani.avg?.toFixed(3).replace(/^0/, '') ?? '—'
                    )}
                  </p>
                  <p className="text-[14px] text-[#86868b] mt-2">
                    {ohtani.exitVelo ? 'Peak Exit Velocity' : 'Batting Average'}
                  </p>
                </div>
                <div className="sm:pl-8">
                  <p className="apple-display text-[40px] sm:text-[56px] leading-[1.07] tracking-[-0.28px] text-[#f5f5f7] tabular-nums">
                    {ohtani.ops?.toFixed(3) ?? '—'}
                  </p>
                  <p className="text-[14px] text-[#86868b] mt-2">{rosterSeason} OPS</p>
                </div>
              </div>
            </SpotlightCard>
          </div>
        </div>
      </section>

      {/* Band 2: Dark Theater Scroll-Revealed Highlights Stage */}
      <section className="bg-[#000000] py-20 sm:py-24 px-5 sm:px-10 border-t border-[#86868b]/20">
        <div className="max-w-[1280px] mx-auto">
          <ScrollReveal>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
              <div>
                <p className="text-[12px] font-semibold text-[#b64400] mb-1.5">Season Standouts</p>
                <h2 className="apple-display text-[36px] sm:text-[40px] leading-[1.1] text-[#f5f5f7]">
                  The essentials.
                </h2>
              </div>

              <button
                type="button"
                onClick={onExplorePlayers}
                className="inline-flex items-center gap-1.5 text-[17px] text-[#2997ff] hover:underline cursor-pointer self-start sm:self-auto whitespace-nowrap"
              >
                Explore all {players.length.toLocaleString()} players <ArrowRight size={16} />
              </button>
            </div>
          </ScrollReveal>

          <ScrollReveal delayMs={80}>
            <SpotlightCard
              key={activeSlide.kicker + activeSlide.player.id}
              interactive
              surface="charcoal"
              onClick={() => onSelectPlayer(activeSlide.player.id)}
              className="p-7 sm:p-12 animate-theater-slide"
            >
              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] items-center gap-8">
                <div>
                  <p className="text-[12px] font-semibold text-[#b64400] mb-2">
                    {activeSlide.kicker}
                  </p>
                  <h3 className="apple-display text-[32px] sm:text-[48px] leading-[1.08] tracking-[-0.008em] text-[#f5f5f7]">
                    {activeSlide.headline}
                  </h3>
                  <div className="inline-flex items-center gap-2 mt-2">
                    <TeamLogo
                      team={activeSlide.player.team}
                      teamId={activeSlide.player.teamId}
                      size="sm"
                      surface="dark"
                    />
                    <p className="text-[17px] text-[#86868b]">{activeSlide.subMetric}</p>
                  </div>

                  <div className="mt-8">
                    <div className="flex items-baseline gap-3">
                      <span className="apple-display text-[44px] sm:text-[56px] leading-[1.07] tracking-[-0.28px] text-[#ffffff] tabular-nums">
                        {activeSlide.metricValue}
                      </span>
                      <span className="text-[14px] text-[#86868b]">{activeSlide.metricLabel}</span>
                    </div>

                    <div className="mt-4 h-2 max-w-[440px] rounded-full bg-[#333336] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0071e3] animate-theater-bar"
                        style={{ width: `${Math.max(16, activeSlide.barPct)}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-center gap-4">
                  <PlayerAvatar
                    mlbId={activeSlide.player.mlbId}
                    name={activeSlide.player.name}
                    headshotUrl={activeSlide.player.headshotUrl}
                    team={activeSlide.player.team}
                    teamId={activeSlide.player.teamId}
                    size="portrait"
                  />
                  <span className="inline-flex items-center gap-1 text-[15px] text-[#2997ff] group-hover:underline">
                    Open Player Profile <ArrowRight size={14} />
                  </span>
                </div>
              </div>
            </SpotlightCard>

            {/* Apple Frosted Glass Playback Control Pill */}
            <div className="mt-6 flex items-center justify-center">
              <div className="apple-glass inline-flex items-center gap-3 rounded-[36px] px-4 py-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying((prev) => !prev)}
                  aria-label={isPlaying ? 'Pause highlights' : 'Play highlights'}
                  className="w-7 h-7 rounded-full bg-[#ffffff] text-[#1d1d1f] flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
                >
                  {isPlaying ? <Pause size={12} /> : <Play size={12} className="ml-0.5" />}
                </button>

                <div className="flex items-center gap-2">
                  {highlightSlides.map((slide, idx) => {
                    const active = idx === slideIndex;
                    return (
                      <button
                        key={slide.kicker}
                        type="button"
                        aria-label={`Show ${slide.kicker}`}
                        onClick={() => setSlideIndex(idx)}
                        className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                          active
                            ? 'w-7 bg-[#ffffff]'
                            : 'w-2 bg-[#cccccc]/45 hover:bg-[#ffffff]/80'
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* Band 3: True Black Theater — Top 10 MLB Leaders */}
      <section className="bg-[#000000] text-[#f5f5f7] py-20 sm:py-24 px-5 sm:px-10 border-t border-[#86868b]/20">
        <div className="max-w-[1280px] mx-auto">
          <ScrollReveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-12">
              <div>
                <p className="text-[12px] font-semibold text-[#b64400] mb-1.5">
                  {rosterSeason} Leaders
                </p>
                <h2 className="apple-display text-[36px] sm:text-[40px] leading-[1.1] text-[#f5f5f7]">
                  Closer look at the league.
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex flex-wrap items-center gap-1 rounded-full bg-[#1d1d1f] border border-[#86868b]/25 p-1">
                  {LEADERBOARD_TABS.map((tab) => {
                    const active = leaderTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setLeaderTab(tab.id)}
                        className={`rounded-full px-4 py-1.5 text-[12px] cursor-pointer transition-all duration-200 whitespace-nowrap ${
                          active
                            ? 'bg-[#0071e3] text-[#ffffff]'
                            : 'text-[#86868b] hover:text-[#f5f5f7]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={onExplorePlayers}
                  className="inline-flex items-center gap-1 text-[15px] text-[#2997ff] hover:underline transition-colors cursor-pointer whitespace-nowrap"
                >
                  All {players.length.toLocaleString()} <ArrowRight size={14} />
                </button>
              </div>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {leaderboard.map((player, index) => {
              let displayVal = '—';
              let subLabel = 'OPS';
              let barPct = 50;

              if (leaderTab === 'ops') {
                const v = player.ops ?? 0;
                displayVal = v.toFixed(3);
                subLabel = player.avg ? `${player.avg.toFixed(3).replace(/^0/, '')} AVG` : 'OPS';
                barPct = Math.round((v / maxLeaderVal) * 100);
              } else if (leaderTab === 'homeRuns') {
                const v = player.homeRuns ?? 0;
                displayVal = `${v}`;
                subLabel = `${player.rbi ?? 0} RBI`;
                barPct = Math.round((v / maxLeaderVal) * 100);
              } else if (leaderTab === 'era') {
                const v = player.era ?? 4.5;
                displayVal = v.toFixed(2);
                subLabel = player.whip !== undefined ? `${player.whip.toFixed(2)} WHIP` : 'ERA';
                barPct = Math.max(18, Math.min(100, Math.round(((4.8 - v) / 3.4) * 100)));
              } else {
                const v = player.strikeouts ?? player.kPer9 ?? 0;
                displayVal = `${v}`;
                subLabel = player.kPer9 !== undefined ? `${player.kPer9.toFixed(1)} K/9` : 'SO';
                barPct = Math.round((v / maxLeaderVal) * 100);
              }

              const isTopLeader = index === 0;
              const isTopThree = index < 3;

              return (
                <ScrollReveal key={`${leaderTab}-${player.id}`} delayMs={index * 45}>
                  <SpotlightCard
                    interactive
                    surface="charcoal"
                    onClick={() => onSelectPlayer(player.id)}
                    className="p-7 flex flex-col justify-between min-h-[216px]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3 text-[12px] text-[#86868b] tabular-nums">
                        <span
                          className={
                            isTopLeader
                              ? 'font-semibold text-[#2997ff]'
                              : isTopThree
                              ? 'font-semibold text-[#f5f5f7]'
                              : 'text-[#86868b]'
                          }
                        >
                          #{index + 1}
                        </span>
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
                      </div>
                      <div className="flex items-center gap-3">
                        <PlayerAvatar
                          mlbId={player.mlbId}
                          name={player.name}
                          headshotUrl={player.headshotUrl}
                          team={player.team}
                          teamId={player.teamId}
                          size="md"
                          surface="dark"
                        />
                        <h3 className="apple-display text-[17px] tracking-[0.008em] text-[#f5f5f7] leading-snug">
                          {player.name}
                        </h3>
                      </div>
                    </div>

                    <div className="pt-5">
                      <p
                        className={`apple-display text-[28px] leading-[1.14] tracking-[0.196px] tabular-nums ${
                          isTopLeader ? 'text-[#2997ff]' : 'text-[#f5f5f7]'
                        }`}
                      >
                        {displayVal}
                      </p>
                      <p className="text-[12px] text-[#86868b] mt-1 mb-3 tabular-nums">{subLabel}</p>
                      <div className="h-1.5 w-full rounded-full bg-[#333336] overflow-hidden">
                        <div
                          className={`h-full rounded-full animate-theater-bar ${
                            isTopLeader
                              ? 'bg-[#2997ff]'
                              : isTopThree
                              ? 'bg-[#0071e3]'
                              : 'bg-[#86868b]/75'
                          }`}
                          style={{ width: `${Math.max(12, Math.min(100, barPct))}%` }}
                        />
                      </div>
                    </div>
                  </SpotlightCard>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Band 4: True Black Theater Daily Trivia */}
      <section className="bg-[#000000] py-20 sm:py-24 px-5 sm:px-10 border-t border-[#86868b]/20">
        <div className="max-w-[780px] mx-auto">
          <ScrollReveal>
            <SpotlightCard surface="charcoal" className="p-7 sm:p-10">
              <div className="flex items-center justify-between gap-4 mb-4">
                <p className="text-[12px] font-semibold text-[#b64400]">Daily Trivia</p>
                <span className="text-[12px] text-[#86868b] tabular-nums">
                  {questionIndex + 1} of {TRIVIA_QUESTIONS.length}
                </span>
              </div>

              <h2 className="apple-display text-[28px] leading-[1.14] tracking-[0.196px] text-[#f5f5f7] mb-7">
                {currentQuestion.question}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {currentQuestion.choices.map((choice, idx) => {
                  const isSelected = selectedChoice === idx;
                  const isRightChoice = idx === currentQuestion.correctIndex;

                  let btnClasses =
                    'bg-[#000000] border-[#86868b]/30 text-[#f5f5f7] hover:border-[#86868b] hover:bg-[#333336]/50';

                  if (isAnswered) {
                    if (isRightChoice) {
                      btnClasses = 'bg-[#0071e3] border-[#0071e3] text-[#ffffff]';
                    } else if (isSelected) {
                      btnClasses = 'bg-[#000000] border-[#b64400] text-[#b64400]';
                    } else {
                      btnClasses = 'bg-[#000000] border-[#86868b]/15 text-[#86868b]';
                    }
                  }

                  return (
                    <button
                      key={choice}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => setSelectedChoice(idx)}
                      className={`rounded-[18px] border px-4 py-3.5 text-[15px] text-left transition-all duration-200 cursor-pointer disabled:cursor-default active:scale-[0.99] ${btnClasses}`}
                    >
                      {choice}
                    </button>
                  );
                })}
              </div>

              {isAnswered && (
                <div className="mt-7 pt-6 border-t border-[#86868b]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-theater-view">
                  <div>
                    <p
                      className={`text-[14px] font-semibold ${
                        isCorrect ? 'text-[#2997ff]' : 'text-[#b64400]'
                      }`}
                    >
                      {isCorrect ? 'Correct.' : 'Not quite.'}
                    </p>
                    <p className="text-[15px] text-[#86868b] mt-1">{currentQuestion.fact}</p>
                  </div>

                  <button
                    type="button"
                    onClick={handleNextQuestion}
                    className="rounded-full bg-[#0071e3] text-[#ffffff] px-5 py-2.5 text-[14px] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center active:scale-[0.98]"
                  >
                    Next Question
                  </button>
                </div>
              )}
            </SpotlightCard>
          </ScrollReveal>
        </div>
      </section>
    </div>
  );
}
