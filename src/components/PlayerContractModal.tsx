import { useMemo, useState } from 'react';
import { X, ArrowLeftRight, FileSignature, Tag, UserMinus, ShieldCheck } from 'lucide-react';
import { ClubRecord } from '../game/clubsDb';
import {
  calculateFullSeverance,
  evaluateLoanOffer,
  evaluateRenewalOffer,
  evaluateSaleCounterOffer,
  evaluateTerminationOffer,
  getExpectedRenewalTerms,
  getLoanDestinations,
} from '../game/contracts';
import { formatCurrency } from '../game/engine';
import {
  DivisionLevel,
  LoanDetails,
  Player,
  SouthAmericanCountry,
  TransferOffer,
} from '../game/types';
import {
  calculatePlayerValuations,
  formatCompactEuro,
  generateCompetingOffers,
} from '../game/valuation';

type ModalTab = 'renovar' | 'ceder' | 'transferible' | 'rescindir';

interface PlayerContractModalProps {
  player: Player;
  clubs: Record<string, ClubRecord>;
  userClubId: string;
  userClubName: string;
  userCountry: SouthAmericanCountry;
  userDivision: DivisionLevel;
  budget: number;
  canLosePlayer: boolean;
  initialTab?: ModalTab;
  initialOffers?: TransferOffer[];
  onClose: () => void;
  onRenew: (params: {
    playerId: string;
    salary: number;
    years: number;
    releaseClause: number;
    signingBonus: number;
  }) => void;
  onLoan: (params: { playerId: string; loan: LoanDetails }) => void;
  onRecallLoan: (playerId: string) => void;
  onToggleListed: (params: { playerId: string; listed: boolean; askingPrice: number }) => void;
  onAcceptSale: (params: {
    playerId: string;
    buyerClub: string;
    amount: number;
    sellOnPct: number;
  }) => void;
  onTerminate: (params: { playerId: string; indemnity: number }) => void;
}

interface LogEntry {
  text: string;
  tone: 'info' | 'good' | 'warn' | 'bad';
}

