import { useMemo, useState } from 'react';
import { ArrowLeftRight, ArrowRight, Search } from 'lucide-react';
import { Player } from '../types/statcast';
import PlayerAvatar from './PlayerAvatar';
import TeamLogo from './TeamLogo';
import ScrollReveal from './ScrollReveal';
import SpotlightCard from './SpotlightCard';

interface MatchupViewProps {
  players: Player[];
  playerAId: string;
  playerBId: string;
  onChangePlayerA: (id: string) => void;
  onChangePlayerB: (id: string) => void;
  onSelectPlayer: (id: string) => void;
}

interface ComparisonRow {
  label: string;
  valA: number;
  displayA: string;
  pctA: number;
  valB: number;
  displayB: string;
  pctB: number;
  lowerIsBetter?: boolean;
}

function buildComparisonRows(a: Player, b: Player): ComparisonRow[] {
  const aIsPitcher = a.role === 'Pitcher';
  const bIsPitcher = b.role === 'Pitcher';

  if (aIsPitcher && bIsPitcher) {
    const eraA = a.era ?? 4.5;
    const eraB = b.era ?? 4.5;
    const whipA = a.whip ?? 1.35;
    const whipB = b.whip ?? 1.35;
    const k9A = a.kPer9 ?? 8.5;
    const k9B = b.kPer9 ?? 8.5;
    const soA = a.strikeouts ?? 0;
    const soB = b.strikeouts ?? 0;
    const ipA = a.inningsPitchedNum ?? 0;
    const ipB = b.inningsPitchedNum ?? 0;

    return [
      {
        label: 'ERA (Lower Leads)',
        valA: eraA,
        displayA: a.era !== undefined ? a.era.toFixed(2) : '—',
        pctA: Math.max(12, Math.min(100, ((5.5 - eraA) / 4.0) * 100)),
        valB: eraB,
        displayB: b.era !== undefined ? b.era.toFixed(2) : '—',
        pctB: Math.max(12, Math.min(100, ((5.5 - eraB) / 4.0) * 100)),
        lowerIsBetter: true,
      },
      {
        label: 'WHIP (Lower Leads)',
        valA: whipA,
        displayA: a.whip !== undefined ? a.whip.toFixed(2) : '—',
        pctA: Math.max(12, Math.min(100, ((1.8 - whipA) / 1.1) * 100)),
        valB: whipB,
        displayB: b.whip !== undefined ? b.whip.toFixed(2) : '—',
        pctB: Math.max(12, Math.min(100, ((1.8 - whipB) / 1.1) * 100)),
        lowerIsBetter: true,
      },
      {
        label: 'Strikeouts / 9 IP',
        valA: k9A,
        displayA: a.kPer9 !== undefined ? a.kPer9.toFixed(1) : '—',
        pctA: Math.min(100, (k9A / 14) * 100),
        valB: k9B,
        displayB: b.kPer9 !== undefined ? b.kPer9.toFixed(1) : '—',
        pctB: Math.min(100, (k9B / 14) * 100),
      },
      {
        label: 'Total Strikeouts',
        valA: soA,
        displayA: a.strikeouts !== undefined ? `${a.strikeouts}` : '—',
        pctA: Math.min(100, (soA / 260) * 100),
        valB: soB,
        displayB: b.strikeouts !== undefined ? `${b.strikeouts}` : '—',
        pctB: Math.min(100, (soB / 260) * 100),
      },
      {
        label: 'Innings Pitched',
        valA: ipA,
        displayA: a.inningsPitched ?? '—',
        pctA: Math.min(100, (ipA / 210) * 100),
        valB: ipB,
        displayB: b.inningsPitched ?? '—',
        pctB: Math.min(100, (ipB / 210) * 100),
      },
    ];
  }

  if (!aIsPitcher && !bIsPitcher) {
    const opsA = a.ops ?? 0.7;
    const opsB = b.ops ?? 0.7;
    const avgA = a.avg ?? 0.25;
    const avgB = b.avg ?? 0.25;
    const hrA = a.homeRuns ?? 0;
    const hrB = b.homeRuns ?? 0;
    const rbiA = a.rbi ?? 0;
    const rbiB = b.rbi ?? 0;
    const sbA = a.stolenBases ?? 0;
    const sbB = b.stolenBases ?? 0;

    return [
      {
        label: 'OPS',
        valA: opsA,
        displayA: a.ops !== undefined ? a.ops.toFixed(3) : '—',
        pctA: Math.min(100, (opsA / 1.15) * 100),
        valB: opsB,
        displayB: b.ops !== undefined ? b.ops.toFixed(3) : '—',
        pctB: Math.min(100, (opsB / 1.15) * 100),
      },
      {
        label: 'Batting AVG',
        valA: avgA,
        displayA: a.avg !== undefined ? a.avg.toFixed(3).replace(/^0/, '') : '—',
        pctA: Math.min(100, (avgA / 0.35) * 100),
        valB: avgB,
        displayB: b.avg !== undefined ? b.avg.toFixed(3).replace(/^0/, '') : '—',
        pctB: Math.min(100, (avgB / 0.35) * 100),
      },
      {
        label: 'Home Runs',
        valA: hrA,
        displayA: a.homeRuns !== undefined ? `${a.homeRuns}` : '—',
        pctA: Math.min(100, (hrA / 55) * 100),
        valB: hrB,
        displayB: b.homeRuns !== undefined ? `${b.homeRuns}` : '—',
        pctB: Math.min(100, (hrB / 55) * 100),
      },
      {
        label: 'RBI',
        valA: rbiA,
        displayA: a.rbi !== undefined ? `${a.rbi}` : '—',
        pctA: Math.min(100, (rbiA / 130) * 100),
        valB: rbiB,
        displayB: b.rbi !== undefined ? `${b.rbi}` : '—',
        pctB: Math.min(100, (rbiB / 130) * 100),
      },
      {
        label: 'Stolen Bases',
        valA: sbA,
        displayA: a.stolenBases !== undefined ? `${a.stolenBases}` : '—',
        pctA: Math.min(100, (sbA / 50) * 100),
        valB: sbB,
        displayB: b.stolenBases !== undefined ? `${b.stolenBases}` : '—',
        pctB: Math.min(100, (sbB / 50) * 100),
      },
    ];
  }

  const runA = aIsPitcher
    ? Math.max(10, Math.min(100, ((5.0 - (a.era ?? 3.5)) / 3.2) * 100))
    : Math.max(10, Math.min(100, (((a.ops ?? 0.75) - 0.5) / 0.6) * 100));
  const runB = bIsPitcher
    ? Math.max(10, Math.min(100, ((5.0 - (b.era ?? 3.5)) / 3.2) * 100))
    : Math.max(10, Math.min(100, (((b.ops ?? 0.75) - 0.5) / 0.6) * 100));

  const ctrlA = aIsPitcher
    ? Math.max(10, Math.min(100, ((1.6 - (a.whip ?? 1.2)) / 0.9) * 100))
    : Math.max(10, Math.min(100, (((a.obp ?? 0.32) - 0.22) / 0.22) * 100));
  const ctrlB = bIsPitcher
    ? Math.max(10, Math.min(100, ((1.6 - (b.whip ?? 1.2)) / 0.9) * 100))
    : Math.max(10, Math.min(100, (((b.obp ?? 0.32) - 0.22) / 0.22) * 100));

  const impA = aIsPitcher
    ? Math.min(100, ((a.kPer9 ?? 8.5) / 13.5) * 100)
    : Math.min(100, ((a.slg ?? 0.43) / 0.65) * 100);
  const impB = bIsPitcher
    ? Math.min(100, ((b.kPer9 ?? 8.5) / 13.5) * 100)
    : Math.min(100, ((b.slg ?? 0.43) / 0.65) * 100);

  const volA = aIsPitcher
    ? Math.min(100, ((a.strikeouts ?? 0) / 240) * 100)
    : Math.min(100, ((a.homeRuns ?? 0) / 48) * 100);
  const volB = bIsPitcher
    ? Math.min(100, ((b.strikeouts ?? 0) / 240) * 100)
    : Math.min(100, ((b.homeRuns ?? 0) / 48) * 100);

  const gmA = a.gamesPlayed ?? 0;
  const gmB = b.gamesPlayed ?? 0;

  return [
    {
      label: 'Run Impact (OPS / ERA)',
      valA: runA,
      displayA: aIsPitcher
        ? a.era !== undefined
          ? `${a.era.toFixed(2)} ERA`
          : '—'
        : a.ops !== undefined
        ? `${a.ops.toFixed(3)} OPS`
        : '—',
      pctA: runA,
      valB: runB,
      displayB: bIsPitcher
        ? b.era !== undefined
          ? `${b.era.toFixed(2)} ERA`
          : '—'
        : b.ops !== undefined
        ? `${b.ops.toFixed(3)} OPS`
        : '—',
      pctB: runB,
    },
    {
      label: 'Plate Discipline / Traffic (OBP / WHIP)',
      valA: ctrlA,
      displayA: aIsPitcher
        ? a.whip !== undefined
          ? `${a.whip.toFixed(2)} WHIP`
          : '—'
        : a.obp !== undefined
        ? `${a.obp.toFixed(3).replace(/^0/, '')} OBP`
        : '—',
      pctA: ctrlA,
      valB: ctrlB,
      displayB: bIsPitcher
        ? b.whip !== undefined
          ? `${b.whip.toFixed(2)} WHIP`
          : '—'
        : b.obp !== undefined
        ? `${b.obp.toFixed(3).replace(/^0/, '')} OBP`
        : '—',
      pctB: ctrlB,
    },
    {
      label: 'Power / Whiff Index (SLG / K9)',
      valA: impA,
      displayA: aIsPitcher
        ? a.kPer9 !== undefined
          ? `${a.kPer9.toFixed(1)} K/9`
          : '—'
        : a.slg !== undefined
        ? `${a.slg.toFixed(3).replace(/^0/, '')} SLG`
        : '—',
      pctA: Math.max(12, impA),
      valB: impB,
      displayB: bIsPitcher
        ? b.kPer9 !== undefined
          ? `${b.kPer9.toFixed(1)} K/9`
          : '—'
        : b.slg !== undefined
        ? `${b.slg.toFixed(3).replace(/^0/, '')} SLG`
        : '—',
      pctB: Math.max(12, impB),
    },
    {
      label: 'Counting Production (HR / SO)',
      valA: volA,
      displayA: aIsPitcher
        ? a.strikeouts !== undefined
          ? `${a.strikeouts} SO`
          : '—'
        : a.homeRuns !== undefined
        ? `${a.homeRuns} HR`
        : '—',
      pctA: Math.max(12, volA),
      valB: volB,
      displayB: bIsPitcher
        ? b.strikeouts !== undefined
          ? `${b.strikeouts} SO`
          : '—'
        : b.homeRuns !== undefined
        ? `${b.homeRuns} HR`
        : '—',
      pctB: Math.max(12, volB),
    },
    {
      label: 'Games Played',
      valA: gmA,
      displayA: a.gamesPlayed !== undefined ? `${a.gamesPlayed} G` : '—',
      pctA: Math.min(100, (gmA / (aIsPitcher ? 35 : 162)) * 100),
      valB: gmB,
      displayB: b.gamesPlayed !== undefined ? `${b.gamesPlayed} G` : '—',
      pctB: Math.min(100, (gmB / (bIsPitcher ? 35 : 162)) * 100),
    },
  ];
}

