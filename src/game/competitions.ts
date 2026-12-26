/**
 * Competencias Internacionales CONMEBOL y cupos reales de clasificación (10 asociaciones):
 * - Copa Libertadores: 45 directos + 2 campeones vigentes = 47 clubes (32 en Fase de Grupos)
 * - Copa Sudamericana: 44 directos + 4 Fase 3 Lib. + 8 3.º Grupos Lib. = 56 clubes
 * - Ascenso / Descenso en las 16 ligas sudamericanas (8 países jugables)
 */

import { LEAGUES, SOUTH_AMERICAN_COUNTRIES } from './leagues';
import {
  DivisionLevel,
  InternationalRow,
  InternationalTournament,
  LeagueDefinition,
  LeagueRow,
  SouthAmericanCountry,
} from './types';

export type ConmebolCountry = SouthAmericanCountry;

export const ALL_CONMEBOL_COUNTRIES: ConmebolCountry[] = [
  'BR', 'AR', 'CL', 'CO', 'PE', 'BO', 'EC', 'PY', 'UY', 'VE',
];

export const CONMEBOL_COUNTRY_NAMES: Record<ConmebolCountry, string> = {
  BR: 'Brasil',
  AR: 'Argentina',
  CL: 'Chile',
  CO: 'Colombia',
  PE: 'Perú',
  BO: 'Bolivia',
  EC: 'Ecuador',
  PY: 'Paraguay',
  UY: 'Uruguay',
  VE: 'Venezuela',
};

export interface CountryQuotas {
  libGroups: number;
  libPhase2: number;
  libPhase1: number;
  libPrevia: number; // total previa = phase2 + phase1
  libTotal: number;
  sudGroups: number;
  sudPrelim: number;
  sudamericana: number; // total sudamericana
}

/**
 * Tabla exacta oficial de cupos directos CONMEBOL (45 Lib + 44 Sud = 89 cupos).
 */
export function getCountryQuotas(country: ConmebolCountry): CountryQuotas {
  if (country === 'BR') {
    return { libGroups: 5, libPhase2: 2, libPhase1: 0, libPrevia: 2, libTotal: 7, sudGroups: 6, sudPrelim: 0, sudamericana: 6 };
  }
  if (country === 'AR') {
    return { libGroups: 5, libPhase2: 1, libPhase1: 0, libPrevia: 1, libTotal: 6, sudGroups: 6, sudPrelim: 0, sudamericana: 6 };
  }
  if (country === 'CL' || country === 'CO') {
    return { libGroups: 2, libPhase2: 2, libPhase1: 0, libPrevia: 2, libTotal: 4, sudGroups: 0, sudPrelim: 4, sudamericana: 4 };
  }
  // PE, BO, EC, PY, UY, VE
  return { libGroups: 2, libPhase2: 1, libPhase1: 1, libPrevia: 2, libTotal: 4, sudGroups: 0, sudPrelim: 4, sudamericana: 4 };
}

export interface ConmebolQuotaModifiers {
  /** Si el campeón de copa nacional ya clasificó en liga, se corre 1 cupo en la tabla */
  cupShift?: boolean;
  /** Si un club de este país es campeón vigente de Libertadores o Sudamericana (+1 cupo a grupos) */
  reigningChampExtra?: number;
}

export type SpotKind =
  | 'lib_grupos'
  | 'lib_fase2'
  | 'lib_fase1'
  | 'lib_previa'
  | 'sudamericana'
  | 'sud_preliminar'
  | 'ascenso'
  | 'descenso'
  | 'none';

export interface QualificationSpot {
  kind: SpotKind;
  label: string;
  textClass: string;
  borderClass: string;
}

