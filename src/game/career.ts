import { COUNTRY_META, findClubAnywhere } from './leagues';
import {
  ClubRecord,
  CoachCompatibility,
  evaluateCoachCompatibility,
} from './clubsDb';
import {
  DivisionLevel,
  GameState,
  LeagueRow,
  SouthAmericanCountry,
} from './types';

export type JobDifficulty = 'Accesible' | 'Media' | 'Difícil' | 'Muy difícil' | 'Casi imposible';
export type PitchStyle = 'titulo' | 'cantera' | 'salvacion' | 'ascenso';
export type BoardObjective = 'Mitad de tabla' | 'Clasificar a copa' | 'Pelear título / ascenso';

export interface ClubJobProfile {
  clubId: string;
  clubName: string;
  country: SouthAmericanCountry;
  division: DivisionLevel;
  leagueName: string;
  clubOverall: number;
  budget: number;
  historyScore: number; // 1–99 fama / historia del club (reputationHistorical)
  currentRep: number;   // 1–99 reputación actual (reputationCurrent)
  pressure: number;     // 1–10 exigencia directiva
  sleepingGap: number;  // historical - current
  isSleepingGiant: boolean;
  statusTag: string;
  clubRecord?: ClubRecord;
  compatibility?: CoachCompatibility;
  rank: number;
  totalTeams: number;
  statusLabel: string;
  isRelegating: boolean;
  isTitleRace: boolean;
  difficulty: JobDifficulty;
  difficultyScore: number; // 0–100
  requiredScore: number; // umbral real que pide la directiva
  managerScore: number; // puntuación real del usuario como DT
  interviewChance: number; // % visual orientativo
  factors: Array<{ positive: boolean; text: string }>;
}

export interface InterviewEvaluation {
  status: 'accepted' | 'rejected';
  message: string;
  pitchBonus: number;
}