function PlayerPicker({
  id,
  label,
  players,
  selectedId,
  onChange,
}: {
  id: string;
  label: string;
  players: Player[];
  selectedId: string;
  onChange: (id: string) => void;
}) {
  const [filter, setFilter] = useState('');

  const filteredOptions = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const list = q
      ? players.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.team.toLowerCase().includes(q) ||
            p.position.toLowerCase().includes(q)
        )
      : players;

    const sliced = list.slice(0, 200);
    if (!sliced.some((p) => p.id === selectedId)) {
      const current = players.find((p) => p.id === selectedId);
      if (current) return [current, ...sliced];
    }
    return sliced;
  }, [players, filter, selectedId]);

  const selectedPlayer = players.find((p) => p.id === selectedId);

  return (
    <div className="flex-1 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="inline-flex items-center gap-2 text-[12px] text-[#86868b] px-1">
          {selectedPlayer && (
            <TeamLogo
              team={selectedPlayer.team}
              teamId={selectedPlayer.teamId}
              size="xs"
              surface="dark"
            />
          )}
          <span>{label}</span>
        </label>
        <div className="relative w-48">
          <Search
            size={12}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[#86868b] pointer-events-none"
          />
          <input
            type="search"
            value={filter}
            onChange={(e) => {
              const next = e.target.value;
              setFilter(next);
              const q = next.trim().toLowerCase();
              if (q.length >= 2) {
                const firstMatch = players.find((p) => p.name.toLowerCase().includes(q));
                if (firstMatch) onChange(firstMatch.id);
              }
            }}
            placeholder="Filter player..."
            aria-label={`Filter ${label}`}
            className="w-full rounded-[210px] border border-[#86868b]/60 bg-[#000000] pl-8 pr-3 py-1 text-[12px] text-[#f5f5f7] placeholder:text-[#86868b] focus:outline-none focus:border-[#0071e3]"
          />
        </div>
      </div>

      <select
        id={id}
        value={selectedId}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-[210px] border border-[#86868b]/60 bg-[#1d1d1f] px-5 py-2.5 text-[14px] text-[#f5f5f7] focus:outline-none focus:border-[#0071e3] cursor-pointer"
      >
        {filteredOptions.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name} ({p.team} · {p.position})
          </option>
        ))}
      </select>
    </div>
  );
}

