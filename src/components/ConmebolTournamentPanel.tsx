import { useMemo, useState } from 'react';
import { Calendar, Trophy } from 'lucide-react';
import {
  ALL_CONMEBOL_COUNTRIES,
  CONMEBOL_COUNTRY_NAMES,
  getCountryQuotas,
} from '../game/competitions';
import {
  ConmebolGroup,
  ConmebolSeason,
  TwoLegTie,
  buildConmebolSeason,
} from '../game/conmebolEngine';
import { InternationalTournament, LeagueRow } from '../game/types';
import { BracketMatch, KnockoutBracket } from './KnockoutBracket';

function toBracketMatch(t: TwoLegTie): BracketMatch {
  return {
    id: t.id,
    homeName: t.home.name,
    awayName: t.away.name,
    homeScore: t.played ? t.aggHome : '—',
    awayScore: t.played ? t.aggAway : '—',
    winner: t.played && t.winner ? (t.winner.id === t.home.id ? 'home' : 'away') : undefined,
    note: t.penalties ? `Pen. ${t.penalties}` : t.venue ? t.venue : undefined,
  };
}

interface ConmebolTournamentPanelProps {
  cup: InternationalTournament;
  allStandings: Record<string, LeagueRow[]>;
  conmebolSeason?: ConmebolSeason;
  currentRound?: number;
  userClubName?: string;
}

type LibPhaseTab = 'previas' | 'grupos' | 'ko' | 'cupos';
type SudPhaseTab = 'nacional' | 'grupos' | 'playoffs' | 'ko' | 'cupos';

function TieCard({
  tie,
  accent,
  userClubName,
}: {
  tie: TwoLegTie;
  accent: 'gold' | 'sky';
  userClubName?: string;
}) {
  const winClass = accent === 'gold' ? 'text-[#FBBF24] font-semibold' : 'text-[#38BDF8] font-semibold';
  const homeWon = tie.played && tie.winner?.id === tie.home.id;
  const awayWon = tie.played && tie.winner?.id === tie.away.id;
  const isUserHome = userClubName && tie.home.name === userClubName;
  const isUserAway = userClubName && tie.away.name === userClubName;

  return (
    <div className="rounded-lg border border-[#1E2B3A] bg-[#111923] p-3.5 space-y-2">
      <div className="flex items-center justify-between gap-2 text-[11px] text-[#7C8EA3]">
        <span className="truncate">{tie.label}</span>
        {tie.singleMatch ? (
          <span className="shrink-0">Partido único</span>
        ) : (
          <span className="shrink-0">Ida y vuelta</span>
        )}
      </div>

      <div className="space-y-1.5 text-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 truncate">
            <span className={homeWon ? winClass : isUserHome ? 'text-[#34D399] font-medium' : 'text-[#E2E8F0]'}>
              {tie.home.name}
            </span>
            <span className="ml-1.5 text-[10px] text-[#64748B]">
              {CONMEBOL_COUNTRY_NAMES[tie.home.country]}
            </span>
          </div>
          <div className="flex items-center gap-2 font-mono text-xs tabular-nums shrink-0">
            {tie.played && !tie.singleMatch && (
              <span className="text-[#64748B]">
                ({tie.leg1Home}-{tie.leg2Away})
              </span>
            )}
            <span className="text-sm font-semibold text-[#F0F4F8] w-4 text-right">
              {tie.played ? tie.aggHome : '—'}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 truncate">
            <span className={awayWon ? winClass : isUserAway ? 'text-[#34D399] font-medium' : 'text-[#E2E8F0]'}>
              {tie.away.name}
            </span>
            <span className="ml-1.5 text-[10px] text-[#64748B]">
              {CONMEBOL_COUNTRY_NAMES[tie.away.country]}
            </span>
          </div>
          <div className="flex items-center gap-2 font-mono text-xs tabular-nums shrink-0">
            {tie.played && !tie.singleMatch && (
              <span className="text-[#64748B]">
                ({tie.leg1Away}-{tie.leg2Home})
              </span>
            )}
            <span className="text-sm font-semibold text-[#F0F4F8] w-4 text-right">
              {tie.played ? tie.aggAway : '—'}
            </span>
          </div>
        </div>
      </div>

      {tie.venue && (
        <div className="text-[11px] text-[#64748B] truncate">{tie.venue}</div>
      )}

      {tie.played && tie.winner && (
        <div className="pt-2 border-t border-[#1A2533] flex items-center justify-between text-[11px]">
          <span className="text-[#7C8EA3] truncate">
            Avanza: <strong className={winClass}>{tie.winner.name}</strong>
          </span>
          {tie.penalties && (
            <span className="font-mono text-[#CBD5E1] shrink-0">Pen. {tie.penalties}</span>
          )}
        </div>
      )}
    </div>
  );
}

