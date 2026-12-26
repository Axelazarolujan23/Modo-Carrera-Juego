import { AwardRecipient, BestXIEntry, GameState, Position, SeasonAwardsRecord } from './types';
import { LEAGUES } from './leagues';
import { EUROPEAN_LEAGUES } from './europeanLeagues';

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

const EU_STARS_BY_POS: Record<Position, Array<{ name: string; club: string; rating: number }>> = {
  POR: [
    { name: 'Thibaut Courtois', club: 'Real Madrid', rating: 90 },
    { name: 'Alisson Becker', club: 'Liverpool', rating: 89 },
    { name: 'Gianluigi Donnarumma', club: 'Paris Saint-Germain', rating: 89 },
    { name: 'Mike Maignan', club: 'AC Milan', rating: 88 },
    { name: 'Manuel Neuer', club: 'Bayern Múnich', rating: 87 },
  ],
  DEF: [
    { name: 'Rúben Dias', club: 'Manchester City', rating: 89 },
    { name: 'Virgil van Dijk', club: 'Liverpool', rating: 89 },
    { name: 'William Saliba', club: 'Arsenal', rating: 88 },
    { name: 'Antonio Rüdiger', club: 'Real Madrid', rating: 88 },
    { name: 'Achraf Hakimi', club: 'Paris Saint-Germain', rating: 87 },
    { name: 'Alessandro Bastoni', club: 'Inter de Milán', rating: 87 },
    { name: 'Theo Hernández', club: 'AC Milan', rating: 87 },
    { name: 'Dani Carvajal', club: 'Real Madrid', rating: 86 },
  ],
  MED: [
    { name: 'Jude Bellingham', club: 'Real Madrid', rating: 91 },
    { name: 'Rodri', club: 'Manchester City', rating: 91 },
    { name: 'Pedri', club: 'FC Barcelona', rating: 88 },
    { name: 'Martin Ødegaard', club: 'Arsenal', rating: 88 },
    { name: 'Nicolò Barella', club: 'Inter de Milán', rating: 87 },
    { name: 'Jamal Musiala', club: 'Bayern Múnich', rating: 89 },
    { name: 'Federico Valverde', club: 'Real Madrid', rating: 89 },
  ],
  DEL: [
    { name: 'Kylian Mbappé', club: 'Real Madrid', rating: 92 },
    { name: 'Vinícius Jr.', club: 'Real Madrid', rating: 91 },
    { name: 'Erling Haaland', club: 'Manchester City', rating: 92 },
    { name: 'Lamine Yamal', club: 'FC Barcelona', rating: 89 },
    { name: 'Harry Kane', club: 'Bayern Múnich', rating: 90 },
    { name: 'Lautaro Martínez', club: 'Inter de Milán', rating: 89 },
    { name: 'Mohamed Salah', club: 'Liverpool', rating: 89 },
  ],
};

function buildBestXI_EU(state: GameState): BestXIEntry[] {
  const pickTop = (pos: Position, count: number): BestXIEntry[] => {
    const pool = [...EU_STARS_BY_POS[pos]].sort(
      (a, b) => b.rating + Math.random() * 2.5 - (a.rating + Math.random() * 2.5)
    );
    return pool.slice(0, count).map((p) => ({
      pos,
      name: p.name,
      club: p.club,
      overall: p.rating,
    }));
  };

  // Keep reference to state in case a former SA star is in UEFA winner
  void state;
  return [
    ...pickTop('POR', 1),
    ...pickTop('DEF', 4),
    ...pickTop('MED', 3),
    ...pickTop('DEL', 3),
  ];
}

function buildBestXI_SA(state: GameState): BestXIEntry[] {
  const candidatesByPos: Record<Position, BestXIEntry[]> = {
    POR: [],
    DEF: [],
    MED: [],
    DEL: [],
  };

  // User players can make the SA Best XI if they shine!
  for (const p of state.players) {
    if (p.onLoan) continue;
    const score = p.overall + Math.min(8, p.goals * 0.45) + (p.avgRating - 6.5) * 2.2;
    if (score >= 75) {
      candidatesByPos[p.position].push({
        pos: p.position,
        name: p.name,
        club: state.clubName,
        overall: Math.round(score),
        isUserPlayer: true,
      });
    }
  }

  // Pull real rosters from top South American Division 1 clubs
  const saClubs = LEAGUES.filter((l) => l.division === 1).flatMap((l) => l.clubs);
  const topSA = [...saClubs].sort((a, b) => b.overall - a.overall).slice(0, 26);

  for (const club of topSA) {
    if (club.id === state.clubId) continue;
    const roster = state.clubRosters?.[club.id] || club.roster;
    roster.slice(0, 5).forEach((name, idx) => {
      const pos: Position = idx === 0 ? 'POR' : idx <= 2 ? 'DEF' : idx === 3 ? 'MED' : 'DEL';
      const ovr = Math.min(87, Math.max(72, (state.clubOveralls?.[club.id] ?? club.overall) + (idx === 4 ? 3 : idx === 3 ? 2 : 0)));
      candidatesByPos[pos].push({
        pos,
        name,
        club: club.name,
        overall: ovr,
      });
    });
  }

  const pickBest = (pos: Position, count: number): BestXIEntry[] => {
    const seen = new Set<string>();
    const sorted = candidatesByPos[pos].sort(
      (a, b) => b.overall + Math.random() * 2.8 - (a.overall + Math.random() * 2.8)
    );
    const out: BestXIEntry[] = [];
    for (const entry of sorted) {
      if (seen.has(entry.name)) continue;
      seen.add(entry.name);
      out.push(entry);
      if (out.length >= count) break;
    }
    return out;
  };

  return [
    ...pickBest('POR', 1),
    ...pickBest('DEF', 4),
    ...pickBest('MED', 3),
    ...pickBest('DEL', 3),
  ];
}

