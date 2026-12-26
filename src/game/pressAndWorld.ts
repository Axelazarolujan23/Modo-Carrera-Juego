import {
  ClubStreakItem,
  CoachCarouselItem,
  DivisionLevel,
  GameState,
  LeagueRow,
  MarketPlayer,
  Position,
  PressConference,
  PressNewsItem,
  SouthAmericanCountry,
  UefaBracketMatch,
  UefaBracketState,
  UefaTournament,
} from './types';
import { FIRST_NAMES, LAST_NAMES, estimateSalary } from './data';
import { COUNTRY_META, LEAGUES } from './leagues';
import { UefaTableRow } from './europeanLeagues';
import {
  ConmebolSeason,
  buildConmebolSeason,
  simulateLibGroups,
  simulateLibKnockouts,
  simulateLibPhase1,
  simulateLibPhase2,
  simulateLibPhase3,
  simulateSudGroups,
  simulateSudNational,
  simulateSudPlayoffsAndKnockouts,
} from './conmebolEngine';
import { formatCompactEuro } from './valuation';

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

const AI_COACH_NAMES = [
  'Gustavo Alfaro',
  'Guillermo Almada',
  'Eduardo Domínguez',
  'Sebastián Beccacece',
  'Fernando Diniz',
  'Diego Martínez',
  'Tiago Nunes',
  'Pablo Repetto',
  'César Farías',
  'Néstor Gorosito',
  'Martín Anselmi',
  'Renato Gaúcho',
  'Paulo Pezzolano',
  'Mauricio Pellegrino',
  'Juan Pablo Vojvoda',
  'Roberto De Zerbi',
  'Julen Lopetegui',
  'Massimiliano Allegri',
  'Stefano Pioli',
  'Marco Rose',
  'Thiago Motta',
  'Xavi Hernández',
];

const MEDIA_OUTLETS = [
  'Diario El Gráfico',
  'Corresponsal ESPN',
  'Redacción Olé',
  'Marca Internacional',
  'Radio Estadio',
  'Agencia EFE',
  'TyC / Sudamérica Hoy',
];

export function generateFreeAgents(
  country: SouthAmericanCountry,
  division: DivisionLevel,
  count = 10
): MarketPlayer[] {
  const out: MarketPlayer[] = [];
  for (let i = 0; i < count; i += 1) {
    const position: Position = pick(['POR', 'DEF', 'DEF', 'MED', 'MED', 'DEL', 'DEL']);
    const age = randInt(21, 34);
    const overall = randInt(division === 1 ? 66 : 62, division === 1 ? 79 : 73);
    const potential = age <= 24 ? Math.min(86, overall + randInt(3, 9)) : overall;
    const reputation = Math.min(84, Math.max(48, overall + randInt(-6, 5)));
    const salary = Math.round(estimateSalary(overall, position, division) * (age >= 30 ? 1.1 : 1.0));
    out.push({
      id: `free-${Date.now()}-${i}-${Math.floor(Math.random() * 9999)}`,
      name: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
      age,
      position,
      overall,
      potential,
      reputation,
      originCountry: Math.random() < 0.45 ? country : pick(['AR', 'BR', 'CO', 'EC', 'PE', 'CL', 'UY', 'PY', 'BO', 'VE']),
      clubId: 'agente-libre',
      clubName: 'Agente libre',
      division,
      salary,
      isFreeAgent: true,
      note:
        age >= 30
          ? 'Veterano sin contrato · Sin costo de traspaso (pide prima y salario).'
          : 'Jugador libre · Sin traspaso, varios clubes lo sondean.',
      benchmarkLocal: 0,
      benchmarkSA: 0,
      benchmarkEU: 0,
    });
  }
  return out;
}

export interface PreAgreementEvaluation {
  approved: boolean;
  probability: number; // 0 - 100
  clubStance: 'Favorable' | 'Exigente' | 'Rechaza';
  playerStance: 'Ilusionado' | 'Duda' | 'Sin interés';
  clubReason: string;
  playerReason: string;
  minRecommendedFee: number;
  minRecommendedSalary: number;
}

