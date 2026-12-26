/**
 * Sistema de fechas reales, calendario de temporada y ventanas de mercado independientes
 * para Sudamérica (USD) y Europa (EUR).
 */

import { COUNTRY_META, getLeagueByCountryAndDivision } from './leagues';
import {
  CompetitionType,
  DivisionLevel,
  InternationalTournament,
  RivalClub,
  ScheduleFixture,
  SouthAmericanCountry,
} from './types';

export interface TransferWindowStatus {
  region: 'sudamerica' | 'europa';
  isOpen: boolean;
  windowName: string;
  openDate: string;
  closeDate: string;
  daysLeft: number;
  nextOpenDate: string;
  daysUntilNextOpen: number;
}

interface WindowDef {
  name: string;
  startMonthDay: string; // MM-DD
  endMonthDay: string;   // MM-DD
}

// Ventanas realistas alineadas a regla FIFA y diferencias Europa vs Sudamérica:
// Sudamérica aprovecha el margen FIFA (pretemporada larga: ene 5 - mar 15, ~10 sem / tope 12 sem;
// mitad de año / clausura: jul 1 - ago 28, ~2 meses).
const SA_WINDOWS: WindowDef[] = [
  { name: 'Pretemporada SA (Fuerte)', startMonthDay: '01-05', endMonthDay: '03-15' },
  { name: 'Clausura / Mitad de Año SA', startMonthDay: '07-01', endMonthDay: '08-28' },
];

// Europa (Top 5): invierno exacto de 1 mes (ene 1 - feb 1, 31 días) y verano de 2 meses (jul 1 - sep 1).
const EU_WINDOWS: WindowDef[] = [
  { name: 'Mercado Invierno EU', startMonthDay: '01-01', endMonthDay: '02-01' },
  { name: 'Mercado Verano EU', startMonthDay: '07-01', endMonthDay: '09-01' },
];

// Fechas de cada una de las 16 jornadas de la temporada sudamericana
const ROUND_MONTH_DAYS: string[] = [
  '01-25', // J1 — SA Pretemporada y EU Invierno abiertos
  '02-04', // J2 — SA abierto (hasta mar 15), EU recién cerrado (feb 1)
  '02-14', // J3 — SA Pretemporada abierto
  '02-28', // J4 — Copa Nac. (SA aún abierto hasta mar 15, EU cerrado)
  '03-20', // J5 — Liga (ambos mercados cerrados)
  '04-15', // J6 — Copa Internacional
  '05-15', // J7 — Liga
  '06-25', // J8 — Mitad de temporada (previa al mercado de julio)
  '07-08', // J9 — AMBOS mercados abiertos (Clausura SA y Verano EU)
  '07-22', // J10 — Copa Internacional (ambos abiertos)
  '08-12', // J11 — AMBOS mercados abiertos (cierre cercano)
  '09-08', // J12 — Copa Nac. (ambos mercados cerrados)
  '09-28', // J13 — Liga
  '10-18', // J14 — Copa Internacional
  '11-08', // J15 — Liga
  '11-25', // J16 — Cierre de temporada (Copa Nacional)
];

const MONTHS_SHORT_ES = [
  'ene', 'feb', 'mar', 'abr', 'may', 'jun',
  'jul', 'ago', 'sep', 'oct', 'nov', 'dic',
];

export function seasonToYear(season: number): number {
  return 2025 + Math.max(1, season);
}

export function getSeasonStartDate(season: number): string {
  return `${seasonToYear(season)}-01-05`;
}

function parseIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

