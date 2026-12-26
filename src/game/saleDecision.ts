/**
 * Evalúa la decisión final del jugador cuando el club acepta una oferta de venta.
 * Como en el fútbol real, el club vendedor puede aceptar, pero el futbolista
 * debe estar de acuerdo con el destino para que el traspaso se cierre.
 */

import { ClubRecord } from './clubsDb';
import { BuyerRegion, Player, SouthAmericanCountry } from './types';
import { calculatePlayerValuations, formatCompactEuro } from './valuation';

export interface PlayerSaleDecision {
  agrees: boolean;
  willingness: number; // 0-100
  quote: string;
  reasons: Array<{ label: string; positive: boolean }>;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function evaluatePlayerSaleAgreement(params: {
  player: Player;
  userClubId: string;
  userClubName: string;
  userCountry: SouthAmericanCountry;
  buyerClub: string;
  buyerRegion: BuyerRegion;
  offerAmount: number;
  clubs: Record<string, ClubRecord>;
}): PlayerSaleDecision {
  const { player, userClubId, userClubName, userCountry, buyerClub, buyerRegion, offerAmount, clubs } = params;
  const userRec = clubs[userClubId];
  const userRep = userRec?.reputationCurrent ?? 70;
  const buyerRec = Object.values(clubs).find(
    (c) => c.name.toLowerCase() === buyerClub.toLowerCase()
  );
  const buyerRep =
    buyerRegion === 'europa'
      ? Math.max(84, userRep + 10)
      : buyerRec?.reputationCurrent ?? (buyerRegion === 'sudamerica' ? 76 : 70);

  const val = calculatePlayerValuations({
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
  });

  const reasons: Array<{ label: string; positive: boolean }> = [];
  let score = 54;

  // 1) Prestige & region pull
  if (buyerRegion === 'europa') {
    score += player.age <= 24 ? 26 : 16;
    reasons.push({ label: 'Salto deportivo y económico a Europa', positive: true });
  } else {
    const repDiff = buyerRep - userRep;
    if (repDiff >= 6) {
      score += 18;
      reasons.push({ label: `${buyerClub} tiene mayor peso actual (+${repDiff} rep.)`, positive: true });
    } else if (repDiff <= -8) {
      score -= 22;
      reasons.push({ label: `Siente que ir a ${buyerClub} es un retroceso deportivo`, positive: false });
    } else {
      score += 4;
      reasons.push({ label: `${buyerClub} es un proyecto competitivo`, positive: true });
    }
  }

  // 2) Transfer-listed & squad role
  if (player.listedForTransfer) {
    score += 22;
    reasons.push({ label: 'Está en lista de transferibles y acepta buscar salida', positive: true });
  } else if (!player.starter) {
    score += 15;
    reasons.push({ label: 'No es titular habitual y quiere sumar minutos', positive: true });
  } else if (player.goals >= 4 || player.form === 'Óptima') {
    score -= 12;
    reasons.push({ label: `Se siente clave en ${userClubName} (${player.goals} goles · forma ${player.form})`, positive: false });
  }

  // 3) Contract length
  if (player.contractYears <= 1) {
    score += 14;
    reasons.push({ label: 'Último año de contrato: abierto a cambiar de aire', positive: true });
  } else if (player.contractYears >= 4 && buyerRegion !== 'europa') {
    score -= 10;
    reasons.push({ label: `Tiene contrato largo (${player.contractYears} años) y está cómodo`, positive: false });
  }

  // 4) Financial pull of the bid
  const expectedVal = buyerRegion === 'europa' ? val.europe : buyerRegion === 'sudamerica' ? val.southAmerica : val.sameCountry;
  if (offerAmount >= expectedVal * 1.15) {
    score += 12;
    reasons.push({ label: `Oferta fuerte (${formatCompactEuro(offerAmount)}) con gran contrato esperado`, positive: true });
  } else if (offerAmount < expectedVal * 0.85) {
    score -= 8;
    reasons.push({ label: 'No le convence que lo vendan por debajo de su cotización', positive: false });
  }

  // Small natural human unpredictability
  score = clamp(Math.round(score + (Math.random() - 0.5) * 14), 10, 98);
  const agrees = score >= 52;

  const quote = agrees
    ? buyerRegion === 'europa'
      ? `«Es el sueño de mi carrera dar el salto a ${buyerClub}. Estoy de acuerdo con cerrar el traspaso.»`
      : player.listedForTransfer || !player.starter
      ? `«Entiendo la postura del club y quiero jugar más. Acepto irme a ${buyerClub}.»`
      : `«Agradezco todo lo vivido en ${userClubName}, pero estoy listo para el desafío en ${buyerClub}.»`
    : buyerRegion === 'mismo_pais'
    ? `«Respeto a ${buyerClub}, pero no quiero ir allí ahora. Prefiero quedarme en ${userClubName}.»`
    : `«No estoy convencido de salir en este momento. Rechazo el acuerdo y quiero seguir en ${userClubName}.»`;

  return { agrees, willingness: score, quote, reasons };
}