export default function MatchupView({
  players,
  playerAId,
  playerBId,
  onChangePlayerA,
  onChangePlayerB,
  onSelectPlayer,
}: MatchupViewProps) {
  const playerA = players.find((p) => p.id === playerAId) ?? players[0];
  const playerB = players.find((p) => p.id === playerBId) ?? players[1] ?? players[0];

  const rows = buildComparisonRows(playerA, playerB);

  const handleSwap = () => {
    const prevA = playerA.id;
    const prevB = playerB.id;
    onChangePlayerA(prevB);
    onChangePlayerB(prevA);
  };

  return (
    <div className="animate-theater-view">
      {/* True Black Picker Bar */}
      <section className="bg-[#000000] py-14 sm:py-16 px-5 sm:px-10 border-b border-[#86868b]/25">
        <div className="max-w-[1280px] mx-auto">
          <p className="text-[12px] font-semibold text-[#b64400] mb-1.5">Head-to-Head</p>
          <div className="overflow-hidden mb-8">
            <h1 className="apple-display text-[40px] sm:text-[56px] leading-[1.07] tracking-[-0.28px] text-[#f5f5f7] animate-theater-text">
              Matchup Comparison
            </h1>
          </div>

          <div className="flex flex-col md:flex-row items-stretch md:items-end gap-4">
            <PlayerPicker
              id="select-player-a"
              label="Player A"
              players={players}
              selectedId={playerA.id}
              onChange={onChangePlayerA}
            />

            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap Player A and Player B"
              className="self-center rounded-full bg-[#0071e3] text-[#ffffff] px-5 py-2.5 text-[14px] hover:brightness-110 cursor-pointer transition-all inline-flex items-center gap-1.5 shrink-0 active:scale-[0.97]"
            >
              <ArrowLeftRight size={14} /> Swap
            </button>

            <PlayerPicker
              id="select-player-b"
              label="Player B"
              players={players}
              selectedId={playerB.id}
              onChange={onChangePlayerB}
            />
          </div>
        </div>
      </section>

      {/* Scroll-Revealed Charcoal Comparison Cards */}
      <section className="bg-[#000000] py-14 sm:py-20 px-5 sm:px-10">
        <div className="max-w-[1280px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[
            { side: 'A' as const, player: playerA },
            { side: 'B' as const, player: playerB },
          ].map(({ side, player }, cardIdx) => (
            <ScrollReveal key={`${side}-${player.id}`} delayMs={cardIdx * 90}>
              <SpotlightCard surface="charcoal" className="p-7 sm:p-9 h-full">
                <div className="flex items-center justify-between gap-4 pb-6 mb-7 border-b border-[#86868b]/25">
                  <div className="flex items-center gap-4">
                    <PlayerAvatar
                      mlbId={player.mlbId}
                      name={player.name}
                      headshotUrl={player.headshotUrl}
                      team={player.team}
                      teamId={player.teamId}
                      size="xl"
                    />
                    <div>
                      <div className="inline-flex items-center gap-1.5 text-[12px] text-[#86868b] tabular-nums">
                        <TeamLogo
                          team={player.team}
                          teamId={player.teamId}
                          size="xs"
                          surface="dark"
                        />
                        <span>
                          Side {side} · {player.team} · {player.position}
                          {player.jersey > 0 ? ` · #${player.jersey}` : ''}
                        </span>
                      </div>
                      <h2 className="apple-display text-[28px] leading-[1.14] tracking-[0.196px] text-[#f5f5f7] mt-0.5">
                        {player.name}
                      </h2>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectPlayer(player.id)}
                    className="inline-flex items-center gap-1 text-[15px] text-[#2997ff] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Profile <ArrowRight size={14} />
                  </button>
                </div>

                <div className="space-y-6">
                  {rows.map((row, idx) => {
                    const isA = side === 'A';
                    const myVal = isA ? row.valA : row.valB;
                    const otherVal = isA ? row.valB : row.valA;
                    const myPct = isA ? row.pctA : row.pctB;
                    const myDisplay = isA ? row.displayA : row.displayB;

                    const isLeader = row.lowerIsBetter ? myVal < otherVal : myVal > otherVal;
                    const isTie = myVal === otherVal;

                    return (
                      <div key={row.label}>
                        <div className="flex items-baseline justify-between gap-4 mb-2">
                          <span className="text-[14px] text-[#86868b]">{row.label}</span>
                          <div className="flex items-baseline gap-2.5">
                            {isLeader && !isTie && (
                              <span className="text-[12px] text-[#2997ff]">Leads</span>
                            )}
                            <span
                              className={`text-[18px] font-semibold tabular-nums ${
                                isLeader || isTie ? 'text-[#f5f5f7]' : 'text-[#86868b]'
                              }`}
                            >
                              {myDisplay}
                            </span>
                          </div>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[#333336] overflow-hidden">
                          <div
                            className={`h-full rounded-full animate-theater-bar ${
                              isLeader || isTie ? 'bg-[#0071e3]' : 'bg-[#86868b]/50'
                            }`}
                            style={{
                              width: `${Math.max(8, Math.round(myPct))}%`,
                              animationDelay: `${idx * 65}ms`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </SpotlightCard>
            </ScrollReveal>
          ))}
        </div>
      </section>
    </div>
  );
}