/**
 * Evaluación realista y estricta de un pre-acuerdo / apalabramiento:
 * depende de la tabla/momento del club vendedor, importancia del jugador,
 * prestigio/división de tu club, tipo de operación y salario ofrecido.
 */
export function evaluatePreAgreementChance(params: {
  player: MarketPlayer;
  dealType: 'compra' | 'cesion' | 'cesion_opcion' | 'cesion_obligatoria' | 'trueque';
  offeredFee: number;
  offeredSalary: number;
  swapPlayerOverall?: number;
  userClubId: string;
  userCountry: SouthAmericanCountry;
  userDivision: DivisionLevel;
  userClubOverall: number;
  managerReputation: number;
  allStandings: Record<string, LeagueRow[]>;
}): PreAgreementEvaluation {
  const {
    player,
    dealType,
    offeredFee,
    offeredSalary,
    swapPlayerOverall = 0,
    userDivision,
    userClubOverall,
    managerReputation,
    allStandings,
  } = params;

  if (player.isFreeAgent) {
    const salRatio = offeredSalary / Math.max(1, player.salary);
    const prob = Math.max(18, Math.min(95, Math.round(50 + (salRatio - 1) * 85 + (managerReputation - 60) * 0.4 - (userDivision === 2 ? 12 : 0))));
    return {
      approved: prob >= 55 && Math.random() * 100 <= prob,
      probability: prob,
      clubStance: 'Favorable',
      playerStance: salRatio >= 1.1 ? 'Ilusionado' : salRatio >= 0.95 ? 'Duda' : 'Sin interés',
      clubReason: 'No pertenece a ningún club: negociación directa con su agente.',
      playerReason:
        salRatio >= 1.1
          ? 'Valora positivamente el contrato y el proyecto deportivo.'
          : 'Exige mejor sueldo o mayor categoría para comprometerse desde ya.',
      minRecommendedFee: 0,
      minRecommendedSalary: Math.round(player.salary * 1.12),
    };
  }

  // Locate selling club standing & rank
  let sellerRank = 8;
  let sellerTotal = 16;
  let sellerOvr = player.overall - 2;
  for (const rows of Object.values(allStandings)) {
    const idx = rows.findIndex((r) => r.clubId === player.clubId);
    if (idx >= 0) {
      sellerRank = idx + 1;
      sellerTotal = rows.length;
      sellerOvr = rows[idx].overall;
      break;
    }
  }

  const fightingForTitle = sellerRank <= 3;
  const inCrisis = sellerRank >= Math.max(4, sellerTotal - 3);
  const isStarForClub = player.overall >= sellerOvr + 2;
  const baseMarket = Math.max(
    600_000,
    player.benchmarkSA || Math.round(player.overall * player.overall * 1_100)
  );
  const swapCredit = dealType === 'trueque' && swapPlayerOverall > 0
    ? Math.max(500_000, Math.round(swapPlayerOverall * swapPlayerOverall * 720))
    : 0;
  const effectiveValue = offeredFee + swapCredit;
  const feeRatio = effectiveValue / baseMarket;
  const salRatio = offeredSalary / Math.max(1, player.salary);

  // Strict base probability!
  let prob = 36;

  // Club context
  if (fightingForTitle) {
    prob -= 22;
  } else if (inCrisis) {
    prob += 14;
  }
  if (isStarForClub) {
    prob -= 18;
  }

  // Deal type realism
  if (dealType === 'cesion') {
    prob += player.age <= 22 && !isStarForClub ? 14 : -26;
  } else if (dealType === 'cesion_opcion') {
    prob += player.age <= 23 ? 8 : -16;
  } else if (dealType === 'cesion_obligatoria') {
    prob += 6;
  } else if (dealType === 'trueque') {
    prob += swapPlayerOverall >= player.overall - 3 ? 12 : -18;
  }

  // Financial generosity
  if (dealType === 'compra' || dealType === 'cesion_obligatoria' || dealType === 'trueque') {
    prob += Math.round((feeRatio - 1.0) * 65);
  }
  prob += Math.round((salRatio - 1.05) * 40);

  // User club pull vs seller club
  const ovrGap = userClubOverall - sellerOvr;
  prob += Math.max(-22, Math.min(20, ovrGap * 2.5));
  if (userDivision === 2 && player.division === 1 && player.overall >= 72) {
    prob -= 24;
  }
  prob += Math.round((managerReputation - 64) * 0.45);

  const clamped = Math.max(5, Math.min(92, Math.round(prob)));

  let clubReason = '';
  if (fightingForTitle && isStarForClub) {
    clubReason = `${player.clubName} pelea arriba (${sellerRank}.º) y no quiere soltar a su figura antes de tiempo.`;
  } else if (fightingForTitle) {
    clubReason = `${player.clubName} marcha ${sellerRank}.º y solo acepta un pre-acuerdo por encima de mercado.`;
  } else if (inCrisis) {
    clubReason = `${player.clubName} atraviesa mal momento (${sellerRank}.º) y está más abierto a escuchar dinero fresco.`;
  } else if (isStarForClub) {
    clubReason = `Pieza clave de ${player.clubName}; piden un compromiso firme y cercano a su tasación real.`;
  } else {
    clubReason = `${player.clubName} (${sellerRank}.º) negocia si la propuesta supera el valor base y encaja en su plantilla.`;
  }

  let playerReason = '';
  if (userDivision === 2 && player.division === 1) {
    playerReason = 'Es reacio a bajar de categoría salvo un proyecto irresistible y gran salario.';
  } else if (salRatio < 1.05) {
    playerReason = 'El salario ofrecido no mejora lo suficiente su contrato actual.';
  } else if (ovrGap >= 3) {
    playerReason = 'Lo seduce dar el salto a un club de mayor jerarquía.';
  } else if (ovrGap <= -3) {
    playerReason = 'Duda que este cambio represente un avance deportivo real.';
  } else {
    playerReason = 'Escucha la propuesta, pero pide garantías económicas y deportivas.';
  }

  const clubStance: PreAgreementEvaluation['clubStance'] =
    clamped >= 62 ? 'Favorable' : clamped >= 38 ? 'Exigente' : 'Rechaza';
  const playerStance: PreAgreementEvaluation['playerStance'] =
    salRatio >= 1.15 && ovrGap >= -1 && !(userDivision === 2 && player.division === 1)
      ? 'Ilusionado'
      : salRatio >= 0.98 && !(userDivision === 2 && player.division === 1)
      ? 'Duda'
      : 'Sin interés';

  const approved = clamped >= 35 && Math.random() * 100 <= clamped;

  return {
    approved,
    probability: clamped,
    clubStance,
    playerStance,
    clubReason,
    playerReason,
    minRecommendedFee: Math.round((baseMarket * (fightingForTitle ? 1.25 : 1.1)) / 100_000) * 100_000,
    minRecommendedSalary: Math.round((player.salary * 1.18) / 1_000) * 1_000,
  };
}

