/**
 * Motor completo CONMEBOL 2026:
 * - Copa Libertadores (47 clubes exactos = 45 directos + 2 campeones vigentes)
 *   - Fase 1 (6 eq. → 3 llaves ida y vuelta → 3 ganadores)
 *   - Fase 2 (16 eq. → 3 gan. F1 + 13 preclas. → 8 llaves ida y vuelta → 8 ganadores)
 *   - Fase 3 (8 eq. → 4 llaves ida y vuelta → 4 a Grupos Lib. / 4 a Grupos Sud.)
 *   - Fase de Grupos (32 eq. en 8 grupos A–H → ida y vuelta, 6 PJ c/u)
 *     - 1.º y 2.º (16) → Octavos de final
 *     - 3.º (8) → Play-offs de Octavos de Sudamericana
 *   - Octavos, Cuartos, Semis (ida y vuelta, SIN gol de visitante, penales si empatan)
 *   - Final única en sede neutral
 *
 * - Copa Sudamericana (56 clubes exactos = 44 directos + 4 Fase 3 Lib. + 8 terceros Grupos Lib.)
 *   - Fase Nacional (32 eq. de CL, CO, PE, BO, EC, PY, UY, VE → partido único intrapaís → 16 gan.)
 *   - Fase de Grupos (32 eq. = 6 BR + 6 AR + 16 gan. Nac. + 4 perd. Fase 3 Lib. en 8 grupos A–H)
 *     - 1.º (8) → Octavos directo
 *     - 2.º (8) → Play-offs de Octavos vs 8 terceros de Libertadores
 *   - Play-offs de Octavos (8 llaves ida y vuelta → 8 gan.)
 *   - Octavos, Cuartos, Semis (ida y vuelta, penales si empatan)
 *   - Final única en sede neutral
 */

import {
  ALL_CONMEBOL_COUNTRIES,
  CONMEBOL_COUNTRY_NAMES,
  ConmebolCountry,
  getCountryQuotas,
} from './competitions';
import { LEAGUES } from './leagues';
import { LeagueRow } from './types';
import { getClubFinalVenue } from './venues';

export interface ConmebolClub {
  id: string;
  name: string;
  country: ConmebolCountry;
  overall: number;
  originNote?: string;
}

export interface TwoLegTie {
  id: string;
  label: string;
  home: ConmebolClub;
  away: ConmebolClub;
  leg1Home?: number;
  leg1Away?: number;
  leg2Home?: number; // away club is home in leg 2
  leg2Away?: number;
  aggHome?: number;
  aggAway?: number;
  penalties?: string;
  winner?: ConmebolClub;
  loser?: ConmebolClub;
  played: boolean;
  singleMatch?: boolean;
  venue?: string;
}

export interface ConmebolGroupRow {
  club: ConmebolClub;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface ConmebolGroup {
  letter: string;
  rows: ConmebolGroupRow[];
  played: boolean;
}

export interface ConmebolSeason {
  // Libertador counts = 47 exact
  libReigningChamp: ConmebolClub;
  sudReigningChamp: ConmebolClub;
  libDirectGroups: ConmebolClub[]; // 28 clubes
  libPhase1Ties: TwoLegTie[];       // 3 llaves (6 eq.)
  libPhase2PreSeeds: ConmebolClub[]; // 13 preclasificados
  libPhase2Ties: TwoLegTie[];       // 8 llaves (16 eq.)
  libPhase3Ties: TwoLegTie[];       // 4 llaves (8 eq.)
  libGroups: ConmebolGroup[];       // 8 grupos (32 eq.)
  libR16: TwoLegTie[];
  libQF: TwoLegTie[];
  libSF: TwoLegTie[];
  libFinal: TwoLegTie | null;
  libFinalVenue: string;

