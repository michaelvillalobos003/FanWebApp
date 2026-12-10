import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, Trophy } from 'lucide-react';
import { DivisionStandings, MlbGameSummary, Player } from '../types/statcast';
import { TRIVIA_QUESTIONS } from '../data/trivia';
import { getWorkspaceState, saveWorkspaceState } from '../services/dataService';
import { fetchMlbClubhouseFeed } from '../services/mlbApi';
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
  onExploreTeam: (teamAbbr: string) => void;
  onOpenMatchup: () => void;
  onSelectPlayer: (playerId: string) => void;
}

type LeaderboardTab = 'ops' | 'homeRuns' | 'era' | 'strikeouts';
type StandingsFilter = 'AL' | 'NL' | 'ALL';

const LEADERBOARD_TABS: { id: LeaderboardTab; label: string }[] = [
  { id: 'ops', label: 'OPS' },
  { id: 'homeRuns', label: 'Home Runs' },
  { id: 'era', label: 'ERA' },
  { id: 'strikeouts', label: 'Strikeouts' },
];

const TOP_10_ORDER = [
  'shohei-ohtani',
  'aaron-judge',
  'bobby-witt-jr',
  'juan-soto',
  'tarik-skubal',
  'paul-skenes',
  'gunnar-henderson',
  'mookie-betts',
  'elly-de-la-cruz',
  'zack-wheeler',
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
  onExploreTeam,
  onOpenMatchup,
  onSelectPlayer,
}: ClubhouseViewProps) {
  const [questionIndex, setQuestionIndex] = useState(() => getWorkspaceState().triviaIndex);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [leaderTab, setLeaderTab] = useState<LeaderboardTab>('ops');
  const [standingsLeague, setStandingsLeague] = useState<StandingsFilter>('AL');
  const [standings, setStandings] = useState<DivisionStandings[]>([]);
  const [games, setGames] = useState<MlbGameSummary[]>([]);
  const [gamesDateLabel, setGamesDateLabel] = useState(`${rosterSeason} MLB Scoreboard`);
  const [feedLoading, setFeedLoading] = useState(true);

  const [heroIndex, setHeroIndex] = useState(0);
  const [heroPlaying, setHeroPlaying] = useState(true);
  const [heroHovered, setHeroHovered] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    let active = true;
    fetchMlbClubhouseFeed()
      .then((feed) => {
        if (!active) return;
        setStandings(feed.standings);
        setGames(feed.games);
        setGamesDateLabel(feed.gamesDateLabel);
      })
      .finally(() => {
        if (active) setFeedLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const topTenPlayers = useMemo(() => {
    const picked: Player[] = [];
    const seen = new Set<string>();

    for (const id of TOP_10_ORDER) {
      const match = players.find((p) => p.id === id);
      if (match && !seen.has(match.id)) {
        picked.push(match);
        seen.add(match.id);
      }
    }

    if (picked.length < 10) {
      for (const p of players) {
        if (picked.length >= 10) break;
        if (!seen.has(p.id)) {
          picked.push(p);
          seen.add(p.id);
        }
      }
    }

    return picked;
  }, [players]);

  useEffect(() => {
    if (!heroPlaying || heroHovered || topTenPlayers.length <= 1) return;
    const id = window.setInterval(() => {
      setHeroIndex((prev) => (prev + 1) % topTenPlayers.length);
    }, 4800);
    return () => window.clearInterval(id);
  }, [heroPlaying, heroHovered, topTenPlayers.length]);

  const activeHero = topTenPlayers[heroIndex % topTenPlayers.length] ?? players[0];
  const heroRank = (heroIndex % topTenPlayers.length) + 1;
  const heroIsPitcher = activeHero.role === 'Pitcher';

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
    const usedIds = new Set<string>();
    const pickDistinct = (sorted: Player[]): Player => {
      const unique = sorted.find((p) => !usedIds.has(p.id)) ?? sorted[0] ?? activeHero;
      usedIds.add(unique.id);
      return unique;
    };

    const sortedByOps = [...qualifiedHitters].sort((a, b) => (b.ops ?? 0) - (a.ops ?? 0));
    const opsLeader = pickDistinct(sortedByOps);

    const sortedByHr = [...qualifiedHitters].sort(
      (a, b) => (b.homeRuns ?? 0) - (a.homeRuns ?? 0)
    );
    const topHrPlayer = sortedByHr[0];
    const hrStandout = pickDistinct(sortedByHr);
    const isTopHr = topHrPlayer?.id === hrStandout.id;

    const sortedByEra = [...qualifiedPitchers].sort((a, b) => (a.era ?? 99) - (b.era ?? 99));
    const eraLeader = pickDistinct(sortedByEra);

    const sortedByK = [...qualifiedPitchers].sort(
      (a, b) => (b.strikeouts ?? b.kPer9 ?? 0) - (a.strikeouts ?? a.kPer9 ?? 0)
    );
    const topKPlayer = sortedByK[0];
    const kStandout = pickDistinct(sortedByK);
    const isTopK = topKPlayer?.id === kStandout.id;

    return [
      {
        kicker: 'OPS Leader',
        headline: opsLeader.name,
        metricValue: opsLeader.ops !== undefined ? opsLeader.ops.toFixed(3) : '—',
        metricLabel: `${rosterSeason} On-Base Plus Slugging`,
        subMetric: `${opsLeader.team} · ${opsLeader.position} · ${
          opsLeader.avg
            ? `${opsLeader.avg.toFixed(3).replace(/^0/, '')} AVG`
            : opsLeader.homeRuns
            ? `${opsLeader.homeRuns} HR`
            : 'Active'
        }`,
        player: opsLeader,
        barPct: Math.min(100, Math.round(((opsLeader.ops ?? 0.9) / 1.15) * 100)),
      },
      {
        kicker: isTopHr ? 'Home Run Leader' : 'Power Pace',
        headline: hrStandout.name,
        metricValue: `${hrStandout.homeRuns ?? 0} HR`,
        metricLabel: isTopHr
          ? `${rosterSeason} Home Run Leader`
          : `${rosterSeason} Elite Power Pace`,
        subMetric: `${hrStandout.team} · ${hrStandout.position} · ${
          hrStandout.rbi !== undefined
            ? `${hrStandout.rbi} RBI`
            : hrStandout.exitVelo
            ? `${hrStandout.exitVelo.toFixed(1)} MPH Exit Velo`
            : `${hrStandout.ops?.toFixed(3) ?? '—'} OPS`
        }`,
        player: hrStandout,
        barPct: Math.min(100, Math.round(((hrStandout.homeRuns ?? 30) / 60) * 100)),
      },
      {
        kicker: 'Run Prevention',
        headline: eraLeader.name,
        metricValue: eraLeader.era !== undefined ? eraLeader.era.toFixed(2) : '—',
        metricLabel: `${rosterSeason} Earned Run Average`,
        subMetric: `${eraLeader.team} · ${eraLeader.position} · ${
          eraLeader.whip !== undefined
            ? `${eraLeader.whip.toFixed(2)} WHIP`
            : eraLeader.kPer9 !== undefined
            ? `${eraLeader.kPer9.toFixed(1)} K/9`
            : 'Pitching'
        }`,
        player: eraLeader,
        barPct: Math.max(
          24,
          Math.min(100, Math.round(((4.8 - (eraLeader.era ?? 2.8)) / 3.4) * 100))
        ),
      },
      {
        kicker: isTopK ? 'Strikeout Leader' : 'Strikeout Command',
        headline: kStandout.name,
        metricValue:
          kStandout.strikeouts !== undefined
            ? `${kStandout.strikeouts} SO`
            : kStandout.kPer9 !== undefined
            ? `${kStandout.kPer9.toFixed(1)} K/9`
            : '—',
        metricLabel:
          kStandout.strikeouts !== undefined
            ? `${rosterSeason} Strikeout Total`
            : `${rosterSeason} Strikeouts per 9 IP`,
        subMetric: `${kStandout.team} · ${kStandout.position} · ${
          kStandout.fastballMph !== undefined
            ? `${kStandout.fastballMph.toFixed(1)} MPH Fastball`
            : kStandout.era !== undefined
            ? `${kStandout.era.toFixed(2)} ERA`
            : 'Pitching'
        }`,
        player: kStandout,
        barPct:
          kStandout.strikeouts !== undefined
            ? Math.min(100, Math.round((kStandout.strikeouts / 260) * 100))
            : Math.min(100, Math.round(((kStandout.kPer9 ?? 10) / 13) * 100)),
      },
    ];
  }, [qualifiedHitters, qualifiedPitchers, activeHero, rosterSeason]);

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

  const visibleDivisions = useMemo(() => {
    if (standingsLeague === 'ALL') return standings;
    return standings.filter((div) => div.league === standingsLeague);
  }, [standings, standingsLeague]);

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
      {/* Band 1: Animated Top 10 MLB Showcase Hero */}
      <section className="bg-[#000000] pt-16 pb-20 sm:pt-24 sm:pb-24 px-5 sm:px-10">
        <div className="max-w-[1280px] mx-auto">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-[780px]">
              <div className="overflow-hidden">
                <p className="text-[17px] text-[#f5f5f7] tracking-[-0.374px] mb-3 animate-theater-text">
                  {rosterStatus === 'loading'
                    ? `Syncing MLB ${rosterSeason} League Data`
                    : `MLB ${rosterSeason} Clubhouse · ${players.length.toLocaleString()} Active Players`}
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
                  Top 10 league stars, live MLB division standings, recent scoreboard finals, and
                  league stat races.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onExplorePlayers}
                className="rounded-full bg-[#0071e3] text-[#ffffff] px-5 py-2.5 text-[14px] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap active:scale-[0.98]"
              >
                Browse All Players
              </button>
              <button
                type="button"
                onClick={onOpenMatchup}
                className="rounded-full bg-[#1d1d1f] border border-[#86868b]/30 text-[#f5f5f7] px-5 py-2.5 text-[14px] hover:bg-[#333336] transition-colors cursor-pointer whitespace-nowrap active:scale-[0.98]"
              >
                Compare Matchup
              </button>
            </div>
          </div>

          {/* Centerpiece Animated Top 10 Player Showcase */}
          <div
            className="mt-12 sm:mt-14 animate-theater-profile"
            style={{ animationDelay: '220ms' }}
            onMouseEnter={() => setHeroHovered(true)}
            onMouseLeave={() => setHeroHovered(false)}
          >
            <SpotlightCard
              interactive
              surface="charcoal"
              onClick={() => onSelectPlayer(activeHero.id)}
              className="p-7 sm:p-12 relative"
            >
              {heroPlaying && !heroHovered && (
                <div
                  key={`progress-${activeHero.id}-${heroIndex}`}
                  aria-hidden="true"
                  className="absolute top-0 left-0 right-0 h-[2px] bg-[#0071e3] animate-hero-progress"
                />
              )}

              <div key={`hero-player-${activeHero.id}`} className="animate-theater-hero-swap">
                <div className="grid grid-cols-1 lg:grid-cols-[auto_1fr_auto] items-center gap-8 sm:gap-10 pb-10 border-b border-[#86868b]/25">
                  <div className="animate-theater-portrait justify-self-center lg:justify-self-start">
                    <PlayerAvatar
                      mlbId={activeHero.mlbId}
                      name={activeHero.name}
                      headshotUrl={activeHero.headshotUrl}
                      team={activeHero.team}
                      teamId={activeHero.teamId}
                      size="portrait"
                    />
                  </div>

                  <div className="text-center lg:text-left">
                    <div className="inline-flex items-center gap-2.5 mb-2.5 flex-wrap justify-center lg:justify-start">
                      <span className="m5-spectrum-bg rounded-[20%] px-2.5 py-0.5 text-[11px] font-semibold text-[#ffffff] tabular-nums">
                        Top 10 · #{heroRank}
                      </span>
                      <TeamLogo
                        team={activeHero.team}
                        teamId={activeHero.teamId}
                        size="sm"
                        surface="dark"
                      />
                      <span className="text-[14px] text-[#86868b]">
                        {activeHero.teamName ?? activeHero.team} · {activeHero.position}
                        {activeHero.jersey > 0 ? ` · #${activeHero.jersey}` : ''}
                      </span>
                    </div>
                    <div className="overflow-hidden">
                      <h2 className="apple-display text-[34px] sm:text-[48px] leading-[1.08] tracking-[-0.01em] text-[#f5f5f7] animate-theater-text">
                        {activeHero.name}
                      </h2>
                    </div>
                    <p className="text-[17px] text-[#86868b] mt-2">
                      Open complete career splits, year-by-year stats, and scouting notes.
                    </p>
                  </div>

                  <div
                    className="apple-glass inline-flex flex-wrap items-center justify-center gap-3 rounded-[36px] px-4 py-2.5 self-center"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectPlayer(activeHero.id)}
                      className="rounded-full bg-[#0071e3] text-[#ffffff] px-5 py-2.5 text-[15px] tracking-[-0.374px] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 active:scale-[0.98]"
                    >
                      View Profile <ArrowRight size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onExploreTeam(activeHero.team)}
                      className="inline-flex items-center gap-1 px-3 py-2 text-[15px] text-[#2997ff] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {activeHero.team} Roster
                    </button>
                  </div>
                </div>

                {heroIsPitcher ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 pt-8 gap-6 sm:gap-0 sm:divide-x sm:divide-[#86868b]/25">
                    <div className="sm:pr-8">
                      <p className="apple-display text-[40px] sm:text-[56px] leading-[1.07] tracking-[-0.28px] text-[#f5f5f7] tabular-nums">
                        {activeHero.era !== undefined ? activeHero.era.toFixed(2) : '—'}
                      </p>
                      <p className="text-[14px] text-[#86868b] mt-2">{rosterSeason} ERA</p>
                    </div>
                    <div className="sm:px-8">
                      <p className="apple-display text-[40px] sm:text-[56px] leading-[1.07] tracking-[-0.28px] text-[#2997ff] tabular-nums">
                        {activeHero.fastballMph ? (
                          <>
                            {activeHero.fastballMph.toFixed(1)}{' '}
                            <span className="text-[20px] font-normal text-[#86868b]">MPH</span>
                          </>
                        ) : activeHero.whip !== undefined ? (
                          activeHero.whip.toFixed(2)
                        ) : (
                          '—'
                        )}
                      </p>
                      <p className="text-[14px] text-[#86868b] mt-2">
                        {activeHero.fastballMph ? 'Peak Fastball' : `${rosterSeason} WHIP`}
                      </p>
                    </div>
                    <div className="sm:pl-8">
                      <p className="apple-display text-[40px] sm:text-[56px] leading-[1.07] tracking-[-0.28px] text-[#f5f5f7] tabular-nums">
                        {activeHero.kPer9 !== undefined
                          ? activeHero.kPer9.toFixed(1)
                          : activeHero.strikeouts ?? '—'}
                      </p>
                      <p className="text-[14px] text-[#86868b] mt-2">
                        {activeHero.kPer9 !== undefined ? 'Strikeouts / 9 IP' : 'Strikeouts'}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 pt-8 gap-6 sm:gap-0 sm:divide-x sm:divide-[#86868b]/25">
                    <div className="sm:pr-8">
                      <p className="apple-display text-[40px] sm:text-[56px] leading-[1.07] tracking-[-0.28px] text-[#f5f5f7] tabular-nums">
                        {activeHero.homeRuns ?? '—'}
                      </p>
                      <p className="text-[14px] text-[#86868b] mt-2">{rosterSeason} Home Runs</p>
                    </div>
                    <div className="sm:px-8">
                      <p className="apple-display text-[40px] sm:text-[56px] leading-[1.07] tracking-[-0.28px] text-[#2997ff] tabular-nums">
                        {activeHero.exitVelo ? (
                          <>
                            {activeHero.exitVelo.toFixed(1)}{' '}
                            <span className="text-[20px] font-normal text-[#86868b]">MPH</span>
                          </>
                        ) : (
                          activeHero.avg?.toFixed(3).replace(/^0/, '') ?? '—'
                        )}
                      </p>
                      <p className="text-[14px] text-[#86868b] mt-2">
                        {activeHero.exitVelo ? 'Peak Exit Velocity' : 'Batting Average'}
                      </p>
                    </div>
                    <div className="sm:pl-8">
                      <p className="apple-display text-[40px] sm:text-[56px] leading-[1.07] tracking-[-0.28px] text-[#f5f5f7] tabular-nums">
                        {activeHero.ops?.toFixed(3) ?? '—'}
                      </p>
                      <p className="text-[14px] text-[#86868b] mt-2">{rosterSeason} OPS</p>
                    </div>
                  </div>
                )}
              </div>
            </SpotlightCard>

            {/* Top 10 Showcase Controls */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 px-1">
              <div className="apple-glass inline-flex items-center gap-2 rounded-[36px] px-3.5 py-2">
                <button
                  type="button"
                  onClick={() => setHeroPlaying((prev) => !prev)}
                  aria-label={heroPlaying ? 'Pause Top 10 showcase' : 'Play Top 10 showcase'}
                  className="w-7 h-7 rounded-full bg-[#ffffff] text-[#1d1d1f] flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
                >
                  {heroPlaying ? <Pause size={12} /> : <Play size={12} className="ml-0.5" />}
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setHeroIndex(
                      (prev) => (prev - 1 + topTenPlayers.length) % topTenPlayers.length
                    )
                  }
                  aria-label="Previous Top 10 player"
                  className="w-7 h-7 rounded-full bg-[#333336] text-[#f5f5f7] flex items-center justify-center cursor-pointer hover:bg-[#424245] transition-colors"
                >
                  <ChevronLeft size={14} />
                </button>

                <div className="flex items-center gap-1.5 px-1">
                  {topTenPlayers.map((player, idx) => {
                    const active = idx === heroIndex % topTenPlayers.length;
                    return (
                      <button
                        key={player.id}
                        type="button"
                        aria-label={`Show #${idx + 1} ${player.name}`}
                        title={`#${idx + 1} ${player.name}`}
                        onClick={() => setHeroIndex(idx)}
                        className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                          active
                            ? 'w-7 bg-[#2997ff]'
                            : 'w-2 bg-[#cccccc]/40 hover:bg-[#ffffff]/80'
                        }`}
                      />
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setHeroIndex((prev) => (prev + 1) % topTenPlayers.length)}
                  aria-label="Next Top 10 player"
                  className="w-7 h-7 rounded-full bg-[#333336] text-[#f5f5f7] flex items-center justify-center cursor-pointer hover:bg-[#424245] transition-colors"
                >
                  <ChevronRight size={14} />
                </button>
              </div>

              <p className="text-[12px] text-[#86868b] tabular-nums">
                #{heroRank} of {topTenPlayers.length} · Top 10 MLB Showcase
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Band 2: Around the League — Live / Latest MLB Scoreboard */}
      <section className="bg-[#000000] py-16 sm:py-20 px-5 sm:px-10 border-t border-[#86868b]/20">
        <div className="max-w-[1280px] mx-auto">
          <ScrollReveal>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
              <div>
                <p className="text-[12px] font-semibold text-[#b64400] mb-1.5">
                  {gamesDateLabel}
                </p>
                <h2 className="apple-display text-[36px] sm:text-[40px] leading-[1.1] text-[#f5f5f7]">
                  Around the league.
                </h2>
              </div>
              <p className="text-[14px] text-[#86868b]">
                Select any club to inspect its active roster.
              </p>
            </div>
          </ScrollReveal>

          {feedLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-44 rounded-[28px] bg-[#1d1d1f] border border-[#86868b]/20 animate-pulse"
                />
              ))}
            </div>
          ) : games.length === 0 ? (
            <SpotlightCard surface="charcoal" className="p-8">
              <p className="text-[15px] text-[#86868b]">
                MLB game scoreboard updates automatically during live and postseason slates.
              </p>
            </SpotlightCard>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {games.map((game, idx) => (
                <ScrollReveal key={game.gamePk} delayMs={idx * 45}>
                  <SpotlightCard surface="charcoal" className="p-6 h-full flex flex-col justify-between">
                    <div className="flex items-center justify-between gap-3 mb-4 text-[12px]">
                      <span className="inline-flex items-center gap-1.5 text-[#86868b]">
                        {game.seriesDescription.includes('World Series') && (
                          <Trophy size={12} className="text-[#b64400]" />
                        )}
                        <span className="truncate">{game.seriesDescription}</span>
                      </span>
                      <span
                        className={`font-semibold tabular-nums shrink-0 ${
                          game.isLive ? 'text-[#2997ff]' : 'text-[#86868b]'
                        }`}
                      >
                        {game.statusText} · {game.gameDate.slice(5)}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {[game.away, game.home].map((side) => {
                        const won = Boolean(side.isWinner);
                        return (
                          <button
                            key={`${game.gamePk}-${side.teamId}-${side.abbr}`}
                            type="button"
                            onClick={() => onExploreTeam(side.abbr)}
                            className="w-full rounded-[16px] bg-[#000000] border border-[#86868b]/20 px-4 py-3 flex items-center justify-between gap-3 cursor-pointer hover:border-[#2997ff]/60 transition-colors text-left"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <TeamLogo
                                team={side.abbr}
                                teamId={side.teamId}
                                size="sm"
                                surface="dark"
                              />
                              <div className="min-w-0">
                                <p
                                  className={`text-[15px] truncate ${
                                    won ? 'font-semibold text-[#ffffff]' : 'text-[#cccccc]'
                                  }`}
                                >
                                  {side.name}
                                </p>
                                {side.hits !== undefined && (
                                  <p className="text-[11px] text-[#86868b] tabular-nums">
                                    {side.hits} H · {side.errors ?? 0} E
                                  </p>
                                )}
                              </div>
                            </div>

                            <span
                              className={`apple-display text-[26px] leading-none tabular-nums ${
                                won ? 'text-[#2997ff]' : 'text-[#86868b]'
                              }`}
                            >
                              {side.score ?? '—'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </SpotlightCard>
                </ScrollReveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Band 3: Live MLB Division Standings */}
      <section className="bg-[#000000] py-16 sm:py-20 px-5 sm:px-10 border-t border-[#86868b]/20">
        <div className="max-w-[1280px] mx-auto">
          <ScrollReveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-10">
              <div>
                <p className="text-[12px] font-semibold text-[#b64400] mb-1.5">
                  {rosterSeason} Standings
                </p>
                <h2 className="apple-display text-[36px] sm:text-[40px] leading-[1.1] text-[#f5f5f7]">
                  Division race.
                </h2>
              </div>

              <div className="inline-flex items-center gap-1 rounded-full bg-[#1d1d1f] border border-[#86868b]/25 p-1 self-start md:self-auto">
                {(
                  [
                    { id: 'AL', label: 'American League' },
                    { id: 'NL', label: 'National League' },
                    { id: 'ALL', label: 'All 6 Divisions' },
                  ] as const
                ).map((opt) => {
                  const active = standingsLeague === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStandingsLeague(opt.id)}
                      className={`rounded-full px-4 py-1.5 text-[12px] cursor-pointer transition-all duration-200 whitespace-nowrap ${
                        active
                          ? 'bg-[#0071e3] text-[#ffffff]'
                          : 'text-[#86868b] hover:text-[#f5f5f7]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </ScrollReveal>

          {feedLoading ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-72 rounded-[28px] bg-[#1d1d1f] border border-[#86868b]/20 animate-pulse"
                />
              ))}
            </div>
          ) : visibleDivisions.length === 0 ? (
            <SpotlightCard surface="charcoal" className="p-8">
              <p className="text-[15px] text-[#86868b]">
                Division standings could not be loaded right now.
              </p>
            </SpotlightCard>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {visibleDivisions.map((division, divIdx) => (
                <ScrollReveal key={division.divisionName} delayMs={divIdx * 50}>
                  <SpotlightCard surface="charcoal" className="p-6 h-full">
                    <div className="flex items-center justify-between gap-2 pb-4 mb-3 border-b border-[#86868b]/25">
                      <h3 className="apple-display text-[20px] text-[#f5f5f7]">
                        {division.divisionName}
                      </h3>
                      <span className="text-[11px] text-[#86868b] uppercase tracking-wider">
                        {division.league}
                      </span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[13px] tabular-nums">
                        <thead>
                          <tr className="text-[#86868b] text-[11px]">
                            <th className="py-2 pr-2 font-normal">Club</th>
                            <th className="py-2 px-1.5 font-normal text-right">W-L</th>
                            <th className="py-2 px-1.5 font-normal text-right">PCT</th>
                            <th className="py-2 px-1.5 font-normal text-right">GB</th>
                            <th className="py-2 pl-1.5 font-normal text-right">DIFF</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#86868b]/15">
                          {division.teams.map((row, rowIdx) => {
                            const isLeader = rowIdx === 0;
                            const diffText =
                              row.runDiff > 0 ? `+${row.runDiff}` : `${row.runDiff}`;
                            return (
                              <tr
                                key={row.teamId || row.teamAbbr}
                                onClick={() => onExploreTeam(row.teamAbbr)}
                                className="group cursor-pointer hover:bg-[#000000]/60 transition-colors"
                              >
                                <td className="py-2.5 pr-2">
                                  <div className="flex items-center gap-2.5">
                                    <TeamLogo
                                      team={row.teamAbbr}
                                      teamId={row.teamId}
                                      size="xs"
                                      surface="dark"
                                    />
                                    <span
                                      className={`truncate group-hover:text-[#2997ff] transition-colors ${
                                        isLeader
                                          ? 'font-semibold text-[#ffffff]'
                                          : 'text-[#cccccc]'
                                      }`}
                                    >
                                      {row.teamAbbr}
                                    </span>
                                    {isLeader && (
                                      <span className="text-[10px] font-semibold text-[#2997ff]">
                                        1st
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="py-2.5 px-1.5 text-right text-[#f5f5f7]">
                                  {row.wins}-{row.losses}
                                </td>
                                <td className="py-2.5 px-1.5 text-right text-[#86868b]">
                                  {row.pct}
                                </td>
                                <td className="py-2.5 px-1.5 text-right text-[#86868b]">
                                  {row.gb}
                                </td>
                                <td
                                  className={`py-2.5 pl-1.5 text-right font-semibold ${
                                    row.runDiff > 0
                                      ? 'text-[#2997ff]'
                                      : row.runDiff < 0
                                      ? 'text-[#b64400]'
                                      : 'text-[#86868b]'
                                  }`}
                                >
                                  {diffText}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </SpotlightCard>
                </ScrollReveal>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Band 4: Season Standouts & Daily Trivia Side-by-Side */}
      <section className="bg-[#000000] py-16 sm:py-20 px-5 sm:px-10 border-t border-[#86868b]/20">
        <div className="max-w-[1280px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left 7 Cols: The Essentials Distinct Carousel */}
          <div className="lg:col-span-7 flex flex-col justify-between">
            <ScrollReveal>
              <div className="flex items-end justify-between gap-4 mb-6">
                <div>
                  <p className="text-[12px] font-semibold text-[#b64400] mb-1">Season Standouts</p>
                  <h2 className="apple-display text-[32px] sm:text-[36px] leading-[1.1] text-[#f5f5f7]">
                    The essentials.
                  </h2>
                </div>

                <div className="apple-glass inline-flex items-center gap-2.5 rounded-[36px] px-3 py-1.5">
                  <button
                    type="button"
                    onClick={() => setIsPlaying((prev) => !prev)}
                    aria-label={isPlaying ? 'Pause highlights' : 'Play highlights'}
                    className="w-6 h-6 rounded-full bg-[#ffffff] text-[#1d1d1f] flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
                  >
                    {isPlaying ? <Pause size={11} /> : <Play size={11} className="ml-0.5" />}
                  </button>
                  <div className="flex items-center gap-1.5">
                    {highlightSlides.map((slide, idx) => {
                      const active = idx === slideIndex;
                      return (
                        <button
                          key={slide.kicker}
                          type="button"
                          aria-label={`Show ${slide.kicker}`}
                          onClick={() => setSlideIndex(idx)}
                          className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                            active
                              ? 'w-5 bg-[#ffffff]'
                              : 'w-1.5 bg-[#cccccc]/45 hover:bg-[#ffffff]/80'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>
            </ScrollReveal>

            <ScrollReveal delayMs={60} className="flex-1 flex">
              <SpotlightCard
                key={activeSlide.kicker + activeSlide.player.id}
                interactive
                surface="charcoal"
                onClick={() => onSelectPlayer(activeSlide.player.id)}
                className="p-7 sm:p-9 w-full flex flex-col justify-between animate-theater-slide"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div>
                    <p className="text-[12px] font-semibold text-[#b64400] mb-1.5">
                      {activeSlide.kicker}
                    </p>
                    <h3 className="apple-display text-[28px] sm:text-[36px] leading-[1.1] text-[#f5f5f7]">
                      {activeSlide.headline}
                    </h3>
                    <div className="inline-flex items-center gap-2 mt-2">
                      <TeamLogo
                        team={activeSlide.player.team}
                        teamId={activeSlide.player.teamId}
                        size="sm"
                        surface="dark"
                      />
                      <p className="text-[15px] text-[#86868b]">{activeSlide.subMetric}</p>
                    </div>
                  </div>

                  <div className="shrink-0 self-start sm:self-center">
                    <PlayerAvatar
                      mlbId={activeSlide.player.mlbId}
                      name={activeSlide.player.name}
                      headshotUrl={activeSlide.player.headshotUrl}
                      team={activeSlide.player.team}
                      teamId={activeSlide.player.teamId}
                      size="xxl"
                    />
                  </div>
                </div>

                <div className="mt-8 pt-6 border-t border-[#86868b]/20">
                  <div className="flex items-baseline justify-between gap-3 flex-wrap">
                    <div>
                      <span className="apple-display text-[40px] sm:text-[48px] leading-none text-[#ffffff] tabular-nums">
                        {activeSlide.metricValue}
                      </span>
                      <p className="text-[13px] text-[#86868b] mt-1.5">{activeSlide.metricLabel}</p>
                    </div>

                    <span className="inline-flex items-center gap-1 text-[14px] text-[#2997ff] group-hover:underline">
                      Open Profile <ArrowRight size={14} />
                    </span>
                  </div>

                  <div className="mt-4 h-1.5 w-full rounded-full bg-[#333336] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0071e3] animate-theater-bar"
                      style={{ width: `${Math.max(16, activeSlide.barPct)}%` }}
                    />
                  </div>
                </div>
              </SpotlightCard>
            </ScrollReveal>
          </div>

          {/* Right 5 Cols: Daily Baseball Trivia */}
          <div className="lg:col-span-5 flex flex-col justify-between">
            <ScrollReveal>
              <div className="flex items-end justify-between gap-4 mb-6">
                <div>
                  <p className="text-[12px] font-semibold text-[#b64400] mb-1">Daily Trivia</p>
                  <h2 className="apple-display text-[32px] sm:text-[36px] leading-[1.1] text-[#f5f5f7]">
                    Test your IQ.
                  </h2>
                </div>
                <span className="text-[12px] text-[#86868b] tabular-nums">
                  {questionIndex + 1} / {TRIVIA_QUESTIONS.length}
                </span>
              </div>
            </ScrollReveal>

            <ScrollReveal delayMs={100} className="flex-1 flex">
              <SpotlightCard
                surface="charcoal"
                className="p-7 sm:p-9 w-full flex flex-col justify-between"
              >
                <div>
                  <h3 className="apple-display text-[22px] sm:text-[24px] leading-[1.2] text-[#f5f5f7] mb-6">
                    {currentQuestion.question}
                  </h3>

                  <div className="space-y-2.5">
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
                          className={`w-full rounded-[16px] border px-4 py-3 text-[14px] text-left transition-all duration-200 cursor-pointer disabled:cursor-default active:scale-[0.99] ${btnClasses}`}
                        >
                          {choice}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {isAnswered && (
                  <div className="mt-6 pt-5 border-t border-[#86868b]/25 flex items-center justify-between gap-4 animate-theater-view">
                    <div className="min-w-0">
                      <p
                        className={`text-[13px] font-semibold ${
                          isCorrect ? 'text-[#2997ff]' : 'text-[#b64400]'
                        }`}
                      >
                        {isCorrect ? 'Correct.' : 'Not quite.'}
                      </p>
                      <p className="text-[13px] text-[#86868b] mt-0.5 leading-snug">
                        {currentQuestion.fact}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="rounded-full bg-[#0071e3] text-[#ffffff] px-4 py-2 text-[13px] hover:brightness-110 transition-all cursor-pointer whitespace-nowrap shrink-0 active:scale-[0.98]"
                    >
                      Next
                    </button>
                  </div>
                )}
              </SpotlightCard>
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* Band 5: Ranked MLB Stat Race (Distinct from Players Directory Grid) */}
      <section className="bg-[#000000] text-[#f5f5f7] py-16 sm:py-20 px-5 sm:px-10 border-t border-[#86868b]/20">
        <div className="max-w-[1280px] mx-auto">
          <ScrollReveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 mb-10">
              <div>
                <p className="text-[12px] font-semibold text-[#b64400] mb-1.5">
                  {rosterSeason} Stat Race
                </p>
                <h2 className="apple-display text-[36px] sm:text-[40px] leading-[1.1] text-[#f5f5f7]">
                  Top 10 leaderboard.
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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {[leaderboard.slice(0, 5), leaderboard.slice(5, 10)].map((half, colIdx) => (
              <ScrollReveal key={`${leaderTab}-col-${colIdx}`} delayMs={colIdx * 70}>
                <SpotlightCard surface="charcoal" className="p-5 sm:p-6 divide-y divide-[#86868b]/20">
                  {half.map((player, idx) => {
                    const rank = colIdx * 5 + idx + 1;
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

                    const isFirst = rank === 1;
                    const isTopThree = rank <= 3;

                    return (
                      <button
                        key={`${leaderTab}-${player.id}`}
                        type="button"
                        onClick={() => onSelectPlayer(player.id)}
                        className="group w-full py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-4 cursor-pointer text-left hover:bg-[#000000]/40 -mx-2 px-2 rounded-[14px] transition-colors"
                      >
                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                          <span
                            className={`w-6 text-[13px] tabular-nums shrink-0 ${
                              isFirst
                                ? 'font-semibold text-[#2997ff]'
                                : isTopThree
                                ? 'font-semibold text-[#f5f5f7]'
                                : 'text-[#86868b]'
                            }`}
                          >
                            #{rank}
                          </span>

                          <PlayerAvatar
                            mlbId={player.mlbId}
                            name={player.name}
                            headshotUrl={player.headshotUrl}
                            team={player.team}
                            teamId={player.teamId}
                            size="sm"
                            surface="dark"
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-[15px] font-semibold text-[#f5f5f7] group-hover:text-[#2997ff] transition-colors truncate">
                                {player.name}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[12px] text-[#86868b] mt-0.5">
                              <TeamLogo
                                team={player.team}
                                teamId={player.teamId}
                                size="xs"
                                surface="dark"
                              />
                              <span>
                                {player.team} · {player.position} · {subLabel}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 shrink-0">
                          <div className="hidden sm:block w-24 h-1.5 rounded-full bg-[#333336] overflow-hidden">
                            <div
                              className={`h-full rounded-full animate-theater-bar ${
                                isFirst
                                  ? 'bg-[#2997ff]'
                                  : isTopThree
                                  ? 'bg-[#0071e3]'
                                  : 'bg-[#86868b]/75'
                              }`}
                              style={{ width: `${Math.max(12, Math.min(100, barPct))}%` }}
                            />
                          </div>

                          <span
                            className={`apple-display text-[20px] min-w-[54px] text-right tabular-nums ${
                              isFirst ? 'text-[#2997ff]' : 'text-[#f5f5f7]'
                            }`}
                          >
                            {displayVal}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </SpotlightCard>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
