import {
  COUNTRY_META,
  EUROPEAN_BUYERS,
  SOUTH_AMERICAN_GIANTS,
} from './leagues';
import {
  BuyerRegion,
  CountryCode,
  MarketPlayer,
  Player,
  Position,
  SouthAmericanCountry,
  TransferOffer,
  ValuationBreakdown,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function roundToNiceEuro(value: number): number {
  if (value >= 10_000_000) return Math.round(value / 500_000) * 500_000;
  if (value >= 2_000_000) return Math.round(value / 100_000) * 100_000;
  if (value >= 500_000) return Math.round(value / 50_000) * 50_000;
  return Math.max(100_000, Math.round(value / 25_000) * 25_000);
}

/** Tipo de cambio realista de referencia: 1 EUR ≈ 1.09 USD. */
export const EUR_TO_USD = 1.09;

export function usdToEur(amountUsd: number): number {
  return Math.round(amountUsd / EUR_TO_USD);
}

export function formatCompactEuro(amountUsd: number): string {
  const abs = Math.abs(amountUsd);
  const sign = amountUsd < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const millions = abs / 1_000_000;
    const text = millions >= 10 ? millions.toFixed(1) : millions.toFixed(2);
    return `${sign}${text.replace('.', ',').replace(/,0$/, '')} M $`;
  }
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)} mil $`;
  return `${sign}${Math.round(abs)} $`;
}

export function formatCompactEur(amountEur: number): string {
  const abs = Math.abs(amountEur);
  const sign = amountEur < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const millions = abs / 1_000_000;
    const text = millions >= 10 ? millions.toFixed(1) : millions.toFixed(2);
    return `${sign}${text.replace('.', ',').replace(/,0$/, '')} M €`;
  }
  if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)} mil €`;
  return `${sign}${Math.round(abs)} €`;
}

/**
 * Formatea precios de mercado de forma realista:
 * - Europa en Euros (€) con conversión real desde USD
 * - Sudamérica / mismo país en Dólares ($)
 */
export function formatOfferMoney(
  amountUsd: number,
  region: BuyerRegion
): { primary: string; secondary?: string } {
  if (region === 'europa') {
    const eur = usdToEur(amountUsd);
    return {
      primary: formatCompactEur(eur),
      secondary: `≈ ${formatCompactEuro(amountUsd)}`,
    };
  }
  return { primary: formatCompactEuro(amountUsd) };
}

/**
 * Determines whether a player genuinely commands strong European scouting interest:
 * - High-potential youth (age <= 23 & potential >= 83)
 * - Standout Copa Internacional performance (goalsInt >= 2 or strong avg rating)
 * - Dominant domestic goalscoring across Liga/Copa
 * - Proven South American star (overall >= 82 & reputation >= 80)
 */
export function hasRealEuropeanPull(input: {
  age: number;
  overall: number;
  potential: number;
  reputation: number;
  goalsLiga?: number;
  goalsCopa?: number;
  goalsInt?: number;
  matchesInt?: number;
  avgRating?: number;
}): boolean {
  const gLiga = input.goalsLiga || 0;
  const gCopa = input.goalsCopa || 0;
  const gInt = input.goalsInt || 0;
  const mInt = input.matchesInt || 0;
  const rating = input.avgRating || 6.8;

  const isWonderkid = input.age <= 23 && input.potential >= 83;
  const shinesInternationally = gInt >= 2 || (mInt >= 2 && rating >= 7.5);
  const dominatesDomestic = gLiga + gCopa >= 6 && input.overall >= 76;
  const provenStar = input.overall >= 82 && input.reputation >= 80;

  return isWonderkid || shinesInternationally || dominatesDomestic || provenStar;
}