  // Sudamericana counts = 56 exact
  sudDirectGroups: ConmebolClub[];  // 12 clubes (6 BR + 6 AR)
  sudNationalTies: TwoLegTie[];     // 16 llaves intrapaís (32 eq.)
  sudGroups: ConmebolGroup[];       // 8 grupos (32 eq. = 12 + 16 + 4 perd. Fase 3 Lib.)
  sudPlayoffTies: TwoLegTie[];      // 8 llaves (8 2.º Sud vs 8 3.º Lib)
  sudR16: TwoLegTie[];
  sudQF: TwoLegTie[];
  sudSF: TwoLegTie[];
  sudFinal: TwoLegTie | null;
  sudFinalVenue: string;

  totalLibTeams: number; // 47
  totalSudTeams: number; // 56
}

// Todas las 10 federaciones CONMEBOL (AR, BR, BO, CL, CO, EC, PE, PY, UY, VE)
// ahora son ligas jugables y se leen directamente desde `allStandings` y `LEAGUES`.

const LIB_FINAL_VENUES = [
  'Estadio Monumental · Buenos Aires',
  'Estadio Maracanã · Río de Janeiro',
  'Estadio Centenario · Montevideo',
  'Estadio Monumental · Lima',
  'Estadio Nacional · Santiago',
];

const SUD_FINAL_VENUES = [
  'Estadio ueno La Nueva Olla · Asunción',
  'Estadio Mario Alberto Kempes · Córdoba',
  'Estadio Centenario · Montevideo',
  'Estadio Monumental Isidro Romero · Guayaquil',
  'Estadio Nacional · Brasilia',
];

function sampleGoals(lambda: number): number {
  const safe = Math.max(0.18, Math.min(4.6, lambda));
  const L = Math.exp(-safe);
  let k = 0;
  let p = 1;
  do {
    k += 1;
    p *= Math.random();
  } while (p > L && k < 8);
  return k - 1;
}

function resolveTwoLeg(tie: TwoLegTie): TwoLegTie {
  if (tie.played) return tie;
  const diff = tie.home.overall - tie.away.overall;
  if (tie.singleMatch) {
    const gH = sampleGoals(1.36 * Math.exp(diff * 0.062));
    const gA = sampleGoals(1.22 * Math.exp(-diff * 0.062));
    let winner = gH > gA ? tie.home : gA > gH ? tie.away : undefined;
    let penalties: string | undefined;
    if (!winner) {
      const homeWins = Math.random() < 0.52;
      winner = homeWins ? tie.home : tie.away;
      const wP = 4 + Math.floor(Math.random() * 2);
      const lP = wP - (1 + (Math.random() < 0.35 ? 1 : 0));
      penalties = homeWins ? `${wP}–${lP}` : `${lP}–${wP}`;
    }
    const loser = winner.id === tie.home.id ? tie.away : tie.home;
    return {
      ...tie,
      leg1Home: gH,
      leg1Away: gA,
      aggHome: gH,
      aggAway: gA,
      penalties,
      winner,
      loser,
      played: true,
    };
  }

  // Ida (local: home)
  const leg1Home = sampleGoals(1.42 * Math.exp(diff * 0.06));
  const leg1Away = sampleGoals(1.08 * Math.exp(-diff * 0.06));
  // Vuelta (local: away)
  const leg2Home = sampleGoals(1.42 * Math.exp(-diff * 0.06));
  const leg2Away = sampleGoals(1.08 * Math.exp(diff * 0.06));

  const aggHome = leg1Home + leg2Away;
  const aggAway = leg1Away + leg2Home;

  // Sin regla de gol de visitante: empate global va directo a penales
  let winner = aggHome > aggAway ? tie.home : aggAway > aggHome ? tie.away : undefined;
  let penalties: string | undefined;
  if (!winner) {
    const homeWins = Math.random() < 0.5;
    winner = homeWins ? tie.home : tie.away;
    const wP = 5;
    const lP = Math.random() < 0.65 ? 4 : 3;
    penalties = homeWins ? `${wP}–${lP}` : `${lP}–${wP}`;
  }
  const loser = winner.id === tie.home.id ? tie.away : tie.home;

  return {
    ...tie,
    leg1Home,
    leg1Away,
    leg2Home,
    leg2Away,
    aggHome,
    aggAway,
    penalties,
    winner,
    loser,
    played: true,
  };
}

function getOrderedClubsForCountry(
  country: ConmebolCountry,
  allStandings: Record<string, LeagueRow[]>
): ConmebolClub[] {
  const league = LEAGUES.find((l) => l.country === country && l.division === 1);
  if (!league) return [];
  const table = allStandings[league.id] || [];
  const ordered =
    table.some((r) => r.played > 0)
      ? table
      : [...table].sort((a, b) => b.overall - a.overall);
  return ordered.map((r) => ({
    id: r.clubId,
    name: r.name,
    country,
    overall: r.overall,
  }));
}

function sortGroupRows(rows: ConmebolGroupRow[]): ConmebolGroupRow[] {
  return [...rows].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return b.club.overall - a.club.overall;
  });
}