export function PlayerContractModal({
  player,
  clubs,
  userClubId,
  userClubName,
  userCountry,
  userDivision,
  budget,
  canLosePlayer,
  initialTab,
  initialOffers,
  onClose,
  onRenew,
  onLoan,
  onRecallLoan,
  onToggleListed,
  onAcceptSale,
  onTerminate,
}: PlayerContractModalProps) {
  const [tab, setTab] = useState<ModalTab>(initialTab ?? (player.onLoan ? 'ceder' : 'renovar'));

  const valuation = useMemo(
    () =>
      calculatePlayerValuations({
        overall: player.overall,
        age: player.age,
        potential: player.potential,
        reputation: player.reputation,
        position: player.position,
        originCountry: userCountry,
        goalsLiga: player.goalsLiga,
        goalsCopa: player.goalsCopa,
        goalsInt: player.goalsInt,
        matchesInt: player.matchesInt,
        avgRating: player.avgRating,
      }),
    [player, userCountry]
  );

  // =========================================================================
  // TAB 1: RENOVAR
  // =========================================================================
  const expectedRenewal = useMemo(
    () => getExpectedRenewalTerms(player, userCountry, userDivision),
    [player, userCountry, userDivision]
  );
  const [renSalary, setRenSalary] = useState(expectedRenewal.salary);
  const [renYears, setRenYears] = useState(expectedRenewal.recommendedYears);
  const [renClause, setRenClause] = useState(Math.max(player.releaseClause, expectedRenewal.clause));
  const [renBonus, setRenBonus] = useState(expectedRenewal.signingBonus);
  const [renPatience, setRenPatience] = useState(3);
  const [renDone, setRenDone] = useState<'none' | 'accepted' | 'rejected'>('none');
  const [renCounter, setRenCounter] = useState<{
    salary: number;
    clause: number;
    bonus: number;
  } | null>(null);
  const [renLog, setRenLog] = useState<LogEntry[]>([
    {
      text: `El agente espera aprox. ${formatCompactEuro(expectedRenewal.salary)}/j, cláusula de ${formatCompactEuro(expectedRenewal.clause)} y prima de ${formatCompactEuro(expectedRenewal.signingBonus)}.`,
      tone: 'info',
    },
  ]);

  const handleSubmitRenewal = () => {
    if (renDone !== 'none') return;
    if (renBonus > budget) {
      setRenLog((prev) => [
        { text: `Presupuesto insuficiente para cubrir la prima de ${formatCompactEuro(renBonus)}.`, tone: 'bad' },
        ...prev,
      ]);
      return;
    }
    const res = evaluateRenewalOffer({
      player,
      country: userCountry,
      division: userDivision,
      salary: renSalary,
      years: renYears,
      releaseClause: renClause,
      signingBonus: renBonus,
      patienceLeft: renPatience,
    });
    setRenPatience(res.patienceLeft);
    if (res.status === 'accepted') {
      setRenDone('accepted');
      setRenCounter(null);
      setRenLog((prev) => [{ text: res.message, tone: 'good' }, ...prev]);
      onRenew({
        playerId: player.id,
        salary: renSalary,
        years: renYears,
        releaseClause: renClause,
        signingBonus: renBonus,
      });
    } else if (res.status === 'rejected') {
      setRenDone('rejected');
      setRenCounter(null);
      setRenLog((prev) => [{ text: res.message, tone: 'bad' }, ...prev]);
    } else {
      setRenCounter({
        salary: res.counterSalary ?? renSalary,
        clause: res.counterClause ?? renClause,
        bonus: res.counterBonus ?? renBonus,
      });
      setRenLog((prev) => [{ text: res.message, tone: 'warn' }, ...prev]);
    }
  };

  const applyRenewalCounter = () => {
    if (!renCounter) return;
    if (renCounter.bonus > budget) {
      setRenLog((prev) => [
        { text: `No te alcanza el presupuesto para la prima pedida (${formatCompactEuro(renCounter.bonus)}).`, tone: 'bad' },
        ...prev,
      ]);
      return;
    }
    setRenSalary(renCounter.salary);
    setRenClause(renCounter.clause);
    setRenBonus(renCounter.bonus);
    setRenDone('accepted');
    setRenCounter(null);
    setRenLog((prev) => [
      {
        text: `¡Renovación cerrada! ${renYears} años, ${formatCompactEuro(renCounter.salary)}/j y cláusula de ${formatCompactEuro(renCounter.clause)}.`,
        tone: 'good',
      },
      ...prev,
    ]);
    onRenew({
      playerId: player.id,
      salary: renCounter.salary,
      years: renYears,
      releaseClause: renCounter.clause,
      signingBonus: renCounter.bonus,
    });
  };

  // =========================================================================
  // TAB 2: CEDER (PRÉSTAMO)
  // =========================================================================
  const loanDestinations = useMemo(
    () => getLoanDestinations(player, userClubId, clubs),
    [player, userClubId, clubs]
  );
  const [selectedDestId, setSelectedDestId] = useState(loanDestinations[0]?.clubId || '');
  const [loanFee, setLoanFee] = useState(Math.round(Math.min(1_500_000, valuation.sameCountry * 0.08) / 100_000) * 100_000);
  const [salaryPct, setSalaryPct] = useState(60);
  const [durationRounds, setDurationRounds] = useState(8);
  const [buyOption, setBuyOption] = useState(0);
  const [isMandatoryBuy, setIsMandatoryBuy] = useState(false);
  const [loanPatience, setLoanPatience] = useState(3);
  const [loanDone, setLoanDone] = useState<'none' | 'accepted' | 'rejected'>('none');
  const [loanCounter, setLoanCounter] = useState<{
    fee: number;
    salaryPct: number;
    buyOption: number;
  } | null>(null);
  const [loanLog, setLoanLog] = useState<LogEntry[]>([
    {
      text: 'Selecciona un club destino y propón cargo, % de salario cubierto y opción de compra.',
      tone: 'info',
    },
  ]);

  const activeDest = loanDestinations.find((d) => d.clubId === selectedDestId) || loanDestinations[0];

  const handleSubmitLoan = () => {
    if (!activeDest || loanDone !== 'none' || !canLosePlayer) return;
    const res = evaluateLoanOffer({
      player,
      destination: activeDest,
      country: userCountry,
      loanFee,
      salaryCoveredPct: salaryPct,
      buyOption,
      isMandatoryBuy,
      durationRounds,
      patienceLeft: loanPatience,
    });
    setLoanPatience(res.patienceLeft);
    if (res.status === 'accepted') {
      setLoanDone('accepted');
      setLoanCounter(null);
      setLoanLog((prev) => [{ text: res.message, tone: 'good' }, ...prev]);
      onLoan({
        playerId: player.id,
        loan: {
          toClubId: activeDest.clubId,
          toClubName: activeDest.clubName,
          loanFee,
          salaryCoveredPct: salaryPct,
          buyOption: buyOption > 0 ? buyOption : undefined,
          isMandatoryBuy: buyOption > 0 ? isMandatoryBuy : undefined,
          roundsLeft: durationRounds,
        },
      });
    } else if (res.status === 'rejected') {
      setLoanDone('rejected');
      setLoanCounter(null);
      setLoanLog((prev) => [{ text: res.message, tone: 'bad' }, ...prev]);
    } else {
      setLoanCounter({
        fee: res.counterFee ?? loanFee,
        salaryPct: res.counterSalaryPct ?? salaryPct,
        buyOption: res.counterBuyOption ?? buyOption,
      });
      setLoanLog((prev) => [{ text: res.message, tone: 'warn' }, ...prev]);
    }
  };

  const applyLoanCounter = () => {
    if (!activeDest || !loanCounter || !canLosePlayer) return;
    setLoanDone('accepted');
    setLoanCounter(null);
    setLoanLog((prev) => [
      {
        text: `${activeDest.clubName} confirma la cesión de ${player.name} por ${durationRounds} jornadas.`,
        tone: 'good',
      },
      ...prev,
    ]);
    onLoan({
      playerId: player.id,
      loan: {
        toClubId: activeDest.clubId,
        toClubName: activeDest.clubName,
        loanFee: loanCounter.fee,
        salaryCoveredPct: loanCounter.salaryPct,
        buyOption: loanCounter.buyOption > 0 ? loanCounter.buyOption : undefined,
        isMandatoryBuy: loanCounter.buyOption > 0 ? isMandatoryBuy : undefined,
        roundsLeft: durationRounds,
      },
    });
  };

  // =========================================================================
  // TAB 3: TRANSFERIBLE Y CONTRAOFERTA DE VENTA
  // =========================================================================
  const [listed, setListed] = useState(player.listedForTransfer);
  const [askingPrice, setAskingPrice] = useState(player.askingPrice ?? valuation.southAmerica);
  const [saleOffers, setSaleOffers] = useState<TransferOffer[]>(() =>
    initialOffers && initialOffers.length > 0
      ? initialOffers
      : generateCompetingOffers(player, userCountry, userClubName, { guaranteeAtLeastOne: true }).slice(0, 3)
  );
  const [selectedOfferId, setSelectedOfferId] = useState<string>('');
  const activeOffer = saleOffers.find((o) => o.id === selectedOfferId) || saleOffers[0];
  const [requestedFee, setRequestedFee] = useState(() =>
    Math.round(((saleOffers[0]?.amount ?? valuation.southAmerica) * 1.1) / 250_000) * 250_000
  );
  const [requestedSellOn, setRequestedSellOn] = useState(10);
  const [salePatience, setSalePatience] = useState(3);
  const [saleDone, setSaleDone] = useState<'none' | 'accepted' | 'rejected'>('none');
  const [saleCounter, setSaleCounter] = useState<{ amount: number; sellOn: number } | null>(null);
  const [saleLog, setSaleLog] = useState<LogEntry[]>([
    {
      text: 'Puedes aceptar una oferta directa o negociar un mayor monto y % de futura venta.',
      tone: 'info',
    },
  ]);

  const selectOffer = (offer: TransferOffer) => {
    setSelectedOfferId(offer.id);
    setRequestedFee(Math.round((offer.amount * 1.1) / 250_000) * 250_000);
    setSalePatience(3);
    setSaleDone('none');
    setSaleCounter(null);
    setSaleLog([
      {
        text: `${offer.buyerClub} ofrece ${formatCompactEuro(offer.amount)} (${offer.reason}).`,
        tone: 'info',
      },
    ]);
  };

  const handleToggleListedSave = (nextListed: boolean) => {
    setListed(nextListed);
    onToggleListed({ playerId: player.id, listed: nextListed, askingPrice });
    if (nextListed) {
      const fresh = generateCompetingOffers(player, userCountry, userClubName).slice(0, 3);
      setSaleOffers(fresh);
      if (fresh[0]) selectOffer(fresh[0]);
    }
  };

  const handleSubmitSaleCounter = () => {
    if (!activeOffer || saleDone !== 'none' || !canLosePlayer) return;
    const maxBudget =
      activeOffer.buyerRegion === 'europa'
        ? activeOffer.amount * 1.24
        : activeOffer.buyerRegion === 'sudamerica'
        ? activeOffer.amount * 1.16
        : activeOffer.amount * 1.12;
    const res = evaluateSaleCounterOffer({
      player,
      buyerClub: activeOffer.buyerClub,
      currentBid: activeOffer.amount,
      buyerMaxBudget: maxBudget,
      requestedFee,
      requestedSellOn,
      patienceLeft: salePatience,
    });
    setSalePatience(res.patienceLeft);
    if (res.status === 'accepted') {
      setSaleDone('accepted');
      setSaleCounter(null);
      setSaleLog((prev) => [{ text: res.message, tone: 'good' }, ...prev]);
      onAcceptSale({
        playerId: player.id,
        buyerClub: activeOffer.buyerClub,
        amount: requestedFee,
        sellOnPct: requestedSellOn,
      });
    } else if (res.status === 'rejected') {
      setSaleDone('rejected');
      setSaleCounter(null);
      setSaleLog((prev) => [{ text: res.message, tone: 'bad' }, ...prev]);
    } else {
      setSaleCounter({
        amount: res.counterAmount ?? activeOffer.amount,
        sellOn: res.counterSellOn ?? 0,
      });
      setSaleLog((prev) => [{ text: res.message, tone: 'warn' }, ...prev]);
    }
  };

  const applySaleCounter = () => {
    if (!activeOffer || !saleCounter || !canLosePlayer) return;
    setSaleDone('accepted');
    setSaleCounter(null);
    onAcceptSale({
      playerId: player.id,
      buyerClub: activeOffer.buyerClub,
      amount: saleCounter.amount,
      sellOnPct: saleCounter.sellOn,
    });
  };

  // =========================================================================
  // TAB 4: RESCINDIR CONTRATO
  // =========================================================================
  const fullSeverance = useMemo(() => calculateFullSeverance(player), [player]);
  const [termPct, setTermPct] = useState(60);
  const [termPatience, setTermPatience] = useState(3);
  const [termDone, setTermDone] = useState<'none' | 'accepted' | 'rejected'>('none');
  const [termCounter, setTermCounter] = useState<{ pct: number; amount: number } | null>(null);
  const [termLog, setTermLog] = useState<LogEntry[]>([
    {
      text: `Indemnización legal máxima (${player.contractYears} ${player.contractYears === 1 ? 'año' : 'años'} restantes): ${formatCompactEuro(fullSeverance)}. Intenta pactar un mutuo acuerdo.`,
      tone: 'info',
    },
  ]);

  const handleSubmitTermination = () => {
    if (termDone !== 'none' || !canLosePlayer) return;
    const offered = Math.round(((fullSeverance * termPct) / 100) / 25_000) * 25_000;
    if (offered > budget) {
      setTermLog((prev) => [
        { text: `Presupuesto insuficiente para pagar ${formatCompactEuro(offered)} de indemnización.`, tone: 'bad' },
        ...prev,
      ]);
      return;
    }
    const res = evaluateTerminationOffer({
      player,
      indemnityPct: termPct,
      patienceLeft: termPatience,
    });
    setTermPatience(res.patienceLeft);
    if (res.status === 'accepted') {
      setTermDone('accepted');
      setTermCounter(null);
      setTermLog((prev) => [{ text: res.message, tone: 'good' }, ...prev]);
      onTerminate({ playerId: player.id, indemnity: res.agreedIndemnity });
    } else if (res.status === 'rejected') {
      setTermDone('rejected');
      setTermCounter(null);
      setTermLog((prev) => [{ text: res.message, tone: 'bad' }, ...prev]);
    } else {
      setTermCounter({ pct: res.counterPct ?? 100, amount: res.agreedIndemnity });
      setTermLog((prev) => [{ text: res.message, tone: 'warn' }, ...prev]);
    }
  };

  const payTermination = (amount: number) => {
    if (!canLosePlayer) return;
    if (amount > budget) {
      setTermLog((prev) => [
        { text: `No tienes liquidez suficiente (${formatCompactEuro(amount)}).`, tone: 'bad' },
        ...prev,
      ]);
      return;
    }
    setTermDone('accepted');
    onTerminate({ playerId: player.id, indemnity: amount });
  };

  const logColor = (tone: LogEntry['tone']) => {
    if (tone === 'good') return 'text-[#34D399]';
    if (tone === 'warn') return 'text-[#FBBF24]';
    if (tone === 'bad') return 'text-[#F87171]';
    return 'text-[#94A3B8]';
  };

  const tabs: Array<{ id: ModalTab; label: string; icon: typeof FileSignature }> = [
    { id: 'renovar', label: 'Renovar', icon: FileSignature },
    { id: 'ceder', label: 'Ceder', icon: ArrowLeftRight },
    { id: 'transferible', label: 'Transferible', icon: Tag },
    { id: 'rescindir', label: 'Rescindir', icon: UserMinus },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={`Gestión de ${player.name}`}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-[#28384B] bg-[#0F1722] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#1E2B3A] bg-[#111923] px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-2xl font-bold text-[#F0F4F8]">{player.name}</h2>
              <span className="font-mono text-xs text-[#8B9CB0]">
                {player.position} · {player.age} años · Med {player.overall} · Pot {player.potential}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#7C8EA3] tabular-nums">
              <span>Salario: <strong className="text-[#E2E8F0] font-mono">{formatCurrency(player.salary)}/j</strong></span>
              <span>·</span>
              <span>Contrato: <strong className={player.contractYears <= 1 ? 'text-[#FBBF24]' : 'text-[#E2E8F0]'}>{player.contractYears} {player.contractYears === 1 ? 'año' : 'años'}</strong></span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-[#34D399]" />
                Cláusula: <strong className="text-[#34D399] font-mono">{formatCompactEuro(player.releaseClause)}</strong>
              </span>
              {player.onLoan && (
                <>
                  <span>·</span>
                  <span className="text-[#38BDF8]">Cedido a {player.onLoan.toClubName} ({player.onLoan.roundsLeft}j)</span>
                </>
              )}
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

        {/* Tabs */}
        <div className="flex border-b border-[#1E2B3A] bg-[#0C131C] px-3 overflow-x-auto">
          {tabs.map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`relative inline-flex items-center gap-1.5 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'text-[#F0F4F8]' : 'text-[#7C8EA3] hover:text-[#CBD5E1]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
                {active && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#10B981]" />}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="max-h-[70vh] overflow-y-auto p-5 space-y-4">
          {tab === 'renovar' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-[#7C8EA3]">
                <span>Negociación de contrato y cláusula de rescisión</span>
                <span className="font-mono">Paciencia: <strong className={renPatience <= 1 ? 'text-[#F87171]' : 'text-[#F0F4F8]'}>{renPatience}/3</strong></span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs text-[#8B9CB0]">
                  <span>Salario por jornada ($)</span>
                  <input
                    type="number"
                    min={5000}
                    step={5000}
                    value={renSalary}
                    onChange={(e) => setRenSalary(Math.max(5000, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-[#28384B] bg-[#111923] px-3 py-2 font-mono text-sm text-[#F0F4F8] focus:border-[#10B981]"
                  />
                  <div className="text-[11px] text-[#64748B]">Sugerido: {formatCompactEuro(expectedRenewal.salary)}/j</div>
                </label>

                <label className="space-y-1 text-xs text-[#8B9CB0]">
                  <span>Duración (años)</span>
                  <select
                    value={renYears}
                    onChange={(e) => setRenYears(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#28384B] bg-[#111923] px-3 py-2 text-sm text-[#F0F4F8] focus:border-[#10B981]"
                  >
                    {[1, 2, 3, 4, 5].map((y) => (
                      <option key={y} value={y}>{y} {y === 1 ? 'año' : 'años'}</option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs text-[#8B9CB0]">
                  <span>Cláusula de rescisión ($)</span>
                  <input
                    type="number"
                    min={1000000}
                    step={500000}
                    value={renClause}
                    onChange={(e) => setRenClause(Math.max(1000000, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-[#28384B] bg-[#111923] px-3 py-2 font-mono text-sm text-[#34D399] focus:border-[#10B981]"
                  />
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {[1.0, 1.35, 1.8].map((mult) => (
                      <button
                        key={mult}
                        type="button"
                        onClick={() => setRenClause(Math.round((expectedRenewal.clause * mult) / 500_000) * 500_000)}
                        className="rounded border border-[#28384B] px-2 py-0.5 font-mono text-[10px] text-[#94A3B8] hover:text-white cursor-pointer"
                      >
                        {formatCompactEuro(Math.round((expectedRenewal.clause * mult) / 500_000) * 500_000)}
                      </button>
                    ))}
                  </div>
                </label>

                <label className="space-y-1 text-xs text-[#8B9CB0]">
                  <span>Prima de firma ($)</span>
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={renBonus}
                    onChange={(e) => setRenBonus(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full rounded-lg border border-[#28384B] bg-[#111923] px-3 py-2 font-mono text-sm text-[#F0F4F8] focus:border-[#10B981]"
                  />
                  <div className="text-[11px] text-[#64748B]">Caja disponible: {formatCompactEuro(budget)}</div>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={renDone !== 'none' || Boolean(player.onLoan)}
                  onClick={handleSubmitRenewal}
                  className="rounded-lg bg-[#10B981] px-4 py-2 text-sm font-semibold text-[#062118] hover:bg-[#34D399] disabled:opacity-45 cursor-pointer"
                >
                  Enviar oferta de renovación
                </button>
                {renCounter && renDone === 'none' && (
                  <button
                    type="button"
                    onClick={applyRenewalCounter}
                    className="rounded-lg border border-[#F59E0B]/60 bg-[#F59E0B]/10 px-4 py-2 text-sm font-medium text-[#FBBF24] hover:bg-[#F59E0B]/20 cursor-pointer"
                  >
                    Aceptar contraoferta ({formatCompactEuro(renCounter.salary)}/j · cláus. {formatCompactEuro(renCounter.clause)})
                  </button>
                )}
              </div>

              <div className="space-y-1.5 rounded-lg border border-[#1E2B3A] bg-[#0B1117] p-3 text-xs">
                {renLog.map((entry, idx) => (
                  <div key={idx} className={logColor(entry.tone)}>• {entry.text}</div>
                ))}
              </div>
            </div>
          )}

          {tab === 'ceder' && (
            <div className="space-y-4">
              {player.onLoan ? (
                <div className="rounded-lg border border-[#38BDF8]/40 bg-[#38BDF8]/10 p-4 space-y-3 text-sm">
                  <div className="font-semibold text-[#7DD3FC]">
                    Actualmente cedido a {player.onLoan.toClubName}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs text-[#CBD5E1] tabular-nums">
                    <span>Restan: <strong>{player.onLoan.roundsLeft} jornadas</strong></span>
                    <span>Salario cubierto: <strong>{player.onLoan.salaryCoveredPct}%</strong></span>
                    <span>Cargo cobrado: <strong>{formatCompactEuro(player.onLoan.loanFee)}</strong></span>
                    <span>
                      Compra:{' '}
                      <strong>
                        {player.onLoan.buyOption
                          ? `${player.onLoan.isMandatoryBuy ? 'Obligatoria' : 'Opcional'} ${formatCompactEuro(player.onLoan.buyOption)}`
                          : 'Sin opción'}
                      </strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRecallLoan(player.id)}
                    className="rounded-lg border border-[#28384B] bg-[#111923] px-3.5 py-2 text-xs font-medium text-[#F0F4F8] hover:border-[#38BDF8]/60 cursor-pointer"
                  >
                    Repescar antes de tiempo
                  </button>
                </div>
              ) : (
                <>
                  {!canLosePlayer && (
                    <div className="rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-2 text-xs text-[#FBBF24]">
                      Necesitas mantener al menos 12 futbolistas en la plantilla activa.
                    </div>
                  )}
                  <div className="flex items-center justify-between text-xs text-[#7C8EA3]">
                    <span>Negociación de préstamo con opción u obligación de compra</span>
                    <span className="font-mono">Paciencia: <strong className={loanPatience <= 1 ? 'text-[#F87171]' : 'text-[#F0F4F8]'}>{loanPatience}/3</strong></span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-xs text-[#8B9CB0] sm:col-span-2">
                      <span>Club destino</span>
                      <select
                        value={selectedDestId}
                        onChange={(e) => {
                          setSelectedDestId(e.target.value);
                          setLoanPatience(3);
                          setLoanDone('none');
                          setLoanCounter(null);
                        }}
                        className="w-full rounded-lg border border-[#28384B] bg-[#111923] px-3 py-2 text-sm text-[#F0F4F8] focus:border-[#10B981]"
                      >
                        {loanDestinations.map((d) => (
                          <option key={d.clubId} value={d.clubId}>
                            {d.clubName} ({d.country} · {d.league === 'primera' ? '1ª' : '2ª'} Div · Rep {d.reputationCurrent})
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1 text-xs text-[#8B9CB0]">
                      <span>Cargo de cesión ($)</span>
                      <input
                        type="number"
                        min={0}
                        step={100000}
                        value={loanFee}
                        onChange={(e) => setLoanFee(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full rounded-lg border border-[#28384B] bg-[#111923] px-3 py-2 font-mono text-sm text-[#F0F4F8] focus:border-[#10B981]"
                      />
                    </label>

                    <label className="space-y-1 text-xs text-[#8B9CB0]">
                      <span>Duración</span>
                      <select
                        value={durationRounds}
                        onChange={(e) => setDurationRounds(Number(e.target.value))}
                        className="w-full rounded-lg border border-[#28384B] bg-[#111923] px-3 py-2 text-sm text-[#F0F4F8] focus:border-[#10B981]"
                      >
                        <option value={8}>8 jornadas (media temporada)</option>
                        <option value={16}>16 jornadas (temporada completa)</option>
                      </select>
                    </label>

                    <div className="space-y-1 text-xs text-[#8B9CB0]">
                      <span>% salario que cubre el destino</span>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[40, 60, 80, 100].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => setSalaryPct(pct)}
                            className={`rounded-md border py-1.5 font-mono text-xs cursor-pointer ${
                              salaryPct === pct
                                ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                                : 'border-[#28384B] bg-[#111923] text-[#94A3B8] hover:text-white'
                            }`}
                          >
                            {pct}%
                          </button>
                        ))}
                      </div>
                    </div>

                    <label className="space-y-1 text-xs text-[#8B9CB0]">
                      <span>Opción de compra ($, 0 = sin opción)</span>
                      <input
                        type="number"
                        min={0}
                        step={250000}
                        value={buyOption}
                        onChange={(e) => setBuyOption(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full rounded-lg border border-[#28384B] bg-[#111923] px-3 py-2 font-mono text-sm text-[#F0F4F8] focus:border-[#10B981]"
                      />
                      {buyOption > 0 && (
                        <label className="mt-1 inline-flex items-center gap-1.5 text-[11px] text-[#CBD5E1] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isMandatoryBuy}
                            onChange={(e) => setIsMandatoryBuy(e.target.checked)}
                            className="accent-[#10B981]"
                          />
                          Obligación de compra al finalizar
                        </label>
                      )}
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={loanDone !== 'none' || !canLosePlayer || !activeDest}
                      onClick={handleSubmitLoan}
                      className="rounded-lg bg-[#10B981] px-4 py-2 text-sm font-semibold text-[#062118] hover:bg-[#34D399] disabled:opacity-45 cursor-pointer"
                    >
                      Proponer cesión
                    </button>
                    {loanCounter && loanDone === 'none' && (
                      <button
                        type="button"
                        onClick={applyLoanCounter}
                        className="rounded-lg border border-[#F59E0B]/60 bg-[#F59E0B]/10 px-4 py-2 text-sm font-medium text-[#FBBF24] hover:bg-[#F59E0B]/20 cursor-pointer"
                      >
                        Aceptar contraoferta ({formatCompactEuro(loanCounter.fee)} · {loanCounter.salaryPct}% sal.)
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5 rounded-lg border border-[#1E2B3A] bg-[#0B1117] p-3 text-xs">
                    {loanLog.map((entry, idx) => (
                      <div key={idx} className={logColor(entry.tone)}>• {entry.text}</div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {tab === 'transferible' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 rounded-lg border border-[#1E2B3A] bg-[#111923] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-sm font-medium text-[#F0F4F8]">
                    Estado en el mercado: <span className={listed ? 'text-[#FBBF24]' : 'text-[#8B9CB0]'}>{listed ? 'Transferible' : 'No transferible'}</span>
                  </div>
                  <div className="text-xs text-[#7C8EA3]">
                    Tasación actual: Local {formatCompactEuro(valuation.sameCountry)} · SA {formatCompactEuro(valuation.southAmerica)} · EU {formatCompactEuro(valuation.europe)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={100000}
                    step={250000}
                    value={askingPrice}
                    onChange={(e) => setAskingPrice(Math.max(100000, Number(e.target.value) || 0))}
                    aria-label="Precio pedido"
                    className="w-32 rounded-lg border border-[#28384B] bg-[#0B1117] px-2.5 py-1.5 font-mono text-xs text-[#F0F4F8]"
                  />
                  <button
                    type="button"
                    onClick={() => handleToggleListedSave(!listed)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      listed
                        ? 'border border-[#28384B] text-[#CBD5E1] hover:text-white'
                        : 'bg-[#F59E0B] text-[#1A1204] hover:bg-[#FBBF24]'
                    }`}
                  >
                    {listed ? 'Quitar lista' : 'Poner transferible'}
                  </button>
                </div>
              </div>

              {activeOffer && (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {saleOffers.map((offer) => (
                      <button
                        key={offer.id}
                        type="button"
                        onClick={() => selectOffer(offer)}
                        className={`rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                          activeOffer.id === offer.id
                            ? 'border-[#10B981] bg-[#10B981]/10'
                            : 'border-[#1E2B3A] bg-[#111923] hover:border-[#28384B]'
                        }`}
                      >
                        <div className="text-xs font-semibold text-[#F0F4F8] truncate">{offer.buyerClub}</div>
                        <div className="font-mono text-sm font-bold text-[#34D399] tabular-nums">{formatCompactEuro(offer.amount)}</div>
                        <div className="text-[11px] text-[#7C8EA3] uppercase">{offer.buyerRegion === 'europa' ? 'Europa' : offer.buyerRegion === 'sudamerica' ? 'Sudamérica' : 'Mismo país'}</div>
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#7C8EA3]">
                    <span>Contraofertar a <strong className="text-[#F0F4F8]">{activeOffer.buyerClub}</strong></span>
                    <span className="font-mono">Paciencia: <strong className={salePatience <= 1 ? 'text-[#F87171]' : 'text-[#F0F4F8]'}>{salePatience}/3</strong></span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-xs text-[#8B9CB0]">
                      <span>Monto exigido ($)</span>
                      <input
                        type="number"
                        min={100000}
                        step={250000}
                        value={requestedFee}
                        onChange={(e) => setRequestedFee(Math.max(100000, Number(e.target.value) || 0))}
                        className="w-full rounded-lg border border-[#28384B] bg-[#111923] px-3 py-2 font-mono text-sm text-[#F0F4F8]"
                      />
                    </label>
                    <div className="space-y-1 text-xs text-[#8B9CB0]">
                      <span>% futura venta</span>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[0, 10, 15, 20].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => setRequestedSellOn(pct)}
                            className={`rounded-md border py-1.5 font-mono text-xs cursor-pointer ${
                              requestedSellOn === pct
                                ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                                : 'border-[#28384B] bg-[#111923] text-[#94A3B8] hover:text-white'
                            }`}
                          >
                            {pct}%
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={saleDone !== 'none' || !canLosePlayer}
                      onClick={handleSubmitSaleCounter}
                      className="rounded-lg bg-[#10B981] px-4 py-2 text-sm font-semibold text-[#062118] hover:bg-[#34D399] disabled:opacity-45 cursor-pointer"
                    >
                      Enviar contraoferta
                    </button>
                    <button
                      type="button"
                      disabled={saleDone !== 'none' || !canLosePlayer}
                      onClick={() =>
                        onAcceptSale({
                          playerId: player.id,
                          buyerClub: activeOffer.buyerClub,
                          amount: activeOffer.amount,
                          sellOnPct: 0,
                        })
                      }
                      className="rounded-lg border border-[#28384B] bg-[#111923] px-3.5 py-2 text-xs font-medium text-[#E2E8F0] hover:border-[#10B981]/60 disabled:opacity-45 cursor-pointer"
                    >
                      Aceptar {formatCompactEuro(activeOffer.amount)}
                    </button>
                    {saleCounter && saleDone === 'none' && (
                      <button
                        type="button"
                        onClick={applySaleCounter}
                        className="rounded-lg border border-[#F59E0B]/60 bg-[#F59E0B]/10 px-3.5 py-2 text-xs font-medium text-[#FBBF24] hover:bg-[#F59E0B]/20 cursor-pointer"
                      >
                        Cerrar en {formatCompactEuro(saleCounter.amount)}{saleCounter.sellOn > 0 ? ` + ${saleCounter.sellOn}%` : ''}
                      </button>
                    )}
                  </div>

                  <div className="space-y-1.5 rounded-lg border border-[#1E2B3A] bg-[#0B1117] p-3 text-xs">
                    {saleLog.map((entry, idx) => (
                      <div key={idx} className={logColor(entry.tone)}>• {entry.text}</div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'rescindir' && (
            <div className="space-y-4">
              {!canLosePlayer && (
                <div className="rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-2 text-xs text-[#FBBF24]">
                  No puedes rescindir si quedas con menos de 12 futbolistas en la plantilla.
                </div>
              )}
              <div className="flex items-center justify-between text-xs text-[#7C8EA3]">
                <span>Indemnización legal (100%): <strong className="font-mono text-[#F87171]">{formatCompactEuro(fullSeverance)}</strong></span>
                <span className="font-mono">Paciencia: <strong className={termPatience <= 1 ? 'text-[#F87171]' : 'text-[#F0F4F8]'}>{termPatience}/3</strong></span>
              </div>

              <div className="space-y-1.5 text-xs text-[#8B9CB0]">
                <span>Propuesta de acuerdo mutuo (% de la indemnización)</span>
                <div className="grid grid-cols-4 gap-2">
                  {[40, 60, 80, 100].map((pct) => {
                    const amount = Math.round(((fullSeverance * pct) / 100) / 25_000) * 25_000;
                    return (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setTermPct(pct)}
                        className={`rounded-lg border p-2.5 text-center transition-colors cursor-pointer ${
                          termPct === pct
                            ? 'border-[#F87171] bg-[#F87171]/10 text-[#F0F4F8]'
                            : 'border-[#28384B] bg-[#111923] text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        <div className="font-mono text-sm font-bold">{pct}%</div>
                        <div className="font-mono text-[11px]">{formatCompactEuro(amount)}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={termDone !== 'none' || !canLosePlayer}
                  onClick={handleSubmitTermination}
                  className="rounded-lg bg-[#EF4444] px-4 py-2 text-sm font-semibold text-white hover:bg-[#F87171] disabled:opacity-45 cursor-pointer"
                >
                  Negociar rescisión ({termPct}%)
                </button>
                {termCounter && termDone === 'none' && (
                  <button
                    type="button"
                    disabled={!canLosePlayer}
                    onClick={() => payTermination(termCounter.amount)}
                    className="rounded-lg border border-[#F59E0B]/60 bg-[#F59E0B]/10 px-4 py-2 text-xs font-medium text-[#FBBF24] hover:bg-[#F59E0B]/20 cursor-pointer"
                  >
                    Aceptar {termCounter.pct}% ({formatCompactEuro(termCounter.amount)})
                  </button>
                )}
              </div>

              <div className="space-y-1.5 rounded-lg border border-[#1E2B3A] bg-[#0B1117] p-3 text-xs">
                {termLog.map((entry, idx) => (
                  <div key={idx} className={logColor(entry.tone)}>• {entry.text}</div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
