import { useEffect, useMemo, useState } from 'react';
import { ArrowDownWideNarrow, ArrowUpNarrowWide, ChevronLeft, ChevronRight, RefreshCw, Search, Star } from 'lucide-react';
import { Player, PlayerCategoryFilter, PlayerSortOption } from '../types/statcast';
import type { RosterStatus } from '../App';
import PlayerAvatar from './PlayerAvatar';
import TeamLogo from './TeamLogo';
import ScrollReveal from './ScrollReveal';
import SpotlightCard from './SpotlightCard';

interface PlayersViewProps {
  players: Player[];
  favorites: string[];
  rosterStatus: RosterStatus;
  rosterSeason: number;
  selectedTeamFilter?: string;
  onChangeTeamFilter?: (team: string) => void;
  onRefreshRoster: () => void;
  onToggleFavorite: (playerId: string) => void;
  onSelectPlayer: (playerId: string) => void;
}

const CATEGORY_OPTIONS: PlayerCategoryFilter[] = ['All', 'Hitters', 'Pitchers', 'Two-Way'];

const TAG_FILTERS = [
  'All Tags',
  '.850+ OPS',
  '.300+ AVG',
  '30+ HR',
  '20+ SB',
  'Sub-3.00 ERA',
  '10+ K/9',
  'Elite WHIP',
  'Closer',
];

const PAGE_SIZE = 24;

type SortDirection = 'asc' | 'desc';

const DEFAULT_SORT_DIRECTION: Record<PlayerSortOption, SortDirection> = {
  ops: 'desc',
  avg: 'desc',
  homeRuns: 'desc',
  rbi: 'desc',
  stolenBases: 'desc',
  era: 'asc',
  whip: 'asc',
  strikeouts: 'desc',
  kPer9: 'desc',
  saves: 'desc',
  exitVelo: 'desc',
  fastballMph: 'desc',
  name: 'asc',
};

const TAG_DEFAULT_SORT: Record<string, { sortBy: PlayerSortOption; dir: SortDirection }> = {
  '.850+ OPS': { sortBy: 'ops', dir: 'desc' },
  '.300+ AVG': { sortBy: 'avg', dir: 'desc' },
  '30+ HR': { sortBy: 'homeRuns', dir: 'desc' },
  '20+ SB': { sortBy: 'stolenBases', dir: 'desc' },
  'Sub-3.00 ERA': { sortBy: 'era', dir: 'asc' },
  '10+ K/9': { sortBy: 'kPer9', dir: 'desc' },
  'Elite WHIP': { sortBy: 'whip', dir: 'asc' },
  Closer: { sortBy: 'saves', dir: 'desc' },
};

function compareNumeric(
  a: number | undefined,
  b: number | undefined,
  dir: SortDirection
): number {
  const missingA = a === undefined || !Number.isFinite(a);
  const missingB = b === undefined || !Number.isFinite(b);
  if (missingA && missingB) return 0;
  if (missingA) return 1;
  if (missingB) return -1;
  return dir === 'desc' ? b - a : a - b;
}