/**
 * Avanza automáticamente la Copa Libertadores y Sudamericana según la jornada real.
 * Sin botones manuales de simulación.
 */
export function advanceConmebolSeasonByRound(
  current: ConmebolSeason | undefined,
  allStandings: Record<string, LeagueRow[]>,
  round: number
): ConmebolSeason {
  let s = current || buildConmebolSeason(allStandings);

  if (round >= 2 && s.libPhase1Ties.some((t) => !t.played)) {
    s = simulateLibPhase1(s);
  }
  if (round >= 2 && s.sudNationalTies.some((t) => !t.played)) {
    s = simulateSudNational(s);
  }
  if (round >= 4 && (s.libPhase2Ties.length === 0 || s.libPhase2Ties.some((t) => !t.played))) {
    s = simulateLibPhase2(s);
  }
  if (round >= 6 && (s.libPhase3Ties.length === 0 || s.libPhase3Ties.some((t) => !t.played))) {
    s = simulateLibPhase3(s);
  }
  if (round >= 10 && (s.libGroups.length === 0 || s.libGroups.some((g) => !g.played))) {
    s = simulateLibGroups(s);
  }
  if (round >= 10 && (s.sudGroups.length === 0 || s.sudGroups.some((g) => !g.played))) {
    s = simulateSudGroups(s);
  }
  if (round >= 14 && (!s.libFinal || !s.libFinal.played)) {
    s = simulateLibKnockouts(s);
  }
  if (round >= 14 && (!s.sudFinal || !s.sudFinal.played)) {
    s = simulateSudPlayoffsAndKnockouts(s);
  }

  return s;
}

