import type { ClubRecord, PreferredCoachStyle } from './clubsDb';

export type Position = 'POR' | 'DEF' | 'MED' | 'DEL';

export type PlayerForm = 'Óptima' | 'Normal' | 'Baja';

export type NavTab = 'plantilla' | 'calendario' | 'partido' | 'mercado' | 'prensa' | 'selecciones' | 'ligas' | 'clubes' | 'finanzas';

export type CountryCode = 'AR' | 'BR' | 'PE' | 'CL' | 'UY' | 'VE' | 'PY' | 'BO' | 'CO' | 'EC' | 'EU';

export type SouthAmericanCountry = Exclude<CountryCode, 'EU'>;

export type DivisionLevel = 1 | 2;

export type BuyerRegion = 'mismo_pais' | 'sudamerica' | 'europa';

export type CompetitionType = 'liga' | 'copa_nacional' | 'copa_internacional';

export interface LoanDetails {
  toClubId: string;
  toClubName: string;
  loanFee: number;
  salaryCoveredPct: number; // % del salario pagado por el club destino
  buyOption?: number;       // monto opción/obligación de compra
  isMandatoryBuy?: boolean;
  roundsLeft: number;
}

export interface Player {
  id: string;
  name: string;
  age: number;
  position: Position;
  overall: number;
  potential: number;
  reputation: number; // "nombre" / fama mediática 1–99
  originCountry: CountryCode;
  salary: number;
  marketValue: number;
  contractYears: number;     // años restantes de contrato (1-5)
  releaseClause: number;     // cláusula de rescisión ($)
  listedForTransfer: boolean;
  askingPrice?: number;
  onLoan?: LoanDetails;
  form: PlayerForm;
  starter: boolean;
  lineupSlot?: number;
  stamina?: number; // 0-100 energía física
  injuryRounds?: number; // jornadas de baja por lesión
  injuryName?: string;
  yellowCards?: number; // amarillas acumuladas (3 = sanción 1 partido)
  suspendedRounds?: number; // jornadas de suspensión
  morale?: 'Alta' | 'Normal' | 'Inconforme' | 'Rebelde';
  rebellionReason?: string;
  isYouthGraduate?: boolean;
  goals: number;
  goalsLiga: number;
  goalsCopa: number;
  goalsInt: number;
  matches: number;
  matchesInt: number;
  avgRating: number; // rendimiento medio 5.0 - 9.5
  note?: string;
}

export interface YouthPlayer {
  id: string;
  name: string;
  age: number; // 15 - 19
  position: Position;
  overall: number; // 52 - 70
  potential: number; // 74 - 93
  originCountry: SouthAmericanCountry;
  progress: number; // 0 - 100 hacia +1 media
  focus: 'Técnica' | 'Físico' | 'Definición' | 'Defensa';
  trait: string;
  estimatedSaleEU: number;
}

export interface MarketPlayer {
  id: string;
  name: string;
  age: number;
  position: Position;
  overall: number;
  potential: number;
  reputation: number;
  originCountry: CountryCode;
  clubId: string;
  clubName: string;
  division: DivisionLevel;
  salary: number;
  note?: string;
  isFreeAgent?: boolean;
  benchmarkLocal?: number;
  benchmarkSA?: number;
  benchmarkEU?: number;
}

export interface ValuationBreakdown {
  baseValue: number;
  sameCountry: number;
  southAmerica: number;
  europe: number;
  ageFactor: number;
  potentialFactor: number;
  reputationFactor: number;
  performanceFactor: number;
  leagueFactor: number;
  exampleLocalClub: string;
  exampleSAClub: string;
  exampleEUClub: string;
  hasEuropeanPull: boolean;
}

export interface TransferOffer {
  id: string;
  playerId: string;
  playerName: string;
  buyerClub: string;
  buyerCountry: CountryCode;
  buyerRegion: BuyerRegion;
  amount: number;
  reason: string;
  expiresInRounds: number;
  daysLeft?: number;
  interestTier: 'Alta' | 'Media' | 'Oportunista';
  bidRound?: number;
  isWarRaise?: boolean;
  previousAmount?: number;
}