function buildGroupsFrom32(clubs: ConmebolClub[]): ConmebolGroup[] {
  const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const sorted = [...clubs].sort((a, b) => b.overall - a.overall);
  // 4 bombos de 8 equipos
  const pot1 = sorted.slice(0, 8).sort(() => Math.random() - 0.5);
  const pot2 = sorted.slice(8, 16).sort(() => Math.random() - 0.5);
  const pot3 = sorted.slice(16, 24).sort(() => Math.random() - 0.5);
  const pot4 = sorted.slice(24, 32).sort(() => Math.random() - 0.5);

  return letters.map((letter, idx) => {
    const members = [pot1[idx], pot2[idx], pot3[idx], pot4[idx]].filter(Boolean);
    return {
      letter,
      rows: members.map((club) => ({
        club,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        points: 0,
      })),
      played: false,
    };
  });
}

function simulateGroup(group: ConmebolGroup): ConmebolGroup {
  if (group.played) return group;
  const rows: ConmebolGroupRow[] = group.rows.map((r) => ({ ...r }));
  for (let i = 0; i < rows.length; i += 1) {
    for (let j = i + 1; j < rows.length; j += 1) {
      const a = rows[i];
      const b = rows[j];
      const diff = a.club.overall - b.club.overall;
      // Ida (local A)
      const g1A = sampleGoals(1.42 * Math.exp(diff * 0.06));
      const g1B = sampleGoals(1.08 * Math.exp(-diff * 0.06));
      // Vuelta (local B)
      const g2B = sampleGoals(1.42 * Math.exp(-diff * 0.06));
      const g2A = sampleGoals(1.08 * Math.exp(diff * 0.06));

      for (const [gfA, gfB] of [[g1A, g1B], [g2A, g2B]]) {
        a.played += 1;
        b.played += 1;
        a.gf += gfA;
        a.ga += gfB;
        b.gf += gfB;
        b.ga += gfA;
        if (gfA > gfB) {
          a.won += 1;
          a.points += 3;
          b.lost += 1;
        } else if (gfB > gfA) {
          b.won += 1;
          b.points += 3;
          a.lost += 1;
        } else {
          a.drawn += 1;
          b.drawn += 1;
          a.points += 1;
          b.points += 1;
        }
      }
    }
  }
  return { ...group, rows: sortGroupRows(rows), played: true };
}

/**
 * Crea una temporada completa CONMEBOL 2026 con los cupos exactos:
 * - Libertadores: 45 directos + 2 campeones vigentes = 47 clubes
 * - Sudamericana: 44 directos (+ 4 perd. Fase 3 Lib + 8 3.º Grupos Lib = 56 clubes)
 */
