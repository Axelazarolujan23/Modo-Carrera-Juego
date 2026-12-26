import { GameState } from './types';
import { calculateCoachLicense, cloneClubsDb } from './clubsDb';
import { buildInitialMarketActivity } from './transferMarket';
import { buildInternationalStandings } from './competitions';
import { generateSeasonSchedule, getRoundDate } from './calendar';
import { DEFAULT_TACTICS, createInitialManagerContract } from './boardroom';
import { DEFAULT_EPS_COUNTRIES, buildEuropeanStandings, buildUefaStandings } from './europeanLeagues';
import { LEAGUES } from './leagues';
import { generateInitialAcademy } from './academy';
import {
  advanceConmebolSeasonByRound,
  advanceUefaBracketsByRound,
  generateFreeAgents,
} from './pressAndWorld';

const STORAGE_KEY = 'sudamerica_manager_v3';

export function loadGameState(): GameState | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (
      !parsed ||
      !Array.isArray(parsed.players) ||
      !parsed.allStandings ||
      !parsed.country ||
      typeof parsed.managerReputation !== 'number'
    ) {
      return null;
    }
    const trophies = parsed.trophies ?? 0;
    const expYears = parsed.managerExperienceYears ?? Math.max(0, (parsed.season ?? 1) - 1);
    const hasValidClubs =
      parsed.clubs && typeof parsed.clubs === 'object' && Object.keys(parsed.clubs).length >= 50;
    const backfilledPlayers = parsed.players.map((p, idx) => ({
      ...p,
      contractYears: typeof p.contractYears === 'number' ? p.contractYears : 1 + (idx % 3),
      releaseClause:
        typeof p.releaseClause === 'number'
          ? p.releaseClause
          : Math.max(1_500_000, Math.round(((p.marketValue || 2_000_000) * 2.1) / 500_000) * 500_000),
      listedForTransfer: Boolean(p.listedForTransfer),
      stamina: typeof p.stamina === 'number' ? p.stamina : 96,
      injuryRounds: typeof p.injuryRounds === 'number' ? p.injuryRounds : 0,
      yellowCards: typeof p.yellowCards === 'number' ? p.yellowCards : 0,
      suspendedRounds: typeof p.suspendedRounds === 'number' ? p.suspendedRounds : 0,
      morale: p.morale || 'Normal',
    }));

    const hasFeed = Array.isArray(parsed.marketFeed) && parsed.marketFeed.length > 0;
    const hasWars = Array.isArray(parsed.activeBiddingWars) && parsed.activeBiddingWars.length > 0;
    const seededMarket =
      hasFeed && hasWars
        ? { marketFeed: parsed.marketFeed, activeBiddingWars: parsed.activeBiddingWars }
        : buildInitialMarketActivity(parsed.globalMarket || [], parsed.clubName || '');

    const userAvgOvr =
      backfilledPlayers.length > 0
        ? Math.round(backfilledPlayers.reduce((s, p) => s + p.overall, 0) / backfilledPlayers.length)
        : 74;
    const defaultTourney =
      parsed.internationalTournament !== undefined
        ? parsed.internationalTournament
        : parsed.division === 1
        ? userAvgOvr >= 75
          ? 'libertadores'
          : 'sudamericana'
        : null;
    const intStandings =
      parsed.internationalStandings &&
      Array.isArray(parsed.internationalStandings.libertadores) &&
      Array.isArray(parsed.internationalStandings.sudamericana)
        ? parsed.internationalStandings
        : buildInternationalStandings(parsed.allStandings, parsed.clubId, userAvgOvr, defaultTourney);

    const resolvedClubs = hasValidClubs ? parsed.clubs : cloneClubsDb();
    const resolvedSeason = parsed.season ?? 1;
    const resolvedRound = parsed.round ?? 1;
    const hasSchedule = Array.isArray(parsed.schedule) && parsed.schedule.length >= 10;
    const resolvedSchedule = hasSchedule
      ? parsed.schedule
      : generateSeasonSchedule({
          season: resolvedSeason,
          country: parsed.country,
          division: parsed.division,
          rivals: parsed.rivals || [],
          internationalTournament: defaultTourney,
          maxRounds: parsed.maxRounds || 16,
        });
    const resolvedContract =
      parsed.managerContract && typeof parsed.managerContract.yearsLeft === 'number'
        ? parsed.managerContract
        : createInitialManagerContract({
            season: resolvedSeason,
            division: parsed.division,
            club: resolvedClubs[parsed.clubId],
            reputation: parsed.managerReputation,
          });
    const resolvedDate =
      typeof parsed.currentDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.currentDate)
        ? parsed.currentDate
        : getRoundDate(resolvedSeason, resolvedRound);

    const resolvedEps =
      Array.isArray(parsed.uefaEpsCountries) && parsed.uefaEpsCountries.length >= 2
        ? parsed.uefaEpsCountries
        : [...DEFAULT_EPS_COUNTRIES];
    const resolvedEuroStandings =
      parsed.europeanStandings && Object.keys(parsed.europeanStandings).length >= 10
        ? parsed.europeanStandings
        : buildEuropeanStandings();
    const resolvedUefaStandings =
      parsed.uefaStandings &&
      Array.isArray(parsed.uefaStandings.champions) &&
      parsed.uefaStandings.champions.length === 36 &&
      Array.isArray(parsed.uefaStandings.europa) &&
      parsed.uefaStandings.europa.length === 36 &&
      Array.isArray(parsed.uefaStandings.conference) &&
      parsed.uefaStandings.conference.length === 36
        ? parsed.uefaStandings
        : buildUefaStandings(resolvedEuroStandings, resolvedEps);

    const resolvedAllStandings = { ...parsed.allStandings };
    for (const lg of LEAGUES) {
      if (!Array.isArray(resolvedAllStandings[lg.id]) || resolvedAllStandings[lg.id].length === 0) {
        resolvedAllStandings[lg.id] = lg.clubs.map((c) => ({
          clubId: c.id,
          name: c.name,
          overall: c.overall,
          played: 0,
          won: 0,
          drawn: 0,
          lost: 0,
          gf: 0,
          ga: 0,
          points: 0,
          isUser: c.id === parsed.clubId,
        }));
      }
    }

    return {
      ...parsed,
      allStandings: resolvedAllStandings,
      currentDate: resolvedDate,
      schedule: resolvedSchedule,
      tactics: parsed.tactics ?? { ...DEFAULT_TACTICS },
      managerContract: resolvedContract,
      pendingBoardMeeting: parsed.pendingBoardMeeting ?? null,
      lastBoardTalkRound: parsed.lastBoardTalkRound ?? 0,
      triggeredMilestones: Array.isArray(parsed.triggeredMilestones) ? parsed.triggeredMilestones : [],
      europeanStandings: resolvedEuroStandings,
      uefaStandings: resolvedUefaStandings,
      uefaEpsCountries: resolvedEps,
      players: backfilledPlayers,
      internationalTournament: defaultTourney,
      internationalStandings: intStandings,
      careerWins: parsed.careerWins ?? 0,
      careerDraws: parsed.careerDraws ?? 0,
      careerLosses: parsed.careerLosses ?? 0,
      careerPromotions: parsed.careerPromotions ?? 0,
      careerIntMatches: parsed.careerIntMatches ?? 0,
      recentForm: Array.isArray(parsed.recentForm) ? parsed.recentForm : [],
      blockedJobs: parsed.blockedJobs && typeof parsed.blockedJobs === 'object' ? parsed.blockedJobs : {},
      clubs: resolvedClubs,
      clubRosters: parsed.clubRosters && typeof parsed.clubRosters === 'object' ? parsed.clubRosters : {},
      clubOveralls: parsed.clubOveralls && typeof parsed.clubOveralls === 'object' ? parsed.clubOveralls : {},
      managerExperienceYears: expYears,
      managerLicenseLevel:
        parsed.managerLicenseLevel ??
        calculateCoachLicense(expYears, trophies, parsed.managerReputation),
      managerStyle: parsed.managerStyle ?? 'equilibrado',
      boardTrust: typeof parsed.boardTrust === 'number' ? parsed.boardTrust : 72,
      marketFeed: seededMarket.marketFeed,
      activeBiddingWars: seededMarket.activeBiddingWars,
      youthAcademy:
        Array.isArray(parsed.youthAcademy) && parsed.youthAcademy.length > 0
          ? parsed.youthAcademy
          : generateInitialAcademy(parsed.country, 6, resolvedClubs[parsed.clubId]?.youthAcademy ?? 6),
      preAgreements: Array.isArray(parsed.preAgreements) ? parsed.preAgreements : [],
      seasonAwards: Array.isArray(parsed.seasonAwards) ? parsed.seasonAwards : [],
      trophyCabinet: Array.isArray(parsed.trophyCabinet) ? parsed.trophyCabinet : [],
      conmebolSeason:
        parsed.conmebolSeason ||
        advanceConmebolSeasonByRound(undefined, resolvedAllStandings, Math.max(1, resolvedRound - 1)),
      uefaBrackets:
        parsed.uefaBrackets ||
        advanceUefaBracketsByRound(resolvedUefaStandings, undefined, Math.max(1, resolvedRound - 1)),
      globalMarket:
        (parsed.globalMarket || []).some((m) => m.isFreeAgent)
          ? parsed.globalMarket
          : [...generateFreeAgents(parsed.country, parsed.division, 10), ...(parsed.globalMarket || [])],
      pressNews: Array.isArray(parsed.pressNews) ? parsed.pressNews : [],
      coachCarousel: Array.isArray(parsed.coachCarousel) ? parsed.coachCarousel : [],
      clubStreaks: Array.isArray(parsed.clubStreaks) ? parsed.clubStreaks : [],
      pendingPressConference: parsed.pendingPressConference ?? null,
    };
  } catch {
    return null;
  }
}

export function saveGameState(state: GameState): string {
  const timestamp = new Date().toISOString();
  try {
    const payload: GameState = { ...state, lastSavedAt: timestamp };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota errors gracefully
  }
  return timestamp;
}

export function clearGameState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function formatSavedTime(iso: string | null): string {
  if (!iso) return 'Sin guardar';
  try {
    const d = new Date(iso);
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const ss = String(d.getSeconds()).padStart(2, '0');
    return `${hh}:${mm}:${ss}`;
  } catch {
    return 'Guardado';
  }
}
