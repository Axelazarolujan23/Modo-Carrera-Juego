import {
  DEFAULT_CLUB_ID,
  DEFAULT_COUNTRY,
  DEFAULT_DIVISION,
  DRAW_PRIZE,
  FIRST_NAMES,
  GOAL_DETAILS,
  INITIAL_GLOBAL_MARKET,
  LAST_NAMES,
  MAX_ROUNDS,
  SPONSORSHIP_PER_ROUND,
  WIN_PRIZE,
  buildAllLeagueStandings,
  buildClubSquad,
  buildRivalsForLeague,
  createInitialLedger,
  estimateSalary,
  sortStandings,
} from './data';
import {
  COUNTRY_META,
  LEAGUES,
  findClubAnywhere,
  getLeagueByCountryAndDivision,
} from './leagues';
import {
  CompetitionType,
  DivisionLevel,
  EuropeanCountry,
  GameState,
  JobOffer,
  LeagueRow,
  LedgerEntry,
  MarketPlayer,
  MatchGoal,
  MatchResult,
  Player,
  PlayerForm,
  Position,
  RivalClub,
  SouthAmericanCountry,
} from './types';
import { calculatePlayerValuations, generateCompetingOffers } from './valuation';
import {
  advanceDomesticCupByRound,
  generateCoachApproach,
  getCalendarSpecialEvent,
  getClassicLabel,
  updateTransferClausesAfterMatch,
} from './worldExtras';
import {
  advanceNationalWorldByRound,
  getFifaWindowStatus,
} from './nationalTeams';
import {
  ClubRecord,
  PreferredCoachStyle,
  calculateCoachLicense,
  cloneClubsDb,
  evaluateCoachCompatibility,
} from './clubsDb';
import { buildInitialMarketActivity, processDailyMarket, processWeeklyMarket } from './transferMarket';
import {
  buildInternationalStandings,
  getQualifiedTournamentForRank,
  getTournamentLabel,
  simulateInternationalMatchday,
} from './competitions';
import {
  advanceDate,
  generateSeasonSchedule,
  getRoundDate,
  getSeasonStartDate,
  getTransferWindowStatus,
} from './calendar';
import {
  DEFAULT_TACTICS,
  buildMilestoneMeeting,
  createInitialManagerContract,
  getTacticsEffect,
} from './boardroom';
import {
  DEFAULT_EPS_COUNTRIES,
  buildEuropeanStandings,
  buildUefaStandings,
  getEuroLeague,
  simulateEuropeanMatchday,
  simulateUefaMatchday,
} from './europeanLeagues';
import { applyPostMatchCondition, computeMatchRatings, generateMatchNarrative } from './matchNarrative';
import { advanceAcademyRound, generateInitialAcademy } from './academy';
import { computeSeasonAwards } from './awards';
import {
  generateDynamicRumors,
  maybeTriggerClauseActivation,
  maybeTriggerPlayerRebellion,
} from './dynamicMarket';
import { buildConmebolSeason } from './conmebolEngine';
import {
  advanceConmebolSeasonByRound,
  advanceUefaBracketsByRound,
  generateFreeAgents,
  generateWeeklyWorldDigest,
} from './pressAndWorld';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function samplePoisson(lambda: number): number {
  const safeLambda = clamp(lambda, 0.15, 5.2);
  const L = Math.exp(-safeLambda);
  let k = 0;
  let p = 1;
  do {
    k += 1;
    p *= Math.random();
  } while (p > L && k < 9);
  return k - 1;
}

export function formatCurrency(amount: number): string {
  const abs = Math.round(Math.abs(amount));
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return amount < 0 ? `-${formatted} $` : `${formatted} $`;
}

export function formatSignedCurrency(amount: number): string {
  const abs = Math.round(Math.abs(amount));
  const formatted = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  if (amount > 0) return `+${formatted} $`;
  if (amount < 0) return `-${formatted} $`;
  return `0 $`;
}

export function calculateWageBill(players: Player[]): number {
  return players.reduce((sum, p) => {
    if (p.onLoan) {
      return sum + Math.round(p.salary * (1 - clamp(p.onLoan.salaryCoveredPct, 0, 100) / 100));
    }
    return sum + p.salary;
  }, 0);
}

export function calculateTeamRating(players: Player[]): number {
  const starters = players.filter((p) => p.starter && !p.onLoan);
  if (starters.length === 0) return 45;
  const avg =
    starters.reduce((sum, p) => {
      const formBonus = p.form === 'Óptima' ? 1.4 : p.form === 'Baja' ? -1.8 : 0;
      const stam = p.stamina ?? 100;
      const stamPenalty = stam < 48 ? -4 : stam < 66 ? -2 : 0;
      const unavailPenalty = (p.injuryRounds || 0) > 0 || (p.suspendedRounds || 0) > 0 ? -6 : 0;
      const rebelPenalty = p.morale === 'Rebelde' ? -3 : p.morale === 'Inconforme' ? -1 : 0;
      return sum + p.overall + formBonus + stamPenalty + unavailPenalty + rebelPenalty;
    }, 0) / starters.length;
  let penalty = 0;
  if (starters.length < 11) penalty += (11 - starters.length) * 4.5;
  if (!starters.some((p) => p.position === 'POR')) penalty += 6;
  return clamp(Math.round(avg - penalty), 35, 99);
}

export function autoSelectStartingXI(players: Player[]): Player[] {
  const available = players.filter((p) => !p.onLoan);
  const byPos = (pos: Position) =>
    available.filter((p) => p.position === pos).sort((a, b) => b.overall - a.overall);
  const selectedIds = new Set<string>();
  const quotas: Array<[Position, number]> = [
    ['POR', 1],
    ['DEF', 4],
    ['MED', 4],
    ['DEL', 2],
  ];
  for (const [pos, quota] of quotas) {
    for (const c of byPos(pos).slice(0, quota)) selectedIds.add(c.id);
  }
  if (selectedIds.size < 11) {
    for (const p of [...available].filter((p) => !selectedIds.has(p.id)).sort((a, b) => b.overall - a.overall)) {
      if (selectedIds.size >= 11) break;
      selectedIds.add(p.id);
    }
  }
  return players.map((p) => ({ ...p, starter: !p.onLoan && selectedIds.has(p.id) }));
}

export function getCompetitionForRound(
  round: number,
  division: DivisionLevel,
  internationalTournament: 'libertadores' | 'sudamericana' | null = 'libertadores'
): CompetitionType {
  if (round === 6 || round === 10 || round === 14) {
    return division === 1 && internationalTournament ? 'copa_internacional' : 'copa_nacional';
  }
  if (round === 4 || round === 8 || round === 12 || round === 16) {
    return 'copa_nacional';
  }
  return 'liga';
}

export function getCompetitionLabel(
  comp: CompetitionType,
  country: SouthAmericanCountry,
  division: DivisionLevel,
  internationalTournament: 'libertadores' | 'sudamericana' | null = 'libertadores'
): string {
  if (comp === 'copa_internacional') {
    return internationalTournament ? getTournamentLabel(internationalTournament) : 'Copa Libertadores';
  }
  if (comp === 'copa_nacional') return COUNTRY_META[country].cupName;
  return getLeagueByCountryAndDivision(country, division).name;
}

export function pickRivalForCompetition(
  competition: CompetitionType,
  userCountry: SouthAmericanCountry,
  localRivals: RivalClub[],
  excludeId?: string
): RivalClub {
  if (competition === 'copa_internacional') {
    const foreignClubs: RivalClub[] = [];
    for (const league of LEAGUES) {
      if (league.division !== 1 || league.country === userCountry) continue;
      for (const c of league.clubs.slice(0, 5)) {
        foreignClubs.push({
          id: c.id,
          name: c.name,
          city: c.city,
          stadium: c.stadium,
          overall: c.overall,
          style: c.style,
          roster: [...c.roster],
          country: league.country,
          division: 1,
          budget: c.budget,
        });
      }
    }
    const pool = excludeId && foreignClubs.length > 1 ? foreignClubs.filter((r) => r.id !== excludeId) : foreignClubs;
    return pickRandom(pool);
  }

  const pool = excludeId && localRivals.length > 1 ? localRivals.filter((r) => r.id !== excludeId) : localRivals;
  return pickRandom(pool);
}

export function generateRegionalScouts(
  country: SouthAmericanCountry,
  division: DivisionLevel,
  count = 4
): MarketPlayer[] {
  const positions: Position[] = ['POR', 'DEF', 'MED', 'DEL'];
  const league = getLeagueByCountryAndDivision(country, division);
  const results: MarketPlayer[] = [];

  for (let i = 0; i < count; i += 1) {
    const position = positions[i % positions.length];
    const age = randomInt(18, 28);
    const baseOvr = division === 1 ? randomInt(70, 81) : randomInt(64, 74);
    const upside = age <= 21 ? randomInt(7, 14) : age <= 24 ? randomInt(3, 8) : randomInt(0, 3);
    const potential = clamp(baseOvr + upside, baseOvr, 93);
    const reputation = clamp(baseOvr + randomInt(-6, 7), 45, 90);
    const club = pickRandom(league.clubs);

    results.push({
      id: `sc-${country}-${division}-${Date.now()}-${i}-${randomInt(100, 999)}`,
      name: `${pickRandom(FIRST_NAMES)} ${pickRandom(LAST_NAMES)}`,
      age,
      position,
      overall: baseOvr,
      potential,
      reputation,
      originCountry: country,
      clubId: club.id,
      clubName: club.name,
      division,
      salary: estimateSalary(baseOvr, position, division),
      note: potential - baseOvr >= 8 ? 'Joven de alta proyección detectado' : undefined,
    });
  }
  return results;
}