export type MarketEventType =
  | 'transfer'
  | 'bomba'
  | 'puja'
  | 'retirada'
  | 'se_queda'
  | 'oferta'
  | 'sondeo'
  | 'contacto'
  | 'preacuerdo'
  | 'robo'
  | 'clausula'
  | 'rebeldia'
  | 'cesion_rumor';

export type PreAgreementStage =
  | 'sondeo'
  | 'apalabrado_club'
  | 'apalabrado_jugador'
  | 'acuerdo_cerrado'
  | 'robado';

export interface PreAgreement {
  id: string;
  marketPlayerId: string;
  playerName: string;
  fromClub: string;
  originCountry: CountryCode;
  position: Position;
  age: number;
  overall: number;
  potential: number;
  dealType: 'compra' | 'cesion' | 'cesion_opcion' | 'cesion_obligatoria' | 'trueque';
  stage: PreAgreementStage;
  agreedFee: number;
  agreedSalary: number;
  windowTarget: string;
  statusNote: string;
  swapPlayerName?: string;
  hijackedBy?: string;
  hijackPrice?: number;
  roundsToClose: number;
}

export interface MarketFeedEvent {
  id: string;
  season: number;
  round: number;
  type: MarketEventType;
  headline: string;
  detail: string;
  playerName: string;
  fromClub?: string;
  toClub?: string;
  amount?: number;
}

export interface BiddingWarClub {
  clubName: string;
  country: CountryCode;
  region: BuyerRegion;
  amount: number;
  status: 'activa' | 'subida' | 'retirada';
}

export interface ActiveBiddingWar {
  id: string;
  marketPlayerId: string;
  playerName: string;
  fromClub: string;
  originCountry: CountryCode;
  position: Position;
  age: number;
  overall: number;
  potential: number;
  bids: BiddingWarClub[];
  roundsLeft: number;
  daysLeft?: number;
  status: 'en_curso' | 'vendido' | 'se_queda';
  isShockDeal?: boolean;
  resolutionText?: string;
}

export interface LeagueClub {
  id: string;
  name: string;
  city: string;
  stadium: string;
  overall: number;
  budget: number;
  style: string;
  roster: string[];
}

export interface LeagueDefinition {
  id: string;
  country: SouthAmericanCountry;
  countryName: string;
  division: DivisionLevel;
  name: string;
  shortName: string;
  cupName: string;
  marketMultiplier: number;
  promoCount: number;
  relegCount: number;
  clubs: LeagueClub[];
}

export interface RivalClub {
  id: string;
  name: string;
  city: string;
  stadium: string;
  overall: number;
  style: string;
  roster: string[];
  country: SouthAmericanCountry;
  division: DivisionLevel;
  budget: number;
}

export interface MatchGoal {
  minute: number;
  scorer: string;
  team: 'home' | 'away';
  detail: string;
}

export interface MatchFinances {
  ticketSales: number;
  sponsorship: number;
  prizeMoney: number;
  wagesPaid: number;
  net: number;
}

export type MatchEventType =
  | 'inicio'
  | 'ocasion'
  | 'atajada'
  | 'palo'
  | 'penal'
  | 'tiro_libre'
  | 'var'
  | 'amarilla'
  | 'roja'
  | 'lesion'
  | 'gol'
  | 'cambio'
  | 'entretiempo'
  | 'final';

export interface PlayerMatchRating {
  name: string;
  position: Position;
  rating: number; // 1.0 - 10.0
  goals: number;
  yellow?: boolean;
  red?: boolean;
  injured?: boolean;
  isSub?: boolean;
  isMvp?: boolean;
}

export interface VarReviewInfo {
  minute: number;
  reason: string;
  decision: string;
  team: 'home' | 'away';
}

