import { useMemo, useState } from 'react';
import { Save } from 'lucide-react';
import { LedgerEntry, TransferClause } from '../game/types';
import { formatCurrency, formatSignedCurrency } from '../game/engine';
import { formatSavedTime } from '../game/storage';

interface FinancesViewProps {
  budget: number;
  wageBill: number;
  ledger: LedgerEntry[];
  transferClauses?: TransferClause[];
  lastSavedAt: string | null;
  onManualSave: () => void;
  onResetGame: () => void;
}

export function FinancesView({
  budget,
  wageBill,
  ledger,
  transferClauses = [],
  lastSavedAt,
  onManualSave,
  onResetGame,
}: FinancesViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const summary = useMemo(() => {
    let income = 0;
    let expenses = 0;
    for (const entry of ledger) {
      if (entry.category === 'Capital inicial') continue;
      if (entry.amount > 0) income += entry.amount;
      else expenses += Math.abs(entry.amount);
    }
    return { income, expenses, net: income - expenses };
  }, [ledger]);

  const totalFlow = Math.max(1, summary.income + summary.expenses);
  const incomePct =
    summary.income === 0 && summary.expenses === 0
      ? 50
      : Math.round((summary.income / totalFlow) * 100);

  return (
    <section className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-[#1E2B3A] pb-5">
        <div>
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#F0F4F8]">
            Presupuesto y finanzas
          </h1>
          <p className="mt-1.5 text-sm text-[#8B9CB0]">
            Balance económico, libro contable de operaciones y gestión del guardado de partida.
          </p>
        </div>

        <button
          type="button"
          onClick={onManualSave}
          className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2 text-sm font-semibold text-[#062118] hover:bg-[#34D399] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Save className="h-4 w-4" />
          Guardar partida
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5">
          <div className="text-xs text-[#7C8EA3]">Presupuesto disponible</div>
          <div className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${budget < 0 ? 'text-[#F87171]' : 'text-[#34D399]'}`}>
            {formatCurrency(budget)}
          </div>
          <div className="mt-1 text-xs text-[#6E8196]">
            {budget < 0 ? 'En déficit económico' : 'Liquidez operativa'}
          </div>
        </div>

        <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5">
          <div className="text-xs text-[#7C8EA3]">Masa salarial / jornada</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#F0F4F8] tabular-nums">
            {formatCurrency(wageBill)}
          </div>
          <div className="mt-1 text-xs text-[#6E8196]">Descontado tras cada partido</div>
        </div>

        <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5">
          <div className="text-xs text-[#7C8EA3]">Ingresos acumulados</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#34D399] tabular-nums">
            {formatSignedCurrency(summary.income)}
          </div>
          <div className="mt-1 text-xs text-[#6E8196]">Taquilla, TV, primas y ventas</div>
        </div>

        <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5">
          <div className="text-xs text-[#7C8EA3]">Gastos acumulados</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#F87171] tabular-nums">
            {formatSignedCurrency(-summary.expenses)}
          </div>
          <div className="mt-1 text-xs text-[#6E8196]">Nóminas, fichajes y mejoras</div>
        </div>
      </div>

      {/* Income vs Expense Ratio */}
      <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-medium text-[#F0F4F8]">Flujo de caja acumulado (sin capital inicial)</span>
          <span className={`font-mono font-semibold tabular-nums ${summary.net >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
            Neto: {formatSignedCurrency(summary.net)}
          </span>
        </div>
        <div className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-[#1E2B3A]">
          <div className="bg-[#10B981] transition-all duration-300" style={{ width: `${incomePct}%` }} />
          <div className="bg-[#DC2626]/80 transition-all duration-300" style={{ width: `${100 - incomePct}%` }} />
        </div>
        <div className="mt-2 flex justify-between text-xs text-[#8B9CB0] tabular-nums">
          <span>Ingresos ({incomePct}%)</span>
          <span>Gastos ({100 - incomePct}%)</span>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="space-y-3">
        <h2 className="font-display text-2xl font-bold text-[#F0F4F8]">
          Libro contable
        </h2>
        <div className="overflow-x-auto rounded-xl border border-[#1E2B3A] bg-[#111923]">
          <table className="w-full min-w-[640px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E2B3A] text-xs font-medium text-[#7C8EA3]">
                <th className="py-3 pl-4 pr-3 w-24">Jornada</th>
                <th className="py-3 px-3">Concepto</th>
                <th className="py-3 px-3 w-32">Categoría</th>
                <th className="py-3 px-3 text-right w-36">Importe</th>
                <th className="py-3 pl-3 pr-4 text-right w-36">Saldo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2533]">
              {ledger.slice(0, 50).map((entry) => (
                <tr key={entry.id} className="hover:bg-[#172230] transition-colors">
                  <td className="py-2.5 pl-4 pr-3 font-mono text-xs text-[#8B9CB0] tabular-nums">
                    {entry.round === 0 ? `T${entry.season} · Ini` : `T${entry.season} · J${entry.round}`}
                  </td>
                  <td className="py-2.5 px-3 text-sm text-[#E2E8F0]">{entry.concept}</td>
                  <td className="py-2.5 px-3 text-xs text-[#8B9CB0]">{entry.category}</td>
                  <td
                    className={`py-2.5 px-3 text-right font-mono text-sm tabular-nums ${
                      entry.amount >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'
                    }`}
                  >
                    {formatSignedCurrency(entry.amount)}
                  </td>
                  <td className="py-2.5 pl-3 pr-4 text-right font-mono text-sm text-[#CBD5E1] tabular-nums">
                    {formatCurrency(entry.balanceAfter)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Active Variable Transfer Clauses */}
      {transferClauses.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-display text-2xl font-bold text-[#F0F4F8]">
            Cláusulas y variables de fichajes ({transferClauses.length})
          </h2>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {transferClauses.map((c) => (
              <div key={c.id} className="rounded-lg border border-[#1E2B3A] bg-[#111923] p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#F0F4F8]">
                    {c.playerName} <span className="text-[#7C8EA3] font-normal">· {c.clubName}</span>
                  </div>
                  <div className="text-[11px] text-[#94A3B8]">
                    {c.type === 'goles'
                      ? `Bono por ${c.target} goles (${c.progress}/${c.target})`
                      : c.type === 'partidos'
                      ? `Bono por ${c.target} partidos (${c.progress}/${c.target})`
                      : 'Bono por clasificar a Copa internacional'}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className={`font-mono text-xs font-bold ${c.direction === 'cobrar' ? 'text-[#34D399]' : 'text-[#FBBF24]'}`}>
                    {c.direction === 'cobrar' ? '+' : '-'}{formatCurrency(c.bonusAmount)}
                  </div>
                  <div className="text-[10px] text-[#64748B]">
                    {c.triggered ? 'Cumplida' : 'Activa'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Save Status & Reset */}
      <div className="flex flex-col items-start justify-between gap-3 border-t border-[#1E2B3A] pt-6 sm:flex-row sm:items-center">
        <p className="text-xs text-[#7C8EA3] font-mono tabular-nums">
          Último guardado local: {formatSavedTime(lastSavedAt)}
        </p>

        {confirmReset ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#F87171]">¿Reiniciar todo desde la jornada 1?</span>
            <button
              type="button"
              onClick={() => {
                onResetGame();
                setConfirmReset(false);
              }}
              className="rounded-md bg-[#DC2626] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#EF4444] transition-colors cursor-pointer"
            >
              Sí, reiniciar
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="rounded-md border border-[#28384B] px-3 py-1.5 text-xs text-[#CBD5E1] hover:text-white transition-colors cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="text-xs text-[#7C8EA3] underline-offset-4 hover:text-[#F87171] hover:underline transition-colors cursor-pointer"
          >
            Reiniciar partida
          </button>
        )}
      </div>
    </section>
  );
}
