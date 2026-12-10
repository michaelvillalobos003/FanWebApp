import { PLAYERS as CURATED_PLAYERS } from '../data/players';
import {
  DivisionStandings,
  MlbGameSummary,
  Player,
  PlayerDetailData,
  PlayerRole,
  PlayerSeasonRow,
  PlayerSplitRow,
  TeamStandingRow,
} from '../types/statcast';

const MLB_API_BASE = 'https://statsapi.mlb.com/api/v1';
const CACHE_KEY = 'baseball_mlb_roster_cache_v3';
const CACHE_TTL_MS = 1000 * 60 * 30; // 30 minutes
export const MLB_SEASON = 2026;

export const TEAM_ID_BY_ABBR: Record<string, number> = {
  LAA: 108,
  AZ: 109,
  ARI: 109,
  BAL: 110,
  BOS: 111,
  CHC: 112,
  CIN: 113,
  CLE: 114,
  COL: 115,
  DET: 116,
  HOU: 117,
  KC: 118,
  LAD: 119,
  WSH: 120,
  NYM: 121,
  ATH: 133,
  OAK: 133,
  PIT: 134,
  SD: 135,
  SEA: 136,
  SF: 137,
  STL: 138,
  TB: 139,
  TEX: 140,
  TOR: 141,
  MIN: 142,
  PHI: 143,
  ATL: 144,
  CWS: 145,
  CHW: 145,
  MIA: 146,
  NYY: 147,
  MIL: 158,
};

const ESPN_TEAM_IDS = Array.from({ length: 30 }, (_, i) => i + 1);
const ESPN_TO_MLB_ABBR: Record<string, string> = {
  ARI: 'AZ',
  CHW: 'CWS',
  OAK: 'ATH',
};

