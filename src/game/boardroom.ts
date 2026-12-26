/**
 * Motor táctico (planteamiento previo al partido), contratos de entrenador (1-6 años)
 * y charlas/reuniones automáticas o a pedido con la directiva.
 */

import { ClubRecord, PreferredCoachStyle } from './clubsDb';
import {
  BoardMeeting,
  BoardMeetingTrigger,
  DivisionLevel,
  GameState,
  ManagerContract,
  TacticFormation,
  TacticMentality,
  TacticPressing,
  TacticTempo,
  TacticWidth,
  TeamTactics,
} from './types';

export const DEFAULT_TACTICS: TeamTactics = {
  formation: '4-4-2',
  mentality: 'Equilibrado',
  pressing: 'Media',
  tempo: 'Equilibrado',
  width: 'Equilibrado',
};

export interface TacticsEffect {
  ratingBonus: number;
  attackMult: number;
  defenseMult: number;
  possessionBonus: number;
  summary: string;
  matchesBoardStyle: boolean;
}

export function getTacticsEffect(
  tactics: TeamTactics,
  preferredStyle?: PreferredCoachStyle
): TacticsEffect {
  let attackMult = 1.0;
  let defenseMult = 1.0;
  let ratingBonus = 0;
  let possessionBonus = 0;

  if (tactics.formation === '4-3-3') {
    attackMult += 0.08;
    defenseMult += 0.04;
    possessionBonus += 2;
  } else if (tactics.formation === '4-2-3-1') {
    attackMult += 0.06;
    defenseMult -= 0.02;
    possessionBonus += 3;
  } else if (tactics.formation === '4-1-4-1') {
    attackMult -= 0.02;
    defenseMult -= 0.05;
    possessionBonus += 2;
  } else if (tactics.formation === '4-4-2 Rombo') {
    attackMult += 0.07;
    defenseMult += 0.03;
    possessionBonus += 1;
  } else if (tactics.formation === '3-5-2') {
    attackMult += 0.05;
    possessionBonus += 4;
  } else if (tactics.formation === '3-4-3') {
    attackMult += 0.12;
    defenseMult += 0.08;
    possessionBonus += 3;
  } else if (tactics.formation === '5-3-2') {
    attackMult -= 0.06;
    defenseMult -= 0.1;
    possessionBonus -= 3;
  }

  if (tactics.mentality === 'Ofensivo') {
    attackMult += 0.12;
    defenseMult += 0.11;
    possessionBonus += 4;
  } else if (tactics.mentality === 'Defensivo') {
    attackMult -= 0.11;
    defenseMult -= 0.13;
    possessionBonus -= 5;
  }

  if (tactics.pressing === 'Alta') {
    attackMult += 0.05;
    defenseMult += 0.05;
    ratingBonus += 0.6;
    possessionBonus += 3;
  } else if (tactics.pressing === 'Baja') {
    attackMult -= 0.03;
    defenseMult -= 0.04;
    possessionBonus -= 2;
  }

  if (tactics.tempo === 'Rápido') {
    attackMult += 0.05;
    defenseMult += 0.03;
    possessionBonus -= 1;
  } else if (tactics.tempo === 'Pausado') {
    attackMult -= 0.02;
    defenseMult -= 0.03;
    possessionBonus += 4;
  }

  if (tactics.width === 'Bandas') {
    attackMult += 0.04;
    possessionBonus += 1;
  } else if (tactics.width === 'Interior') {
    possessionBonus += 3;
    ratingBonus += 0.2;
  }

  const matchesBoardStyle =
    !preferredStyle ||
    (preferredStyle === 'ofensivo' &&
      (tactics.mentality === 'Ofensivo' ||
        tactics.formation === '4-3-3' ||
        tactics.formation === '3-4-3' ||
        tactics.formation === '4-2-3-1')) ||
    (preferredStyle === 'defensivo' &&
      (tactics.mentality === 'Defensivo' ||
        tactics.formation === '5-3-2' ||
        tactics.formation === '4-1-4-1')) ||
    (preferredStyle === 'equilibrado' && tactics.mentality === 'Equilibrado') ||
    preferredStyle === 'cantera';

  if (matchesBoardStyle && preferredStyle) ratingBonus += 0.8;

  const tempoText = tactics.tempo ? ` · Ritmo ${tactics.tempo}` : '';
  const widthText = tactics.width ? ` · Amplitud ${tactics.width}` : '';
  const summary =
    tactics.mentality === 'Ofensivo'
      ? `${tactics.formation} · Más goles y posesión, mayor riesgo atrás${tempoText}${widthText}.`
      : tactics.mentality === 'Defensivo'
      ? `${tactics.formation} · Bloque bajo sólido, menos llegadas${tempoText}${widthText}.`
      : `${tactics.formation} · Equilibrio entre ataque y solidez${tempoText}${widthText}.`;

  return {
    ratingBonus,
    attackMult,
    defenseMult,
    possessionBonus,
    summary,
    matchesBoardStyle,
  };
}

