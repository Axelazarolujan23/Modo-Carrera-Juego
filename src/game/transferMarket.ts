/**
 * Motor dinámico de mercado vivo, guerras de pujas y fichajes bomba:
 * - Cada jornada los clubes de Sudamérica y Europa fichan activamente
 * - Las pujas pueden tener 0, 1, 2 o 3+ clubes compitiendo
 * - Si hay 2+ interesados se arma una guerra de pujas (suben montos o se bajan)
 * - Al pasar jornadas, cada puja termina en fichaje cerrado, retirada o «se queda»
 * - Ocurren fichajes bomba / «imposibles» que sacuden el mercado
 */

import { FIRST_NAMES, LAST_NAMES } from './data';
import { EUROPEAN_BUYERS, LEAGUES, SOUTH_AMERICAN_GIANTS } from './leagues';
import {
  ActiveBiddingWar,
  BiddingWarClub,
  CountryCode,
  LeagueRow,
  MarketFeedEvent,
  MarketPlayer,
  Player,
  SouthAmericanCountry,
  TransferOffer,
} from './types';
import { calculatePlayerValuations, formatCompactEuro, formatOfferMoney } from './valuation';

/**
 * Refleja un traspaso real en la plantilla (roster), media (overall) y tabla
 * de posiciones (allStandings) del club vendedor y comprador.
 */
