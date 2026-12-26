/**
 * Motor realista de gestión contractual de la plantilla:
 * - Renovación de contrato (salario, años, cláusula de rescisión, prima de firma)
 * - Cesión / préstamo (cargo, % salario cubierto, opción u obligación de compra)
 * - Transferible y negociación de venta (precio pedido, contraofertas, % futura venta)
 * - Rescisión de contrato (indemnización legal y acuerdo mutuo)
 */

import { ClubRecord } from './clubsDb';
import { estimateSalary } from './data';
import { DivisionLevel, Player, SouthAmericanCountry } from './types';
import { calculatePlayerValuations, formatCompactEuro } from './valuation';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function roundStep(val: number, step: number): number {
  return Math.round(val / step) * step;
}

// =========================================================================
// 1. RENOVACIÓN DE CONTRATO (con cláusula de rescisión)
// =========================================================================

export interface RenewalEvaluation {
  status: 'accepted' | 'counter' | 'rejected';
  message: string;
  counterSalary?: number;
  counterClause?: number;
  counterBonus?: number;
  patienceLeft: number;
}

export function getExpectedRenewalTerms(
  player: Player,
  country: SouthAmericanCountry,
  division: DivisionLevel
): { salary: number; clause: number; signingBonus: number; recommendedYears: number } {
  const val = calculatePlayerValuations({
    overall: player.overall,
    age: player.age,
    potential: player.potential,
    reputation: player.reputation,
    position: player.position,
    originCountry: country,
    goalsLiga: player.goalsLiga,
    goalsCopa: player.goalsCopa,
    goalsInt: player.goalsInt,
    matchesInt: player.matchesInt,
    avgRating: player.avgRating,
  });
  const baseSalary = Math.max(
    player.salary,
    estimateSalary(player.overall, player.position, division)
  );
  const growthMult =
    player.age <= 22 && player.potential - player.overall >= 5 ? 1.24 :
    player.form === 'Óptima' ? 1.16 :
    player.form === 'Baja' ? 0.94 : 1.06;

  const salary = Math.max(5_000, roundStep(baseSalary * growthMult, 1_000));
  const clauseBase = player.age <= 23 ? val.europe * 2.2 : val.europe * 1.6;
  const clause = Math.max(1_500_000, roundStep(clauseBase, 500_000));
  const signingBonus = roundStep(salary * 5.5, 50_000);
  const recommendedYears = player.age <= 23 ? 4 : player.age <= 28 ? 3 : 2;
  return { salary, clause, signingBonus, recommendedYears };
}

export function evaluateRenewalOffer(params: {
  player: Player;
  country: SouthAmericanCountry;
  division: DivisionLevel;
  salary: number;
  years: number;
  releaseClause: number;
  signingBonus: number;
  patienceLeft: number;
}): RenewalEvaluation {
  const { player, country, division, salary, years, releaseClause, signingBonus, patienceLeft } = params;
  const expected = getExpectedRenewalTerms(player, country, division);

  // Too high a release clause relative to salary upsets players (especially young prospects)
  const clauseRatio = releaseClause / Math.max(1, expected.clause);
  const clausePenalty =
    clauseRatio > 1.8 ? (clauseRatio - 1.5) * 48 :
    clauseRatio > 1.3 ? (clauseRatio - 1.2) * 26 :
    clauseRatio < 0.85 ? -10 : 0; // Low clause = easier escape route, player likes it!

  const wageRatio = salary / Math.max(1, expected.salary);
  const bonusBoost = clamp((signingBonus / Math.max(50_000, expected.signingBonus) - 0.6) * 14, -8, 18);
  const yearPenalty =
    player.age <= 22 && years >= 5 ? 10 :
    player.age >= 31 && years === 1 ? 8 : 0;

  const satisfaction = wageRatio * 74 + bonusBoost - clausePenalty - yearPenalty + (player.listedForTransfer ? -14 : 0);

  if (satisfaction >= 78) {
    return {
      status: 'accepted',
      patienceLeft,
      message: `${player.name} acepta renovar por ${years} ${years === 1 ? 'año' : 'años'} con cláusula de ${formatCompactEuro(releaseClause)} y ${formatCompactEuro(salary)}/jornada.`,
    };
  }

  const nextPatience = patienceLeft - 1;
  if (nextPatience <= 0) {
    return {
      status: 'rejected',
      patienceLeft: 0,
      message: `El agente de ${player.name} rompió las conversaciones de renovación por diferencias en salario y cláusula.`,
    };
  }

  const counterSalary = roundStep(Math.max(salary * 1.12, expected.salary * (clauseRatio > 1.35 ? 1.15 : 1.0)), 1_000);
  const counterClause = roundStep(Math.min(releaseClause, expected.clause * 1.25), 500_000);
  const counterBonus = roundStep(Math.max(signingBonus, expected.signingBonus), 50_000);

  const hint =
    clausePenalty > 15
      ? `considera excesiva la cláusula de ${formatCompactEuro(releaseClause)}`
      : `pide mejorar el salario fijo y la prima de firma`;

  return {
    status: 'counter',
    patienceLeft: nextPatience,
    counterSalary,
    counterClause: Math.max(1_000_000, counterClause),
    counterBonus,
    message: `El representante de ${player.name} ${hint}. Contraoferta: ${formatCompactEuro(counterSalary)}/j, cláusula máx. ${formatCompactEuro(Math.max(1_000_000, counterClause))} y prima ${formatCompactEuro(counterBonus)}.`,
  };
}