export const FORMATION_OPTIONS: TacticFormation[] = [
  '4-4-2',
  '4-3-3',
  '4-2-3-1',
  '4-1-4-1',
  '4-4-2 Rombo',
  '3-5-2',
  '3-4-3',
  '5-3-2',
];
export const MENTALITY_OPTIONS: TacticMentality[] = ['Ofensivo', 'Equilibrado', 'Defensivo'];
export const PRESSING_OPTIONS: TacticPressing[] = ['Alta', 'Media', 'Baja'];
export const TEMPO_OPTIONS: TacticTempo[] = ['Rápido', 'Equilibrado', 'Pausado'];
export const WIDTH_OPTIONS: TacticWidth[] = ['Bandas', 'Equilibrado', 'Interior'];

export function createInitialManagerContract(params: {
  season: number;
  division: DivisionLevel;
  club?: ClubRecord;
  reputation: number;
  years?: number;
  objective?: string;
}): ManagerContract {
  const { season, division, club, reputation } = params;
  const repCurrent = club?.reputationCurrent ?? (division === 1 ? 74 : 62);
  const gap = club ? club.reputationHistorical - club.reputationCurrent : 0;

  const years = Math.max(1, Math.min(6, params.years ?? (division === 1 ? 2 : 2)));
  const baseSalary =
    division === 1
      ? Math.round((42_000 + repCurrent * 950 + reputation * 320) / 2_500) * 2_500
      : Math.round((16_000 + repCurrent * 320 + reputation * 160) / 1_000) * 1_000;

  const objective =
    params.objective ||
    (division === 2
      ? repCurrent >= 64
        ? 'Pelear el ascenso a Primera'
        : 'Consolidarse en la mitad alta'
      : gap >= 8
      ? 'Reconstruir y volver al top 4'
      : repCurrent >= 82
      ? 'Pelear el título y copa internacional'
      : repCurrent >= 73
      ? 'Clasificar a copa internacional'
      : 'Asegurar la permanencia');

  return {
    yearsTotal: years,
    yearsLeft: years,
    salaryPerRound: baseSalary,
    startSeason: season,
    objective,
    bonusPrize: Math.round(baseSalary * 8 / 25_000) * 25_000,
  };
}

