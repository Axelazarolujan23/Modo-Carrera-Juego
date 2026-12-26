import { useMemo, useState } from 'react';
import { CalendarDays, FastForward, Play, Globe, Clock, RotateCcw } from 'lucide-react';
import { ScheduleFixture } from '../game/types';
import {
  formatDateEs,
  formatShortDateEs,
  getTransferWindowStatus,
} from '../game/calendar';
import { getCalendarSpecialEvent } from '../game/worldExtras';
import { getFifaWindowStatus } from '../game/nationalTeams';

interface CalendarViewProps {
  clubName: string;
  season: number;
  currentDate: string;
  round: number;
  maxRounds: number;
  seasonFinished: boolean;
  schedule: ScheduleFixture[];
  clubOveralls: Record<string, number>;
  onGoToNextMatch: () => void;
  onSimulateToRound: (targetRound: number) => void;
  onSimulateToWindowEnd: () => void;
  onSimulateDays: (days: number) => void;
  onStartNewSeason: () => void;
}

export function CalendarView({
  clubName,
  season,
  currentDate,
  round,
  maxRounds,
  seasonFinished,
  schedule,
  clubOveralls,
  onGoToNextMatch,
  onSimulateToRound,
  onSimulateToWindowEnd,
  onSimulateDays,
  onStartNewSeason,
}: CalendarViewProps) {
  const [targetRound, setTargetRound] = useState<number>(Math.min(maxRounds, round + 2));

  const saWindow = useMemo(() => getTransferWindowStatus(currentDate, 'sudamerica'), [currentDate]);
  const euWindow = useMemo(() => getTransferWindowStatus(currentDate, 'europa'), [currentDate]);
  const holidayEvent = useMemo(() => getCalendarSpecialEvent(currentDate), [currentDate]);
  const fifaWin = useMemo(() => getFifaWindowStatus(currentDate), [currentDate]);

  const effectiveTarget = Math.max(round, Math.min(maxRounds, targetRound));
  const futureFixtures = useMemo(
    () => schedule.filter((f) => !f.played && f.round >= round),
    [schedule, round]
  );

  const compColor = (comp: ScheduleFixture['competition']) =>
    comp === 'copa_internacional'
      ? 'text-[#FBBF24]'
      : comp === 'copa_nacional'
      ? 'text-[#34D399]'
      : 'text-[#94A3B8]';

  const outcomeStyle = (o?: 'V' | 'E' | 'D') =>
    o === 'V'
      ? 'text-[#34D399]'
      : o === 'E'
      ? 'text-[#FBBF24]'
      : o === 'D'
      ? 'text-[#F87171]'
      : 'text-[#64748B]';

  const anyWindowOpen = saWindow.isOpen || euWindow.isOpen;

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-[#1E2B3A] pb-5">
        <div>
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#F0F4F8]">
            Calendario y simulación
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#8B9CB0] tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-[#F0F4F8] font-medium">
              <CalendarDays className="h-4 w-4 text-[#10B981]" />
              {formatDateEs(currentDate)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{clubName}</span>
            <span aria-hidden="true">·</span>
            <span>Temporada {season} · J{round}/{maxRounds}</span>
          </div>
          {(holidayEvent || fifaWin) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {holidayEvent && (
                <div className="rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-1.5 text-xs text-[#FCD34D]">
                  <strong>{holidayEvent.title}:</strong> {holidayEvent.detail}
                </div>
              )}
              {fifaWin && (
                <div className="rounded-lg border border-[#3B82F6]/45 bg-[#3B82F6]/10 px-3 py-1.5 text-xs text-[#93C5FD]">
                  <strong>Fecha FIFA activa:</strong> {fifaWin.label} ({fifaWin.daysLeft}d rest.)
                </div>
              )}
            </div>
          )}
        </div>

        {seasonFinished ? (
          <button
            type="button"
            onClick={onStartNewSeason}
            className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-5 py-2.5 text-sm font-semibold text-[#062118] hover:bg-[#34D399] transition-colors cursor-pointer shrink-0"
          >
            <RotateCcw className="h-4 w-4" />
            Comenzar Temporada {season + 1}
          </button>
        ) : (
          <button
            type="button"
            onClick={onGoToNextMatch}
            className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-5 py-2.5 text-sm font-semibold text-[#062118] hover:bg-[#34D399] transition-colors cursor-pointer shrink-0"
          >
            <Play className="h-4 w-4 fill-current" />
            Ir al siguiente partido (J{round})
          </button>
        )}
      </div>

      {/* Dual Real Transfer Windows Status */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className={`rounded-xl border p-4 ${saWindow.isOpen ? 'border-[#10B981]/40 bg-[#10B981]/[0.06]' : 'border-[#1E2B3A] bg-[#111923]'}`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#8B9CB0]">
                <Globe className="h-3.5 w-3.5 text-[#34D399]" />
                Mercado Sudamérica (USD $)
              </div>
              <div className="mt-1 font-display text-2xl font-bold text-[#F0F4F8]">
                {saWindow.windowName}
              </div>
            </div>
            <span className={`font-mono text-xs font-semibold tabular-nums ${saWindow.isOpen ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
              {saWindow.isOpen ? `ABIERTO · ${saWindow.daysLeft}d` : 'CERRADO'}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[#8B9CB0] tabular-nums">
            {saWindow.isOpen
              ? `Cierra el ${formatDateEs(saWindow.closeDate)} (pretemporada: ene–mar, ~10 sem · clausura: jul–ago).`
              : `Próxima apertura: ${formatDateEs(saWindow.nextOpenDate)} (en ${saWindow.daysUntilNextOpen} días).`}
          </p>
        </div>

        <div className={`rounded-xl border p-4 ${euWindow.isOpen ? 'border-[#F59E0B]/45 bg-[#F59E0B]/[0.06]' : 'border-[#1E2B3A] bg-[#111923]'}`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#8B9CB0]">
                <Globe className="h-3.5 w-3.5 text-[#FBBF24]" />
                Mercado Europa (EUR €)
              </div>
              <div className="mt-1 font-display text-2xl font-bold text-[#F0F4F8]">
                {euWindow.windowName}
              </div>
            </div>
            <span className={`font-mono text-xs font-semibold tabular-nums ${euWindow.isOpen ? 'text-[#FBBF24]' : 'text-[#F87171]'}`}>
              {euWindow.isOpen ? `ABIERTO · ${euWindow.daysLeft}d` : 'CERRADO'}
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[#8B9CB0] tabular-nums">
            {euWindow.isOpen
              ? `Cierra el ${formatDateEs(euWindow.closeDate)} (invierno: 1 ene–1 feb, 31 días · verano: 1 jul–1 sep).`
              : `Próxima apertura: ${formatDateEs(euWindow.nextOpenDate)} (en ${euWindow.daysUntilNextOpen} días).`}
          </p>
        </div>
      </div>

      {/* FIFA Window Rule Reference */}
      <div className="rounded-lg border border-[#1E2B3A] bg-[#0D141D] px-4 py-2.5 text-xs text-[#8B9CB0] flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong className="text-[#CBD5E1]">Calendario FIFA:</strong> Pretemporada larga hasta 12 sem (SA aprovecha ene–mar) · Europa usa invierno corto exacto (31 días) y verano fuerte (jul–sep).
        </span>
        <span className="font-mono text-[11px] text-[#64748B]">
          SA: 5 ene–15 mar · 1 jul–28 ago &nbsp;|&nbsp; EU: 1 ene–1 feb · 1 jul–1 sep
        </span>
      </div>

      {/* Simulation Range Controls */}
      {!seasonFinished && (
        <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1E2B3A] pb-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F0F4F8]">
                Simular tramo de temporada
              </h2>
              <p className="text-xs text-[#8B9CB0]">
                El avance se detiene automáticamente si la directiva pide hablar contigo o termina la temporada.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSimulateDays(1)}
                className="inline-flex items-center gap-1 rounded-md border border-[#28384B] bg-[#0D141D] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-[#10B981]/60 hover:text-[#34D399] cursor-pointer"
              >
                <Clock className="h-3.5 w-3.5" />
                +1 día
              </button>
              <button
                type="button"
                onClick={() => onSimulateDays(2)}
                className="inline-flex items-center gap-1 rounded-md border border-[#28384B] bg-[#0D141D] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-[#10B981]/60 hover:text-[#34D399] cursor-pointer"
              >
                <Clock className="h-3.5 w-3.5" />
                +2 días
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onSimulateToRound(round)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#28384B] bg-[#0D141D] px-3.5 py-2 text-xs font-medium text-[#F0F4F8] hover:border-[#10B981] cursor-pointer"
            >
              <FastForward className="h-3.5 w-3.5 text-[#10B981]" />
              Simular 1 partido
            </button>

            <button
              type="button"
              onClick={() => onSimulateToRound(Math.min(maxRounds, round + 1))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#28384B] bg-[#0D141D] px-3.5 py-2 text-xs font-medium text-[#F0F4F8] hover:border-[#10B981] cursor-pointer"
            >
              <FastForward className="h-3.5 w-3.5 text-[#10B981]" />
              Simular 2 partidos
            </button>

            {round <= 8 && (
              <button
                type="button"
                onClick={() => onSimulateToRound(8)}
                className="rounded-lg border border-[#28384B] bg-[#0D141D] px-3.5 py-2 text-xs font-medium text-[#CBD5E1] hover:border-[#F59E0B] hover:text-[#FBBF24] cursor-pointer"
              >
                Hasta mitad de temporada (J8)
              </button>
            )}

            <button
              type="button"
              onClick={() => onSimulateToRound(maxRounds)}
              className="rounded-lg border border-[#28384B] bg-[#0D141D] px-3.5 py-2 text-xs font-medium text-[#CBD5E1] hover:border-[#38BDF8] hover:text-[#7DD3FC] cursor-pointer"
            >
              Hasta fin de temporada (J{maxRounds})
            </button>

            <button
              type="button"
              disabled={!anyWindowOpen}
              onClick={onSimulateToWindowEnd}
              className="rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/[0.08] px-3.5 py-2 text-xs font-medium text-[#FBBF24] hover:bg-[#F59E0B]/15 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              {anyWindowOpen ? 'Simular fin de mercado' : 'Mercado cerrado'}
            </button>
          </div>

          {futureFixtures.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#1A2533]">
              <label htmlFor="target-round-select" className="text-xs text-[#8B9CB0]">
                Elegir hasta qué jornada simular:
              </label>
              <select
                id="target-round-select"
                value={effectiveTarget}
                onChange={(e) => setTargetRound(Number(e.target.value))}
                className="rounded-md border border-[#1E2B3A] bg-[#0D141D] px-3 py-1.5 text-xs text-[#F0F4F8] cursor-pointer"
              >
                {futureFixtures.map((fx) => (
                  <option key={fx.round} value={fx.round}>
                    J{fx.round} · {formatShortDateEs(fx.date)} vs {fx.rivalName}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onSimulateToRound(effectiveTarget)}
                className="rounded-md bg-[#10B981] px-3.5 py-1.5 text-xs font-semibold text-[#062118] hover:bg-[#34D399] cursor-pointer"
              >
                Simular hasta J{effectiveTarget}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Full Season Fixture Table */}
      <div className="overflow-x-auto rounded-xl border border-[#1E2B3A] bg-[#111923]">
        <table className="w-full min-w-[740px] text-left border-collapse">
          <thead>
            <tr className="border-b border-[#1E2B3A] text-xs font-medium text-[#7C8EA3]">
              <th className="py-3 pl-4 pr-2 w-20">Fecha</th>
              <th className="py-3 px-2 w-16">Jorn.</th>
              <th className="py-3 px-3">Competición</th>
              <th className="py-3 px-3">Partido</th>
              <th className="py-3 px-2 text-center w-20">Localía</th>
              <th className="py-3 px-2 text-center w-20">Ventana</th>
              <th className="py-3 px-3 text-center w-24">Resultado</th>
              <th className="py-3 pl-2 pr-4 text-right w-36">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1A2533] text-sm">
            {schedule.map((fx) => {
              const isNext = !seasonFinished && !fx.played && fx.round === round;
              const sa = getTransferWindowStatus(fx.date, 'sudamerica').isOpen;
              const eu = getTransferWindowStatus(fx.date, 'europa').isOpen;
              const rivalOvr = clubOveralls[fx.rivalId] ?? fx.rivalOverall;
              return (
                <tr
                  key={fx.round}
                  className={
                    isNext
                      ? 'bg-[#10B981]/[0.08]'
                      : fx.played
                      ? 'opacity-80'
                      : 'hover:bg-[#172230]'
                  }
                >
                  <td className="py-2.5 pl-4 pr-2 font-mono text-xs text-[#94A3B8] tabular-nums whitespace-nowrap">
                    {formatShortDateEs(fx.date)}
                  </td>
                  <td className="py-2.5 px-2 font-mono text-xs font-semibold text-[#E2E8F0] tabular-nums">
                    J{fx.round}
                  </td>
                  <td className={`py-2.5 px-3 text-xs font-medium ${compColor(fx.competition)}`}>
                    {fx.competitionLabel}
                  </td>
                  <td className="py-2.5 px-3 text-[#F0F4F8]">
                    <span className="font-medium">{fx.isHome ? clubName : fx.rivalName}</span>
                    <span className="mx-1.5 text-[#64748B]">vs</span>
                    <span className="font-medium">{fx.isHome ? fx.rivalName : clubName}</span>
                    <span className="ml-2 font-mono text-[11px] text-[#6E8196]">
                      (Med {rivalOvr})
                    </span>
                  </td>
                  <td className="py-2.5 px-2 text-center text-xs text-[#94A3B8]">
                    {fx.isHome ? 'Local' : 'Visita'}
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-[10px]">
                    {sa && eu ? (
                      <span className="text-[#34D399]">SA · EU</span>
                    ) : sa ? (
                      <span className="text-[#34D399]">SA</span>
                    ) : eu ? (
                      <span className="text-[#FBBF24]">EU</span>
                    ) : (
                      <span className="text-[#475569]">—</span>
                    )}
                  </td>
                  <td className={`py-2.5 px-3 text-center font-mono text-xs font-semibold tabular-nums ${outcomeStyle(fx.outcome)}`}>
                    {fx.played
                      ? `${fx.isHome ? fx.userGoals : fx.opponentGoals} - ${fx.isHome ? fx.opponentGoals : fx.userGoals} (${fx.outcome})`
                      : isNext
                      ? 'Próximo'
                      : 'Pendiente'}
                  </td>
                  <td className="py-2.5 pl-2 pr-4 text-right">
                    {fx.played ? (
                      <span className="text-[11px] text-[#64748B]">Jugado</span>
                    ) : isNext ? (
                      <button
                        type="button"
                        onClick={onGoToNextMatch}
                        className="rounded-md bg-[#10B981] px-2.5 py-1 text-xs font-semibold text-[#062118] hover:bg-[#34D399] cursor-pointer whitespace-nowrap"
                      >
                        Preparar
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onSimulateToRound(fx.round)}
                        className="rounded-md border border-[#28384B] px-2.5 py-1 text-xs text-[#CBD5E1] hover:border-[#10B981]/60 hover:text-[#34D399] cursor-pointer whitespace-nowrap"
                      >
                        Simular aquí
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
