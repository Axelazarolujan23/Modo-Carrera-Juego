import {
  CoachApproach,
  CoachApproachMotive,
  DomesticCupMatch,
  DomesticCupState,
  LeagueRow,
  Player,
  PressProfile,
  SouthAmericanCountry,
  TransferClause,
} from './types';
import { COUNTRY_META } from './leagues';
import { INITIAL_NATIONAL_TEAMS } from './nationalTeams';

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/* ---------------- 1. DOMESTIC NATIONAL CUPS ---------------- */

function simCupTie(a: string, b: string, id: string, roundLabel: DomesticCupMatch['roundLabel'], userClubName: string): { match: DomesticCupMatch; winner: string } {
  const sa = Math.floor(Math.random() * 4);
  const sb = Math.floor(Math.random() * 4);
  const winHome = sa > sb ? true : sb > sa ? false : Math.random() < 0.5;
  return {
    match: {
      id,
      roundLabel,
      homeName: a,
      awayName: b,
      homeScore: sa,
      awayScore: sb,
      winner: winHome ? 'home' : 'away',
      isUserMatch: a === userClubName || b === userClubName,
    },
    winner: winHome ? a : b,
  };
}

export function buildDomesticCup(
  country: SouthAmericanCountry,
  allStandings: Record<string, LeagueRow[]>,
  userClubName: string
): DomesticCupState {
  const rows = [
    ...(allStandings[`${country}-1`] || []),
    ...(allStandings[`${country}-2`] || []),
  ];
  const names = rows.slice(0, 16).map((r) => r.name);
  while (names.length < 16) names.push(`Club Invitado ${names.length + 1}`);

  const r16: DomesticCupMatch[] = [];
  for (let i = 0; i < 8; i += 1) {
    r16.push({
      id: `dc-${country}-r16-${i}`,
      roundLabel: 'Octavos',
      homeName: names[i],
      awayName: names[15 - i],
      homeScore: '-',
      awayScore: '-',
      isUserMatch: names[i] === userClubName || names[15 - i] === userClubName,
    });
  }

  return {
    country,
    cupName: COUNTRY_META[country].cupName,
    stage: 'octavos',
    r16,
    qf: [],
    sf: [],
  };
}

export function advanceDomesticCupByRound(
  current: DomesticCupState | undefined,
  country: SouthAmericanCountry,
  allStandings: Record<string, LeagueRow[]>,
  round: number,
  userClubName: string
): DomesticCupState {
  let cup = current || buildDomesticCup(country, allStandings, userClubName);

  if (round >= 4 && cup.stage === 'octavos') {
    const winners: string[] = [];
    const r16 = cup.r16.map((m, i) => {
      const res = simCupTie(m.homeName, m.awayName, `dc-${country}-r16-${i}`, 'Octavos', userClubName);
      winners.push(res.winner);
      return res.match;
    });
    const qf: DomesticCupMatch[] = [];
    for (let i = 0; i < 4; i += 1) {
      qf.push({
        id: `dc-${country}-qf-${i}`,
        roundLabel: 'Cuartos',
        homeName: winners[i * 2],
        awayName: winners[i * 2 + 1],
        homeScore: '-',
        awayScore: '-',
        isUserMatch: winners[i * 2] === userClubName || winners[i * 2 + 1] === userClubName,
      });
    }
    cup = { ...cup, stage: 'cuartos', r16, qf };
  }

  if (round >= 8 && cup.stage === 'cuartos') {
    const winners: string[] = [];
    const qf = cup.qf.map((m, i) => {
      const res = simCupTie(m.homeName, m.awayName, `dc-${country}-qf-${i}`, 'Cuartos', userClubName);
      winners.push(res.winner);
      return res.match;
    });
    const sf: DomesticCupMatch[] = [
      {
        id: `dc-${country}-sf-0`,
        roundLabel: 'Semis',
        homeName: winners[0],
        awayName: winners[1],
        homeScore: '-',
        awayScore: '-',
        isUserMatch: winners[0] === userClubName || winners[1] === userClubName,
      },
      {
        id: `dc-${country}-sf-1`,
        roundLabel: 'Semis',
        homeName: winners[2],
        awayName: winners[3],
        homeScore: '-',
        awayScore: '-',
        isUserMatch: winners[2] === userClubName || winners[3] === userClubName,
      },
    ];
    cup = { ...cup, stage: 'semis', qf, sf };
  }

  if (round >= 12 && cup.stage === 'semis') {
    const winners: string[] = [];
    const sf = cup.sf.map((m, i) => {
      const res = simCupTie(m.homeName, m.awayName, `dc-${country}-sf-${i}`, 'Semis', userClubName);
      winners.push(res.winner);
      return res.match;
    });
    const finalMatch: DomesticCupMatch = {
      id: `dc-${country}-final`,
      roundLabel: 'Final',
      homeName: winners[0],
      awayName: winners[1],
      homeScore: '-',
      awayScore: '-',
      isUserMatch: winners[0] === userClubName || winners[1] === userClubName,
    };
    cup = { ...cup, stage: 'final', sf, finalMatch };
  }

  if (round >= 15 && cup.stage === 'final' && cup.finalMatch) {
    const res = simCupTie(cup.finalMatch.homeName, cup.finalMatch.awayName, `dc-${country}-final`, 'Final', userClubName);
    cup = { ...cup, stage: 'campeon', finalMatch: res.match, champion: res.winner };
  }

  return cup;
}