// =========================================================================
// 2. CESIÓN / PRÉSTAMO (con opción u obligación de compra)
// =========================================================================

export interface LoanDestination {
  clubId: string;
  clubName: string;
  country: SouthAmericanCountry;
  league: 'primera' | 'segunda';
  reputationCurrent: number;
  budgetBase: number;
  idealForPlayer: boolean;
}

export interface LoanEvaluation {
  status: 'accepted' | 'counter' | 'rejected';
  message: string;
  counterFee?: number;
  counterSalaryPct?: number;
  counterBuyOption?: number;
  patienceLeft: number;
}

export function getLoanDestinations(
  player: Player,
  userClubId: string,
  clubs: Record<string, ClubRecord>
): LoanDestination[] {
  const candidates = Object.values(clubs)
    .filter((c) => c.id !== userClubId && c.reputationCurrent >= 46 && c.reputationCurrent <= 82)
    .map((c) => {
      const targetDiff = Math.abs(c.reputationCurrent - (player.overall - 6));
      return {
        clubId: c.id,
        clubName: c.name,
        country: c.country,
        league: c.league,
        reputationCurrent: c.reputationCurrent,
        budgetBase: c.budgetBase,
        idealForPlayer: c.league === 'segunda' || c.reputationCurrent < player.overall,
        score: targetDiff + (player.age <= 22 && c.youthAcademy >= 7 ? -4 : 0),
      };
    })
    .sort((a, b) => a.score - b.score);

  return candidates.slice(0, 8).map(({ score: _score, ...rest }) => rest);
}

export function evaluateLoanOffer(params: {
  player: Player;
  destination: LoanDestination;
  country: SouthAmericanCountry;
  loanFee: number;
  salaryCoveredPct: number; // 40 | 60 | 80 | 100
  buyOption: number;        // 0 = sin opción
  isMandatoryBuy: boolean;
  durationRounds: number;   // 8 | 16
  patienceLeft: number;
}): LoanEvaluation {
  const {
    player,
    destination,
    country,
    loanFee,
    salaryCoveredPct,
    buyOption,
    isMandatoryBuy,
    patienceLeft,
  } = params;

  const val = calculatePlayerValuations({
    overall: player.overall,
    age: player.age,
    potential: player.potential,
    reputation: player.reputation,
    position: player.position,
    originCountry: country,
  });

  // Destination willingness scales with club budget & reputation
  const maxFee = destination.budgetBase * (destination.league === 'primera' ? 0.08 : 0.045);
  const feeRatio = loanFee / Math.max(250_000, maxFee);
  const wageDemand =
    (salaryCoveredPct - 60) * 0.48; // Asking 100% salary covered costs ~19 willingness points

  const optionPenalty =
    buyOption <= 0
      ? 0
      : isMandatoryBuy
      ? clamp((buyOption / Math.max(500_000, val.sameCountry) - 0.85) * 65, -8, 45)
      : clamp((buyOption / Math.max(500_000, val.southAmerica) - 1.1) * 35, -6, 28);

  const ageBonus = player.age <= 22 ? 12 : player.age >= 30 ? -12 : 0;
  const willingness = 76 + ageBonus - feeRatio * 24 - wageDemand - optionPenalty;

  if (willingness >= 50) {
    const optText =
      buyOption > 0
        ? ` con ${isMandatoryBuy ? 'obligación' : 'opción'} de compra de ${formatCompactEuro(buyOption)}`
        : ' sin opción de compra';
    return {
      status: 'accepted',
      patienceLeft,
      message: `${destination.clubName} acepta la cesión de ${player.name} (cargo ${formatCompactEuro(loanFee)}, cubren ${salaryCoveredPct}% del salario${optText}).`,
    };
  }

  const nextPatience = patienceLeft - 1;
  if (nextPatience <= 0) {
    return {
      status: 'rejected',
      patienceLeft: 0,
      message: `${destination.clubName} se retira de la operación de préstamo por ${player.name}.`,
    };
  }

  const counterFee = roundStep(Math.max(0, loanFee * 0.65), 100_000);
  const counterSalaryPct = Math.max(40, salaryCoveredPct - 20);
  const counterBuyOption = buyOption > 0 ? roundStep(buyOption * 0.82, 250_000) : 0;

  return {
    status: 'counter',
    patienceLeft: nextPatience,
    counterFee,
    counterSalaryPct,
    counterBuyOption,
    message: `${destination.clubName} ve cara la cesión. Contraoferta: cargo ${formatCompactEuro(counterFee)}, pagan ${counterSalaryPct}% del salario${counterBuyOption > 0 ? ` y compra de ${formatCompactEuro(counterBuyOption)}` : ''}.`,
  };
}

