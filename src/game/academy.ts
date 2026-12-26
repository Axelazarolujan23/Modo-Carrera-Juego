import { FIRST_NAMES, LAST_NAMES, estimateSalary } from './data';
import { DivisionLevel, Player, Position, SouthAmericanCountry, YouthPlayer } from './types';
import { calculatePlayerValuations } from './valuation';

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

const TRAITS = [
  'Regate desequilibrante',
  'Zurdazo potente',
  'Visión de juego',
  'Velocidad pura',
  'Juego aéreo dominante',
  'Salida limpia',
  'Finalización fría',
  'Liderazgo juvenil',
];

const FOCUSES: YouthPlayer['focus'][] = ['Técnica', 'Físico', 'Definición', 'Defensa'];

export function generateYouthProspect(
  country: SouthAmericanCountry,
  academyLevel = 6
): YouthPlayer {
  const position: Position = pick(['POR', 'DEF', 'MED', 'DEL', 'MED', 'DEL']);
  const age = randInt(15, 18);
  const overall = Math.min(70, Math.max(52, randInt(54, 62) + Math.floor(academyLevel / 3)));
  const potentialBoost = randInt(16, 26) + Math.floor(academyLevel * 0.6);
  const potential = Math.min(93, Math.max(overall + 12, overall + potentialBoost));

  const val = calculatePlayerValuations({
    overall: Math.max(66, overall + 6),
    age,
    potential,
    reputation: Math.min(80, potential - 16),
    position,
    originCountry: country,
  });

  return {
    id: `cantera-${Date.now()}-${Math.floor(Math.random() * 99999)}`,
    name: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
    age,
    position,
    overall,
    potential,
    originCountry: country,
    progress: randInt(10, 55),
    focus: position === 'DEL' ? 'Definición' : position === 'DEF' ? 'Defensa' : pick(FOCUSES),
    trait: pick(TRAITS),
    estimatedSaleEU: val.europe,
  };
}

export function generateInitialAcademy(
  country: SouthAmericanCountry,
  count = 6,
  academyLevel = 6
): YouthPlayer[] {
  const list: YouthPlayer[] = [];
  for (let i = 0; i < count; i += 1) {
    list.push(generateYouthProspect(country, academyLevel));
  }
  return list.sort((a, b) => b.potential - a.potential);
}

export function trainYouthProspect(y: YouthPlayer): { updated: YouthPlayer; leveledUp: boolean } {
  const gain = randInt(28, 44);
  const total = y.progress + gain;
  const leveledUp = total >= 100 && y.overall < y.potential;
  const nextOverall = leveledUp ? Math.min(y.potential, y.overall + 1) : y.overall;
  const val = calculatePlayerValuations({
    overall: Math.max(66, nextOverall + 6),
    age: y.age,
    potential: y.potential,
    reputation: Math.min(82, y.potential - 14),
    position: y.position,
    originCountry: y.originCountry,
  });
  return {
    updated: {
      ...y,
      overall: nextOverall,
      progress: leveledUp ? total - 100 : Math.min(99, total),
      estimatedSaleEU: val.europe,
    },
    leveledUp,
  };
}

export function advanceAcademyRound(academy: YouthPlayer[]): YouthPlayer[] {
  return academy.map((y) => {
    const passiveGain = randInt(8, 18);
    const total = y.progress + passiveGain;
    const leveledUp = total >= 100 && y.overall < y.potential;
    const nextOverall = leveledUp ? Math.min(y.potential, y.overall + 1) : y.overall;
    return {
      ...y,
      overall: nextOverall,
      progress: leveledUp ? total - 100 : Math.min(99, total),
    };
  });
}

export function promoteYouthToPlayer(
  y: YouthPlayer,
  country: SouthAmericanCountry,
  division: DivisionLevel
): Player {
  const salary = Math.max(12_000, Math.round(estimateSalary(y.overall, y.position, division) * 0.55));
  const val = calculatePlayerValuations({
    overall: y.overall,
    age: y.age,
    potential: y.potential,
    reputation: Math.max(46, y.overall - 4),
    position: y.position,
    originCountry: country,
  });
  return {
    id: `p-cantera-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    name: y.name,
    age: y.age,
    position: y.position,
    overall: y.overall,
    potential: y.potential,
    reputation: Math.max(46, y.overall - 4),
    originCountry: country,
    salary,
    marketValue: val.southAmerica,
    contractYears: 4,
    releaseClause: Math.max(2_500_000, Math.round((val.europe * 1.45) / 500_000) * 500_000),
    listedForTransfer: false,
    form: 'Óptima',
    starter: false,
    stamina: 100,
    injuryRounds: 0,
    yellowCards: 0,
    suspendedRounds: 0,
    morale: 'Alta',
    isYouthGraduate: true,
    goals: 0,
    goalsLiga: 0,
    goalsCopa: 0,
    goalsInt: 0,
    matches: 0,
    matchesInt: 0,
    avgRating: 6.7,
    note: `Canterano · ${y.trait}`,
  };
}