export function getQualificationSpot(
  position1Indexed: number,
  league: LeagueDefinition,
  totalTeams: number,
  mods?: ConmebolQuotaModifiers
): QualificationSpot {
  if (league.division === 2) {
    if (league.promoCount > 0 && position1Indexed <= league.promoCount) {
      return {
        kind: 'ascenso',
        label: 'Ascenso',
        textClass: 'text-[#34D399]',
        borderClass: 'border-l-2 border-l-[#10B981]',
      };
    }
    if (league.relegCount > 0 && position1Indexed > totalTeams - league.relegCount) {
      return {
        kind: 'descenso',
        label: 'Descenso',
        textClass: 'text-[#F87171]',
        borderClass: 'border-l-2 border-l-[#EF4444]',
      };
    }
    return { kind: 'none', label: '—', textClass: 'text-[#64748B]', borderClass: '' };
  }

  const q = getCountryQuotas(league.country);
  const shift = mods?.cupShift ? 1 : 0;
  const champExtra = mods?.reigningChampExtra ?? 0;

  const libGrpEnd = q.libGroups + champExtra;
  const libF2End = libGrpEnd + q.libPhase2;
  const libF1End = libF2End + q.libPhase1;
  const sudEnd = libF1End + q.sudamericana + shift;

  if (position1Indexed <= libGrpEnd) {
    return {
      kind: 'lib_grupos',
      label: position1Indexed > q.libGroups ? 'Lib. Grupos (C)' : 'Lib. Grupos',
      textClass: 'text-[#FBBF24]',
      borderClass: 'border-l-2 border-l-[#F59E0B]',
    };
  }
  if (position1Indexed <= libF2End) {
    return {
      kind: 'lib_fase2',
      label: 'Lib. Fase 2',
      textClass: 'text-[#F59E0B]',
      borderClass: 'border-l-2 border-l-[#D97706]',
    };
  }
  if (position1Indexed <= libF1End) {
    return {
      kind: 'lib_fase1',
      label: 'Lib. Fase 1',
      textClass: 'text-[#FCD34D]/85',
      borderClass: 'border-l-2 border-l-[#B45309]',
    };
  }
  if (position1Indexed <= sudEnd) {
    return {
      kind: q.sudGroups > 0 ? 'sudamericana' : 'sud_preliminar',
      label: q.sudGroups > 0 ? 'Sud. Grupos' : 'Sud. Fase Nac.',
      textClass: 'text-[#38BDF8]',
      borderClass: 'border-l-2 border-l-[#0EA5E9]',
    };
  }
  if (league.relegCount > 0 && position1Indexed > totalTeams - league.relegCount) {
    return {
      kind: 'descenso',
      label: 'Descenso',
      textClass: 'text-[#F87171]',
      borderClass: 'border-l-2 border-l-[#EF4444]',
    };
  }
  return { kind: 'none', label: '—', textClass: 'text-[#64748B]', borderClass: '' };
}

export function getTournamentLabel(t: InternationalTournament): string {
  return t === 'libertadores' ? 'Copa Libertadores' : 'Copa Sudamericana';
}

export function getQualifiedTournamentForRank(
  country: SouthAmericanCountry,
  division: DivisionLevel,
  rank1Indexed: number
): InternationalTournament | null {
  if (division !== 1) return null;
  const q = getCountryQuotas(country);
  if (rank1Indexed <= q.libTotal) return 'libertadores';
  if (rank1Indexed <= q.libTotal + q.sudamericana) return 'sudamericana';
  return null;
}

export function sortInternationalTable(rows: InternationalRow[]): InternationalRow[] {
  return [...rows].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return b.overall - a.overall;
  });
}

/**
 * Construye las tablas resumen de Copa Libertadores y Copa Sudamericana
 * usando los mejores clubes de las 8 primeras divisiones jugables.
 */
