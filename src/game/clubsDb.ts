/**
 * CLUBS_DB — Base de datos maestra de clubes sudamericanos (temporada 2026).
 *
 * Incluye todos los clubes de Primera y Segunda División de:
 * AR (Argentina), BR (Brasil), CO (Colombia), EC (Ecuador),
 * UY (Uruguay), PY (Paraguay), PE (Perú), CL (Chile), VE (Venezuela) y BO (Bolivia).
 *
 * - Los clubes con datos históricos contrastados tienen valores curados
 *   (`estimated: false`).
 * - Los clubes sin registro histórico completo confirmado reciben valores
 *   coherentes según su liga, media, presupuesto y tradición, marcados con
 *   `estimated: true`.
 */

import { LEAGUES } from './leagues';
import { DivisionLevel, SouthAmericanCountry } from './types';
import { USER_CLUBS_SEED, UserClubSeed } from './userClubsSeed';

export type LeagueTier = 'primera' | 'segunda';
export type PreferredCoachStyle = 'ofensivo' | 'equilibrado' | 'defensivo' | 'cantera';

export interface CoachRequirements {
  minReputation: number;      // 1-100 reputación mínima del entrenador
  minTitles: number;          // títulos mínimos exigidos
  minExperienceYears: number; // años de experiencia mínimos
  licenseLevel: 1 | 2 | 3 | 4 | 5; // licencia requerida (1-5)
  preferredStyle: PreferredCoachStyle;
}

export interface ClubRecord {
  id: string;
  name: string;
  country: SouthAmericanCountry;
  league: LeagueTier;
  city: string;
  reputationCurrent: number;    // 1-100 reputación actual (rendimiento + afición + presupuesto)
  reputationHistorical: number; // 1-100 prestigio histórico acumulado (títulos + tradición)
  titlesNational: number;       // títulos nacionales de liga/copas principales
  titlesInternational: number;  // copas internacionales oficiales (Libertadores, Sudamericana, etc.)
  budgetBase: number;           // presupuesto base anual ($)
  salaryCap: number;            // techo salarial por jornada ($)
  trainingFacilities: number;   // calidad de instalaciones (1-10)
  youthAcademy: number;         // calidad de cantera (1-10)
  fanbase: number;              // masa social (1-10)
  pressure: number;             // exigencia de la directiva (1-10)
  rivalIds: string[];           // clásicos / rivales directos
  coachRequirements: CoachRequirements;
  estimated?: boolean;          // true si los datos históricos fueron estimados
}

export interface CoachProfile {
  reputation: number;
  titles: number;
  experienceYears: number;
  licenseLevel: 1 | 2 | 3 | 4 | 5;
  style: PreferredCoachStyle;
}