export function applyRealTransferToClubs(params: {
  playerName: string;
  fromClubName?: string;
  toClubName?: string;
  isShock?: boolean;
  playerOverall?: number;
  clubRosters: Record<string, string[]>;
  clubOveralls: Record<string, number>;
  allStandings: Record<string, LeagueRow[]>;
}): {
  clubRosters: Record<string, string[]>;
  clubOveralls: Record<string, number>;
  allStandings: Record<string, LeagueRow[]>;
} {
  const { playerName, fromClubName, toClubName, isShock, playerOverall } = params;
  const nextRosters = { ...params.clubRosters };
  const nextOveralls = { ...params.clubOveralls };
  const nextStandings = { ...params.allStandings };

  const findByName = (name?: string) => {
    if (!name) return null;
    const norm = name.trim().toLowerCase();
    for (const league of LEAGUES) {
      const club = league.clubs.find((c) => c.name.trim().toLowerCase() === norm);
      if (club) return { league, club };
    }
    return null;
  };

  const updateStandingOverall = (leagueId: string, clubId: string, newOverall: number) => {
    const table = nextStandings[leagueId];
    if (!table) return;
    nextStandings[leagueId] = table.map((row) =>
      row.clubId === clubId ? { ...row, overall: newOverall } : row
    );
  };

  const seller = findByName(fromClubName);
  if (seller) {
    const currentRoster = nextRosters[seller.club.id] ? [...nextRosters[seller.club.id]] : [...seller.club.roster];
    const filtered = currentRoster.filter((n) => n.toLowerCase() !== playerName.toLowerCase());
    if (filtered.length >= 4) {
      nextRosters[seller.club.id] = filtered;
    }
    const baseOvr = nextOveralls[seller.club.id] ?? seller.club.overall;
    const drop = isShock || (playerOverall && playerOverall >= baseOvr + 2) ? 1 : 0;
    if (drop > 0) {
      const newOvr = Math.max(56, baseOvr - drop);
      nextOveralls[seller.club.id] = newOvr;
      updateStandingOverall(seller.league.id, seller.club.id, newOvr);
    }
  }

  const buyer = findByName(toClubName);
  if (buyer) {
    const currentRoster = nextRosters[buyer.club.id] ? [...nextRosters[buyer.club.id]] : [...buyer.club.roster];
    if (!currentRoster.some((n) => n.toLowerCase() === playerName.toLowerCase())) {
      nextRosters[buyer.club.id] = [playerName, ...currentRoster].slice(0, 18);
    }
    const baseOvr = nextOveralls[buyer.club.id] ?? buyer.club.overall;
    const boost = isShock || (playerOverall && playerOverall >= baseOvr - 1) ? 1 : 0;
    if (boost > 0) {
      const newOvr = Math.min(94, baseOvr + boost);
      nextOveralls[buyer.club.id] = newOvr;
      updateStandingOverall(buyer.league.id, buyer.club.id, newOvr);
    }
  }

  return {
    clubRosters: nextRosters,
    clubOveralls: nextOveralls,
    allStandings: nextStandings,
  };
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function roundStep(val: number, step = 250_000): number {
  return Math.max(250_000, Math.round(val / step) * step);
}

const SHOCK_HEADLINES = [
  '¡FICHAJE BOMBA!',
  '¡GOLPE SOBRE LA MESA!',
  '¡TRASPASO IMPOSIBLE!',
  '¡ROBO DEL MERCADO!',
];

const STAY_REASONS = [
  'Prefirió quedarse para jugar la Copa Internacional.',
  'La directiva rechazó la última oferta y declaró al jugador intransferible.',
  'El futbolista priorizó seguir siendo ídolo en su club.',
  'No hubo acuerdo salarial y se quedará al menos una temporada más.',
];

interface BuyerOption {
  name: string;
  country: CountryCode;
  region: 'mismo_pais' | 'sudamerica' | 'europa';
}

function sampleBiddersForMarketPlayer(
  mp: MarketPlayer,
  desiredCount: number
): BuyerOption[] {
  const val = calculatePlayerValuations(mp);
  const chosen: BuyerOption[] = [];
  const used = new Set<string>([mp.clubName]);

  const pools: BuyerOption[] = [];

  // Same country giants
  SOUTH_AMERICAN_GIANTS.filter((c) => c.country === mp.originCountry && c.name !== mp.clubName).forEach((c) =>
    pools.push({ name: c.name, country: c.country, region: 'mismo_pais' })
  );
  // Cross-border South America
  SOUTH_AMERICAN_GIANTS.filter((c) => c.country !== mp.originCountry && c.name !== mp.clubName).forEach((c) =>
    pools.push({ name: c.name, country: c.country, region: 'sudamerica' })
  );
  // Europe (much more likely with real European pull, rare shock punt otherwise)
  if (val.hasEuropeanPull || Math.random() < 0.16) {
    EUROPEAN_BUYERS.forEach((e) => pools.push({ name: e.name, country: 'EU', region: 'europa' }));
  }

  const shuffled = [...pools].sort(() => Math.random() - 0.5);
  for (const candidate of shuffled) {
    if (chosen.length >= desiredCount) break;
    if (used.has(candidate.name)) continue;
    used.add(candidate.name);
    chosen.push(candidate);
  }
  return chosen;
}

function createWarFromMarketPlayer(
  mp: MarketPlayer,
  forceMinBidders?: number,
  allowShock = false
): ActiveBiddingWar | null {
  const val = calculatePlayerValuations(mp);
  // Realistic variable bidder count: 1, 2, or 3 (occasionally weighted to 2-3 for drama)
  const roll = Math.random();
  const count =
    forceMinBidders ?? (roll < 0.25 ? 1 : roll < 0.68 ? 2 : 3);
  const bidders = sampleBiddersForMarketPlayer(mp, count);
  if (bidders.length === 0) return null;

  const isShock = allowShock && Math.random() < 0.28;
  const bids: BiddingWarClub[] = bidders.map((b) => {
    const base =
      b.region === 'europa'
        ? val.europe
        : b.region === 'sudamerica'
        ? val.southAmerica
        : val.sameCountry;
    const shockMult = isShock ? 1.25 + Math.random() * 0.28 : 0.9 + Math.random() * 0.16;
    return {
      clubName: b.name,
      country: b.country,
      region: b.region,
      amount: roundStep(base * shockMult),
      status: 'activa',
    };
  });

  bids.sort((a, b) => b.amount - a.amount);

  return {
    id: `war-${mp.id}-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    marketPlayerId: mp.id,
    playerName: mp.name,
    fromClub: mp.clubName,
    originCountry: mp.originCountry,
    position: mp.position,
    age: mp.age,
    overall: mp.overall,
    potential: mp.potential,
    bids,
    roundsLeft: 1 + Math.floor(Math.random() * 3), // Resolves fast in 1-3 matchdays!
    daysLeft: 1 + Math.floor(Math.random() * 2), // 1-2 días en ventana diaria
    status: 'en_curso',
    isShockDeal: isShock,
  };
}

function generateAiTransferEvent(
  season: number,
  round: number,
  userClubName: string
): MarketFeedEvent {
  const isShock = Math.random() < 0.26;
  const seller = pick(SOUTH_AMERICAN_GIANTS.filter((c) => c.name !== userClubName));
  const useEuropean = isShock ? Math.random() < 0.58 : Math.random() < 0.3;
  const buyer = useEuropean
    ? { name: pick(EUROPEAN_BUYERS).name, isEu: true }
    : {
        name: pick(
          SOUTH_AMERICAN_GIANTS.filter(
            (c) => c.name !== seller.name && c.name !== userClubName
          )
        ).name,
        isEu: false,
      };

  const name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
  const amount = isShock
    ? roundStep((useEuropean ? 28_000_000 : 12_000_000) * (0.85 + Math.random() * 0.9), 500_000)
    : roundStep((useEuropean ? 14_000_000 : 4_200_000) * (0.65 + Math.random() * 1.1), 250_000);

  const amountText = useEuropean
    ? `${formatOfferMoney(amount, 'europa').primary} (${formatOfferMoney(amount, 'europa').secondary})`
    : formatCompactEuro(amount);

  if (isShock) {
    const tag = pick(SHOCK_HEADLINES);
    return {
      id: `mf-shock-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
      season,
      round,
      type: 'bomba',
      headline: `${tag} ${buyer.name} cerró a ${name} (${amountText})`,
      detail: `Operación relámpago desde ${seller.name}. Nadie esperaba un acuerdo tan alto en esta ventana.`,
      playerName: name,
      fromClub: seller.name,
      toClub: buyer.name,
      amount,
    };
  }

  return {
    id: `mf-tr-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
    season,
    round,
    type: 'transfer',
    headline: `${buyer.name} fichó a ${name} por ${amountText}`,
    detail: `Traspaso cerrado procedente de ${seller.name}.`,
    playerName: name,
    fromClub: seller.name,
    toClub: buyer.name,
    amount,
  };
}

/**
 * Inicializa un mercado vivo desde la Jornada 1:
 * 3 pujas activas (con 1, 2 o 3 clubes) + 5 movimientos recientes (incluida una bomba).
 */
export function buildInitialMarketActivity(
  globalMarket: MarketPlayer[],
  userClubName: string
): {
  activeBiddingWars: ActiveBiddingWar[];
  marketFeed: MarketFeedEvent[];
} {
  const pool = [...globalMarket].sort(() => Math.random() - 0.5).slice(0, 3);
  const activeBiddingWars: ActiveBiddingWar[] = [];
  const marketFeed: MarketFeedEvent[] = [];

  for (const mp of pool) {
    const war = createWarFromMarketPlayer(mp, undefined, true);
    if (!war) continue;
    activeBiddingWars.push(war);
    const clubsText = war.bids.map((b) => b.clubName).join(', ');
    marketFeed.push({
      id: `mf-init-${war.id}`,
      season: 1,
      round: 1,
      type: war.isShockDeal ? 'bomba' : 'puja',
      headline:
        war.bids.length >= 2
          ? `Guerra de pujas por ${war.playerName} (${war.bids.length} clubes)`
          : `${war.bids[0].clubName} abrió oferta por ${war.playerName}`,
      detail: `${clubsText} compiten por el jugador de ${war.fromClub}. Tope actual: ${formatCompactEuro(war.bids[0].amount)}.`,
      playerName: war.playerName,
      fromClub: war.fromClub,
      toClub: war.bids[0].clubName,
      amount: war.bids[0].amount,
    });
  }

  for (let i = 0; i < 4; i += 1) {
    marketFeed.push(generateAiTransferEvent(1, 1, userClubName));
  }

  return { activeBiddingWars, marketFeed };
}

/**
 * Procesa el movimiento completo del mercado al avanzar cada jornada:
 * 1) Guerra de pujas sobre las ofertas recibidas por jugadores del usuario
 * 2) Avance y resolución de pujas IA en globalMarket (vendido / se queda / retirada)
 * 3) Nuevas pujas y fichajes bomba entre clubes de Sudamérica y Europa
 */
export function processWeeklyMarket(params: {
  season: number;
  round: number;
  userClubName: string;
  userCountry: SouthAmericanCountry;
  userPlayers: Player[];
  globalMarket: MarketPlayer[];
  transferOffers: TransferOffer[];
  activeBiddingWars: ActiveBiddingWar[];
  marketFeed: MarketFeedEvent[];
  clubRosters: Record<string, string[]>;
  clubOveralls: Record<string, number>;
  allStandings: Record<string, LeagueRow[]>;
}): {
  nextGlobalMarket: MarketPlayer[];
  nextTransferOffers: TransferOffer[];
  nextBiddingWars: ActiveBiddingWar[];
  nextMarketFeed: MarketFeedEvent[];
  nextClubRosters: Record<string, string[]>;
  nextClubOveralls: Record<string, number>;
  nextAllStandings: Record<string, LeagueRow[]>;
  marketHeadline?: string;
} {
  const {
    season,
    round,
    userClubName,
    userPlayers,
    globalMarket,
    transferOffers,
    activeBiddingWars,
    marketFeed,
  } = params;

  let nextClubRosters = { ...params.clubRosters };
  let nextClubOveralls = { ...params.clubOveralls };
  let nextAllStandings = { ...params.allStandings };

  const newEvents: MarketFeedEvent[] = [];
  let marketHeadline: string | undefined;

  // -------------------------------------------------------------------------
  // 1) USER INCOMING OFFERS: Bidding war escalations, withdrawals & expiry
  // -------------------------------------------------------------------------
  const offersByPlayer = new Map<string, TransferOffer[]>();
  for (const off of transferOffers) {
    const arr = offersByPlayer.get(off.playerId) || [];
    arr.push(off);
    offersByPlayer.set(off.playerId, arr);
  }

  const nextTransferOffers: TransferOffer[] = [];
  for (const [playerId, list] of offersByPlayer.entries()) {
    const player = userPlayers.find((p) => p.id === playerId && !p.onLoan);
    if (!player) continue;

    // Sort highest first
    const sorted = [...list].sort((a, b) => b.amount - a.amount);
    const highest = sorted[0];

    for (let i = 0; i < sorted.length; i += 1) {
      const off = sorted[i];
      const nextExp = off.expiresInRounds - 1;

      if (nextExp <= 0) {
        newEvents.push({
          id: `mf-exp-${off.id}-${round}`,
          season,
          round,
          type: 'retirada',
          headline: `${off.buyerClub} se bajó de la puja por ${off.playerName}`,
          detail: `El plazo venció tras ofertar ${formatCompactEuro(off.amount)}.`,
          playerName: off.playerName,
          fromClub: userClubName,
          toClub: off.buyerClub,
          amount: off.amount,
        });
        continue;
      }

      // If 2+ clubs compete for user's player, trailing bidders may escalate OR pull out!
      if (sorted.length >= 2 && off.id !== highest.id) {
        const actionRoll = Math.random();
        if (actionRoll < 0.42) {
          // BIDDING WAR RAISE!
          const raised = roundStep(Math.max(off.amount * 1.12, highest.amount * (1.04 + Math.random() * 0.08)));
          const prevAmt = off.amount;
          nextTransferOffers.push({
            ...off,
            amount: raised,
            previousAmount: prevAmt,
            isWarRaise: true,
            bidRound: (off.bidRound || 1) + 1,
            expiresInRounds: Math.max(nextExp, 2),
            reason: `¡Guerra de pujas! Subió de ${formatCompactEuro(prevAmt)} para superar a ${highest.buyerClub}.`,
            interestTier: 'Alta',
          });
          const ev: MarketFeedEvent = {
            id: `mf-war-${off.id}-${round}`,
            season,
            round,
            type: 'puja',
            headline: `¡Guerra por ${off.playerName}! ${off.buyerClub} subió a ${formatCompactEuro(raised)}`,
            detail: `Contraofertó para superar la puja de ${highest.buyerClub} (${formatCompactEuro(highest.amount)}).`,
            playerName: off.playerName,
            fromClub: userClubName,
            toClub: off.buyerClub,
            amount: raised,
          };
          newEvents.push(ev);
          marketHeadline = marketHeadline || ev.headline;
          continue;
        }
        if (actionRoll > 0.78) {
          // Pull out because rival bid got too rich
          newEvents.push({
            id: `mf-drop-${off.id}-${round}`,
            season,
            round,
            type: 'retirada',
            headline: `${off.buyerClub} se retiró de la negociación por ${off.playerName}`,
            detail: `No quiso igualar los ${formatCompactEuro(highest.amount)} de ${highest.buyerClub}.`,
            playerName: off.playerName,
            fromClub: userClubName,
            toClub: off.buyerClub,
            amount: off.amount,
          });
          continue;
        }
      }

      nextTransferOffers.push({ ...off, expiresInRounds: nextExp, isWarRaise: false });
    }
  }

  // -------------------------------------------------------------------------
  // 2) GLOBAL MARKET AI BIDDING WARS: escalate, drop out, sell or stay!
  // -------------------------------------------------------------------------
  let nextGlobalMarket = [...globalMarket];
  const nextBiddingWars: ActiveBiddingWar[] = [];

  for (const war of activeBiddingWars) {
    if (war.status !== 'en_curso') {
      // Keep recently resolved wars briefly (1 extra round) so user sees outcome
      if (war.roundsLeft > 0) {
        nextBiddingWars.push({ ...war, roundsLeft: war.roundsLeft - 1 });
      }
      continue;
    }

    const activeBids = war.bids.filter((b) => b.status !== 'retirada');
    const highest = [...activeBids].sort((a, b) => b.amount - a.amount)[0];

    // Escalate or withdraw among active clubs
    const updatedBids: BiddingWarClub[] = war.bids.map((bid) => {
      if (bid.status === 'retirada' || !highest) return bid;
      if (activeBids.length >= 2 && bid.clubName !== highest.clubName) {
        const r = Math.random();
        if (r < 0.45) {
          return {
            ...bid,
            amount: roundStep(Math.max(bid.amount * 1.11, highest.amount * (1.03 + Math.random() * 0.08))),
            status: 'subida' as const,
          };
        }
        if (r > 0.76) {
          newEvents.push({
            id: `mf-aidrop-${war.id}-${bid.clubName}-${round}`,
            season,
            round,
            type: 'retirada',
            headline: `${bid.clubName} se bajó de la puja por ${war.playerName}`,
            detail: `Consideró excesivo el precio en la guerra de ofertas con ${highest.clubName}.`,
            playerName: war.playerName,
            fromClub: war.fromClub,
            toClub: bid.clubName,
            amount: bid.amount,
          });
          return { ...bid, status: 'retirada' as const };
        }
      }
      return { ...bid, status: 'activa' as const };
    });

    updatedBids.sort((a, b) => {
      if (a.status === 'retirada' && b.status !== 'retirada') return 1;
      if (b.status === 'retirada' && a.status !== 'retirada') return -1;
      return b.amount - a.amount;
    });

    const stillActive = updatedBids.filter((b) => b.status !== 'retirada');
    const nextRoundsLeft = war.roundsLeft - 1;

    if (stillActive.length === 0) {
      const ev: MarketFeedEvent = {
        id: `mf-stay-${war.id}-${round}`,
        season,
        round,
        type: 'se_queda',
        headline: `${war.playerName} se queda en ${war.fromClub}`,
        detail: 'Todos los interesados se retiraron de la operación.',
        playerName: war.playerName,
        fromClub: war.fromClub,
      };
      newEvents.push(ev);
      nextBiddingWars.push({
        ...war,
        bids: updatedBids,
        roundsLeft: 1,
        status: 'se_queda',
        resolutionText: ev.detail,
      });
      continue;
    }

    if (nextRoundsLeft <= 0) {
      const winner = stillActive[0];
      const staysChance = war.isShockDeal ? 0.14 : 0.28;
      if (Math.random() < staysChance) {
        const reason = pick(STAY_REASONS);
        const ev: MarketFeedEvent = {
          id: `mf-stay-${war.id}-${round}`,
          season,
          round,
          type: 'se_queda',
          headline: `${war.playerName} se queda en ${war.fromClub} (rechaza ${formatCompactEuro(winner.amount)})`,
          detail: reason,
          playerName: war.playerName,
          fromClub: war.fromClub,
          toClub: winner.clubName,
          amount: winner.amount,
        };
        newEvents.push(ev);
        nextBiddingWars.push({
          ...war,
          bids: updatedBids,
          roundsLeft: 1,
          status: 'se_queda',
          resolutionText: reason,
        });
      } else {
        // SOLD! Remove from current club in globalMarket (actually moves clubs!)
        const isShock = Boolean(war.isShockDeal || winner.region === 'europa' && winner.amount >= 25_000_000);
        const ev: MarketFeedEvent = {
          id: `mf-sold-${war.id}-${round}`,
          season,
          round,
          type: isShock ? 'bomba' : 'transfer',
          headline: isShock
            ? `${pick(SHOCK_HEADLINES)} ${winner.clubName} ganó la puja por ${war.playerName} (${formatCompactEuro(winner.amount)})`
            : `${winner.clubName} cerró a ${war.playerName} por ${formatCompactEuro(winner.amount)}`,
          detail: `Deja ${war.fromClub}${stillActive.length > 1 ? ` tras superar a ${stillActive.slice(1).map((b) => b.clubName).join(', ')}` : ''}.`,
          playerName: war.playerName,
          fromClub: war.fromClub,
          toClub: winner.clubName,
          amount: winner.amount,
        };
        newEvents.push(ev);
        if (isShock) marketHeadline = marketHeadline || ev.headline;
        nextGlobalMarket = nextGlobalMarket.filter((m) => m.id !== war.marketPlayerId);
        // Apply real roster & overall impact to seller and buyer clubs!
        const applied = applyRealTransferToClubs({
          playerName: war.playerName,
          fromClubName: war.fromClub,
          toClubName: winner.clubName,
          isShock,
          playerOverall: war.overall,
          clubRosters: nextClubRosters,
          clubOveralls: nextClubOveralls,
          allStandings: nextAllStandings,
        });
        nextClubRosters = applied.clubRosters;
        nextClubOveralls = applied.clubOveralls;
        nextAllStandings = applied.allStandings;
        nextBiddingWars.push({
          ...war,
          bids: updatedBids,
          roundsLeft: 1,
          status: 'vendido',
          isShockDeal: isShock,
          resolutionText: `Fichado por ${winner.clubName} (${formatCompactEuro(winner.amount)}).`,
        });
      }
      continue;
    }

    // Still ongoing!
    const topBidder = stillActive[0];
    if (stillActive.some((b) => b.status === 'subida')) {
      newEvents.push({
        id: `mf-raise-${war.id}-${round}`,
        season,
        round,
        type: 'puja',
        headline: `Guerra al rojo vivo: ${topBidder.clubName} lidera por ${war.playerName} (${formatCompactEuro(topBidder.amount)})`,
        detail: `${stillActive.length} clubes siguen en carrera. Quedan ${nextRoundsLeft} j.`,
        playerName: war.playerName,
        fromClub: war.fromClub,
        toClub: topBidder.clubName,
        amount: topBidder.amount,
      });
    }
    nextBiddingWars.push({ ...war, bids: updatedBids, roundsLeft: nextRoundsLeft });
  }

  // -------------------------------------------------------------------------
  // 3) Spawn 1-2 NEW active bidding wars on globalMarket players
  // -------------------------------------------------------------------------
  const activeMarketIds = new Set(nextBiddingWars.filter((w) => w.status === 'en_curso').map((w) => w.marketPlayerId));
  const openWarsCount = activeMarketIds.size;
  if (openWarsCount < 5 && nextGlobalMarket.length > 0) {
    const candidates = nextGlobalMarket
      .filter((m) => !activeMarketIds.has(m.id))
      .sort(() => Math.random() - 0.5)
      .slice(0, openWarsCount < 2 ? 2 : 1);

    for (const mp of candidates) {
      const war = createWarFromMarketPlayer(mp, undefined, true);
      if (!war) continue;
      nextBiddingWars.unshift(war);
      newEvents.push({
        id: `mf-new-${war.id}`,
        season,
        round,
        type: war.isShockDeal ? 'bomba' : 'puja',
        headline:
          war.bids.length >= 2
            ? `${war.bids.length} clubes inician puja por ${war.playerName}`
            : `${war.bids[0].clubName} presenta oferta por ${war.playerName}`,
        detail: `${war.bids.map((b) => b.clubName).join(', ')} negocian con ${war.fromClub}. Tope: ${formatCompactEuro(war.bids[0].amount)}.`,
        playerName: war.playerName,
        fromClub: war.fromClub,
        toClub: war.bids[0].clubName,
        amount: war.bids[0].amount,
      });
    }
  }

  // -------------------------------------------------------------------------
  // 4) Always simulate 2-3 bustling background transfers (incl. surprise bombs!)
  // -------------------------------------------------------------------------
  const bgCount = 2 + (Math.random() < 0.55 ? 1 : 0);
  for (let i = 0; i < bgCount; i += 1) {
    const ev = generateAiTransferEvent(season, round, userClubName);
    newEvents.push(ev);
    const applied = applyRealTransferToClubs({
      playerName: ev.playerName,
      fromClubName: ev.fromClub,
      toClubName: ev.toClub,
      isShock: ev.type === 'bomba',
      clubRosters: nextClubRosters,
      clubOveralls: nextClubOveralls,
      allStandings: nextAllStandings,
    });
    nextClubRosters = applied.clubRosters;
    nextClubOveralls = applied.clubOveralls;
    nextAllStandings = applied.allStandings;
    if (ev.type === 'bomba' && !marketHeadline) {
      marketHeadline = ev.headline;
    }
  }

  const nextMarketFeed = [...newEvents.reverse(), ...marketFeed].slice(0, 45);

  return {
    nextGlobalMarket,
    nextTransferOffers,
    nextBiddingWars: nextBiddingWars.slice(0, 12),
    nextMarketFeed,
    nextClubRosters,
    nextClubOveralls,
    nextAllStandings,
    marketHeadline,
  };
}

/**
 * Avance diario del mercado («Simular días»: +1 o +2 días como máximo por clic).
 * Respeta las ventanas independientes de Sudamérica (USD) y Europa (EUR):
 * - Si un club no tiene su ventana abierta, no puede cerrar compras nuevas.
 * - Las pujas activas y ofertas recibidas tienen cuenta regresiva de 1-2 días:
 *   al agotarse pueden cerrarse, escalar o bajarse/desaparecer.
 */
export function processDailyMarket(params: {
  days: number;
  season: number;
  round: number;
  saOpen: boolean;
  euOpen: boolean;
  userClubName: string;
  userPlayers: Player[];
  globalMarket: MarketPlayer[];
  transferOffers: TransferOffer[];
  activeBiddingWars: ActiveBiddingWar[];
  marketFeed: MarketFeedEvent[];
  clubRosters: Record<string, string[]>;
  clubOveralls: Record<string, number>;
  allStandings: Record<string, LeagueRow[]>;
}): {
  nextGlobalMarket: MarketPlayer[];
  nextTransferOffers: TransferOffer[];
  nextBiddingWars: ActiveBiddingWar[];
  nextMarketFeed: MarketFeedEvent[];
  nextClubRosters: Record<string, string[]>;
  nextClubOveralls: Record<string, number>;
  nextAllStandings: Record<string, LeagueRow[]>;
  headline?: string;
} {
  const { days, season, round, saOpen, euOpen, userClubName, userPlayers } = params;
  const clampedDays = Math.max(1, Math.min(2, days));
  let nextGlobalMarket = [...params.globalMarket];
  let nextClubRosters = { ...params.clubRosters };
  let nextClubOveralls = { ...params.clubOveralls };
  let nextAllStandings = { ...params.allStandings };
  const newEvents: MarketFeedEvent[] = [];
  let headline: string | undefined;

  // 1) Daily decay on incoming user offers (can expire/vanish in 1-2 days!)
  const nextTransferOffers: TransferOffer[] = [];
  for (const off of params.transferOffers) {
    const windowOpen = off.buyerRegion === 'europa' ? euOpen : saOpen;
    if (!windowOpen) {
      newEvents.push({
        id: `mf-day-close-${off.id}-${Date.now()}`,
        season,
        round,
        type: 'retirada',
        headline: `${off.buyerClub} cerró su oferta por ${off.playerName} (mercado ${off.buyerRegion === 'europa' ? 'EU' : 'SA'} cerrado)`,
        detail: 'La ventana cerró antes de concretarse la venta.',
        playerName: off.playerName,
        fromClub: userClubName,
        toClub: off.buyerClub,
        amount: off.amount,
      });
      continue;
    }

    const prevDays = off.daysLeft ?? Math.min(2, Math.max(1, off.expiresInRounds));
    const left = prevDays - clampedDays;
    if (left <= 0) {
      const ev: MarketFeedEvent = {
        id: `mf-day-exp-${off.id}-${Date.now()}`,
        season,
        round,
        type: 'retirada',
        headline: `${off.buyerClub} se bajó de la puja por ${off.playerName}`,
        detail: `Expiró el plazo de ${prevDays} ${prevDays === 1 ? 'día' : 'días'} (${formatOfferMoney(off.amount, off.buyerRegion).primary}).`,
        playerName: off.playerName,
        fromClub: userClubName,
        toClub: off.buyerClub,
        amount: off.amount,
      };
      newEvents.push(ev);
      headline = headline || ev.headline;
      continue;
    }

    // Small chance to raise offer on the last day
    const player = userPlayers.find((p) => p.id === off.playerId);
    if (player && Math.random() < 0.25) {
      const raised = roundStep(off.amount * (1.06 + Math.random() * 0.08));
      nextTransferOffers.push({
        ...off,
        amount: raised,
        previousAmount: off.amount,
        isWarRaise: true,
        daysLeft: Math.max(1, left),
        reason: `Mejoró su oferta antes del cierre diario (${formatOfferMoney(off.amount, off.buyerRegion).primary} → ${formatOfferMoney(raised, off.buyerRegion).primary}).`,
      });
    } else {
      nextTransferOffers.push({ ...off, daysLeft: left });
    }
  }

  // 2) Daily decay/resolution on global AI bidding wars
  const nextBiddingWars: ActiveBiddingWar[] = [];
  for (const war of params.activeBiddingWars) {
    if (war.status !== 'en_curso') {
      continue; // Clean resolved items on day skip so the live board stays fresh
    }

    const prevDays = war.daysLeft ?? Math.min(2, Math.max(1, war.roundsLeft));
    const left = prevDays - clampedDays;

    // Filter out clubs whose regional window is closed
    const updatedBids: BiddingWarClub[] = war.bids.map((b) => {
      const open = b.region === 'europa' ? euOpen : saOpen;
      if (!open && b.status !== 'retirada') {
        return { ...b, status: 'retirada' as const };
      }
      return b;
    });
    const activeBids = updatedBids.filter((b) => b.status !== 'retirada');

    if (activeBids.length === 0 || left <= 0) {
      if (activeBids.length === 0 || Math.random() < 0.42) {
        const ev: MarketFeedEvent = {
          id: `mf-day-stay-${war.id}-${Date.now()}`,
          season,
          round,
          type: 'se_queda',
          headline: `${war.playerName} se queda en ${war.fromClub}`,
          detail: activeBids.length === 0
            ? 'Los interesados cerraron su ventana de fichajes.'
            : 'La puja expiró sin acuerdo tras agotarse el plazo.',
          playerName: war.playerName,
          fromClub: war.fromClub,
        };
        newEvents.push(ev);
        headline = headline || ev.headline;
        nextBiddingWars.push({
          ...war,
          bids: updatedBids,
          daysLeft: 0,
          roundsLeft: 0,
          status: 'se_queda',
          resolutionText: ev.detail,
        });
      } else {
        const winner = [...activeBids].sort((a, b) => b.amount - a.amount)[0];
        const isShock = Boolean(war.isShockDeal || (winner.region === 'europa' && winner.amount >= 25_000_000));
        const moneyTxt = formatOfferMoney(winner.amount, winner.region).primary;
        const ev: MarketFeedEvent = {
          id: `mf-day-sold-${war.id}-${Date.now()}`,
          season,
          round,
          type: isShock ? 'bomba' : 'transfer',
          headline: isShock
            ? `${pick(SHOCK_HEADLINES)} ${winner.clubName} cerró a ${war.playerName} (${moneyTxt})`
            : `${winner.clubName} cerró el fichaje de ${war.playerName} (${moneyTxt})`,
          detail: `Operación cerrada desde ${war.fromClub} al cumplirse el plazo de la puja.`,
          playerName: war.playerName,
          fromClub: war.fromClub,
          toClub: winner.clubName,
          amount: winner.amount,
        };
        newEvents.push(ev);
        headline = headline || ev.headline;
        nextGlobalMarket = nextGlobalMarket.filter((m) => m.id !== war.marketPlayerId);
        const applied = applyRealTransferToClubs({
          playerName: war.playerName,
          fromClubName: war.fromClub,
          toClubName: winner.clubName,
          isShock,
          playerOverall: war.overall,
          clubRosters: nextClubRosters,
          clubOveralls: nextClubOveralls,
          allStandings: nextAllStandings,
        });
        nextClubRosters = applied.clubRosters;
        nextClubOveralls = applied.clubOveralls;
        nextAllStandings = applied.allStandings;
        nextBiddingWars.push({
          ...war,
          bids: updatedBids,
          daysLeft: 0,
          roundsLeft: 0,
          status: 'vendido',
          isShockDeal: isShock,
          resolutionText: `Fichado por ${winner.clubName} (${moneyTxt}).`,
        });
      }
      continue;
    }

    // Still open: escalate a bid occasionally
    const top = [...activeBids].sort((a, b) => b.amount - a.amount)[0];
    const escalated = updatedBids.map((b) => {
      if (b.status === 'retirada' || b.clubName === top.clubName || activeBids.length < 2) return b;
      if (Math.random() < 0.45) {
        return {
          ...b,
          amount: roundStep(Math.max(b.amount * 1.1, top.amount * 1.05)),
          status: 'subida' as const,
        };
      }
      return b;
    });
    nextBiddingWars.push({ ...war, bids: escalated, daysLeft: left });
  }

  // 3) Spawn a fresh bidding war if at least one window is open
  if ((saOpen || euOpen) && nextBiddingWars.filter((w) => w.status === 'en_curso').length < 4 && nextGlobalMarket.length > 0) {
    const existingIds = new Set(nextBiddingWars.map((w) => w.marketPlayerId));
    const candidate = nextGlobalMarket.find((m) => !existingIds.has(m.id));
    if (candidate) {
      const war = createWarFromMarketPlayer(candidate, undefined, true);
      if (war) {
        // Filter out bidders whose window is closed
        const validBids = war.bids.filter((b) => (b.region === 'europa' ? euOpen : saOpen));
        if (validBids.length > 0) {
          war.bids = validBids;
          war.daysLeft = 1 + Math.floor(Math.random() * 2); // 1 o 2 días
          nextBiddingWars.unshift(war);
          const ev: MarketFeedEvent = {
            id: `mf-day-new-${war.id}`,
            season,
            round,
            type: war.isShockDeal ? 'bomba' : 'puja',
            headline: `Nueva puja relámpago por ${war.playerName} (${war.daysLeft}d)`,
            detail: `${validBids.map((b) => b.clubName).join(', ')} negocian con ${war.fromClub}.`,
            playerName: war.playerName,
            fromClub: war.fromClub,
            toClub: validBids[0].clubName,
            amount: validBids[0].amount,
          };
          newEvents.push(ev);
          headline = headline || ev.headline;
        }
      }
    }
  }

  // 4) Occasional background AI signing while a window is open
  if ((saOpen || euOpen) && Math.random() < 0.72) {
    const ev = generateAiTransferEvent(season, round, userClubName);
    newEvents.push(ev);
    const applied = applyRealTransferToClubs({
      playerName: ev.playerName,
      fromClubName: ev.fromClub,
      toClubName: ev.toClub,
      isShock: ev.type === 'bomba',
      clubRosters: nextClubRosters,
      clubOveralls: nextClubOveralls,
      allStandings: nextAllStandings,
    });
    nextClubRosters = applied.clubRosters;
    nextClubOveralls = applied.clubOveralls;
    nextAllStandings = applied.allStandings;
    if (!headline && ev.type === 'bomba') headline = ev.headline;
  }

  return {
    nextGlobalMarket,
    nextTransferOffers,
    nextBiddingWars: nextBiddingWars.slice(0, 12),
    nextMarketFeed: [...newEvents.reverse(), ...params.marketFeed].slice(0, 45),
    nextClubRosters,
    nextClubOveralls,
    nextAllStandings,
    headline,
  };
}

