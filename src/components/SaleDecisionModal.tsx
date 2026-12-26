import { CheckCircle2, XCircle, X } from 'lucide-react';
import { PlayerSaleDecision } from '../game/saleDecision';
import { BuyerRegion, Player } from '../game/types';
import { formatOfferMoney } from '../game/valuation';

export interface PendingSaleRequest {
  player: Player;
  offerId?: string;
  buyerClub: string;
  buyerRegion: BuyerRegion;
  amount: number;
  sellOnPct?: number;
  decision: PlayerSaleDecision;
}

interface SaleDecisionModalProps {
  pending: PendingSaleRequest;
  onConfirm: () => void;
  onClose: () => void;
}

export function SaleDecisionModal({ pending, onConfirm, onClose }: SaleDecisionModalProps) {
  const { player, buyerClub, buyerRegion, amount, sellOnPct, decision } = pending;
  const regionLabel =
    buyerRegion === 'europa'
      ? 'Europa'
      : buyerRegion === 'sudamerica'
      ? 'Sudamérica'
      : 'Mismo país';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Decisión final de ${player.name}`}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-[#28384B] bg-[#0F1722] shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#1E2B3A] bg-[#111923] px-5 py-4">
          <div>
            <div className="text-xs font-mono uppercase tracking-wider text-[#7C8EA3]">
              Decisión final del futbolista
            </div>
            <h2 className="mt-0.5 font-display text-2xl font-bold text-[#F0F4F8]">
              {player.name} → {buyerClub}
            </h2>
            <div className="mt-0.5 text-xs text-[#8B9CB0] tabular-nums">
              {regionLabel} · Oferta acordada:{' '}
              <strong className={`font-mono ${buyerRegion === 'europa' ? 'text-[#FBBF24]' : 'text-[#34D399]'}`}>
                {formatOfferMoney(amount, buyerRegion).primary}
              </strong>
              {formatOfferMoney(amount, buyerRegion).secondary && (
                <span className="ml-1 font-mono text-[#7C8EA3]">
                  ({formatOfferMoney(amount, buyerRegion).secondary})
                </span>
              )}
              {sellOnPct && sellOnPct > 0 ? ` + ${sellOnPct}% futura venta` : ''}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-[#8B9CB0] hover:bg-[#1E2B3A] hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Verdict Banner */}
          <div
            className={`rounded-lg border p-4 space-y-2 ${
              decision.agrees
                ? 'border-[#10B981]/40 bg-[#10B981]/10'
                : 'border-[#F87171]/40 bg-[#F87171]/10'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div
                className={`inline-flex items-center gap-2 text-sm font-semibold ${
                  decision.agrees ? 'text-[#34D399]' : 'text-[#F87171]'
                }`}
              >
                {decision.agrees ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    {player.name} está de acuerdo con el traspaso
                  </>
                ) : (
                  <>
                    <XCircle className="h-4 w-4" />
                    {player.name} rechaza irse a {buyerClub}
                  </>
                )}
              </div>
              <span className="font-mono text-xs text-[#CBD5E1] tabular-nums">
                {decision.willingness}% afinidad
              </span>
            </div>
            <p className="text-sm text-[#F0F4F8] italic leading-relaxed">{decision.quote}</p>
          </div>

          {/* Factors */}
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-[#7C8EA3]">Motivos del jugador</div>
            <div className="space-y-1 rounded-lg border border-[#1E2B3A] bg-[#0B1117] p-3 text-xs">
              {decision.reasons.map((r, i) => (
                <div
                  key={i}
                  className={r.positive ? 'text-[#34D399]' : 'text-[#FBBF24]'}
                >
                  {r.positive ? '+' : '−'} {r.label}
                </div>
              ))}
            </div>
          </div>

          {/* Action */}
          <div className="flex items-center justify-end gap-2 pt-1">
            {decision.agrees ? (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg border border-[#28384B] px-4 py-2 text-xs font-medium text-[#CBD5E1] hover:text-white cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={onConfirm}
                  className="rounded-lg bg-[#10B981] px-4 py-2 text-sm font-semibold text-[#062118] hover:bg-[#34D399] cursor-pointer"
                >
                  Confirmar venta final
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onConfirm}
                className="rounded-lg border border-[#28384B] bg-[#111923] px-4 py-2 text-sm font-medium text-[#F0F4F8] hover:border-[#F87171]/60 cursor-pointer"
              >
                Entendido ({player.name} se queda)
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