export function buildConmebolSeason(
  allStandings: Record<string, LeagueRow[]>,
  season = 1
): ConmebolSeason {
  const libDirectGroups: ConmebolClub[] = [];
  const libPhase2PreSeeds: ConmebolClub[] = [];
  const libPhase1Pool: ConmebolClub[] = [];
  const sudDirectGroups: ConmebolClub[] = [];
  const sudNationalTies: TwoLegTie[] = [];

  for (const country of ALL_CONMEBOL_COUNTRIES) {
    const q = getCountryQuotas(country);
    const pool = getOrderedClubsForCountry(country, allStandings);

    const grp = pool.slice(0, q.libGroups).map((c) => ({ ...c, originNote: 'Directo Grupos' }));
    const f2 = pool.slice(q.libGroups, q.libGroups + q.libPhase2).map((c) => ({ ...c, originNote: 'Fase 2' }));
    const f1 = pool.slice(q.libGroups + q.libPhase2, q.libTotal).map((c) => ({ ...c, originNote: 'Fase 1' }));
    const sud = pool.slice(q.libTotal, q.libTotal + q.sudamericana);

    libDirectGroups.push(...grp);
    libPhase2PreSeeds.push(...f2);
    libPhase1Pool.push(...f1);

    if (q.sudGroups > 0) {
      sudDirectGroups.push(...sud.map((c) => ({ ...c, originNote: 'Directo Grupos' })));
    } else if (sud.length >= 4) {
      // Fase Nacional intrapaís: 2 llaves a partido único por cada uno de los 8 países
      sudNationalTies.push({
        id: `sud-nac-${country}-1`,
        label: `${CONMEBOL_COUNTRY_NAMES[country]} · Llave 1`,
        home: sud[0],
        away: sud[3],
        played: false,
        singleMatch: true,
      });
      sudNationalTies.push({
        id: `sud-nac-${country}-2`,
        label: `${CONMEBOL_COUNTRY_NAMES[country]} · Llave 2`,
        home: sud[1],
        away: sud[2],
        played: false,
        singleMatch: true,
      });
    }
  }

  // 2 campeones vigentes adicionales (total Libertadores = 45 + 2 = 47 exactos)
  const libChampBase = getOrderedClubsForCountry('BR', allStandings)[5] || {
    id: 'champ-lib-prev',
    name: 'Palmeiras',
    country: 'BR' as ConmebolCountry,
    overall: 84,
  };
  const sudChampBase = getOrderedClubsForCountry('AR', allStandings)[6] || {
    id: 'champ-sud-prev',
    name: 'Racing Club',
    country: 'AR' as ConmebolCountry,
    overall: 80,
  };
  const libReigningChamp: ConmebolClub = {
    ...libChampBase,
    id: `champ-lib-${libChampBase.id}`,
    originNote: 'Campeón vigente Lib.',
  };
  const sudReigningChamp: ConmebolClub = {
    ...sudChampBase,
    id: `champ-sud-${sudChampBase.id}`,
    originNote: 'Campeón vigente Sud.',
  };

  libDirectGroups.push(libReigningChamp, sudReigningChamp); // 26 + 2 = 28 exactos

  // Fase 1 Libertadores: 6 equipos (BO, EC, PY, PE, UY, VE) → 3 llaves ida/vuelta
  const f1Shuffled = [...libPhase1Pool].sort((a, b) => b.overall - a.overall);
  const libPhase1Ties: TwoLegTie[] = [];
  for (let i = 0; i + 1 < f1Shuffled.length && i < 6; i += 2) {
    libPhase1Ties.push({
      id: `lib-f1-${i / 2}`,
      label: `Fase 1 · Llave ${i / 2 + 1}`,
      home: f1Shuffled[i],
      away: f1Shuffled[f1Shuffled.length - 1 - i / 2] || f1Shuffled[i + 1],
      played: false,
    });
  }
  // Emparejamiento exacto 1 vs 6, 2 vs 5, 3 vs 4
  const exactF1Ties: TwoLegTie[] =
    f1Shuffled.length >= 6
      ? [
          { id: 'lib-f1-1', label: 'Fase 1 · Llave 1', home: f1Shuffled[0], away: f1Shuffled[5], played: false },
          { id: 'lib-f1-2', label: 'Fase 1 · Llave 2', home: f1Shuffled[1], away: f1Shuffled[4], played: false },
          { id: 'lib-f1-3', label: 'Fase 1 · Llave 3', home: f1Shuffled[2], away: f1Shuffled[3], played: false },
        ]
      : libPhase1Ties;

  const libFinalVenue = getClubFinalVenue('libertadores', season).label;
  const sudFinalVenue = getClubFinalVenue('sudamericana', season).label;

  return {
    libReigningChamp,
    sudReigningChamp,
    libDirectGroups,
    libPhase1Ties: exactF1Ties,
    libPhase2PreSeeds,
    libPhase2Ties: [],
    libPhase3Ties: [],
    libGroups: [],
    libR16: [],
    libQF: [],
    libSF: [],
    libFinal: null,
    libFinalVenue,
    sudDirectGroups,
    sudNationalTies,
    sudGroups: [],
    sudPlayoffTies: [],
    sudR16: [],
    sudQF: [],
    sudSF: [],
    sudFinal: null,
    sudFinalVenue,
    totalLibTeams: libDirectGroups.length + libPhase2PreSeeds.length + exactF1Ties.length * 2, // 28+13+6 = 47
    totalSudTeams: sudDirectGroups.length + sudNationalTies.length * 2 + 12, // 12+32+12 = 56
  };
}

