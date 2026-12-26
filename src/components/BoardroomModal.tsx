import { useState } from 'react';
import { X, Briefcase, DollarSign, ShieldAlert, TrendingUp, CheckCircle2, LogOut } from 'lucide-react';
import { BoardMeeting, GameState, ManagerContract } from '../game/types';
import { formatDateEs } from '../game/calendar';
import { formatCurrency } from '../game/engine';
import { formatCompactEuro } from '../game/valuation';
import { evaluateBoardTalkAction } from '../game/boardroom';

interface BoardroomModalProps {
  state: GameState;
  meeting: BoardMeeting | null;
  userRank: number;
  totalTeams: number;
  onClose: () => void;
  onApplyBoardOutcome: (params: {
    trustDelta: number;
    newContract?: ManagerContract;
    budgetBoost?: number;
    resolveMeeting?: boolean;
    message: string;
  }) => void;
  onResign: () => void;
}

export function BoardroomModal({
  state,
  meeting,
  userRank,
  totalTeams,
  onClose,
  onApplyBoardOutcome,
  onResign,
}: BoardroomModalProps) {
  const [renewYears, setRenewYears] = useState(3);
  const [reply, setReply] = useState<{ text: string; ok: boolean } | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);

  const contract = state.managerContract;
  const clubRec = state.clubs[state.clubId];
  const sleepingGap = clubRec ? clubRec.reputationHistorical - clubRec.reputationCurrent : 0;

  const runAction = (action: 'raise' | 'budget' | 'renew' | 'objectives') => {
    const out = evaluateBoardTalkAction(state, action, renewYears);
    setReply({ text: out.response, ok: out.accepted });
    onApplyBoardOutcome({
      trustDelta: out.trustDelta,
      newContract: out.newContract,
      budgetBoost: out.budgetBoost,
      resolveMeeting: Boolean(meeting),
      message: out.accepted ? 'Acuerdo alcanzado con la directiva.' : 'La directiva rechazó tu solicitud.',
    });
  };

  const acceptOffer = () => {
    if (!meeting?.offerExtension) return;
    const ext = meeting.offerExtension;
    const updated: ManagerContract = {
      ...contract,
      yearsTotal: ext.years,
      yearsLeft: ext.years,
      salaryPerRound: ext.salaryPerRound,
      objective: ext.objective,
      startSeason: state.season,
    };
    setReply({
      text: `«¡Excelente! Firmas por ${ext.years} ${ext.years === 1 ? 'año' : 'años'} con salario de ${formatCurrency(ext.salaryPerRound)} por jornada.»`,
      ok: true,
    });
    onApplyBoardOutcome({
      trustDelta: 8,
      newContract: updated,
      resolveMeeting: true,
      message: `Renovaste contrato por ${ext.years} ${ext.years === 1 ? 'año' : 'años'} con ${state.clubName}.`,
    });
  };

  const toneBorder =
    meeting?.tone === 'ultimatum'
      ? 'border-[#EF4444]/60 bg-[#EF4444]/[0.08]'
      : meeting?.tone === 'alerta'
      ? 'border-[#F59E0B]/50 bg-[#F59E0B]/[0.07]'
      : meeting?.tone === 'positiva'
      ? 'border-[#10B981]/50 bg-[#10B981]/[0.07]'
      : 'border-[#28384B] bg-[#0D141D]';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Charla con la directiva"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-[#1E2B3A] bg-[#0F1722] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#1E2B3A] px-6 py-4">
          <div>
            <div className="text-xs font-mono text-[#8B9CB0]">
              {state.clubName} · {formatDateEs(state.currentDate)}
            </div>
            <h2 className="mt-0.5 font-display text-3xl font-bold text-[#F0F4F8]">
              Sala de directiva
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-lg p-1.5 text-[#8B9CB0] hover:bg-[#1A2533] hover:text-[#F0F4F8] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-6 space-y-5">
          {/* Active Contract Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-xl border border-[#1E2B3A] bg-[#111923] p-4 tabular-nums">
            <div>
              <div className="text-[11px] text-[#7C8EA3]">Contrato vigente</div>
              <div className="font-display text-2xl font-bold text-[#F0F4F8]">
                {contract.yearsLeft} {contract.yearsLeft === 1 ? 'año' : 'años'}
              </div>
              <div className="text-[10px] text-[#64748B]">firmado por {contract.yearsTotal}a</div>
            </div>
            <div>
              <div className="text-[11px] text-[#7C8EA3]">Tu salario / j</div>
              <div className="font-mono text-sm font-semibold text-[#34D399] mt-1">
                {formatCurrency(contract.salaryPerRound)}
              </div>
              <div className="text-[10px] text-[#64748B]">prima {formatCompactEuro(contract.bonusPrize)}</div>
            </div>
            <div>
              <div className="text-[11px] text-[#7C8EA3]">Confianza junta</div>
              <div className={`font-display text-2xl font-bold ${
                state.boardTrust <= 32 ? 'text-[#F87171]' : state.boardTrust <= 55 ? 'text-[#FBBF24]' : 'text-[#34D399]'
              }`}>
                {state.boardTrust}%
              </div>
              <div className="text-[10px] text-[#64748B]">
                {userRank}º de {totalTeams} en liga
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#7C8EA3]">Presión directiva</div>
              <div className="font-display text-2xl font-bold text-[#F0F4F8]">
                {clubRec?.pressure ?? 6}/10
              </div>
              <div className="text-[10px] text-[#64748B] truncate">
                {sleepingGap >= 8 ? 'Club dormido' : clubRec?.coachRequirements.preferredStyle || 'equilibrado'}
              </div>
            </div>
          </div>

          <div className="text-xs text-[#94A3B8]">
            Objetivo de temporada: <strong className="text-[#F0F4F8]">{contract.objective}</strong>
          </div>

          {/* Automatic Milestone Meeting Message */}
          {meeting && (
            <div className={`rounded-xl border p-4 space-y-3 ${toneBorder}`}>
              <div className="flex items-start gap-2.5">
                {meeting.tone === 'ultimatum' || meeting.tone === 'alerta' ? (
                  <ShieldAlert className="h-5 w-5 text-[#FBBF24] shrink-0 mt-0.5" />
                ) : (
                  <Briefcase className="h-5 w-5 text-[#34D399] shrink-0 mt-0.5" />
                )}
                <div>
                  <h3 className="font-semibold text-[#F0F4F8]">{meeting.title}</h3>
                  <p className="mt-1 text-sm text-[#CBD5E1] leading-relaxed">{meeting.message}</p>
                </div>
              </div>

              {meeting.offerExtension && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1E2B3A] pt-3">
                  <div className="text-xs text-[#E2E8F0]">
                    Propuesta: <strong className="text-[#34D399]">{meeting.offerExtension.years} años</strong>
                    {' · '}
                    <strong className="font-mono">{formatCurrency(meeting.offerExtension.salaryPerRound)}/j</strong>
                    {' · '}
                    {meeting.offerExtension.objective}
                  </div>
                  <button
                    type="button"
                    onClick={acceptOffer}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B981] px-4 py-1.5 text-xs font-semibold text-[#062118] hover:bg-[#34D399] cursor-pointer"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Firmar renovación
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Board Reply */}
          {reply && (
            <div className={`rounded-lg border px-4 py-3 text-sm ${
              reply.ok
                ? 'border-[#10B981]/40 bg-[#10B981]/10 text-[#E2E8F0]'
                : 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]'
            }`}>
              {reply.text}
            </div>
          )}

          {/* Interactive Actions */}
          <div className="space-y-3">
            <div className="text-xs font-medium text-[#7C8EA3]">Hablar con la directiva</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => runAction('raise')}
                className="flex items-center gap-2.5 rounded-lg border border-[#28384B] bg-[#111923] px-4 py-3 text-left text-xs hover:border-[#10B981]/60 transition-colors cursor-pointer"
              >
                <DollarSign className="h-4 w-4 text-[#34D399] shrink-0" />
                <div>
                  <div className="font-semibold text-[#F0F4F8]">Pedir aumento de sueldo</div>
                  <div className="text-[#7C8EA3]">Mejora del +20% en tu contrato</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => runAction('budget')}
                className="flex items-center gap-2.5 rounded-lg border border-[#28384B] bg-[#111923] px-4 py-3 text-left text-xs hover:border-[#10B981]/60 transition-colors cursor-pointer"
              >
                <TrendingUp className="h-4 w-4 text-[#FBBF24] shrink-0" />
                <div>
                  <div className="font-semibold text-[#F0F4F8]">Pedir más presupuesto</div>
                  <div className="text-[#7C8EA3]">Inyección extra para fichar</div>
                </div>
              </button>
            </div>

            {/* Renew Contract (1 to 6 years) */}
            <div className="rounded-lg border border-[#1E2B3A] bg-[#111923] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#F0F4F8]">Renovar tu contrato (1 a 6 años)</div>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5, 6].map((y) => (
                    <button
                      key={y}
                      type="button"
                      onClick={() => setRenewYears(y)}
                      className={`h-7 w-7 rounded-md font-mono text-xs font-semibold cursor-pointer ${
                        renewYears === y
                          ? 'bg-[#10B981] text-[#062118]'
                          : 'border border-[#28384B] bg-[#0D141D] text-[#94A3B8] hover:text-white'
                      }`}
                    >
                      {y}
                    </button>
                  ))}
                  <span className="ml-1 text-xs text-[#8B9CB0]">
                    {renewYears === 1 ? 'año' : 'años'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => runAction('renew')}
                className="rounded-lg bg-[#1D2B3A] border border-[#28384B] px-4 py-2 text-xs font-semibold text-[#F0F4F8] hover:border-[#10B981] hover:text-[#34D399] cursor-pointer whitespace-nowrap"
              >
                Solicitar renovación
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#1E2B3A]">
              <button
                type="button"
                onClick={() => runAction('objectives')}
                className="text-xs text-[#94A3B8] hover:text-[#F0F4F8] underline underline-offset-4 cursor-pointer"
              >
                Consultar expectativas y presión
              </button>

              {confirmResign ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#F87171]">¿Seguro que dimites?</span>
                  <button
                    type="button"
                    onClick={onResign}
                    className="rounded-md bg-[#EF4444] px-3 py-1 text-xs font-semibold text-white hover:bg-[#DC2626] cursor-pointer"
                  >
                    Sí, dimitir
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResign(false)}
                    className="rounded-md border border-[#28384B] px-2.5 py-1 text-xs text-[#94A3B8] cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResign(true)}
                  className="inline-flex items-center gap-1.5 text-xs text-[#F87171] hover:text-[#FCA5A5] cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Dimitir antes de fin de contrato
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
