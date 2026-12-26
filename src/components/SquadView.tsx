import { useMemo, useState } from 'react';
import { ArrowUpDown, Search, Sparkles, Check } from 'lucide-react';
import { Player, Position, SouthAmericanCountry, TeamTactics, YouthPlayer } from '../game/types';
import { formatCurrency } from '../game/engine';
import { calculatePlayerValuations, formatCompactEuro } from '../game/valuation';
import {
  FORMATION_OPTIONS,
  MENTALITY_OPTIONS,
  PRESSING_OPTIONS,
  TEMPO_OPTIONS,
  WIDTH_OPTIONS,
} from '../game/boardroom';
import { TacticalPitch } from './TacticalPitch';
import { YouthAcademyPanel } from './YouthAcademyPanel';

interface SquadViewProps {
  players: Player[];
  youthAcademy?: YouthPlayer[];
  academyLevel?: number;
  userCountry: SouthAmericanCountry;
  teamRating: number;
  wageBill: number;
  tactics?: TeamTactics;
  onChangeTactics?: (next: TeamTactics) => void;
  onToggleStarter: (playerId: string) => void;
  onSwapPlayers?: (idA: string, idB: string, slotA?: number, slotB?: number) => void;
  onChangePlayerPosition?: (playerId: string, nextPos: Position) => void;
  onAutoSelectXI: () => void;
  onQuickToggleListed?: (playerId: string) => void;
  onBoostPlayer: (playerId: string) => void;
  onManagePlayer: (playerId: string) => void;
  onResolveRebellion?: (playerId: string) => void;
  onScoutYouth?: () => void;
  onTrainYouth?: (youthId: string) => void;
  onPromoteYouth?: (youthId: string) => void;
  onReleaseYouth?: (youthId: string) => void;
  budget: number;
}

type SortKey = 'position' | 'overall' | 'potential' | 'reputation' | 'age' | 'salary' | 'goals';
const POSITION_ORDER: Record<Position, number> = { POR: 0, DEF: 1, MED: 2, DEL: 3 };
const BOOST_COST = 1_200_000;

