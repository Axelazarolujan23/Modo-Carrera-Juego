import {
  CountryCode,
  GameState,
  MarketFeedEvent,
  MarketPlayer,
  Player,
  PreAgreement,
  TransferOffer,
} from './types';
import { formatCompactEuro } from './valuation';

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export const EUROPEAN_BUYERS = [
  'Real Madrid',
  'FC Barcelona',
  'Manchester City',
  'Liverpool',
  'Arsenal',
  'Chelsea',
  'Paris Saint-Germain',
  'Bayern Múnich',
  'Inter de Milán',
  'AC Milan',
  'Juventus',
  'Atlético de Madrid',
  'Benfica',
  'FC Porto',
  'Ajax',
  'Borussia Dortmund',
];

export const SOUTH_AMERICAN_BUYERS: Array<{ name: string; country: CountryCode }> = [
  { name: 'Flamengo', country: 'BR' },
  { name: 'Palmeiras', country: 'BR' },
  { name: 'Botafogo', country: 'BR' },
  { name: 'River Plate', country: 'AR' },
  { name: 'Boca Juniors', country: 'AR' },
  { name: 'Racing Club', country: 'AR' },
  { name: 'Atlético Nacional', country: 'CO' },
  { name: 'Millonarios', country: 'CO' },
  { name: 'Independiente del Valle', country: 'EC' },
  { name: 'Liga de Quito', country: 'EC' },
  { name: 'Colo-Colo', country: 'CL' },
  { name: 'Peñarol', country: 'UY' },
  { name: 'Alianza Lima', country: 'PE' },
  { name: 'Universitario', country: 'PE' },
  { name: 'Bolívar', country: 'BO' },
];

export interface HijackCheckResult {
  hijacked: boolean;
  rivalClub: string;
  rivalRegion: 'europa' | 'sudamerica';
  inflatedFee: number;
  message: string;
}

/**
 * Simula el "robo de fichaje" (gazump) estilo FC de consola:
 * aunque tengas acuerdo con el club o el jugador, un club rival puede irrumpir
 * encareciendo la operación o robándote al futbolista.
 */
export function checkForTransferHijack(
  player: MarketPlayer,
  currentFee: number,
  userClubName: string
): HijackCheckResult {
  const highDemand = player.overall >= 78 || player.potential >= 85 || player.age <= 22;
  const chance = highDemand ? 0.28 : 0.14;
  if (Math.random() > chance) {
    return {
      hijacked: false,
      rivalClub: '',
      rivalRegion: 'sudamerica',
      inflatedFee: currentFee,
      message: '',
    };
  }

  const isEuro = player.potential >= 84 || (player.overall >= 80 && Math.random() < 0.7);
  const rivalClub = isEuro
    ? pick(EUROPEAN_BUYERS)
    : pick(SOUTH_AMERICAN_BUYERS.filter((b) => b.name !== userClubName && b.name !== player.clubName)).name;
  const mult = isEuro ? 1.18 + Math.random() * 0.14 : 1.12 + Math.random() * 0.1;
  const inflatedFee = Math.round((currentFee * mult) / 100_000) * 100_000;

  return {
    hijacked: true,
    rivalClub,
    rivalRegion: isEuro ? 'europa' : 'sudamerica',
    inflatedFee,
    message: `¡${rivalClub} se metió a última hora por ${player.name}! Ofrecen ${formatCompactEuro(inflatedFee)} para robarte el fichaje.`,
  };
}

/**
 * Genera sondeos, contactos previos, rumores de cesión y preparación de ofertas
 * tanto en Europa como en Sudamérica (funciona incluso con el mercado CERRADO).
 */