export function buildInternationalStandings(
  allStandings: Record<string, LeagueRow[]>,
  userClubId: string,
  userClubOverall: number,
  userClubTournament: InternationalTournament | null
): Record<InternationalTournament, InternationalRow[]> {
  const libCandidates: InternationalRow[] = [];
  const sudCandidates: InternationalRow[] = [];

  for (const country of SOUTH_AMERICAN_COUNTRIES) {
    const league = LEAGUES.find((l) => l.country === country && l.division === 1);
    if (!league) continue;
    const q = getCountryQuotas(country);
    const table = allStandings[league.id] || [];
    const ordered =
      table.some((r) => r.played > 0)
        ? table
        : [...table].sort((a, b) => b.overall - a.overall);

    const libTake = q.libTotal;
    const sudTake = q.sudamericana;

    ordered.slice(0, libTake).forEach((row) => {
      if (row.clubId === userClubId) return;
      libCandidates.push({
        clubId: row.clubId,
        name: row.name,
        country,
        overall: row.overall,
        isUser: false,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        points: 0,
      });
    });

    ordered.slice(libTake, libTake + sudTake).forEach((row) => {
      if (row.clubId === userClubId) return;
      sudCandidates.push({
        clubId: row.clubId,
        name: row.name,
        country,
        overall: row.overall,
        isUser: false,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        points: 0,
      });
    });
  }

  const pickBest = (list: InternationalRow[], count: number) =>
    list.sort((a, b) => b.overall - a.overall).slice(0, count);

  const lib = pickBest(libCandidates, userClubTournament === 'libertadores' ? 15 : 16);
  const sud = pickBest(sudCandidates, userClubTournament === 'sudamericana' ? 15 : 16);

  const findUserLeague = LEAGUES.find((l) => l.clubs.some((c) => c.id === userClubId));
  const userName =
    findUserLeague?.clubs.find((c) => c.id === userClubId)?.name || 'Tu club';
  const userCountry: SouthAmericanCountry = findUserLeague?.country || 'AR';

  if (userClubTournament === 'libertadores') {
    lib.push({
      clubId: userClubId,
      name: userName,
      country: userCountry,
      overall: userClubOverall,
      isUser: true,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      points: 0,
    });
  } else if (userClubTournament === 'sudamericana') {
    sud.push({
      clubId: userClubId,
      name: userName,
      country: userCountry,
      overall: userClubOverall,
      isUser: true,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      points: 0,
    });
  }

  return {
    libertadores: sortInternationalTable(lib),
    sudamericana: sortInternationalTable(sud),
  };
}

function sampleGoals(lambda: number): number {
  const safe = Math.max(0.2, Math.min(4.8, lambda));
  const L = Math.exp(-safe);
  let k = 0;
  let p = 1;
  do {
    k += 1;
    p *= Math.random();
  } while (p > L && k < 8);
  return k - 1;
}

export function simulateInternationalMatchday(
  table: InternationalRow[],
  userResult?: { userClubId: string; rivalId: string; userGoals: number; rivalGoals: number; userRating: number }
): InternationalRow[] {
  const deltaMap = new Map<string, { gf: number; ga: number }>();
  const skip = new Set<string>();

  if (userResult && table.some((r) => r.clubId === userResult.userClubId)) {
    skip.add(userResult.userClubId);
    deltaMap.set(userResult.userClubId, { gf: userResult.userGoals, ga: userResult.rivalGoals });
    if (table.some((r) => r.clubId === userResult.rivalId)) {
      skip.add(userResult.rivalId);
      deltaMap.set(userResult.rivalId, { gf: userResult.rivalGoals, ga: userResult.userGoals });
    }
  }

  const remaining = table.filter((r) => !skip.has(r.clubId)).sort(() => Math.random() - 0.5);
  for (let i = 0; i + 1 < remaining.length; i += 2) {
    const a = remaining[i];
    const b = remaining[i + 1];
    const diff = a.overall - b.overall;
    const gA = sampleGoals(1.38 * Math.exp(diff * 0.06));
    const gB = sampleGoals(1.18 * Math.exp(-diff * 0.06));
    deltaMap.set(a.clubId, { gf: gA, ga: gB });
    deltaMap.set(b.clubId, { gf: gB, ga: gA });
  }

  return sortInternationalTable(
    table.map((row) => {
      const d = deltaMap.get(row.clubId);
      if (!d) return row;
      const won = d.gf > d.ga ? 1 : 0;
      const drawn = d.gf === d.ga ? 1 : 0;
      const lost = d.gf < d.ga ? 1 : 0;
      return {
        ...row,
        overall: userResult && row.clubId === userResult.userClubId ? userResult.userRating : row.overall,
        played: row.played + 1,
        won: row.won + won,
        drawn: row.drawn + drawn,
        lost: row.lost + lost,
        gf: row.gf + d.gf,
        ga: row.ga + d.ga,
        points: row.points + won * 3 + drawn,
      };
    })
  );
}