export function generateJobOffers(
  managerReputation: number,
  currentClubId: string,
  currentDivision: DivisionLevel
): JobOffer[] {
  const candidates: JobOffer[] = [];
  for (const league of LEAGUES) {
    for (const club of league.clubs) {
      if (club.id === currentClubId) continue;
      // Clubs realistically interested in a manager close to their prestige tier
      const diff = club.overall - managerReputation;
      if (diff >= -8 && diff <= 6) {
        candidates.push({
          id: `job-${club.id}-${Date.now()}`,
          clubId: club.id,
          clubName: club.name,
          country: league.country,
          division: league.division,
          leagueName: league.name,
          overall: club.overall,
          budget: club.budget,
          reason:
            club.overall > managerReputation
              ? 'Proyecto ambicioso que busca dar el salto'
              : league.division === 2 && currentDivision === 2
              ? 'Buscan un entrenador para pelear el ascenso'
              : 'Valoran tu experiencia en el continente',
          expiresInRounds: 4,
        });
      }
    }
  }
  return candidates.sort(() => Math.random() - 0.5).slice(0, 4);
}

/**
 * Evaluates whether a club accepts the manager's "Preguntar por el puesto" application.
 */
export function evaluateJobApplication(
  managerReputation: number,
  clubOverall: number,
  division: DivisionLevel
): { accepted: boolean; reason: string } {
  const needed = division === 1 ? clubOverall - 6 : clubOverall - 10;
  if (managerReputation >= needed) {
    return {
      accepted: true,
      reason: 'La directiva acepta tu perfil y te ofrece el banquillo de inmediato.',
    };
  }
  return {
    accepted: false,
    reason: `Necesitas más reputación de DT (${managerReputation}/${Math.round(needed)}). Suma victorias, copas o títulos para acceder a este club.`,
  };
}

export function createClubGameState(
  country: SouthAmericanCountry = DEFAULT_COUNTRY,
  division: DivisionLevel = DEFAULT_DIVISION,
  clubId: string = DEFAULT_CLUB_ID,
  options?: {
    preserveReputation?: number;
    customBudget?: number;
    clubs?: Record<string, ClubRecord>;
    experienceYears?: number;
    licenseLevel?: 1 | 2 | 3 | 4 | 5;
    style?: PreferredCoachStyle;
    career?: {
      wins: number;
      draws: number;
      losses: number;
      promotions: number;
      intMatches: number;
      trophies: number;
      recentForm: Array<'V' | 'E' | 'D'>;
      blockedJobs: Record<string, number>;
    };
  }
): GameState {
  const league = getLeagueByCountryAndDivision(country, division);
  const club = league.clubs.find((c) => c.id === clubId) || league.clubs[0];
  const clubs = options?.clubs ? cloneClubsDb(options.clubs) : cloneClubsDb();
  const clubRec = clubs[club.id];
  const players = buildClubSquad(club, country, division);
  const rivals = buildRivalsForLeague(country, division, club.id);
  const userRating = calculateTeamRating(players);
  const firstComp: CompetitionType = 'liga';
  const firstRival = pickRivalForCompetition(firstComp, country, rivals);
  const rep = options?.preserveReputation ?? clamp(club.overall - 14, 58, 72);
  const trophies = options?.career?.trophies ?? 0;
  const experienceYears = options?.experienceYears ?? 0;
  const licenseLevel =
    options?.licenseLevel ?? calculateCoachLicense(experienceYears, trophies, rep);
  const style: PreferredCoachStyle = options?.style ?? 'equilibrado';
  const startingBudget = options?.customBudget ?? clubRec?.budgetBase ?? club.budget;

  // Initial board trust reflects pressure & whether coach meets club requirements
  let initialTrust = 74;
  if (clubRec) {
    const compat = evaluateCoachCompatibility(clubRec, {
      reputation: rep,
      titles: trophies,
      experienceYears,
      licenseLevel,
      style,
    });
    if (!compat.meetsAll) initialTrust -= 14;
    if (clubRec.reputationHistorical - clubRec.reputationCurrent >= 8) initialTrust -= 6;
    if (clubRec.pressure >= 9) initialTrust -= 4;
  }
  initialTrust = clamp(initialTrust, 48, 84);

  const market = INITIAL_GLOBAL_MARKET.filter((m) => m.clubId !== club.id).map((m) => ({ ...m }));
  const starPlayer = [...players].sort((a, b) => b.overall - a.overall)[0];
  const initialOffers = starPlayer
    ? generateCompetingOffers(starPlayer, country, club.name, { guaranteeAtLeastOne: true })
    : [];
  const { activeBiddingWars, marketFeed } = buildInitialMarketActivity(market, club.name);

  const allStandings = buildAllLeagueStandings(club.id, userRating);
  const intTournament =
    division === 1
      ? club.overall >= 74 || (clubRec?.reputationCurrent ?? 0) >= 75
        ? ('libertadores' as const)
        : ('sudamericana' as const)
      : null;
  const internationalStandings = buildInternationalStandings(
    allStandings,
    club.id,
    userRating,
    intTournament
  );

  // Build foreign rivals pool for international fixtures in the season calendar
  const foreignPool: RivalClub[] = [];
  for (const lg of LEAGUES) {
    if (lg.division !== 1 || lg.country === country) continue;
    for (const c of lg.clubs.slice(0, 4)) {
      foreignPool.push({
        id: c.id,
        name: c.name,
        city: c.city,
        stadium: c.stadium,
        overall: c.overall,
        style: c.style,
        roster: [...c.roster],
        country: lg.country,
        division: 1,
        budget: c.budget,
      });
    }
  }
  const schedule = generateSeasonSchedule({
    season: 1,
    country,
    division,
    rivals,
    internationalTournament: intTournament,
    foreignRivals: foreignPool,
    maxRounds: MAX_ROUNDS,
  });
  const firstFixture = schedule[0];
  const initialContract = createInitialManagerContract({
    season: 1,
    division,
    club: clubRec,
    reputation: rep,
  });
  const europeanStandings = buildEuropeanStandings();
  const uefaEpsCountries = [...DEFAULT_EPS_COUNTRIES];
  const uefaStandings = buildUefaStandings(europeanStandings, uefaEpsCountries);

  return {
    clubId: club.id,
    clubName: club.name,
    clubStadium: club.stadium,
    country,
    leagueId: league.id,
    division,
    season: 1,
    round: 1,
    maxRounds: MAX_ROUNDS,
    currentDate: getSeasonStartDate(1),
    schedule,
    tactics: { ...DEFAULT_TACTICS },
    managerContract: initialContract,
    pendingBoardMeeting: null,
    lastBoardTalkRound: 0,
    triggeredMilestones: [],
    europeanStandings,
    uefaStandings,
    uefaEpsCountries,
    budget: startingBudget,
    managerReputation: rep,
    careerWins: options?.career?.wins ?? 0,
    careerDraws: options?.career?.draws ?? 0,
    careerLosses: options?.career?.losses ?? 0,
    careerPromotions: options?.career?.promotions ?? 0,
    careerIntMatches: options?.career?.intMatches ?? 0,
    recentForm: options?.career?.recentForm ?? [],
    players,
    rivals,
    nextRivalId: firstFixture?.rivalId || firstRival.id,
    nextCompetition: firstFixture?.competition || firstComp,
    nextMatchIsHome: firstFixture ? firstFixture.isHome : true,
    matchHistory: [],
    ledger: createInitialLedger(startingBudget, club.name),
    allStandings,
    internationalTournament: intTournament,
    internationalStandings,
    globalMarket: market,
    transferOffers: initialOffers,
    marketFeed,
    activeBiddingWars,
    jobOffers: generateJobOffers(rep, club.id, division),
    blockedJobs: options?.career?.blockedJobs ?? {},
    clubs,
    clubRosters: {},
    clubOveralls: {},
    managerExperienceYears: experienceYears,
    managerLicenseLevel: licenseLevel,
    managerStyle: style,
    boardTrust: initialTrust,
    soundEnabled: true,
    seasonFinished: false,
    trophies,
    lastSavedAt: new Date().toISOString(),
  };
}

export function createInitialState(): GameState {
  return createClubGameState(DEFAULT_COUNTRY, DEFAULT_DIVISION, DEFAULT_CLUB_ID);
}