function simUefaTie(a: UefaTableRow, b: UefaTableRow, id: string, single = false): { match: UefaBracketMatch; winner: UefaTableRow } {
  const diff = (a.overall - b.overall) * 0.08;
  const sa = Math.max(0, Math.round((single ? 1.3 : 1.9) + diff + Math.random() * 2.0));
  const sb = Math.max(0, Math.round((single ? 1.2 : 1.8) - diff + Math.random() * 2.0));
  const winHome = sa > sb ? true : sb > sa ? false : Math.random() < 0.5 + diff * 0.1;
  return {
    match: {
      id,
      homeName: a.name,
      awayName: b.name,
      homeScore: sa,
      awayScore: sb,
      winner: winHome ? 'home' : 'away',
      note: single
        ? sa === sb ? `Pen. ${winHome ? '5-4' : '3-4'}` : 'Final única'
        : sa === sb ? `Pen. ${winHome ? '5-4' : '3-4'}` : 'Ida y vuelta',
    },
    winner: winHome ? a : b,
  };
}

/**
 * Avanza automáticamente las llaves eliminatorias de Champions, Europa y Conference League
 * al ritmo real de las jornadas de la temporada.
 */
export function advanceUefaBracketsByRound(
  uefaStandings: Record<UefaTournament, UefaTableRow[]> | undefined,
  existing: Partial<Record<UefaTournament, UefaBracketState>> | undefined,
  round: number
): Partial<Record<UefaTournament, UefaBracketState>> {
  if (!uefaStandings) return existing || {};
  const next: Partial<Record<UefaTournament, UefaBracketState>> = { ...(existing || {}) };

  (['champions', 'europa', 'conference'] as UefaTournament[]).forEach((cup) => {
    const rows = uefaStandings[cup] || [];
    if (rows.length < 16) return;
    const prev = next[cup];

    if (round < 11) {
      next[cup] = { stage: 'liga', r16: [], qf: [], sf: [] };
      return;
    }

    if (prev?.champion && round >= 15) return;

    const top16 = rows.slice(0, 16);
    const byName = new Map(rows.map((r) => [r.name, r]));
    const lookup = (name: string): UefaTableRow => byName.get(name) || top16[0];

    let r16 = prev?.r16 || [];
    if (round >= 12 && r16.length === 0) {
      const pairs: Array<[number, number]> = [
        [0, 15], [7, 8], [3, 12], [4, 11],
        [1, 14], [6, 9], [2, 13], [5, 10],
      ];
      r16 = pairs.map(([i, j], idx) => simUefaTie(top16[i], top16[j], `${cup}-r16-${idx}`).match);
    }

    let qf = prev?.qf || [];
    if (round >= 13 && r16.length === 8 && qf.length === 0) {
      qf = [0, 2, 4, 6].map((i, idx) => {
        const w1 = lookup(r16[i].winner === 'home' ? r16[i].homeName : r16[i].awayName);
        const w2 = lookup(r16[i + 1].winner === 'home' ? r16[i + 1].homeName : r16[i + 1].awayName);
        return simUefaTie(w1, w2, `${cup}-qf-${idx}`).match;
      });
    }

    let sf = prev?.sf || [];
    if (round >= 14 && qf.length === 4 && sf.length === 0) {
      sf = [0, 2].map((i, idx) => {
        const w1 = lookup(qf[i].winner === 'home' ? qf[i].homeName : qf[i].awayName);
        const w2 = lookup(qf[i + 1].winner === 'home' ? qf[i + 1].homeName : qf[i + 1].awayName);
        return simUefaTie(w1, w2, `${cup}-sf-${idx}`).match;
      });
    }

    let finalMatch = prev?.finalMatch;
    let champion = prev?.champion;
    if (round >= 15 && sf.length === 2 && !finalMatch) {
      const w1 = lookup(sf[0].winner === 'home' ? sf[0].homeName : sf[0].awayName);
      const w2 = lookup(sf[1].winner === 'home' ? sf[1].homeName : sf[1].awayName);
      const fin = simUefaTie(w1, w2, `${cup}-fin`, true);
      finalMatch = fin.match;
      champion = fin.winner.name;
    }

    const stage: UefaBracketState['stage'] = champion
      ? 'campeon'
      : finalMatch
      ? 'final'
      : sf.length > 0
      ? 'semis'
      : qf.length > 0
      ? 'cuartos'
      : r16.length > 0
      ? 'octavos'
      : 'playoffs';

    next[cup] = { stage, r16, qf, sf, finalMatch, champion };
  });

  return next;
}