export function buildMilestoneMeeting(
  state: GameState,
  trigger: BoardMeetingTrigger
): BoardMeeting | null {
  const table = state.allStandings[state.leagueId] || [];
  const totalTeams = Math.max(1, table.length);
  const rank = Math.max(1, table.findIndex((r) => r.clubId === state.clubId) + 1);
  const clubRec = state.clubs[state.clubId];
  const sleepingGap = clubRec ? clubRec.reputationHistorical - clubRec.reputationCurrent : 0;
  const isTopHalf = rank <= Math.ceil(totalTeams * 0.4);
  const isTop3 = rank <= 3;
  const isStruggling = rank > Math.ceil(totalTeams * 0.7) || state.boardTrust <= 40;
  const contract = state.managerContract;

  if (trigger === 'mitad_temporada') {
    if (isTop3 || state.boardTrust >= 80) {
      const offerYears = Math.min(6, Math.max(2, contract.yearsLeft + 2));
      const offerSalary = Math.round((contract.salaryPerRound * 1.22) / 2_500) * 2_500;
      return {
        id: `bm-mid-${state.season}-${Date.now()}`,
        trigger,
        title: 'Balance de mitad de temporada',
        message: `La directiva está encantada con tu trabajo en ${state.clubName}: vas ${rank}º en la tabla con ${state.boardTrust}% de respaldo. Queremos blindar tu proyecto con una renovación anticipada antes del mercado de julio.`,
        tone: 'positiva',
        date: state.currentDate,
        round: state.round,
        resolved: false,
        offerExtension: {
          years: offerYears,
          salaryPerRound: offerSalary,
          objective: state.division === 1 ? 'Pelear el título y copa' : 'Ascenso directo',
        },
      };
    }

    if (isStruggling) {
      return {
        id: `bm-mid-${state.season}-${Date.now()}`,
        trigger,
        title: 'Reunión urgente con la directiva',
        message: `Marchamos ${rank}º de ${totalTeams} y la presión de la afición crece${sleepingGap >= 8 ? ' (el peso histórico exige resultados ya)' : ''}. Esperamos una reacción clara en la segunda mitad del torneo y en el mercado de julio.`,
        tone: state.boardTrust <= 32 ? 'ultimatum' : 'alerta',
        date: state.currentDate,
        round: state.round,
        resolved: false,
      };
    }

    return {
      id: `bm-mid-${state.season}-${Date.now()}`,
      trigger,
      title: 'Evaluación de mitad de temporada',
      message: `Vas ${rank}º de ${totalTeams} en el ecuador del campeonato. El balance es aceptable (${state.boardTrust}% de confianza), pero la directiva espera dar un salto de calidad aprovechando la ventana de mitad de año.`,
      tone: 'neutra',
      date: state.currentDate,
      round: state.round,
      resolved: false,
    };
  }

  if (trigger === 'fin_temporada') {
    const endingContract = contract.yearsLeft <= 1;
    if (isTop3 || state.boardTrust >= 76) {
      const offerYears = Math.min(6, Math.max(2, contract.yearsLeft + 2));
      const offerSalary = Math.round((contract.salaryPerRound * 1.28) / 2_500) * 2_500;
      return {
        id: `bm-end-${state.season}-${Date.now()}`,
        trigger,
        title: endingContract ? 'Cierre de temporada · Oferta de renovación' : 'Éxito deportivo · La directiva te premia',
        message: `Finalizaste ${rank}º en la Temporada ${state.season}. La directiva valora tu ciclo y pone sobre la mesa un contrato por ${offerYears} años con mejora salarial.`,
        tone: 'positiva',
        date: state.currentDate,
        round: state.round,
        resolved: false,
        offerExtension: {
          years: offerYears,
          salaryPerRound: offerSalary,
          objective: rank === 1 ? 'Defender el título' : 'Competir por todo en copa y liga',
        },
      };
    }
    return {
      id: `bm-end-${state.season}-${Date.now()}`,
      trigger,
      title: 'Revisión de fin de temporada',
      message: endingContract
        ? `Tu contrato termina al cierre de esta campaña (${rank}º puesto). La directiva analizará si te renueva según la charla que tengas ahora.`
        : `Terminaste ${rank}º en la Temporada ${state.season}. La directiva espera mejorar registros en la próxima campaña (te quedan ${contract.yearsLeft} ${contract.yearsLeft === 1 ? 'año' : 'años'} de contrato).`,
      tone: isStruggling ? 'alerta' : 'neutra',
      date: state.currentDate,
      round: state.round,
      resolved: false,
    };
  }

  if (trigger === 'pre_mercado') {
    return {
      id: `bm-pre-${state.season}-${state.round}-${Date.now()}`,
      trigger,
      title: 'Planificación del próximo mercado',
      message: `Se acerca el mercado de fichajes. La directiva pregunta qué prioridad tienes: ¿reforzar la plantilla, negociar tu contrato o mantener el rumbo? Actualmente estás ${rank}º (${isTopHalf ? 'dentro de objetivos' : 'con margen de mejora'}).`,
      tone: 'neutra',
      date: state.currentDate,
      round: state.round,
      resolved: false,
    };
  }

  if (trigger === 'crisis') {
    return {
      id: `bm-cri-${state.season}-${state.round}-${Date.now()}`,
      trigger,
      title: 'Ultimátum de la directiva',
      message: `La confianza ha caído al ${state.boardTrust}%. La junta directiva exige resultados inmediatos en los próximos dos partidos o rescindirá tu contrato antes de tiempo.`,
      tone: 'ultimatum',
      date: state.currentDate,
      round: state.round,
      resolved: false,
    };
  }

  if (trigger === 'racha_positiva') {
    const offerYears = Math.min(6, Math.max(2, contract.yearsLeft + 1));
    const offerSalary = Math.round((contract.salaryPerRound * 1.15) / 2_500) * 2_500;
    return {
      id: `bm-hot-${state.season}-${state.round}-${Date.now()}`,
      trigger,
      title: 'La directiva celebra tu gran momento',
      message: `Tu racha de victorias ha disparado la ilusión en ${state.clubName} (${state.boardTrust}% de respaldo). La junta está abierta a mejorar tus condiciones o escuchar tus pedidos.`,
      tone: 'positiva',
      date: state.currentDate,
      round: state.round,
      resolved: false,
      offerExtension: {
        years: offerYears,
        salaryPerRound: offerSalary,
        objective: contract.objective,
      },
    };
  }

  return null;
}

