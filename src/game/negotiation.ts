import { COUNTRY_META, findClubAnywhere } from './leagues';
import {
  DivisionLevel,
  LeagueRow,
  MarketPlayer,
  SouthAmericanCountry,
} from './types';
import { formatCompactEuro, getBuyerPrice } from './valuation';

export type TransferDifficulty = 'Accesible' | 'Media' | 'Difícil' | 'Muy difícil';
export type SquadRole = 'Suplente' | 'Rotación' | 'Titular clave' | 'Estrella';

export interface SellerContext {
  clubName: string;
  clubOverall: number;
  division: DivisionLevel;
  country: SouthAmericanCountry;
  rank: number;
  totalTeams: number;
  statusLabel: string;
  isRelegating: boolean;
  isTitleRace: boolean;
  isSameCountry: boolean;
  isDirectRival: boolean;
  askPrice: number;
  minAcceptPrice: number;
  marketRefPrice: number;
  difficulty: TransferDifficulty;
  difficultyScore: number; // 0-100
  reasons: string[];
}

export interface PlayerWillingness {
  score: number; // 0-100
  label: 'Muy interesado' | 'Interesado' | 'Duda' | 'Muy reticente' | 'Rechaza el destino';
  baseSalaryAsked: number;
  minSigningBonus: number;
  minRole: SquadRole;
  factors: Array<{ positive: boolean; text: string }>;
}

export interface ClubBidEvaluation {
  status: 'accepted' | 'counter' | 'rejected' | 'walked_away';
  message: string;
  counterAmount?: number;
  counterSellOn?: number;
  patienceLeft: number;
}