export interface BoardContractEvaluation {
  status: 'accepted' | 'counter' | 'rejected';
  message: string;
  agreedBudget: number;
  counterExtraPct?: number;
  counterObjective?: BoardObjective;
  patienceLeft: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

// Historic prestige bonuses for real South American clubs (fama / historia)
const HISTORIC_CLUB_BONUS: Record<string, number> = {
  'river plate': 13,
  'boca juniors': 13,
  palmeiras: 12,
  flamengo: 13,
  'são paulo': 11,
  corinthians: 11,
  santos: 10,
  grêmio: 10,
  internacional: 9,
  cruzeiro: 9,
  fluminense: 9,
  'atlético mineiro': 9,
  botafogo: 8,
  'racing club': 9,
  independiente: 10,
  'san lorenzo': 8,
  'estudiantes lp': 9,
  'vélez sarsfield': 7,
  peñarol: 12,
  nacional: 12,
  olimpia: 11,
  'cerro porteño': 9,
  libertad: 7,
  'colo-colo': 11,
  'universidad de chile': 9,
  'universidad católica': 8,
  universitario: 9,
  'alianza lima': 9,
  'sporting cristal': 8,
  'deportivo táchira': 7,
  'caracas fc': 7,
};

export function getManagerTierLabel(rep: number, trophies: number): string {
  if (rep >= 88 && trophies >= 2) return 'Leyenda continental';
  if (rep >= 82 || trophies >= 2) return 'DT de prestigio internacional';
  if (rep >= 74 || trophies >= 1) return 'Entrenador consolidado';
  if (rep >= 66) return 'DT con proyección regional';
  return 'DT poco conocido / en formación';
}

export function getClubHistoryScore(clubName: string, clubOverall: number, division: DivisionLevel): number {
  const key = clubName.toLowerCase().trim();
  const bonus = HISTORIC_CLUB_BONUS[key] ?? (division === 1 ? 2 : -4);
  return clamp(Math.round(clubOverall + bonus), 45, 98);
}

function getStandingForClub(
  clubId: string,
  allStandings: Record<string, LeagueRow[]>
): { rank: number; total: number; overall: number; ppg: number } {
  for (const rows of Object.values(allStandings)) {
    const idx = rows.findIndex((r) => r.clubId === clubId);
    if (idx >= 0) {
      const r = rows[idx];
      return {
        rank: idx + 1,
        total: rows.length,
        overall: r.overall,
        ppg: r.played > 0 ? r.points / r.played : 1.35,
      };
    }
  }
  return { rank: 6, total: 16, overall: 74, ppg: 1.35 };
}

export function buildClubJobProfile(
  state: Pick<
    GameState,
    | 'managerReputation'
    | 'managerExperienceYears'
    | 'managerLicenseLevel'
    | 'managerStyle'
    | 'clubs'
    | 'trophies'
    | 'careerWins'
    | 'careerDraws'
    | 'careerLosses'
    | 'careerPromotions'
    | 'careerIntMatches'
    | 'recentForm'
    | 'allStandings'
    | 'country'
    | 'division'
  >,
  targetClubId: string
): ClubJobProfile | null {
  const found = findClubAnywhere(targetClubId);
  if (!found) return null;

  const { league, club } = found;
  const clubRec = state.clubs?.[club.id];
  const standing = getStandingForClub(club.id, state.allStandings);
  const currentRep = clubRec?.reputationCurrent ?? club.overall;
  const historyScore = clubRec?.reputationHistorical ?? getClubHistoryScore(club.name, club.overall, league.division);
  const pressure = clubRec?.pressure ?? 6;
  const sleepingGap = historyScore - currentRep;
  const isSleepingGiant = sleepingGap >= 8;
  const compatibility = clubRec
    ? evaluateCoachCompatibility(clubRec, {
        reputation: state.managerReputation,
        titles: state.trophies,
        experienceYears: state.managerExperienceYears ?? 0,
        licenseLevel: state.managerLicenseLevel ?? 2,
        style: state.managerStyle ?? 'equilibrado',
      })
    : undefined;
  const isRelegating = standing.rank > Math.max(1, standing.total - league.relegCount - 1);
  const isTitleRace = standing.rank <= 3;

  const totalMatches = state.careerWins + state.careerDraws + state.careerLosses;
  const winRate = totalMatches > 0 ? state.careerWins / totalMatches : 0.45;
  const recentWins = state.recentForm.filter((r) => r === 'V').length;
  const recentLosses = state.recentForm.filter((r) => r === 'D').length;

  // What the club DEMANDS (driven by reputationCurrent, sleeping gap, form/position, division)
  let required = currentRep * 0.72 + historyScore * 0.28;
  if (league.division === 1) required += 3;
  else required -= 6;
  // Sleeping giants are more accessible to hire, but carry huge pressure!
  if (isSleepingGiant) required -= 5;

  if (isTitleRace) required += 8;
  else if (isRelegating) required -= 7;
  else if (standing.ppg >= 1.8) required += 3;

  // Big market countries demand higher prestige
  const marketDelta = COUNTRY_META[league.country].marketFactor - COUNTRY_META[state.country].marketFactor;
  if (marketDelta >= 0.25) required += 6;
  else if (marketDelta <= -0.25) required -= 5;

  // What the MANAGER brings (fame, trophies, promotions, win rate, recent form, int matches)
  let managerScore = state.managerReputation;
  managerScore += state.trophies * 4.5;
  managerScore += state.careerPromotions * 3.0;
  if (state.careerIntMatches >= 2) managerScore += 2.5;
  if (totalMatches >= 5) {
    if (winRate >= 0.6) managerScore += 4.5;
    else if (winRate <= 0.32) managerScore -= 5.0;
  }
  if (recentWins >= 4) managerScore += 3.5;
  else if (recentLosses >= 4) managerScore -= 4.5;

  const gap = managerScore - required;
  const compatAdj = compatibility ? (compatibility.meetsAll ? 12 : -14) : 0;
  const diffScore = clamp(Math.round(52 - (gap * 2.5 + compatAdj)), 8, 98);
  const difficulty: JobDifficulty =
    diffScore >= 82 ? 'Casi imposible' :
    diffScore >= 66 ? 'Muy difícil' :
    diffScore >= 46 ? 'Difícil' :
    diffScore >= 28 ? 'Media' :
    'Accesible';

  const interviewChance = clamp(
    Math.round(52 + gap * 3.1 + (compatibility ? (compatibility.percent - 65) * 0.45 : 0)),
    5,
    95
  );

  // Clear human-readable factors explaining WHY it's easy or hard
  const factors: Array<{ positive: boolean; text: string }> = [];

  if (isSleepingGiant) {
    factors.push({
      positive: true,
      text: `Club dormido / en reconstrucción (histórica ${historyScore} vs actual ${currentRep}): más accesible, pero presión alta (${pressure}/10) y riesgo de despido rápido`,
    });
  } else if (historyScore >= 86) {
    factors.push({
      positive: false,
      text: `Club histórico y de enorme fama (${historyScore}/99): exige DT con jerarquía y títulos`,
    });
  } else if (historyScore <= 66) {
    factors.push({
      positive: true,
      text: `Club de menor exigencia histórica (${historyScore}/99): abierto a proyectos nuevos`,
    });
  }

  if (compatibility) {
    factors.push({
      positive: compatibility.meetsAll,
      text: compatibility.meetsAll
        ? `Cumples todos los requisitos de la directiva (${compatibility.percent}% de compatibilidad)`
        : `No cumples todos los requisitos mínimos (${compatibility.percent}% de compatibilidad): riesgo alto de rechazo`,
    });
  }

  if (isTitleRace) {
    factors.push({
      positive: false,
      text: `Van ${standing.rank}º peleando el campeonato: difícil sacar al entrenador actual`,
    });
  } else if (isRelegating) {
    factors.push({
      positive: true,
      text: `En crisis deportiva (${standing.rank}º/${standing.total}): la directiva busca un cambio urgente`,
    });
  } else {
    factors.push({
      positive: true,
      text: `Marchan ${standing.rank}º/${standing.total}, evaluando alternativas para el banquillo`,
    });
  }

  if (state.trophies > 0) {
    factors.push({
      positive: true,
      text: `Tu palmarés suma peso (${state.trophies} ${state.trophies === 1 ? 'título' : 'títulos'} ganados)`,
    });
  } else if (historyScore >= 82) {
    factors.push({
      positive: false,
      text: 'Aún no tienes títulos en tu historial para respaldar la candidatura',
    });
  }

  if (state.careerPromotions > 0) {
    factors.push({
      positive: true,
      text: `Cuentas con ${state.careerPromotions} ${state.careerPromotions === 1 ? 'ascenso' : 'ascensos'} en tu carrera`,
    });
  }

  if (state.careerIntMatches >= 2) {
    factors.push({
      positive: true,
      text: `Experiencia en Copa Internacional (${state.careerIntMatches} partidos dirigidos)`,
    });
  }

  if (totalMatches >= 4) {
    if (winRate >= 0.58) {
      factors.push({
        positive: true,
        text: `Excelente rendimiento actual (${Math.round(winRate * 100)}% victorias)`,
      });
    } else if (winRate <= 0.34) {
      factors.push({
        positive: false,
        text: `Rendimiento discreto reciente (${Math.round(winRate * 100)}% victorias)`,
      });
    }
  }

  if (recentLosses >= 3) {
    factors.push({
      positive: false,
      text: `Llegas en mala racha (${recentLosses} derrotas en tus últimos ${state.recentForm.length} partidos)`,
    });
  } else if (recentWins >= 3) {
    factors.push({
      positive: true,
      text: `Gran momento actual (${recentWins} victorias en tus últimos ${state.recentForm.length} partidos)`,
    });
  }

  if (marketDelta >= 0.25) {
    factors.push({
      positive: false,
      text: `Salto a una liga de mayor mercado (${COUNTRY_META[league.country].name})`,
    });
  }

  const statusLabel = isTitleRace
    ? `${standing.rank}º · Pelea arriba`
    : isRelegating
    ? `${standing.rank}º · Crisis / Descenso`
    : `${standing.rank}º · Mitad de tabla`;

  return {
    clubId: club.id,
    clubName: club.name,
    country: league.country,
    division: league.division,
    leagueName: league.name,
    clubOverall: club.overall,
    budget: clubRec?.budgetBase ?? club.budget,
    historyScore,
    currentRep,
    pressure,
    sleepingGap,
    isSleepingGiant,
    statusTag: compatibility?.statusTag ?? (isSleepingGiant ? 'En reconstrucción' : 'Estable'),
    clubRecord: clubRec,
    compatibility,
    rank: standing.rank,
    totalTeams: standing.total,
    statusLabel,
    isRelegating,
    isTitleRace,
    difficulty,
    difficultyScore: diffScore,
    requiredScore: Math.round(required),
    managerScore: Math.round(managerScore),
    interviewChance,
    factors,
  };
}

export function evaluateInterviewPitch(
  profile: ClubJobProfile,
  pitch: PitchStyle
): InterviewEvaluation {
  // Pitch suitability based on real club situation!
  let pitchBonus = 0;
  if (pitch === 'titulo') {
    pitchBonus = profile.isTitleRace || profile.historyScore >= 84 ? 4 : -2;
  } else if (pitch === 'cantera') {
    pitchBonus = profile.budget <= 12_000_000 ? 5 : 2;
  } else if (pitch === 'salvacion') {
    pitchBonus = profile.isRelegating ? 7 : -4;
  } else if (pitch === 'ascenso') {
    pitchBonus = profile.division === 2 ? 7 : -3;
  }

  const effectiveChance = clamp(
    profile.interviewChance + pitchBonus * 4 + (profile.compatibility && !profile.compatibility.meetsAll ? -18 : 6),
    4,
    96
  );
  const roll = Math.random() * 100;

  if (roll <= effectiveChance) {
    return {
      status: 'accepted',
      pitchBonus,
      message: profile.compatibility && !profile.compatibility.meetsAll
        ? `La directiva de ${profile.clubName} hace una excepción pese a no cumplir todos los requisitos. Tendrás poca paciencia inicial si los resultados no acompañan.`
        : `La directiva de ${profile.clubName} aprobó tu entrevista. Ahora negocia el presupuesto y los objetivos de la temporada para firmar.`,
    };
  }

  const reason =
    profile.compatibility && !profile.compatibility.meetsAll
      ? `Rechazado: no cumples los requisitos mínimos de entrenador de ${profile.clubName} (compatibilidad ${profile.compatibility.percent}%). Mejora tu licencia, experiencia o títulos y vuelve en 3 jornadas.`
      : profile.managerScore + 5 < profile.requiredScore
      ? `Tu perfil aún no convence a la dirigencia de ${profile.clubName} (valoración DT ${profile.managerScore} vs exigencia ${profile.requiredScore}). Suma triunfos, copas o títulos y vuelve a intentarlo.`
      : `La entrevista estuvo reñida, pero ${profile.clubName} se decidió por otro candidato más afín a su momento actual. Vuelve en 3 jornadas.`;

  return {
    status: 'rejected',
    pitchBonus,
    message: reason,
  };
}

export function evaluateBoardContract(
  profile: ClubJobProfile,
  extraBudgetPct: number, // 0, 10, 20, 35
  objective: BoardObjective,
  patienceLeft: number
): BoardContractEvaluation {
  const objWeight =
    objective === 'Pelear título / ascenso' ? 14 :
    objective === 'Clasificar a copa' ? 6 :
    -4;

  // Higher club prestige & stricter board allow less extra cash unless you promise big objectives
  const willingness =
    66 +
    objWeight -
    extraBudgetPct * 1.45 +
    (profile.managerScore - profile.requiredScore) * 1.2 +
    (profile.isRelegating ? 6 : 0);

  if (willingness >= 50) {
    const agreedBudget = Math.round((profile.budget * (1 + extraBudgetPct / 100)) / 250_000) * 250_000;
    return {
      status: 'accepted',
      agreedBudget,
      patienceLeft,
      message: `¡Acuerdo cerrado con ${profile.clubName}! Asumes el banquillo con presupuesto de ${Math.round(agreedBudget / 1_000_000 * 10) / 10} M $ y objetivo «${objective}».`,
    };
  }

  const nextPatience = patienceLeft - 1;
  if (nextPatience <= 0) {
    return {
      status: 'rejected',
      agreedBudget: profile.budget,
      patienceLeft: 0,
      message: `La directiva de ${profile.clubName} retiró la oferta al no coincidir en el presupuesto ni en los objetivos deportivos.`,
    };
  }

  const counterExtraPct = Math.max(0, extraBudgetPct - 10);
  const counterObjective: BoardObjective =
    objective === 'Mitad de tabla' ? 'Clasificar a copa' : 'Pelear título / ascenso';

  return {
    status: 'counter',
    agreedBudget: profile.budget,
    counterExtraPct,
    counterObjective,
    patienceLeft: nextPatience,
    message: `${profile.clubName} considera excesivas tus condiciones. Contraoferta: +${counterExtraPct}% de presupuesto con objetivo «${counterObjective}».`,
  };
}
