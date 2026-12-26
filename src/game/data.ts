import { LEAGUES, getLeagueByCountryAndDivision } from './leagues';
import {
  DivisionLevel,
  LeagueClub,
  LeagueRow,
  LedgerEntry,
  MarketPlayer,
  Player,
  Position,
  RivalClub,
  SouthAmericanCountry,
} from './types';
import { calculatePlayerValuations } from './valuation';

export const DEFAULT_COUNTRY: SouthAmericanCountry = 'AR';
export const DEFAULT_DIVISION: DivisionLevel = 1;
export const DEFAULT_CLUB_ID = 'ar1-river-plate';

export const MAX_ROUNDS = 18;
export const SPONSORSHIP_PER_ROUND = 180_000;
export const WIN_PRIZE = 380_000;
export const DRAW_PRIZE = 135_000;

export const FIRST_NAMES = [
  'Lucas', 'Enzo', 'Mario', 'Bruno', 'Samuel', 'Joaquín', 'Álvaro', 'Martín',
  'Iker', 'Guillermo', 'David', 'Fabián', 'Néstor', 'Borja', 'Ismael', 'Rodrigo',
  'Mateo', 'Diego', 'Tomás', 'Nicolás', 'Gabriel', 'Agustín', 'Facundo', 'Matías',
  'Thiago', 'Caio', 'Rafael', 'Leonardo', 'Felipe', 'Gustavo', 'Renato', 'Breno',
  'Sebastián', 'Cristian', 'Ignacio', 'Benjamín', 'Esteban', 'Renzo', 'Piero', 'Jhon',
];

export const LAST_NAMES = [
  'Gómez', 'Fernández', 'Rodríguez', 'López', 'Martínez', 'Silva', 'Pereira', 'Santos',
  'Acosta', 'Benítez', 'Giménez', 'Vargas', 'Rojas', 'Torres', 'Morales', 'Castillo',
  'Herrera', 'Medina', 'Aguirre', 'Cardozo', 'Almirón', 'Suárez', 'Cabrera', 'Ocampo',
  'Flores', 'Quispe', 'Mendoza', 'Salazar', 'Peña', 'Valdez', 'Sosa', 'Romero',
  'Duarte', 'Paredes', 'Navarro', 'Rivas', 'Almeida', 'Oliveira', 'Costa', 'Carvalho',
];

export const GOAL_DETAILS = [
  'Disparo cruzado',
  'Remate de cabeza',
  'Contragolpe',
  'Zapatazo desde fuera del área',
  'Jugada combinativa',
  'Penalti',
  'Balón parado',
];

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function estimateSalary(overall: number, position: Position, division: DivisionLevel): number {
  const posFactor = position === 'DEL' ? 1.08 : position === 'MED' ? 1.04 : position === 'DEF' ? 0.96 : 0.92;
  const divFactor = division === 1 ? 1.0 : 0.58;
  const base = Math.pow(Math.max(overall - 52, 6), 1.92) * 58;
  return Math.max(4_000, Math.round((base * posFactor * divFactor) / 1_000) * 1_000);
}