function GroupCard({
  group,
  isLib,
  userClubName,
}: {
  group: ConmebolGroup;
  isLib: boolean;
  userClubName?: string;
}) {
  return (
    <div className="rounded-lg border border-[#1E2B3A] bg-[#111923] overflow-hidden">
      <div className="flex items-center justify-between border-b border-[#1E2B3A] bg-[#0D141D] px-3.5 py-2">
        <span className="font-display text-lg font-bold text-[#F0F4F8]">
          Grupo {group.letter}
        </span>
        <span className="text-[11px] text-[#64748B]">
          {group.played ? '6 PJ · Finalizado' : 'Pendiente'}
        </span>
      </div>
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-[#1A2533] text-[10px] text-[#64748B]">
            <th className="py-1.5 pl-3 pr-1">#</th>
            <th className="py-1.5 px-1">Club</th>
            <th className="py-1.5 px-1 text-right">PJ</th>
            <th className="py-1.5 px-1 text-right">DG</th>
            <th className="py-1.5 pl-1 pr-3 text-right">Pts</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#1A2533]">
          {group.rows.map((r, i) => {
            const gd = r.gf - r.ga;
            const zoneColor = isLib
              ? i <= 1
                ? 'text-[#FBBF24]'
                : i === 2
                ? 'text-[#38BDF8]'
                : 'text-[#64748B]'
              : i === 0
              ? 'text-[#34D399]'
              : i === 1
              ? 'text-[#38BDF8]'
              : 'text-[#64748B]';
            const isUser = userClubName && r.club.name === userClubName;
            return (
              <tr key={r.club.id} className={isUser ? 'bg-[#10B981]/12' : ''}>
                <td className={`py-2 pl-3 pr-1 font-mono tabular-nums ${zoneColor}`}>{i + 1}</td>
                <td className="py-2 px-1">
                  <div className={`truncate max-w-[160px] ${isUser ? 'font-semibold text-[#34D399]' : 'text-[#E2E8F0]'}`}>
                    {r.club.name}
                  </div>
                  <div className="text-[10px] text-[#64748B] truncate">
                    {CONMEBOL_COUNTRY_NAMES[r.club.country]}
                    {r.club.originNote && r.club.originNote !== 'Directo Grupos' ? ` · ${r.club.originNote}` : ''}
                  </div>
                </td>
                <td className="py-2 px-1 text-right font-mono tabular-nums text-[#94A3B8]">{r.played}</td>
                <td className="py-2 px-1 text-right font-mono tabular-nums text-[#94A3B8]">
                  {gd > 0 ? `+${gd}` : gd}
                </td>
                <td className="py-2 pl-1 pr-3 text-right font-mono font-semibold tabular-nums text-[#F0F4F8]">
                  {r.points}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function ConmebolTournamentPanel({
  cup,
  allStandings,
  conmebolSeason,
  currentRound = 1,
  userClubName,
}: ConmebolTournamentPanelProps) {
  const seasonData = useMemo(
    () => conmebolSeason || buildConmebolSeason(allStandings),
    [conmebolSeason, allStandings]
  );
  const [libTab, setLibTab] = useState<LibPhaseTab>('previas');
  const [sudTab, setSudTab] = useState<SudPhaseTab>('nacional');

  const isLib = cup === 'libertadores';
  const accent: 'gold' | 'sky' = isLib ? 'gold' : 'sky';

  const summaryLine = useMemo(
    () =>
      isLib
        ? '47 equipos totales · 45 cupos directos + 2 campeones vigentes · 32 en Fase de Grupos'
        : '56 equipos totales · 44 cupos directos + 4 Fase 3 Lib. + 8 terceros Lib.',
    [isLib]
  );

  const stageStatus = useMemo(() => {
    if (isLib) {
      if (seasonData.libFinal?.played) return `Finalizado · Campeón: ${seasonData.libFinal.winner?.name}`;
      if (seasonData.libGroups.length === 8) return 'Fase de grupos concluida · En eliminatorias (J14)';
      if (seasonData.libPhase3Ties.length === 4) return 'Fase 3 concluida · Grupos se juegan en J10';
      if (seasonData.libPhase2Ties.length === 8) return 'Fase 2 concluida · Fase 3 se juega en J6';
      if (seasonData.libPhase1Ties.every((t) => t.played)) return 'Fase 1 concluida · Fase 2 se juega en J4';
      return 'Fase 1 en curso · Avanza automáticamente con el calendario (J2)';
    }
    if (seasonData.sudFinal?.played) return `Finalizado · Campeón: ${seasonData.sudFinal.winner?.name}`;
    if (seasonData.sudGroups.length === 8) return 'Fase de grupos concluida · Play-offs y KO en J14';
    if (seasonData.sudNationalTies.every((t) => t.played)) return 'Fase Nacional concluida · Grupos en J10';
    return 'Fase Nacional en curso · Avanza automáticamente con el calendario (J2)';
  }, [isLib, seasonData]);

  return (
    <div className="space-y-5">
      {/* Header Summary (Auto-synced to calendar, NO manual simulate) */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between rounded-xl border border-[#1E2B3A] bg-gradient-to-r from-[#0D141D] to-[#111C28] p-4">
        <div>
          <h3 className="font-display text-2xl font-bold text-[#F0F4F8] flex items-center gap-2">
            <Trophy className={`h-4 w-4 ${isLib ? 'text-[#FBBF24]' : 'text-[#38BDF8]'}`} />
            {isLib ? 'Copa Libertadores' : 'Copa Sudamericana'}
          </h3>
          <p className="text-xs text-[#8B9CB0] mt-0.5 tabular-nums">{summaryLine}</p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-lg border border-[#28384B] bg-[#0B1117] px-3 py-2 text-[11px] text-[#CBD5E1] shrink-0">
          <Calendar className="h-3.5 w-3.5 text-[#34D399]" />
          <span>
            J{currentRound} · {stageStatus}
          </span>
        </div>
      </div>

      {/* Phase Navigation */}
      <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-[#1E2B3A] bg-[#111923] p-1 w-fit max-w-full">
        {isLib ? (
          <>
            {(
              [
                { id: 'previas', label: 'Fases previas (F1–F3)' },
                { id: 'grupos', label: 'Fase de grupos (32)' },
                { id: 'ko', label: 'Eliminatorias y Final' },
                { id: 'cupos', label: 'Cupos (10 países)' },
              ] as Array<{ id: LibPhaseTab; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setLibTab(t.id)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  libTab === t.id ? 'bg-[#F59E0B]/20 text-[#FBBF24]' : 'text-[#8B9CB0] hover:text-[#F0F4F8]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </>
        ) : (
          <>
            {(
              [
                { id: 'nacional', label: 'Fase Nacional (32)' },
                { id: 'grupos', label: 'Fase de grupos (32)' },
                { id: 'playoffs', label: 'Play-offs 8vos (16)' },
                { id: 'ko', label: 'Eliminatorias y Final' },
                { id: 'cupos', label: 'Cupos (10 países)' },
              ] as Array<{ id: SudPhaseTab; label: string }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSudTab(t.id)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  sudTab === t.id ? 'bg-[#0EA5E9]/20 text-[#38BDF8]' : 'text-[#8B9CB0] hover:text-[#F0F4F8]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </>
        )}
      </div>

      {/* ===== CUPOS TAB (10 ASSOCIATIONS) ===== */}
      {((isLib && libTab === 'cupos') || (!isLib && sudTab === 'cupos')) && (
        <div className="space-y-3">
          <div className="overflow-x-auto rounded-xl border border-[#1E2B3A] bg-[#111923]">
            <table className="w-full min-w-[680px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#1E2B3A] text-[#7C8EA3]">
                  <th className="py-3 pl-4 pr-2">País</th>
                  <th className="py-3 px-2 text-right">Lib. Total</th>
                  <th className="py-3 px-2">Distribución Libertadores</th>
                  <th className="py-3 px-2 text-right">Sud. Total</th>
                  <th className="py-3 pl-2 pr-4">Distribución Sudamericana</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2533] tabular-nums">
                {ALL_CONMEBOL_COUNTRIES.map((code) => {
                  const q = getCountryQuotas(code);
                  const libDesc = [
                    `${q.libGroups} Grupos`,
                    q.libPhase2 > 0 ? `${q.libPhase2} Fase 2` : null,
                    q.libPhase1 > 0 ? `${q.libPhase1} Fase 1` : null,
                  ].filter(Boolean).join(' / ');
                  const sudDesc = q.sudGroups > 0 ? `${q.sudGroups} Grupos` : `${q.sudPrelim} Fase Preliminar`;
                  return (
                    <tr key={code} className="hover:bg-[#172230]">
                      <td className="py-2.5 pl-4 pr-2 font-medium text-[#E2E8F0]">
                        {CONMEBOL_COUNTRY_NAMES[code]}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold text-[#FBBF24]">
                        {q.libTotal}
                      </td>
                      <td className="py-2.5 px-2 text-[#94A3B8]">{libDesc}</td>
                      <td className="py-2.5 px-2 text-right font-mono font-semibold text-[#38BDF8]">
                        {q.sudamericana}
                      </td>
                      <td className="py-2.5 pl-2 pr-4 text-[#94A3B8]">{sudDesc}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-[#1E2B3A] bg-[#0D141D] font-semibold tabular-nums">
                  <td className="py-3 pl-4 pr-2 text-[#F0F4F8]">Total directos + extras</td>
                  <td className="py-3 px-2 text-right font-mono text-[#FBBF24]">45 + 2 = 47</td>
                  <td className="py-3 px-2 text-[#7C8EA3] font-normal">
                    + Campeón Lib. ({seasonData.libReigningChamp.name}) y Sud. ({seasonData.sudReigningChamp.name})
                  </td>
                  <td className="py-3 px-2 text-right font-mono text-[#38BDF8]">44 + 12 = 56</td>
                  <td className="py-3 pl-2 pr-4 text-[#7C8EA3] font-normal">
                    + 4 perd. F3 Lib. y 8 terceros Grupos Lib.
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="text-xs text-[#7C8EA3]">
            Los 10 países de CONMEBOL están representados (incluyendo Bolivia, Colombia y Ecuador). El gol de visitante no desempata llaves: igualdad global va directo a penales.
          </p>
        </div>
      )}

      {/* ===== LIBERTADORES: FASES PREVIAS ===== */}
      {isLib && libTab === 'previas' && (
        <div className="space-y-6">
          {/* Fase 1 */}
          <div className="space-y-3">
            <div>
              <h4 className="font-display text-xl font-bold text-[#F0F4F8]">
                Fase 1 · 6 equipos (BO, EC, PY, PE, UY, VE)
              </h4>
              <p className="text-xs text-[#7C8EA3]">3 llaves de ida y vuelta (se resuelve automáticamente en la Jornada 2).</p>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {seasonData.libPhase1Ties.map((tie) => (
                <TieCard key={tie.id} tie={tie} accent={accent} userClubName={userClubName} />
              ))}
            </div>
          </div>

          {/* Fase 2 */}
          <div className="space-y-3">
            <div>
              <h4 className="font-display text-xl font-bold text-[#F0F4F8]">
                Fase 2 · 16 equipos (3 ganadores F1 + 13 preclasificados)
              </h4>
              <p className="text-xs text-[#7C8EA3]">
                Preclasificados: 2 BR, 2 CL, 2 CO y 1 de AR, BO, EC, PY, PE, UY y VE. Se juega en la Jornada 4.
              </p>
            </div>
            {seasonData.libPhase2Ties.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
                {seasonData.libPhase2Ties.map((tie) => (
                  <TieCard key={tie.id} tie={tie} accent={accent} userClubName={userClubName} />
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-[#1E2B3A] bg-[#0D141D] p-4 text-xs text-[#7C8EA3]">
                Se sorteará automáticamente al completar la Fase 1 (Jornada 4). Preclasificados:{' '}
                {seasonData.libPhase2PreSeeds.map((c) => c.name).join(', ')}.
              </div>
            )}
          </div>

          {/* Fase 3 */}
          <div className="space-y-3">
            <div>
              <h4 className="font-display text-xl font-bold text-[#F0F4F8]">
                Fase 3 · 8 equipos (4 llaves decisivas)
              </h4>
              <p className="text-xs text-[#7C8EA3]">
                Los 4 ganadores entran a Grupos de Libertadores y los 4 perdedores pasan a Sudamericana (Jornada 6).
              </p>
            </div>
            {seasonData.libPhase3Ties.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
                {seasonData.libPhase3Ties.map((tie) => (
                  <TieCard key={tie.id} tie={tie} accent={accent} userClubName={userClubName} />
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-[#1E2B3A] bg-[#0D141D] p-4 text-xs text-[#7C8EA3]">
                Se disputará automáticamente en la Jornada 6 tras finalizar la Fase 2.
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===== SUDAMERICANA: FASE NACIONAL (32) ===== */}
      {!isLib && sudTab === 'nacional' && (
        <div className="space-y-4">
          <div>
            <h4 className="font-display text-xl font-bold text-[#F0F4F8]">
              Fase Nacional · 32 equipos (16 llaves intrapaís a partido único)
            </h4>
            <p className="text-xs text-[#7C8EA3]">
              Los 4 representantes de CL, CO, PE, BO, EC, PY, UY y VE se miden entre sí. Se resuelve automáticamente en la Jornada 2.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
            {seasonData.sudNationalTies.map((tie) => (
              <TieCard key={tie.id} tie={tie} accent={accent} userClubName={userClubName} />
            ))}
          </div>
        </div>
      )}

      {/* ===== FASE DE GRUPOS (A–H · 32 EQUIPOS) ===== */}
      {isLib && libTab === 'grupos' && (
        <div className="space-y-4">
          <div className="text-xs text-[#8B9CB0]">
            8 grupos de 4 (28 directos + 4 gan. Fase 3) ·{' '}
            <span className="text-[#FBBF24]">1.º–2.º Octavos Lib.</span> ·{' '}
            <span className="text-[#38BDF8]">3.º Play-off Sudamericana</span> · Se completa en la Jornada 10.
          </div>
          {seasonData.libGroups.length === 8 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {seasonData.libGroups.map((g) => (
                <GroupCard key={g.letter} group={g} isLib userClubName={userClubName} />
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-[#1E2B3A] bg-[#0D141D] p-6 text-center text-xs text-[#8B9CB0]">
              Avanza en el calendario con tu equipo: la Fase de Grupos se sorteará y resolverá automáticamente en la Jornada 10.
            </div>
          )}
        </div>
      )}

      {!isLib && sudTab === 'grupos' && (
        <div className="space-y-4">
          <div className="text-xs text-[#8B9CB0]">
            8 grupos de 4 (6 BR + 6 AR + 16 Fase Nac. + 4 perd. F3 Lib.) ·{' '}
            <span className="text-[#34D399]">1.º Octavos directo</span> ·{' '}
            <span className="text-[#38BDF8]">2.º Play-off vs 3.º Lib.</span> · Se completa en la Jornada 10.
          </div>
          {seasonData.sudGroups.length === 8 ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {seasonData.sudGroups.map((g) => (
                <GroupCard key={g.letter} group={g} isLib={false} userClubName={userClubName} />
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-[#1E2B3A] bg-[#0D141D] p-6 text-center text-xs text-[#8B9CB0]">
              Avanza en el calendario con tu equipo: los grupos de Sudamericana se disputan automáticamente en la Jornada 10.
            </div>
          )}
        </div>
      )}

      {/* ===== SUDAMERICANA: PLAY-OFFS DE OCTAVOS (2.º SUD vs 3.º LIB) ===== */}
      {!isLib && sudTab === 'playoffs' && (
        <div className="space-y-4">
          <div>
            <h4 className="font-display text-xl font-bold text-[#F0F4F8]">
              Play-offs de Octavos · 8 segundos de Sudamericana vs 8 terceros de Libertadores
            </h4>
            <p className="text-xs text-[#7C8EA3]">Llaves de ida y vuelta disputadas automáticamente tras la fase de grupos (Jornada 14).</p>
          </div>
          {seasonData.sudPlayoffTies.length === 8 ? (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
              {seasonData.sudPlayoffTies.map((tie) => (
                <TieCard key={tie.id} tie={tie} accent="sky" userClubName={userClubName} />
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-[#1E2B3A] bg-[#0D141D] p-6 text-center text-xs text-[#8B9CB0]">
              Los play-offs se generan automáticamente cuando finalizan ambas fases de grupos (Jornada 14).
            </div>
          )}
        </div>
      )}

      {/* ===== ELIMINATORIAS Y FINAL ÚNICA EN SEDE NEUTRAL ===== */}
      {isLib && libTab === 'ko' && (
        <div className="space-y-5">
          <p className="text-xs text-[#8B9CB0]">
            Octavos, Cuartos y Semis ida y vuelta (sin gol de visitante). Sede Final: <strong className="text-[#F0F4F8]">{seasonData.libFinalVenue}</strong> · Avanza automáticamente en el calendario (J14).
          </p>

          {seasonData.libFinal ? (
            <>
              <div className="rounded-xl border border-[#1E2B3A] bg-[#0D141D] p-4">
                <KnockoutBracket
                  title="Llave · Copa Libertadores"
                  accent="gold"
                  r16={seasonData.libR16.map(toBracketMatch)}
                  qf={seasonData.libQF.map(toBracketMatch)}
                  sf={seasonData.libSF.map(toBracketMatch)}
                  finalMatch={toBracketMatch(seasonData.libFinal)}
                  championName={seasonData.libFinal.winner?.name}
                  userClubName={userClubName}
                />
              </div>

              <div className="rounded-xl border border-[#F59E0B]/40 bg-[#111923] p-5">
                <div className="text-xs font-medium text-[#FBBF24] mb-2">
                  Final única · {seasonData.libFinalVenue}
                </div>
                <TieCard tie={seasonData.libFinal} accent="gold" userClubName={userClubName} />
                {seasonData.libFinal.winner && (
                  <p className="mt-3 text-sm text-[#E2E8F0]">
                    Campeón de la Copa Libertadores:{' '}
                    <strong className="text-[#FBBF24]">{seasonData.libFinal.winner.name}</strong>
                    <span className="text-xs text-[#7C8EA3] ml-2">
                      (Clasifica directo a Fase de Grupos del próximo año)
                    </span>
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="font-display text-lg font-bold text-[#F0F4F8]">Semifinales</h4>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {seasonData.libSF.map((t) => <TieCard key={t.id} tie={t} accent="gold" userClubName={userClubName} />)}
                </div>
              </div>
              <div className="space-y-2">
                <h4 className="font-display text-lg font-bold text-[#F0F4F8]">Cuartos de final</h4>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
                  {seasonData.libQF.map((t) => <TieCard key={t.id} tie={t} accent="gold" userClubName={userClubName} />)}
                </div>
              </div>
              <div className="space-y-2">
                <h4 className="font-display text-lg font-bold text-[#F0F4F8]">Octavos de final</h4>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
                  {seasonData.libR16.map((t) => <TieCard key={t.id} tie={t} accent="gold" userClubName={userClubName} />)}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-lg border border-[#1E2B3A] bg-[#0D141D] p-6 text-center text-xs text-[#8B9CB0]">
              El cuadro eliminatorio se disputará automáticamente al avanzar a la Jornada 14.
            </div>
          )}
        </div>
      )}

      {!isLib && sudTab === 'ko' && (
        <div className="space-y-5">
          <p className="text-xs text-[#8B9CB0]">
            Octavos, Cuartos y Semis ida y vuelta (sin gol de visitante). Sede Final: <strong className="text-[#F0F4F8]">{seasonData.sudFinalVenue}</strong> · Avanza automáticamente en el calendario (J14).
          </p>

          {seasonData.sudFinal ? (
            <>
              <div className="rounded-xl border border-[#1E2B3A] bg-[#0D141D] p-4">
                <KnockoutBracket
                  title="Llave · Copa Sudamericana"
                  accent="sky"
                  r16={seasonData.sudR16.map(toBracketMatch)}
                  qf={seasonData.sudQF.map(toBracketMatch)}
                  sf={seasonData.sudSF.map(toBracketMatch)}
                  finalMatch={toBracketMatch(seasonData.sudFinal)}
                  championName={seasonData.sudFinal.winner?.name}
                  userClubName={userClubName}
                />
              </div>

              <div className="rounded-xl border border-[#0EA5E9]/40 bg-[#111923] p-5">
                <div className="text-xs font-medium text-[#38BDF8] mb-2">
                  Final única · {seasonData.sudFinalVenue}
                </div>
                <TieCard tie={seasonData.sudFinal} accent="sky" userClubName={userClubName} />
                {seasonData.sudFinal.winner && (
                  <p className="mt-3 text-sm text-[#E2E8F0]">
                    Campeón de la Copa Sudamericana:{' '}
                    <strong className="text-[#38BDF8]">{seasonData.sudFinal.winner.name}</strong>
                    <span className="text-xs text-[#7C8EA3] ml-2">
                      (Clasifica directo a Fase de Grupos de la próxima Copa Libertadores)
                    </span>
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="font-display text-lg font-bold text-[#F0F4F8]">Semifinales</h4>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {seasonData.sudSF.map((t) => <TieCard key={t.id} tie={t} accent="sky" userClubName={userClubName} />)}
                </div>
              </div>
              <div className="space-y-2">
                <h4 className="font-display text-lg font-bold text-[#F0F4F8]">Cuartos de final</h4>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
                  {seasonData.sudQF.map((t) => <TieCard key={t.id} tie={t} accent="sky" userClubName={userClubName} />)}
                </div>
              </div>
              <div className="space-y-2">
                <h4 className="font-display text-lg font-bold text-[#F0F4F8]">Octavos de final</h4>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
                  {seasonData.sudR16.map((t) => <TieCard key={t.id} tie={t} accent="sky" userClubName={userClubName} />)}
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-lg border border-[#1E2B3A] bg-[#0D141D] p-6 text-center text-xs text-[#8B9CB0]">
              El cuadro eliminatorio se disputará automáticamente al avanzar a la Jornada 14.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
