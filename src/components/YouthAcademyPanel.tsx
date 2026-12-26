import { ArrowUpRight, Search, Sparkles, Trash2 } from 'lucide-react';
import { YouthPlayer } from '../game/types';
import { formatCompactEuro } from '../game/valuation';
import { formatCurrency } from '../game/engine';

interface YouthAcademyPanelProps {
  prospects: YouthPlayer[];
  budget: number;
  academyLevel: number;
  onScoutProspect: () => void;
  onTrainProspect: (youthId: string) => void;
  onPromoteProspect: (youthId: string) => void;
  onReleaseProspect: (youthId: string) => void;
}

const SCOUT_YOUTH_COST = 350_000;
const TRAIN_YOUTH_COST = 200_000;

export function YouthAcademyPanel({
  prospects,
  budget,
  academyLevel,
  onScoutProspect,
  onTrainProspect,
  onPromoteProspect,
  onReleaseProspect,
}: YouthAcademyPanelProps) {
  return (
    <div className="space-y-5">
      {/* Header strip */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-[#1E2B3A] bg-[#111923] p-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#F0F4F8]">
            Cantera y fuerzas básicas
          </h2>
          <p className="text-xs text-[#8B9CB0]">
            Nivel de formación <strong className="font-mono text-[#34D399]">{academyLevel}/10</strong> ·
            Sube juveniles con salario bajo, desarróllalos y véndelos a Europa.
          </p>
        </div>

        <button
          type="button"
          disabled={budget < SCOUT_YOUTH_COST || prospects.length >= 12}
          onClick={onScoutProspect}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#062118] hover:bg-[#34D399] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Search className="h-3.5 w-3.5" />
          Captar juvenil ({formatCurrency(SCOUT_YOUTH_COST)})
        </button>
      </div>

      {/* Prospects grid */}
      {prospects.length === 0 ? (
        <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-10 text-center text-sm text-[#8B9CB0]">
          No hay juveniles en la academia. Pulsa «Captar juvenil» para sumar talento.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {prospects.map((y) => {
            const upside = y.potential - y.overall;
            const isGem = y.potential >= 86;
            const canTrain = budget >= TRAIN_YOUTH_COST && y.overall < y.potential;

            return (
              <div
                key={y.id}
                className="flex flex-col justify-between rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#34D399]">{y.position}</span>
                        <span className="text-xs text-[#7C8EA3]">{y.age} años</span>
                        {isGem && (
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-[#FBBF24]">
                            · Joya
                          </span>
                        )}
                      </div>
                      <h3 className="mt-0.5 font-display text-2xl font-bold text-[#F0F4F8] leading-tight">
                        {y.name}
                      </h3>
                      <p className="text-xs text-[#94A3B8]">{y.trait} · Enfoque {y.focus}</p>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <div className="font-display text-3xl font-bold leading-none text-[#F0F4F8]">
                        {y.overall}
                      </div>
                      <div className="font-mono text-[11px] text-[#34D399]">
                        Pot {y.potential} (+{upside})
                      </div>
                    </div>
                  </div>

                  {/* Development bar */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[#8B9CB0] tabular-nums">
                      <span>Progreso hacia +{y.overall < y.potential ? '1 med' : 'máx'}</span>
                      <span className="font-mono text-[#CBD5E1]">{y.progress}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1E2B3A]">
                      <div
                        className="h-full bg-[#10B981] transition-all"
                        style={{ width: `${Math.min(100, y.progress)}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#1A2533] pt-2.5 text-xs tabular-nums">
                    <span className="text-[#7C8EA3]">Proyección venta Europa</span>
                    <span className="font-mono font-semibold text-[#FBBF24]">
                      ~{formatCompactEuro(y.estimatedSaleEU)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onPromoteProspect(y.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#10B981] px-3 py-2 text-xs font-semibold text-[#062118] hover:bg-[#34D399] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <ArrowUpRight className="h-3.5 w-3.5" />
                    Subir al 1.er eq.
                  </button>
                  <button
                    type="button"
                    disabled={!canTrain}
                    onClick={() => onTrainProspect(y.id)}
                    title={`Entrenar juvenil (${formatCurrency(TRAIN_YOUTH_COST)})`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#28384B] bg-[#0D141D] px-3 py-2 text-xs font-medium text-[#CBD5E1] hover:border-[#10B981]/60 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#10B981]" />
                    Entrenar
                  </button>
                  <button
                    type="button"
                    onClick={() => onReleaseProspect(y.id)}
                    title="Descartar juvenil"
                    className="rounded-lg border border-[#28384B] bg-[#0D141D] p-2 text-[#7C8EA3] hover:border-[#EF4444]/60 hover:text-[#F87171] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
