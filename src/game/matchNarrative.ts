import {
  MatchCommentaryEvent,
  MatchGoal,
  MatchIncident,
  Player,
  PlayerMatchRating,
  Position,
  TacticPressing,
  TacticTempo,
  VarReviewInfo,
} from './types';

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

const INJURY_NAMES = [
  'Sobrecarga muscular',
  'Esguince de tobillo',
  'Distensión de isquiotibiales',
  'Contractura en gemelo',
  'Golpe en la rodilla',
];

const SAVE_TEMPLATES = [
  (gk: string, att: string) => `¡Atajadón de ${gk}! Sacó un zurdazo cruzado de ${att} abajo junto al palo.`,
  (att: string, gk: string) => `${att} remata desde la frontal y ${gk} vuela para desviar al córner.`,
  (att: string, gk: string) => `Mano a mano de ${att} que achica muy bien ${gk} con los pies.`,
];

const POST_TEMPLATES = [
  (att: string) => `¡AL PALO! Tremendo derechazo de ${att} que se estrella en el vertical.`,
  (att: string) => `¡Travesaño! ${att} conectó de cabeza y el balón rebotó en la madera.`,
];

const CHANCE_TEMPLATES = [
  (att: string, team: string) => `Ocasión clara de ${team}: ${att} definió apenas desviado del poste.`,
  (att: string, team: string) => `Llegada peligrosa de ${team}. Centro raso que ${att} no alcanza a empujar.`,
  (att: string, team: string) => `Transición rápida de ${team} culminada con un disparo alto de ${att}.`,
];

const FREE_KICK_TEMPLATES = [
  (att: string, team: string) => `Tiro libre peligroso para ${team}. ${att} busca el ángulo, roza la barrera y sale al córner.`,
  (att: string, team: string) => `Falta cerca del área. ${att} cobra con efecto para ${team} y el arquero la sigue con la mirada.`,
];

const PENALTY_MISS_TEMPLATES = [
  (att: string, team: string) => `¡Penal para ${team}! Lo patea ${att}... ¡ATAJADO! Se salva el rival en un momento clave.`,
  (att: string, team: string) => `¡Pena máxima a favor de ${team}! ${att} cruza demasiado el disparo y se va fuera.`,
];

export interface GeneratedNarrative {
  commentary: MatchCommentaryEvent[];
  incidents: MatchIncident[];
  varChecks: VarReviewInfo[];
}