/* ---------------- 2. HOLIDAYS & FESTIVE CALENDAR ---------------- */

export interface CalendarSpecialEvent {
  kind: 'boxing_day' | 'navidad' | 'vacaciones' | 'fecha_fifa';
  title: string;
  detail: string;
  staminaRecoveryBonus?: number;
  boxOfficeBonusPct?: number;
}

export function getCalendarSpecialEvent(isoDate: string): CalendarSpecialEvent | null {
  const [, mStr, dStr] = isoDate.split('-');
  const m = Number(mStr);
  const d = Number(dStr);

  if (m === 12 && d >= 24 && d <= 27) {
    return {
      kind: 'boxing_day',
      title: 'Boxing Day / Maratón Navideño',
      detail: 'Estadios llenos en Europa (especialmente Premier League). Mayor taquilla y exigencia física.',
      boxOfficeBonusPct: 22,
    };
  }
  if ((m === 12 && d >= 20) || (m === 1 && d <= 5)) {
    return {
      kind: 'vacaciones',
      title: 'Vacaciones de fin de año',
      detail: 'Descanso regenerativo para los futbolistas y cierre de balance anual.',
      staminaRecoveryBonus: 20,
    };
  }
  if (m === 6 && d >= 15 && d <= 30) {
    return {
      kind: 'vacaciones',
      title: 'Pausa / Vacaciones de mitad de año',
      detail: 'Receso entre torneos para las ligas; los internacionales concentran en sus selecciones.',
      staminaRecoveryBonus: 18,
    };
  }
  if (m === 12 && d >= 28 && d <= 31) {
    return {
      kind: 'navidad',
      title: 'Jornada Festiva de Año Nuevo',
      detail: 'Ambiente festivo en las tribunas y cierre especial de calendario.',
      boxOfficeBonusPct: 15,
    };
  }
  return null;
}

/* ---------------- 3. CLASSICS & PRESS IDENTITY ---------------- */

const CLASSIC_PAIRS: Array<[string, string, string]> = [
  ['river plate', 'boca juniors', 'Superclásico argentino'],
  ['independiente', 'racing club', 'Clásico de Avellaneda'],
  ['san lorenzo', 'huracan', 'Clásico porteño'],
  ['flamengo', 'fluminense', 'Clásico Fla-Flu'],
  ['palmeiras', 'corinthians', 'Derby Paulista'],
  ['gremio', 'internacional', 'Grenal'],
  ['nacional', 'penarol', 'Clásico del fútbol uruguayo'],
  ['alianza lima', 'universitario', 'Superclásico peruano'],
  ['barcelona sc', 'cs emelec', 'Clásico del Astillero'],
  ['millonarios', 'independiente santa fe', 'Clásico capitalino'],
  ['atletico nacional', 'independiente medellin', 'Clásico paisa'],
  ['colo colo', 'universidad de chile', 'Superclásico chileno'],
  ['cerro porteno', 'olimpia', 'Superclásico paraguayo'],
  ['bolivar', 'the strongest', 'Clásico paceño'],
];