export function calculatePlayerValuations(
  input: {
    overall: number;
    age: number;
    potential: number;
    reputation: number;
    position: Position;
    originCountry: CountryCode;
    goalsLiga?: number;
    goalsCopa?: number;
    goalsInt?: number;
    matchesInt?: number;
    avgRating?: number;
    benchmarkLocal?: number;
    benchmarkSA?: number;
    benchmarkEU?: number;
  },
  excludeClubName?: string
): ValuationBreakdown {
  const { overall, age, potential, reputation, position, originCountry } = input;
  const gLiga = input.goalsLiga || 0;
  const gCopa = input.goalsCopa || 0;
  const gInt = input.goalsInt || 0;

  const posFactor =
    position === 'DEL' ? 1.2 :
    position === 'MED' ? 1.08 :
    position === 'DEF' ? 0.94 :
    0.84;

  const ageFactor =
    age <= 19 ? 1.28 :
    age <= 22 ? 1.22 :
    age <= 25 ? 1.12 :
    age <= 27 ? 1.02 :
    age <= 29 ? 0.88 :
    age <= 31 ? 0.66 :
    0.42;

  const potentialGap = Math.max(0, potential - overall);
  const potentialFactor =
    age <= 23
      ? 1 + potentialGap * 0.072
      : age <= 26
      ? 1 + potentialGap * 0.036
      : 1 + potentialGap * 0.01;

  // Performance multiplier driven by real match competitions!
  const performanceFactor = clamp(
    1 + gLiga * 0.025 + gCopa * 0.05 + gInt * 0.12,
    0.94,
    1.65
  );

  // Reputation / "nombre"
  const reputationFactor = clamp(0.76 + Math.pow(reputation / 70, 1.55) * 0.42, 0.72, 1.85);

  const leagueFactor =
    originCountry === 'EU' ? 1.55 : COUNTRY_META[originCountry]?.marketFactor || 0.9;

  const ratingBase = Math.pow(Math.max(overall - 54, 4), 2.55) * 1_650;
  const rawBase =
    ratingBase *
    posFactor *
    ageFactor *
    potentialFactor *
    reputationFactor *
    performanceFactor *
    leagueFactor;

  const baseValue = roundToNiceEuro(clamp(rawBase, 150_000, 95_000_000));
  const euPull = hasRealEuropeanPull(input) || Boolean(input.benchmarkEU);

  const sameCountry = input.benchmarkLocal ?? roundToNiceEuro(baseValue * 0.88);
  const southAmerica = input.benchmarkSA ?? roundToNiceEuro(baseValue * 1.18);

  const euMultiplier = euPull
    ? 1.82 +
      (reputation >= 80 ? 0.24 : reputation >= 74 ? 0.12 : 0) +
      (age <= 23 && potential >= 84 ? 0.25 : 0) +
      (gInt >= 2 ? 0.22 : 0)
    : 1.25;

  const europe = input.benchmarkEU ?? roundToNiceEuro(baseValue * euMultiplier);

  const localPool = SOUTH_AMERICAN_GIANTS.filter(
    (c) => c.country === originCountry && c.name !== excludeClubName
  );
  const saPool = SOUTH_AMERICAN_GIANTS.filter(
    (c) => c.country !== originCountry && c.name !== excludeClubName
  );

  const exampleLocalClub = localPool[0]?.name || (originCountry === 'BR' ? 'Flamengo' : 'Club local');
  const exampleSAClub = saPool[0]?.name || 'River Plate';
  const exampleEUClub = !euPull
    ? 'Sin puja fuerte aún'
    : reputation >= 84 || europe >= 35_000_000
    ? 'PSG'
    : reputation >= 78 || (age <= 22 && potential >= 85)
    ? 'FC Barcelona'
    : 'SL Benfica';

  return {
    baseValue,
    sameCountry,
    southAmerica,
    europe,
    ageFactor,
    potentialFactor,
    reputationFactor,
    performanceFactor,
    leagueFactor,
    exampleLocalClub,
    exampleSAClub,
    exampleEUClub,
    hasEuropeanPull: euPull,
  };
}

export function getBuyerRegion(
  buyerCountry: CountryCode,
  sellerCountry: CountryCode
): BuyerRegion {
  if (buyerCountry === 'EU') return 'europa';
  if (buyerCountry === sellerCountry) return 'mismo_pais';
  return 'sudamerica';
}