export function simulateLibPhase1(s: ConmebolSeason): ConmebolSeason {
  const playedF1 = s.libPhase1Ties.map(resolveTwoLeg);
  const f1Winners = playedF1.map((t) => t.winner!).filter(Boolean);
  const all16 = [...s.libPhase2PreSeeds, ...f1Winners].sort((a, b) => b.overall - a.overall);
  const ties: TwoLegTie[] = [];
  for (let i = 0; i < 8 && i * 2 + 1 < all16.length; i += 1) {
    ties.push({
      id: `lib-f2-${i + 1}`,
      label: `Fase 2 · Llave ${i + 1}`,
      home: all16[i],
      away: all16[all16.length - 1 - i],
      played: false,
    });
  }
  return { ...s, libPhase1Ties: playedF1, libPhase2Ties: ties };
}

export function simulateLibPhase2(s: ConmebolSeason): ConmebolSeason {
  const base = s.libPhase2Ties.length > 0 ? s : simulateLibPhase1(s);
  const playedF2 = base.libPhase2Ties.map(resolveTwoLeg);
  const w = playedF2.map((t) => t.winner!).filter(Boolean);
  const ties: TwoLegTie[] = [];
  for (let i = 0; i < 4 && i * 2 + 1 < w.length; i += 1) {
    ties.push({
      id: `lib-f3-${i + 1}`,
      label: `Fase 3 · Llave ${i + 1}`,
      home: w[i],
      away: w[w.length - 1 - i],
      played: false,
    });
  }
  return { ...base, libPhase2Ties: playedF2, libPhase3Ties: ties };
}

export function simulateLibPhase3(s: ConmebolSeason): ConmebolSeason {
  const base = s.libPhase3Ties.length > 0 ? s : simulateLibPhase2(s);
  const playedF3 = base.libPhase3Ties.map(resolveTwoLeg);
  const winners = playedF3.map((t) => ({ ...t.winner!, originNote: 'Fase 3' }));
  const losers = playedF3.map((t) => ({ ...t.loser!, originNote: 'Bajó de F3 Lib.' }));

  const libGroups = buildGroupsFrom32([...base.libDirectGroups, ...winners]);

  // Si Sudamericana Fase Nacional ya se jugó, armamos también los grupos de Sudamericana (12+16+4=32)
  const sudGroups =
    base.sudNationalTies.every((t) => t.played)
      ? buildGroupsFrom32([
          ...base.sudDirectGroups,
          ...base.sudNationalTies.map((t) => t.winner!),
          ...losers,
        ])
      : base.sudGroups;

  return { ...base, libPhase3Ties: playedF3, libGroups, sudGroups };
}