function norm(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function getClassicLabel(clubA: string, clubB: string): string | null {
  const a = norm(clubA);
  const b = norm(clubB);
  for (const [x, y, label] of CLASSIC_PAIRS) {
    if ((a.includes(x) && b.includes(y)) || (a.includes(y) && b.includes(x))) {
      return label;
    }
  }
  return null;
}

export function getPressProfileLabel(profile?: PressProfile): {
  label: string;
  description: string;
} {
  if (!profile) {
    return { label: 'En construcción', description: 'Responde ruedas de prensa para forjar tu identidad.' };
  }
  const entries: Array<[keyof PressProfile, string, string]> = [
    ['ambicioso', 'Ambicioso', 'Proyectas exigencia máxima y hambre de títulos.'],
    ['protector', 'Protector del vestuario', 'Respaldas a tus jugadores ante la crítica externa.'],
    ['polemico', 'Polémico y frontal', 'Tus declaraciones generan portadas y tensión mediática.'],
    ['conservador', 'Conservador / Perfil bajo', 'Mensajes serenos y foco en el trabajo día a día.'],
  ];
  entries.sort((a, b) => profile[b[0]] - profile[a[0]]);
  const top = entries[0];
  if (profile[top[0]] === 0) {
    return { label: 'En construcción', description: 'Responde ruedas de prensa para forjar tu identidad.' };
  }
  return { label: top[1], description: top[2] };
}

/* ---------------- 4. TRANSFER CLAUSES PROGRESSION ---------------- */

export function updateTransferClausesAfterMatch(
  clauses: TransferClause[] | undefined,
  players: Player[],
  userRank: number,
  seasonFinished: boolean
): { nextClauses: TransferClause[]; netCashDelta: number; notices: string[] } {
  if (!clauses || clauses.length === 0) {
    return { nextClauses: [], netCashDelta: 0, notices: [] };
  }
  let netCashDelta = 0;
  const notices: string[] = [];
  const nextClauses = clauses.map((c) => {
    if (c.triggered) return c;
    const p = players.find((pl) => pl.name === c.playerName);
    let progress = c.progress;
    if (c.type === 'goles' && p) {
      progress = p.goals;
    } else if (c.type === 'partidos' && p) {
      progress = p.matches;
    } else if (c.type === 'clasificacion' && seasonFinished && userRank <= 4) {
      progress = c.target;
    }

    if (progress >= c.target) {
      const sign = c.direction === 'cobrar' ? 1 : -1;
      netCashDelta += sign * c.bonusAmount;
      notices.push(
        c.direction === 'cobrar'
          ? `¡Cláusula cumplida! Cobras bono de $${(c.bonusAmount / 1_000_000).toFixed(2)}M por ${c.playerName}.`
          : `Cláusula activada: pagas variable de $${(c.bonusAmount / 1_000_000).toFixed(2)}M a ${c.clubName} por ${c.playerName}.`
      );
      return { ...c, progress, triggered: true };
    }
    return { ...c, progress };
  });

  return { nextClauses, netCashDelta, notices };
}

/* ---------------- 5. COACH APPROACHES (PLATA / PROYECTO / PRESTIGIO) ---------------- */

export function generateCoachApproach(params: {
  managerReputation: number;
  currentClubId: string;
  managedNationalId: string | null;
  availableClubs: Array<{ id: string; name: string; country: SouthAmericanCountry; division: 1 | 2; overall: number; budget: number }>;
  isUnemployed?: boolean;
}): CoachApproach | null {
  const { managerReputation, currentClubId, managedNationalId, availableClubs, isUnemployed } = params;
  const wantNational = !managedNationalId && Math.random() < (isUnemployed ? 0.25 : 0.35);
  const motive: CoachApproachMotive = pick(['plata', 'proyecto', 'prestigio']);
  const motiveDetail =
    motive === 'plata'
      ? 'Ofrecen una mejora salarial sustancial y fuerte respaldo económico.'
      : motive === 'proyecto'
      ? 'Buscan un proceso largo con plenos poderes deportivos y cantera.'
      : 'La historia del escudo y pelear títulos mayores son su principal gancho.';

  if (wantNational) {
    const team = pick(INITIAL_NATIONAL_TEAMS);
    return {
      id: `ca-nt-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      targetKind: 'seleccion',
      targetId: team.id,
      targetName: `Selección de ${team.name}`,
      region: 'INT',
      overall: team.overall,
      budgetOrBonus: Math.round(team.overall * 18_000),
      motive,
      motiveDetail: `La federación de ${team.name} te sondea para dirigir en paralelo (${team.confederation}). ${motiveDetail}`,
      status: 'pendiente',
      roundsLeft: 4,
    };
  }

  const eligible = availableClubs
    .filter((c) => c.id !== currentClubId && Math.abs(c.overall - Math.max(66, managerReputation + 4)) <= 12);
  if (eligible.length === 0) return null;
  const club = pick(eligible);
  return {
    id: `ca-cl-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    targetKind: 'club',
    targetId: club.id,
    targetName: club.name,
    region: 'SA',
    country: club.country,
    division: club.division,
    overall: club.overall,
    budgetOrBonus: club.budget,
    motive,
    motiveDetail,
    status: 'pendiente',
    roundsLeft: 4,
  };
}