function normalizePlayerName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[.'’-]/g, ' ')
    .replace(/\b(jr|sr|ii|iii|iv)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

interface EspnRosterResponse {
  team?: {
    abbreviation?: string;
  };
  athletes?: Array<{
    items?: Array<{
      id?: string;
      fullName?: string;
      displayName?: string;
      jersey?: string;
      headshot?: { href?: string };
    }>;
  }>;
}

interface EspnHeadshotLookup {
  byName: Map<string, string>;
  byTeamAndName: Map<string, string>;
}

async function fetchEspnHeadshots(): Promise<EspnHeadshotLookup> {
  const byName = new Map<string, string>();
  const byTeamAndName = new Map<string, string>();

  const results = await Promise.allSettled(
    ESPN_TEAM_IDS.map(async (id) => {
      const res = await fetch(
        `https://site.api.espn.com/apis/site/v2/sports/baseball/mlb/teams/${id}/roster`,
        { mode: 'cors' }
      );
      if (!res.ok) return null;
      return (await res.json()) as EspnRosterResponse;
    })
  );

  for (const result of results) {
    if (result.status !== 'fulfilled' || !result.value) continue;
    const rawAbbr = result.value.team?.abbreviation?.toUpperCase() ?? '';
    const mlbAbbr = ESPN_TO_MLB_ABBR[rawAbbr] ?? rawAbbr;

    for (const group of result.value.athletes ?? []) {
      for (const athlete of group.items ?? []) {
        const href = athlete.headshot?.href;
        if (!href) continue;

        const names = [athlete.fullName, athlete.displayName].filter(Boolean) as string[];
        for (const rawName of names) {
          const norm = normalizePlayerName(rawName);
          if (!norm) continue;
          if (!byName.has(norm)) {
            byName.set(norm, href);
          }
          if (mlbAbbr) {
            byTeamAndName.set(`${mlbAbbr}:${norm}`, href);
          }
        }
      }
    }
  }

  return { byName, byTeamAndName };
}

interface MlbTeamRaw {
  id: number;
  name: string;
  abbreviation?: string;
}

interface MlbPersonRaw {
  id: number;
  fullName: string;
  primaryNumber?: string;
  currentAge?: number;
  birthCity?: string;
  birthStateProvince?: string;
  birthCountry?: string;
  draftYear?: number;
  nickName?: string;
  height?: string;
  weight?: number;
  mlbDebutDate?: string;
  currentTeam?: {
    id?: number;
    name?: string;
  };
  primaryPosition?: {
    abbreviation?: string;
    type?: string;
    name?: string;
  };
  batSide?: {
    code?: string;
  };
  pitchHand?: {
    code?: string;
  };
}

interface MlbStatSplitRaw {
  season?: string;
  player?: {
    id?: number;
    fullName?: string;
  };
  team?: {
    id?: number;
    name?: string;
    abbreviation?: string;
  };
  position?: {
    abbreviation?: string;
    type?: string;
  };
  split?: {
    code?: string;
    description?: string;
  };
  stat?: Record<string, string | number | undefined>;
}

interface MlbStatGroupRaw {
  type?: { displayName?: string };
  group?: { displayName?: string };
  splits?: MlbStatSplitRaw[];
}

interface CachedRosterPayload {
  timestamp: number;
  season: number;
  players: Player[];
}

export interface MlbRosterResult {
  players: Player[];
  season: number;
  source: 'live' | 'cache' | 'fallback';
}

function toNum(value: string | number | undefined): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = typeof value === 'number' ? value : Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function toInt(value: string | number | undefined): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const parsed = typeof value === 'number' ? Math.round(value) : Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parseInningsToNumber(ipStr: string | undefined): number | undefined {
  if (!ipStr) return undefined;
  const [wholeStr, fracStr] = ipStr.split('.');
  const whole = Number.parseInt(wholeStr || '0', 10);
  const outs = Number.parseInt(fracStr || '0', 10);
  if (!Number.isFinite(whole)) return undefined;
  return whole + (Number.isFinite(outs) ? outs / 3 : 0);
}

function deriveRole(
  positionAbbr: string,
  positionType: string | undefined,
  hasHitting: boolean,
  hasPitching: boolean,
  atBats?: number,
  inningsNum?: number
): PlayerRole {
  if (
    positionAbbr === 'TWP' ||
    positionAbbr === 'DH/SP' ||
    ((atBats ?? 0) >= 50 && (inningsNum ?? 0) >= 15)
  ) {
    return 'Two-Way';
  }
  if (
    positionAbbr === 'P' ||
    positionAbbr === 'SP' ||
    positionAbbr === 'RP' ||
    positionType === 'Pitcher'
  ) {
    return 'Pitcher';
  }
  if (hasPitching && !hasHitting) return 'Pitcher';
  return 'Hitter';
}

function deriveTags(player: {
  role: PlayerRole;
  ops?: number;
  avg?: number;
  homeRuns?: number;
  stolenBases?: number;
  era?: number;
  whip?: number;
  kPer9?: number;
  saves?: number;
  atBats?: number;
  inningsPitchedNum?: number;
  curatedTags?: string[];
}): string[] {
  const tags = new Set<string>(player.curatedTags ?? []);

  if (player.role !== 'Pitcher') {
    if ((player.homeRuns ?? 0) >= 30) tags.add('30+ HR');
    if ((player.ops ?? 0) >= 0.85 && (player.atBats ?? 0) >= 150) tags.add('.850+ OPS');
    if ((player.avg ?? 0) >= 0.300 && (player.atBats ?? 0) >= 150) tags.add('.300+ AVG');
    if ((player.stolenBases ?? 0) >= 20) tags.add('20+ SB');
  }

  if (player.role !== 'Hitter') {
    if ((player.era ?? 99) <= 3.0 && (player.inningsPitchedNum ?? 0) >= 50) tags.add('Sub-3.00 ERA');
    if ((player.kPer9 ?? 0) >= 10.0 && (player.inningsPitchedNum ?? 0) >= 30) tags.add('10+ K/9');
    if ((player.saves ?? 0) >= 15) tags.add('Closer');
    if ((player.whip ?? 99) <= 1.05 && (player.inningsPitchedNum ?? 0) >= 50) tags.add('Elite WHIP');
  }

  if (tags.size === 0) {
    tags.add(player.role === 'Pitcher' ? 'MLB Pitching' : 'MLB Roster');
  }

  return Array.from(tags);
}

let inFlightPromise: Promise<MlbRosterResult> | null = null;
let memoryResult: MlbRosterResult | null = null;
const playerDetailCache = new Map<number, PlayerDetailData>();

function readCachedRoster(): CachedRosterPayload | null {
  try {
    const raw = sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedRosterPayload;
    if (!parsed || !Array.isArray(parsed.players) || parsed.players.length < 100) return null;
    if (Date.now() - parsed.timestamp > CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedRoster(payload: CachedRosterPayload): void {
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore sessionStorage quota limits
  }
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) {
    throw new Error(`MLB API returned ${res.status}`);
  }
  return (await res.json()) as T;
}

export async function fetchAllMlbPlayers(forceRefresh = false): Promise<MlbRosterResult> {
  if (!forceRefresh && memoryResult) {
    return memoryResult;
  }

  if (!forceRefresh) {
    const cached = readCachedRoster();
    if (cached) {
      memoryResult = { players: cached.players, season: cached.season, source: 'cache' };
      return memoryResult;
    }
  }

  if (inFlightPromise && !forceRefresh) {
    return inFlightPromise;
  }

  inFlightPromise = (async (): Promise<MlbRosterResult> => {
    try {
      const season = MLB_SEASON;
      const [teamsRes, playersRes, hittingRes, pitchingRes, espnHeadshots] = await Promise.all([
        fetchJson<{ teams?: MlbTeamRaw[] }>(`${MLB_API_BASE}/teams?sportId=1`),
        fetchJson<{ people?: MlbPersonRaw[] }>(`${MLB_API_BASE}/sports/1/players?season=${season}`),
        fetchJson<{ stats?: { splits?: MlbStatSplitRaw[] }[] }>(
          `${MLB_API_BASE}/stats?stats=season&group=hitting&season=${season}&playerPool=ALL&limit=2500`
        ),
        fetchJson<{ stats?: { splits?: MlbStatSplitRaw[] }[] }>(
          `${MLB_API_BASE}/stats?stats=season&group=pitching&season=${season}&playerPool=ALL&limit=2500`
        ),
        fetchEspnHeadshots().catch(
          (): EspnHeadshotLookup => ({ byName: new Map(), byTeamAndName: new Map() })
        ),
      ]);

      const teamMap = new Map<number, { abbr: string; name: string }>();
      for (const team of teamsRes.teams ?? []) {
        teamMap.set(team.id, {
          abbr: team.abbreviation ?? 'MLB',
          name: team.name,
        });
      }

      const hittingByPlayerId = new Map<number, MlbStatSplitRaw>();
      for (const split of hittingRes.stats?.[0]?.splits ?? []) {
        const pid = split.player?.id;
        if (pid) hittingByPlayerId.set(pid, split);
      }

      const pitchingByPlayerId = new Map<number, MlbStatSplitRaw>();
      for (const split of pitchingRes.stats?.[0]?.splits ?? []) {
        const pid = split.player?.id;
        if (pid) pitchingByPlayerId.set(pid, split);
      }

      const curatedByMlbId = new Map<number, Player>();
      for (const curated of CURATED_PLAYERS) {
        curatedByMlbId.set(curated.mlbId, curated);
      }

      const mergedPlayers: Player[] = [];
      const seenMlbIds = new Set<number>();

      for (const person of playersRes.people ?? []) {
        if (!person.id || !person.fullName || seenMlbIds.has(person.id)) continue;
        seenMlbIds.add(person.id);

        const curated = curatedByMlbId.get(person.id);
        const hitSplit = hittingByPlayerId.get(person.id);
        const pitchSplit = pitchingByPlayerId.get(person.id);
        const hitStat = hitSplit?.stat;
        const pitchStat = pitchSplit?.stat;

        const teamId =
          person.currentTeam?.id ?? hitSplit?.team?.id ?? pitchSplit?.team?.id;
        const teamMeta = teamId ? teamMap.get(teamId) : undefined;
        const teamAbbr = teamMeta?.abbr ?? curated?.team ?? 'MLB';
        const teamName = teamMeta?.name ?? person.currentTeam?.name ?? curated?.teamName;

        const posAbbr =
          curated?.position ??
          person.primaryPosition?.abbreviation ??
          hitSplit?.position?.abbreviation ??
          pitchSplit?.position?.abbreviation ??
          'UTIL';

        const atBats = toInt(hitStat?.atBats);
        const ipStr =
          typeof pitchStat?.inningsPitched === 'string' ? pitchStat.inningsPitched : undefined;
        const ipNum = parseInningsToNumber(ipStr);

        const role: PlayerRole =
          curated?.role ??
          deriveRole(
            posAbbr,
            person.primaryPosition?.type,
            Boolean(hitStat),
            Boolean(pitchStat),
            atBats,
            ipNum
          );

        const jersey = toInt(person.primaryNumber) ?? curated?.jersey ?? 0;

        const ops = toNum(hitStat?.ops) ?? curated?.ops;
        const avg = toNum(hitStat?.avg);
        const obp = toNum(hitStat?.obp);
        const slg = toNum(hitStat?.slg);
        const homeRuns = toInt(hitStat?.homeRuns) ?? curated?.homeRuns;
        const rbi = toInt(hitStat?.rbi);
        const hits = toInt(hitStat?.hits);
        const runs = toInt(hitStat?.runs);
        const doubles = toInt(hitStat?.doubles);
        const triples = toInt(hitStat?.triples);
        const walks = toInt(hitStat?.baseOnBalls);
        const strikeoutsHitting = toInt(hitStat?.strikeOuts);
        const stolenBases = toInt(hitStat?.stolenBases);
        const gamesPlayed = toInt(hitStat?.gamesPlayed) ?? toInt(pitchStat?.gamesPlayed);

        const era = toNum(pitchStat?.era) ?? curated?.era;
        const whip = toNum(pitchStat?.whip);
        const wins = toInt(pitchStat?.wins);
        const losses = toInt(pitchStat?.losses);
        const saves = toInt(pitchStat?.saves);
        const strikeouts = toInt(pitchStat?.strikeOuts);
        const walksPitching = toInt(pitchStat?.baseOnBalls);
        const hitsAllowed = toInt(pitchStat?.hits);
        const homeRunsAllowed = toInt(pitchStat?.homeRuns);
        const gamesStarted = toInt(pitchStat?.gamesStarted);
        const kPer9 = toNum(pitchStat?.strikeoutsPer9Inn) ?? curated?.kPer9;

        const tags = deriveTags({
          role,
          ops,
          avg,
          homeRuns,
          stolenBases,
          era,
          whip,
          kPer9,
          saves,
          atBats,
          inningsPitchedNum: ipNum,
          curatedTags: curated?.tags,
        });

        const resolvedTeamId = teamId ?? curated?.teamId ?? TEAM_ID_BY_ABBR[teamAbbr];
        const normName = normalizePlayerName(person.fullName);
        const headshotUrl =
          espnHeadshots.byTeamAndName.get(`${teamAbbr}:${normName}`) ??
          espnHeadshots.byName.get(normName) ??
          curated?.headshotUrl;

        mergedPlayers.push({
          id: curated?.id ?? `mlb-${person.id}`,
          mlbId: person.id,
          name: person.fullName,
          team: teamAbbr,
          teamId: resolvedTeamId,
          teamName,
          headshotUrl,
          position: posAbbr,
          jersey,
          role,
          age: person.currentAge,
          batSide: person.batSide?.code,
          pitchHand: person.pitchHand?.code,
          height: person.height,
          weight: person.weight,
          birthCountry: person.birthCountry,
          mlbDebutDate: person.mlbDebutDate,
          gamesPlayed,
          atBats,
          hits,
          runs,
          doubles,
          triples,
          walks,
          strikeoutsHitting,
          avg,
          obp,
          slg,
          ops,
          homeRuns,
          rbi,
          stolenBases,
          exitVelo: curated?.exitVelo,
          barrelPct: curated?.barrelPct,
          hardHitPct: curated?.hardHitPct,
          sprintSpeed: curated?.sprintSpeed,
          era,
          whip,
          wins,
          losses,
          saves,
          strikeouts,
          walksPitching,
          hitsAllowed,
          homeRunsAllowed,
          gamesStarted,
          inningsPitched: ipStr,
          inningsPitchedNum: ipNum,
          kPer9,
          fastballMph: curated?.fastballMph,
          spinRate: curated?.spinRate,
          whiffPct: curated?.whiffPct,
          tags,
          youtubeId: curated?.youtubeId,
          youtubeTitle: curated?.youtubeTitle,
          isFeatured: Boolean(curated),
        });
      }

      for (const curated of CURATED_PLAYERS) {
        if (!seenMlbIds.has(curated.mlbId)) {
          mergedPlayers.push({ ...curated, isFeatured: true });
        }
      }

      mergedPlayers.sort((a, b) => {
        if (a.isFeatured && !b.isFeatured) return -1;
        if (!a.isFeatured && b.isFeatured) return 1;
        const scoreA =
          (a.gamesPlayed ?? 0) + (a.atBats ?? 0) * 0.25 + (a.inningsPitchedNum ?? 0) * 1.2;
        const scoreB =
          (b.gamesPlayed ?? 0) + (b.atBats ?? 0) * 0.25 + (b.inningsPitchedNum ?? 0) * 1.2;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return a.name.localeCompare(b.name);
      });

      writeCachedRoster({ timestamp: Date.now(), season, players: mergedPlayers });
      memoryResult = { players: mergedPlayers, season, source: 'live' };
      return memoryResult;
    } catch {
      const fallbackPlayers = CURATED_PLAYERS.map((p) => ({ ...p, isFeatured: true }));
      return { players: fallbackPlayers, season: MLB_SEASON, source: 'fallback' };
    } finally {
      inFlightPromise = null;
    }
  })();

  return inFlightPromise;
}

function mapSeasonSplit(
  split: MlbStatSplitRaw,
  isPitching: boolean,
  fallbackSeason = 'Career'
): PlayerSeasonRow {
  const s = split.stat ?? {};
  const teamName = split.team?.abbreviation ?? split.team?.name ?? 'MLB';
  const shortTeam = teamName.length > 14 ? teamName.slice(0, 14) : teamName;

  if (isPitching) {
    return {
      season: split.season ?? fallbackSeason,
      team: shortTeam,
      games: toInt(s.gamesPlayed) ?? 0,
      wins: toInt(s.wins),
      losses: toInt(s.losses),
      era: typeof s.era === 'string' ? s.era : toNum(s.era)?.toFixed(2),
      whip: typeof s.whip === 'string' ? s.whip : toNum(s.whip)?.toFixed(2),
      ip: typeof s.inningsPitched === 'string' ? s.inningsPitched : undefined,
      so: toInt(s.strikeOuts),
      bb: toInt(s.baseOnBalls),
      sv: toInt(s.saves),
    };
  }

  return {
    season: split.season ?? fallbackSeason,
    team: shortTeam,
    games: toInt(s.gamesPlayed) ?? 0,
    ab: toInt(s.atBats),
    hits: toInt(s.hits),
    hr: toInt(s.homeRuns),
    rbi: toInt(s.rbi),
    sb: toInt(s.stolenBases),
    avg: typeof s.avg === 'string' ? s.avg : undefined,
    obp: typeof s.obp === 'string' ? s.obp : undefined,
    slg: typeof s.slg === 'string' ? s.slg : undefined,
    ops: typeof s.ops === 'string' ? s.ops : undefined,
  };
}

function formatSplitLabel(split: MlbStatSplitRaw): string {
  const code = split.split?.code;
  if (code === 'h') return 'Home';
  if (code === 'a') return 'Away';
  if (code === 'vl') return 'vs. Left-Handed';
  if (code === 'vr') return 'vs. Right-Handed';
  return split.split?.description ?? 'Split';
}

export async function fetchPlayerDetail(mlbId: number): Promise<PlayerDetailData | null> {
  const cached = playerDetailCache.get(mlbId);
  if (cached) return cached;

  try {
    const url = `${MLB_API_BASE}/people/${mlbId}?hydrate=stats(group=[hitting,pitching],type=[yearByYear,career,statSplits],sitCodes=[h,a,vl,vr],season=${MLB_SEASON})`;
    const res = await fetchJson<{ people?: (MlbPersonRaw & { stats?: MlbStatGroupRaw[] })[] }>(url);
    const person = res.people?.[0];
    if (!person) return null;

    let hittingCareer: PlayerSeasonRow | null = null;
    let pitchingCareer: PlayerSeasonRow | null = null;
    const hittingSeasons: PlayerSeasonRow[] = [];
    const pitchingSeasons: PlayerSeasonRow[] = [];
    const hittingSplits: PlayerSplitRow[] = [];
    const pitchingSplits: PlayerSplitRow[] = [];

    for (const group of person.stats ?? []) {
      const statType = group.type?.displayName;
      const statGroup = group.group?.displayName;
      const splits = group.splits ?? [];

      if (statGroup === 'hitting') {
        if (statType === 'career' && splits[0]) {
          hittingCareer = mapSeasonSplit(splits[0], false, 'Career');
        } else if (statType === 'yearByYear') {
          for (const sp of splits) {
            hittingSeasons.push(mapSeasonSplit(sp, false, ''));
          }
        } else if (statType === 'statSplits') {
          for (const sp of splits) {
            const s = sp.stat ?? {};
            hittingSplits.push({
              label: formatSplitLabel(sp),
              games: toInt(s.gamesPlayed),
              ab: toInt(s.atBats),
              hr: toInt(s.homeRuns),
              rbi: toInt(s.rbi),
              avg: typeof s.avg === 'string' ? s.avg : undefined,
              obp: typeof s.obp === 'string' ? s.obp : undefined,
              slg: typeof s.slg === 'string' ? s.slg : undefined,
              ops: typeof s.ops === 'string' ? s.ops : undefined,
            });
          }
        }
      } else if (statGroup === 'pitching') {
        if (statType === 'career' && splits[0]) {
          pitchingCareer = mapSeasonSplit(splits[0], true, 'Career');
        } else if (statType === 'yearByYear') {
          for (const sp of splits) {
            pitchingSeasons.push(mapSeasonSplit(sp, true, ''));
          }
        } else if (statType === 'statSplits') {
          for (const sp of splits) {
            const s = sp.stat ?? {};
            pitchingSplits.push({
              label: formatSplitLabel(sp),
              games: toInt(s.gamesPlayed),
              era: typeof s.era === 'string' ? s.era : undefined,
              whip: typeof s.whip === 'string' ? s.whip : undefined,
              ip: typeof s.inningsPitched === 'string' ? s.inningsPitched : undefined,
              so: toInt(s.strikeOuts),
              oppAvg: typeof s.avg === 'string' ? s.avg : undefined,
            });
          }
        }
      }
    }

    const detail: PlayerDetailData = {
      mlbId,
      birthCity: person.birthCity,
      birthStateProvince: person.birthStateProvince,
      birthCountry: person.birthCountry,
      draftYear: person.draftYear,
      nickName: person.nickName,
      hittingCareer,
      pitchingCareer,
      hittingSeasons: hittingSeasons.reverse(),
      pitchingSeasons: pitchingSeasons.reverse(),
      hittingSplits,
      pitchingSplits,
    };

    playerDetailCache.set(mlbId, detail);
    return detail;
  } catch {
    return null;
  }
}

interface MlbStandingRecordRaw {
  division?: { id?: number; name?: string };
  league?: { id?: number };
  teamRecords?: Array<{
    team?: { id?: number; name?: string; abbreviation?: string };
    wins?: number;
    losses?: number;
    winningPercentage?: string;
    gamesBack?: string;
    divisionRank?: string;
    runDifferential?: number;
    streak?: { streakCode?: string };
    records?: {
      splitRecords?: Array<{ type?: string; wins?: number; losses?: number }>;
    };
  }>;
}

interface MlbScheduleGameRaw {
  gamePk: number;
  officialDate?: string;
  seriesDescription?: string;
  status?: {
    abstractGameState?: string;
    detailedState?: string;
  };
  linescore?: {
    currentInningOrdinal?: string;
    inningState?: string;
    teams?: {
      away?: { hits?: number; errors?: number };
      home?: { hits?: number; errors?: number };
    };
  };
  teams?: {
    away?: {
      score?: number;
      isWinner?: boolean;
      team?: { id?: number; name?: string; abbreviation?: string };
    };
    home?: {
      score?: number;
      isWinner?: boolean;
      team?: { id?: number; name?: string; abbreviation?: string };
    };
  };
}

export interface ClubhouseFeedData {
  standings: DivisionStandings[];
  games: MlbGameSummary[];
  gamesDateLabel: string;
}

let clubhouseFeedCache: ClubhouseFeedData | null = null;

function mapScheduleGames(rawGames: MlbScheduleGameRaw[], dateFallback: string): MlbGameSummary[] {
  return rawGames.map((g) => {
    const awayTeam = g.teams?.away?.team;
    const homeTeam = g.teams?.home?.team;
    const state = g.status?.abstractGameState;
    const isLive = state === 'Live';
    const inningLabel =
      isLive && g.linescore?.currentInningOrdinal
        ? `${g.linescore.inningState ?? ''} ${g.linescore.currentInningOrdinal}`.trim()
        : g.status?.detailedState ?? 'Scheduled';

    return {
      gamePk: g.gamePk,
      gameDate: g.officialDate ?? dateFallback,
      seriesDescription: g.seriesDescription ?? 'MLB Game',
      statusText: inningLabel,
      isLive,
      away: {
        teamId: awayTeam?.id ?? 0,
        abbr: awayTeam?.abbreviation ?? 'AWY',
        name: awayTeam?.name ?? 'Away',
        score: g.teams?.away?.score,
        hits: g.linescore?.teams?.away?.hits,
        errors: g.linescore?.teams?.away?.errors,
        isWinner: g.teams?.away?.isWinner,
      },
      home: {
        teamId: homeTeam?.id ?? 0,
        abbr: homeTeam?.abbreviation ?? 'HME',
        name: homeTeam?.name ?? 'Home',
        score: g.teams?.home?.score,
        hits: g.linescore?.teams?.home?.hits,
        errors: g.linescore?.teams?.home?.errors,
        isWinner: g.teams?.home?.isWinner,
      },
    };
  });
}

export async function fetchMlbClubhouseFeed(): Promise<ClubhouseFeedData> {
  if (clubhouseFeedCache) return clubhouseFeedCache;

  const today = new Date().toISOString().slice(0, 10);

  const [standingsRes, todayScheduleRes] = await Promise.allSettled([
    fetchJson<{ records?: MlbStandingRecordRaw[] }>(
      `${MLB_API_BASE}/standings?leagueId=103,104&season=${MLB_SEASON}&standingsTypes=regularSeason&hydrate=team,division`
    ),
    fetchJson<{ dates?: Array<{ date?: string; games?: MlbScheduleGameRaw[] }> }>(
      `${MLB_API_BASE}/schedule?sportId=1&date=${today}&hydrate=team,linescore`
    ),
  ]);

  let standings: DivisionStandings[] = [];
  if (standingsRes.status === 'fulfilled' && Array.isArray(standingsRes.value.records)) {
    standings = standingsRes.value.records.map((rec) => {
      const divName = rec.division?.name ?? 'MLB Division';
      const isAL = rec.league?.id === 103 || divName.startsWith('American League');
      const teams: TeamStandingRow[] = (rec.teamRecords ?? []).map((tr, idx) => {
        const l10 = tr.records?.splitRecords?.find((s) => s.type === 'lastTen');
        const abbr =
          tr.team?.abbreviation ??
          Object.entries(TEAM_ID_BY_ABBR).find(([, id]) => id === tr.team?.id)?.[0] ??
          'MLB';

        return {
          teamId: tr.team?.id ?? TEAM_ID_BY_ABBR[abbr] ?? 0,
          teamAbbr: abbr,
          teamName: tr.team?.name ?? abbr,
          wins: tr.wins ?? 0,
          losses: tr.losses ?? 0,
          pct: tr.winningPercentage ?? '.000',
          gb: tr.gamesBack ?? '-',
          streak: tr.streak?.streakCode ?? '—',
          lastTen: l10 ? `${l10.wins ?? 0}-${l10.losses ?? 0}` : '—',
          runDiff: tr.runDifferential ?? 0,
          divisionRank: Number.parseInt(tr.divisionRank ?? `${idx + 1}`, 10) || idx + 1,
        };
      });

      return {
        divisionId: rec.division?.id ?? 0,
        divisionName: divName.replace('American League ', 'AL ').replace('National League ', 'NL '),
        league: isAL ? 'AL' : 'NL',
        teams,
      };
    });
  }

  let games: MlbGameSummary[] = [];
  let gamesDateLabel = `Games · ${today}`;

  if (
    todayScheduleRes.status === 'fulfilled' &&
    (todayScheduleRes.value.dates?.[0]?.games?.length ?? 0) > 0
  ) {
    const rawGames = todayScheduleRes.value.dates![0].games!;
    games = mapScheduleGames(rawGames, today).slice(0, 6);
    gamesDateLabel = `Live & Today · ${today}`;
  } else {
    try {
      const recent = await fetchJson<{
        dates?: Array<{ date?: string; games?: MlbScheduleGameRaw[] }>;
      }>(
        `${MLB_API_BASE}/schedule?sportId=1&startDate=${MLB_SEASON}-10-01&endDate=${MLB_SEASON}-11-05&hydrate=team,linescore`
      );
      const allCompleted = (recent.dates ?? [])
        .flatMap((d) => mapScheduleGames(d.games ?? [], d.date ?? ''))
        .filter((g) => g.away.score !== undefined && g.home.score !== undefined);

      if (allCompleted.length > 0) {
        games = allCompleted.slice(-6).reverse();
        gamesDateLabel = `${MLB_SEASON} Postseason Finals`;
      }
    } catch {
      games = [];
    }
  }

  const payload: ClubhouseFeedData = { standings, games, gamesDateLabel };
  if (standings.length > 0 || games.length > 0) {
    clubhouseFeedCache = payload;
  }
  return payload;
}