export interface CoachCompatibility {
  percent: number;
  meetsAll: boolean;
  reputationOk: boolean;
  titlesOk: boolean;
  experienceOk: boolean;
  licenseOk: boolean;
  styleMatch: boolean;
  sleepingGap: number; // reputationHistorical - reputationCurrent
  isSleepingGiant: boolean;
  statusTag: string;
  checks: Array<{ label: string; required: string; current: string; ok: boolean }>;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function slug(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function expectedId(country: SouthAmericanCountry, division: DivisionLevel, name: string): string {
  return `${country.toLowerCase()}${division}-${slug(name)}`;
}

/**
 * Curación histórica para clubes de gran tradición / datos contrastados (2026).
 * Las claves coinciden con el `id` generado en `leagues.ts`.
 */
type CuratedOverride = Partial<Omit<ClubRecord, 'id' | 'name' | 'country' | 'league' | 'city'>> & {
  rivalIds?: string[];
};

const CURATED_CLUB_DATA: Record<string, CuratedOverride> = {
  // ---- ARGENTINA ----
  'ar1-river-plate': {
    reputationCurrent: 86,
    reputationHistorical: 96,
    titlesNational: 38,
    titlesInternational: 12,
    trainingFacilities: 10,
    youthAcademy: 10,
    fanbase: 10,
    pressure: 10,
    rivalIds: ['ar1-boca-juniors', 'ar1-racing-club', 'ar1-independiente'],
    coachRequirements: { minReputation: 78, minTitles: 2, minExperienceYears: 4, licenseLevel: 5, preferredStyle: 'ofensivo' },
  },
  'ar1-boca-juniors': {
    reputationCurrent: 84,
    reputationHistorical: 97,
    titlesNational: 35,
    titlesInternational: 18,
    trainingFacilities: 9,
    youthAcademy: 9,
    fanbase: 10,
    pressure: 10,
    rivalIds: ['ar1-river-plate', 'ar1-san-lorenzo', 'ar1-racing-club'],
    coachRequirements: { minReputation: 77, minTitles: 2, minExperienceYears: 4, licenseLevel: 5, preferredStyle: 'equilibrado' },
  },
  'ar1-racing-club': {
    reputationCurrent: 80,
    reputationHistorical: 88,
    titlesNational: 18,
    titlesInternational: 4,
    trainingFacilities: 8,
    youthAcademy: 9,
    fanbase: 9,
    pressure: 8,
    rivalIds: ['ar1-independiente', 'ar1-river-plate', 'ar1-boca-juniors'],
    coachRequirements: { minReputation: 72, minTitles: 1, minExperienceYears: 3, licenseLevel: 4, preferredStyle: 'ofensivo' },
  },
  'ar1-independiente': {
    reputationCurrent: 70, // Club dormido / en reconstrucción
    reputationHistorical: 92,
    titlesNational: 16,
    titlesInternational: 18,
    trainingFacilities: 7,
    youthAcademy: 9,
    fanbase: 9,
    pressure: 9,
    rivalIds: ['ar1-racing-club', 'ar1-boca-juniors', 'ar1-river-plate'],
    coachRequirements: { minReputation: 66, minTitles: 0, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'equilibrado' },
  },
  'ar1-san-lorenzo': {
    reputationCurrent: 68, // En reconstrucción
    reputationHistorical: 85,
    titlesNational: 15,
    titlesInternational: 3,
    trainingFacilities: 7,
    youthAcademy: 8,
    fanbase: 9,
    pressure: 9,
    rivalIds: ['ar1-huracan', 'ar1-boca-juniors'],
    coachRequirements: { minReputation: 64, minTitles: 0, minExperienceYears: 2, licenseLevel: 3, preferredStyle: 'defensivo' },
  },
  'ar1-velez-sarsfield': {
    reputationCurrent: 79,
    reputationHistorical: 84,
    titlesNational: 11,
    titlesInternational: 5,
    trainingFacilities: 9,
    youthAcademy: 10,
    fanbase: 7,
    pressure: 7,
    rivalIds: ['ar2-ferro-carril-oeste', 'ar1-san-lorenzo'],
    coachRequirements: { minReputation: 69, minTitles: 1, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'cantera' },
  },
  'ar1-estudiantes-lp': {
    reputationCurrent: 78,
    reputationHistorical: 87,
    titlesNational: 6,
    titlesInternational: 6,
    trainingFacilities: 9,
    youthAcademy: 8,
    fanbase: 8,
    pressure: 8,
    rivalIds: ['ar1-gimnasia-lp'],
    coachRequirements: { minReputation: 70, minTitles: 1, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'equilibrado' },
  },
  'ar1-talleres': {
    reputationCurrent: 77,
    reputationHistorical: 71,
    titlesNational: 1,
    titlesInternational: 1,
    trainingFacilities: 9,
    youthAcademy: 8,
    fanbase: 8,
    pressure: 7,
    rivalIds: ['ar1-belgrano', 'ar1-instituto'],
    coachRequirements: { minReputation: 68, minTitles: 0, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'ofensivo' },
  },
  'ar1-argentinos-juniors': {
    reputationCurrent: 74,
    reputationHistorical: 77,
    titlesNational: 3,
    titlesInternational: 2,
    trainingFacilities: 8,
    youthAcademy: 10,
    fanbase: 6,
    pressure: 6,
    rivalIds: ['ar1-platense', 'ar2-all-boys'],
    coachRequirements: { minReputation: 64, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'cantera' },
  },
  'ar1-rosario-central': {
    reputationCurrent: 74,
    reputationHistorical: 80,
    titlesNational: 5,
    titlesInternational: 1,
    trainingFacilities: 8,
    youthAcademy: 9,
    fanbase: 9,
    pressure: 8,
    rivalIds: ['ar1-newell-s-old-boys'],
    coachRequirements: { minReputation: 66, minTitles: 0, minExperienceYears: 2, licenseLevel: 3, preferredStyle: 'equilibrado' },
  },
  'ar1-newell-s-old-boys': {
    reputationCurrent: 68,
    reputationHistorical: 82,
    titlesNational: 6,
    titlesInternational: 0,
    trainingFacilities: 8,
    youthAcademy: 9,
    fanbase: 9,
    pressure: 8,
    rivalIds: ['ar1-rosario-central'],
    coachRequirements: { minReputation: 64, minTitles: 0, minExperienceYears: 2, licenseLevel: 3, preferredStyle: 'cantera' },
  },
  'ar1-lanus': {
    reputationCurrent: 73,
    reputationHistorical: 75,
    titlesNational: 2,
    titlesInternational: 2,
    trainingFacilities: 8,
    youthAcademy: 9,
    fanbase: 7,
    pressure: 6,
    rivalIds: ['ar1-banfield'],
    coachRequirements: { minReputation: 64, minTitles: 0, minExperienceYears: 2, licenseLevel: 3, preferredStyle: 'cantera' },
  },
  'ar1-defensa-y-justicia': {
    reputationCurrent: 74,
    reputationHistorical: 66,
    titlesNational: 0,
    titlesInternational: 2,
    trainingFacilities: 8,
    youthAcademy: 7,
    fanbase: 6,
    pressure: 6,
    rivalIds: ['ar1-lanus'],
    coachRequirements: { minReputation: 63, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'ofensivo' },
  },
  'ar1-huracan': {
    reputationCurrent: 73,
    reputationHistorical: 79,
    titlesNational: 5,
    titlesInternational: 0,
    trainingFacilities: 7,
    youthAcademy: 8,
    fanbase: 8,
    pressure: 7,
    rivalIds: ['ar1-san-lorenzo'],
    coachRequirements: { minReputation: 64, minTitles: 0, minExperienceYears: 2, licenseLevel: 3, preferredStyle: 'equilibrado' },
  },
  'ar1-belgrano': {
    reputationCurrent: 71,
    reputationHistorical: 72,
    titlesNational: 0,
    titlesInternational: 0,
    trainingFacilities: 8,
    youthAcademy: 8,
    fanbase: 8,
    pressure: 7,
    rivalIds: ['ar1-talleres', 'ar1-instituto'],
    coachRequirements: { minReputation: 62, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'defensivo' },
  },
  'ar1-gimnasia-lp': {
    reputationCurrent: 67,
    reputationHistorical: 74,
    titlesNational: 1,
    titlesInternational: 0,
    trainingFacilities: 7,
    youthAcademy: 8,
    fanbase: 8,
    pressure: 7,
    rivalIds: ['ar1-estudiantes-lp'],
    coachRequirements: { minReputation: 60, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'equilibrado' },
  },
  'ar2-colon': {
    reputationCurrent: 66,
    reputationHistorical: 77,
    titlesNational: 1,
    titlesInternational: 0,
    trainingFacilities: 7,
    youthAcademy: 7,
    fanbase: 8,
    pressure: 8,
    rivalIds: ['ar1-union'],
    coachRequirements: { minReputation: 60, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'equilibrado' },
  },
  'ar2-ferro-carril-oeste': {
    reputationCurrent: 58,
    reputationHistorical: 75,
    titlesNational: 2,
    titlesInternational: 0,
    trainingFacilities: 6,
    youthAcademy: 7,
    fanbase: 7,
    pressure: 7,
    rivalIds: ['ar1-velez-sarsfield'],
    coachRequirements: { minReputation: 55, minTitles: 0, minExperienceYears: 1, licenseLevel: 2, preferredStyle: 'cantera' },
  },

  // ---- BRASIL ----
  'br1-palmeiras': {
    reputationCurrent: 92,
    reputationHistorical: 93,
    titlesNational: 12,
    titlesInternational: 4,
    trainingFacilities: 10,
    youthAcademy: 10,
    fanbase: 10,
    pressure: 10,
    rivalIds: ['br1-corinthians', 'br1-sao-paulo', 'br1-santos'],
    coachRequirements: { minReputation: 84, minTitles: 2, minExperienceYears: 4, licenseLevel: 5, preferredStyle: 'ofensivo' },
  },
  'br1-flamengo': {
    reputationCurrent: 92,
    reputationHistorical: 95,
    titlesNational: 8,
    titlesInternational: 5,
    trainingFacilities: 10,
    youthAcademy: 10,
    fanbase: 10,
    pressure: 10,
    rivalIds: ['br1-fluminense', 'br1-vasco-da-gama', 'br1-botafogo'],
    coachRequirements: { minReputation: 84, minTitles: 2, minExperienceYears: 4, licenseLevel: 5, preferredStyle: 'ofensivo' },
  },
  'br1-botafogo': {
    reputationCurrent: 86,
    reputationHistorical: 84,
    titlesNational: 3,
    titlesInternational: 2,
    trainingFacilities: 9,
    youthAcademy: 8,
    fanbase: 9,
    pressure: 9,
    rivalIds: ['br1-flamengo', 'br1-fluminense', 'br1-vasco-da-gama'],
    coachRequirements: { minReputation: 79, minTitles: 1, minExperienceYears: 3, licenseLevel: 5, preferredStyle: 'ofensivo' },
  },
  'br1-atletico-mineiro': {
    reputationCurrent: 83,
    reputationHistorical: 85,
    titlesNational: 3,
    titlesInternational: 3,
    trainingFacilities: 9,
    youthAcademy: 8,
    fanbase: 9,
    pressure: 9,
    rivalIds: ['br1-cruzeiro'],
    coachRequirements: { minReputation: 76, minTitles: 1, minExperienceYears: 3, licenseLevel: 4, preferredStyle: 'ofensivo' },
  },
  'br1-sao-paulo': {
    reputationCurrent: 83,
    reputationHistorical: 94,
    titlesNational: 6,
    titlesInternational: 12,
    trainingFacilities: 9,
    youthAcademy: 10,
    fanbase: 10,
    pressure: 9,
    rivalIds: ['br1-palmeiras', 'br1-corinthians', 'br1-santos'],
    coachRequirements: { minReputation: 76, minTitles: 1, minExperienceYears: 3, licenseLevel: 4, preferredStyle: 'equilibrado' },
  },
  'br1-corinthians': {
    reputationCurrent: 78,
    reputationHistorical: 91,
    titlesNational: 7,
    titlesInternational: 4,
    trainingFacilities: 9,
    youthAcademy: 9,
    fanbase: 10,
    pressure: 10,
    rivalIds: ['br1-palmeiras', 'br1-sao-paulo', 'br1-santos'],
    coachRequirements: { minReputation: 73, minTitles: 1, minExperienceYears: 3, licenseLevel: 4, preferredStyle: 'equilibrado' },
  },
  'br1-cruzeiro': {
    reputationCurrent: 79,
    reputationHistorical: 89,
    titlesNational: 4,
    titlesInternational: 7,
    trainingFacilities: 9,
    youthAcademy: 9,
    fanbase: 9,
    pressure: 9,
    rivalIds: ['br1-atletico-mineiro'],
    coachRequirements: { minReputation: 73, minTitles: 1, minExperienceYears: 3, licenseLevel: 4, preferredStyle: 'equilibrado' },
  },
  'br1-internacional': {
    reputationCurrent: 80,
    reputationHistorical: 89,
    titlesNational: 3,
    titlesInternational: 7,
    trainingFacilities: 9,
    youthAcademy: 9,
    fanbase: 9,
    pressure: 9,
    rivalIds: ['br1-gremio'],
    coachRequirements: { minReputation: 74, minTitles: 1, minExperienceYears: 3, licenseLevel: 4, preferredStyle: 'equilibrado' },
  },
  'br1-gremio': {
    reputationCurrent: 78,
    reputationHistorical: 90,
    titlesNational: 2,
    titlesInternational: 6,
    trainingFacilities: 9,
    youthAcademy: 9,
    fanbase: 9,
    pressure: 9,
    rivalIds: ['br1-internacional'],
    coachRequirements: { minReputation: 73, minTitles: 1, minExperienceYears: 3, licenseLevel: 4, preferredStyle: 'defensivo' },
  },
  'br1-fluminense': {
    reputationCurrent: 79,
    reputationHistorical: 86,
    titlesNational: 4,
    titlesInternational: 2,
    trainingFacilities: 8,
    youthAcademy: 10,
    fanbase: 9,
    pressure: 8,
    rivalIds: ['br1-flamengo', 'br1-botafogo', 'br1-vasco-da-gama'],
    coachRequirements: { minReputation: 73, minTitles: 1, minExperienceYears: 3, licenseLevel: 4, preferredStyle: 'cantera' },
  },
  'br1-santos': {
    reputationCurrent: 72, // Gigante dormido regresando a élite
    reputationHistorical: 95,
    titlesNational: 8,
    titlesInternational: 8,
    trainingFacilities: 8,
    youthAcademy: 10,
    fanbase: 9,
    pressure: 9,
    rivalIds: ['br1-palmeiras', 'br1-corinthians', 'br1-sao-paulo'],
    coachRequirements: { minReputation: 68, minTitles: 0, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'cantera' },
  },
  'br1-vasco-da-gama': {
    reputationCurrent: 71, // En reconstrucción
    reputationHistorical: 88,
    titlesNational: 4,
    titlesInternational: 3,
    trainingFacilities: 7,
    youthAcademy: 9,
    fanbase: 9,
    pressure: 9,
    rivalIds: ['br1-flamengo', 'br1-fluminense', 'br1-botafogo'],
    coachRequirements: { minReputation: 67, minTitles: 0, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'equilibrado' },
  },
  'br1-bahia': {
    reputationCurrent: 78,
    reputationHistorical: 76,
    titlesNational: 2,
    titlesInternational: 0,
    trainingFacilities: 9,
    youthAcademy: 8,
    fanbase: 9,
    pressure: 8,
    rivalIds: ['br1-vitoria'],
    coachRequirements: { minReputation: 70, minTitles: 0, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'ofensivo' },
  },
  'br1-athletico-paranaense': {
    reputationCurrent: 77,
    reputationHistorical: 78,
    titlesNational: 1,
    titlesInternational: 3,
    trainingFacilities: 10,
    youthAcademy: 9,
    fanbase: 8,
    pressure: 8,
    rivalIds: ['br1-coritiba'],
    coachRequirements: { minReputation: 70, minTitles: 0, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'equilibrado' },
  },
  'br1-red-bull-bragantino': {
    reputationCurrent: 76,
    reputationHistorical: 62,
    titlesNational: 0,
    titlesInternational: 0,
    trainingFacilities: 9,
    youthAcademy: 9,
    fanbase: 5,
    pressure: 6,
    rivalIds: ['br1-palmeiras'],
    coachRequirements: { minReputation: 68, minTitles: 0, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'cantera' },
  },
  'br2-fortaleza': {
    reputationCurrent: 76,
    reputationHistorical: 68,
    titlesNational: 0,
    titlesInternational: 0,
    trainingFacilities: 8,
    youthAcademy: 8,
    fanbase: 9,
    pressure: 8,
    rivalIds: ['br2-ceara'],
    coachRequirements: { minReputation: 67, minTitles: 0, minExperienceYears: 2, licenseLevel: 3, preferredStyle: 'equilibrado' },
  },

  // ---- URUGUAY ----
  'uy1-penarol': {
    reputationCurrent: 77,
    reputationHistorical: 94,
    titlesNational: 52,
    titlesInternational: 9,
    trainingFacilities: 8,
    youthAcademy: 9,
    fanbase: 10,
    pressure: 10,
    rivalIds: ['uy1-nacional'],
    coachRequirements: { minReputation: 70, minTitles: 1, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'ofensivo' },
  },
  'uy1-nacional': {
    reputationCurrent: 76,
    reputationHistorical: 93,
    titlesNational: 49,
    titlesInternational: 9,
    trainingFacilities: 8,
    youthAcademy: 9,
    fanbase: 10,
    pressure: 10,
    rivalIds: ['uy1-penarol'],
    coachRequirements: { minReputation: 69, minTitles: 1, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'equilibrado' },
  },
  'uy1-defensor-sporting': {
    reputationCurrent: 68,
    reputationHistorical: 74,
    titlesNational: 4,
    titlesInternational: 0,
    trainingFacilities: 7,
    youthAcademy: 9,
    fanbase: 6,
    pressure: 6,
    rivalIds: ['uy1-danubio'],
    coachRequirements: { minReputation: 59, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'cantera' },
  },
  'uy1-danubio': {
    reputationCurrent: 67,
    reputationHistorical: 73,
    titlesNational: 4,
    titlesInternational: 0,
    trainingFacilities: 7,
    youthAcademy: 9,
    fanbase: 6,
    pressure: 6,
    rivalIds: ['uy1-defensor-sporting'],
    coachRequirements: { minReputation: 58, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'cantera' },
  },
  'uy1-liverpool': {
    reputationCurrent: 71,
    reputationHistorical: 66,
    titlesNational: 1,
    titlesInternational: 0,
    trainingFacilities: 7,
    youthAcademy: 8,
    fanbase: 5,
    pressure: 6,
    rivalIds: ['uy1-montevideo-wanderers'],
    coachRequirements: { minReputation: 60, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'cantera' },
  },

  // ---- PARAGUAY ----
  'py1-olimpia': {
    reputationCurrent: 74,
    reputationHistorical: 91,
    titlesNational: 47,
    titlesInternational: 8,
    trainingFacilities: 8,
    youthAcademy: 8,
    fanbase: 10,
    pressure: 10,
    rivalIds: ['py1-cerro-porteno', 'py1-libertad'],
    coachRequirements: { minReputation: 69, minTitles: 1, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'ofensivo' },
  },
  'py1-cerro-porteno': {
    reputationCurrent: 75,
    reputationHistorical: 84,
    titlesNational: 34,
    titlesInternational: 0,
    trainingFacilities: 8,
    youthAcademy: 8,
    fanbase: 10,
    pressure: 9,
    rivalIds: ['py1-olimpia', 'py1-libertad'],
    coachRequirements: { minReputation: 68, minTitles: 1, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'equilibrado' },
  },
  'py1-libertad': {
    reputationCurrent: 75,
    reputationHistorical: 80,
    titlesNational: 25,
    titlesInternational: 0,
    trainingFacilities: 8,
    youthAcademy: 9,
    fanbase: 6,
    pressure: 8,
    rivalIds: ['py1-olimpia', 'py1-cerro-porteno'],
    coachRequirements: { minReputation: 67, minTitles: 0, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'equilibrado' },
  },
  'py1-guarani': {
    reputationCurrent: 67,
    reputationHistorical: 75,
    titlesNational: 11,
    titlesInternational: 0,
    trainingFacilities: 7,
    youthAcademy: 8,
    fanbase: 6,
    pressure: 7,
    rivalIds: ['py1-olimpia'],
    coachRequirements: { minReputation: 60, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'equilibrado' },
  },

  // ---- PERÚ ----
  'pe1-universitario': {
    reputationCurrent: 74,
    reputationHistorical: 85,
    titlesNational: 28,
    titlesInternational: 0,
    trainingFacilities: 7,
    youthAcademy: 7,
    fanbase: 10,
    pressure: 9,
    rivalIds: ['pe1-alianza-lima', 'pe1-sporting-cristal'],
    coachRequirements: { minReputation: 66, minTitles: 0, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'equilibrado' },
  },
  'pe1-alianza-lima': {
    reputationCurrent: 73,
    reputationHistorical: 86,
    titlesNational: 25,
    titlesInternational: 0,
    trainingFacilities: 7,
    youthAcademy: 8,
    fanbase: 10,
    pressure: 10,
    rivalIds: ['pe1-universitario', 'pe1-sporting-cristal'],
    coachRequirements: { minReputation: 66, minTitles: 0, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'ofensivo' },
  },
  'pe1-sporting-cristal': {
    reputationCurrent: 74,
    reputationHistorical: 82,
    titlesNational: 20,
    titlesInternational: 0,
    trainingFacilities: 8,
    youthAcademy: 9,
    fanbase: 8,
    pressure: 8,
    rivalIds: ['pe1-universitario', 'pe1-alianza-lima'],
    coachRequirements: { minReputation: 66, minTitles: 0, minExperienceYears: 2, licenseLevel: 3, preferredStyle: 'ofensivo' },
  },
  'pe1-fbc-melgar': {
    reputationCurrent: 70,
    reputationHistorical: 69,
    titlesNational: 2,
    titlesInternational: 0,
    trainingFacilities: 7,
    youthAcademy: 7,
    fanbase: 7,
    pressure: 7,
    rivalIds: ['pe1-cienciano'],
    coachRequirements: { minReputation: 61, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'equilibrado' },
  },
  'pe1-cienciano': {
    reputationCurrent: 64,
    reputationHistorical: 76,
    titlesNational: 0,
    titlesInternational: 2,
    trainingFacilities: 6,
    youthAcademy: 6,
    fanbase: 7,
    pressure: 7,
    rivalIds: ['pe1-cusco-fc', 'pe1-fbc-melgar'],
    coachRequirements: { minReputation: 58, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'defensivo' },
  },

  // ---- CHILE ----
  'cl1-colo-colo': {
    reputationCurrent: 77,
    reputationHistorical: 90,
    titlesNational: 34,
    titlesInternational: 3,
    trainingFacilities: 8,
    youthAcademy: 9,
    fanbase: 10,
    pressure: 10,
    rivalIds: ['cl1-universidad-de-chile', 'cl1-universidad-catolica'],
    coachRequirements: { minReputation: 70, minTitles: 1, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'ofensivo' },
  },
  'cl1-universidad-de-chile': {
    reputationCurrent: 74,
    reputationHistorical: 85,
    titlesNational: 18,
    titlesInternational: 1,
    trainingFacilities: 8,
    youthAcademy: 8,
    fanbase: 10,
    pressure: 9,
    rivalIds: ['cl1-colo-colo', 'cl1-universidad-catolica'],
    coachRequirements: { minReputation: 67, minTitles: 0, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'equilibrado' },
  },
  'cl1-universidad-catolica': {
    reputationCurrent: 73,
    reputationHistorical: 82,
    titlesNational: 16,
    titlesInternational: 1,
    trainingFacilities: 9,
    youthAcademy: 9,
    fanbase: 8,
    pressure: 8,
    rivalIds: ['cl1-colo-colo', 'cl1-universidad-de-chile'],
    coachRequirements: { minReputation: 66, minTitles: 0, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'equilibrado' },
  },
  'cl2-cobreloa': {
    reputationCurrent: 59, // Club dormido en 2ª División
    reputationHistorical: 78,
    titlesNational: 8,
    titlesInternational: 0,
    trainingFacilities: 6,
    youthAcademy: 7,
    fanbase: 7,
    pressure: 8,
    rivalIds: ['cl2-deportes-antofagasta'],
    coachRequirements: { minReputation: 56, minTitles: 0, minExperienceYears: 1, licenseLevel: 2, preferredStyle: 'defensivo' },
  },

  // ---- VENEZUELA ----
  've1-deportivo-tachira': {
    reputationCurrent: 71,
    reputationHistorical: 78,
    titlesNational: 11,
    titlesInternational: 0,
    trainingFacilities: 7,
    youthAcademy: 7,
    fanbase: 9,
    pressure: 9,
    rivalIds: ['ve1-caracas-fc'],
    coachRequirements: { minReputation: 61, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'ofensivo' },
  },
  've1-caracas-fc': {
    reputationCurrent: 68,
    reputationHistorical: 80,
    titlesNational: 12,
    titlesInternational: 0,
    trainingFacilities: 7,
    youthAcademy: 8,
    fanbase: 8,
    pressure: 9,
    rivalIds: ['ve1-deportivo-tachira'],
    coachRequirements: { minReputation: 60, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'cantera' },
  },

  // ---- BOLIVIA ----
  'bo1-bolivar': {
    reputationCurrent: 76,
    reputationHistorical: 83,
    titlesNational: 31,
    titlesInternational: 0,
    trainingFacilities: 8,
    youthAcademy: 8,
    fanbase: 9,
    pressure: 10,
    rivalIds: ['bo1-the-strongest', 'bo1-jorge-wilstermann'],
    coachRequirements: { minReputation: 65, minTitles: 1, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'ofensivo' },
  },
  'bo1-the-strongest': {
    reputationCurrent: 75,
    reputationHistorical: 81,
    titlesNational: 16,
    titlesInternational: 0,
    trainingFacilities: 7,
    youthAcademy: 7,
    fanbase: 9,
    pressure: 9,
    rivalIds: ['bo1-bolivar'],
    coachRequirements: { minReputation: 64, minTitles: 0, minExperienceYears: 2, licenseLevel: 3, preferredStyle: 'equilibrado' },
  },
  'bo1-always-ready': {
    reputationCurrent: 72,
    reputationHistorical: 70,
    titlesNational: 3,
    titlesInternational: 0,
    trainingFacilities: 7,
    youthAcademy: 7,
    fanbase: 6,
    pressure: 8,
    rivalIds: ['bo1-bolivar', 'bo1-the-strongest'],
    coachRequirements: { minReputation: 61, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'ofensivo' },
  },
  'bo1-jorge-wilstermann': {
    reputationCurrent: 68,
    reputationHistorical: 78,
    titlesNational: 15,
    titlesInternational: 0,
    trainingFacilities: 6,
    youthAcademy: 7,
    fanbase: 8,
    pressure: 9,
    rivalIds: ['bo1-bolivar', 'bo1-aurora'],
    coachRequirements: { minReputation: 60, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'defensivo' },
  },
  'bo1-blooming': {
    reputationCurrent: 69,
    reputationHistorical: 74,
    titlesNational: 5,
    titlesInternational: 0,
    trainingFacilities: 6,
    youthAcademy: 7,
    fanbase: 8,
    pressure: 8,
    rivalIds: ['bo1-oriente-petrolero'],
    coachRequirements: { minReputation: 59, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'equilibrado' },
  },
  'bo1-oriente-petrolero': {
    reputationCurrent: 68,
    reputationHistorical: 75,
    titlesNational: 5,
    titlesInternational: 0,
    trainingFacilities: 6,
    youthAcademy: 7,
    fanbase: 8,
    pressure: 8,
    rivalIds: ['bo1-blooming'],
    coachRequirements: { minReputation: 59, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'ofensivo' },
  },

  // ---- COLOMBIA ----
  'co1-atletico-nacional': {
    reputationCurrent: 80,
    reputationHistorical: 88,
    titlesNational: 18,
    titlesInternational: 7,
    trainingFacilities: 9,
    youthAcademy: 9,
    fanbase: 10,
    pressure: 10,
    rivalIds: ['co1-independiente-medellin', 'co1-millonarios', 'co1-america-de-cali'],
    coachRequirements: { minReputation: 70, minTitles: 1, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'ofensivo' },
  },
  'co1-millonarios': {
    reputationCurrent: 78,
    reputationHistorical: 86,
    titlesNational: 16,
    titlesInternational: 1,
    trainingFacilities: 8,
    youthAcademy: 8,
    fanbase: 10,
    pressure: 10,
    rivalIds: ['co1-independiente-santa-fe', 'co1-atletico-nacional'],
    coachRequirements: { minReputation: 68, minTitles: 1, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'equilibrado' },
  },
  'co1-america-de-cali': {
    reputationCurrent: 77,
    reputationHistorical: 85,
    titlesNational: 15,
    titlesInternational: 0,
    trainingFacilities: 8,
    youthAcademy: 8,
    fanbase: 10,
    pressure: 10,
    rivalIds: ['co1-deportivo-cali', 'co1-atletico-nacional'],
    coachRequirements: { minReputation: 67, minTitles: 1, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'ofensivo' },
  },
  'co1-junior': {
    reputationCurrent: 77,
    reputationHistorical: 81,
    titlesNational: 10,
    titlesInternational: 0,
    trainingFacilities: 8,
    youthAcademy: 7,
    fanbase: 9,
    pressure: 9,
    rivalIds: ['co1-atletico-nacional'],
    coachRequirements: { minReputation: 66, minTitles: 0, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'ofensivo' },
  },
  'co1-independiente-santa-fe': {
    reputationCurrent: 75,
    reputationHistorical: 81,
    titlesNational: 9,
    titlesInternational: 2,
    trainingFacilities: 8,
    youthAcademy: 8,
    fanbase: 8,
    pressure: 9,
    rivalIds: ['co1-millonarios'],
    coachRequirements: { minReputation: 65, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'defensivo' },
  },
  'co1-deportivo-cali': {
    reputationCurrent: 70,
    reputationHistorical: 82,
    titlesNational: 10,
    titlesInternational: 0,
    trainingFacilities: 8,
    youthAcademy: 9,
    fanbase: 9,
    pressure: 9,
    rivalIds: ['co1-america-de-cali'],
    coachRequirements: { minReputation: 63, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'cantera' },
  },
  'co1-once-caldas': {
    reputationCurrent: 72,
    reputationHistorical: 79,
    titlesNational: 4,
    titlesInternational: 1,
    trainingFacilities: 7,
    youthAcademy: 7,
    fanbase: 7,
    pressure: 7,
    rivalIds: ['co1-deportivo-pereira'],
    coachRequirements: { minReputation: 62, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'equilibrado' },
  },

  // ---- ECUADOR ----
  'ec1-independiente-del-valle': {
    reputationCurrent: 82,
    reputationHistorical: 80,
    titlesNational: 1,
    titlesInternational: 3,
    trainingFacilities: 10,
    youthAcademy: 10,
    fanbase: 6,
    pressure: 8,
    rivalIds: ['ec1-liga-de-quito', 'ec1-barcelona-sc'],
    coachRequirements: { minReputation: 70, minTitles: 0, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'cantera' },
  },
  'ec1-liga-de-quito': {
    reputationCurrent: 80,
    reputationHistorical: 86,
    titlesNational: 12,
    titlesInternational: 5,
    trainingFacilities: 9,
    youthAcademy: 8,
    fanbase: 9,
    pressure: 10,
    rivalIds: ['ec1-barcelona-sc', 'ec1-aucas'],
    coachRequirements: { minReputation: 70, minTitles: 1, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'equilibrado' },
  },
  'ec1-barcelona-sc': {
    reputationCurrent: 78,
    reputationHistorical: 85,
    titlesNational: 16,
    titlesInternational: 0,
    trainingFacilities: 8,
    youthAcademy: 8,
    fanbase: 10,
    pressure: 10,
    rivalIds: ['ec1-cs-emelec', 'ec1-liga-de-quito'],
    coachRequirements: { minReputation: 68, minTitles: 1, minExperienceYears: 2, licenseLevel: 4, preferredStyle: 'ofensivo' },
  },
  'ec1-cs-emelec': {
    reputationCurrent: 73,
    reputationHistorical: 82,
    titlesNational: 14,
    titlesInternational: 0,
    trainingFacilities: 8,
    youthAcademy: 8,
    fanbase: 9,
    pressure: 9,
    rivalIds: ['ec1-barcelona-sc'],
    coachRequirements: { minReputation: 65, minTitles: 0, minExperienceYears: 1, licenseLevel: 3, preferredStyle: 'equilibrado' },
  },
};

const STYLES: PreferredCoachStyle[] = ['ofensivo', 'equilibrado', 'defensivo', 'cantera'];

function deterministicHash(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) {
    h = (h * 33 + seed.charCodeAt(i)) >>> 0;
  }
  return h;
}

function normClubName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(de|del|la|fc|sc|cd|ac|club|deportivo|esporte|atletico|sportivo|fbc|f\.b\.c\.|sde)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, '')
    .trim();
}