export function buildClubSquad(
  club: LeagueClub,
  country: SouthAmericanCountry,
  division: DivisionLevel
): Player[] {
  const positions: Position[] = [
    'POR', 'POR',
    'DEF', 'DEF', 'DEF', 'DEF', 'DEF', 'DEF',
    'MED', 'MED', 'MED', 'MED', 'MED', 'MED',
    'DEL', 'DEL', 'DEL', 'DEL',
  ];

  const starterSlots = new Set([0, 2, 3, 4, 5, 8, 9, 10, 11, 14, 15]);
  const starOffsetBySlot = [1, -6, 1, 0, -1, -2, -5, -4, 3, 0, -1, -2, -4, -6, 3, 1, -2, -5];

  return positions.map((position, idx) => {
    const seed = deterministicHash(`${club.id}-${idx}`);
    const namedFromRoster =
      idx === 14 ? club.roster[0] :
      idx === 15 ? club.roster[1] :
      idx === 8 ? club.roster[2] :
      idx === 9 ? club.roster[3] :
      idx === 2 ? club.roster[4] :
      undefined;

    const generatedName = `${FIRST_NAMES[seed % FIRST_NAMES.length]} ${LAST_NAMES[(seed >> 4) % LAST_NAMES.length]}`;
    const name = namedFromRoster || generatedName;
    const age = 19 + ((seed >> 2) % 13);
    const overall = Math.max(58, Math.min(90, club.overall + starOffsetBySlot[idx] + ((seed % 3) - 1)));
    const upside = age <= 21 ? 7 + (seed % 8) : age <= 24 ? 4 + (seed % 6) : age <= 27 ? 1 + (seed % 3) : 0;
    const potential = Math.max(overall, Math.min(95, overall + upside));
    const reputation = Math.max(
      45,
      Math.min(
        96,
        overall + (namedFromRoster ? 7 : -3) + (division === 1 ? 2 : -8) + (age <= 22 && potential >= 84 ? 5 : 0)
      )
    );
    const val = calculatePlayerValuations({
      overall,
      age,
      potential,
      reputation,
      position,
      originCountry: country,
    });

    const contractYears = 1 + (seed % 4);
    const clauseMult = age <= 22 && potential >= 83 ? 2.8 : age <= 26 ? 2.1 : 1.5;
    const releaseClause = Math.max(
      1_500_000,
      Math.round((val.europe * clauseMult) / 500_000) * 500_000
    );

    return {
      id: `${club.id}-p-${idx + 1}`,
      name,
      age,
      position,
      overall,
      potential,
      reputation,
      originCountry: country,
      salary: estimateSalary(overall, position, division),
      marketValue: val.southAmerica,
      contractYears,
      releaseClause,
      listedForTransfer: false,
      form: idx % 5 === 0 ? 'Óptima' : idx === 7 ? 'Baja' : 'Normal',
      starter: starterSlots.has(idx),
      goals: 0,
      goalsLiga: 0,
      goalsCopa: 0,
      goalsInt: 0,
      matches: 0,
      matchesInt: 0,
      avgRating: 6.7,
    };
  });
}

export function buildRivalsForLeague(
  country: SouthAmericanCountry,
  division: DivisionLevel,
  userClubId: string
): RivalClub[] {
  const league = getLeagueByCountryAndDivision(country, division);
  return league.clubs
    .filter((c) => c.id !== userClubId)
    .map((c) => ({
      id: c.id,
      name: c.name,
      city: c.city,
      stadium: c.stadium,
      overall: c.overall,
      style: c.style,
      roster: [...c.roster],
      country,
      division,
      budget: c.budget,
    }));
}