export default function PlayersView({
  players,
  favorites,
  rosterStatus,
  rosterSeason,
  selectedTeamFilter,
  onChangeTeamFilter,
  onRefreshRoster,
  onToggleFavorite,
  onSelectPlayer,
}: PlayersViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<PlayerCategoryFilter>('All');
  const [localTeam, setLocalTeam] = useState(selectedTeamFilter ?? 'ALL');
  const [selectedTag, setSelectedTag] = useState('All Tags');
  const [sortBy, setSortBy] = useState<PlayerSortOption>('ops');
  const [sortDir, setSortDir] = useState<SortDirection>('desc');
  const [page, setPage] = useState(1);

  const selectedTeam = selectedTeamFilter ?? localTeam;
  const setSelectedTeam = (team: string) => {
    setLocalTeam(team);
    onChangeTeamFilter?.(team);
  };

  useEffect(() => {
    if (selectedTeamFilter !== undefined) {
      setLocalTeam(selectedTeamFilter);
    }
  }, [selectedTeamFilter]);

  const teamOptions = useMemo(() => {
    const abbrs = new Set<string>();
    for (const p of players) {
      if (p.team && p.team !== 'MLB') abbrs.add(p.team);
    }
    return Array.from(abbrs).sort((a, b) => a.localeCompare(b));
  }, [players]);

  const filteredPlayers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return players
      .filter((player) => {
        if (category === 'Hitters' && player.role !== 'Hitter') return false;
        if (category === 'Pitchers' && player.role !== 'Pitcher') return false;
        if (category === 'Two-Way' && player.role !== 'Two-Way') return false;

        if (selectedTeam !== 'ALL' && player.team !== selectedTeam) {
          return false;
        }

        if (selectedTag !== 'All Tags' && !player.tags.includes(selectedTag)) {
          return false;
        }

        if (query) {
          const matchesName = player.name.toLowerCase().includes(query);
          const matchesTeam = player.team.toLowerCase().includes(query);
          const matchesTeamName = (player.teamName ?? '').toLowerCase().includes(query);
          const matchesPosition = player.position.toLowerCase().includes(query);
          return matchesName || matchesTeam || matchesTeamName || matchesPosition;
        }

        return true;
      })
      .sort((a, b) => {
        switch (sortBy) {
          case 'ops': {
            const qualA = (a.atBats ?? 0) >= 50 ? a.ops : undefined;
            const qualB = (b.atBats ?? 0) >= 50 ? b.ops : undefined;
            const res = compareNumeric(qualA, qualB, sortDir);
            if (res !== 0) return res;
            return compareNumeric(a.ops, b.ops, sortDir);
          }
          case 'avg': {
            const qualA = (a.atBats ?? 0) >= 50 ? a.avg : undefined;
            const qualB = (b.atBats ?? 0) >= 50 ? b.avg : undefined;
            const res = compareNumeric(qualA, qualB, sortDir);
            if (res !== 0) return res;
            return compareNumeric(a.avg, b.avg, sortDir);
          }
          case 'homeRuns':
            return compareNumeric(a.homeRuns, b.homeRuns, sortDir);
          case 'rbi':
            return compareNumeric(a.rbi, b.rbi, sortDir);
          case 'stolenBases':
            return compareNumeric(a.stolenBases, b.stolenBases, sortDir);
          case 'era': {
            const qualA = (a.inningsPitchedNum ?? 0) >= 20 ? a.era : undefined;
            const qualB = (b.inningsPitchedNum ?? 0) >= 20 ? b.era : undefined;
            const res = compareNumeric(qualA, qualB, sortDir);
            if (res !== 0) return res;
            return compareNumeric(a.era, b.era, sortDir);
          }
          case 'whip': {
            const qualA = (a.inningsPitchedNum ?? 0) >= 20 ? a.whip : undefined;
            const qualB = (b.inningsPitchedNum ?? 0) >= 20 ? b.whip : undefined;
            const res = compareNumeric(qualA, qualB, sortDir);
            if (res !== 0) return res;
            return compareNumeric(a.whip, b.whip, sortDir);
          }
          case 'strikeouts':
            return compareNumeric(a.strikeouts, b.strikeouts, sortDir);
          case 'kPer9': {
            const qualA = (a.inningsPitchedNum ?? 0) >= 20 ? a.kPer9 : undefined;
            const qualB = (b.inningsPitchedNum ?? 0) >= 20 ? b.kPer9 : undefined;
            const res = compareNumeric(qualA, qualB, sortDir);
            if (res !== 0) return res;
            return compareNumeric(a.kPer9, b.kPer9, sortDir);
          }
          case 'saves':
            return compareNumeric(a.saves, b.saves, sortDir);
          case 'exitVelo':
            return compareNumeric(a.exitVelo, b.exitVelo, sortDir);
          case 'fastballMph':
            return compareNumeric(a.fastballMph, b.fastballMph, sortDir);
          case 'name':
            return sortDir === 'asc'
              ? a.name.localeCompare(b.name)
              : b.name.localeCompare(a.name);
          default:
            return 0;
        }
      });
  }, [players, search, category, selectedTeam, selectedTag, sortBy, sortDir]);

  useEffect(() => {
    setPage(1);
  }, [search, category, selectedTeam, selectedTag, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredPlayers.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedPlayers = filteredPlayers.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleSortChange = (nextSort: PlayerSortOption) => {
    setSortBy(nextSort);
    setSortDir(DEFAULT_SORT_DIRECTION[nextSort]);
  };

  const handleTagClick = (tag: string) => {
    setSelectedTag(tag);
    const recommended = TAG_DEFAULT_SORT[tag];
    if (recommended) {
      setSortBy(recommended.sortBy);
      setSortDir(recommended.dir);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setCategory('All');
    setSelectedTeam('ALL');
    setSelectedTag('All Tags');
    setSortBy('ops');
    setSortDir('desc');
    setPage(1);
  };

  return (
    <div className="animate-theater-view">
      {/* True Black Filter Theater */}
      <section className="bg-[#000000] py-14 sm:py-16 px-5 sm:px-10 border-b border-[#86868b]/25">
        <div className="max-w-[1280px] mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
            <p className="text-[12px] font-semibold text-[#b64400] tabular-nums">
              MLB {rosterSeason} Directory · {filteredPlayers.length.toLocaleString()} of{' '}
              {players.length.toLocaleString()} players
            </p>
            <button
              type="button"
              onClick={onRefreshRoster}
              disabled={rosterStatus === 'loading'}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#333336] px-4 py-1.5 text-[12px] text-[#f5f5f7] hover:bg-[#424245] cursor-pointer transition-colors disabled:opacity-50 self-start sm:self-auto"
            >
              <RefreshCw size={12} className={rosterStatus === 'loading' ? 'animate-spin' : ''} />
              {rosterStatus === 'loading' ? 'Syncing...' : 'Refresh Roster'}
            </button>
          </div>

          <div className="overflow-hidden mb-8">
            <h1 className="apple-display text-[40px] sm:text-[56px] leading-[1.07] tracking-[-0.28px] text-[#f5f5f7] animate-theater-text">
              All MLB Players
            </h1>
          </div>

          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3.5 mb-5">
            <div className="relative flex-1 max-w-[480px]">
              <Search
                size={15}
                className="absolute left-5 top-1/2 -translate-y-1/2 text-[#86868b] pointer-events-none"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search player, club, or position..."
                aria-label="Search player, club, or position"
                className="w-full rounded-[210px] border border-[#86868b] bg-[#000000] pl-11 pr-5 py-2 text-[14px] text-[#f5f5f7] placeholder:text-[#86868b] focus:outline-none focus:border-[#0071e3] transition-colors"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label htmlFor="team-select" className="text-[12px] text-[#86868b] whitespace-nowrap">
                  Team
                </label>
                {selectedTeam !== 'ALL' && (
                  <TeamLogo team={selectedTeam} size="sm" surface="dark" />
                )}
                <select
                  id="team-select"
                  value={selectedTeam}
                  onChange={(e) => setSelectedTeam(e.target.value)}
                  className="rounded-[210px] border border-[#86868b]/60 bg-[#1d1d1f] px-4 py-2 text-[13px] text-[#f5f5f7] focus:outline-none focus:border-[#0071e3] cursor-pointer"
                >
                  <option value="ALL">All 30 Teams</option>
                  {teamOptions.map((abbr) => (
                    <option key={abbr} value={abbr}>
                      {abbr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="sort-select" className="text-[12px] text-[#86868b] whitespace-nowrap">
                  Sort
                </label>
                <select
                  id="sort-select"
                  value={sortBy}
                  onChange={(e) => handleSortChange(e.target.value as PlayerSortOption)}
                  className="rounded-[210px] border border-[#86868b]/60 bg-[#1d1d1f] px-4 py-2 text-[13px] text-[#f5f5f7] focus:outline-none focus:border-[#0071e3] cursor-pointer"
                >
                  <option value="ops">OPS</option>
                  <option value="avg">Batting AVG</option>
                  <option value="homeRuns">Home Runs</option>
                  <option value="rbi">RBI</option>
                  <option value="stolenBases">Stolen Bases</option>
                  <option value="era">ERA</option>
                  <option value="whip">WHIP</option>
                  <option value="strikeouts">Strikeouts</option>
                  <option value="kPer9">K/9</option>
                  <option value="saves">Saves</option>
                  <option value="exitVelo">Exit Velocity</option>
                  <option value="fastballMph">Fastball MPH</option>
                  <option value="name">Name (Alphabetical)</option>
                </select>
                <button
                  type="button"
                  onClick={() => setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                  aria-label="Toggle sort order"
                  title="Toggle sort order"
                  className="inline-flex items-center gap-1.5 rounded-[210px] border border-[#86868b]/60 bg-[#1d1d1f] hover:bg-[#333336] px-3.5 py-2 text-[12px] text-[#f5f5f7] cursor-pointer transition-colors whitespace-nowrap shrink-0"
                >
                  {sortDir === 'desc' ? (
                    <ArrowDownWideNarrow size={14} className="text-[#2997ff]" />
                  ) : (
                    <ArrowUpNarrowWide size={14} className="text-[#2997ff]" />
                  )}
                  <span>
                    {sortBy === 'name'
                      ? sortDir === 'asc'
                        ? 'A → Z'
                        : 'Z → A'
                      : sortDir === 'desc'
                      ? 'High → Low'
                      : 'Low → High'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 mb-4">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-full bg-[#1d1d1f] p-1 border border-[#86868b]/25">
              {CATEGORY_OPTIONS.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`rounded-full px-4 py-1.5 text-[12px] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 ${
                      active
                        ? 'bg-[#0071e3] text-[#ffffff]'
                        : 'text-[#86868b] hover:text-[#f5f5f7]'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {TAG_FILTERS.map((tag) => {
              const active = selectedTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleTagClick(tag)}
                  className={`rounded-full px-3.5 py-1 text-[12px] whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                    active
                      ? 'bg-[#ffffff] text-[#1d1d1f]'
                      : 'bg-[#1d1d1f] text-[#86868b] hover:bg-[#333336] hover:text-[#f5f5f7]'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Scroll-Revealed Charcoal Grid */}
      <section className="bg-[#000000] py-14 sm:py-16 px-5 sm:px-10 min-h-[480px]">
        <div className="max-w-[1280px] mx-auto">
          {filteredPlayers.length === 0 ? (
            <SpotlightCard surface="charcoal" className="p-10 text-center max-w-[520px] mx-auto">
              <h2 className="apple-display text-[28px] text-[#f5f5f7] mb-2">
                No matching players
              </h2>
              <p className="text-[15px] text-[#86868b] mb-6">
                Adjust your search term, team, category, or filter to explore the full MLB roster.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-full bg-[#0071e3] text-[#ffffff] px-5 py-2.5 text-[14px] hover:brightness-110 cursor-pointer transition-all"
              >
                Reset Filters
              </button>
            </SpotlightCard>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {paginatedPlayers.map((player, idx) => {
                  const isFav = favorites.includes(player.id);
                  const isPitcher = player.role === 'Pitcher';

                  const metrics = isPitcher
                    ? sortBy === 'saves'
                      ? [
                          { label: 'ERA', value: player.era !== undefined ? player.era.toFixed(2) : '—' },
                          { label: 'WHIP', value: player.whip !== undefined ? player.whip.toFixed(2) : '—' },
                          { label: 'SV', value: player.saves !== undefined ? `${player.saves}` : '—' },
                        ]
                      : sortBy === 'kPer9'
                      ? [
                          { label: 'ERA', value: player.era !== undefined ? player.era.toFixed(2) : '—' },
                          { label: 'K/9', value: player.kPer9 !== undefined ? player.kPer9.toFixed(1) : '—' },
                          { label: 'SO', value: player.strikeouts !== undefined ? `${player.strikeouts}` : '—' },
                        ]
                      : sortBy === 'fastballMph'
                      ? [
                          { label: 'ERA', value: player.era !== undefined ? player.era.toFixed(2) : '—' },
                          { label: 'SO', value: player.strikeouts !== undefined ? `${player.strikeouts}` : '—' },
                          {
                            label: 'FB MPH',
                            value: player.fastballMph !== undefined ? player.fastballMph.toFixed(1) : '—',
                          },
                        ]
                      : [
                          { label: 'ERA', value: player.era !== undefined ? player.era.toFixed(2) : '—' },
                          { label: 'WHIP', value: player.whip !== undefined ? player.whip.toFixed(2) : '—' },
                          { label: 'SO', value: player.strikeouts !== undefined ? `${player.strikeouts}` : '—' },
                        ]
                    : sortBy === 'rbi'
                    ? [
                        {
                          label: 'AVG',
                          value:
                            player.avg !== undefined
                              ? player.avg.toFixed(3).replace(/^0/, '')
                              : '—',
                        },
                        { label: 'HR', value: player.homeRuns !== undefined ? `${player.homeRuns}` : '—' },
                        { label: 'RBI', value: player.rbi !== undefined ? `${player.rbi}` : '—' },
                      ]
                    : sortBy === 'stolenBases'
                    ? [
                        {
                          label: 'AVG',
                          value:
                            player.avg !== undefined
                              ? player.avg.toFixed(3).replace(/^0/, '')
                              : '—',
                        },
                        { label: 'OPS', value: player.ops !== undefined ? player.ops.toFixed(3) : '—' },
                        {
                          label: 'SB',
                          value: player.stolenBases !== undefined ? `${player.stolenBases}` : '—',
                        },
                      ]
                    : sortBy === 'exitVelo'
                    ? [
                        { label: 'OPS', value: player.ops !== undefined ? player.ops.toFixed(3) : '—' },
                        { label: 'HR', value: player.homeRuns !== undefined ? `${player.homeRuns}` : '—' },
                        {
                          label: 'EV MPH',
                          value: player.exitVelo !== undefined ? player.exitVelo.toFixed(1) : '—',
                        },
                      ]
                    : [
                        {
                          label: 'AVG',
                          value:
                            player.avg !== undefined
                              ? player.avg.toFixed(3).replace(/^0/, '')
                              : '—',
                        },
                        {
                          label: 'OPS',
                          value: player.ops !== undefined ? player.ops.toFixed(3) : '—',
                        },
                        {
                          label: 'HR',
                          value: player.homeRuns !== undefined ? `${player.homeRuns}` : '—',
                        },
                      ];

                  return (
                    <ScrollReveal key={player.id} delayMs={Math.min(idx, 8) * 35}>
                      <SpotlightCard
                        interactive
                        surface="charcoal"
                        onClick={() => onSelectPlayer(player.id)}
                        className="p-7 flex flex-col justify-between h-full"
                      >
                        <div>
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
                                <div className="flex items-center gap-1.5 text-[12px] text-[#86868b] tabular-nums">
                                  <TeamLogo
                                    team={player.team}
                                    teamId={player.teamId}
                                    size="xs"
                                    surface="dark"
                                  />
                                  <span>
                                    {player.team} · {player.position}
                                    {player.jersey > 0 ? ` · #${player.jersey}` : ''}
                                  </span>
                                </div>
                                <h2 className="apple-display text-[21px] tracking-[0.011em] text-[#f5f5f7] mt-0.5 leading-tight">
                                  {player.name}
                                </h2>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onToggleFavorite(player.id);
                              }}
                              aria-label={
                                isFav
                                  ? `Remove ${player.name} from watchlist`
                                  : `Save ${player.name} to watchlist`
                              }
                              className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer transition-all duration-200 active:scale-90 ${
                                isFav
                                  ? 'bg-[#0071e3] text-[#ffffff]'
                                  : 'bg-[#333336] text-[#cccccc] hover:bg-[#424245] hover:text-[#ffffff]'
                              }`}
                            >
                              <Star size={15} fill={isFav ? 'currentColor' : 'none'} />
                            </button>
                          </div>

                          {player.tags.length > 0 && (
                            <p className="text-[12px] text-[#86868b] mt-4">
                              {player.tags.slice(0, 2).join(' · ')}
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-3 pt-5 mt-5 border-t border-[#86868b]/25 gap-3">
                          {metrics.map((metric) => (
                            <div key={metric.label}>
                              <p className="apple-display text-[24px] leading-none text-[#f5f5f7] tabular-nums">
                                {metric.value}
                              </p>
                              <p className="text-[12px] text-[#86868b] mt-1.5">{metric.label}</p>
                            </div>
                          ))}
                        </div>
                      </SpotlightCard>
                    </ScrollReveal>
                  );
                })}
              </div>

              {totalPages > 1 && (
                <div className="mt-12 pt-8 border-t border-[#86868b]/25 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <p className="text-[13px] text-[#86868b] tabular-nums">
                    Showing {(safePage - 1) * PAGE_SIZE + 1}–
                    {Math.min(safePage * PAGE_SIZE, filteredPlayers.length)} of{' '}
                    {filteredPlayers.length.toLocaleString()} players
                  </p>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => {
                        setPage((p) => Math.max(1, p - 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="rounded-full bg-[#333336] px-4 py-1.5 text-[13px] text-[#f5f5f7] hover:bg-[#424245] cursor-pointer disabled:opacity-40 disabled:cursor-default inline-flex items-center gap-1 transition-colors"
                    >
                      <ChevronLeft size={14} /> Prev
                    </button>

                    <span className="text-[13px] text-[#86868b] px-3 tabular-nums">
                      {safePage} / {totalPages}
                    </span>

                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => {
                        setPage((p) => Math.min(totalPages, p + 1));
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="rounded-full bg-[#333336] px-4 py-1.5 text-[13px] text-[#f5f5f7] hover:bg-[#424245] cursor-pointer disabled:opacity-40 disabled:cursor-default inline-flex items-center gap-1 transition-colors"
                    >
                      Next <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