export function SquadView({
  players,
  youthAcademy = [],
  academyLevel = 6,
  userCountry,
  teamRating,
  wageBill,
  tactics,
  onChangeTactics,
  onToggleStarter,
  onSwapPlayers,
  onChangePlayerPosition,
  onAutoSelectXI,
  onQuickToggleListed,
  onBoostPlayer,
  onManagePlayer,
  onResolveRebellion,
  onScoutYouth,
  onTrainYouth,
  onPromoteYouth,
  onReleaseYouth,
  budget,
}: SquadViewProps) {
  const [viewMode, setViewMode] = useState<'equipo' | 'cantera'>('equipo');
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('position');
  const [sortAsc, setSortAsc] = useState(true);
  const [showPitch, setShowPitch] = useState(true);

  const starters = useMemo(() => players.filter((p) => p.starter && !p.onLoan), [players]);
  const hasGKStarter = useMemo(() => starters.some((p) => p.position === 'POR'), [starters]);
  const loanedCount = useMemo(() => players.filter((p) => Boolean(p.onLoan)).length, [players]);
  const listedCount = useMemo(() => players.filter((p) => p.listedForTransfer).length, [players]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = players.filter((p) => {
      if (posFilter !== 'ALL' && p.position !== posFilter) return false;
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });

    return list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'position') {
        cmp = POSITION_ORDER[a.position] - POSITION_ORDER[b.position];
        if (cmp === 0) cmp = b.overall - a.overall;
      } else if (sortBy === 'overall') cmp = a.overall - b.overall;
      else if (sortBy === 'potential') cmp = a.potential - b.potential;
      else if (sortBy === 'reputation') cmp = a.reputation - b.reputation;
      else if (sortBy === 'age') cmp = a.age - b.age;
      else if (sortBy === 'salary') cmp = a.salary - b.salary;
      else if (sortBy === 'goals') cmp = a.goals - b.goals;
      return sortAsc ? cmp : -cmp;
    });
  }, [players, posFilter, search, sortBy, sortAsc]);

  const handleSort = (key: SortKey) => {
    if (sortBy === key) setSortAsc((prev) => !prev);
    else {
      setSortBy(key);
      setSortAsc(key === 'position' || key === 'age');
    }
  };

  const posCount = (pos: Position) => players.filter((p) => p.position === pos).length;

  const averageAge = useMemo(() => {
    if (players.length === 0) return '0';
    return (players.reduce((s, p) => s + p.age, 0) / players.length).toFixed(1);
  }, [players]);

  const overallColor = (ovr: number) => {
    if (ovr >= 82) return 'text-[#34D399]';
    if (ovr >= 75) return 'text-[#F0F4F8]';
    return 'text-[#94A3B8]';
  };

  const formColor = (form: Player['form']) => {
    if (form === 'Óptima') return 'text-[#34D399]';
    if (form === 'Baja') return 'text-[#F87171]';
    return 'text-[#94A3B8]';
  };

  const canSell = players.length > 12;

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-[#1E2B3A] pb-5">
        <div>
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#F0F4F8]">
            Plantilla del primer equipo
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#8B9CB0] tabular-nums">
            <span>{players.length} futbolistas</span>
            <span aria-hidden="true">·</span>
            <span>Edad media {averageAge}</span>
            <span aria-hidden="true">·</span>
            <span>
              Titulares:{' '}
              <strong className={starters.length === 11 ? 'text-[#34D399] font-medium' : 'text-[#F59E0B] font-medium'}>
                {starters.length}/11
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>Media XI: <strong className="text-[#F0F4F8] font-medium">{teamRating}</strong></span>
            {loanedCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#38BDF8]">{loanedCount} {loanedCount === 1 ? 'cedido' : 'cedidos'}</span>
              </>
            )}
            {listedCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#FBBF24]">{listedCount} {listedCount === 1 ? 'transferible' : 'transferibles'}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 rounded-lg border border-[#1E2B3A] bg-[#111923] p-1">
            <button
              type="button"
              onClick={() => setViewMode('equipo')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'equipo' ? 'bg-[#1D2B3A] text-[#F0F4F8]' : 'text-[#8B9CB0] hover:text-white'
              }`}
            >
              Primer equipo ({players.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cantera')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                viewMode === 'cantera' ? 'bg-[#10B981]/20 text-[#34D399]' : 'text-[#8B9CB0] hover:text-white'
              }`}
            >
              Cantera ({youthAcademy.length})
            </button>
          </div>
          {viewMode === 'equipo' && (
            <button
              type="button"
              onClick={onAutoSelectXI}
              className="inline-flex items-center gap-2 rounded-lg border border-[#28384B] bg-[#111923] px-4 py-2 text-sm font-medium text-[#E2E8F0] transition-colors hover:border-[#10B981]/60 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="h-4 w-4 text-[#10B981]" />
              Auto-elegir XI
            </button>
          )}
        </div>
      </div>

      {viewMode === 'cantera' && onScoutYouth && onTrainYouth && onPromoteYouth && onReleaseYouth ? (
        <YouthAcademyPanel
          prospects={youthAcademy}
          budget={budget}
          academyLevel={academyLevel}
          onScoutProspect={onScoutYouth}
          onTrainProspect={onTrainYouth}
          onPromoteProspect={onPromoteYouth}
          onReleaseProspect={onReleaseYouth}
        />
      ) : (
        <>

      {/* Inline Tactical Strip */}
      {tactics && onChangeTactics && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#1E2B3A] bg-[#111923] px-4 py-3">
            <div className="text-xs text-[#94A3B8]">
              Planteamiento: <strong className="font-mono text-[#F0F4F8]">{tactics.formation}</strong>
              {' · '}<strong className="text-[#34D399]">{tactics.mentality}</strong>
              {' · '}Presión <strong className="text-[#E2E8F0]">{tactics.pressing}</strong>
              {' · '}Ritmo <strong className="text-[#E2E8F0]">{tactics.tempo || 'Equilibrado'}</strong>
              {' · '}Amplitud <strong className="text-[#E2E8F0]">{tactics.width || 'Equilibrado'}</strong>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Formación plantilla"
                value={tactics.formation}
                onChange={(e) => onChangeTactics({ ...tactics, formation: e.target.value as TeamTactics['formation'] })}
                className="rounded-md border border-[#1E2B3A] bg-[#0D141D] px-2.5 py-1 text-xs font-mono text-[#F0F4F8] cursor-pointer"
              >
                {FORMATION_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
              <select
                aria-label="Mentalidad plantilla"
                value={tactics.mentality}
                onChange={(e) => onChangeTactics({ ...tactics, mentality: e.target.value as TeamTactics['mentality'] })}
                className="rounded-md border border-[#1E2B3A] bg-[#0D141D] px-2.5 py-1 text-xs text-[#F0F4F8] cursor-pointer"
              >
                {MENTALITY_OPTIONS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
              <select
                aria-label="Presión plantilla"
                value={tactics.pressing}
                onChange={(e) => onChangeTactics({ ...tactics, pressing: e.target.value as TeamTactics['pressing'] })}
                className="rounded-md border border-[#1E2B3A] bg-[#0D141D] px-2.5 py-1 text-xs text-[#F0F4F8] cursor-pointer"
              >
                {PRESSING_OPTIONS.map((p) => <option key={p} value={p}>Presión {p}</option>)}
              </select>
              <select
                aria-label="Ritmo de juego"
                value={tactics.tempo || 'Equilibrado'}
                onChange={(e) => onChangeTactics({ ...tactics, tempo: e.target.value as TeamTactics['tempo'] })}
                className="rounded-md border border-[#1E2B3A] bg-[#0D141D] px-2.5 py-1 text-xs text-[#F0F4F8] cursor-pointer"
              >
                {TEMPO_OPTIONS.map((t) => <option key={t} value={t}>Ritmo {t}</option>)}
              </select>
              <select
                aria-label="Amplitud ofensiva"
                value={tactics.width || 'Equilibrado'}
                onChange={(e) => onChangeTactics({ ...tactics, width: e.target.value as TeamTactics['width'] })}
                className="rounded-md border border-[#1E2B3A] bg-[#0D141D] px-2.5 py-1 text-xs text-[#F0F4F8] cursor-pointer"
              >
                {WIDTH_OPTIONS.map((w) => <option key={w} value={w}>Amplitud {w}</option>)}
              </select>
              <button
                type="button"
                onClick={() => setShowPitch((v) => !v)}
                className="rounded-md border border-[#28384B] bg-[#0D141D] px-2.5 py-1 text-xs font-medium text-[#CBD5E1] hover:border-[#10B981]/60 hover:text-white cursor-pointer"
              >
                {showPitch ? 'Ocultar pizarra' : 'Ver pizarra'}
              </button>
            </div>
          </div>

          {showPitch && onSwapPlayers && (
            <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-4">
              <TacticalPitch
                players={players}
                formation={tactics.formation}
                onSwapPlayers={onSwapPlayers}
                onChangePlayerPosition={onChangePlayerPosition}
              />
            </div>
          )}
        </div>
      )}

      {/* Invalid XI Warning */}
      {(starters.length !== 11 || !hasGKStarter) && (
        <div className="rounded-lg border border-[#D97706]/40 bg-[#D97706]/10 px-4 py-3 text-sm text-[#FBBF24]">
          {starters.length !== 11
            ? `Tienes ${starters.length} titulares seleccionados. Elige exactamente 11 jugadores para evitar penalización de media.`
            : 'No tienes portero (POR) titular. Penalización activa de -6 puntos de media.'}
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-[#111923] p-1 border border-[#1E2B3A]">
          {(['ALL', 'POR', 'DEF', 'MED', 'DEL'] as const).map((pos) => (
            <button
              key={pos}
              type="button"
              onClick={() => setPosFilter(pos)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                posFilter === pos
                  ? 'bg-[#1D2B3A] text-[#F0F4F8]'
                  : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
              }`}
            >
              {pos === 'ALL' ? `Todos (${players.length})` : `${pos} (${posCount(pos)})`}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar jugador..."
              className="w-full sm:w-56 rounded-lg border border-[#1E2B3A] bg-[#111923] py-2 pl-9 pr-3 text-sm text-[#F0F4F8] placeholder-[#64748B] focus:border-[#10B981]"
            />
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-[#1E2B3A] bg-[#111923] px-3 py-2 text-sm text-[#8B9CB0]">
            <ArrowUpDown className="h-3.5 w-3.5 shrink-0" />
            <select
              aria-label="Ordenar por"
              value={sortBy}
              onChange={(e) => {
                const val = e.target.value as SortKey;
                setSortBy(val);
                setSortAsc(val === 'position' || val === 'age');
              }}
              className="bg-transparent text-sm text-[#F0F4F8] focus:outline-none cursor-pointer"
            >
              <option className="bg-[#111923]" value="position">Posición</option>
              <option className="bg-[#111923]" value="overall">Media</option>
              <option className="bg-[#111923]" value="potential">Potencial</option>
              <option className="bg-[#111923]" value="reputation">Nombre / fama</option>
              <option className="bg-[#111923]" value="age">Edad</option>
              <option className="bg-[#111923]" value="salary">Salario</option>
              <option className="bg-[#111923]" value="goals">Goles</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-[#1E2B3A] bg-[#111923]">
        <table className="w-full min-w-[920px] text-left border-collapse">
          <thead>
            <tr className="border-b border-[#1E2B3A] text-xs font-medium text-[#7C8EA3]">
              <th className="py-3 pl-4 pr-2 w-24">Estado</th>
              <th className="py-3 px-3">Nombre</th>
              <th className="py-3 px-2 w-16">
                <button type="button" onClick={() => handleSort('position')} className="hover:text-white cursor-pointer">
                  Pos
                </button>
              </th>
              <th className="py-3 px-2 text-right w-16">
                <button type="button" onClick={() => handleSort('age')} className="hover:text-white cursor-pointer">
                  Edad
                </button>
              </th>
              <th className="py-3 px-2 text-right w-16">
                <button type="button" onClick={() => handleSort('overall')} className="hover:text-white cursor-pointer">
                  Med
                </button>
              </th>
              <th className="py-3 px-2 text-right w-16">
                <button type="button" onClick={() => handleSort('potential')} className="hover:text-white cursor-pointer">
                  Pot
                </button>
              </th>
              <th className="py-3 px-2 text-right w-20">
                <button type="button" onClick={() => handleSort('reputation')} className="hover:text-white cursor-pointer">
                  Nombre
                </button>
              </th>
              <th className="py-3 px-3 text-right w-28">
                <button type="button" onClick={() => handleSort('salary')} className="hover:text-white cursor-pointer">
                  Salario / j
                </button>
              </th>
              <th className="py-3 px-2 w-20">Forma</th>
              <th className="py-3 px-2 text-right w-16">
                <button type="button" onClick={() => handleSort('goals')} className="hover:text-white cursor-pointer">
                  Goles
                </button>
              </th>
              <th className="py-3 pl-2 pr-4 text-right w-60">Gestión</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1A2533]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-10 text-center text-sm text-[#8B9CB0]">
                  No se encontraron jugadores con ese filtro.
                </td>
              </tr>
            ) : (
              filtered.map((p) => {
                const val = calculatePlayerValuations({
                  overall: p.overall,
                  age: p.age,
                  potential: p.potential,
                  reputation: p.reputation,
                  position: p.position,
                  originCountry: userCountry,
                });
                const canBoost = !p.onLoan && p.overall < 94 && budget >= BOOST_COST;

                return (
                  <tr
                    key={p.id}
                    className={`transition-colors hover:bg-[#172230] ${
                      p.onLoan
                        ? 'opacity-75 bg-[#38BDF8]/[0.03]'
                        : p.starter
                        ? 'bg-[#10B981]/[0.04]'
                        : ''
                    }`}
                  >
                    <td className="py-3 pl-4 pr-2">
                      {p.onLoan ? (
                        <span className="inline-flex items-center rounded-md bg-[#38BDF8]/15 px-2.5 py-1 text-xs font-medium text-[#7DD3FC] whitespace-nowrap">
                          Cedido
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onToggleStarter(p.id)}
                          className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            p.starter
                              ? 'bg-[#10B981]/15 text-[#34D399] hover:bg-[#10B981]/25'
                              : 'bg-[#1A2533] text-[#8B9CB0] hover:text-[#E2E8F0]'
                          }`}
                        >
                          {p.starter && <Check className="h-3 w-3" />}
                          {p.starter ? 'Titular' : 'Suplente'}
                        </button>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium text-[#F0F4F8]">{p.name}</span>
                        {p.listedForTransfer && !p.onLoan && (
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-[#FBBF24]">
                            · Transferible
                          </span>
                        )}
                        {p.isYouthGraduate && (
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-[#38BDF8]">
                            · Canterano
                          </span>
                        )}
                        {(p.injuryRounds || 0) > 0 && (
                          <span className="text-[10px] font-semibold text-[#F87171]">
                            · Lesionado ({p.injuryRounds}j)
                          </span>
                        )}
                        {(p.suspendedRounds || 0) > 0 && (
                          <span className="text-[10px] font-semibold text-[#EF4444]">
                            · Sanción ({p.suspendedRounds}j)
                          </span>
                        )}
                        {(p.yellowCards || 0) > 0 && (p.suspendedRounds || 0) === 0 && (
                          <span className="text-[10px] font-mono text-[#FBBF24]">
                            · 🟨{p.yellowCards}
                          </span>
                        )}
                        {p.morale === 'Rebelde' && (
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-[#F97316]">
                            · REBELDE
                            {onResolveRebellion && (
                              <button
                                type="button"
                                onClick={() => onResolveRebellion(p.id)}
                                title={p.rebellionReason || 'Resolver conflicto salarial o promesa'}
                                className="rounded bg-[#F97316]/20 px-1.5 py-0.5 text-[9px] text-[#FDBA74] hover:bg-[#F97316]/35 cursor-pointer"
                              >
                                Calmar
                              </button>
                            )}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2">
                        <div className="h-1 w-14 overflow-hidden rounded-full bg-[#1E2B3A]" title={`Energía: ${p.stamina ?? 100}%`}>
                          <div
                            className={`h-full ${
                              (p.stamina ?? 100) >= 72
                                ? 'bg-[#10B981]'
                                : (p.stamina ?? 100) >= 50
                                ? 'bg-[#FBBF24]'
                                : 'bg-[#EF4444]'
                            }`}
                            style={{ width: `${Math.min(100, p.stamina ?? 100)}%` }}
                          />
                        </div>
                        <span className="font-mono text-[10px] text-[#7C8EA3] tabular-nums">
                          {p.stamina ?? 100}% energ.
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-[#6E8196] tabular-nums">
                        SA {formatCompactEuro(val.southAmerica)} · EU {formatCompactEuro(val.europe)}
                      </div>
                      <div className="font-mono text-[11px] text-[#8B9CB0] tabular-nums">
                        Cláus. <span className="text-[#CBD5E1]">{formatCompactEuro(p.releaseClause)}</span>
                        {' · '}
                        <span className={p.contractYears <= 1 ? 'text-[#FBBF24]' : ''}>
                          {p.contractYears} {p.contractYears === 1 ? 'año' : 'años'}
                        </span>
                        {p.onLoan && (
                          <>
                            {' · '}
                            <span className="text-[#7DD3FC]">
                              {p.onLoan.toClubName} ({p.onLoan.roundsLeft}j)
                            </span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-2 font-mono text-xs font-semibold text-[#C6D2E0]">
                      {onChangePlayerPosition && !p.onLoan ? (
                        <select
                          aria-label={`Posición de ${p.name}`}
                          value={p.position}
                          onChange={(e) => onChangePlayerPosition(p.id, e.target.value as Position)}
                          className="rounded border border-[#28384B] bg-[#0D141D] px-1.5 py-0.5 font-mono text-xs font-semibold text-[#E2E8F0] hover:border-[#10B981]/60 focus:border-[#10B981] cursor-pointer"
                        >
                          <option value="POR">POR</option>
                          <option value="DEF">DEF</option>
                          <option value="MED">MED</option>
                          <option value="DEL">DEL</option>
                        </select>
                      ) : (
                        p.position
                      )}
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-sm text-[#CBD5E1] tabular-nums">
                      {p.age}
                    </td>
                    <td className="py-3 px-2 text-right">
                      <span className={`font-display text-2xl font-bold leading-none tabular-nums ${overallColor(p.overall)}`}>
                        {p.overall}
                      </span>
                    </td>
                    <td className={`py-3 px-2 text-right font-mono text-sm tabular-nums ${p.potential - p.overall >= 5 ? 'text-[#34D399] font-semibold' : 'text-[#94A3B8]'}`}>
                      {p.potential}
                    </td>
                    <td className="py-3 px-2 text-right font-mono text-sm text-[#CBD5E1] tabular-nums">
                      {p.reputation}
                    </td>
                    <td className="py-3 px-3 text-right font-mono text-xs text-[#E2E8F0] tabular-nums">
                      {formatCurrency(p.salary)}
                    </td>
                    <td className={`py-3 px-2 text-xs font-medium ${formColor(p.form)}`}>
                      {p.form}
                    </td>
                    <td className="py-3 px-2 text-right">
                      <div className="font-mono text-sm text-[#CBD5E1] tabular-nums">{p.goals}</div>
                      {p.goals > 0 && (
                        <div className="font-mono text-[10px] text-[#64748B] tabular-nums whitespace-nowrap">
                          L{p.goalsLiga}·C{p.goalsCopa}·I{p.goalsInt}
                        </div>
                      )}
                    </td>
                    <td className="py-3 pl-2 pr-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onManagePlayer(p.id)}
                          title="Renovar, ceder, poner en transferible, cláusula o rescindir"
                          className="rounded-md border border-[#10B981]/40 bg-[#10B981]/10 px-2.5 py-1 text-xs font-medium text-[#34D399] hover:bg-[#10B981]/20 whitespace-nowrap cursor-pointer"
                        >
                          Gestionar
                        </button>
                        <button
                          type="button"
                          disabled={!canBoost}
                          onClick={() => onBoostPlayer(p.id)}
                          title={`Entrenar +1 media por ${formatCurrency(BOOST_COST)}`}
                          className="rounded-md border border-[#28384B] px-2 py-1 text-xs font-medium text-[#CBD5E1] hover:border-[#10B981]/60 hover:text-[#34D399] disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
                        >
                          +1 Med
                        </button>
                        {onQuickToggleListed && (
                          <button
                            type="button"
                            disabled={!canSell || Boolean(p.onLoan)}
                            onClick={() => onQuickToggleListed(p.id)}
                            title={
                              p.listedForTransfer
                                ? 'En lista de transferibles — las ofertas llegan orgánicamente jornada a jornada'
                                : 'Marcar como transferible para que los clubes lo observen en el mercado'
                            }
                            className={`rounded-md border px-2.5 py-1 text-xs font-medium disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer transition-colors ${
                              p.listedForTransfer
                                ? 'border-[#F59E0B]/70 bg-[#F59E0B]/15 text-[#FBBF24]'
                                : 'border-[#28384B] text-[#94A3B8] hover:border-[#F59E0B]/60 hover:text-[#FBBF24]'
                            }`}
                          >
                            {p.listedForTransfer ? 'En venta' : 'Transferible'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col gap-2 text-xs text-[#7C8EA3] sm:flex-row sm:items-center sm:justify-between">
        <span>
          «Gestionar» abre renovación, cláusula de rescisión, cesión, lista de transferibles y rescisión. Los cedidos solo cargan el % de salario no cubierto.
        </span>
        <span className="font-mono tabular-nums">
          Masa salarial: {formatCurrency(wageBill)} / jornada
        </span>
      </div>
        </>
      )}
    </section>
  );
}