export interface MatchCommentaryEvent {
  minute: number;
  type: MatchEventType;
  team?: 'home' | 'away';
  text: string;
  playerName?: string;
  isKey?: boolean;
}

export interface MatchIncident {
  minute: number;
  playerId?: string;
  playerName: string;
  team: 'home' | 'away';
  type: 'amarilla' | 'roja' | 'lesion';
  detail: string;
  roundsOut?: number;
}

export interface MatchResult {
  id: string;
  round: number;
  season: number;
  competition: CompetitionType;
  competitionLabel: string;
  homeTeam: string;
  awayTeam: string;
  isUserHome: boolean;
  userRating: number;
  rivalId: string;
  rivalName: string;
  rivalRating: number;
  rivalCountry: SouthAmericanCountry;
  homeGoals: number;
  awayGoals: number;
  userGoals: number;
  opponentGoals: number;
  outcome: 'V' | 'E' | 'D';
  possessionHome: number;
  shotsHome: number;
  shotsAway: number;
  xgHome: number;
  xgAway: number;
  goals: MatchGoal[];
  mvpName: string;
  mvpTeam?: string;
  mvpRating?: number;
  userRatings?: PlayerMatchRating[];
  rivalRatings?: PlayerMatchRating[];
  varChecks?: VarReviewInfo[];
  finances: MatchFinances;
  commentary?: MatchCommentaryEvent[];
  incidents?: MatchIncident[];
}

export type PressNewsCategory = 'destacada' | 'despido' | 'fichaje' | 'scouting' | 'racha' | 'polemica';

export interface PressNewsItem {
  id: string;
  season: number;
  round: number;
  date: string;
  category: PressNewsCategory;
  headline: string;
  summary: string;
  clubName?: string;
  coachName?: string;
  playerName?: string;
}

export interface CoachCarouselItem {
  id: string;
  round: number;
  clubName: string;
  region: 'SA' | 'EU';
  action: 'despido' | 'contratacion' | 'ratificado';
  outgoingCoach?: string;
  incomingCoach?: string;
  reason: string;
}

export interface ClubStreakItem {
  clubId: string;
  clubName: string;
  region: 'SA' | 'EU';
  leagueName: string;
  kind: 'racha_top' | 'crisis';
  headline: string;
  detail: string;
}

export interface PressOption {
  id: string;
  label: string;
  tone: 'humilde' | 'ambiciosa' | 'protectora' | 'polemica';
  trustDelta: number;
  repDelta: number;
  moraleEffect: 'boost' | 'neutral' | 'tense';
  reaction: string;
}

export interface PressConference {
  id: string;
  round: number;
  contextLabel: string;
  journalist: string;
  question: string;
  options: PressOption[];
  answered?: boolean;
  chosenReaction?: string;
}

export interface UefaBracketMatch {
  id: string;
  homeName: string;
  awayName: string;
  homeScore: number | string;
  awayScore: number | string;
  winner?: 'home' | 'away';
  note?: string;
}

export interface UefaBracketState {
  stage: 'liga' | 'playoffs' | 'octavos' | 'cuartos' | 'semis' | 'final' | 'campeon';
  r16: UefaBracketMatch[];
  qf: UefaBracketMatch[];
  sf: UefaBracketMatch[];
  finalMatch?: UefaBracketMatch;
  champion?: string;
}

export interface AwardRecipient {
  name: string;
  club: string;
  region: 'SA' | 'EU';
  position: Position;
  rating: number;
  statLabel: string;
  isUserPlayer?: boolean;
}

export interface BestXIEntry {
  pos: Position;
  name: string;
  club: string;
  overall: number;
  isUserPlayer?: boolean;
}

export interface SeasonAwardsRecord {
  season: number;
  ballonDor: AwardRecipient;
  theBest: AwardRecipient;
  reyDeAmerica: AwardRecipient;
  goldenBoot: AwardRecipient;
  bestXI_EU: BestXIEntry[];
  bestXI_SA: BestXIEntry[];
  leagueChampion: string;
  libertadoresChampion: string;
  sudamericanaChampion: string;
  championsChampion: string;
  userClubName: string;
  userRank: number;
}

