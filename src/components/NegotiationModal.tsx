import { useMemo, useState } from 'react';
import { X, Check, AlertCircle, ArrowRight } from 'lucide-react';
import {
  DivisionLevel,
  LeagueRow,
  MarketPlayer,
  Player,
  SouthAmericanCountry,
} from '../game/types';
import {
  SquadRole,
  buildPlayerWillingness,
  buildSellerContext,
  evaluateClubBid,
  evaluatePlayerContract,
} from '../game/negotiation';
import { COUNTRY_META } from '../game/leagues';
import { formatCompactEuro } from '../game/valuation';
import { formatCurrency } from '../game/engine';
import { HijackCheckResult, checkForTransferHijack } from '../game/dynamicMarket';
import { PreAgreementEvaluation, evaluatePreAgreementChance } from '../game/pressAndWorld';

type DealMode = 'compra' | 'cesion' | 'cesion_opcion' | 'cesion_obligatoria' | 'trueque';

const DEAL_MODE_LABELS: Record<DealMode, string> = {
  compra: 'Compra',
  cesion: 'Cesión simple',
  cesion_opcion: 'Cesión + opción',
  cesion_obligatoria: 'Cesión obligatoria',
  trueque: 'Trueque (+$)',
};

interface NegotiationModalProps {
  player: MarketPlayer;
  budget: number;
  userClubId: string;
  userClubName: string;
  userCountry: SouthAmericanCountry;
  userDivision: DivisionLevel;
  userClubOverall: number;
  userRank: number;
  userTotalTeams: number;
  managerReputation: number;
  allStandings: Record<string, LeagueRow[]>;
  userPlayers?: Player[];
  onClose: () => void;
  onCompleteSigning: (params: {
    marketPlayer: MarketPlayer;
    transferFee: number;
    sellOnPercent: number;
    signingBonus: number;
    salary: number;
    role: SquadRole;
    dealType?: DealMode;
    swapPlayerId?: string;
    swapPlayerName?: string;
    bonusClauses?: Array<{ type: 'goles' | 'partidos' | 'clasificacion'; target: number; bonusAmount: number }>;
  }) => void;
  onNegotiationCollapsed: (marketPlayerId: string, reason: string) => void;
  onCreatePreAgreement?: (params: {
    marketPlayer: MarketPlayer;
    dealType: DealMode;
    agreedFee: number;
    agreedSalary: number;
    swapPlayerName?: string;
  }) => void;
  onTransferHijacked?: (player: MarketPlayer, rivalClub: string, inflatedFee: number) => void;
}

type LogEntry = { speaker: string; text: string; tone: 'neutral' | 'good' | 'warn' | 'bad' };