export function buildAllLeagueStandings(
  userClubId: string,
  userOverall: number
): Record<string, LeagueRow[]> {
  const all: Record<string, LeagueRow[]> = {};
  for (const league of LEAGUES) {
    all[league.id] = sortStandings(
      league.clubs.map((c) => ({
        clubId: c.id,
        name: c.name,
        overall: c.id === userClubId ? userOverall : c.overall,
        isUser: c.id === userClubId,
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
  return all;
}

export function sortStandings(rows: LeagueRow[]): LeagueRow[] {
  return [...rows].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return a.name.localeCompare(b.name, 'es');
  });
}

export function createInitialLedger(initialBudget: number, clubName: string): LedgerEntry[] {
  return [
    {
      id: 'led-init',
      season: 1,
      round: 0,
      concept: `Presupuesto inicial de ${clubName}`,
      category: 'Capital inicial',
      amount: initialBudget,
      balanceAfter: initialBudget,
    },
  ];
}

export const INITIAL_GLOBAL_MARKET: MarketPlayer[] = [
  {
    id: 'mk-flaco-lopez',
    name: 'Flaco López',
    age: 27,
    position: 'DEL',
    overall: 83,
    potential: 85,
    reputation: 84,
    originCountry: 'BR',
    clubId: 'br1-palmeiras',
    clubName: 'Palmeiras',
    division: 1,
    salary: 58_000,
    benchmarkLocal: 17_500_000,
    benchmarkSA: 20_000_000,
    benchmarkEU: 40_000_000,
    note: 'River lo busca en ~20 M $ · PSG lo tasa en ~40 M $',
  },
  {
    id: 'mk-vitor-roque',
    name: 'Vítor Roque',
    age: 20,
    position: 'DEL',
    overall: 81,
    potential: 90,
    reputation: 88,
    originCountry: 'BR',
    clubId: 'br1-palmeiras',
    clubName: 'Palmeiras',
    division: 1,
    salary: 52_000,
    benchmarkLocal: 26_000_000,
    benchmarkSA: 30_000_000,
    benchmarkEU: 40_000_000,
    note: 'Palmeiras ~30 M $ vs tasación Barça ~40 M $',
  },
  {
    id: 'mk-estevao',
    name: 'Estêvão',
    age: 18,
    position: 'DEL',
    overall: 82,
    potential: 94,
    reputation: 90,
    originCountry: 'BR',
    clubId: 'br1-palmeiras',
    clubName: 'Palmeiras',
    division: 1,
    salary: 46_000,
    note: 'Joya sudamericana con seguimiento directo de Europa',
  },
  {
    id: 'mk-pedro',
    name: 'Pedro',
    age: 28,
    position: 'DEL',
    overall: 84,
    potential: 85,
    reputation: 86,
    originCountry: 'BR',
    clubId: 'br1-flamengo',
    clubName: 'Flamengo',
    division: 1,
    salary: 68_000,
  },
  {
    id: 'mk-arrascaeta',
    name: 'G. De Arrascaeta',
    age: 30,
    position: 'MED',
    overall: 84,
    potential: 84,
    reputation: 87,
    originCountry: 'BR',
    clubId: 'br1-flamengo',
    clubName: 'Flamengo',
    division: 1,
    salary: 70_000,
  },
  {
    id: 'mk-erick-pulga',
    name: 'Erick Pulga',
    age: 24,
    position: 'DEL',
    overall: 75,
    potential: 82,
    reputation: 72,
    originCountry: 'BR',
    clubId: 'br2-ceara',
    clubName: 'Ceará',
    division: 2,
    salary: 20_000,
  },
  {
    id: 'mk-mastantuono',
    name: 'Franco Mastantuono',
    age: 18,
    position: 'MED',
    overall: 78,
    potential: 92,
    reputation: 85,
    originCountry: 'AR',
    clubId: 'ar1-river-plate',
    clubName: 'River Plate',
    division: 1,
    salary: 32_000,
    note: 'Potencial élite con fuerte puja europea',
  },
  {
    id: 'mk-zenon',
    name: 'Kevin Zenón',
    age: 23,
    position: 'MED',
    overall: 79,
    potential: 86,
    reputation: 79,
    originCountry: 'AR',
    clubId: 'ar1-boca-juniors',
    clubName: 'Boca Juniors',
    division: 1,
    salary: 36_000,
  },
  {
    id: 'mk-sosa-talleres',
    name: 'Ramón Sosa',
    age: 25,
    position: 'DEL',
    overall: 80,
    potential: 85,
    reputation: 80,
    originCountry: 'AR',
    clubId: 'ar1-talleres',
    clubName: 'Talleres',
    division: 1,
    salary: 34_000,
  },
  {
    id: 'mk-colon-lago',
    name: 'Ignacio Lago',
    age: 22,
    position: 'MED',
    overall: 72,
    potential: 81,
    reputation: 64,
    originCountry: 'AR',
    clubId: 'ar2-colon',
    clubName: 'Colón',
    division: 2,
    salary: 14_000,
  },
  {
    id: 'mk-grimaldo',
    name: 'Joao Grimaldo',
    age: 22,
    position: 'DEL',
    overall: 74,
    potential: 83,
    reputation: 75,
    originCountry: 'PE',
    clubId: 'pe1-sporting-cristal',
    clubName: 'Sporting Cristal',
    division: 1,
    salary: 18_000,
  },
  {
    id: 'mk-valera',
    name: 'Álex Valera',
    age: 28,
    position: 'DEL',
    overall: 76,
    potential: 77,
    reputation: 74,
    originCountry: 'PE',
    clubId: 'pe1-universitario',
    clubName: 'Universitario',
    division: 1,
    salary: 21_000,
  },
  {
    id: 'mk-cabrera-pe',
    name: 'Kenji Cabrera',
    age: 21,
    position: 'MED',
    overall: 72,
    potential: 82,
    reputation: 67,
    originCountry: 'PE',
    clubId: 'pe1-fbc-melgar',
    clubName: 'FBC Melgar',
    division: 1,
    salary: 13_000,
  },
  {
    id: 'mk-palacios',
    name: 'Carlos Palacios',
    age: 24,
    position: 'MED',
    overall: 78,
    potential: 84,
    reputation: 79,
    originCountry: 'CL',
    clubId: 'cl1-colo-colo',
    clubName: 'Colo-Colo',
    division: 1,
    salary: 29_000,
  },
  {
    id: 'mk-cepeda',
    name: 'Lucas Cepeda',
    age: 22,
    position: 'DEL',
    overall: 76,
    potential: 85,
    reputation: 74,
    originCountry: 'CL',
    clubId: 'cl1-colo-colo',
    clubName: 'Colo-Colo',
    division: 1,
    salary: 23_000,
  },
  {
    id: 'mk-lucho-rodriguez',
    name: 'Luciano Rodríguez',
    age: 21,
    position: 'DEL',
    overall: 78,
    potential: 87,
    reputation: 81,
    originCountry: 'UY',
    clubId: 'uy1-liverpool',
    clubName: 'Liverpool',
    division: 1,
    salary: 27_000,
  },
  {
    id: 'mk-leo-fernandez',
    name: 'Leo Fernández',
    age: 26,
    position: 'MED',
    overall: 79,
    potential: 82,
    reputation: 80,
    originCountry: 'UY',
    clubId: 'uy1-penarol',
    clubName: 'Peñarol',
    division: 1,
    salary: 33_000,
  },
  {
    id: 'mk-derlis',
    name: 'Derlis González',
    age: 30,
    position: 'DEL',
    overall: 77,
    potential: 77,
    reputation: 78,
    originCountry: 'PY',
    clubId: 'py1-olimpia',
    clubName: 'Olimpia',
    division: 1,
    salary: 27_000,
  },
  {
    id: 'mk-redes',
    name: 'Rodney Redes',
    age: 24,
    position: 'DEL',
    overall: 74,
    potential: 81,
    reputation: 69,
    originCountry: 'PY',
    clubId: 'py1-olimpia',
    clubName: 'Olimpia',
    division: 1,
    salary: 17_000,
  },
  {
    id: 'mk-kervin',
    name: 'Kervin Andrade',
    age: 20,
    position: 'MED',
    overall: 74,
    potential: 85,
    reputation: 76,
    originCountry: 'VE',
    clubId: 've1-deportivo-la-guaira',
    clubName: 'Deportivo La Guaira',
    division: 1,
    salary: 16_000,
    note: 'Promesa vinotinto con alto techo',
  },
  {
    id: 'mk-echenique',
    name: 'Ender Echenique',
    age: 21,
    position: 'DEL',
    overall: 72,
    potential: 81,
    reputation: 67,
    originCountry: 'VE',
    clubId: 've1-caracas-fc',
    clubName: 'Caracas FC',
    division: 1,
    salary: 12_000,
  },
];