export function generateDynamicRumors(params: {
  season: number;
  round: number;
  market: MarketPlayer[];
  userPlayers: Player[];
  userClubName: string;
  saOpen: boolean;
  euOpen: boolean;
  count?: number;
}): MarketFeedEvent[] {
  const { season, round, market, userPlayers, userClubName, saOpen, euOpen, count = 2 } = params;
  const out: MarketFeedEvent[] = [];

  for (let i = 0; i < count; i += 1) {
    const r = Math.random();
    const target = market.length > 0 ? pick(market) : null;
    const isEuroClub = Math.random() < 0.56;
    const buyer = isEuroClub
      ? pick(EUROPEAN_BUYERS)
      : pick(SOUTH_AMERICAN_BUYERS.filter((b) => b.name !== userClubName)).name;

    if (r < 0.3 && userPlayers.length > 0) {
      // Rumor about one of the user's players being scouted / bid prepared
      const star = [...userPlayers]
        .filter((p) => !p.onLoan)
        .sort((a, b) => b.overall + b.potential * 0.3 - (a.overall + a.potential * 0.3))[
        Math.floor(Math.random() * Math.min(5, userPlayers.length))
      ];
      if (!star) continue;
      const isLoan = star.age <= 21 && Math.random() < 0.45;
      const est = Math.max(800_000, Math.round((star.marketValue * (isEuroClub ? 1.35 : 1.0)) / 100_000) * 100_000);
      out.push({
        id: `dyn-u-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        season,
        round,
        type: isLoan ? 'cesion_rumor' : 'sondeo',
        headline: isLoan
          ? `${buyer} prepara pedido de cesión por ${star.name}`
          : `${buyer} inicia sondeos por ${star.name} (${!saOpen && !euOpen ? 'pre-mercado' : 'oferta en camino'})`,
        detail: isLoan
          ? `Buscan foguear a la promesa de ${userClubName} con opción de compra.`
          : `El club ${isEuroClub ? 'europeo' : 'sudamericano'} valora preparar ~${formatCompactEuro(est)}.`,
        playerName: star.name,
        fromClub: userClubName,
        toClub: buyer,
        amount: est,
      });
      continue;
    }

    if (!target) continue;

    if (r < 0.56) {
      out.push({
        id: `dyn-pre-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        season,
        round,
        type: 'preacuerdo',
        headline: `${buyer} apalabra pre-acuerdo por ${target.name} (${target.clubName})`,
        detail: `Ya hay contactos avanzados con su entorno para cerrar la operación al abrir la ventana.`,
        playerName: target.name,
        fromClub: target.clubName,
        toClub: buyer,
      });
    } else if (r < 0.78) {
      const est = Math.max(1_000_000, Math.round((target.overall * 180_000 * (isEuroClub ? 1.5 : 1)) / 100_000) * 100_000);
      out.push({
        id: `dyn-con-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        season,
        round,
        type: 'contacto',
        headline: `${buyer} contacta formalmente al agente de ${target.name}`,
        detail: `Preparan propuesta cercana a ${formatCompactEuro(est)} pese a que el mercado ${saOpen || euOpen ? 'está al rojo vivo' : 'siga cerrado'}.`,
        playerName: target.name,
        fromClub: target.clubName,
        toClub: buyer,
        amount: est,
      });
    } else {
      out.push({
        id: `dyn-hij-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        season,
        round,
        type: 'robo',
        headline: `¡Alarma de robo! ${buyer} quiere arrebatar a ${target.name}`,
        detail: `Un rival directo rompió negociaciones ajenas con una oferta relámpago desde ${isEuroClub ? 'Europa' : 'Sudamérica'}.`,
        playerName: target.name,
        fromClub: target.clubName,
        toClub: buyer,
      });
    }
  }

  return out;
}

/**
 * Un club rico puede pagar la cláusula de rescisión de un jugador tuyo dinámicamente.
 */