export interface TrophyCabinetEntry {
  id: string;
  season: number;
  title: string;
  clubName: string;
  kind: 'liga' | 'copa' | 'libertadores' | 'sudamericana' | 'premio';
}

export type LedgerCategory =
  | 'Taquilla'
  | 'Patrocinio'
  | 'Premio'
  | 'Salarios'
  | 'Fichaje'
  | 'Venta'
  | 'Renovación'
  | 'Capital inicial';

export interface LedgerEntry {
  id: string;
  season: number;
  round: number;
  concept: string;
  category: LedgerCategory;
  amount: number;
  balanceAfter: number;
}

export type InternationalTournament = 'libertadores' | 'sudamericana';

export interface InternationalRow {
  clubId: string;
  name: string;
  country: SouthAmericanCountry;
  overall: number;
  isUser: boolean;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface LeagueRow {
  clubId: string;
  name: string;
  overall: number;
  isUser: boolean;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface JobOffer {
  id: string;
  clubId: string;
  clubName: string;
  country: SouthAmericanCountry;
  division: DivisionLevel;
  leagueName: string;
  overall: number;
  budget: number;
  reason: string;
  expiresInRounds: number;
}

export type TacticFormation =
  | '4-4-2'
  | '4-3-3'
  | '4-2-3-1'
  | '4-1-4-1'
  | '4-4-2 Rombo'
  | '3-5-2'
  | '3-4-3'
  | '5-3-2';
export type TacticMentality = 'Ofensivo' | 'Equilibrado' | 'Defensivo';
export type TacticPressing = 'Alta' | 'Media' | 'Baja';
export type TacticTempo = 'Rápido' | 'Equilibrado' | 'Pausado';
export type TacticWidth = 'Bandas' | 'Equilibrado' | 'Interior';

export interface TeamTactics {
  formation: TacticFormation;
  mentality: TacticMentality;
  pressing: TacticPressing;
  tempo?: TacticTempo;
  width?: TacticWidth;
}

export interface ScheduleFixture {
  round: number;
  date: string; // ISO YYYY-MM-DD
  rivalId: string;
  rivalName: string;
  rivalCountry: SouthAmericanCountry;
  rivalOverall: number;
  isHome: boolean;
  competition: CompetitionType;
  competitionLabel: string;
  played: boolean;
  userGoals?: number;
  opponentGoals?: number;
  outcome?: 'V' | 'E' | 'D';
}

export interface ManagerContract {
  yearsTotal: number;    // 1 - 6 años
  yearsLeft: number;     // 1 - 6 años restantes
  salaryPerRound: number; // salario personal por jornada ($)
  startSeason: number;
  objective: string;
  bonusPrize: number;
}

export type BoardMeetingTrigger =
  | 'pre_mercado'
  | 'mitad_temporada'
  | 'fin_temporada'
  | 'racha_positiva'
  | 'crisis'
  | 'iniciativa_dt';

export interface BoardMeeting {
  id: string;
  trigger: BoardMeetingTrigger;
  title: string;
  message: string;
  tone: 'positiva' | 'neutra' | 'alerta' | 'ultimatum';
  date: string;
  round: number;
  resolved: boolean;
  offerExtension?: {
    years: number;
    salaryPerRound: number;
    objective: string;
  };
}

export interface GameState {
  clubId: string;
  clubName: string;
  clubStadium: string;
  country: SouthAmericanCountry;
  leagueId: string;
  division: DivisionLevel;
  europeanCareer?: {
    country: EuropeanCountry;
    leagueId: string;
    leagueName: string;
    cupName: string;
    clubId: string;
    clubName: string;
    city: string;
    overall: number;
    budgetEur: number;
  };
  season: number;
  round: number;
  maxRounds: number;
  currentDate: string; // ISO YYYY-MM-DD
  schedule: ScheduleFixture[];
  tactics: TeamTactics;
  managerContract: ManagerContract;
  pendingBoardMeeting: BoardMeeting | null;
  lastBoardTalkRound: number;
  triggeredMilestones: string[];
  budget: number;
  managerReputation: number; // 1–99 reputación del DT
  careerWins: number;
  careerDraws: number;
  careerLosses: number;
  careerPromotions: number;
  careerIntMatches: number;
  recentForm: Array<'V' | 'E' | 'D'>;
  players: Player[];
  rivals: RivalClub[];
  nextRivalId: string;
  nextCompetition: CompetitionType;
  nextMatchIsHome: boolean;
  matchHistory: MatchResult[];
  ledger: LedgerEntry[];
  allStandings: Record<string, LeagueRow[]>;
  internationalTournament: InternationalTournament | null;
  internationalStandings: Record<InternationalTournament, InternationalRow[]>;
  globalMarket: MarketPlayer[];
  transferOffers: TransferOffer[];
  marketFeed: MarketFeedEvent[];
  activeBiddingWars: ActiveBiddingWar[];
  jobOffers: JobOffer[];
  blockedJobs: Record<string, number>;
  clubs: Record<string, ClubRecord>;
  clubRosters: Record<string, string[]>;
  clubOveralls: Record<string, number>;
  managerExperienceYears: number;
  managerLicenseLevel: 1 | 2 | 3 | 4 | 5;
  managerStyle: PreferredCoachStyle;
  boardTrust: number; // 0-100 confianza de la directiva (0 = despido)
  soundEnabled: boolean;
  seasonFinished: boolean;
  trophies: number;
  lastSavedAt: string | null;
  europeanStandings?: Record<string, import('./europeanLeagues').EuroLeagueRow[]>;
  uefaStandings?: Record<UefaTournament, import('./europeanLeagues').UefaTableRow[]>;
  uefaEpsCountries?: EuropeanCountry[];
  youthAcademy?: YouthPlayer[];
  preAgreements?: PreAgreement[];
  seasonAwards?: SeasonAwardsRecord[];
  trophyCabinet?: TrophyCabinetEntry[];
  conmebolSeason?: import('./conmebolEngine').ConmebolSeason;
  uefaBrackets?: Partial<Record<UefaTournament, UefaBracketState>>;
  pressNews?: PressNewsItem[];
  pendingPressConference?: PressConference | null;
  coachCarousel?: CoachCarouselItem[];
  clubStreaks?: ClubStreakItem[];
  isUnemployed?: boolean;
  formerClubName?: string;
  transferClauses?: TransferClause[];
  domesticCups?: Partial<Record<SouthAmericanCountry, DomesticCupState>>;
  fanMood?: number;
  classicHistory?: ClassicRecord[];
  pressProfile?: PressProfile;
  coachApproaches?: CoachApproach[];
  nationalWorld?: NationalWorldState;
  lastHolidayNote?: string;
}

export type TransferClauseType = 'goles' | 'partidos' | 'clasificacion';

export interface TransferClause {
  id: string;
  playerName: string;
  clubName: string;
  direction: 'pagar' | 'cobrar';
  type: TransferClauseType;
  target: number;
  progress: number;
  bonusAmount: number;
  triggered: boolean;
}

export type NationalConfederation = 'CONMEBOL' | 'UEFA' | 'CONCACAF' | 'CAF' | 'AFC';

export type NationalTournamentId =
  | 'mundial'
  | 'copa_america'
  | 'eurocopa'
  | 'nations_uefa'
  | 'nations_concacaf'
  | 'afcon'
  | 'asian_cup'
  | 'confederaciones';

export interface NationalTeam {
  id: string;
  name: string;
  code: string;
  flag?: string;
  confederation: NationalConfederation;
  overall: number;
  coach: string;
  rank: number;
  qualifiedWorldCup?: boolean;
}

export interface NationalQualifierRow {
  teamId: string;
  name: string;
  code: string;
  overall: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
  qualified: boolean;
}

export interface NationalPoolPlayer {
  id: string;
  name: string;
  club: string;
  position: Position;
  overall: number;
  age: number;
  fitness: number;
  form: 'Excelente' | 'Buena' | 'Regular';
  calledUp: boolean;
  youthLevel: 'Sub-20' | 'Sub-23' | 'Mayor';
  photoUrl?: string;
}

export interface NationalMatchResult {
  id: string;
  date: string;
  label: string;
  competition: string;
  opponent: string;
  homeScore: number;
  awayScore: number;
  isHome: boolean;
  outcome: 'V' | 'E' | 'D';
}

export interface NationalTournamentState {
  id: NationalTournamentId;
  name: string;
  year: number;
  region: string;
  status: 'programado' | 'en_curso' | 'finalizado';
  host?: string;
  startDate?: string;
  endDate?: string;
  participantsCount?: number;
  formatNote?: string;
  groups?: Array<{ name: string; teams: string[]; topClubs?: string }>;
  quarterfinalists?: string[];
  champion?: string;
  finalist?: string;
  semifinals: string[];
}

export interface NationalJobProposal {
  id: string;
  teamId: string;
  teamName: string;
  flag: string;
  confederation: NationalConfederation;
  overall: number;
  rank: number;
  objective: string;
  salaryBonus: number;
  minRepRequired: number;
  source: 'invitacion' | 'postulacion';
  status: 'pendiente' | 'negociando' | 'aceptada' | 'rechazada';
  note?: string;
}

export interface NationalWorldState {
  teams: NationalTeam[];
  qualifiers: Record<NationalConfederation, NationalQualifierRow[]>;
  tournaments: NationalTournamentState[];
  activeWindow: {
    active: boolean;
    label: string;
    daysLeft: number;
    phase: 'eliminatorias' | 'nations' | 'torneo_mayor' | 'amistoso';
  } | null;
  managedTeamId: string | null;
  pool: NationalPoolPlayer[];
  scoutedLog: string[];
  results: NationalMatchResult[];
  proposals?: NationalJobProposal[];
  lastWindowKey?: string;
}

export interface DomesticCupMatch {
  id: string;
  roundLabel: 'Octavos' | 'Cuartos' | 'Semis' | 'Final';
  homeName: string;
  awayName: string;
  homeScore: number | string;
  awayScore: number | string;
  winner?: 'home' | 'away';
  isUserMatch?: boolean;
}

export interface DomesticCupState {
  country: SouthAmericanCountry;
  cupName: string;
  stage: 'octavos' | 'cuartos' | 'semis' | 'final' | 'campeon';
  r16: DomesticCupMatch[];
  qf: DomesticCupMatch[];
  sf: DomesticCupMatch[];
  finalMatch?: DomesticCupMatch;
  champion?: string;
}

export type CoachApproachMotive = 'plata' | 'proyecto' | 'prestigio';

export interface CoachApproach {
  id: string;
  targetKind: 'club' | 'seleccion';
  targetId: string;
  targetName: string;
  region: 'SA' | 'EU' | 'INT';
  country?: SouthAmericanCountry;
  division?: DivisionLevel;
  overall: number;
  budgetOrBonus: number;
  motive: CoachApproachMotive;
  motiveDetail: string;
  status: 'pendiente' | 'esperando' | 'representante' | 'aceptado' | 'rechazado';
  roundsLeft: number;
  improvedOffer?: string;
}

export interface ClassicRecord {
  id: string;
  season: number;
  round: number;
  rivalName: string;
  scoreLabel: string;
  outcome: 'V' | 'E' | 'D';
  fanNote: string;
}

export interface PressProfile {
  conservador: number;
  ambicioso: number;
  polemico: number;
  protector: number;
}

export type EuropeanCountry = 'ES' | 'EN' | 'IT' | 'FR' | 'DE' | 'PT' | 'NL';
export type UefaTournament = 'champions' | 'europa' | 'conference';