export interface PlayerContractEvaluation {
  status: 'accepted' | 'counter' | 'rejected';
  message: string;
  counterSalary?: number;
  counterBonus?: number;
  counterRole?: SquadRole;
  patienceLeft: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function roundNice(value: number): number {
  if (value >= 10_000_000) return Math.round(value / 250_000) * 250_000;
  if (value >= 2_000_000) return Math.round(value / 100_000) * 100_000;
  return Math.max(100_000, Math.round(value / 50_000) * 50_000);
}

function roundSalary(value: number): number {
  return Math.max(4_000, Math.round(value / 1_000) * 1_000);
}

function getClubStandingInfo(
  clubId: string,
  allStandings: Record<string, LeagueRow[]>
): { rank: number; total: number; overall: number } {
  for (const rows of Object.values(allStandings)) {
    const idx = rows.findIndex((r) => r.clubId === clubId);
    if (idx >= 0) {
      return { rank: idx + 1, total: rows.length, overall: rows[idx].overall };
    }
  }
  const found = findClubAnywhere(clubId);
  return { rank: 6, total: 16, overall: found?.club.overall || 75 };
}

/**
 * Computes how tough the selling club will be based on:
 * - their current league standing (relegation panic vs title race)
 * - rivalry (same country / same division)
 * - player importance (overall relative to club average)
 * - player potential/age/reputation
 */
export function buildSellerContext(
  player: MarketPlayer,
  userCountry: SouthAmericanCountry,
  userDivision: DivisionLevel,
  userClubOverall: number,
  userClubId: string,
  allStandings: Record<string, LeagueRow[]>
): SellerContext {
  const { price: marketRefPrice } = getBuyerPrice(player, userCountry);
  const clubInfo = getClubStandingInfo(player.clubId, allStandings);
  const sellerInfo = findClubAnywhere(player.clubId);
  const sellerLeague = sellerInfo?.league;
  const sellerCountry = (sellerLeague?.country || player.originCountry) as SouthAmericanCountry;
  const sellerDiv = (sellerLeague?.division || player.division) as DivisionLevel;
  const totalTeams = clubInfo.total || 16;
  const rank = clubInfo.rank;
  const relegCount = sellerLeague?.relegCount || 2;
  const isRelegating = rank > Math.max(1, totalTeams - relegCount - 1);
  const isTitleRace = rank <= 3;
  const isSameCountry = sellerCountry === userCountry;
  const isDirectRival = isSameCountry && sellerDiv === userDivision && Math.abs(clubInfo.overall - userClubOverall) <= 4;

  let priceMult = 1.0;
  let difficultyScore = 38;
  const reasons: string[] = [];

  if (isTitleRace) {
    priceMult += 0.2;
    difficultyScore += 18;
    reasons.push(`${player.clubName} va ${rank}º y pelea arriba: no quiere desarmarse`);
  } else if (isRelegating) {
    priceMult -= 0.16;
    difficultyScore -= 16;
    reasons.push(`${player.clubName} está ${rank}º (zona de descenso): necesita vender y hacer caja`);
  } else {
    reasons.push(`${player.clubName} marcha ${rank}º/${totalTeams} en ${sellerLeague?.name || 'su liga'}`);
  }

  if (isDirectRival) {
    priceMult += 0.18;
    difficultyScore += 16;
    reasons.push('Rival directo en la misma división: exigen sobreprecio');
  } else if (isSameCountry) {
    priceMult += 0.06;
    difficultyScore += 6;
    reasons.push('Traspaso entre clubes del mismo país');
  }

  // Player importance inside selling club
  const importanceGap = player.overall - clubInfo.overall;
  if (importanceGap >= 2) {
    priceMult += 0.18;
    difficultyScore += 16;
    reasons.push('Es figura clave del club vendedor');
  } else if (importanceGap <= -3) {
    priceMult -= 0.12;
    difficultyScore -= 12;
    reasons.push('No es imprescindible en el once actual');
  }

  // Wonderkid tax
  if (player.age <= 22 && player.potential >= 84) {
    priceMult += 0.16;
    difficultyScore += 14;
    reasons.push(`Gran proyección (${player.age} años · Pot. ${player.potential}): cuesta sacarlo`);
  }

  // Power gap between user club and seller
  if (userClubOverall + 4 < clubInfo.overall) {
    difficultyScore += 10;
  } else if (userClubOverall > clubInfo.overall + 5) {
    difficultyScore -= 8;
  }

  // Same club check fallback
  if (player.clubId === userClubId) {
    difficultyScore = 10;
  }

  const finalScore = clamp(Math.round(difficultyScore), 10, 96);
  const difficulty: TransferDifficulty =
    finalScore >= 76 ? 'Muy difícil' :
    finalScore >= 56 ? 'Difícil' :
    finalScore >= 36 ? 'Media' :
    'Accesible';

  const askPrice = roundNice(marketRefPrice * clamp(priceMult + 0.08, 0.78, 1.72));
  const minAcceptPrice = roundNice(marketRefPrice * clamp(priceMult - 0.04, 0.68, 1.55));

  const statusLabel = isTitleRace
    ? `${rank}º · Pelea arriba`
    : isRelegating
    ? `${rank}º · Zona baja/descenso`
    : `${rank}º · Mitad de tabla`;

  return {
    clubName: player.clubName,
    clubOverall: clubInfo.overall,
    division: sellerDiv,
    country: sellerCountry,
    rank,
    totalTeams,
    statusLabel,
    isRelegating,
    isTitleRace,
    isSameCountry,
    isDirectRival,
    askPrice,
    minAcceptPrice,
    marketRefPrice,
    difficulty,
    difficultyScore: finalScore,
    reasons,
  };
}

/**
 * Computes whether the PLAYER actually wants to come to your club and country.
 */
export function buildPlayerWillingness(
  player: MarketPlayer,
  seller: SellerContext,
  userClubId: string,
  userCountry: SouthAmericanCountry,
  userDivision: DivisionLevel,
  userClubOverall: number,
  userRank: number,
  userTotalTeams: number,
  managerReputation: number,
  allStandings: Record<string, LeagueRow[]>
): PlayerWillingness {
  const userLeagueMeta = COUNTRY_META[userCountry];
  const sellerLeagueMeta = COUNTRY_META[seller.country];
  const factors: Array<{ positive: boolean; text: string }> = [];
  let score = 54;

  // 1) Sport level gap (tu club vs su club)
  const overallGap = userClubOverall - seller.clubOverall;
  if (overallGap >= 4) {
    score += 18;
    factors.push({ positive: true, text: `Salto deportivo claro (+${overallGap} media respecto a ${seller.clubName})` });
  } else if (overallGap >= 1) {
    score += 8;
    factors.push({ positive: true, text: `Tu equipo compite con mayor nivel que ${seller.clubName}` });
  } else if (overallGap <= -6) {
    score -= 24;
    factors.push({ positive: false, text: `Considera un paso atrás deportivo bajar a un club de media ${userClubOverall}` });
  } else if (overallGap <= -2) {
    score -= 10;
    factors.push({ positive: false, text: `Tu plantilla tiene menos media que ${seller.clubName}` });
  }

  // 2) Division jump / drop
  if (seller.division === 1 && userDivision === 2) {
    score -= 28;
    factors.push({ positive: false, text: 'Rechaza bajar de Primera a Segunda División salvo oferta enorme' });
  } else if (seller.division === 2 && userDivision === 1) {
    score += 20;
    factors.push({ positive: true, text: 'Entusiasmado por dar el salto a Primera División' });
  }

  // 3) Country / Market exposure ("quiere o no ir a este país")
  const leagueDiff = userLeagueMeta.marketFactor - sellerLeagueMeta.marketFactor;
  if (userCountry === seller.country) {
    score += 8;
    factors.push({ positive: true, text: `Ya conoce el país (${userLeagueMeta.name}), adaptación inmediata` });
  } else if (leagueDiff >= 0.22) {
    score += 15;
    factors.push({ positive: true, text: `Quiere jugar en ${userLeagueMeta.name}: mayor vidriera hacia Europa` });
  } else if (leagueDiff <= -0.25) {
    score -= 18;
    factors.push({ positive: false, text: `Duda en mudarse a ${userLeagueMeta.name} (menor exposición internacional que ${sellerLeagueMeta.name})` });
  } else if (leagueDiff <= -0.12) {
    score -= 8;
    factors.push({ positive: false, text: `Preferiría quedarse en una liga más fuerte que ${userLeagueMeta.name}` });
  }

  // 4) League position (relegation vs title race)
  const userInDropZone = userRank > Math.max(1, userTotalTeams - 3);
  if (seller.isRelegating && !userInDropZone) {
    score += 14;
    factors.push({ positive: true, text: `Quiere salir de ${seller.clubName} por su mal momento en la tabla` });
  }
  if (userRank <= 3 && userDivision === 1) {
    score += 10;
    factors.push({ positive: true, text: `Atraído por pelear arriba (marchas ${userRank}º)` });
  } else if (userInDropZone) {
    score -= 14;
    factors.push({ positive: false, text: `Le preocupa fichar por un equipo en zona baja (${userRank}º)` });
  }

  // 5) Manager reputation pull
  const repGap = managerReputation - player.overall;
  if (repGap >= 2) {
    score += 7;
    factors.push({ positive: true, text: 'Confía en tu prestigio como entrenador' });
  } else if (repGap <= -8) {
    score -= 9;
    factors.push({ positive: false, text: 'Aún no te conoce lo suficiente como DT' });
  }

  // 6) Star/wonderkid ego
  if (player.reputation >= 85 && userDivision === 1 && userLeagueMeta.marketFactor < 1.0) {
    score -= 14;
    factors.push({ positive: false, text: 'Por su nombre y caché busca un destino de primer nivel continental' });
  }

  // Keep user club lookup valid for future use
  void userClubId;
  void allStandings;

  const finalScore = clamp(Math.round(score), 5, 98);
  const label: PlayerWillingness['label'] =
    finalScore >= 78 ? 'Muy interesado' :
    finalScore >= 58 ? 'Interesado' :
    finalScore >= 40 ? 'Duda' :
    finalScore >= 22 ? 'Muy reticente' :
    'Rechaza el destino';

  // Salary expectations climb when the player is hesitant!
  const hesitationMult =
    finalScore >= 75 ? 1.08 :
    finalScore >= 55 ? 1.22 :
    finalScore >= 38 ? 1.42 :
    1.72;

  const baseSalaryAsked = roundSalary(player.salary * hesitationMult);
  const minSigningBonus = roundNice(
    Math.max(
      200_000,
      player.overall >= 81 ? 2_200_000 : player.overall >= 76 ? 900_000 : 350_000
    ) * (finalScore < 45 ? 1.5 : 1.0)
  );
  const minRole: SquadRole =
    player.overall >= userClubOverall + 2 ? 'Estrella' :
    player.overall >= userClubOverall - 2 ? 'Titular clave' :
    'Rotación';

  return {
    score: finalScore,
    label,
    baseSalaryAsked,
    minSigningBonus,
    minRole,
    factors,
  };
}

export function evaluateClubBid(
  offerAmount: number,
  sellOnPercent: number,
  seller: SellerContext,
  patienceLeft: number
): ClubBidEvaluation {
  // Sell-on clause reduces immediate cash needed (1% ≈ 0.85% cash equivalent, capped)
  const effectiveValue = offerAmount * (1 + clamp(sellOnPercent, 0, 20) * 0.009);
  const ratio = effectiveValue / Math.max(1, seller.minAcceptPrice);

  if (ratio >= 1.0) {
    return {
      status: 'accepted',
      message: `El consejo de ${seller.clubName} acepta tu oferta (${formatCompactEuro(offerAmount)}${sellOnPercent > 0 ? ` + ${sellOnPercent}% futura venta` : ''}). Ya tienes permiso para negociar el contrato con el jugador.`,
      patienceLeft,
    };
  }

  const nextPatience = patienceLeft - 1;
  if (ratio < 0.62 || nextPatience <= 0) {
    return {
      status: 'walked_away',
      message:
        ratio < 0.62
          ? `${seller.clubName} consideró la oferta ofensiva (${formatCompactEuro(offerAmount)}) y dio por terminada la negociación.`
          : `${seller.clubName} perdió la paciencia tras varios intentos insuficientes. Vuelve en unas jornadas.`,
      patienceLeft: 0,
    };
  }

  // Realistic counteroffer converging toward minAcceptPrice
  const counterSellOn = seller.difficultyScore >= 55 && sellOnPercent < 10 ? 10 : sellOnPercent;
  const sellOnRelief = 1 + counterSellOn * 0.009;
  const rawCounter =
    (seller.askPrice * 0.55 + seller.minAcceptPrice * 0.45) / sellOnRelief;
  const counterAmount = roundNice(Math.max(offerAmount * 1.12, rawCounter));

  return {
    status: 'counter',
    message: `${seller.clubName} rechaza ${formatCompactEuro(offerAmount)}. Responden que solo lo sueltan por ${formatCompactEuro(counterAmount)}${counterSellOn > 0 ? ` y ${counterSellOn}% de futura venta` : ''}.`,
    counterAmount,
    counterSellOn,
    patienceLeft: nextPatience,
  };
}

const ROLE_WEIGHT: Record<SquadRole, number> = {
  Suplente: -18,
  Rotación: -4,
  'Titular clave': 8,
  Estrella: 16,
};

export function evaluatePlayerContract(
  salaryOffered: number,
  signingBonus: number,
  roleOffered: SquadRole,
  willingness: PlayerWillingness,
  playerName: string,
  patienceLeft: number
): PlayerContractEvaluation {
  // Hard refusal if destination is totally unattractive and offer isn't absurdly rich
  const salaryRatio = salaryOffered / Math.max(1, willingness.baseSalaryAsked);
  const bonusRatio = signingBonus / Math.max(1, willingness.minSigningBonus);
  const roleDelta = ROLE_WEIGHT[roleOffered] - ROLE_WEIGHT[willingness.minRole];

  const effectiveApproval =
    willingness.score +
    (salaryRatio - 1) * 48 +
    Math.min(0.8, bonusRatio - 1) * 18 +
    roleDelta * 0.8;

  if (willingness.score <= 22 && effectiveApproval < 68) {
    return {
      status: 'rejected',
      message: `${playerName} y su entorno descartan tu propuesta: no quiere ir a este proyecto ni a este país en este momento.`,
      patienceLeft: 0,
    };
  }

  if (effectiveApproval >= 62 && salaryRatio >= 0.88) {
    return {
      status: 'accepted',
      message: `¡Trato cerrado! ${playerName} acepta tu oferta (${roleOffered}) y firmará con el club.`,
      patienceLeft,
    };
  }

  const nextPatience = patienceLeft - 1;
  if (nextPatience <= 0) {
    return {
      status: 'rejected',
      message: `${playerName} decidió quedarse en su club al no llegar a un acuerdo en el contrato.`,
      patienceLeft: 0,
    };
  }

  const neededSalary = roundSalary(
    Math.max(salaryOffered * 1.15, willingness.baseSalaryAsked * (willingness.score < 45 ? 1.12 : 1.0))
  );
  const neededBonus = roundNice(Math.max(signingBonus, willingness.minSigningBonus));
  const neededRole = roleDelta < 0 ? willingness.minRole : roleOffered;

  return {
    status: 'counter',
    message: `El representante de ${playerName} pide ajustar las condiciones: ${formatCompactEuro(neededSalary)}/j, prima de ${formatCompactEuro(neededBonus)} y rol de «${neededRole}».`,
    counterSalary: neededSalary,
    counterBonus: neededBonus,
    counterRole: neededRole,
    patienceLeft: nextPatience,
  };
}