export function maybeTriggerClauseActivation(state: GameState): {
  offer?: TransferOffer;
  feed?: MarketFeedEvent;
} {
  if (Math.random() > 0.14) return {};
  const candidates = state.players.filter((p) => !p.onLoan && p.releaseClause > 0 && p.overall >= 74);
  if (candidates.length === 0) return {};

  const target = pick(candidates);
  const isEuro = target.overall >= 77 || target.potential >= 84;
  const buyerObj = isEuro
    ? { name: pick(EUROPEAN_BUYERS), country: 'EU' as CountryCode, region: 'europa' as const }
    : (() => {
        const b = pick(SOUTH_AMERICAN_BUYERS.filter((x) => x.name !== state.clubName));
        return { name: b.name, country: b.country, region: 'sudamerica' as const };
      })();

  const offer: TransferOffer = {
    id: `off-clause-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    playerId: target.id,
    playerName: target.name,
    buyerClub: buyerObj.name,
    buyerCountry: buyerObj.country,
    buyerRegion: buyerObj.region,
    amount: target.releaseClause,
    reason: `¡CLÁUSULA ACTIVADA! ${buyerObj.name} deposita los ${formatCompactEuro(target.releaseClause)} íntegros.`,
    expiresInRounds: 1,
    interestTier: 'Alta',
  };

  const feed: MarketFeedEvent = {
    id: `mf-clause-${Date.now()}`,
    season: state.season,
    round: state.round,
    type: 'clausula',
    headline: `¡${buyerObj.name} activa la cláusula de ${target.name} (${formatCompactEuro(target.releaseClause)})!`,
    detail: `La decisión ahora depende del futbolista y de tu gestión en Ofertas recibidas.`,
    playerName: target.name,
    fromClub: state.clubName,
    toClub: buyerObj.name,
    amount: target.releaseClause,
  };

  return { offer, feed };
}

/**
 * Un jugador puede ponerse en rebeldía por querer irse a Europa/grande o exigir mejora salarial.
 */
export function maybeTriggerPlayerRebellion(state: GameState): {
  playerId?: string;
  reason?: string;
  feed?: MarketFeedEvent;
} {
  if (Math.random() > 0.16) return {};
  const candidates = state.players.filter(
    (p) => !p.onLoan && p.morale !== 'Rebelde' && (p.contractYears <= 1 || p.overall >= 76 || (!p.starter && p.overall >= 72))
  );
  if (candidates.length === 0) return {};

  const p = pick(candidates);
  const reason =
    !p.starter && p.overall >= 72
      ? 'Exige más minutos como titular o salir cedido/vendido.'
      : p.contractYears <= 1
      ? 'Último año de contrato: pide mejora salarial fuerte o carta de libertad.'
      : 'Un gigante internacional lo sondea y está presionando para forzar su traspaso.';

  const feed: MarketFeedEvent = {
    id: `mf-reb-${Date.now()}`,
    season: state.season,
    round: state.round,
    type: 'rebeldia',
    headline: `¡Rebeldía en el vestuario! ${p.name} presiona a ${state.clubName}`,
    detail: reason,
    playerName: p.name,
    fromClub: state.clubName,
  };

  return { playerId: p.id, reason, feed };
}

export function createPreAgreement(params: {
  player: MarketPlayer;
  dealType: 'compra' | 'cesion' | 'cesion_opcion' | 'cesion_obligatoria' | 'trueque';
  agreedFee: number;
  agreedSalary: number;
  windowTarget: string;
  swapPlayerName?: string;
}): PreAgreement {
  const { player, dealType, agreedFee, agreedSalary, windowTarget, swapPlayerName } = params;
  const noteMap: Record<typeof dealType, string> = {
    compra: `Compra pre-acordada con ${player.clubName} (${formatCompactEuro(agreedFee)}) para ${windowTarget}.`,
    cesion: `Cesión simple apalabrada con ${player.clubName} para ${windowTarget}.`,
    cesion_opcion: `Cesión con opción de compra (${formatCompactEuro(agreedFee)}) apalabrada para ${windowTarget}.`,
    cesion_obligatoria: `Cesión con obligación de compra (${formatCompactEuro(agreedFee)}) para ${windowTarget}.`,
    trueque: `Trueque apalabrado (${swapPlayerName || 'jugador'} + ${formatCompactEuro(agreedFee)}) para ${windowTarget}.`,
  };
  return {
    id: `pre-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
    marketPlayerId: player.id,
    playerName: player.name,
    fromClub: player.clubName,
    originCountry: player.originCountry,
    position: player.position,
    age: player.age,
    overall: player.overall,
    potential: player.potential,
    dealType,
    stage: 'apalabrado_club',
    agreedFee,
    agreedSalary,
    windowTarget,
    swapPlayerName,
    statusNote: noteMap[dealType],
    roundsToClose: 2,
  };
}