export function computeClubStreaks(state: GameState): ClubStreakItem[] {
  const streaks: ClubStreakItem[] = [];
  const sampleLeagues = LEAGUES.filter((l) => l.division === 1).slice(0, 6);

  for (const league of sampleLeagues) {
    const rows = state.allStandings[league.id] || [];
    if (rows.length < 6) continue;
    const leader = rows[0];
    const last = rows[rows.length - 1];
    if (leader && leader.played >= 2) {
      streaks.push({
        clubId: leader.clubId,
        clubName: leader.name,
        region: 'SA',
        leagueName: `${COUNTRY_META[league.country].name} · ${league.shortName}`,
        kind: 'racha_top',
        headline: `${leader.name} imparable: líder sólido`,
        detail: `${leader.won}V ${leader.drawn}E ${leader.lost}D (${leader.points} pts, DG ${leader.gf - leader.ga >= 0 ? '+' : ''}${leader.gf - leader.ga}). Pelea por todo.`,
      });
    }
    if (last && last.played >= 2 && last.lost >= 2) {
      streaks.push({
        clubId: last.clubId,
        clubName: last.name,
        region: 'SA',
        leagueName: `${COUNTRY_META[league.country].name} · ${league.shortName}`,
        kind: 'crisis',
        headline: `Alarma en ${last.name}: racha muy negativa`,
        detail: `Último en la tabla con ${last.points} pts (${last.lost} derrotas). La directiva evalúa cambios.`,
      });
    }
  }

  // European highlights
  if (state.europeanStandings) {
    for (const [lid, rows] of Object.entries(state.europeanStandings).slice(0, 3)) {
      const top = rows[0];
      if (!top) continue;
      streaks.push({
        clubId: top.clubId,
        clubName: top.name,
        region: 'EU',
        leagueName: lid.toUpperCase(),
        kind: 'racha_top',
        headline: `${top.name} marca el paso en Europa`,
        detail: `${top.points} pts en ${top.played} partidos. Gran candidatura continental.`,
      });
    }
  }

  return streaks.slice(0, 10);
}