const MANUAL_SEED_ALIASES: Record<string, string> = {
  'ar1-estudiantes-lp': 'ar_estudiantes',
  'ar1-gimnasia-lp': 'ar_gimnasialp',
  'ar1-gimnasia-mendoza': 'ar_gimnasiamendoza',
  'ar1-independiente-rivadavia': 'ar_indrivadavia',
  'ar1-central-cordoba': 'ar_centralcordoba',
  'ar1-deportivo-riestra': 'ar_riestra',
  'ar1-talleres': 'ar_talleres',
  'ar1-belgrano': 'ar_belgrano',
  'ar1-instituto': 'ar_instituto',
  'ar1-sarmiento': 'ar_sarmiento',
  'ar1-barracas-central': 'ar_barracas',
  'ar1-union': 'ar_union',
  'ar2-ferrocarril-midland': 'ar_midland',
  'ar2-san-martin-tucuman': 'ar_sanmartintuc',
  'ar2-san-martin-san-juan': 'ar_sanmartinsj',
  'ar2-defensores-de-belgrano': 'ar_defensores',
  'ar2-chaco-for-ever': 'ar_chacoforer',
  'ar2-gimnasia-jujuy': 'ar_gimnasiajujuy',
  'ar2-gimnasia-y-tiro': 'ar_gimnasiatiro',
  'ar2-atletico-de-rafaela': 'ar_rafaela',
  'ar2-mitre-sde': 'ar_mitre',
  'ar2-estudiantes-ba': 'ar_estudiantesba',
  'ar2-racing-cordoba': 'ar_racingcordoba',
  'br1-red-bull-bragantino': 'br_bragantino',
  'br1-atletico-mineiro': 'br_atleticomg',
  'br1-athletico-paranaense': 'br_athleticopr',
  'br1-vasco-da-gama': 'br_vasco',
  'uy1-montevideo-city-torque': 'uy_torque',
  'uy1-montevideo-wanderers': 'uy_wanderers',
  'uy1-racing-montevideo': 'uy_racing',
  'uy1-liverpool': 'uy_liverpool',
  'uy1-deportivo-maldonado': 'uy_maldonado',
  'py1-nacional': 'py_nacional',
  'py1-2-de-mayo': 'py_2demayo',
  'py1-deportivo-recoleta': 'py_recoleta',
  'py2-general-caballero-jlm': 'py_generalcaballero',
  'py2-guairena-fc': 'py_guairiena',
  'py2-deportivo-capiata': 'py_capata',
  'py2-deportivo-carapegua': 'py_carapegua',
  'pe1-adt': 'pe_adt',
  'pe1-utc-cajamarca': 'pe_utc',
  'pe1-alianza-atletico': 'pe_alianzaatl',
  'pe1-sporting-cristal': 'pe_cristal',
  'pe1-deportivo-moquegua': 'pe_moquegua',
  'pe2-sport-huancayo-ii': 'pe_huancayob',
  'pe2-universidad-cesar-vallejo': 'pe_vallejo',
  'pe2-universidad-san-martin': 'pe_usmp',
  'pe2-santos-fc': 'pe_santosnazca',
  'cl1-universidad-de-chile': 'cl_uchile',
  'cl1-universidad-catolica': 'cl_ucatolica',
  'cl1-universidad-de-concepcion': 'cl_uconcepcion',
  'cl1-union-la-calera': 'cl_calera',
  'cl1-everton': 'cl_everton',
  'cl2-rangers-de-talca': 'cl_rangers',
  'cl2-union-espanola': 'cl_uespanola',
  've1-ucv-fc': 've_ucv',
  've1-academia-puerto-cabello': 've_puertocabello',
  've1-deportivo-tachira': 've_tachira',
  've1-deportivo-la-guaira': 've_laguaira',
  've2-el-vigia-fc': 've_atleticoelvigia',
  've2-mineros-de-guayana': 've_mineros',
};