function toIso(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function advanceDate(iso: string, days: number): string {
  const d = parseIso(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return toIso(d);
}

export function daysBetween(fromIso: string, toIsoStr: string): number {
  const a = parseIso(fromIso).getTime();
  const b = parseIso(toIsoStr).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function formatDateEs(iso: string): string {
  const d = parseIso(iso);
  const day = d.getUTCDate();
  const month = MONTHS_SHORT_ES[d.getUTCMonth()] || 'ene';
  return `${day} ${month} ${d.getUTCFullYear()}`;
}

export function formatShortDateEs(iso: string): string {
  const d = parseIso(iso);
  const day = d.getUTCDate();
  const month = MONTHS_SHORT_ES[d.getUTCMonth()] || 'ene';
  return `${day} ${month}`;
}

export function getTransferWindowStatus(
  dateIso: string,
  region: 'sudamerica' | 'europa'
): TransferWindowStatus {
  const defs = region === 'europa' ? EU_WINDOWS : SA_WINDOWS;
  const current = parseIso(dateIso);
  const year = current.getUTCFullYear();

  const candidates: Array<{ name: string; start: string; end: string }> = [];
  for (const y of [year, year + 1]) {
    for (const def of defs) {
      candidates.push({
        name: def.name,
        start: `${y}-${def.startMonthDay}`,
        end: `${y}-${def.endMonthDay}`,
      });
    }
  }

  for (const win of candidates) {
    if (dateIso >= win.start && dateIso <= win.end) {
      return {
        region,
        isOpen: true,
        windowName: win.name,
        openDate: win.start,
        closeDate: win.end,
        daysLeft: Math.max(0, daysBetween(dateIso, win.end)),
        nextOpenDate: win.start,
        daysUntilNextOpen: 0,
      };
    }
  }

  const upcoming = candidates.find((w) => w.start > dateIso) || candidates[0];
  return {
    region,
    isOpen: false,
    windowName: upcoming.name,
    openDate: upcoming.start,
    closeDate: upcoming.end,
    daysLeft: 0,
    nextOpenDate: upcoming.start,
    daysUntilNextOpen: Math.max(1, daysBetween(dateIso, upcoming.start)),
  };
}

export function getActiveWindowCloseDate(dateIso: string): string | null {
  const sa = getTransferWindowStatus(dateIso, 'sudamerica');
  const eu = getTransferWindowStatus(dateIso, 'europa');
  const closings: string[] = [];
  if (sa.isOpen) closings.push(sa.closeDate);
  if (eu.isOpen) closings.push(eu.closeDate);
  if (closings.length === 0) return null;
  closings.sort();
  return closings[closings.length - 1];
}

export function getCompetitionForFixture(
  round: number,
  division: DivisionLevel,
  internationalTournament: InternationalTournament | null
): CompetitionType {
  if (round === 6 || round === 10 || round === 14) {
    return division === 1 && internationalTournament ? 'copa_internacional' : 'copa_nacional';
  }
  if (round === 4 || round === 8 || round === 12 || round === 16) {
    return 'copa_nacional';
  }
  return 'liga';
}

function getLabel(
  comp: CompetitionType,
  country: SouthAmericanCountry,
  division: DivisionLevel,
  intTourney: InternationalTournament | null
): string {
  if (comp === 'copa_internacional') {
    return intTourney === 'sudamericana' ? 'Copa Sudamericana' : 'Copa Libertadores';
  }
  if (comp === 'copa_nacional') return COUNTRY_META[country].cupName;
  return getLeagueByCountryAndDivision(country, division).name;
}

export function generateSeasonSchedule(params: {
  season: number;
  country: SouthAmericanCountry;
  division: DivisionLevel;
  rivals: RivalClub[];
  internationalTournament: InternationalTournament | null;
  foreignRivals?: RivalClub[];
  maxRounds?: number;
}): ScheduleFixture[] {
  const {
    season,
    country,
    division,
    rivals,
    internationalTournament,
    foreignRivals = [],
    maxRounds = 16,
  } = params;
  const year = seasonToYear(season);
  const shuffledLocal = [...rivals].sort(() => Math.random() - 0.5);
  const shuffledForeign = [...foreignRivals].sort(() => Math.random() - 0.5);
  const schedule: ScheduleFixture[] = [];

  for (let round = 1; round <= maxRounds; round += 1) {
    const comp = getCompetitionForFixture(round, division, internationalTournament);
    const md = ROUND_MONTH_DAYS[round - 1] || `11-${String(Math.min(28, 10 + round)).padStart(2, '0')}`;
    const pool =
      comp === 'copa_internacional' && shuffledForeign.length > 0
        ? shuffledForeign
        : shuffledLocal;
    const rival = pool[(round - 1) % Math.max(1, pool.length)] || rivals[0];

    schedule.push({
      round,
      date: `${year}-${md}`,
      rivalId: rival.id,
      rivalName: rival.name,
      rivalCountry: rival.country,
      rivalOverall: rival.overall,
      isHome: round % 2 === 1,
      competition: comp,
      competitionLabel: getLabel(comp, country, division, internationalTournament),
      played: false,
    });
  }

  return schedule;
}

export function getRoundDate(season: number, round: number): string {
  const year = seasonToYear(season);
  const md = ROUND_MONTH_DAYS[Math.max(0, Math.min(ROUND_MONTH_DAYS.length - 1, round - 1))] || '11-25';
  return `${year}-${md}`;
}