export interface BoardTalkOutcome {
  accepted: boolean;
  response: string;
  trustDelta: number;
  newContract?: ManagerContract;
  budgetBoost?: number;
}

export function evaluateBoardTalkAction(
  state: GameState,
  action: 'raise' | 'budget' | 'renew' | 'objectives',
  requestedYears = 3
): BoardTalkOutcome {
  const table = state.allStandings[state.leagueId] || [];
  const totalTeams = Math.max(1, table.length);
  const rank = Math.max(1, table.findIndex((r) => r.clubId === state.clubId) + 1);
  const trust = state.boardTrust;
  const contract = state.managerContract;
  const clubRec = state.clubs[state.clubId];
  const yearsClamped = Math.max(1, Math.min(6, Math.round(requestedYears)));

  if (action === 'objectives') {
    const gap = clubRec ? clubRec.reputationHistorical - clubRec.reputationCurrent : 0;
    const msg =
      gap >= 8
        ? `«Sabemos que es un club dormido (${clubRec?.reputationHistorical} histórico vs ${clubRec?.reputationCurrent} actual). La exigencia es alta (${clubRec?.pressure}/10): queremos ${contract.objective.toLowerCase()}.»`
        : `«Tu objetivo vigente es: ${contract.objective}. Ahora estás ${rank}º de ${totalTeams} con ${trust}% de respaldo.»`;
    return { accepted: true, response: msg, trustDelta: 2 };
  }

  if (action === 'raise') {
    const goodRank = rank <= Math.ceil(totalTeams * 0.45);
    if (trust >= 66 && (goodRank || state.managerReputation >= 74)) {
      const nextSalary = Math.round((contract.salaryPerRound * 1.2) / 2_500) * 2_500;
      return {
        accepted: true,
        response: `«Te lo has ganado. Aprobamos una mejora del 20%: tu nuevo salario pasa a ${(nextSalary / 1000).toFixed(1).replace('.', ',')} mil $ por jornada.»`,
        trustDelta: 3,
        newContract: { ...contract, salaryPerRound: nextSalary },
      };
    }
    return {
      accepted: false,
      response: `«No es momento de pedir un aumento (estás ${rank}º con ${trust}% de confianza). Demuestra resultados primero y lo revisamos.»`,
      trustDelta: -5,
    };
  }

  if (action === 'budget') {
    const baseCap = clubRec?.budgetBase ?? 8_000_000;
    const boost = Math.max(1_000_000, Math.round((baseCap * 0.16) / 250_000) * 250_000);
    if (trust >= 64 && rank <= Math.ceil(totalTeams * 0.55)) {
      return {
        accepted: true,
        response: `«Autorizamos una inyección extraordinaria de ${(boost / 1_000_000).toFixed(1).replace('.', ',')} M $ para reforzar el plantel en este mercado.»`,
        trustDelta: 0,
        budgetBoost: boost,
      };
    }
    return {
      accepted: false,
      response: `«Las arcas y los resultados actuales no justifican ampliar el presupuesto. Trabaja con lo disponible o genera ventas.»`,
      trustDelta: -4,
    };
  }

  // renew (1..6 years)
  const hardYears = yearsClamped >= 5 ? 76 : yearsClamped >= 3 ? 64 : 52;
  if (trust >= hardYears) {
    const raisePct = yearsClamped >= 4 ? 1.15 : 1.08;
    const nextSalary = Math.round((contract.salaryPerRound * raisePct) / 2_500) * 2_500;
    return {
      accepted: true,
      response: `«Acuerdo cerrado. Renuevas por ${yearsClamped} ${yearsClamped === 1 ? 'año' : 'años'} con salario de ${(nextSalary / 1000).toFixed(1).replace('.', ',')} mil $ por jornada.»`,
      trustDelta: 6,
      newContract: {
        ...contract,
        yearsTotal: yearsClamped,
        yearsLeft: yearsClamped,
        salaryPerRound: nextSalary,
        startSeason: state.season,
      },
    };
  }
  return {
    accepted: false,
    response: `«Por ${yearsClamped} ${yearsClamped === 1 ? 'año' : 'años'} todavía no podemos comprometernos (${trust}% de confianza; necesitamos ~${hardYears}%). Prueba con un plazo más corto o encadena victorias.»`,
    trustDelta: -3,
  };
}