/**
 * Construye el registro CLUBS_DB completo a partir de las 14 ligas reales.
 * Prioriza los 245 datos exactos aportados por el usuario (USER_CLUBS_SEED)
 * y estima coherentemente únicamente los clubes faltantes (estimated: true).
 */
function buildInitialClubsDb(): Record<string, ClubRecord> {
  const db: Record<string, ClubRecord> = {};
  const seedById = new Map<string, UserClubSeed>();
  const seedByCountryAndNorm = new Map<string, UserClubSeed>();

  for (const s of USER_CLUBS_SEED) {
    seedById.set(s.id, s);
    seedByCountryAndNorm.set(`${s.country}:${normClubName(s.name)}`, s);
  }

  // First pass: map seed ID -> our internal club ID for rival remapping
  const seedIdToInternalId = new Map<string, string>();
  const matchedSeed = new Map<string, UserClubSeed>();

  for (const league of LEAGUES) {
    for (const club of league.clubs) {
      const aliasId = MANUAL_SEED_ALIASES[club.id];
      const seed =
        (aliasId ? seedById.get(aliasId) : undefined) ||
        seedByCountryAndNorm.get(`${league.country}:${normClubName(club.name)}`);
      if (seed) {
        matchedSeed.set(club.id, seed);
        seedIdToInternalId.set(seed.id, club.id);
      }
    }
  }

  for (const league of LEAGUES) {
    const tier: LeagueTier = league.division === 1 ? 'primera' : 'segunda';
    const isStrongMarket = league.country === 'BR' || league.country === 'AR';

    league.clubs.forEach((club, idx) => {
      const seed = matchedSeed.get(club.id);
      const curated = CURATED_CLUB_DATA[club.id];
      const h = deterministicHash(club.id);

      if (seed) {
        const mappedRivals = seed.rivalIds
          .map((rid) => seedIdToInternalId.get(rid))
          .filter((id): id is string => Boolean(id) && id !== club.id);

        db[club.id] = {
          id: club.id,
          name: club.name,
          country: league.country,
          league: seed.league,
          city: seed.city || club.city,
          reputationCurrent: seed.reputationCurrent,
          reputationHistorical: seed.reputationHistorical,
          titlesNational: seed.titlesNational,
          titlesInternational: seed.titlesInternational,
          budgetBase: seed.budgetBase,
          salaryCap: seed.salaryCap,
          trainingFacilities: seed.trainingFacilities,
          youthAcademy: seed.youthAcademy,
          fanbase: seed.fanbase,
          pressure: seed.pressure,
          rivalIds: mappedRivals,
          coachRequirements: { ...seed.coachRequirements },
          estimated: false,
        };
        return;
      }

      // Fallback estimate only for clubs not present in user's seed file
      const isEstimated = !curated;
      const budgetNorm = clamp(Math.log10(Math.max(club.budget, 1_000_000)) - 5.9, 0.1, 2.1);
      const baseRepCurrent = clamp(
        Math.round(club.overall - (tier === 'segunda' ? 6 : 2) + (budgetNorm - 0.8) * 5 + (isStrongMarket ? 2 : -1)),
        42,
        92
      );
      const baseRepHist = clamp(Math.round(baseRepCurrent + (h % 9) - 3), 40, 94);
      const repCurrent = curated?.reputationCurrent ?? baseRepCurrent;
      const repHistorical = curated?.reputationHistorical ?? baseRepHist;
      const sleepingGap = repHistorical - repCurrent;

      const fallbackRival =
        league.clubs[(idx + 1) % league.clubs.length]?.id ||
        expectedId(league.country, league.division, club.name);

      db[club.id] = {
        id: club.id,
        name: club.name,
        country: league.country,
        league: tier,
        city: club.city,
        reputationCurrent: repCurrent,
        reputationHistorical: repHistorical,
        titlesNational:
          curated?.titlesNational ??
          (tier === 'primera' && club.overall >= 74 ? (h % 4) + 1 : h % 3 === 0 ? 1 : 0),
        titlesInternational: curated?.titlesInternational ?? 0,
        budgetBase: curated?.budgetBase ?? club.budget,
        salaryCap:
          curated?.salaryCap ??
          Math.max(120_000, Math.round((club.budget * 0.72) / 100_000) * 100_000),
        trainingFacilities:
          curated?.trainingFacilities ??
          clamp(Math.round(repCurrent / 10) + (isStrongMarket ? 0 : -1), 2, 10),
        youthAcademy:
          curated?.youthAcademy ??
          clamp(Math.round((repCurrent + repHistorical) / 20) + (h % 2 === 0 ? 0 : -1), 2, 10),
        fanbase:
          curated?.fanbase ??
          clamp(Math.round(repHistorical / 10.5) - (tier === 'segunda' ? 1 : 0), 2, 10),
        pressure:
          curated?.pressure ??
          clamp(
            Math.round(repCurrent / 12) + (sleepingGap >= 10 ? 2 : sleepingGap >= 5 ? 1 : 0),
            2,
            10
          ),
        rivalIds: curated?.rivalIds ?? [fallbackRival],
        coachRequirements: curated?.coachRequirements ?? {
          minReputation: clamp(
            Math.round(repCurrent - (tier === 'primera' ? 7 : 10) - (sleepingGap >= 10 ? 3 : 0)),
            34,
            86
          ),
          minTitles: repCurrent >= 80 ? 2 : repCurrent >= 74 ? 1 : 0,
          minExperienceYears: repCurrent >= 80 ? 4 : repCurrent >= 74 ? 2 : 1,
          licenseLevel:
            repCurrent >= 84 ? 4 : repCurrent >= 72 ? 3 : repCurrent >= 60 ? 2 : 1,
          preferredStyle: STYLES[h % STYLES.length],
        },
        estimated: isEstimated,
      };
    });
  }

  return db;
}