export function generateMatchNarrative(params: {
  homeTeam: string;
  awayTeam: string;
  isUserHome: boolean;
  goals: MatchGoal[];
  userPlayers: Player[];
  rivalRoster: string[];
  shotsHome: number;
  shotsAway: number;
  pressing?: TacticPressing;
  tempo?: TacticTempo;
}): GeneratedNarrative {
  const {
    homeTeam,
    awayTeam,
    isUserHome,
    goals,
    userPlayers,
    rivalRoster,
    shotsHome,
    shotsAway,
    pressing = 'Media',
  } = params;

  const userStarters = userPlayers.filter((p) => p.starter && !p.onLoan);
  const userOutfield = userStarters.filter((p) => p.position !== 'POR');
  const userGK = userStarters.find((p) => p.position === 'POR')?.name || 'el arquero';
  const rivalOutfield = rivalRoster.length > 0 ? rivalRoster : [`Delantero de ${isUserHome ? awayTeam : homeTeam}`];
  const rivalGK = `arquero de ${isUserHome ? awayTeam : homeTeam}`;

  const getTeamName = (t: 'home' | 'away') => (t === 'home' ? homeTeam : awayTeam);
  const getAttacker = (t: 'home' | 'away') => {
    const isUser = (t === 'home' && isUserHome) || (t === 'away' && !isUserHome);
    if (isUser && userOutfield.length > 0) return pick(userOutfield).name;
    return pick(rivalOutfield);
  };
  const getDefendingGK = (attacking: 'home' | 'away') => {
    const defendingIsUser = (attacking === 'home' && !isUserHome) || (attacking === 'away' && isUserHome);
    return defendingIsUser ? userGK : rivalGK;
  };

  const events: MatchCommentaryEvent[] = [
    { minute: 1, type: 'inicio', text: `¡Rueda el balón! Comienza ${homeTeam} vs ${awayTeam}.`, isKey: true },
    { minute: 45, type: 'entretiempo', text: 'Final de la primera parte. Los equipos se marchan al vestuario.', isKey: true },
    { minute: 90, type: 'final', text: `Pitazo final en el estadio. Termina ${homeTeam} vs ${awayTeam}.`, isKey: true },
  ];
  const incidents: MatchIncident[] = [];
  const varChecks: VarReviewInfo[] = [];

  // Add goals
  for (const g of goals) {
    const teamName = getTeamName(g.team);
    events.push({
      minute: g.minute,
      type: 'gol',
      team: g.team,
      playerName: g.scorer,
      text: `¡GOOOL de ${teamName}! ${g.scorer} marca (${g.detail}).`,
      isKey: true,
    });
  }

  // Generate 7–11 vivid chances / saves / posts / free kicks / penalties
  const totalHighlights = Math.min(12, Math.max(7, Math.round((shotsHome + shotsAway) * 0.42)));
  const usedMins = new Set<number>([1, 45, 90, ...goals.map((g) => g.minute)]);

  const pickMinute = () => {
    for (let i = 0; i < 20; i += 1) {
      const m = randInt(4, 88);
      if (!usedMins.has(m)) {
        usedMins.add(m);
        return m;
      }
    }
    return randInt(5, 86);
  };

  for (let i = 0; i < totalHighlights; i += 1) {
    const team: 'home' | 'away' = Math.random() < shotsHome / Math.max(1, shotsHome + shotsAway) ? 'home' : 'away';
    const att = getAttacker(team);
    const gk = getDefendingGK(team);
    const min = pickMinute();
    const r = Math.random();

    if (r < 0.09) {
      events.push({
        minute: min,
        type: 'penal',
        team,
        playerName: att,
        text: pick(PENALTY_MISS_TEMPLATES)(att, getTeamName(team)),
        isKey: true,
      });
    } else if (r < 0.24) {
      events.push({
        minute: min,
        type: 'palo',
        team,
        playerName: att,
        text: pick(POST_TEMPLATES)(att),
        isKey: true,
      });
    } else if (r < 0.56) {
      events.push({
        minute: min,
        type: 'atajada',
        team,
        playerName: att,
        text: pick(SAVE_TEMPLATES)(gk, att),
      });
    } else if (r < 0.76) {
      events.push({
        minute: min,
        type: 'tiro_libre',
        team,
        playerName: att,
        text: pick(FREE_KICK_TEMPLATES)(att, getTeamName(team)),
      });
    } else {
      events.push({
        minute: min,
        type: 'ocasion',
        team,
        playerName: att,
        text: pick(CHANCE_TEMPLATES)(att, getTeamName(team)),
      });
    }
  }

  // Yellow / Red cards (affected by pressing intensity)
  const yellowCount = randInt(1, pressing === 'Alta' ? 4 : 3);
  const userSide: 'home' | 'away' = isUserHome ? 'home' : 'away';
  const rivalSide: 'home' | 'away' = isUserHome ? 'away' : 'home';

  for (let i = 0; i < yellowCount; i += 1) {
    const isUserCard = Math.random() < (pressing === 'Alta' ? 0.58 : 0.45);
    const side = isUserCard ? userSide : rivalSide;
    const min = pickMinute();
    const targetPlayer = isUserCard && userOutfield.length > 0 ? pick(userOutfield) : null;
    const name = targetPlayer ? targetPlayer.name : pick(rivalOutfield);

    incidents.push({
      minute: min,
      playerId: targetPlayer?.id,
      playerName: name,
      team: side,
      type: 'amarilla',
      detail: 'Falta táctica para cortar el avance',
    });
    events.push({
      minute: min,
      type: 'amarilla',
      team: side,
      playerName: name,
      text: `Tarjeta amarilla para ${name} (${getTeamName(side)}) por falta táctica.`,
    });
  }

  // Rare Red Card (~8% chance)
  if (Math.random() < 0.08) {
    const isUserRed = Math.random() < 0.42;
    const side = isUserRed ? userSide : rivalSide;
    const min = randInt(28, 84);
    const targetPlayer = isUserRed && userOutfield.length > 0 ? pick(userOutfield) : null;
    const name = targetPlayer ? targetPlayer.name : pick(rivalOutfield);
    incidents.push({
      minute: min,
      playerId: targetPlayer?.id,
      playerName: name,
      team: side,
      type: 'roja',
      detail: 'Doble amarilla / entrada temeraria (1 fecha de sanción)',
      roundsOut: 1,
    });
    events.push({
      minute: min,
      type: 'roja',
      team: side,
      playerName: name,
      text: `¡TARJETA ROJA! Expulsado ${name} (${getTeamName(side)}). Su equipo queda con 10.`,
      isKey: true,
    });
  }

  // Injuries (~14% chance, higher when starters are fatigued)
  const fatiguedUserStarter = userOutfield.find((p) => (p.stamina ?? 100) < 62);
  if (Math.random() < (fatiguedUserStarter ? 0.28 : 0.13) && userOutfield.length > 0) {
    const victim = fatiguedUserStarter || pick(userOutfield);
    const min = randInt(19, 81);
    const injuryName = pick(INJURY_NAMES);
    const roundsOut = randInt(1, 3);
    incidents.push({
      minute: min,
      playerId: victim.id,
      playerName: victim.name,
      team: userSide,
      type: 'lesion',
      detail: `${injuryName} (${roundsOut} ${roundsOut === 1 ? 'jornada' : 'jornadas'} de baja)`,
      roundsOut,
    });
    events.push({
      minute: min,
      type: 'lesion',
      team: userSide,
      playerName: victim.name,
      text: `¡Preocupación en ${getTeamName(userSide)}! ${victim.name} sufre ${injuryName.toLowerCase()} (${roundsOut}j de baja).`,
      isKey: true,
    });
  }

  // Dramatic VAR review checks (0–2 per match)
  const varCount = Math.random() < 0.72 ? (Math.random() < 0.3 ? 2 : 1) : 0;
  for (let i = 0; i < varCount; i += 1) {
    const side: 'home' | 'away' = Math.random() < 0.5 ? 'home' : 'away';
    const min = pickMinute();
    const scenarios = [
      {
        reason: 'Posible posición adelantada en jugada de gol',
        decision: Math.random() < 0.5 ? 'GOL ANULADO (fuera de juego milimétrico)' : 'GOL CONVALIDADO (habilitado por el último defensa)',
      },
      {
        reason: 'Revisión de mano / falta dentro del área',
        decision: Math.random() < 0.45 ? 'PENAL CONFIRMADO tras revisión en pantalla' : 'SIN PENAL (el árbitro ordena seguir)',
      },
      {
        reason: 'Posible tarjeta roja por plancha en mediocampo',
        decision: Math.random() < 0.35 ? 'ROJA CONFIRMADA por juego brusco grave' : 'Solo amarilla tras chequear el monitor',
      },
    ];
    const picked = pick(scenarios);
    varChecks.push({
      minute: min,
      reason: picked.reason,
      decision: picked.decision,
      team: side,
    });
    events.push({
      minute: min,
      type: 'var',
      team: side,
      text: `VAR en acción (${getTeamName(side)}): ${picked.reason} → ${picked.decision}.`,
      isKey: true,
    });
  }

  events.sort((a, b) => a.minute - b.minute);
  incidents.sort((a, b) => a.minute - b.minute);
  return { commentary: events, incidents, varChecks };
}