export function simulateSudNational(s: ConmebolSeason): ConmebolSeason {
  const played = s.sudNationalTies.map(resolveTwoLeg);
  const f3Done = s.libPhase3Ties.length === 4 && s.libPhase3Ties.every((t) => t.played);
  const sudGroups = f3Done
    ? buildGroupsFrom32([
        ...s.sudDirectGroups,
        ...played.map((t) => t.winner!),
        ...s.libPhase3Ties.map((t) => ({ ...t.loser!, originNote: 'Bajó de F3 Lib.' })),
      ])
    : s.sudGroups;
  return { ...s, sudNationalTies: played, sudGroups };
}

export function simulateLibGroups(s: ConmebolSeason): ConmebolSeason {
  const base = s.libGroups.length === 8 ? s : simulateLibPhase3(s);
  const playedGroups = base.libGroups.map(simulateGroup);

  const firsts = playedGroups.map((g) => g.rows[0].club);
  const seconds = playedGroups.map((g) => g.rows[1].club).sort(() => Math.random() - 0.5);
  const thirds = playedGroups.map((g) => ({ ...g.rows[2].club, originNote: '3.º Lib.' }));

  const libR16: TwoLegTie[] = firsts.map((f, i) => ({
    id: `lib-r16-${i + 1}`,
    label: `Octavos ${i + 1}`,
    home: f,
    away: seconds[i],
    played: false,
  }));

  // Si grupos de Sudamericana ya están listos, creamos Play-offs de Octavos (2.º Sud vs 3.º Lib)
  let sudPlayoffTies = base.sudPlayoffTies;
  if (base.sudGroups.length === 8 && base.sudGroups.every((g) => g.played)) {
    const sudSeconds = base.sudGroups.map((g) => g.rows[1].club);
    sudPlayoffTies = sudSeconds.map((club, i) => ({
      id: `sud-po-${i + 1}`,
      label: `Play-off ${i + 1}`,
      home: club,
      away: thirds[i],
      played: false,
    }));
  }

  return { ...base, libGroups: playedGroups, libR16, sudPlayoffTies };
}

export function simulateSudGroups(s: ConmebolSeason): ConmebolSeason {
  let base = s;
  if (base.sudGroups.length !== 8) {
    if (!base.sudNationalTies.every((t) => t.played)) base = simulateSudNational(base);
    if (!(base.libPhase3Ties.length === 4 && base.libPhase3Ties.every((t) => t.played))) {
      base = simulateLibPhase3(base);
    }
  }
  const playedGroups = base.sudGroups.map(simulateGroup);
  let sudPlayoffTies = base.sudPlayoffTies;

  if (base.libGroups.length === 8 && base.libGroups.every((g) => g.played)) {
    const thirds = base.libGroups.map((g) => ({ ...g.rows[2].club, originNote: '3.º Lib.' }));
    const seconds = playedGroups.map((g) => g.rows[1].club);
    sudPlayoffTies = seconds.map((club, i) => ({
      id: `sud-po-${i + 1}`,
      label: `Play-off ${i + 1}`,
      home: club,
      away: thirds[i],
      played: false,
    }));
  }

  return { ...base, sudGroups: playedGroups, sudPlayoffTies };
}