/** Objeto maestro CLUBS_DB con todos los clubes de las 14 ligas (2026). */
export const CLUBS_DB: Record<string, ClubRecord> = buildInitialClubsDb();

/** Devuelve una copia profunda de CLUBS_DB para guardar en `gameState.clubs`. */
export function cloneClubsDb(source: Record<string, ClubRecord> = CLUBS_DB): Record<string, ClubRecord> {
  const copy: Record<string, ClubRecord> = {};
  for (const [id, club] of Object.entries(source)) {
    copy[id] = {
      ...club,
      rivalIds: [...club.rivalIds],
      coachRequirements: { ...club.coachRequirements },
    };
  }
  return copy;
}

/** Etiqueta de estado del club según la diferencia (histórica - actual). */
export function getClubStatusLabel(club: Pick<ClubRecord, 'reputationCurrent' | 'reputationHistorical'>): string {
  const gap = club.reputationHistorical - club.reputationCurrent;
  if (gap >= 14) return 'Club dormido';
  if (gap >= 8) return 'En reconstrucción';
  if (gap <= -8) return 'En auge';
  if (club.reputationCurrent >= 82) return 'Gigante consolidado';
  return 'Estable';
}

export function getStyleLabel(style: PreferredCoachStyle): string {
  if (style === 'ofensivo') return 'Ofensivo';
  if (style === 'defensivo') return 'Defensivo';
  if (style === 'cantera') return 'Cantera';
  return 'Equilibrado';
}