export function getBuyerPrice(
  player: Pick<
    MarketPlayer,
    | 'overall'
    | 'age'
    | 'potential'
    | 'reputation'
    | 'position'
    | 'originCountry'
    | 'benchmarkLocal'
    | 'benchmarkSA'
    | 'benchmarkEU'
  >,
  buyerCountry: CountryCode
): { price: number; region: BuyerRegion; valuation: ValuationBreakdown } {
  const valuation = calculatePlayerValuations(player);
  const region = getBuyerRegion(buyerCountry, player.originCountry);
  const price =
    region === 'mismo_pais'
      ? valuation.sameCountry
      : region === 'sudamerica'
      ? valuation.southAmerica
      : valuation.europe;
  return { price, region, valuation };
}

/**
 * Generates realistic competing offers anchored strictly to:
 * - true player potential & age
 * - real performance in Liga Nacional, Copa Nacional & Copa Internacional
 * - regional discrepancy (mismo país vs Sudamérica vs Europa)
 */
export function generateCompetingOffers(
  player: Player,
  userCountry: SouthAmericanCountry,
  userClubName: string,
  options?: { guaranteeAtLeastOne?: boolean }
): TransferOffer[] {
  const val = calculatePlayerValuations(
    {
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
    },
    userClubName
  );

  const jitter = () => 0.9 + Math.random() * 0.16;
  const offers: TransferOffer[] = [];
  const listedBoost = player.listedForTransfer ? 0.28 : 0;
  const formBoost = player.form === 'Óptima' ? 0.18 : player.form === 'Baja' ? -0.22 : 0;
  const perfBoost = Math.min(0.25, player.goalsLiga * 0.02 + player.goalsCopa * 0.04 + player.goalsInt * 0.08);

  // Realistic variable count: 0, 1, 2, or 3 bidders (NOT always 3!)
  const localChance = clamp(0.45 + listedBoost + formBoost + (player.overall >= 72 ? 0.15 : -0.1), 0.15, 0.92);
  const saChance = clamp(0.3 + listedBoost + perfBoost + (player.overall >= 75 ? 0.24 : -0.05) + (player.age <= 24 ? 0.12 : 0), 0.08, 0.88);
  const euChance = val.hasEuropeanPull
    ? clamp(0.38 + listedBoost * 0.6 + perfBoost + (player.potential >= 86 ? 0.25 : 0), 0.2, 0.9)
    : Math.random() < 0.05
    ? 1
    : 0;

  // 1) Local club (same country)
  if (Math.random() < localChance) {
    const localCandidates = SOUTH_AMERICAN_GIANTS.filter(
      (c) => c.country === userCountry && c.name !== userClubName
    );
    const localBuyer =
      localCandidates.length > 0
        ? localCandidates[Math.floor(Math.random() * localCandidates.length)]
        : { name: `Club Nacional (${COUNTRY_META[userCountry].name})`, country: userCountry };

    const localReason = player.listedForTransfer
      ? 'Aprovecha que está en lista de transferibles'
      : player.goalsCopa >= 2
      ? `Destacó en copa nacional (${player.goalsCopa} goles)`
      : player.goalsLiga >= 3
      ? `Buen rendimiento en liga local (${player.goalsLiga} goles)`
      : 'Interés de mercado doméstico';

    offers.push({
      id: `off-loc-${player.id}-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      playerId: player.id,
      playerName: player.name,
      buyerClub: localBuyer.name,
      buyerCountry: localBuyer.country,
      buyerRegion: 'mismo_pais',
      amount: roundToNiceEuro(val.sameCountry * jitter()),
      reason: localReason,
      expiresInRounds: 2 + Math.floor(Math.random() * 2),
      interestTier: player.goalsLiga + player.goalsCopa >= 4 ? 'Alta' : 'Oportunista',
      bidRound: 1,
    });
  }

  // 2) Cross-border South American offer
  if (Math.random() < saChance) {
    const saCandidates = SOUTH_AMERICAN_GIANTS.filter(
      (c) => c.country !== userCountry && c.name !== userClubName
    );
    const saBuyer = saCandidates[Math.floor(Math.random() * saCandidates.length)];
    const saReason =
      player.goalsInt >= 1
        ? `Lo siguieron tras marcar en Copa Internacional (${player.goalsInt} goles)`
        : player.goalsLiga >= 4
        ? `Interés continental por su regularidad (${player.goalsLiga} goles en liga)`
        : `Búsqueda continental desde ${COUNTRY_META[saBuyer.country].name}`;

    offers.push({
      id: `off-sa-${player.id}-${Date.now() + 1}-${Math.floor(Math.random() * 999)}`,
      playerId: player.id,
      playerName: player.name,
      buyerClub: saBuyer.name,
      buyerCountry: saBuyer.country,
      buyerRegion: 'sudamerica',
      amount: roundToNiceEuro(val.southAmerica * jitter()),
      reason: saReason,
      expiresInRounds: 2 + Math.floor(Math.random() * 2),
      interestTier: player.goalsInt >= 1 || player.overall >= 78 ? 'Alta' : 'Media',
      bidRound: 1,
    });
  }

  // 3) European offer (gated by real pull, plus rare shock scouting punt)
  if (euChance > 0 && Math.random() < euChance) {
    const euPool =
      player.overall >= 81 || player.potential >= 87 || player.goalsInt >= 2
        ? EUROPEAN_BUYERS.slice(0, 7)
        : EUROPEAN_BUYERS.slice(4);
    const euBuyer = euPool[Math.floor(Math.random() * euPool.length)];

    // Realistic EU pricing: sometimes overpays, sometimes matches SA, sometimes lowballs using European prestige
    const pricingRoll = Math.random();
    let euAmount: number;
    let euReason: string;
    let euTier: 'Alta' | 'Media' | 'Oportunista' = 'Alta';

    if (pricingRoll < 0.30) {
      euAmount = roundToNiceEuro(val.southAmerica * (0.72 + Math.random() * 0.18));
      euReason = 'Oferta a la baja desde Europa: apuestan a seducir al jugador con el salto de liga';
      euTier = 'Oportunista';
    } else if (pricingRoll < 0.60) {
      euAmount = roundToNiceEuro(val.southAmerica * (0.94 + Math.random() * 0.12));
      euReason = 'Propuesta europea similar al mercado sudamericano (con vidriera continental)';
      euTier = 'Media';
    } else {
      euAmount = roundToNiceEuro(val.europe * (0.95 + Math.random() * 0.17));
      if (player.goalsInt >= 2) {
        euReason = `Explosión en Copa Internacional (${player.goalsInt} goles) disparó su puja europea`;
      } else if (player.age <= 22 && player.potential >= 84) {
        euReason = `Apuesta de proyección europea (${player.age} años · Potencial ${player.potential})`;
      } else if (player.goalsLiga + player.goalsCopa >= 6) {
        euReason = `Rendimiento sobresaliente (${player.goalsLiga + player.goalsCopa} goles entre liga y copa)`;
      } else if (!val.hasEuropeanPull) {
        euReason = '¡Ojeo sorpresa desde Europa por seguimiento en video!';
      } else {
        euReason = 'Cotización internacional por jerarquía y nombre';
      }
    }

    offers.push({
      id: `off-eu-${player.id}-${Date.now() + 2}-${Math.floor(Math.random() * 999)}`,
      playerId: player.id,
      playerName: player.name,
      buyerClub: euBuyer.name,
      buyerCountry: 'EU',
      buyerRegion: 'europa',
      amount: euAmount,
      reason: euReason,
      expiresInRounds: 2,
      interestTier: euTier,
      bidRound: 1,
    });
  }

  if (offers.length === 0 && options?.guaranteeAtLeastOne) {
    const saCandidates = SOUTH_AMERICAN_GIANTS.filter(
      (c) => c.country !== userCountry && c.name !== userClubName
    );
    const saBuyer = saCandidates[Math.floor(Math.random() * saCandidates.length)];
    offers.push({
      id: `off-sa-${player.id}-${Date.now()}`,
      playerId: player.id,
      playerName: player.name,
      buyerClub: saBuyer.name,
      buyerCountry: saBuyer.country,
      buyerRegion: 'sudamerica',
      amount: roundToNiceEuro(val.southAmerica * jitter()),
      reason: 'Sondeo inicial de mercado continental',
      expiresInRounds: 3,
      interestTier: 'Media',
      bidRound: 1,
    });
  }

  return offers.sort((a, b) => b.amount - a.amount);
}