/**
 * Computes realistic individual match ratings (1.0–10.0) for ALL starters
 * on BOTH teams and picks the official MVP / Figura del partido.
 */
export function computeMatchRatings(params: {
  userPlayers: Player[];
  rivalRoster: string[];
  homeTeam: string;
  awayTeam: string;
  isUserHome: boolean;
  outcome: 'V' | 'E' | 'D';
  goals: MatchGoal[];
  incidents: MatchIncident[];
  userGoals: number;
  opponentGoals: number;
}): {
  userRatings: PlayerMatchRating[];
  rivalRatings: PlayerMatchRating[];
  mvpName: string;
  mvpTeam: string;
  mvpRating: number;
} {
  const {
    userPlayers,
    rivalRoster,
    homeTeam,
    awayTeam,
    isUserHome,
    outcome,
    goals,
    incidents,
    userGoals,
    opponentGoals,
  } = params;

  const userTeamName = isUserHome ? homeTeam : awayTeam;
  const rivalTeamName = isUserHome ? awayTeam : homeTeam;
  const userSide: 'home' | 'away' = isUserHome ? 'home' : 'away';
  const rivalSide: 'home' | 'away' = isUserHome ? 'away' : 'home';

  const goalsByName = (side: 'home' | 'away', name: string) =>
    goals.filter((g) => g.team === side && g.scorer === name).length;
  const hasCard = (side: 'home' | 'away', name: string, type: 'amarilla' | 'roja' | 'lesion') =>
    incidents.some((inc) => inc.team === side && inc.playerName === name && inc.type === type);

  const clampR = (v: number) => Number(Math.max(4.5, Math.min(9.9, v)).toFixed(1));

  const userStarters = userPlayers.filter((p) => p.starter && !p.onLoan).slice(0, 11);
  const userRatings: PlayerMatchRating[] = userStarters.map((p) => {
    const g = goalsByName(userSide, p.name);
    const yellow = hasCard(userSide, p.name, 'amarilla');
    const red = hasCard(userSide, p.name, 'roja');
    const injured = hasCard(userSide, p.name, 'lesion');
    const base = 6.3 + (outcome === 'V' ? 0.65 : outcome === 'D' ? -0.5 : 0.08);
    const cleanSheet = p.position === 'POR' || p.position === 'DEF' ? (opponentGoals === 0 ? 0.55 : opponentGoals >= 3 ? -0.45 : 0) : 0;
    const staminaPen = (p.stamina ?? 95) < 55 ? -0.3 : 0;
    const r = clampR(
      base +
        g * 0.95 +
        cleanSheet +
        staminaPen +
        (yellow ? -0.25 : 0) +
        (red ? -1.4 : 0) +
        (Math.random() - 0.45) * 0.9
    );
    return {
      name: p.name,
      position: p.position,
      rating: r,
      goals: g,
      yellow,
      red,
      injured,
    };
  });

  const rivalOutcome = outcome === 'V' ? 'D' : outcome === 'D' ? 'V' : 'E';
  const rivalList = (rivalRoster.length > 0 ? rivalRoster : ['Arquero', 'Central 1', 'Central 2', 'Lateral Izq', 'Lateral Der', 'Volante 5', 'Interior', 'Enganche', 'Extremo Izq', 'Extremo Der', 'Centrodelantero']).slice(0, 11);
  const rivalRatings: PlayerMatchRating[] = rivalList.map((name, idx) => {
    const pos: Position =
      idx === 0 ? 'POR' : idx <= 4 ? 'DEF' : idx <= 7 ? 'MED' : 'DEL';
    const g = goalsByName(rivalSide, name);
    const yellow = hasCard(rivalSide, name, 'amarilla');
    const red = hasCard(rivalSide, name, 'roja');
    const base = 6.3 + (rivalOutcome === 'V' ? 0.65 : rivalOutcome === 'D' ? -0.5 : 0.08);
    const cleanSheet = pos === 'POR' || pos === 'DEF' ? (userGoals === 0 ? 0.55 : userGoals >= 3 ? -0.45 : 0) : 0;
    const r = clampR(
      base +
        g * 0.95 +
        cleanSheet +
        (yellow ? -0.25 : 0) +
        (red ? -1.4 : 0) +
        (Math.random() - 0.45) * 0.9
    );
    return {
      name,
      position: pos,
      rating: r,
      goals: g,
      yellow,
      red,
    };
  });

  // Pick overall MVP across BOTH teams
  const all = [
    ...userRatings.map((r) => ({ entry: r, team: userTeamName, isUser: true })),
    ...rivalRatings.map((r) => ({ entry: r, team: rivalTeamName, isUser: false })),
  ].sort((a, b) => b.entry.rating + b.entry.goals * 0.15 - (a.entry.rating + a.entry.goals * 0.15));

  const top = all[0] || {
    entry: { name: userStarters[0]?.name || rivalList[0], position: 'DEL' as Position, rating: 7.4, goals: 0 },
    team: userTeamName,
    isUser: true,
  };
  top.entry.isMvp = true;

  userRatings.sort((a, b) => b.rating - a.rating);
  rivalRatings.sort((a, b) => b.rating - a.rating);

  return {
    userRatings,
    rivalRatings,
    mvpName: top.entry.name,
    mvpTeam: top.team,
    mvpRating: top.entry.rating,
  };
}