// =========================================================================
// 3. TRANSFERIBLE Y CONTRAOFERTA DE VENTA
// =========================================================================

export interface SaleCounterEvaluation {
  status: 'accepted' | 'counter' | 'rejected';
  message: string;
  counterAmount?: number;
  counterSellOn?: number;
  patienceLeft: number;
}

export function evaluateSaleCounterOffer(params: {
  player: Player;
  buyerClub: string;
  currentBid: number;
  buyerMaxBudget: number;
  requestedFee: number;
  requestedSellOn: number; // 0 | 10 | 15 | 20
  patienceLeft: number;
}): SaleCounterEvaluation {
  const { buyerClub, currentBid, buyerMaxBudget, requestedFee, requestedSellOn, patienceLeft } = params;
  const sellOnCost = requestedSellOn * 0.011;
  const effectiveDemand = requestedFee * (1 + sellOnCost);
  const ratio = effectiveDemand / Math.max(1, buyerMaxBudget);

  if (requestedFee <= currentBid || ratio <= 0.96) {
    return {
      status: 'accepted',
      patienceLeft,
      message: `${buyerClub} acepta pagar ${formatCompactEuro(requestedFee)}${requestedSellOn > 0 ? ` + ${requestedSellOn}% futura venta` : ''}. ¡Traspaso cerrado!`,
    };
  }

  const nextPatience = patienceLeft - 1;
  if (nextPatience <= 0 || ratio > 1.38) {
    return {
      status: 'rejected',
      patienceLeft: 0,
      message: `${buyerClub} considera fuera de mercado tu contraoferta y abandona la puja.`,
    };
  }

  const stepped = Math.min(buyerMaxBudget * 0.98, (currentBid + requestedFee) / 2);
  const counterAmount = roundStep(Math.max(currentBid + 250_000, stepped), 250_000);
  const counterSellOn = Math.min(requestedSellOn, 10);

  return {
    status: 'counter',
    patienceLeft: nextPatience,
    counterAmount,
    counterSellOn,
    message: `${buyerClub} mejora su oferta a ${formatCompactEuro(counterAmount)}${counterSellOn > 0 ? ` con ${counterSellOn}% de futura venta` : ''}.`,
  };
}

// =========================================================================
// 4. RESCISIÓN DE CONTRATO (indemnización y mutuo acuerdo)
// =========================================================================

export interface TerminationEvaluation {
  status: 'accepted' | 'counter' | 'rejected';
  message: string;
  agreedIndemnity: number;
  counterPct?: number;
  patienceLeft: number;
}

/** Indemnización legal completa (~14 jornadas por año de contrato restante). */
export function calculateFullSeverance(player: Player): number {
  const remaining = Math.max(1, player.contractYears || 1);
  return roundStep(player.salary * 14 * remaining, 25_000);
}

export function evaluateTerminationOffer(params: {
  player: Player;
  indemnityPct: number; // 40 | 60 | 80 | 100
  patienceLeft: number;
}): TerminationEvaluation {
  const { player, indemnityPct, patienceLeft } = params;
  const full = calculateFullSeverance(player);
  const offered = roundStep((full * indemnityPct) / 100, 25_000);

  // Player eager to leave if backup, listed, old, or poor form
  const eagerFactor =
    (player.listedForTransfer ? 20 : 0) +
    (!player.starter ? 12 : -10) +
    (player.form === 'Baja' ? 10 : player.form === 'Óptima' ? -8 : 0) +
    (player.age >= 30 ? 8 : player.age <= 21 ? -10 : 0);

  const willingness = indemnityPct + eagerFactor;

  if (indemnityPct >= 100 || willingness >= 88) {
    return {
      status: 'accepted',
      patienceLeft,
      agreedIndemnity: offered,
      message: `${player.name} firma la rescisión (${indemnityPct}% de indemnización: ${formatCompactEuro(offered)}) y queda libre.`,
    };
  }

  const nextPatience = patienceLeft - 1;
  if (nextPatience <= 0) {
    return {
      status: 'rejected',
      patienceLeft: 0,
      agreedIndemnity: full,
      message: `${player.name} se niega a rescindir con rebaja. Solo saldrá si abonas el 100% legal o logras un traspaso.`,
    };
  }

  const counterPct = Math.min(100, Math.max(indemnityPct + 20, 80 - Math.round(eagerFactor / 2)));
  return {
    status: 'counter',
    patienceLeft: nextPatience,
    agreedIndemnity: roundStep((full * counterPct) / 100, 25_000),
    counterPct,
    message: `${player.name} rechaza el ${indemnityPct}%. Exige al menos el ${counterPct}% (${formatCompactEuro(roundStep((full * counterPct) / 100, 25_000))}) para rescindir.`,
  };
}