export function generateWeeklyWorldDigest(state: GameState): {
  pressNews: PressNewsItem[];
  coachCarousel: CoachCarouselItem[];
  clubStreaks: ClubStreakItem[];
  pressConference: PressConference | null;
} {
  const news: PressNewsItem[] = [...(state.pressNews || [])];
  const carousel: CoachCarouselItem[] = [...(state.coachCarousel || [])];
  const streaks = computeClubStreaks(state);

  const outlet = pick(MEDIA_OUTLETS);
  const stamp = `${state.season}-${state.round}-${Date.now()}`;

  // 1) Coach firing / hiring event (~45% each round)
  if (Math.random() < 0.55) {
    const crisisClub = streaks.find((s) => s.kind === 'crisis');
    const isEuro = !crisisClub || Math.random() < 0.35;
    const clubName = isEuro
      ? pick(['AC Milan', 'Chelsea', 'Sevilla FC', 'Borussia Dortmund', 'Manchester United', 'AS Roma', 'Olympique de Lyon'])
      : crisisClub.clubName;
    const outgoing = pick(AI_COACH_NAMES);
    const incoming = pick(AI_COACH_NAMES.filter((c) => c !== outgoing));
    const reason = isEuro
      ? 'Mala racha liguera y eliminación prematura que colmó la paciencia directiva.'
      : 'Solo una victoria en el último tramo y caída al fondo de la tabla.';

    const motiveTag = pick(['por dinero', 'por proyecto deportivo', 'por prestigio histórico']);
    carousel.unshift({
      id: `cc-${stamp}`,
      round: state.round,
      clubName,
      region: isEuro ? 'EU' : 'SA',
      action: 'despido',
      outgoingCoach: outgoing,
      incomingCoach: incoming,
      reason: `${reason} ${incoming} es tentado ${motiveTag}.`,
    });

    news.unshift({
      id: `pn-des-${stamp}`,
      season: state.season,
      round: state.round,
      date: state.currentDate,
      category: 'despido',
      headline: `¡Bomba en los banquillos! ${clubName} destituye a ${outgoing}`,
      summary: `${reason} El club ya tienta a ${incoming} (${motiveTag}) para tomar el mando inmediato.`,
      clubName,
      coachName: outgoing,
    });
  }

  // 2) Coach scouting rumor about a player from user or market
  const starUser = [...state.players]
    .filter((p) => !p.onLoan)
    .sort((a, b) => b.overall + b.goals * 0.6 - (a.overall + a.goals * 0.6))[0];
  const scoutCoach = pick(AI_COACH_NAMES);
  if (starUser && Math.random() < 0.7) {
    const interestedClub = pick(['SL Benfica', 'FC Porto', 'Sevilla FC', 'Brighton', 'Palmeiras', 'Flamengo', 'River Plate', 'Atlético de Madrid']);
    news.unshift({
      id: `pn-sct-${stamp}`,
      season: state.season,
      round: state.round,
      date: state.currentDate,
      category: 'scouting',
      headline: `«Lo seguimos de cerca»: ${scoutCoach} observa a ${starUser.name}`,
      summary: `Emisarios de ${interestedClub} estuvieron en la tribuna tomando notas del jugador de ${state.clubName}. Podría llegar una oferta formal o intento de rebaja desde Europa.`,
      clubName: interestedClub,
      coachName: scoutCoach,
      playerName: starUser.name,
    });
  }

  // 3) Headline "Noticia de la semana" about user's club or world streak
  const userTable = state.allStandings[state.leagueId] || [];
  const userRank = Math.max(1, userTable.findIndex((r) => r.clubId === state.clubId) + 1);
  const lastMatch = state.matchHistory[0];
  const topNewsHeadline = lastMatch
    ? lastMatch.outcome === 'V'
      ? `${state.clubName} golpea la mesa tras vencer a ${lastMatch.rivalName} (${lastMatch.homeGoals}-${lastMatch.awayGoals})`
      : lastMatch.outcome === 'D'
      ? `Tensión en ${state.clubName}: la caída ante ${lastMatch.rivalName} abre el debate`
      : `Empate con sabor intenso entre ${lastMatch.homeTeam} y ${lastMatch.awayTeam}`
    : `${state.clubName} afina detalles en la semana previa a la jornada ${state.round}`;

  news.unshift({
    id: `pn-top-${stamp}`,
    season: state.season,
    round: state.round,
    date: state.currentDate,
    category: 'destacada',
    headline: topNewsHeadline,
    summary:
      lastMatch && lastMatch.mvpName
        ? `La figura fue ${lastMatch.mvpName}${lastMatch.mvpRating ? ` (${lastMatch.mvpRating.toFixed(1)})` : ''}. El equipo marcha ${userRank}.º en la tabla y prepara la próxima fecha.`
        : `El cuerpo técnico define el once titular mientras el mercado sigue moviendo fichas en Sudamérica y Europa.`,
    clubName: state.clubName,
    playerName: lastMatch?.mvpName,
  });

  // 4) Interactive Press Conference (~65% each round if none pending)
  let pressConference: PressConference | null = state.pendingPressConference || null;
  if (!pressConference && Math.random() < 0.72) {
    const scenario = Math.random();
    if (scenario < 0.35 && starUser) {
      pressConference = {
        id: `pc-${stamp}`,
        round: state.round,
        contextLabel: 'Mercado y vestuario',
        journalist: outlet,
        question: `Se comenta que varios clubes vigilan a ${starUser.name} y que podrían presentar una oferta baja desde Europa. ¿Lo consideras intransferible?`,
        options: [
          {
            id: 'opt-1',
            label: `«${starUser.name} es el pilar del proyecto; solo sale por su cláusula».`,
            tone: 'protectora',
            trustDelta: 3,
            repDelta: 0.4,
            moraleEffect: 'boost',
            reaction: 'La afición y el vestuario aplauden tu firmeza.',
          },
          {
            id: 'opt-2',
            label: '«Escuchamos cualquier propuesta que beneficie al club y al jugador».',
            tone: 'humilde',
            trustDelta: 1,
            repDelta: 0.2,
            moraleEffect: 'neutral',
            reaction: 'Respuesta fría y pragmática; varios agentes tomaron nota.',
          },
          {
            id: 'opt-3',
            label: '«Si quiere irse, nadie está por encima del escudo».',
            tone: 'polemica',
            trustDelta: -1,
            repDelta: 0.8,
            moraleEffect: 'tense',
            reaction: 'Titular explosivo en portada: refuerza tu autoridad, pero tensa al entorno.',
          },
        ],
      };
    } else if (scenario < 0.7) {
      pressConference = {
        id: `pc-${stamp}`,
        round: state.round,
        contextLabel: userRank <= 4 ? 'Pelea por el título' : 'Momento de liga',
        journalist: outlet,
        question:
          userRank <= 4
            ? `Marchan ${userRank}.º y la hinchada se ilusiona. ¿Este plantel está para salir campeón?`
            : `Están ${userRank}.º en la tabla. ¿Sientes presión por parte de la directiva o del público?`,
        options: [
          {
            id: 'opt-1',
            label: '«Vamos partido a partido, con humildad y trabajo».',
            tone: 'humilde',
            trustDelta: 2,
            repDelta: 0.2,
            moraleEffect: 'neutral',
            reaction: 'Mensaje sereno que calma la ansiedad del entorno.',
          },
          {
            id: 'opt-2',
            label: '«Este club exige pelear arriba y vamos a dar la cara hasta el final».',
            tone: 'ambiciosa',
            trustDelta: 4,
            repDelta: 0.7,
            moraleEffect: 'boost',
            reaction: 'Enciende a la hinchada y sube la confianza directiva.',
          },
          {
            id: 'opt-3',
            label: '«Necesitamos refuerzos en el mercado si quieren exigir milagros».',
            tone: 'polemica',
            trustDelta: -4,
            repDelta: 0.3,
            moraleEffect: 'tense',
            reaction: 'A la directiva no le gustó el dardo público en rueda de prensa.',
          },
        ],
      };
    } else {
      pressConference = {
        id: `pc-${stamp}`,
        round: state.round,
        contextLabel: 'Polémica arbitral y VAR',
        journalist: outlet,
        question: 'En la última jornada hubo jugadas revisadas por el VAR que levantaron polémica. ¿Qué opinas del arbitraje?',
        options: [
          {
            id: 'opt-1',
            label: '«Respeto a los árbitros y prefiero hablar de fútbol».',
            tone: 'humilde',
            trustDelta: 2,
            repDelta: 0.3,
            moraleEffect: 'neutral',
            reaction: 'Elogian tu deportividad en los medios.',
          },
          {
            id: 'opt-2',
            label: '«Defiendo a mis jugadores: merecimos un poco más de criterio».',
            tone: 'protectora',
            trustDelta: 1,
            repDelta: 0.4,
            moraleEffect: 'boost',
            reaction: 'El vestuario valora que salgas a respaldarlo.',
          },
          {
            id: 'opt-3',
            label: '«El VAR está inclinando la cancha y nos perjudicó claramente».',
            tone: 'polemica',
            trustDelta: -2,
            repDelta: 0.6,
            moraleEffect: 'neutral',
            reaction: 'Debate encendido toda la semana; ganaste foco mediático.',
          },
        ],
      };
    }
  }

  return {
    pressNews: news.slice(0, 40),
    coachCarousel: carousel.slice(0, 18),
    clubStreaks: streaks,
    pressConference,
  };
}