export function NegotiationModal({
  player,
  budget,
  userClubId,
  userClubName,
  userCountry,
  userDivision,
  userClubOverall,
  userRank,
  userTotalTeams,
  managerReputation,
  allStandings,
  userPlayers = [],
  onClose,
  onCompleteSigning,
  onNegotiationCollapsed,
  onCreatePreAgreement,
  onTransferHijacked,
}: NegotiationModalProps) {
  const seller = useMemo(
    () =>
      buildSellerContext(
        player,
        userCountry,
        userDivision,
        userClubOverall,
        userClubId,
        allStandings
      ),
    [player, userCountry, userDivision, userClubOverall, userClubId, allStandings]
  );

  const willingness = useMemo(
    () =>
      buildPlayerWillingness(
        player,
        seller,
        userClubId,
        userCountry,
        userDivision,
        userClubOverall,
        userRank,
        userTotalTeams,
        managerReputation,
        allStandings
      ),
    [
      player,
      seller,
      userClubId,
      userCountry,
      userDivision,
      userClubOverall,
      userRank,
      userTotalTeams,
      managerReputation,
      allStandings,
    ]
  );

  const isFreeAgent = Boolean(player.isFreeAgent);
  const eligibleSwapPlayers = useMemo(
    () => userPlayers.filter((p) => !p.onLoan).sort((a, b) => a.overall - b.overall),
    [userPlayers]
  );

  const [dealMode, setDealMode] = useState<DealMode>('compra');
  const [swapPlayerId, setSwapPlayerId] = useState<string>(() => eligibleSwapPlayers[0]?.id || '');
  const selectedSwapPlayer = useMemo(
    () => eligibleSwapPlayers.find((p) => p.id === swapPlayerId) || null,
    [eligibleSwapPlayers, swapPlayerId]
  );
  const swapCredit = useMemo(() => {
    if (dealMode !== 'trueque' || !selectedSwapPlayer) return 0;
    return Math.max(400_000, Math.round((selectedSwapPlayer.marketValue * 0.85) / 100_000) * 100_000);
  }, [dealMode, selectedSwapPlayer]);

  const [preEval, setPreEval] = useState<PreAgreementEvaluation | null>(null);
  const [clauseGoals, setClauseGoals] = useState(false);
  const [clauseMatches, setClauseMatches] = useState(false);
  const [clauseQualify, setClauseQualify] = useState(false);
  const clauseDiscount = useMemo(() => {
    const base = Math.max(200_000, Math.round(seller.marketRefPrice * 0.06));
    let total = 0;
    if (clauseGoals) total += base;
    if (clauseMatches) total += Math.round(base * 0.85);
    if (clauseQualify) total += Math.round(base * 1.15);
    return total;
  }, [clauseGoals, clauseMatches, clauseQualify, seller.marketRefPrice]);
  const [phase, setPhase] = useState<'club' | 'player' | 'closed'>(isFreeAgent ? 'player' : 'club');
  const [clubPatience, setClubPatience] = useState(3);
  const [playerPatience, setPlayerPatience] = useState(3);

  // Club offer controls
  const [offerAmount, setOfferAmount] = useState(() =>
    isFreeAgent ? 0 : Math.min(budget, Math.round(seller.marketRefPrice / 100_000) * 100_000)
  );
  const [sellOnPercent, setSellOnPercent] = useState(0);
  const [agreedFee, setAgreedFee] = useState(0);
  const [agreedSellOn, setAgreedSellOn] = useState(0);
  const [lastClubCounter, setLastClubCounter] = useState<{ amount: number; sellOn: number } | null>(null);

  // Player contract controls
  const [salaryOffered, setSalaryOffered] = useState(willingness.baseSalaryAsked);
  const [signingBonus, setSigningBonus] = useState(Math.round(willingness.minSigningBonus * 0.85 / 50_000) * 50_000);
  const [roleOffered, setRoleOffered] = useState<SquadRole>(willingness.minRole);
  const [years, setYears] = useState<2 | 3 | 4>(3);
  const [lastPlayerCounter, setLastPlayerCounter] = useState<{
    salary: number;
    bonus: number;
    role: SquadRole;
  } | null>(null);
  const [hijack, setHijack] = useState<HijackCheckResult | null>(null);
  const [hijackResolved, setHijackResolved] = useState(false);

  const releaseClausePrice = useMemo(
    () => Math.max(2_000_000, Math.round((seller.askPrice * 1.38) / 250_000) * 250_000),
    [seller.askPrice]
  );

  const [logs, setLogs] = useState<LogEntry[]>([
    isFreeAgent
      ? {
          speaker: `Agente de ${player.name}`,
          text: `Es jugador libre (sin costo de traspaso). Negocias directamente su contrato y prima de fichaje.`,
          tone: 'good',
        }
      : {
          speaker: seller.clubName,
          text: `Valor de referencia: ${formatCompactEuro(seller.marketRefPrice)}. Pretensión inicial: ${formatCompactEuro(seller.askPrice)}.`,
          tone: 'neutral',
        },
  ]);

  const maxBid = Math.max(seller.askPrice * 1.3, budget, 1_000_000);
  const minBid = Math.max(100_000, Math.round((seller.marketRefPrice * 0.45) / 100_000) * 100_000);
  const bidStep = maxBid >= 10_000_000 ? 250_000 : 100_000;

  const remainingBudgetAfterFee = budget - agreedFee;
  const maxBonusAffordable = Math.max(0, remainingBudgetAfterFee);

  const difficultyTone =
    seller.difficulty === 'Muy difícil'
      ? 'text-[#F87171]'
      : seller.difficulty === 'Difícil'
      ? 'text-[#FBBF24]'
      : seller.difficulty === 'Media'
      ? 'text-[#E2E8F0]'
      : 'text-[#34D399]';

  const willingnessTone =
    willingness.score >= 58
      ? 'text-[#34D399]'
      : willingness.score >= 40
      ? 'text-[#FBBF24]'
      : 'text-[#F87171]';

  const handleSubmitClubBid = () => {
    if (dealMode === 'trueque' && eligibleSwapPlayers.length <= 12) {
      setLogs((prev) => [
        {
          speaker: 'Reglamento',
          text: 'Necesitas mantener al menos 12 jugadores activos en plantilla para incluir un futbolista en un trueque.',
          tone: 'bad',
        },
        ...prev,
      ]);
      return;
    }

    if (offerAmount > budget) {
      setLogs((prev) => [
        {
          speaker: 'Tesorería',
          text: `No tienes suficiente presupuesto (${formatCompactEuro(budget)}) para ofertar ${formatCompactEuro(offerAmount)}.`,
          tone: 'bad',
        },
        ...prev,
      ]);
      return;
    }

    const effectiveOffer =
      (dealMode === 'cesion'
        ? Math.max(offerAmount * 4.5, seller.marketRefPrice * (player.age <= 22 ? 0.96 : 0.72))
        : dealMode === 'cesion_opcion'
        ? offerAmount + Math.round(seller.marketRefPrice * 0.68)
        : dealMode === 'cesion_obligatoria'
        ? offerAmount + Math.round(seller.marketRefPrice * 0.86)
        : dealMode === 'trueque'
        ? offerAmount + swapCredit
        : offerAmount) + clauseDiscount;

    const res = evaluateClubBid(effectiveOffer, sellOnPercent, seller, clubPatience);
    setClubPatience(res.patienceLeft);

    if (res.status === 'accepted') {
      setAgreedFee(offerAmount);
      setAgreedSellOn(dealMode === 'compra' || dealMode === 'trueque' ? sellOnPercent : 0);
      setLastClubCounter(null);
      if (!hijackResolved) {
        const chk = checkForTransferHijack(player, Math.max(offerAmount, Math.round(effectiveOffer * 0.85)), userClubName);
        if (chk.hijacked) {
          setHijack(chk);
          setLogs((prev) => [
            { speaker: 'Última hora', text: chk.message, tone: 'warn' },
            ...prev,
          ]);
        }
      }
      setLogs((prev) => [
        {
          speaker: seller.clubName,
          text:
            dealMode === 'trueque' && selectedSwapPlayer
              ? `Aceptaron tu trueque (${selectedSwapPlayer.name} + ${formatCompactEuro(offerAmount)}). Pasas a negociar con el jugador.`
              : dealMode === 'cesion'
              ? `Aceptaron la cesión simple por ${formatCompactEuro(offerAmount)}.`
              : dealMode === 'cesion_opcion'
              ? `Aceptaron la cesión con opción de compra (${formatCompactEuro(offerAmount)} de cargo inicial).`
              : dealMode === 'cesion_obligatoria'
              ? `Aceptaron la cesión con compra obligatoria (${formatCompactEuro(offerAmount)} iniciales).`
              : res.message,
          tone: 'good',
        },
        ...prev,
      ]);
      setPhase('player');
      return;
    }

    if (res.status === 'counter') {
      const cashCounter =
        dealMode === 'trueque'
          ? Math.max(0, (res.counterAmount || effectiveOffer) - swapCredit)
          : dealMode === 'cesion'
          ? Math.max(100_000, Math.round((seller.marketRefPrice * 0.16) / 50_000) * 50_000)
          : res.counterAmount || offerAmount;
      setLastClubCounter({
        amount: cashCounter,
        sellOn: res.counterSellOn ?? sellOnPercent,
      });
      setLogs((prev) => [
        { speaker: seller.clubName, text: res.message, tone: 'warn' },
        ...prev,
      ]);
      return;
    }

    setLastClubCounter(null);
    setLogs((prev) => [
      { speaker: seller.clubName, text: res.message, tone: 'bad' },
      ...prev,
    ]);
    setPhase('closed');
    onNegotiationCollapsed(player.id, res.message);
  };

  const handleProposePreAgreement = () => {
    if (!onCreatePreAgreement) return;
    if (dealMode === 'trueque' && eligibleSwapPlayers.length <= 12) {
      setLogs((prev) => [
        {
          speaker: 'Reglamento',
          text: 'Debes mantener al menos 12 jugadores activos en plantilla para proponer un trueque.',
          tone: 'bad',
        },
        ...prev,
      ]);
      return;
    }
    const feeToPropose =
      dealMode === 'cesion'
        ? Math.max(100_000, Math.round(seller.marketRefPrice * 0.14))
        : dealMode === 'cesion_opcion'
        ? Math.max(offerAmount, Math.round(seller.marketRefPrice * 0.18))
        : dealMode === 'cesion_obligatoria'
        ? Math.max(offerAmount, Math.round(seller.marketRefPrice * 0.22))
        : offerAmount;

    const evalRes = evaluatePreAgreementChance({
      player,
      dealType: dealMode,
      offeredFee: feeToPropose,
      offeredSalary: salaryOffered,
      swapPlayerOverall: dealMode === 'trueque' ? selectedSwapPlayer?.overall : undefined,
      userClubId,
      userCountry,
      userDivision,
      userClubOverall,
      managerReputation,
      allStandings,
    });
    setPreEval(evalRes);

    if (evalRes.approved) {
      setLogs((prev) => [
        {
          speaker: 'Pre-acuerdo aceptado',
          text: `Probabilidad ${evalRes.probability}% · ${evalRes.clubReason} ${evalRes.playerReason}`,
          tone: 'good',
        },
        ...prev,
      ]);
      onCreatePreAgreement({
        marketPlayer: player,
        dealType: dealMode,
        agreedFee: feeToPropose,
        agreedSalary: salaryOffered,
        swapPlayerName: dealMode === 'trueque' ? selectedSwapPlayer?.name : undefined,
      });
      onClose();
      return;
    }

    setClubPatience((p) => Math.max(1, p - 1));
    setLogs((prev) => [
      {
        speaker: `Rechazo de pre-acuerdo (${evalRes.probability}%)`,
        text: `${evalRes.clubReason} ${evalRes.playerReason} Sugerido: ~${formatCompactEuro(evalRes.minRecommendedFee)} / ${formatCurrency(evalRes.minRecommendedSalary)} de sueldo.`,
        tone: 'bad',
      },
      ...prev,
    ]);
  };

  const handleSubmitContract = () => {
    if (agreedFee + signingBonus > budget) {
      setLogs((prev) => [
        {
          speaker: 'Tesorería',
          text: `El traspaso (${formatCompactEuro(agreedFee)}) + prima (${formatCompactEuro(signingBonus)}) superan tu presupuesto (${formatCompactEuro(budget)}).`,
          tone: 'bad',
        },
        ...prev,
      ]);
      return;
    }

    const res = evaluatePlayerContract(
      salaryOffered,
      signingBonus,
      roleOffered,
      willingness,
      player.name,
      playerPatience
    );
    setPlayerPatience(res.patienceLeft);

    if (res.status === 'accepted') {
      if (hijack?.hijacked && !hijackResolved) {
        setLogs((prev) => [
          {
            speaker: 'Última hora',
            text: `Debes decidir primero ante la intromisión de ${hijack.rivalClub} (${formatCompactEuro(hijack.inflatedFee)}).`,
            tone: 'warn',
          },
          ...prev,
        ]);
        return;
      }
      const bonusClauses: Array<{ type: 'goles' | 'partidos' | 'clasificacion'; target: number; bonusAmount: number }> = [];
      const base = Math.max(200_000, Math.round(seller.marketRefPrice * 0.06));
      if (!isFreeAgent && clauseGoals) bonusClauses.push({ type: 'goles', target: 8, bonusAmount: base });
      if (!isFreeAgent && clauseMatches) bonusClauses.push({ type: 'partidos', target: 12, bonusAmount: Math.round(base * 0.85) });
      if (!isFreeAgent && clauseQualify) bonusClauses.push({ type: 'clasificacion', target: 1, bonusAmount: Math.round(base * 1.15) });

      onCompleteSigning({
        marketPlayer: player,
        transferFee: isFreeAgent ? 0 : agreedFee,
        sellOnPercent: isFreeAgent ? 0 : agreedSellOn,
        signingBonus,
        salary: salaryOffered,
        role: roleOffered,
        dealType: isFreeAgent ? 'compra' : dealMode,
        swapPlayerId: !isFreeAgent && dealMode === 'trueque' ? selectedSwapPlayer?.id : undefined,
        swapPlayerName: !isFreeAgent && dealMode === 'trueque' ? selectedSwapPlayer?.name : undefined,
        bonusClauses: bonusClauses.length > 0 ? bonusClauses : undefined,
      });
      return;
    }

    if (res.status === 'counter') {
      setLastPlayerCounter({
        salary: res.counterSalary || salaryOffered,
        bonus: res.counterBonus ?? signingBonus,
        role: res.counterRole || roleOffered,
      });
      setLogs((prev) => [
        { speaker: `Agente de ${player.name}`, text: res.message, tone: 'warn' },
        ...prev,
      ]);
      return;
    }

    setLogs((prev) => [
      { speaker: player.name, text: res.message, tone: 'bad' },
      ...prev,
    ]);
    setPhase('closed');
    onNegotiationCollapsed(player.id, res.message);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Negociar fichaje de ${player.name}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#243447] bg-[#0F1722] shadow-2xl">
        {/* Top Bar */}
        <div className="flex items-start justify-between gap-4 border-b border-[#1E2B3A] px-6 py-4">
          <div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h2 className="font-display text-3xl font-bold text-[#F0F4F8]">
                {player.name}
              </h2>
              <span className="font-mono text-xs text-[#94A3B8]">
                {player.position} · {player.age} años · Med {player.overall} / Pot {player.potential}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#8B9CB0]">
              {seller.clubName} ({COUNTRY_META[seller.country].name} · {seller.division}ª Div. · {seller.statusLabel})
              {' '}→ <strong className="text-[#E2E8F0]">{userClubName}</strong> ({COUNTRY_META[userCountry].name} · {userDivision}ª Div.)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar negociación"
            className="rounded-lg p-1.5 text-[#7C8EA3] hover:bg-[#1A2533] hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Phase Indicator */}
        <div className="flex items-center gap-4 border-b border-[#1E2B3A] bg-[#0B1117] px-6 py-2.5 text-xs font-medium">
          {isFreeAgent ? (
            <span className="text-[#34D399]">
              Agente libre · Sin costo de traspaso · Contrato directo con {player.name}
            </span>
          ) : (
            <>
              <span className={phase === 'club' ? 'text-[#34D399]' : 'text-[#7C8EA3]'}>
                1. Acuerdo con {seller.clubName}
                {phase === 'player' && ' (Cerrado)'}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#475569]" />
              <span className={phase === 'player' ? 'text-[#34D399]' : 'text-[#64748B]'}>
                2. Contrato con {player.name}
              </span>
            </>
          )}
          <div className="ml-auto font-mono text-[11px] text-[#8B9CB0] tabular-nums">
            Tu presupuesto: <strong className="text-[#34D399]">{formatCompactEuro(budget)}</strong>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {phase === 'club' && (
            <>
              {/* Difficulty & Context */}
              <div className="grid grid-cols-1 gap-4 rounded-lg border border-[#1E2B3A] bg-[#111923] p-4 sm:grid-cols-3">
                <div>
                  <div className="text-[11px] text-[#7C8EA3]">Dificultad del traspaso</div>
                  <div className={`mt-0.5 font-display text-2xl font-bold ${difficultyTone}`}>
                    {seller.difficulty}
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    Paciencia club: {clubPatience}/3 intentos
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#7C8EA3]">Pretensión del club</div>
                  <div className="mt-0.5 font-mono text-xl font-semibold text-[#F0F4F8] tabular-nums">
                    {formatCompactEuro(seller.askPrice)}
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    Ref. mercado: {formatCompactEuro(seller.marketRefPrice)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#7C8EA3]">Situación en tabla</div>
                  <div className="mt-0.5 text-sm font-semibold text-[#E2E8F0]">
                    {seller.statusLabel}
                  </div>
                  <div className="text-[11px] text-[#64748B]">
                    Media {seller.clubName}: {seller.clubOverall}
                  </div>
                </div>
              </div>

              <ul className="space-y-1 text-xs text-[#94A3B8]">
                {seller.reasons.map((r, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-[#64748B]">•</span>
                    <span>{r}</span>
                  </li>
                ))}
              </ul>

              {/* Deal Mode Selector */}
              <div className="rounded-lg border border-[#1E2B3A] bg-[#111923] p-4 space-y-3">
                <div className="text-xs font-medium text-[#CBD5E1]">Modalidad de la operación</div>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(DEAL_MODE_LABELS) as DealMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setDealMode(mode);
                        setPreEval(null);
                        if (mode === 'cesion') {
                          setOfferAmount(Math.max(100_000, Math.round((seller.marketRefPrice * 0.14) / 50_000) * 50_000));
                        } else if (mode === 'cesion_opcion' || mode === 'cesion_obligatoria') {
                          setOfferAmount(Math.max(100_000, Math.round((seller.marketRefPrice * 0.18) / 50_000) * 50_000));
                        } else if (mode === 'trueque' && selectedSwapPlayer) {
                          const credit = Math.round((selectedSwapPlayer.marketValue * 0.85) / 100_000) * 100_000;
                          setOfferAmount(Math.max(100_000, Math.min(budget, seller.marketRefPrice - credit)));
                        } else {
                          setOfferAmount(Math.min(budget, Math.round(seller.marketRefPrice / 100_000) * 100_000));
                        }
                      }}
                      className={`rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors ${
                        dealMode === mode
                          ? 'border-[#10B981]/60 bg-[#10B981]/15 text-[#34D399]'
                          : 'border-[#1E2B3A] bg-[#0B1117] text-[#8B9CB0] hover:text-[#E2E8F0]'
                      }`}
                    >
                      {DEAL_MODE_LABELS[mode]}
                    </button>
                  ))}
                </div>

                {dealMode === 'trueque' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#1E2B3A] bg-[#0B1117] p-3">
                    <div className="flex-1 min-w-[200px]">
                      <label htmlFor="swap-select" className="block text-[11px] text-[#7C8EA3] mb-1">
                        Jugador a incluir en el intercambio
                      </label>
                      <select
                        id="swap-select"
                        value={swapPlayerId}
                        onChange={(e) => {
                          const nextId = e.target.value;
                          setSwapPlayerId(nextId);
                          const chosen = eligibleSwapPlayers.find((p) => p.id === nextId);
                          if (chosen) {
                            const credit = Math.round((chosen.marketValue * 0.85) / 100_000) * 100_000;
                            setOfferAmount(Math.max(100_000, Math.min(budget, seller.marketRefPrice - credit)));
                          }
                        }}
                        className="w-full rounded-md border border-[#243447] bg-[#111923] px-2.5 py-1.5 text-xs text-[#F0F4F8] cursor-pointer"
                      >
                        {eligibleSwapPlayers.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.position} · Med {p.overall} · {formatCompactEuro(p.marketValue)})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="text-right font-mono text-xs tabular-nums">
                      <div className="text-[11px] text-[#7C8EA3]">Valor estimado en trueque</div>
                      <div className="text-[#34D399] font-semibold">-{formatCompactEuro(swapCredit)}</div>
                    </div>
                  </div>
                )}

                {preEval && (
                  <div
                    className={`rounded-lg border p-3 text-xs space-y-1 ${
                      preEval.approved
                        ? 'border-[#10B981]/50 bg-[#10B981]/10 text-[#A7F3D0]'
                        : 'border-[#EF4444]/45 bg-[#EF4444]/10 text-[#FECACA]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                      <span>
                        Evaluación pre-acuerdo: {preEval.probability}% · Club: {preEval.clubStance} · Jugador: {preEval.playerStance}
                      </span>
                    </div>
                    <p className="opacity-90">{preEval.clubReason} {preEval.playerReason}</p>
                  </div>
                )}

                {/* Optional variable clauses */}
                <div className="border-t border-[#1E2B3A] pt-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-[#CBD5E1]">Cláusulas y variables (bajan el pago inicial)</span>
                    {clauseDiscount > 0 && (
                      <span className="font-mono font-semibold text-[#34D399]">
                        +{formatCompactEuro(clauseDiscount)} en bonos
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    <label className="inline-flex items-center gap-1.5 rounded-md border border-[#1E2B3A] bg-[#0B1117] px-2.5 py-1.5 cursor-pointer text-[#CBD5E1]">
                      <input type="checkbox" checked={clauseGoals} onChange={(e) => setClauseGoals(e.target.checked)} className="accent-[#10B981]" />
                      Bono por 8 goles
                    </label>
                    <label className="inline-flex items-center gap-1.5 rounded-md border border-[#1E2B3A] bg-[#0B1117] px-2.5 py-1.5 cursor-pointer text-[#CBD5E1]">
                      <input type="checkbox" checked={clauseMatches} onChange={(e) => setClauseMatches(e.target.checked)} className="accent-[#10B981]" />
                      Bono por 12 partidos
                    </label>
                    <label className="inline-flex items-center gap-1.5 rounded-md border border-[#1E2B3A] bg-[#0B1117] px-2.5 py-1.5 cursor-pointer text-[#CBD5E1]">
                      <input type="checkbox" checked={clauseQualify} onChange={(e) => setClauseQualify(e.target.checked)} className="accent-[#10B981]" />
                      Bono por clasificar a Copa
                    </label>
                  </div>
                </div>
              </div>

              {/* Bid Controls */}
              <div className="space-y-4 rounded-lg border border-[#1E2B3A] bg-[#111923] p-4">
                <div>
                  <div className="flex items-baseline justify-between gap-2 mb-2">
                    <label htmlFor="bid-slider" className="text-xs font-medium text-[#CBD5E1]">
                      {dealMode === 'cesion' || dealMode === 'cesion_opcion' || dealMode === 'cesion_obligatoria'
                        ? 'Cargo inicial de cesión'
                        : dealMode === 'trueque'
                        ? 'Efectivo adicional (+ jugador)'
                        : 'Oferta fija al club'}
                    </label>
                    <span className="font-mono text-xl font-semibold text-[#34D399] tabular-nums">
                      {formatCurrency(offerAmount)}
                    </span>
                  </div>
                  <input
                    id="bid-slider"
                    type="range"
                    min={dealMode === 'trueque' ? 0 : minBid}
                    max={Math.round(maxBid)}
                    step={bidStep}
                    value={offerAmount}
                    onChange={(e) => setOfferAmount(Number(e.target.value))}
                    className="w-full accent-[#10B981] cursor-pointer"
                  />
                  <div className="mt-1 flex justify-between font-mono text-[10px] text-[#64748B] tabular-nums">
                    <span>{formatCompactEuro(dealMode === 'trueque' ? 0 : minBid)}</span>
                    <span>{formatCompactEuro(maxBid)}</span>
                  </div>
                </div>

                {(dealMode === 'compra' || dealMode === 'trueque') && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#1E2B3A] pt-3">
                    <div>
                      <div className="text-xs font-medium text-[#CBD5E1]">% de futura venta</div>
                      <div className="text-[11px] text-[#6E8196]">Reduce el pago inicial exigido</div>
                    </div>
                    <div className="flex items-center gap-1 rounded-lg border border-[#1E2B3A] bg-[#0B1117] p-1">
                      {[0, 10, 15, 20].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setSellOnPercent(pct)}
                          className={`rounded-md px-2.5 py-1 font-mono text-xs font-medium cursor-pointer ${
                            sellOnPercent === pct ? 'bg-[#10B981]/20 text-[#34D399]' : 'text-[#8B9CB0]'
                          }`}
                        >
                          {pct}%
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={budget < releaseClausePrice}
                      onClick={() => {
                        setDealMode('compra');
                        setAgreedFee(releaseClausePrice);
                        setAgreedSellOn(0);
                        setLastClubCounter(null);
                        setLogs((prev) => [
                          {
                            speaker: 'Cláusula activada',
                            text: `Pagaste la cláusula de rescisión íntegra (${formatCompactEuro(releaseClausePrice)}). Pasas directo a negociar contrato con ${player.name}.`,
                            tone: 'good',
                          },
                          ...prev,
                        ]);
                        setPhase('player');
                      }}
                      className="rounded-lg border border-[#F59E0B]/55 bg-[#F59E0B]/10 px-3 py-2 text-xs font-medium text-[#FBBF24] hover:bg-[#F59E0B]/20 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                    >
                      Pagar cláusula ({formatCompactEuro(releaseClausePrice)})
                    </button>

                    {onCreatePreAgreement && (
                      <button
                        type="button"
                        onClick={handleProposePreAgreement}
                        className="rounded-lg border border-[#3B82F6]/50 bg-[#3B82F6]/10 px-3 py-2 text-xs font-medium text-[#60A5FA] hover:bg-[#3B82F6]/20 cursor-pointer"
                      >
                        Proponer pre-acuerdo ({DEAL_MODE_LABELS[dealMode]})
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {lastClubCounter && (
                      <button
                        type="button"
                        onClick={() => {
                          setOfferAmount(lastClubCounter.amount);
                          setSellOnPercent(lastClubCounter.sellOn);
                        }}
                        className="rounded-lg border border-[#F59E0B]/50 px-3 py-2 text-xs font-medium text-[#FBBF24] hover:bg-[#F59E0B]/10 transition-colors cursor-pointer"
                      >
                        Igualar contraoferta ({formatCompactEuro(lastClubCounter.amount)})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSubmitClubBid}
                      className="rounded-lg bg-[#10B981] px-5 py-2 text-sm font-semibold text-[#062118] hover:bg-[#34D399] transition-colors cursor-pointer"
                    >
                      Enviar oferta al club
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {phase === 'player' && (
            <>
              {/* Live Transfer Hijack Alert! */}
              {hijack?.hijacked && !hijackResolved && (
                <div className="rounded-lg border border-[#EF4444]/60 bg-[#EF4444]/12 p-4 space-y-3">
                  <div>
                    <div className="font-display text-xl font-bold text-[#FCA5A5]">
                      ¡Intento de robo de fichaje! · {hijack.rivalClub}
                    </div>
                    <p className="text-xs text-[#FECACA] mt-0.5">{hijack.message}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={budget < hijack.inflatedFee}
                      onClick={() => {
                        setAgreedFee(hijack.inflatedFee);
                        setHijackResolved(true);
                        setLogs((prev) => [
                          {
                            speaker: userClubName,
                            text: `Igualaste la oferta de ${hijack.rivalClub} (${formatCompactEuro(hijack.inflatedFee)}). Sigues en carrera por ${player.name}.`,
                            tone: 'good',
                          },
                          ...prev,
                        ]);
                      }}
                      className="rounded-md bg-[#10B981] px-3.5 py-1.5 text-xs font-semibold text-[#062118] hover:bg-[#34D399] disabled:opacity-40 cursor-pointer"
                    >
                      Igualar {formatCompactEuro(hijack.inflatedFee)}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onTransferHijacked?.(player, hijack.rivalClub, hijack.inflatedFee);
                        setPhase('closed');
                      }}
                      className="rounded-md border border-[#EF4444]/60 px-3.5 py-1.5 text-xs font-medium text-[#FCA5A5] hover:bg-[#EF4444]/20 cursor-pointer"
                    >
                      Retirarse y perder el fichaje
                    </button>
                  </div>
                </div>
              )}

              {/* Willingness Card */}
              <div className="rounded-lg border border-[#1E2B3A] bg-[#111923] p-4 space-y-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <div className="text-[11px] text-[#7C8EA3]">Voluntad de venir a {userClubName} ({COUNTRY_META[userCountry].name})</div>
                    <div className={`font-display text-2xl font-bold ${willingnessTone}`}>
                      {willingness.score}% · {willingness.label}
                    </div>
                  </div>
                  <div className="text-right font-mono text-xs text-[#8B9CB0] tabular-nums">
                    Traspaso acordado: <strong className="text-[#F0F4F8]">{formatCompactEuro(agreedFee)}</strong>
                    {agreedSellOn > 0 && ` (+${agreedSellOn}%)`}
                    <div className="text-[11px] text-[#64748B]">
                      Paciencia agente: {playerPatience}/3
                    </div>
                  </div>
                </div>

                <div className="h-2 w-full overflow-hidden rounded-full bg-[#1E2B3A]">
                  <div
                    className={`h-full transition-all duration-300 ${
                      willingness.score >= 58 ? 'bg-[#10B981]' : willingness.score >= 40 ? 'bg-[#F59E0B]' : 'bg-[#EF4444]'
                    }`}
                    style={{ width: `${willingness.score}%` }}
                  />
                </div>

                <div className="grid grid-cols-1 gap-1.5 pt-1 text-xs">
                  {willingness.factors.map((f, idx) => (
                    <div
                      key={idx}
                      className={`flex items-start gap-2 ${f.positive ? 'text-[#A7F3D0]' : 'text-[#FCA5A5]'}`}
                    >
                      {f.positive ? (
                        <Check className="h-3.5 w-3.5 mt-0.5 shrink-0 text-[#34D399]" />
                      ) : (
                        <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0 text-[#F87171]" />
                      )}
                      <span>{f.text}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Contract Controls */}
              <div className="space-y-4 rounded-lg border border-[#1E2B3A] bg-[#111923] p-4">
                <div>
                  <div className="flex items-baseline justify-between mb-1.5">
                    <label htmlFor="sal-slider" className="text-xs font-medium text-[#CBD5E1]">
                      Salario ofrecido / jornada
                    </label>
                    <span className="font-mono text-lg font-semibold text-[#F0F4F8] tabular-nums">
                      {formatCurrency(salaryOffered)}
                    </span>
                  </div>
                  <input
                    id="sal-slider"
                    type="range"
                    min={Math.round(player.salary * 0.8)}
                    max={Math.round(willingness.baseSalaryAsked * 1.9)}
                    step={1_000}
                    value={salaryOffered}
                    onChange={(e) => setSalaryOffered(Number(e.target.value))}
                    className="w-full accent-[#10B981] cursor-pointer"
                  />
                  <div className="text-[11px] text-[#64748B] font-mono tabular-nums">
                    Referencia pedida: ~{formatCurrency(willingness.baseSalaryAsked)} / jornada
                  </div>
                </div>

                <div>
                  <div className="flex items-baseline justify-between mb-1.5">
                    <label htmlFor="bon-slider" className="text-xs font-medium text-[#CBD5E1]">
                      Prima de fichaje (jugador / agente)
                    </label>
                    <span className="font-mono text-base font-semibold text-[#F0F4F8] tabular-nums">
                      {formatCompactEuro(signingBonus)}
                    </span>
                  </div>
                  <input
                    id="bon-slider"
                    type="range"
                    min={0}
                    max={Math.max(500_000, Math.min(maxBonusAffordable, Math.round(willingness.minSigningBonus * 2.5)))}
                    step={50_000}
                    value={Math.min(signingBonus, Math.max(0, maxBonusAffordable))}
                    onChange={(e) => setSigningBonus(Number(e.target.value))}
                    className="w-full accent-[#10B981] cursor-pointer"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-[#1E2B3A] pt-3">
                  <div>
                    <div className="text-xs font-medium text-[#CBD5E1] mb-1.5">Rol prometido</div>
                    <select
                      aria-label="Rol prometido"
                      value={roleOffered}
                      onChange={(e) => setRoleOffered(e.target.value as SquadRole)}
                      className="w-full rounded-lg border border-[#1E2B3A] bg-[#0B1117] px-3 py-2 text-xs text-[#F0F4F8] cursor-pointer"
                    >
                      <option value="Suplente">Suplente</option>
                      <option value="Rotación">Rotación</option>
                      <option value="Titular clave">Titular clave</option>
                      <option value="Estrella">Estrella del equipo</option>
                    </select>
                  </div>

                  <div>
                    <div className="text-xs font-medium text-[#CBD5E1] mb-1.5">Duración</div>
                    <div className="flex items-center gap-1 rounded-lg border border-[#1E2B3A] bg-[#0B1117] p-1">
                      {([2, 3, 4] as const).map((y) => (
                        <button
                          key={y}
                          type="button"
                          onClick={() => setYears(y)}
                          className={`flex-1 rounded-md py-1 text-xs font-medium cursor-pointer ${
                            years === y ? 'bg-[#1D2B3A] text-[#F0F4F8]' : 'text-[#8B9CB0]'
                          }`}
                        >
                          {y} años
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  {lastPlayerCounter && (
                    <button
                      type="button"
                      onClick={() => {
                        setSalaryOffered(lastPlayerCounter.salary);
                        setSigningBonus(lastPlayerCounter.bonus);
                        setRoleOffered(lastPlayerCounter.role);
                      }}
                      className="rounded-lg border border-[#F59E0B]/50 px-3 py-2 text-xs font-medium text-[#FBBF24] hover:bg-[#F59E0B]/10 transition-colors cursor-pointer"
                    >
                      Aceptar condiciones del agente
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSubmitContract}
                    className="rounded-lg bg-[#10B981] px-5 py-2 text-sm font-semibold text-[#062118] hover:bg-[#34D399] transition-colors cursor-pointer"
                  >
                    Presentar contrato
                  </button>
                </div>
              </div>
            </>
          )}

          {/* Negotiation History Log */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-[#7C8EA3]">Historial de la negociación</div>
            <div className="space-y-1.5 rounded-lg border border-[#1E2B3A] bg-[#0B1117] p-3">
              {logs.map((entry, idx) => (
                <div
                  key={idx}
                  className={`text-xs leading-relaxed ${
                    entry.tone === 'good'
                      ? 'text-[#34D399]'
                      : entry.tone === 'warn'
                      ? 'text-[#FBBF24]'
                      : entry.tone === 'bad'
                      ? 'text-[#F87171]'
                      : 'text-[#CBD5E1]'
                  }`}
                >
                  <strong className="font-semibold">{entry.speaker}:</strong> {entry.text}
                </div>
              ))}
            </div>
          </div>

          {phase === 'closed' && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[#28384B] px-4 py-2 text-xs font-medium text-[#E2E8F0] hover:text-white cursor-pointer"
              >
                Cerrar mesa
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