export function simulateLibKnockouts(s: ConmebolSeason): ConmebolSeason {
  const base = s.libR16.length === 8 ? s : simulateLibGroups(s);
  const r16 = base.libR16.map(resolveTwoLeg);
  const r16W = r16.map((t) => t.winner!);
  const qf: TwoLegTie[] = [0, 1, 2, 3].map((i) => ({
    id: `lib-qf-${i + 1}`,
    label: `Cuartos ${i + 1}`,
    home: r16W[i * 2],
    away: r16W[i * 2 + 1],
    played: false,
  })).map(resolveTwoLeg);
  const qfW = qf.map((t) => t.winner!);
  const sf: TwoLegTie[] = [0, 1].map((i) => ({
    id: `lib-sf-${i + 1}`,
    label: `Semifinal ${i + 1}`,
    home: qfW[i * 2],
    away: qfW[i * 2 + 1],
    played: false,
  })).map(resolveTwoLeg);
  const finalTie = resolveTwoLeg({
    id: 'lib-final',
    label: 'Final única · Sede neutral',
    home: sf[0].winner!,
    away: sf[1].winner!,
    played: false,
    singleMatch: true,
    venue: base.libFinalVenue,
  });
  return { ...base, libR16: r16, libQF: qf, libSF: sf, libFinal: finalTie };
}

export function simulateSudPlayoffsAndKnockouts(s: ConmebolSeason): ConmebolSeason {
  let base = s;
  if (base.sudGroups.length !== 8 || !base.sudGroups.every((g) => g.played)) {
    base = simulateSudGroups(base);
  }
  if (base.libGroups.length !== 8 || !base.libGroups.every((g) => g.played)) {
    base = simulateLibGroups(base);
  }
  const playoffs = base.sudPlayoffTies.map(resolveTwoLeg);
  const firsts = base.sudGroups.map((g) => g.rows[0].club);
  const poWinners = playoffs.map((t) => t.winner!);

  const r16: TwoLegTie[] = firsts.map((f, i) => ({
    id: `sud-r16-${i + 1}`,
    label: `Octavos ${i + 1}`,
    home: f,
    away: poWinners[i],
    played: false,
  })).map(resolveTwoLeg);
  const r16W = r16.map((t) => t.winner!);
  const qf: TwoLegTie[] = [0, 1, 2, 3].map((i) => ({
    id: `sud-qf-${i + 1}`,
    label: `Cuartos ${i + 1}`,
    home: r16W[i * 2],
    away: r16W[i * 2 + 1],
    played: false,
  })).map(resolveTwoLeg);
  const qfW = qf.map((t) => t.winner!);
  const sf: TwoLegTie[] = [0, 1].map((i) => ({
    id: `sud-sf-${i + 1}`,
    label: `Semifinal ${i + 1}`,
    home: qfW[i * 2],
    away: qfW[i * 2 + 1],
    played: false,
  })).map(resolveTwoLeg);
  const finalTie = resolveTwoLeg({
    id: 'sud-final',
    label: 'Final única · Sede neutral',
    home: sf[0].winner!,
    away: sf[1].winner!,
    played: false,
    singleMatch: true,
    venue: base.sudFinalVenue,
  });

  return { ...base, sudPlayoffTies: playoffs, sudR16: r16, sudQF: qf, sudSF: sf, sudFinal: finalTie };
}

export function simulateEntireConmebol(s: ConmebolSeason): ConmebolSeason {
  let curr = s;
  if (!curr.libPhase1Ties.every((t) => t.played)) curr = simulateLibPhase1(curr);
  if (!curr.libPhase2Ties.every((t) => t.played)) curr = simulateLibPhase2(curr);
  if (!curr.libPhase3Ties.every((t) => t.played)) curr = simulateLibPhase3(curr);
  if (!curr.sudNationalTies.every((t) => t.played)) curr = simulateSudNational(curr);
  if (!curr.libGroups.every((g) => g.played)) curr = simulateLibGroups(curr);
  if (!curr.sudGroups.every((g) => g.played)) curr = simulateSudGroups(curr);
  if (!curr.libFinal?.played) curr = simulateLibKnockouts(curr);
  if (!curr.sudFinal?.played) curr = simulateSudPlayoffsAndKnockouts(curr);
  return curr;
}