export function computeSeasonAwards(state: GameState): SeasonAwardsRecord {
  const bestXI_EU = buildBestXI_EU(state);
  const bestXI_SA = buildBestXI_SA(state);

  const euAttackers = bestXI_EU.filter((p) => p.pos === 'DEL' || p.pos === 'MED');
  const bdWinner = pick(euAttackers.slice(0, 4));
  const bestCandidates = euAttackers.filter((p) => p.name !== bdWinner.name);
  const tbWinner = Math.random() < 0.45 ? bdWinner : pick(bestCandidates.length > 0 ? bestCandidates : euAttackers);

  const userTopScorer = [...state.players]
    .filter((p) => !p.onLoan)
    .sort((a, b) => b.goals - a.goals || b.overall - a.overall)[0];

  const saTopForward = bestXI_SA.find((p) => p.pos === 'DEL') || bestXI_SA[bestXI_SA.length - 1];
  const reyWinner: AwardRecipient =
    userTopScorer && userTopScorer.goals >= 14 && userTopScorer.overall >= 76
      ? {
          name: userTopScorer.name,
          club: state.clubName,
          region: 'SA',
          position: userTopScorer.position,
          rating: userTopScorer.overall,
          statLabel: `${userTopScorer.goals} goles · Media ${userTopScorer.avgRating.toFixed(1)}`,
          isUserPlayer: true,
        }
      : {
          name: saTopForward.name,
          club: saTopForward.club,
          region: 'SA',
          position: saTopForward.pos,
          rating: saTopForward.overall,
          statLabel: `${15 + Math.floor(Math.random() * 11)} goles en la temporada`,
          isUserPlayer: saTopForward.isUserPlayer,
        };

  const euBootGoals = 28 + Math.floor(Math.random() * 14);
  const euBootCandidate = bestXI_EU.find((p) => p.pos === 'DEL') || bdWinner;
  const goldenBoot: AwardRecipient =
    userTopScorer && userTopScorer.goals >= euBootGoals
      ? {
          name: userTopScorer.name,
          club: state.clubName,
          region: 'SA',
          position: userTopScorer.position,
          rating: userTopScorer.overall,
          statLabel: `${userTopScorer.goals} goles oficiales`,
          isUserPlayer: true,
        }
      : {
          name: euBootCandidate.name,
          club: euBootCandidate.club,
          region: 'EU',
          position: euBootCandidate.pos,
          rating: euBootCandidate.overall,
          statLabel: `${euBootGoals} goles oficiales`,
        };

  const userTable = state.allStandings[state.leagueId] || [];
  const userRank = Math.max(1, userTable.findIndex((r) => r.clubId === state.clubId) + 1);
  const leagueChampion = userTable[0]?.name || state.clubName;

  const libLeader = state.internationalStandings?.libertadores?.[0]?.name || 'Palmeiras';
  const sudLeader = state.internationalStandings?.sudamericana?.[0]?.name || 'Independiente del Valle';
  const uclLeader =
    state.uefaStandings?.champions?.[0]?.name ||
    EUROPEAN_LEAGUES[0]?.clubs[0]?.name ||
    'Real Madrid';

  return {
    season: state.season,
    ballonDor: {
      name: bdWinner.name,
      club: bdWinner.club,
      region: 'EU',
      position: bdWinner.pos,
      rating: bdWinner.overall,
      statLabel: `${22 + Math.floor(Math.random() * 14)}G · ${8 + Math.floor(Math.random() * 10)}A en temporada`,
    },
    theBest: {
      name: tbWinner.name,
      club: tbWinner.club,
      region: 'EU',
      position: tbWinner.pos,
      rating: tbWinner.overall,
      statLabel: 'Votación capitanes, DTs y prensa FIFA',
    },
    reyDeAmerica: reyWinner,
    goldenBoot,
    bestXI_EU,
    bestXI_SA,
    leagueChampion,
    libertadoresChampion: libLeader,
    sudamericanaChampion: sudLeader,
    championsChampion: uclLeader,
    userClubName: state.clubName,
    userRank,
  };
}