/**
 * Computes stamina drain for starters and recovery for bench players after a match.
 */
export function applyPostMatchCondition(params: {
  players: Player[];
  incidents: MatchIncident[];
  pressing?: TacticPressing;
  tempo?: TacticTempo;
}): { updatedPlayers: Player[]; alertMessages: string[] } {
  const { players, incidents, pressing = 'Media', tempo = 'Equilibrado' } = params;
  const pressCost = pressing === 'Alta' ? 5 : pressing === 'Baja' ? -3 : 0;
  const tempoCost = tempo === 'Rápido' ? 3 : tempo === 'Pausado' ? -2 : 0;
  const alertMessages: string[] = [];

  const updatedPlayers = players.map((p) => {
    // Decrement existing injury / suspension counters
    let injuryRounds = Math.max(0, (p.injuryRounds || 0) - (p.injuryRounds ? 1 : 0));
    let injuryName = injuryRounds > 0 ? p.injuryName : undefined;
    let suspendedRounds = Math.max(0, (p.suspendedRounds || 0) - (p.suspendedRounds ? 1 : 0));
    let yellowCards = p.yellowCards || 0;
    let stamina = p.stamina ?? 96;

    if (p.onLoan) {
      return { ...p, injuryRounds, injuryName, suspendedRounds, stamina: Math.min(100, stamina + 20) };
    }

    if (p.starter) {
      const ageFactor = p.age >= 32 ? 6 : p.age <= 22 ? -2 : 1;
      const gkSave = p.position === 'POR' ? -10 : 0;
      const drain = Math.max(5, randInt(16, 25) + pressCost + tempoCost + ageFactor + gkSave);
      stamina = Math.max(28, stamina - drain);
    } else {
      stamina = Math.min(100, stamina + randInt(24, 34));
    }

    // Apply match incidents for this player
    for (const inc of incidents) {
      if (inc.playerId !== p.id) continue;
      if (inc.type === 'amarilla') {
        yellowCards += 1;
        if (yellowCards >= 3) {
          yellowCards = 0;
          suspendedRounds = Math.max(suspendedRounds, 1);
          alertMessages.push(`${p.name} cumplió ciclo de amarillas (1 jornada sancionado).`);
        }
      } else if (inc.type === 'roja') {
        suspendedRounds = Math.max(suspendedRounds, inc.roundsOut || 1);
        alertMessages.push(`${p.name} fue expulsado (${suspendedRounds} jornada de sanción).`);
      } else if (inc.type === 'lesion') {
        injuryRounds = Math.max(injuryRounds, inc.roundsOut || 2);
        injuryName = inc.detail.split(' (')[0];
        alertMessages.push(`${p.name} salió lesionado: ${injuryName} (${injuryRounds}j).`);
      }
    }

    // Auto-bench injured or suspended players? Keep starter flag visible so user notices,
    // or auto-swap safely if critical? Leaving it flagged in SquadView lets user pick replacement consciously!
    return {
      ...p,
      stamina,
      injuryRounds,
      injuryName,
      yellowCards,
      suspendedRounds,
    };
  });

  return { updatedPlayers, alertMessages };
}
