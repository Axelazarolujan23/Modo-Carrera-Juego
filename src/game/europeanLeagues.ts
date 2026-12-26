/**
 * Base de datos y motor de ligas europeas (temporada 2026) + competiciones UEFA:
 * - 7 países x 2 divisiones = 14 ligas europeas (España, Inglaterra, Italia, Francia,
 *   Alemania, Portugal y Países Bajos).
 * - Reparto real de cupos UEFA (Champions League, Europa League, Conference League)
 *   incluyendo:
 *   • Corrimiento por campeón de Copa Nacional ya clasificado arriba
 *   • Plazas por Rendimiento Europeo (EPS: +1 UCL directo a los 2 mejores coeficientes)
 *   • Campeón continental vigente (+1 plaza extra directa a UCL)
 * - Simulación en vivo de las 14 tablas + Fase de Liga de Champions, Europa y Conference.
 */

import { DivisionLevel, EuropeanCountry, UefaTournament } from './types';

export interface EuroClub {
  id: string;
  name: string;
  city: string;
  overall: number;
  budgetEur: number; // presupuesto anual en Euros (€)
}

export interface EuroLeagueDef {
  id: string;
  country: EuropeanCountry;
  countryName: string;
  uefaRank: number;
  division: DivisionLevel;
  name: string;
  cupName: string;
  cupNote?: string;
  promoCount: number;
  relegCount: number;
  clubs: EuroClub[];
}