/** Calcula la licencia de entrenador (1-5) según experiencia, títulos y reputación. */
export function calculateCoachLicense(
  experienceYears: number,
  titles: number,
  reputation: number
): 1 | 2 | 3 | 4 | 5 {
  const score = experienceYears * 0.9 + titles * 1.4 + Math.max(0, (reputation - 60) / 8);
  if (score >= 7.5 || (reputation >= 84 && titles >= 2)) return 5;
  if (score >= 5.2 || reputation >= 76) return 4;
  if (score >= 3.2 || reputation >= 68) return 3;
  if (score >= 1.5 || reputation >= 60) return 2;
  return 1;
}

/**
 * Evalúa la compatibilidad real entre un club de CLUBS_DB y el perfil del DT.
 * Usado en:
 * - Tabla "Mercado de entrenadores" / ofertas
 * - Tabla "Clubes"
 * - Modal de entrevista / negociación de banquillo
 */
export function evaluateCoachCompatibility(
  club: ClubRecord,
  coach: CoachProfile
): CoachCompatibility {
  const req = club.coachRequirements;
  const repOk = coach.reputation >= req.minReputation;
  const titlesOk = coach.titles >= req.minTitles;
  const expOk = coach.experienceYears >= req.minExperienceYears;
  const licOk = coach.licenseLevel >= req.licenseLevel;
  const styleMatch = coach.style === req.preferredStyle;

  // Weighted compatibility %
  const repRatio = clamp(coach.reputation / Math.max(1, req.minReputation), 0.35, 1.15);
  const repPoints = clamp(repRatio * 38, 12, 38);

  const titlesPoints =
    req.minTitles === 0 ? 18 : clamp((coach.titles / req.minTitles) * 18, 0, 18);

  const expPoints =
    req.minExperienceYears === 0
      ? 16
      : clamp((coach.experienceYears / req.minExperienceYears) * 16, 0, 16);

  const licPoints = clamp((coach.licenseLevel / req.licenseLevel) * 18, 4, 18);
  const stylePoints = styleMatch ? 10 : 4;

  const percent = clamp(Math.round(repPoints + titlesPoints + expPoints + licPoints + stylePoints), 12, 99);
  const sleepingGap = club.reputationHistorical - club.reputationCurrent;

  return {
    percent,
    meetsAll: repOk && titlesOk && expOk && licOk,
    reputationOk: repOk,
    titlesOk,
    experienceOk: expOk,
    licenseOk: licOk,
    styleMatch,
    sleepingGap,
    isSleepingGiant: sleepingGap >= 8,
    statusTag: getClubStatusLabel(club),
    checks: [
      {
        label: 'Reputación DT',
        required: `≥ ${req.minReputation}`,
        current: `${Math.round(coach.reputation)}`,
        ok: repOk,
      },
      {
        label: 'Títulos',
        required: `≥ ${req.minTitles}`,
        current: `${coach.titles}`,
        ok: titlesOk,
      },
      {
        label: 'Experiencia',
        required: `≥ ${req.minExperienceYears} ${req.minExperienceYears === 1 ? 'año' : 'años'}`,
        current: `${coach.experienceYears} ${coach.experienceYears === 1 ? 'año' : 'años'}`,
        ok: expOk,
      },
      {
        label: 'Licencia',
        required: `Nivel ${req.licenseLevel}/5`,
        current: `Nivel ${coach.licenseLevel}/5`,
        ok: licOk,
      },
      {
        label: 'Estilo preferido',
        required: getStyleLabel(req.preferredStyle),
        current: getStyleLabel(coach.style),
        ok: styleMatch,
      },
    ],
  };
}