function chooseUserScorer(players: Player[]): Player {
  const available = players.filter((p) => !p.onLoan);
  const starters = available.filter((p) => p.starter);
  const pool = starters.length > 0 ? starters : available.length > 0 ? available : players;
  const weights = pool.map((p) => {
    const posWeight =
      p.position === 'DEL' ? 4.8 :
      p.position === 'MED' ? 2.1 :
      p.position === 'DEF' ? 0.45 :
      0.03;
    const ratingWeight = Math.pow(p.overall / 75, 2.2);
    const formWeight = p.form === 'Óptima' ? 1.25 : p.form === 'Baja' ? 0.72 : 1.0;
    return posWeight * ratingWeight * formWeight;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < pool.length; i += 1) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

function generateGoalMinutes(totalGoals: number): number[] {
  const mins: number[] = [];
  for (let i = 0; i < totalGoals; i += 1) {
    mins.push(Math.random() < 0.08 ? 90 + randomInt(1, 3) : randomInt(4, 90));
  }
  return mins.sort((a, b) => a - b);
}

function shiftPlayerForm(form: PlayerForm, outcome: 'V' | 'E' | 'D', scored: boolean): PlayerForm {
  const roll = Math.random();
  if (scored) return roll < 0.65 ? 'Óptima' : 'Normal';
  if (outcome === 'V') {
    if (form === 'Baja' && roll < 0.65) return 'Normal';
    if (form === 'Normal' && roll < 0.35) return 'Óptima';
    return form;
  }
  if (outcome === 'D') {
    if (form === 'Óptima' && roll < 0.45) return 'Normal';
    if (form === 'Normal' && roll < 0.3) return 'Baja';
    return form;
  }
  if (form === 'Baja' && roll < 0.35) return 'Normal';
  if (form === 'Óptima' && roll < 0.2) return 'Normal';
  return form;
}

function simulateLeagueRows(rows: LeagueRow[]): LeagueRow[] {
  const shuffled = [...rows].sort(() => Math.random() - 0.5);
  const deltaMap = new Map<string, { gf: number; ga: number }>();

  for (let i = 0; i + 1 < shuffled.length; i += 2) {
    const a = shuffled[i];
    const b = shuffled[i + 1];
    const d = a.overall - b.overall;
    const gA = samplePoisson(1.4 * Math.exp(d * 0.068));
    const gB = samplePoisson(1.16 * Math.exp(-d * 0.068));
    deltaMap.set(a.clubId, { gf: gA, ga: gB });
    deltaMap.set(b.clubId, { gf: gB, ga: gA });
  }

  return sortStandings(
    rows.map((row) => {
      const delta = deltaMap.get(row.clubId);
      if (!delta) return row;
      const won = delta.gf > delta.ga ? 1 : 0;
      const drawn = delta.gf === delta.ga ? 1 : 0;
      const lost = delta.gf < delta.ga ? 1 : 0;
      return {
        ...row,
        played: row.played + 1,
        won: row.won + won,
        drawn: row.drawn + drawn,
        lost: row.lost + lost,
        gf: row.gf + delta.gf,
        ga: row.ga + delta.ga,
        points: row.points + won * 3 + drawn,
      };
    })
  );
}

export function simulateNextMatch(state: GameState): {
  nextState: GameState;
  match: MatchResult;
  firedNotice?: string;
  loanNotice?: string;
  marketHeadline?: string;
} {
  const competition = state.nextCompetition;
  const rivalFound = findClubAnywhere(state.nextRivalId);
  const rival: RivalClub = rivalFound
    ? {
        id: rivalFound.club.id,
        name: rivalFound.club.name,
        city: rivalFound.club.city,
        stadium: rivalFound.club.stadium,
        overall: state.clubOveralls?.[rivalFound.club.id] ?? rivalFound.club.overall,
        style: rivalFound.club.style,
        roster: state.clubRosters?.[rivalFound.club.id]
          ? [...state.clubRosters[rivalFound.club.id]]
          : [...rivalFound.club.roster],
        country: rivalFound.league.country,
        division: rivalFound.league.division,
        budget: rivalFound.club.budget,
      }
    : pickRivalForCompetition(competition, state.country, state.rivals);

  const userClubRec = state.clubs?.[state.clubId];
  const rivalClubRec = state.clubs?.[rival.id];
  const isDerby = Boolean(userClubRec?.rivalIds.includes(rival.id));

  const isUserHome = state.nextMatchIsHome;
  const userRating = calculateTeamRating(state.players);
  const tacticsFx = getTacticsEffect(state.tactics || DEFAULT_TACTICS, userClubRec?.coachRequirements.preferredStyle);
  // Modulate rival strength subtly with current reputation from CLUBS_DB
  const rivalRepEdge = rivalClubRec
    ? Math.round((rivalClubRec.reputationCurrent - 72) / 9)
    : 0;
  const rivalRating = clamp(rival.overall + rivalRepEdge, 50, 94);

  const effectiveUserRating = clamp(userRating + tacticsFx.ratingBonus, 35, 99);
  const homeRating = isUserHome ? effectiveUserRating : rivalRating;
  const awayRating = isUserHome ? rivalRating : effectiveUserRating;
  const diff = homeRating - awayRating;

  const homeAtkMult = isUserHome ? tacticsFx.attackMult : tacticsFx.defenseMult;
  const awayAtkMult = isUserHome ? tacticsFx.defenseMult : tacticsFx.attackMult;
  const lambdaHome = clamp(1.48 * Math.exp(diff * 0.068) * homeAtkMult, 0.3, 4.1);
  const lambdaAway = clamp(1.18 * Math.exp(-diff * 0.068) * awayAtkMult, 0.22, 3.6);

  const homeGoals = samplePoisson(lambdaHome);
  const awayGoals = samplePoisson(lambdaAway);

  const userGoals = isUserHome ? homeGoals : awayGoals;
  const opponentGoals = isUserHome ? awayGoals : homeGoals;

  const outcome: 'V' | 'E' | 'D' =
    userGoals > opponentGoals ? 'V' : userGoals < opponentGoals ? 'D' : 'E';

  const totalMinutes = generateGoalMinutes(homeGoals + awayGoals);
  const teamTags: Array<'home' | 'away'> = [
    ...Array<'home'>(homeGoals).fill('home'),
    ...Array<'away'>(awayGoals).fill('away'),
  ];
  for (let i = teamTags.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [teamTags[i], teamTags[j]] = [teamTags[j], teamTags[i]];
  }

  const goalCountByPlayerId = new Map<string, number>();
  const goals: MatchGoal[] = totalMinutes.map((minute, index) => {
    const side = teamTags[index];
    const isUserGoal = (isUserHome && side === 'home') || (!isUserHome && side === 'away');
    if (isUserGoal) {
      const scorer = chooseUserScorer(state.players);
      goalCountByPlayerId.set(scorer.id, (goalCountByPlayerId.get(scorer.id) || 0) + 1);
      return { minute, scorer: scorer.name, team: side, detail: pickRandom(GOAL_DETAILS) };
    }
    return { minute, scorer: pickRandom(rival.roster), team: side, detail: pickRandom(GOAL_DETAILS) };
  });

  const possBias = isUserHome ? tacticsFx.possessionBonus : -tacticsFx.possessionBonus;
  const possessionHome = clamp(Math.round(52 + diff * 1.15 + possBias + randomInt(-5, 5)), 30, 70);
  const shotsHome = clamp(Math.round(lambdaHome * 5.2 + randomInt(2, 6)), 4, 24);
  const shotsAway = clamp(Math.round(lambdaAway * 5.2 + randomInt(2, 6)), 3, 22);
  const xgHome = Number(clamp(lambdaHome * (0.72 + Math.random() * 0.55), 0.25, 4.4).toFixed(2));
  const xgAway = Number(clamp(lambdaAway * (0.72 + Math.random() * 0.55), 0.2, 4.0).toFixed(2));

  // Competition prize & ticket scaling driven by CLUBS_DB reputationCurrent, fanbase & derbies
  const divMult = state.division === 1 ? 1.0 : 0.55;
  const compMult =
    competition === 'copa_internacional' ? 1.95 :
    competition === 'copa_nacional' ? 1.25 : 1.0;
  const repRevenueMult = userClubRec
    ? clamp(0.72 + (userClubRec.reputationCurrent / 100) * 0.58 + (userClubRec.fanbase - 5) * 0.06, 0.68, 1.65)
    : 1.0;
  const derbyMult = isDerby ? 1.28 : 1.0;

  const wagesPaid = calculateWageBill(state.players);
  const ticketSales = isUserHome
    ? Math.round(((190_000 + userRating * 1_650 + randomInt(-20_000, 35_000)) * divMult * compMult * repRevenueMult * derbyMult) / 5_000) * 5_000
    : 0;
  const sponsorship = Math.round((SPONSORSHIP_PER_ROUND * divMult * repRevenueMult * (competition === 'copa_internacional' ? 1.5 : 1)) / 5_000) * 5_000;
  const prizeMoney = Math.round(((outcome === 'V' ? WIN_PRIZE : outcome === 'E' ? DRAW_PRIZE : 0) * divMult * compMult) / 5_000) * 5_000;
  const net = ticketSales + sponsorship + prizeMoney - wagesPaid;
  const newBudget = state.budget + net;

  const compLabel = getCompetitionLabel(
    competition,
    state.country,
    state.division,
    state.internationalTournament
  );
  const stamp = `${state.season}-${state.round}-${Date.now()}`;
  const newLedgerEntries: LedgerEntry[] = [];
  let runningBalance = state.budget;

  if (ticketSales > 0) {
    runningBalance += ticketSales;
    newLedgerEntries.push({
      id: `led-taq-${stamp}`,
      season: state.season,
      round: state.round,
      concept: `Taquilla ${compLabel} vs ${rival.name}`,
      category: 'Taquilla',
      amount: ticketSales,
      balanceAfter: runningBalance,
    });
  }

  runningBalance += sponsorship;
  newLedgerEntries.push({
    id: `led-pat-${stamp}`,
    season: state.season,
    round: state.round,
    concept: `Derechos y patrocinio (${compLabel})`,
    category: 'Patrocinio',
    amount: sponsorship,
    balanceAfter: runningBalance,
  });

  if (prizeMoney > 0) {
    runningBalance += prizeMoney;
    newLedgerEntries.push({
      id: `led-pre-${stamp}`,
      season: state.season,
      round: state.round,
      concept: `Prima ${outcome === 'V' ? 'victoria' : 'empate'} (${compLabel})`,
      category: 'Premio',
      amount: prizeMoney,
      balanceAfter: runningBalance,
    });
  }

  runningBalance -= wagesPaid;
  newLedgerEntries.push({
    id: `led-sal-${stamp}`,
    season: state.season,
    round: state.round,
    concept: `Nóminas de la plantilla (J${state.round})`,
    category: 'Salarios',
    amount: -wagesPaid,
    balanceAfter: runningBalance,
  });

  // Update player per-competition stats, reputation, avgRating & loan lifecycle
  let loanNotice: string | undefined;
  let loanSaleRevenue = 0;
  const loanLedgerEntries: LedgerEntry[] = [];
  const nextPlayersRaw: Player[] = [];

  for (const p of state.players) {
    if (p.onLoan) {
      const roundsLeft = p.onLoan.roundsLeft - 1;
      if (roundsLeft <= 0) {
        const optionPrice = p.onLoan.buyOption || 0;
        const shouldExecuteBuy =
          optionPrice > 0 && (Boolean(p.onLoan.isMandatoryBuy) || Math.random() < 0.45);
        if (shouldExecuteBuy && state.players.length - loanLedgerEntries.length > 12) {
          loanSaleRevenue += optionPrice;
          loanLedgerEntries.push({
            id: `led-opcompra-${p.id}-${stamp}`,
            season: state.season,
            round: state.round,
            concept: `${p.onLoan.isMandatoryBuy ? 'Obligación' : 'Opción'} de compra ejercida: ${p.name} (${p.onLoan.toClubName})`,
            category: 'Venta',
            amount: optionPrice,
            balanceAfter: runningBalance + loanSaleRevenue,
          });
          loanNotice = `${p.onLoan.toClubName} ejecutó la compra de ${p.name} por ${(optionPrice / 1_000_000).toFixed(1).replace('.', ',')} M $ tras la cesión.`;
          continue;
        }

        const growth = p.age <= 23 && p.overall < p.potential ? randomInt(1, Math.min(2, p.potential - p.overall)) : 0;
        const returnedOverall = clamp(p.overall + growth, 56, 95);
        const val = calculatePlayerValuations({
          overall: returnedOverall,
          age: p.age,
          potential: Math.max(returnedOverall, p.potential),
          reputation: p.reputation,
          position: p.position,
          originCountry: state.country,
          goalsLiga: p.goalsLiga,
          goalsCopa: p.goalsCopa,
          goalsInt: p.goalsInt,
          matchesInt: p.matchesInt,
          avgRating: p.avgRating,
        });
        nextPlayersRaw.push({
          ...p,
          overall: returnedOverall,
          marketValue: val.southAmerica,
          onLoan: undefined,
          starter: false,
          form: 'Normal',
        });
        loanNotice = `${p.name} regresa de su cesión en ${p.onLoan.toClubName}${growth > 0 ? ` (+${growth} media)` : ''}.`;
        continue;
      }

      nextPlayersRaw.push({
        ...p,
        onLoan: { ...p.onLoan, roundsLeft },
      });
      continue;
    }

    const scored = goalCountByPlayerId.get(p.id) || 0;
    const isInt = competition === 'copa_internacional';
    const isCopa = competition === 'copa_nacional';
    const isLiga = competition === 'liga';
    const repGain = scored > 0 ? (isInt ? scored * 3 : isCopa ? scored * 2 : scored) : 0;
    const nextRep = clamp(p.reputation + repGain, 40, 99);
    const matchPerf = p.starter
      ? clamp(6.4 + (outcome === 'V' ? 0.65 : outcome === 'D' ? -0.45 : 0.1) + scored * 0.9 + (Math.random() - 0.5) * 0.7, 5.2, 9.8)
      : p.avgRating;
    const nextAvg = p.starter
      ? Number(((p.avgRating * p.matches + matchPerf) / (p.matches + 1)).toFixed(1))
      : p.avgRating;

    const goalsLiga = p.goalsLiga + (isLiga ? scored : 0);
    const goalsCopa = p.goalsCopa + (isCopa ? scored : 0);
    const goalsInt = p.goalsInt + (isInt ? scored : 0);
    const matchesInt = p.matchesInt + (isInt && p.starter ? 1 : 0);

    const val = calculatePlayerValuations({
      overall: p.overall,
      age: p.age,
      potential: p.potential,
      reputation: nextRep,
      position: p.position,
      originCountry: state.country,
      goalsLiga,
      goalsCopa,
      goalsInt,
      matchesInt,
      avgRating: nextAvg,
    });

    nextPlayersRaw.push({
      ...p,
      goals: p.goals + scored,
      goalsLiga,
      goalsCopa,
      goalsInt,
      matches: p.matches + (p.starter ? 1 : 0),
      matchesInt,
      avgRating: nextAvg,
      reputation: nextRep,
      marketValue: val.southAmerica,
      form: p.starter ? shiftPlayerForm(p.form, outcome, scored > 0) : p.form,
    });
  }
  const updatedPlayers = nextPlayersRaw;
  const finalBudget = newBudget + loanSaleRevenue;
  if (loanLedgerEntries.length > 0) {
    newLedgerEntries.push(...loanLedgerEntries);
  }

  const narrative = generateMatchNarrative({
    homeTeam: isUserHome ? state.clubName : rival.name,
    awayTeam: isUserHome ? rival.name : state.clubName,
    isUserHome,
    goals,
    userPlayers: updatedPlayers,
    rivalRoster: rival.roster,
    shotsHome,
    shotsAway,
    pressing: state.tactics?.pressing,
    tempo: state.tactics?.tempo,
  });

  const ratingsResult = computeMatchRatings({
    userPlayers: updatedPlayers,
    rivalRoster: rival.roster,
    homeTeam: isUserHome ? state.clubName : rival.name,
    awayTeam: isUserHome ? rival.name : state.clubName,
    isUserHome,
    outcome,
    goals,
    incidents: narrative.incidents,
    userGoals,
    opponentGoals,
  });

  const ratingByName = new Map(ratingsResult.userRatings.map((r) => [r.name, r.rating]));
  const updatedWithRealRatings = updatedPlayers.map((p) => {
    const mr = ratingByName.get(p.name);
    if (!mr || !p.starter || p.onLoan) return p;
    const prevMatches = Math.max(0, p.matches - 1);
    const syncedAvg = Number(((p.avgRating * prevMatches + mr) / Math.max(1, prevMatches + 1)).toFixed(1));
    return { ...p, avgRating: syncedAvg };
  });

  const postCondition = applyPostMatchCondition({
    players: updatedWithRealRatings,
    incidents: narrative.incidents,
    pressing: state.tactics?.pressing,
    tempo: state.tactics?.tempo,
  });
  let conditionedPlayers = postCondition.updatedPlayers;

  const match: MatchResult = {
    id: `m-${state.season}-${state.round}-${Date.now()}`,
    round: state.round,
    season: state.season,
    competition,
    competitionLabel: compLabel,
    homeTeam: isUserHome ? state.clubName : rival.name,
    awayTeam: isUserHome ? rival.name : state.clubName,
    isUserHome,
    userRating,
    rivalId: rival.id,
    rivalName: rival.name,
    rivalRating,
    rivalCountry: rival.country,
    homeGoals,
    awayGoals,
    userGoals,
    opponentGoals,
    outcome,
    possessionHome,
    shotsHome,
    shotsAway,
    xgHome,
    xgAway,
    goals,
    mvpName: ratingsResult.mvpName,
    mvpTeam: ratingsResult.mvpTeam,
    mvpRating: ratingsResult.mvpRating,
    userRatings: ratingsResult.userRatings,
    rivalRatings: ratingsResult.rivalRatings,
    varChecks: narrative.varChecks,
    finances: {
      ticketSales,
      sponsorship,
      prizeMoney,
      wagesPaid,
      net,
    },
    commentary: narrative.commentary,
    incidents: narrative.incidents,
  };

  // Update ALL 14 league standings!
  const nextAllStandings: Record<string, LeagueRow[]> = {};
  for (const league of LEAGUES) {
    const rows = state.allStandings[league.id] || [];
    if (league.id === state.leagueId && competition === 'liga') {
      const otherRows = rows.filter((r) => r.clubId !== state.clubId && r.clubId !== rival.id);
      const updatedOthers = simulateLeagueRows(otherRows);
      const deltaMap = new Map<string, { gf: number; ga: number }>();
      deltaMap.set(state.clubId, { gf: userGoals, ga: opponentGoals });
      deltaMap.set(rival.id, { gf: opponentGoals, ga: userGoals });

      const userAndRival = rows
        .filter((r) => r.clubId === state.clubId || r.clubId === rival.id)
        .map((row) => {
          const delta = deltaMap.get(row.clubId)!;
          const won = delta.gf > delta.ga ? 1 : 0;
          const drawn = delta.gf === delta.ga ? 1 : 0;
          const lost = delta.gf < delta.ga ? 1 : 0;
          return {
            ...row,
            overall: row.clubId === state.clubId ? userRating : row.overall,
            played: row.played + 1,
            won: row.won + won,
            drawn: row.drawn + drawn,
            lost: row.lost + lost,
            gf: row.gf + delta.gf,
            ga: row.ga + delta.ga,
            points: row.points + won * 3 + drawn,
          };
        });

      nextAllStandings[league.id] = sortStandings([...userAndRival, ...updatedOthers]);
    } else {
      // Simulate EVERY other division every matchday so the entire football world advances simultaneously!
      nextAllStandings[league.id] = simulateLeagueRows(rows);
    }
  }

  // Manager reputation & boardTrust update based on RESULT vs EXPECTATIONS from CLUBS_DB
  const userRepCur = userClubRec?.reputationCurrent ?? userRating;
  const rivalRepCur = rivalClubRec?.reputationCurrent ?? rivalRating;
  const expectedDiff = userRepCur - rivalRepCur; // >0 means user is expected to win
  const pressureFactor = (userClubRec?.pressure ?? 6) / 7; // 0.3 to 1.43
  const sleepingGap = userClubRec ? userClubRec.reputationHistorical - userClubRec.reputationCurrent : 0;
  const sleepingPressure = sleepingGap >= 8 ? 1.25 : 1.0;
  const compBonus = competition === 'copa_internacional' ? 1.55 : competition === 'copa_nacional' ? 1.15 : 1.0;

  // Underdog win yields bigger rep boost; favorite loss hurts more
  let repDelta = 0;
  let trustDelta = 0;
  if (outcome === 'V') {
    const surpriseBoost = expectedDiff < -3 ? 0.9 : expectedDiff > 6 ? -0.15 : 0.25;
    repDelta = (0.7 + surpriseBoost) * compBonus + (isDerby ? 0.5 : 0);
    trustDelta = (5 + (expectedDiff < -3 ? 4 : 0) + (isDerby ? 3 : 0));
  } else if (outcome === 'E') {
    repDelta = expectedDiff < -5 ? 0.55 : expectedDiff > 6 ? -0.35 : 0.1;
    trustDelta = expectedDiff > 6 ? -4 * pressureFactor : expectedDiff < -5 ? 3 : 0;
  } else {
    const upsetPenalty = expectedDiff > 6 ? 0.8 : expectedDiff < -6 ? -0.35 : 0.2;
    repDelta = -(0.6 + upsetPenalty) * pressureFactor;
    trustDelta = -(6 + (expectedDiff > 4 ? 4 : 0) + (isDerby ? 3 : 0)) * pressureFactor * sleepingPressure;
  }

  // Lower patience if coach doesn't meet club requirements
  const coachCompat = userClubRec
    ? evaluateCoachCompatibility(userClubRec, {
        reputation: state.managerReputation,
        titles: state.trophies,
        experienceYears: state.managerExperienceYears,
        licenseLevel: state.managerLicenseLevel,
        style: state.managerStyle,
      })
    : null;
  if (coachCompat && !coachCompat.meetsAll && outcome === 'D') {
    trustDelta -= 3;
  }

  let nextManagerRep = Number(clamp(state.managerReputation + repDelta, 40, 98).toFixed(1));
  let nextBoardTrust = Math.round(clamp(state.boardTrust + trustDelta, 0, 100));

  // Live market simulation: bidding war escalations, withdrawals, AI transfers & shock bombs!
  const marketStep = processWeeklyMarket({
    season: state.season,
    round: state.round,
    userClubName: state.clubName,
    userCountry: state.country,
    userPlayers: updatedPlayers,
    globalMarket: state.globalMarket,
    transferOffers: state.transferOffers,
    activeBiddingWars: state.activeBiddingWars || [],
    marketFeed: state.marketFeed || [],
    clubRosters: state.clubRosters || {},
    clubOveralls: state.clubOveralls || {},
    allStandings: nextAllStandings,
  });
  let nextOffers = marketStep.nextTransferOffers;
  let extraFeed = marketStep.nextMarketFeed;

  const shouldTriggerOffer =
    competition === 'copa_internacional' || competition === 'copa_nacional'
      ? Math.random() < 0.78
      : Math.random() < 0.56;

  if (nextOffers.length < 10 && shouldTriggerOffer) {
    const availablePool = updatedPlayers.filter((p) => !p.onLoan);
    const scoredPlayers = availablePool.filter((p) => (goalCountByPlayerId.get(p.id) || 0) > 0);
    const listedPlayers = availablePool.filter((p) => p.listedForTransfer);
    const hotPool =
      listedPlayers.length > 0 && Math.random() < 0.68
        ? listedPlayers
        : scoredPlayers.length > 0
        ? scoredPlayers
        : [...availablePool]
            .sort((a, b) => (b.goalsInt * 6 + b.goalsCopa * 3 + b.potential) - (a.goalsInt * 6 + a.goalsCopa * 3 + a.potential))
            .slice(0, 5);
    const chosen = pickRandom(hotPool);
    if (chosen && !nextOffers.some((o) => o.playerId === chosen.id)) {
      const generated = generateCompetingOffers(chosen, state.country, state.clubName);
      const val = calculatePlayerValuations({
        overall: chosen.overall,
        age: chosen.age,
        potential: chosen.potential,
        reputation: chosen.reputation,
        position: chosen.position,
        originCountry: state.country,
        goalsLiga: chosen.goalsLiga,
        goalsCopa: chosen.goalsCopa,
        goalsInt: chosen.goalsInt,
        matchesInt: chosen.matchesInt,
        avgRating: chosen.avgRating,
      });
      // Release-clause threat alert when clause is below European market value
      const mapped =
        val.hasEuropeanPull && chosen.releaseClause <= val.europe * 0.9
          ? [
              {
                id: `off-claus-${chosen.id}-${Date.now()}`,
                playerId: chosen.id,
                playerName: chosen.name,
                buyerClub: val.exampleEUClub !== 'Sin puja fuerte aún' ? val.exampleEUClub : 'SL Benfica',
                buyerCountry: 'EU' as const,
                buyerRegion: 'europa' as const,
                amount: chosen.releaseClause,
                reason: '¡Amenaza de pago de cláusula de rescisión!',
                expiresInRounds: 2,
                interestTier: 'Alta' as const,
                bidRound: 1,
              },
              ...generated.slice(0, 2),
            ]
          : generated;
      if (mapped.length > 0) {
        nextOffers = [...mapped, ...nextOffers].slice(0, 12);
        extraFeed = [
          {
            id: `mf-useroff-${chosen.id}-${state.round}-${Date.now()}`,
            season: state.season,
            round: state.round,
            type: 'oferta' as const,
            headline:
              mapped.length >= 2
                ? `¡Ofertas por ${chosen.name}! ${mapped.length} clubes entraron en la puja`
                : `${mapped[0].buyerClub} envió una oferta por ${chosen.name}`,
            detail: `Mejor oferta actual: ${(mapped[0].amount / 1_000_000).toFixed(1).replace('.', ',')} M $ (${mapped[0].buyerClub}).`,
            playerName: chosen.name,
            fromClub: state.clubName,
            toClub: mapped[0].buyerClub,
            amount: mapped[0].amount,
          },
          ...extraFeed,
        ].slice(0, 45);
      }
    }
  }

  const activeTable = nextAllStandings[state.leagueId] || [];
  const seasonFinished = state.round >= state.maxRounds;
  const userFinishedFirst = seasonFinished && activeTable[0]?.clubId === state.clubId;
  const nextTrophies = state.trophies + (userFinishedFirst ? 1 : 0);
  const nextRoundNumber = seasonFinished ? state.maxRounds : state.round + 1;

  // Update schedule fixture result & derive next match directly from schedule
  const updatedSchedule = (state.schedule || []).map((fx) =>
    fx.round === state.round
      ? { ...fx, played: true, userGoals, opponentGoals, outcome }
      : fx
  );
  const upcomingFixture = !seasonFinished
    ? updatedSchedule.find((fx) => fx.round === nextRoundNumber)
    : undefined;

  const nextCompetition = upcomingFixture
    ? upcomingFixture.competition
    : getCompetitionForRound(nextRoundNumber, state.division, state.internationalTournament);
  const nextRival = upcomingFixture
    ? { id: upcomingFixture.rivalId }
    : pickRivalForCompetition(nextCompetition, state.country, state.rivals, rival.id);
  const nextMatchDate = upcomingFixture
    ? upcomingFixture.date
    : getRoundDate(state.season, nextRoundNumber);
  const playedMatchDate =
    updatedSchedule.find((fx) => fx.round === state.round)?.date || state.currentDate;

  // Update Copa Libertadores & Copa Sudamericana live tables on international matchdays!
  const nextIntStandings =
    competition === 'copa_internacional'
      ? {
          libertadores: simulateInternationalMatchday(
            state.internationalStandings?.libertadores || [],
            state.internationalTournament === 'libertadores'
              ? {
                  userClubId: state.clubId,
                  rivalId: rival.id,
                  userGoals,
                  rivalGoals: opponentGoals,
                  userRating,
                }
              : undefined
          ),
          sudamericana: simulateInternationalMatchday(
            state.internationalStandings?.sudamericana || [],
            state.internationalTournament === 'sudamericana'
              ? {
                  userClubId: state.clubId,
                  rivalId: rival.id,
                  userGoals,
                  rivalGoals: opponentGoals,
                  userRating,
                }
              : undefined
          ),
        }
      : state.internationalStandings;

  // Decay blocked job application cooldowns
  const nextBlockedJobs: Record<string, number> = {};
  for (const [cid, rounds] of Object.entries(state.blockedJobs || {})) {
    if (rounds > 1) nextBlockedJobs[cid] = rounds - 1;
  }

  // Firing check: high pressure + low trust = REALLY sacked (becomes unemployed)!
  let firedNotice: string | undefined;
  let isUnemployed = Boolean(state.isUnemployed);
  let formerClubName = state.formerClubName;
  if (nextBoardTrust <= 0 && !seasonFinished) {
    nextManagerRep = Number(clamp(nextManagerRep - 3.5, 40, 98).toFixed(1));
    nextBlockedJobs[state.clubId] = 6;
    nextBoardTrust = 0;
    isUnemployed = true;
    formerClubName = state.clubName;
    firedNotice = `¡La directiva de ${state.clubName} te destituyó! Quedaste SIN TRABAJO. Avanza el tiempo para recibir ofertas o sondeos de otros clubes o selecciones.`;
  }

  const nextLicenseLevel = calculateCoachLicense(
    state.managerExperienceYears,
    nextTrophies,
    nextManagerRep
  );

  // Refresh DT job offers periodically or when fired
  const nextJobOffers =
    firedNotice || state.round % 4 === 0
      ? generateJobOffers(nextManagerRep, state.clubId, state.division)
      : state.jobOffers;

  const nextRecentForm: Array<'V' | 'E' | 'D'> = [outcome, ...(state.recentForm || [])].slice(0, 5);

  // Check automatic milestone board meetings (mid-season J8, end-of-season J16, crisis, hot streak)
  const triggered = [...(state.triggeredMilestones || [])];
  let pendingBoardMeeting = state.pendingBoardMeeting || null;
  const tempStateForMeeting: GameState = {
    ...state,
    round: nextRoundNumber,
    currentDate: seasonFinished ? playedMatchDate : nextMatchDate,
    allStandings: marketStep.nextAllStandings,
    boardTrust: nextBoardTrust,
    recentForm: nextRecentForm,
    seasonFinished,
  };
  const midKey = `s${state.season}-mid`;
  const endKey = `s${state.season}-end`;
  const crisisKey = `s${state.season}-crisis-${Math.floor(state.round / 4)}`;
  const hotKey = `s${state.season}-hot`;

  if (firedNotice) {
    pendingBoardMeeting = null;
  } else if (!pendingBoardMeeting) {
    if (seasonFinished && !triggered.includes(endKey)) {
      pendingBoardMeeting = buildMilestoneMeeting(tempStateForMeeting, 'fin_temporada');
      triggered.push(endKey);
    } else if (state.round === 8 && !triggered.includes(midKey)) {
      pendingBoardMeeting = buildMilestoneMeeting(tempStateForMeeting, 'mitad_temporada');
      triggered.push(midKey);
    } else if (nextBoardTrust <= 32 && !triggered.includes(crisisKey)) {
      pendingBoardMeeting = buildMilestoneMeeting(tempStateForMeeting, 'crisis');
      triggered.push(crisisKey);
    } else if (
      nextRecentForm.length >= 4 &&
      nextRecentForm.slice(0, 4).every((f) => f === 'V') &&
      !triggered.includes(hotKey)
    ) {
      pendingBoardMeeting = buildMilestoneMeeting(tempStateForMeeting, 'racha_positiva');
      triggered.push(hotKey);
    }
  }

  // Simulate ALL European domestic leagues & UEFA competitions continuously with calendar rounds!
  const nextEuroStandings = state.europeanStandings
    ? simulateEuropeanMatchday(state.europeanStandings)
    : buildEuropeanStandings();
  const baseUefaStandings =
    state.uefaStandings || buildUefaStandings(nextEuroStandings, state.uefaEpsCountries || DEFAULT_EPS_COUNTRIES);
  const nextUefaStandings =
    state.round % 2 === 0 && state.round <= 14
      ? simulateUefaMatchday(baseUefaStandings, 1)
      : baseUefaStandings;

  // Auto-advance CONMEBOL (Libertadores & Sudamericana) and UEFA brackets strictly by calendar round!
  const nextConmebolSeason = advanceConmebolSeasonByRound(
    state.conmebolSeason,
    marketStep.nextAllStandings,
    state.round
  );
  const nextUefaBrackets = advanceUefaBracketsByRound(
    nextUefaStandings,
    state.uefaBrackets,
    state.round
  );

  const saWinOpen = getTransferWindowStatus(seasonFinished ? playedMatchDate : nextMatchDate, 'sudamerica').isOpen;
  const euWinOpen = getTransferWindowStatus(seasonFinished ? playedMatchDate : nextMatchDate, 'europa').isOpen;
  const dynamicRumors = generateDynamicRumors({
    season: state.season,
    round: state.round,
    market: marketStep.nextGlobalMarket,
    userPlayers: conditionedPlayers,
    userClubName: state.clubName,
    saOpen: saWinOpen,
    euOpen: euWinOpen,
    count: Math.random() < 0.65 ? 2 : 1,
  });
  extraFeed = [...dynamicRumors, ...extraFeed].slice(0, 60);

  // Dynamic release clause activation by rich EU/SA clubs
  const clauseEvent = maybeTriggerClauseActivation({
    ...state,
    players: conditionedPlayers,
  });
  if (clauseEvent.offer && clauseEvent.feed && nextOffers.length < 14) {
    nextOffers = [clauseEvent.offer, ...nextOffers];
    extraFeed = [clauseEvent.feed, ...extraFeed].slice(0, 60);
  }

  // Dynamic player rebellion in dressing room
  const rebelEvent = maybeTriggerPlayerRebellion({
    ...state,
    players: conditionedPlayers,
  });
  if (rebelEvent.playerId && rebelEvent.feed) {
    conditionedPlayers = conditionedPlayers.map((p) =>
      p.id === rebelEvent.playerId
        ? { ...p, morale: 'Rebelde', rebellionReason: rebelEvent.reason }
        : p
    );
    extraFeed = [rebelEvent.feed, ...extraFeed].slice(0, 60);
  }

  // Advance youth academy development passively every matchday
  const nextYouthAcademy = advanceAcademyRound(
    state.youthAcademy && state.youthAcademy.length > 0
      ? state.youthAcademy
      : generateInitialAcademy(state.country, 6, userClubRec?.youthAcademy ?? 6)
  );

  // Pre-agreements countdown (if closed window approaches)
  const nextPreAgreements = (state.preAgreements || []).map((pre) => ({
    ...pre,
    roundsToClose: Math.max(0, pre.roundsToClose - 1),
  }));

  // Compute end-of-season awards & trophy cabinet record!
  let nextSeasonAwards = state.seasonAwards || [];
  let nextTrophyCabinet = state.trophyCabinet || [];
  if (seasonFinished && !nextSeasonAwards.some((a) => a.season === state.season)) {
    const awardsRecord = computeSeasonAwards({
      ...state,
      players: conditionedPlayers,
      allStandings: marketStep.nextAllStandings,
      internationalStandings: nextIntStandings,
      uefaStandings: nextUefaStandings,
    });
    nextSeasonAwards = [awardsRecord, ...nextSeasonAwards];
    if (userFinishedFirst) {
      nextTrophyCabinet = [
        {
          id: `tr-liga-${state.season}-${Date.now()}`,
          season: state.season,
          title: `Campeón ${getLeagueByCountryAndDivision(state.country, state.division).name}`,
          clubName: state.clubName,
          kind: 'liga',
        },
        ...nextTrophyCabinet,
      ];
    }
    if (awardsRecord.reyDeAmerica.isUserPlayer) {
      nextTrophyCabinet = [
        {
          id: `tr-rey-${state.season}-${Date.now()}`,
          season: state.season,
          title: `Rey de América (${awardsRecord.reyDeAmerica.name})`,
          clubName: state.clubName,
          kind: 'premio',
        },
        ...nextTrophyCabinet,
      ];
    }
  }

  // Keep free agents pool populated organically
  const existingFreeCount = marketStep.nextGlobalMarket.filter((m) => m.isFreeAgent).length;
  const nextGlobalMarketWithFree =
    existingFreeCount < 6
      ? [...generateFreeAgents(state.country, state.division, 8 - existingFreeCount), ...marketStep.nextGlobalMarket]
      : marketStep.nextGlobalMarket;

  // Weekly press digest, AI coach firings/hirings, club streaks & interactive press conference
  const worldDigest = generateWeeklyWorldDigest({
    ...state,
    round: state.round,
    currentDate: seasonFinished ? playedMatchDate : (nextMatchDate > state.currentDate ? nextMatchDate : state.currentDate),
    players: conditionedPlayers,
    allStandings: marketStep.nextAllStandings,
    europeanStandings: nextEuroStandings,
    matchHistory: [match, ...state.matchHistory],
  });

  const nextDateEffective = seasonFinished
    ? playedMatchDate
    : nextMatchDate > state.currentDate
    ? nextMatchDate
    : state.currentDate;

  // Holidays & Boxing Day special event
  const holidayEvent = getCalendarSpecialEvent(nextDateEffective);
  if (holidayEvent?.staminaRecoveryBonus) {
    conditionedPlayers = conditionedPlayers.map((p) => ({
      ...p,
      stamina: Math.min(100, (p.stamina ?? 90) + holidayEvent.staminaRecoveryBonus!),
      morale:
        p.morale === 'Rebelde'
          ? 'Inconforme'
          : p.morale === 'Inconforme'
          ? 'Normal'
          : p.morale,
    }));
  }
  const holidayNote = holidayEvent ? `${holidayEvent.title}: ${holidayEvent.detail}` : state.lastHolidayNote;

  // Domestic knockout cup auto-progression
  const nextDomesticCups = { ...(state.domesticCups || {}) };
  nextDomesticCups[state.country] = advanceDomesticCupByRound(
    nextDomesticCups[state.country],
    state.country,
    marketStep.nextAllStandings,
    state.round,
    state.clubName
  );

  // National teams, qualifiers, FIFA windows & major tournaments
  const currentYear = Number(nextDateEffective.slice(0, 4)) || 2026;
  const nextNationalWorld = advanceNationalWorldByRound(
    state.nationalWorld,
    nextDateEffective,
    state.round,
    currentYear
  );

  // Classics & Fan Mood
  const classicLabel = getClassicLabel(state.clubName, rival.name);
  let nextFanMood = state.fanMood ?? 65;
  const nextClassicHistory = [...(state.classicHistory || [])];
  if (classicLabel) {
    nextFanMood = clamp(nextFanMood + (outcome === 'V' ? 14 : outcome === 'E' ? 2 : -15), 5, 100);
    nextClassicHistory.unshift({
      id: `cl-${state.season}-${state.round}-${Date.now()}`,
      season: state.season,
      round: state.round,
      rivalName: rival.name,
      scoreLabel: `${match.homeGoals}-${match.awayGoals}`,
      outcome,
      fanNote:
        outcome === 'V'
          ? `¡Delirio total en el ${classicLabel}! La hinchada celebra en las calles.`
          : outcome === 'E'
          ? `Empate caliente en el ${classicLabel}.`
          : `Duro golpe en el ${classicLabel}; la hinchada exige reacción inmediata.`,
    });
  } else {
    nextFanMood = clamp(nextFanMood + (outcome === 'V' ? 5 : outcome === 'E' ? 0 : -6), 5, 100);
  }

  // Transfer clauses progress & payouts
  const userRankNow = Math.max(
    1,
    (marketStep.nextAllStandings[state.leagueId] || []).findIndex((r) => r.clubId === state.clubId) + 1
  );
  const clauseRes = updateTransferClausesAfterMatch(
    state.transferClauses,
    conditionedPlayers,
    userRankNow,
    seasonFinished
  );
  const budgetAfterClauses = finalBudget + clauseRes.netCashDelta;
  if (clauseRes.netCashDelta !== 0) {
    newLedgerEntries.push({
      id: `led-clause-${Date.now()}`,
      season: state.season,
      round: state.round,
      concept: clauseRes.notices[0] || 'Ejecución de cláusula variable de fichaje',
      category: clauseRes.netCashDelta > 0 ? 'Venta' : 'Fichaje',
      amount: clauseRes.netCashDelta,
      balanceAfter: budgetAfterClauses,
    });
  }

  // Coach approaches (clubs & national teams tempting by plata/proyecto/prestigio)
  let nextApproaches = (state.coachApproaches || [])
    .map((a) => ({ ...a, roundsLeft: a.roundsLeft - 1 }))
    .filter((a) => a.roundsLeft > 0 || a.status === 'esperando' || a.status === 'representante');
  if (nextApproaches.length < 3 && (isUnemployed || Math.random() < 0.34)) {
    const clubList = Object.values(state.clubs).map((c) => ({
      id: c.id,
      name: c.name,
      country: c.country,
      division: (c.league === 'segunda' ? 2 : 1) as 1 | 2,
      overall: state.clubOveralls?.[c.id] ?? Math.round(58 + c.reputationCurrent * 0.25),
      budget: c.budgetBase,
    }));
    const probe = generateCoachApproach({
      managerReputation: nextManagerRep,
      currentClubId: state.clubId,
      managedNationalId: nextNationalWorld.managedTeamId,
      availableClubs: clubList,
      isUnemployed,
    });
    if (probe && !nextApproaches.some((a) => a.targetId === probe.targetId)) {
      nextApproaches = [probe, ...nextApproaches].slice(0, 6);
    }
  }

  const nextState: GameState = {
    ...state,
    isUnemployed,
    formerClubName,
    round: nextRoundNumber,
    currentDate: nextDateEffective,
    schedule: updatedSchedule,
    pendingBoardMeeting,
    triggeredMilestones: triggered,
    europeanStandings: nextEuroStandings,
    uefaStandings: nextUefaStandings,
    conmebolSeason: nextConmebolSeason,
    uefaBrackets: nextUefaBrackets,
    domesticCups: nextDomesticCups,
    nationalWorld: nextNationalWorld,
    fanMood: nextFanMood,
    classicHistory: nextClassicHistory.slice(0, 20),
    transferClauses: clauseRes.nextClauses,
    coachApproaches: nextApproaches,
    lastHolidayNote: holidayNote,
    pressNews: worldDigest.pressNews,
    coachCarousel: worldDigest.coachCarousel,
    clubStreaks: worldDigest.clubStreaks,
    pendingPressConference: worldDigest.pressConference,
    budget: budgetAfterClauses,
    managerReputation: nextManagerRep,
    managerLicenseLevel: nextLicenseLevel,
    boardTrust: nextBoardTrust,
    careerWins: (state.careerWins || 0) + (outcome === 'V' ? 1 : 0),
    careerDraws: (state.careerDraws || 0) + (outcome === 'E' ? 1 : 0),
    careerLosses: (state.careerLosses || 0) + (outcome === 'D' ? 1 : 0),
    careerIntMatches: (state.careerIntMatches || 0) + (competition === 'copa_internacional' ? 1 : 0),
    recentForm: nextRecentForm,
    players: conditionedPlayers,
    youthAcademy: nextYouthAcademy,
    preAgreements: nextPreAgreements,
    seasonAwards: nextSeasonAwards,
    trophyCabinet: nextTrophyCabinet,
    nextRivalId: nextRival.id,
    nextCompetition,
    nextMatchIsHome: upcomingFixture ? upcomingFixture.isHome : !isUserHome,
    matchHistory: [match, ...state.matchHistory],
    ledger: [...newLedgerEntries.reverse(), ...state.ledger],
    allStandings: marketStep.nextAllStandings,
    internationalStandings: nextIntStandings,
    clubRosters: marketStep.nextClubRosters,
    clubOveralls: marketStep.nextClubOveralls,
    globalMarket: nextGlobalMarketWithFree,
    transferOffers: nextOffers,
    marketFeed: extraFeed,
    activeBiddingWars: marketStep.nextBiddingWars,
    jobOffers: nextJobOffers,
    blockedJobs: nextBlockedJobs,
    seasonFinished,
    trophies: nextTrophies,
  };

  return {
    nextState,
    match,
    firedNotice,
    loanNotice,
    marketHeadline: marketStep.marketHeadline,
  };
}

export function advanceToNewSeason(state: GameState): GameState {
  const newSeason = state.season + 1;
  const activeTable = state.allStandings[state.leagueId] || [];
  const userRank = activeTable.findIndex((r) => r.clubId === state.clubId) + 1;
  const activeLeague = getLeagueByCountryAndDivision(state.country, state.division);

  let nextDivision: DivisionLevel = state.division;
  let divChangeNote = '';
  const hasDiv2 = LEAGUES.some((l) => l.country === state.country && l.division === 2);
  if (state.division === 2 && userRank <= Math.max(1, activeLeague.promoCount)) {
    nextDivision = 1;
    divChangeNote = ' · Ascenso a Primera División';
  } else if (state.division === 1 && hasDiv2 && userRank > activeTable.length - activeLeague.relegCount) {
    nextDivision = 2;
    divChangeNote = ' · Descenso a Segunda División';
  }

  const nextLeague = getLeagueByCountryAndDivision(state.country, nextDivision);
  const nextRivals = buildRivalsForLeague(state.country, nextDivision, state.clubId);

  const progressedPlayers = state.players.map((p) => {
    const newAge = p.age + 1;
    let delta = 0;
    if (newAge <= 23 && p.overall < p.potential) delta = randomInt(1, Math.min(4, p.potential - p.overall));
    else if (newAge <= 26 && p.overall < p.potential) delta = randomInt(0, Math.min(2, p.potential - p.overall));
    else if (newAge <= 29) delta = randomInt(-1, 0);
    else delta = randomInt(-2, -1);

    const newOverall = clamp(p.overall + delta, 56, 95);
    const val = calculatePlayerValuations({
      overall: newOverall,
      age: newAge,
      potential: Math.max(newOverall, p.potential),
      reputation: p.reputation,
      position: p.position,
      originCountry: state.country,
    });
    return {
      ...p,
      age: newAge,
      overall: newOverall,
      potential: Math.max(newOverall, p.potential),
      marketValue: val.southAmerica,
      contractYears: Math.max(1, (p.contractYears || 2) - 1),
      goals: 0,
      goalsLiga: 0,
      goalsCopa: 0,
      goalsInt: 0,
      matches: 0,
      matchesInt: 0,
      stamina: 100,
      injuryRounds: 0,
      injuryName: undefined,
      yellowCards: 0,
      suspendedRounds: 0,
      avgRating: 6.7,
      form: 'Normal' as PlayerForm,
    };
  });

  const seasonPrize = Math.round(
    ((state.division === 1 ? 1.0 : 0.45) *
      (userRank === 1 ? 6_000_000 : userRank <= 3 ? 3_500_000 : userRank <= 6 ? 1_800_000 : 900_000)) /
      100_000
  ) * 100_000;
  const newBudget = state.budget + seasonPrize;
  const nextRep = clamp(
    state.managerReputation + (userRank === 1 ? 4 : userRank <= 3 ? 2 : nextDivision < state.division ? 3 : 0),
    45,
    98
  );

  const nextUserRating = calculateTeamRating(progressedPlayers);
  const qualifiedTourney = getQualifiedTournamentForRank(state.country, state.division, userRank);
  const nextIntStandings = buildInternationalStandings(
    state.allStandings,
    state.clubId,
    nextUserRating,
    qualifiedTourney
  );
  const nextAllStandings = buildAllLeagueStandings(state.clubId, nextUserRating);
  const nextComp: CompetitionType = 'liga';
  const nextRival = pickRivalForCompetition(nextComp, state.country, nextRivals);

  const bonusEntry: LedgerEntry = {
    id: `led-season-${newSeason}-${Date.now()}`,
    season: newSeason,
    round: 0,
    concept: `Premio Temporada ${state.season} (${userRank}º puesto${divChangeNote})`,
    category: 'Premio',
    amount: seasonPrize,
    balanceAfter: newBudget,
  };

  const promoted = nextDivision < state.division;
  const relegated = nextDivision > state.division;
  const nextExpYears = (state.managerExperienceYears || 0) + 1;
  const nextLicense = calculateCoachLicense(nextExpYears, state.trophies, nextRep);

  // Update active club's reputationCurrent & titles in gameState.clubs based on season result!
  const updatedClubs = cloneClubsDb(state.clubs);
  const activeClubRec = updatedClubs[state.clubId];
  if (activeClubRec) {
    const repShift = userRank === 1 ? 3 : promoted ? 2 : userRank <= 3 ? 1 : relegated ? -3 : userRank > activeTable.length * 0.7 ? -1 : 0;
    activeClubRec.reputationCurrent = clamp(activeClubRec.reputationCurrent + repShift, 40, 96);
    activeClubRec.league = nextDivision === 1 ? 'primera' : 'segunda';
    if (userRank === 1 && state.division === 1) {
      activeClubRec.titlesNational += 1;
      activeClubRec.reputationHistorical = clamp(activeClubRec.reputationHistorical + 1, 45, 99);
    }
  }

  const foreignPool: RivalClub[] = [];
  for (const lg of LEAGUES) {
    if (lg.division !== 1 || lg.country === state.country) continue;
    for (const c of lg.clubs.slice(0, 4)) {
      foreignPool.push({
        id: c.id,
        name: c.name,
        city: c.city,
        stadium: c.stadium,
        overall: c.overall,
        style: c.style,
        roster: [...c.roster],
        country: lg.country,
        division: 1,
        budget: c.budget,
      });
    }
  }
  const newSchedule = generateSeasonSchedule({
    season: newSeason,
    country: state.country,
    division: nextDivision,
    rivals: nextRivals,
    internationalTournament: qualifiedTourney,
    foreignRivals: foreignPool,
    maxRounds: state.maxRounds,
  });
  const firstFix = newSchedule[0];

  const prevContract = state.managerContract || createInitialManagerContract({
    season: state.season,
    division: state.division,
    club: activeClubRec,
    reputation: nextRep,
  });
  const nextYearsLeft = Math.max(1, prevContract.yearsLeft - 1);

  const nextEps = state.uefaEpsCountries || [...DEFAULT_EPS_COUNTRIES];
  const freshEuro = buildEuropeanStandings();
  const freshUefa = buildUefaStandings(state.europeanStandings || freshEuro, nextEps);

  return {
    ...state,
    season: newSeason,
    round: 1,
    currentDate: getSeasonStartDate(newSeason),
    schedule: newSchedule,
    pendingBoardMeeting: null,
    triggeredMilestones: [],
    europeanStandings: freshEuro,
    uefaStandings: freshUefa,
    conmebolSeason: buildConmebolSeason(nextAllStandings, newSeason),
    uefaBrackets: {},
    pendingPressConference: null,
    uefaEpsCountries: nextEps,
    managerContract: { ...prevContract, yearsLeft: nextYearsLeft },
    division: nextDivision,
    leagueId: nextLeague.id,
    budget: newBudget,
    managerReputation: nextRep,
    managerExperienceYears: nextExpYears,
    managerLicenseLevel: nextLicense,
    boardTrust: userRank <= 3 || promoted ? 82 : relegated ? 50 : 68,
    clubs: updatedClubs,
    careerPromotions: (state.careerPromotions || 0) + (promoted ? 1 : 0),
    players: progressedPlayers,
    rivals: nextRivals,
    nextRivalId: firstFix?.rivalId || nextRival.id,
    nextCompetition: firstFix?.competition || nextComp,
    nextMatchIsHome: firstFix ? firstFix.isHome : true,
    allStandings: nextAllStandings,
    internationalTournament: qualifiedTourney,
    internationalStandings: nextIntStandings,
    jobOffers: generateJobOffers(nextRep, state.clubId, nextDivision),
    ledger: [bonusEntry, ...state.ledger],
    seasonFinished: false,
  };
}

/**
 * Avanza 1 o 2 días en el calendario real para mover pujas, cierres de mercado y retiradas.
 */
export function simulateDays(
  state: GameState,
  days: number
): { nextState: GameState; headline?: string; daysAdvanced: number } {
  const step = Math.max(1, Math.min(state.isUnemployed ? 30 : 2, Math.round(days)));
  const nextDate = advanceDate(state.currentDate, step);
  const sa = getTransferWindowStatus(nextDate, 'sudamerica');
  const eu = getTransferWindowStatus(nextDate, 'europa');
  const fifaWin = getFifaWindowStatus(nextDate);
  const holiday = getCalendarSpecialEvent(nextDate);

  const res = processDailyMarket({
    days: Math.min(2, step),
    season: state.season,
    round: state.round,
    saOpen: sa.isOpen,
    euOpen: eu.isOpen,
    userClubName: state.isUnemployed ? '' : state.clubName,
    userPlayers: state.isUnemployed ? [] : state.players,
    globalMarket: state.globalMarket,
    transferOffers: state.isUnemployed ? [] : state.transferOffers,
    activeBiddingWars: state.activeBiddingWars || [],
    marketFeed: state.marketFeed || [],
    clubRosters: state.clubRosters || {},
    clubOveralls: state.clubOveralls || {},
    allStandings: state.allStandings,
  });

  const extraDailyRumors = state.isUnemployed
    ? []
    : generateDynamicRumors({
        season: state.season,
        round: state.round,
        market: res.nextGlobalMarket,
        userPlayers: state.players,
        userClubName: state.clubName,
        saOpen: sa.isOpen,
        euOpen: eu.isOpen,
        count: Math.random() < 0.7 ? 1 : 0,
      });

  // Unemployed job hunting: generate offers & approaches while time passes!
  let nextJobOffers = state.jobOffers;
  let nextApproaches = state.coachApproaches || [];
  let headline = extraDailyRumors[0]?.headline || res.headline;

  if (state.isUnemployed) {
    if (step >= 7 || Math.random() < 0.45) {
      nextJobOffers = generateJobOffers(state.managerReputation, state.clubId, state.division);
    }
    const clubList = Object.values(state.clubs).map((c) => ({
      id: c.id,
      name: c.name,
      country: c.country,
      division: (c.league === 'segunda' ? 2 : 1) as 1 | 2,
      overall: state.clubOveralls?.[c.id] ?? Math.round(58 + c.reputationCurrent * 0.25),
      budget: c.budgetBase,
    }));
    const probe = generateCoachApproach({
      managerReputation: state.managerReputation,
      currentClubId: state.clubId,
      managedNationalId: state.nationalWorld?.managedTeamId ?? null,
      availableClubs: clubList,
      isUnemployed: true,
    });
    if (probe && !nextApproaches.some((a) => a.targetId === probe.targetId)) {
      nextApproaches = [probe, ...nextApproaches].slice(0, 6);
      headline = `¡Nuevo sondeo! ${probe.targetName} te busca por ${probe.motive}.`;
    } else {
      headline = headline || `Buscando banquillo... ${nextJobOffers.length} ofertas en el mercado.`;
    }
  }

  const nextNationalWorld = state.nationalWorld
    ? { ...state.nationalWorld, activeWindow: fifaWin }
    : undefined;

  return {
    nextState: {
      ...state,
      currentDate: nextDate,
      globalMarket: res.nextGlobalMarket,
      transferOffers: state.isUnemployed ? [] : res.nextTransferOffers,
      activeBiddingWars: res.nextBiddingWars,
      marketFeed: [...extraDailyRumors, ...res.nextMarketFeed].slice(0, 60),
      clubRosters: res.nextClubRosters,
      clubOveralls: res.nextClubOveralls,
      allStandings: res.nextAllStandings,
      jobOffers: nextJobOffers,
      coachApproaches: nextApproaches,
      nationalWorld: nextNationalWorld,
      lastHolidayNote: holiday ? `${holiday.title}: ${holiday.detail}` : state.lastHolidayNote,
    },
    headline,
    daysAdvanced: step,
  };
}

/**
 * Simula rápidamente desde la jornada actual hasta `targetRound` (inclusive),
 * deteniéndose si el DT es despedido, termina la temporada o surge reunión clave de directiva.
 */
export function simulateToRound(
  state: GameState,
  targetRound: number
): {
  nextState: GameState;
  matchesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  lastMatch: MatchResult | null;
  stopReason?: string;
} {
  let curr = state;
  let matchesPlayed = 0;
  let wins = 0;
  let draws = 0;
  let losses = 0;
  let lastMatch: MatchResult | null = null;
  let stopReason: string | undefined;

  const capRound = Math.min(curr.maxRounds, Math.max(curr.round, targetRound));

  while (!curr.seasonFinished && curr.round <= capRound) {
    const out = simulateNextMatch(curr);
    curr = out.nextState;
    lastMatch = out.match;
    matchesPlayed += 1;
    if (out.match.outcome === 'V') wins += 1;
    else if (out.match.outcome === 'E') draws += 1;
    else losses += 1;

    if (out.firedNotice) {
      stopReason = out.firedNotice;
      break;
    }
    if (curr.pendingBoardMeeting && curr.pendingBoardMeeting.id !== state.pendingBoardMeeting?.id) {
      stopReason = `La directiva solicitó hablar contigo (${curr.pendingBoardMeeting.title}).`;
      break;
    }
    if (curr.seasonFinished) break;
  }

  return { nextState: curr, matchesPlayed, wins, draws, losses, lastMatch, stopReason };
}

/**
 * Crea un modo carrera empezando en cualquier club europeo (14 ligas: ES, EN, IT, FR, DE, PT, NL).
 * Reutiliza el motor completo de partidos, fichajes, prensa, selecciones y copas con sedes rotativas.
 */
export function createEuropeanClubGameState(
  euCountry: EuropeanCountry,
  division: DivisionLevel,
  euClubId: string,
  options?: {
    preserveReputation?: number;
    experienceYears?: number;
    style?: PreferredCoachStyle;
  }
): GameState {
  const euLeague = getEuroLeague(euCountry, division);
  const euClub = euLeague.clubs.find((c) => c.id === euClubId) || euLeague.clubs[0];

  const base = createClubGameState('AR', division, undefined, {
    preserveReputation: options?.preserveReputation ?? Math.max(55, Math.min(90, euClub.overall - 4)),
    experienceYears: options?.experienceYears ?? 0,
    style: options?.style ?? 'equilibrado',
  });

  const deltaOvr = euClub.overall - 74;
  const scaledPlayers: Player[] = base.players.map((p) => {
    const ovr = clamp(p.overall + deltaOvr, 62, 92);
    const pot = Math.max(ovr, clamp(p.potential + deltaOvr, 65, 95));
    const val = calculatePlayerValuations({
      overall: ovr,
      potential: pot,
      age: p.age,
      reputation: clamp(ovr + 3, 55, 97),
      position: p.position,
      originCountry: 'EU',
      goalsLiga: 0,
      goalsCopa: 0,
      goalsInt: 0,
      avgRating: 6.7,
    });
    return {
      ...p,
      originCountry: 'EU',
      overall: ovr,
      potential: pot,
      reputation: clamp(ovr + 2, 50, 96),
      marketValue: Math.round(val.europe),
      releaseClause: Math.round(val.europe * 2.2),
      salary: estimateSalary(ovr, p.position, division),
    };
  });

  const euRivals: RivalClub[] = euLeague.clubs
    .filter((c) => c.id !== euClub.id)
    .slice(0, 15)
    .map((c) => ({
      id: c.id,
      name: c.name,
      city: c.city,
      stadium: `Estadio de ${c.city}`,
      overall: c.overall,
      style: 'Equilibrado',
      roster: [],
      country: 'AR',
      division,
      budget: c.budgetEur,
    }));

  const firstRival = euRivals[0];
  const updatedSchedule = base.schedule.map((fx, idx) => {
    if (fx.competition === 'liga' && euRivals.length > 0) {
      const rv = euRivals[idx % euRivals.length];
      return {
        ...fx,
        rivalId: rv.id,
        rivalName: rv.name,
      };
    }
    return fx;
  });

  const clubRecord: ClubRecord = {
    ...(base.clubs[base.clubId] || Object.values(base.clubs)[0]),
    id: euClub.id,
    name: euClub.name,
    country: 'AR',
    league: division === 1 ? 'primera' : 'segunda',
    city: euClub.city,
    reputationCurrent: clamp(euClub.overall + 3, 45, 98),
    reputationHistorical: clamp(euClub.overall + 5, 45, 99),
    budgetBase: euClub.budgetEur,
    salaryCap: Math.round(euClub.budgetEur / 35),
    trainingFacilities: division === 1 ? 8 : 6,
    youthAcademy: division === 1 ? 8 : 6,
    fanbase: division === 1 ? 8 : 6,
    pressure: euClub.overall >= 82 ? 9 : division === 1 ? 7 : 5,
    rivalIds: euRivals.slice(0, 2).map((r) => r.id),
  };

  return {
    ...base,
    clubId: euClub.id,
    clubName: euClub.name,
    clubStadium: `Estadio de ${euClub.name} · ${euClub.city}`,
    europeanCareer: {
      country: euCountry,
      leagueId: euLeague.id,
      leagueName: euLeague.name,
      cupName: euLeague.cupName,
      clubId: euClub.id,
      clubName: euClub.name,
      city: euClub.city,
      overall: euClub.overall,
      budgetEur: euClub.budgetEur,
    },
    budget: euClub.budgetEur,
    players: scaledPlayers,
    rivals: euRivals,
    schedule: updatedSchedule,
    nextRivalId: firstRival?.id || base.nextRivalId,
    clubs: { ...base.clubs, [euClub.id]: clubRecord },
    ledger: createInitialLedger(euClub.budgetEur, euClub.name),
  };
}