export interface EuroLeagueRow {
  clubId: string;
  name: string;
  overall: number;
  budgetEur: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface UefaTableRow {
  clubId: string;
  name: string;
  country: EuropeanCountry | 'OE';
  countryLabel?: string;
  overall: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface UefaQuotaModifiers {
  cupShift: boolean;          // campeón de Copa nacional ya clasificado en UCL/arriba
  epsBonus: boolean;          // +1 plaza directa UCL por coeficiente anual (top 2 países)
  titleHolderExtra: boolean;  // campeón continental vigente fuera de plazas de liga
}

export interface UefaBaseQuotas {
  rank: number;
  uclDirect: number;
  uclQualifying: number; // 3.ª ronda previa
  uelDirect: number;     // directo fase liga
  uelQualifying: number; // 2.ª ronda previa
  ueclPlayoff: number;   // play-off / 2.ª previa
  ueclLabel: string;
  cupLabel: string;
}

export const EUROPEAN_COUNTRIES: EuropeanCountry[] = ['ES', 'EN', 'IT', 'FR', 'DE', 'PT', 'NL'];

export const EURO_COUNTRY_META: Record<
  EuropeanCountry,
  { name: string; uefaRank: number; cupName: string; cupNote?: string }
> = {
  EN: {
    name: 'Inglaterra',
    uefaRank: 1,
    cupName: 'FA Cup',
    cupNote: 'El cupo de Conference League pertenece originalmente a la Copa de la Liga (EFL Cup), aunque suele correr hacia la Premier.',
  },
  IT: { name: 'Italia', uefaRank: 2, cupName: 'Coppa Italia' },
  ES: { name: 'España', uefaRank: 3, cupName: 'Copa del Rey' },
  DE: { name: 'Alemania', uefaRank: 4, cupName: 'DFB-Pokal' },
  FR: { name: 'Francia', uefaRank: 5, cupName: 'Coupe de France' },
  PT: { name: 'Portugal', uefaRank: 6, cupName: 'Taça de Portugal' },
  NL: { name: 'Países Bajos', uefaRank: 7, cupName: 'KNVB Beker' },
};

export const DEFAULT_EPS_COUNTRIES: EuropeanCountry[] = ['EN', 'ES'];

export function getUefaBaseQuotas(country: EuropeanCountry): UefaBaseQuotas {
  if (country === 'EN' || country === 'IT' || country === 'ES' || country === 'DE') {
    return {
      rank: EURO_COUNTRY_META[country].uefaRank,
      uclDirect: 4,
      uclQualifying: 0,
      uelDirect: 1,
      uelQualifying: 0,
      ueclPlayoff: 1,
      ueclLabel: 'UECL Play-off',
      cupLabel: EURO_COUNTRY_META[country].cupName,
    };
  }
  if (country === 'FR') {
    return {
      rank: 5,
      uclDirect: 3,
      uclQualifying: 1,
      uelDirect: 1,
      uelQualifying: 0,
      ueclPlayoff: 1,
      ueclLabel: 'UECL Play-off',
      cupLabel: 'Coupe de France',
    };
  }
  if (country === 'PT') {
    return {
      rank: 6,
      uclDirect: 2,
      uclQualifying: 1,
      uelDirect: 0,
      uelQualifying: 1,
      ueclPlayoff: 1,
      ueclLabel: 'UECL 2ª Prev.',
      cupLabel: 'Taça de Portugal',
    };
  }
  // Países Bajos (7.º puesto)
  return {
    rank: 7,
    uclDirect: 1,
    uclQualifying: 1,
    uelDirect: 0,
    uelQualifying: 1,
    ueclPlayoff: 1,
    ueclLabel: 'UECL 2ª Prev.',
    cupLabel: 'KNVB Beker',
  };
}

export interface EuroQualificationSpot {
  kind: 'ucl_direct' | 'ucl_prev' | 'uel_direct' | 'uel_prev' | 'uecl' | 'ascenso' | 'playoff' | 'descenso' | 'none';
  label: string;
  textClass: string;
  borderClass: string;
}

/**
 * Calcula el cupo exacto UEFA de cada posición en la tabla, aplicando:
 * - Ranking oficial (Top 4, Francia 5.º, Portugal 6.º, Países Bajos 7.º)
 * - Corrimiento por Copa nacional
 * - Plazas EPS (+1 UCL directo)
 * - Plaza extra por campeón continental vigente
 * - En 2ª División: 1.º y 2.º ascenso directo; 3.º al 6.º Play-off (semis y final).
 */
export function getEuropeanQualificationSpot(
  position1Indexed: number,
  league: EuroLeagueDef,
  totalTeams: number,
  mods: UefaQuotaModifiers
): EuroQualificationSpot {
  if (league.division === 2) {
    if (position1Indexed === 1) {
      return {
        kind: 'ascenso',
        label: 'Campeón · Asciende',
        textClass: 'text-[#34D399]',
        borderClass: 'border-l-2 border-l-[#10B981]',
      };
    }
    if (position1Indexed === 2) {
      return {
        kind: 'ascenso',
        label: 'Ascenso directo',
        textClass: 'text-[#34D399]',
        borderClass: 'border-l-2 border-l-[#10B981]',
      };
    }
    if (position1Indexed >= 3 && position1Indexed <= 6) {
      return {
        kind: 'playoff',
        label: 'Play-off ascenso',
        textClass: 'text-[#FBBF24]',
        borderClass: 'border-l-2 border-l-[#F59E0B]',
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

  const base = getUefaBaseQuotas(league.country);
  let cursor = 0;

  // 1) Champions League (directo) + EPS (+1)
  const uclDirectCount = base.uclDirect + (mods.epsBonus ? 1 : 0);
  if (position1Indexed <= cursor + uclDirectCount) {
    const isEps = mods.epsBonus && position1Indexed === cursor + uclDirectCount;
    return {
      kind: 'ucl_direct',
      label: isEps ? 'UCL (EPS)' : 'Champions',
      textClass: 'text-[#60A5FA]',
      borderClass: 'border-l-2 border-l-[#3B82F6]',
    };
  }
  cursor += uclDirectCount;

  // 2) Champions League (3.ª ronda previa — Francia, Portugal, Países Bajos)
  if (base.uclQualifying > 0) {
    if (position1Indexed <= cursor + base.uclQualifying) {
      return {
        kind: 'ucl_prev',
        label: 'UCL 3ª Prev.',
        textClass: 'text-[#93C5FD]',
        borderClass: 'border-l-2 border-l-[#60A5FA]/80',
      };
    }
    cursor += base.uclQualifying;
  }

  // 3) Europa League (directo) — si hay corrimiento de copa, suma 1 plaza directa!
  const uelDirectCount = base.uelDirect + (mods.cupShift ? 1 : 0);
  if (uelDirectCount > 0) {
    if (position1Indexed <= cursor + uelDirectCount) {
      return {
        kind: 'uel_direct',
        label: 'Europa League',
        textClass: 'text-[#FB923C]',
        borderClass: 'border-l-2 border-l-[#F97316]',
      };
    }
    cursor += uelDirectCount;
  }

  // 4) Europa League (2.ª ronda previa — Portugal y Países Bajos)
  if (base.uelQualifying > 0) {
    if (position1Indexed <= cursor + base.uelQualifying) {
      return {
        kind: 'uel_prev',
        label: 'UEL 2ª Prev.',
        textClass: 'text-[#FDBA74]',
        borderClass: 'border-l-2 border-l-[#FB923C]/80',
      };
    }
    cursor += base.uelQualifying;
  }

  // 5) Conference League (play-off o 2.ª ronda previa)
  if (position1Indexed <= cursor + base.ueclPlayoff) {
    return {
      kind: 'uecl',
      label: base.ueclLabel,
      textClass: 'text-[#34D399]',
      borderClass: 'border-l-2 border-l-[#10B981]',
    };
  }
  cursor += base.ueclPlayoff;

  // 6) Campeón continental vigente fuera de plazas domésticas (ilustrativo en siguiente puesto)
  if (mods.titleHolderExtra && position1Indexed === cursor + 1) {
    return {
      kind: 'ucl_direct',
      label: 'UCL (Campeón)',
      textClass: 'text-[#C084FC]',
      borderClass: 'border-l-2 border-l-[#A855F7]',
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

function slug(v: string): string {
  return v
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function expandEuro(
  prefix: string,
  division: DivisionLevel,
  rows: Array<[string, string, number, number?]>
): EuroClub[] {
  return rows.map(([name, city, overall, budgetOverride]) => {
    const autoBudget =
      division === 1
        ? Math.round((Math.pow(Math.max(overall - 68, 4), 2.55) * 145_000) / 1_000_000) * 1_000_000
        : Math.round((Math.pow(Math.max(overall - 58, 3), 2.2) * 35_000) / 500_000) * 500_000;
    return {
      id: `eu-${prefix}-${slug(name)}`,
      name,
      city,
      overall,
      budgetEur: budgetOverride ?? Math.max(division === 1 ? 8_000_000 : 1_800_000, autoBudget),
    };
  });
}

export const EUROPEAN_LEAGUES: EuroLeagueDef[] = [
  // ===================== ESPAÑA (3.º UEFA) =====================
  {
    id: 'ES-1',
    country: 'ES',
    countryName: 'España',
    uefaRank: 3,
    division: 1,
    name: 'LaLiga EA Sports',
    cupName: 'Copa del Rey',
    promoCount: 0,
    relegCount: 3,
    clubs: expandEuro('es1', 1, [
      ['Real Madrid', 'Madrid', 91, 220_000_000],
      ['FC Barcelona', 'Barcelona', 90, 175_000_000],
      ['Atlético de Madrid', 'Madrid', 86, 120_000_000],
      ['Athletic Club', 'Bilbao', 82, 58_000_000],
      ['Villarreal CF', 'Villarreal', 82, 62_000_000],
      ['Real Sociedad', 'San Sebastián', 81, 56_000_000],
      ['Real Betis', 'Sevilla', 81, 50_000_000],
      ['Girona FC', 'Girona', 79, 44_000_000],
      ['Sevilla FC', 'Sevilla', 78, 38_000_000],
      ['Valencia CF', 'Valencia', 77, 32_000_000],
      ['Celta de Vigo', 'Vigo', 77, 29_000_000],
      ['Osasuna', 'Pamplona', 76, 26_000_000],
      ['RCD Mallorca', 'Palma', 76, 25_000_000],
      ['Rayo Vallecano', 'Madrid', 75, 22_000_000],
      ['Getafe CF', 'Getafe', 75, 23_000_000],
      ['RCD Espanyol', 'Barcelona', 74, 21_000_000],
      ['Deportivo Alavés', 'Vitoria', 74, 20_000_000],
      ['Elche CF', 'Elche', 73, 17_000_000],
      ['Levante UD', 'Valencia', 73, 18_000_000],
      ['Real Oviedo', 'Oviedo', 72, 16_000_000],
    ]),
  },
  {
    id: 'ES-2',
    country: 'ES',
    countryName: 'España',
    uefaRank: 3,
    division: 2,
    name: 'LaLiga Hypermotion',
    cupName: 'Copa del Rey',
    promoCount: 3,
    relegCount: 4,
    clubs: expandEuro('es2', 2, [
      ['UD Las Palmas', 'Las Palmas', 73],
      ['Real Valladolid', 'Valladolid', 72],
      ['CD Leganés', 'Leganés', 72],
      ['Granada CF', 'Granada', 72],
      ['UD Almería', 'Almería', 72],
      ['Racing de Santander', 'Santander', 71],
      ['Real Zaragoza', 'Zaragoza', 71],
      ['Sporting de Gijón', 'Gijón', 70],
      ['Cádiz CF', 'Cádiz', 71],
      ['SD Eibar', 'Éibar', 70],
      ['Deportivo de La Coruña', 'A Coruña', 70],
      ['Málaga CF', 'Málaga', 70],
      ['CD Mirandés', 'Miranda de Ebro', 69],
      ['SD Huesca', 'Huesca', 69],
      ['Burgos CF', 'Burgos', 69],
      ['Albacete BP', 'Albacete', 68],
      ['CD Castellón', 'Castellón', 68],
      ['Córdoba CF', 'Córdoba', 68],
      ['Real Sociedad B', 'San Sebastián', 67],
      ['FC Andorra', 'Andorra', 67],
      ['Cultural Leonesa', 'León', 66],
      ['AD Ceuta FC', 'Ceuta', 66],
    ]),
  },

  // ===================== INGLATERRA (1.º UEFA) =====================
  {
    id: 'EN-1',
    country: 'EN',
    countryName: 'Inglaterra',
    uefaRank: 1,
    division: 1,
    name: 'Premier League',
    cupName: 'FA Cup',
    cupNote: EURO_COUNTRY_META.EN.cupNote,
    promoCount: 0,
    relegCount: 3,
    clubs: expandEuro('en1', 1, [
      ['Manchester City', 'Mánchester', 91, 240_000_000],
      ['Arsenal', 'Londres', 90, 210_000_000],
      ['Liverpool', 'Liverpool', 90, 195_000_000],
      ['Chelsea', 'Londres', 86, 185_000_000],
      ['Newcastle United', 'Newcastle', 84, 130_000_000],
      ['Aston Villa', 'Birmingham', 84, 125_000_000],
      ['Tottenham Hotspur', 'Londres', 84, 145_000_000],
      ['Manchester United', 'Mánchester', 83, 165_000_000],
      ['Brighton', 'Brighton', 81, 92_000_000],
      ['Nottingham Forest', 'Nottingham', 80, 78_000_000],
      ['West Ham United', 'Londres', 80, 88_000_000],
      ['Crystal Palace', 'Londres', 79, 70_000_000],
      ['Fulham', 'Londres', 79, 68_000_000],
      ['Brentford', 'Londres', 79, 64_000_000],
      ['Bournemouth', 'Bournemouth', 79, 66_000_000],
      ['Everton', 'Liverpool', 78, 60_000_000],
      ['Wolverhampton', 'Wolverhampton', 78, 62_000_000],
      ['Leeds United', 'Leeds', 76, 54_000_000],
      ['Burnley', 'Burnley', 75, 48_000_000],
      ['Sunderland', 'Sunderland', 75, 46_000_000],
    ]),
  },
  {
    id: 'EN-2',
    country: 'EN',
    countryName: 'Inglaterra',
    uefaRank: 1,
    division: 2,
    name: 'EFL Championship',
    cupName: 'FA Cup',
    promoCount: 3,
    relegCount: 3,
    clubs: expandEuro('en2', 2, [
      ['Leicester City', 'Leicester', 76],
      ['Ipswich Town', 'Ipswich', 75],
      ['Southampton', 'Southampton', 75],
      ['Sheffield United', 'Sheffield', 75],
      ['Coventry City', 'Coventry', 73],
      ['Middlesbrough', 'Middlesbrough', 73],
      ['West Bromwich', 'West Bromwich', 73],
      ['Norwich City', 'Norwich', 72],
      ['Watford', 'Watford', 72],
      ['Bristol City', 'Bristol', 72],
      ['Millwall', 'Londres', 71],
      ['Blackburn Rovers', 'Blackburn', 71],
      ['Swansea City', 'Swansea', 71],
      ['Stoke City', 'Stoke', 71],
      ['Queens Park Rangers', 'Londres', 70],
      ['Hull City', 'Hull', 70],
      ['Preston North End', 'Preston', 70],
      ['Derby County', 'Derby', 70],
      ['Sheffield Wednesday', 'Sheffield', 70],
      ['Portsmouth', 'Portsmouth', 69],
      ['Oxford United', 'Oxford', 68],
      ['Birmingham City', 'Birmingham', 71],
      ['Wrexham', 'Wrexham', 69],
      ['Charlton Athletic', 'Londres', 68],
    ]),
  },

  // ===================== ITALIA (2.º UEFA) =====================
  {
    id: 'IT-1',
    country: 'IT',
    countryName: 'Italia',
    uefaRank: 2,
    division: 1,
    name: 'Serie A Enilive',
    cupName: 'Coppa Italia',
    promoCount: 0,
    relegCount: 3,
    clubs: expandEuro('it1', 1, [
      ['Inter de Milán', 'Milán', 88, 125_000_000],
      ['SSC Napoli', 'Nápoles', 86, 110_000_000],
      ['Atalanta', 'Bérgamo', 85, 88_000_000],
      ['Juventus', 'Turín', 85, 130_000_000],
      ['AC Milan', 'Milán', 84, 112_000_000],
      ['AS Roma', 'Roma', 82, 76_000_000],
      ['SS Lazio', 'Roma', 82, 68_000_000],
      ['ACF Fiorentina', 'Florencia', 81, 62_000_000],
      ['Bologna', 'Bolonia', 80, 56_000_000],
      ['Torino', 'Turín', 78, 40_000_000],
      ['Como 1907', 'Como', 78, 52_000_000],
      ['Udinese', 'Udine', 76, 30_000_000],
      ['Genoa', 'Génova', 76, 28_000_000],
      ['Cagliari', 'Cagliari', 75, 25_000_000],
      ['Parma', 'Parma', 75, 28_000_000],
      ['Hellas Verona', 'Verona', 74, 22_000_000],
      ['US Lecce', 'Lecce', 74, 20_000_000],
      ['Sassuolo', 'Sassuolo', 75, 28_000_000],
      ['Pisa SC', 'Pisa', 73, 18_000_000],
      ['Cremonese', 'Cremona', 73, 18_000_000],
    ]),
  },
  {
    id: 'IT-2',
    country: 'IT',
    countryName: 'Italia',
    uefaRank: 2,
    division: 2,
    name: 'Serie BKT',
    cupName: 'Coppa Italia',
    promoCount: 3,
    relegCount: 4,
    clubs: expandEuro('it2', 2, [
      ['Empoli', 'Empoli', 73],
      ['Venezia', 'Venecia', 72],
      ['AC Monza', 'Monza', 73],
      ['Spezia', 'La Spezia', 72],
      ['Palermo', 'Palermo', 72],
      ['Sampdoria', 'Génova', 71],
      ['Bari', 'Bari', 70],
      ['Catanzaro', 'Catanzaro', 70],
      ['Juve Stabia', 'Castellammare', 69],
      ['Cesena', 'Cesena', 69],
      ['Modena', 'Módena', 69],
      ['Brescia', 'Brescia', 69],
      ['Frosinone', 'Frosinone', 70],
      ['Sudtirol', 'Bolzano', 68],
      ['Reggiana', 'Reggio Emilia', 68],
      ['Mantova', 'Mantua', 68],
      ['Carrarese', 'Carrara', 67],
      ['Padova', 'Padua', 67],
      ['Avellino', 'Avellino', 67],
      ['Virtus Entella', 'Chiavari', 66],
    ]),
  },

  // ===================== FRANCIA (5.º UEFA) =====================
  {
    id: 'FR-1',
    country: 'FR',
    countryName: 'Francia',
    uefaRank: 5,
    division: 1,
    name: "Ligue 1 McDonald's",
    cupName: 'Coupe de France',
    promoCount: 0,
    relegCount: 3,
    clubs: expandEuro('fr1', 1, [
      ['Paris Saint-Germain', 'París', 90, 230_000_000],
      ['AS Monaco', 'Mónaco', 83, 88_000_000],
      ['Olympique de Marsella', 'Marsella', 83, 82_000_000],
      ['Lille OSC', 'Lille', 81, 62_000_000],
      ['Olympique de Lyon', 'Lyon', 81, 64_000_000],
      ['OGC Nice', 'Niza', 80, 56_000_000],
      ['RC Lens', 'Lens', 79, 48_000_000],
      ['Stade Rennais', 'Rennes', 79, 54_000_000],
      ['RC Estrasburgo', 'Estrasburgo', 78, 46_000_000],
      ['Stade Brestois', 'Brest', 77, 34_000_000],
      ['Toulouse FC', 'Toulouse', 76, 32_000_000],
      ['FC Nantes', 'Nantes', 75, 28_000_000],
      ['AJ Auxerre', 'Auxerre', 74, 24_000_000],
      ['Angers SCO', 'Angers', 73, 20_000_000],
      ['Le Havre AC', 'Le Havre', 73, 20_000_000],
      ['FC Lorient', 'Lorient', 74, 24_000_000],
      ['Paris FC', 'París', 74, 38_000_000],
      ['FC Metz', 'Metz', 73, 22_000_000],
    ]),
  },
  {
    id: 'FR-2',
    country: 'FR',
    countryName: 'Francia',
    uefaRank: 5,
    division: 2,
    name: 'Ligue 2 BKT',
    cupName: 'Coupe de France',
    promoCount: 3,
    relegCount: 3,
    clubs: expandEuro('fr2', 2, [
      ['Stade de Reims', 'Reims', 73],
      ['AS Saint-Étienne', 'Saint-Étienne', 72],
      ['Montpellier HSC', 'Montpellier', 72],
      ['USL Dunkerque', 'Dunkerque', 69],
      ['EA Guingamp', 'Guingamp', 69],
      ['FC Annecy', 'Annecy', 68],
      ['Stade Lavallois', 'Laval', 68],
      ['SC Bastia', 'Bastia', 68],
      ['Amiens SC', 'Amiens', 68],
      ['Pau FC', 'Pau', 67],
      ['Grenoble Foot', 'Grenoble', 67],
      ['ESTAC Troyes', 'Troyes', 68],
      ['Red Star FC', 'París', 67],
      ['Clermont Foot', 'Clermont', 68],
      ['Rodez AF', 'Rodez', 67],
      ['AS Nancy', 'Nancy', 67],
      ['Le Mans FC', 'Le Mans', 66],
      ['US Boulogne', 'Boulogne', 65],
    ]),
  },

  // ===================== ALEMANIA (4.º UEFA) =====================
  {
    id: 'DE-1',
    country: 'DE',
    countryName: 'Alemania',
    uefaRank: 4,
    division: 1,
    name: 'Bundesliga',
    cupName: 'DFB-Pokal',
    promoCount: 0,
    relegCount: 3,
    clubs: expandEuro('de1', 1, [
      ['Bayern Múnich', 'Múnich', 90, 215_000_000],
      ['Bayer Leverkusen', 'Leverkusen', 87, 130_000_000],
      ['Borussia Dortmund', 'Dortmund', 85, 118_000_000],
      ['RB Leipzig', 'Leipzig', 84, 110_000_000],
      ['Eintracht Frankfurt', 'Fráncfort', 82, 74_000_000],
      ['VfB Stuttgart', 'Stuttgart', 82, 70_000_000],
      ['SC Freiburg', 'Friburgo', 80, 50_000_000],
      ['VfL Wolfsburg', 'Wolfsburgo', 79, 54_000_000],
      ['Borussia Mönchengladbach', 'Mönchengladbach', 78, 44_000_000],
      ['FSV Mainz 05', 'Maguncia', 79, 42_000_000],
      ['Werder Bremen', 'Bremen', 78, 38_000_000],
      ['FC Augsburg', 'Augsburgo', 77, 34_000_000],
      ['TSG Hoffenheim', 'Sinsheim', 77, 42_000_000],
      ['Union Berlin', 'Berlín', 76, 34_000_000],
      ['FC St. Pauli', 'Hamburgo', 74, 24_000_000],
      ['1. FC Heidenheim', 'Heidenheim', 75, 26_000_000],
      ['1. FC Köln', 'Colonia', 76, 36_000_000],
      ['Hamburger SV', 'Hamburgo', 76, 38_000_000],
    ]),
  },
  {
    id: 'DE-2',
    country: 'DE',
    countryName: 'Alemania',
    uefaRank: 4,
    division: 2,
    name: '2. Bundesliga',
    cupName: 'DFB-Pokal',
    promoCount: 3,
    relegCount: 3,
    clubs: expandEuro('de2', 2, [
      ['VfL Bochum', 'Bochum', 73],
      ['Holstein Kiel', 'Kiel', 72],
      ['Fortuna Düsseldorf', 'Düsseldorf', 72],
      ['Hannover 96', 'Hannover', 72],
      ['Hertha BSC', 'Berlín', 72],
      ['1. FC Kaiserslautern', 'Kaiserslautern', 71],
      ['SC Paderborn', 'Paderborn', 71],
      ['1. FC Magdeburg', 'Magdeburgo', 71],
      ['Karlsruher SC', 'Karlsruhe', 70],
      ['1. FC Nürnberg', 'Núremberg', 70],
      ['Schalke 04', 'Gelsenkirchen', 71],
      ['SV Elversberg', 'Spiesen', 70],
      ['SV Darmstadt 98', 'Darmstadt', 70],
      ['Greuther Fürth', 'Fürth', 69],
      ['Eintracht Braunschweig', 'Brunswick', 68],
      ['Preußen Münster', 'Münster', 67],
      ['Arminia Bielefeld', 'Bielefeld', 68],
      ['Dynamo Dresden', 'Dresde', 68],
    ]),
  },

  // ===================== PORTUGAL (6.º UEFA) =====================
  {
    id: 'PT-1',
    country: 'PT',
    countryName: 'Portugal',
    uefaRank: 6,
    division: 1,
    name: 'Primeira Liga',
    cupName: 'Taça de Portugal',
    promoCount: 0,
    relegCount: 3,
    clubs: expandEuro('pt1', 1, [
      ['Sporting CP', 'Lisboa', 83, 72_000_000],
      ['SL Benfica', 'Lisboa', 83, 84_000_000],
      ['FC Porto', 'Oporto', 82, 74_000_000],
      ['SC Braga', 'Braga', 78, 38_000_000],
      ['Vitória SC', 'Guimarães', 75, 22_000_000],
      ['CD Santa Clara', 'Ponta Delgada', 73, 14_000_000],
      ['FC Famalicão', 'Famalicão', 73, 15_000_000],
      ['Casa Pia AC', 'Lisboa', 72, 12_000_000],
      ['Moreirense FC', 'Moreira de Cónegos', 72, 11_000_000],
      ['Estoril Praia', 'Estoril', 72, 12_000_000],
      ['Rio Ave FC', 'Vila do Conde', 71, 11_000_000],
      ['Gil Vicente', 'Barcelos', 71, 10_000_000],
      ['FC Arouca', 'Arouca', 71, 10_000_000],
      ['CD Nacional', 'Funchal', 70, 9_000_000],
      ['Estrela da Amadora', 'Amadora', 70, 9_000_000],
      ['AVS Futebol', 'Vila das Aves', 69, 8_500_000],
      ['CD Tondela', 'Tondela', 69, 8_000_000],
      ['FC Alverca', 'Alverca', 69, 8_500_000],
    ]),
  },
  {
    id: 'PT-2',
    country: 'PT',
    countryName: 'Portugal',
    uefaRank: 6,
    division: 2,
    name: 'Liga Portugal 2',
    cupName: 'Taça de Portugal',
    promoCount: 3,
    relegCount: 3,
    clubs: expandEuro('pt2', 2, [
      ['FC Vizela', 'Vizela', 69],
      ['GD Chaves', 'Chaves', 69],
      ['Boavista FC', 'Oporto', 69],
      ['SC Farense', 'Faro', 69],
      ['SCU Torreense', 'Torres Vedras', 67],
      ['Benfica B', 'Lisboa', 68],
      ['FC Porto B', 'Oporto', 67],
      ['CD Feirense', 'Santa Maria', 67],
      ['Marítimo', 'Funchal', 68],
      ['Académico de Viseu', 'Viseu', 67],
      ['Leixões SC', 'Matosinhos', 66],
      ['UD Leiria', 'Leiria', 67],
      ['FC Penafiel', 'Penafiel', 66],
      ['Paços de Ferreira', 'Paços', 67],
      ['Portimonense', 'Portimão', 67],
      ['FC Felgueiras', 'Felgueiras', 65],
      ['Lusitânia Lourosa', 'Lourosa', 65],
      ['Sporting CP B', 'Lisboa', 66],
    ]),
  },

  // ===================== PAÍSES BAJOS (7.º UEFA) =====================
  {
    id: 'NL-1',
    country: 'NL',
    countryName: 'Países Bajos',
    uefaRank: 7,
    division: 1,
    name: 'Eredivisie',
    cupName: 'KNVB Beker',
    promoCount: 0,
    relegCount: 3,
    clubs: expandEuro('nl1', 1, [
      ['PSV Eindhoven', 'Eindhoven', 82, 68_000_000],
      ['AFC Ajax', 'Ámsterdam', 82, 76_000_000],
      ['Feyenoord', 'Róterdam', 81, 62_000_000],
      ['AZ Alkmaar', 'Alkmaar', 78, 38_000_000],
      ['FC Twente', 'Enschede', 77, 32_000_000],
      ['FC Utrecht', 'Utrecht', 76, 26_000_000],
      ['Go Ahead Eagles', 'Deventer', 73, 14_000_000],
      ['SC Heerenveen', 'Heerenveen', 73, 16_000_000],
      ['NEC Nijmegen', 'Nimega', 73, 15_000_000],
      ['Sparta Rotterdam', 'Róterdam', 72, 13_000_000],
      ['FC Groningen', 'Groninga', 72, 14_000_000],
      ['Fortuna Sittard', 'Sittard', 71, 11_000_000],
      ['PEC Zwolle', 'Zwolle', 71, 11_000_000],
      ['Heracles Almelo', 'Almelo', 70, 10_000_000],
      ['NAC Breda', 'Breda', 70, 10_500_000],
      ['FC Volendam', 'Volendam', 69, 9_000_000],
      ['Excelsior', 'Róterdam', 69, 9_000_000],
      ['Telstar', 'Velsen', 68, 8_000_000],
    ]),
  },
  {
    id: 'NL-2',
    country: 'NL',
    countryName: 'Países Bajos',
    uefaRank: 7,
    division: 2,
    name: 'Eerste Divisie',
    cupName: 'KNVB Beker',
    promoCount: 2,
    relegCount: 0,
    clubs: expandEuro('nl2', 2, [
      ['Willem II', 'Tilburgo', 70],
      ['RKC Waalwijk', 'Waalwijk', 69],
      ['Almere City', 'Almere', 69],
      ['SC Cambuur', 'Leeuwarden', 68],
      ['ADO Den Haag', 'La Haya', 68],
      ['FC Dordrecht', 'Dordrecht', 67],
      ['De Graafschap', 'Doetinchem', 67],
      ['FC Den Bosch', 'Bolduque', 66],
      ['FC Emmen', 'Emmen', 67],
      ['Roda JC', 'Kerkrade', 67],
      ['VVV-Venlo', 'Venlo', 66],
      ['MVV Maastricht', 'Maastricht', 65],
      ['Helmond Sport', 'Helmond', 65],
      ['FC Eindhoven', 'Eindhoven', 66],
      ['TOP Oss', 'Oss', 64],
      ['Vitesse', 'Arnhem', 66],
      ['Jong Ajax', 'Ámsterdam', 66],
      ['Jong PSV', 'Eindhoven', 65],
      ['Jong AZ', 'Alkmaar', 65],
      ['Jong FC Utrecht', 'Utrecht', 64],
    ]),
  },
];

export const TOTAL_EUROPEAN_CLUBS = EUROPEAN_LEAGUES.reduce((s, l) => s + l.clubs.length, 0);

export function getEuroLeague(country: EuropeanCountry, division: DivisionLevel): EuroLeagueDef {
  return (
    EUROPEAN_LEAGUES.find((l) => l.country === country && l.division === division) ||
    EUROPEAN_LEAGUES[0]
  );
}

function sortEuroRows(rows: EuroLeagueRow[]): EuroLeagueRow[] {
  return [...rows].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return b.overall - a.overall;
  });
}

function sortUefaRows(rows: UefaTableRow[]): UefaTableRow[] {
  return [...rows].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return b.overall - a.overall;
  });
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

export function buildEuropeanStandings(): Record<string, EuroLeagueRow[]> {
  const out: Record<string, EuroLeagueRow[]> = {};
  for (const league of EUROPEAN_LEAGUES) {
    out[league.id] = sortEuroRows(
      league.clubs.map((c) => ({
        clubId: c.id,
        name: c.name,
        overall: c.overall,
        budgetEur: c.budgetEur,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        points: 0,
      }))
    );
  }
  return out;
}

export function simulateEuropeanMatchday(
  standings: Record<string, EuroLeagueRow[]>
): Record<string, EuroLeagueRow[]> {
  const next: Record<string, EuroLeagueRow[]> = {};
  for (const league of EUROPEAN_LEAGUES) {
    const rows = standings[league.id] || [];
    const shuffled = [...rows].sort(() => Math.random() - 0.5);
    const delta = new Map<string, { gf: number; ga: number }>();
    for (let i = 0; i + 1 < shuffled.length; i += 2) {
      const a = shuffled[i];
      const b = shuffled[i + 1];
      const diff = a.overall - b.overall;
      const gA = sampleGoals(1.42 * Math.exp(diff * 0.068));
      const gB = sampleGoals(1.16 * Math.exp(-diff * 0.068));
      delta.set(a.clubId, { gf: gA, ga: gB });
      delta.set(b.clubId, { gf: gB, ga: gA });
    }
    next[league.id] = sortEuroRows(
      rows.map((r) => {
        const d = delta.get(r.clubId);
        if (!d) return r;
        const won = d.gf > d.ga ? 1 : 0;
        const drawn = d.gf === d.ga ? 1 : 0;
        const lost = d.gf < d.ga ? 1 : 0;
        return {
          ...r,
          played: r.played + 1,
          won: r.won + won,
          drawn: r.drawn + drawn,
          lost: r.lost + lost,
          gf: r.gf + d.gf,
          ga: r.ga + d.ga,
          points: r.points + won * 3 + drawn,
        };
      })
    );
  }
  return next;
}

// Clubes de otras federaciones UEFA (campeones y clasificados vía previa)
// para completar EXACTAMENTE los 36 equipos de cada Fase de Liga UEFA 2026/27.
const REST_OF_EUROPE_UCL: Array<[string, string, number]> = [
  ['Club Brugge', 'Bélgica', 79],
  ['Celtic FC', 'Escocia', 78],
  ['Galatasaray', 'Turquía', 80],
  ['Fenerbahçe', 'Turquía', 79],
  ['Red Bull Salzburg', 'Austria', 77],
  ['Shakhtar Donetsk', 'Ucrania', 77],
  ['Olympiacos', 'Grecia', 78],
  ['Slavia Praga', 'Rep. Checa', 77],
  ['FC Copenhague', 'Dinamarca', 76],
  ['Dinamo Zagreb', 'Croacia', 75],
  ['Young Boys', 'Suiza', 74],
  ['Crvena Zvezda', 'Serbia', 75],
  ['Bodø/Glimt', 'Noruega', 76],
  ['Sturm Graz', 'Austria', 74],
  ['Union Saint-Gilloise', 'Bélgica', 77],
  ['Sparta Praga', 'Rep. Checa', 75],
];

const REST_OF_EUROPE_UEL: Array<[string, string, number]> = [
  ['Rangers FC', 'Escocia', 76],
  ['PAOK', 'Grecia', 75],
  ['Panathinaikos', 'Grecia', 74],
  ['Anderlecht', 'Bélgica', 75],
  ['KRC Genk', 'Bélgica', 75],
  ['Beşiktaş', 'Turquía', 76],
  ['Trabzonspor', 'Turquía', 74],
  ['Dynamo Kyiv', 'Ucrania', 74],
  ['Viktoria Plzeň', 'Rep. Checa', 74],
  ['Ferencváros', 'Hungría', 73],
  ['Malmö FF', 'Suecia', 72],
  ['FC Midtjylland', 'Dinamarca', 74],
  ['Qarabağ FK', 'Azerbaiyán', 73],
  ['FCSB', 'Rumanía', 72],
  ['Ludogorets', 'Bulgaria', 72],
  ['FC Basel', 'Suiza', 74],
  ['LASK Linz', 'Austria', 72],
  ['Rapid Viena', 'Austria', 72],
  ['Slovan Bratislava', 'Eslovaquia', 71],
  ['Maccabi Tel Aviv', 'Israel', 72],
  ['Hajduk Split', 'Croacia', 72],
  ['Legia Varsovia', 'Polonia', 72],
  ['Partizan Belgrado', 'Serbia', 71],
  ['AEK Atenas', 'Grecia', 74],
  ['Brøndby IF', 'Dinamarca', 71],
  ['Molde FK', 'Noruega', 72],
  ['Heart of Midlothian', 'Escocia', 70],
  ['KAA Gent', 'Bélgica', 74],
];

const REST_OF_EUROPE_UECL: Array<[string, string, number]> = [
  ['Shamrock Rovers', 'Irlanda', 66],
  ['Olimpija Ljubljana', 'Eslovenia', 68],
  ['NK Celje', 'Eslovenia', 67],
  ['Jagiellonia', 'Polonia', 70],
  ['Raków Częstochowa', 'Polonia', 70],
  ['Lech Poznań', 'Polonia', 70],
  ['Servette FC', 'Suiza', 70],
  ['FC Lugano', 'Suiza', 70],
  ['Djurgårdens IF', 'Suecia', 69],
  ['Elfsborg', 'Suecia', 69],
  ['HJK Helsinki', 'Finlandia', 66],
  ['APOEL Nicosia', 'Chipre', 69],
  ['Omonoia', 'Chipre', 68],
  ['Pafos FC', 'Chipre', 69],
  ['CFR Cluj', 'Rumanía', 70],
  ['CSKA Sofía', 'Bulgaria', 68],
  ['Borac Banja Luka', 'Bosnia', 66],
  ['Rijeka', 'Croacia', 70],
  ['Cercle Brugge', 'Bélgica', 71],
  ['Royal Antwerp', 'Bélgica', 73],
  ['Başakşehir', 'Turquía', 72],
  ['Samsunspor', 'Turquía', 71],
  ['Spartak Trnava', 'Eslovaquia', 67],
  ['Baník Ostrava', 'Rep. Checa', 69],
  ['Aris Salónica', 'Grecia', 70],
  ['Aberdeen FC', 'Escocia', 69],
  ['St. Gallen', 'Suiza', 69],
  ['Astana', 'Kazajistán', 67],
  ['Sheriff Tiraspol', 'Moldavia', 68],
  ['Vikingur Reykjavík', 'Islandia', 65],
];

export const UEFA_LEAGUE_PHASE_SIZE = 36;
export const UEFA_MAX_MATCHES = 8;

function fillTo36(
  base: UefaTableRow[],
  extras: Array<[string, string, number]>,
  tag: string
): UefaTableRow[] {
  const result = [...base];
  const existing = new Set(result.map((r) => r.name.toLowerCase()));
  let idx = 0;
  while (result.length < UEFA_LEAGUE_PHASE_SIZE && idx < extras.length) {
    const [name, countryLabel, overall] = extras[idx];
    idx += 1;
    if (existing.has(name.toLowerCase())) continue;
    result.push({
      clubId: `oe-${tag}-${slug(name)}`,
      name,
      country: 'OE',
      countryLabel,
      overall,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      points: 0,
    });
  }
  return result.slice(0, UEFA_LEAGUE_PHASE_SIZE);
}

/**
 * Construye las 3 tablas UEFA 2026/27 (36 equipos exactos cada una):
 * - Aplica los cupos reales de las 7 ligas europeas (incluyendo EPS y corrimiento)
 * - Completa las plazas restantes hasta 36 con clubes de otras federaciones UEFA
 */
export function buildUefaStandings(
  euStandings: Record<string, EuroLeagueRow[]>,
  epsCountries: EuropeanCountry[] = DEFAULT_EPS_COUNTRIES
): Record<UefaTournament, UefaTableRow[]> {
  const ucl: UefaTableRow[] = [];
  const uel: UefaTableRow[] = [];
  const uecl: UefaTableRow[] = [];

  for (const country of EUROPEAN_COUNTRIES) {
    const league = getEuroLeague(country, 1);
    const table = euStandings[league.id] || [];
    const ordered = table.some((r) => r.played > 0)
      ? table
      : [...table].sort((a, b) => b.overall - a.overall);
    const q = getUefaBaseQuotas(country);
    const epsExtra = epsCountries.includes(country) ? 1 : 0;

    const uclTake = q.uclDirect + q.uclQualifying + epsExtra;
    const uelTake = q.uelDirect + q.uelQualifying;
    const ueclTake = q.ueclPlayoff;

    const toRow = (r: EuroLeagueRow): UefaTableRow => ({
      clubId: r.clubId,
      name: r.name,
      country,
      countryLabel: EURO_COUNTRY_META[country].name,
      overall: r.overall,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      points: 0,
    });

    ordered.slice(0, uclTake).forEach((r) => ucl.push(toRow(r)));
    ordered.slice(uclTake, uclTake + uelTake).forEach((r) => uel.push(toRow(r)));
    ordered.slice(uclTake + uelTake, uclTake + uelTake + ueclTake).forEach((r) => uecl.push(toRow(r)));
  }

  return {
    champions: sortUefaRows(fillTo36(ucl, REST_OF_EUROPE_UCL, 'ucl')),
    europa: sortUefaRows(fillTo36(uel, REST_OF_EUROPE_UEL, 'uel')),
    conference: sortUefaRows(fillTo36(uecl, REST_OF_EUROPE_UECL, 'uecl')),
  };
}

export function simulateUefaMatchday(
  uefa: Record<UefaTournament, UefaTableRow[]>,
  roundsToPlay = 1
): Record<UefaTournament, UefaTableRow[]> {
  const tickOnce = (rows: UefaTableRow[]): UefaTableRow[] => {
    const eligible = rows.filter((r) => r.played < UEFA_MAX_MATCHES);
    if (eligible.length < 2) return rows;
    const shuffled = [...eligible].sort(() => Math.random() - 0.5);
    const delta = new Map<string, { gf: number; ga: number }>();
    for (let i = 0; i + 1 < shuffled.length; i += 2) {
      const a = shuffled[i];
      const b = shuffled[i + 1];
      const diff = a.overall - b.overall;
      const gA = sampleGoals(1.42 * Math.exp(diff * 0.062));
      const gB = sampleGoals(1.18 * Math.exp(-diff * 0.062));
      delta.set(a.clubId, { gf: gA, ga: gB });
      delta.set(b.clubId, { gf: gB, ga: gA });
    }
    return sortUefaRows(
      rows.map((r) => {
        const d = delta.get(r.clubId);
        if (!d) return r;
        const won = d.gf > d.ga ? 1 : 0;
        const drawn = d.gf === d.ga ? 1 : 0;
        const lost = d.gf < d.ga ? 1 : 0;
        return {
          ...r,
          played: r.played + 1,
          won: r.won + won,
          drawn: r.drawn + drawn,
          lost: r.lost + lost,
          gf: r.gf + d.gf,
          ga: r.ga + d.ga,
          points: r.points + won * 3 + drawn,
        };
      })
    );
  };

  let champions = uefa.champions || [];
  let europa = uefa.europa || [];
  let conference = uefa.conference || [];
  for (let i = 0; i < roundsToPlay; i += 1) {
    champions = tickOnce(champions);
    europa = tickOnce(europa);
    conference = tickOnce(conference);
  }

  return { champions, europa, conference };
}

export interface PlayoffMatch {
  homeName: string;
  awayName: string;
  homeGoals: number;
  awayGoals: number;
  winnerName: string;
  seedLabel: string;
}

export interface PromotionPlayoffResult {
  semi1: PlayoffMatch;
  semi2: PlayoffMatch;
  final: PlayoffMatch;
  promotedClub: string;
}

function playSingleKnockout(home: EuroLeagueRow, away: EuroLeagueRow, seedLabel: string): PlayoffMatch {
  const diff = home.overall - away.overall;
  let homeGoals = sampleGoals(1.38 * Math.exp(diff * 0.065));
  let awayGoals = sampleGoals(1.12 * Math.exp(-diff * 0.065));
  // Desempate por penales si igualan
  let winnerName = homeGoals > awayGoals ? home.name : awayGoals > homeGoals ? away.name : (Math.random() < 0.55 ? home.name : away.name);
  return { homeName: home.name, awayName: away.name, homeGoals, awayGoals, winnerName, seedLabel };
}

/**
 * Simula el reducido / Play-off de ascenso de 2ª División europea:
 * Semifinales: 3.º vs 6.º y 4.º vs 5.º
 * Final: Ganador Semi 1 vs Ganador Semi 2 → Asciende a 1ª División!
 */
export function simulatePromotionPlayoff(rows: EuroLeagueRow[]): PromotionPlayoffResult | null {
  if (rows.length < 6) return null;
  const third = rows[2];
  const fourth = rows[3];
  const fifth = rows[4];
  const sixth = rows[5];

  const semi1 = playSingleKnockout(third, sixth, 'Semifinal 1 · 3.º vs 6.º');
  const semi2 = playSingleKnockout(fourth, fifth, 'Semifinal 2 · 4.º vs 5.º');

  const finalist1 = rows.find((r) => r.name === semi1.winnerName) || third;
  const finalist2 = rows.find((r) => r.name === semi2.winnerName) || fourth;
  const final = playSingleKnockout(finalist1, finalist2, 'Final por el ascenso');

  return {
    semi1,
    semi2,
    final,
    promotedClub: final.winnerName,
  };
}

export function getUefaTournamentLabel(t: UefaTournament): string {
  if (t === 'champions') return 'UEFA Champions League';
  if (t === 'europa') return 'UEFA Europa League';
  return 'UEFA Conference League';
}
