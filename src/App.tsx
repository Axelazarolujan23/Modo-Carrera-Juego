import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Briefcase, Home, Save, Volume2, VolumeX } from 'lucide-react';
import {
  advanceToNewSeason,
  autoSelectStartingXI,
  calculateTeamRating,
  calculateWageBill,
  createClubGameState,
  createEuropeanClubGameState,
  createInitialState,
  formatCurrency,
  generateJobOffers,
  generateRegionalScouts,
  getCompetitionLabel,
  pickRivalForCompetition,
  simulateDays,
  simulateNextMatch,
  simulateToRound,
} from './game/engine';
import {
  daysBetween,
  formatShortDateEs,
  getActiveWindowCloseDate,
  getTransferWindowStatus,
} from './game/calendar';
import { estimateSalary } from './game/data';
import { COUNTRY_META, findClubAnywhere } from './game/leagues';
import {
  calculatePlayerValuations,
  formatCompactEuro,
} from './game/valuation';
import {
  DivisionLevel,
  GameState,
  JobOffer,
  LoanDetails,
  ManagerContract,
  MarketPlayer,
  MatchResult,
  NavTab,
  Player,
  Position,
  SouthAmericanCountry,
  TeamTactics,
} from './game/types';
import { SquadRole } from './game/negotiation';
import {
  BoardObjective,
  ClubJobProfile,
  buildClubJobProfile,
} from './game/career';
import {
  clearGameState,
  formatSavedTime,
  loadGameState,
  saveGameState,
} from './game/storage';
import { playClick, playFullTimeTone, playGoalChime, playWhistle } from './game/audio';
import { SquadView } from './components/SquadView';
import { CalendarView } from './components/CalendarView';
import { MatchSubLogEntry, MatchView } from './components/MatchView';
import { MarketView } from './components/MarketView';
import { LeaguesView } from './components/LeaguesView';
import { ClubsDbView } from './components/ClubsDbView';
import { FinancesView } from './components/FinancesView';
import { NegotiationModal } from './components/NegotiationModal';
import { JobInterviewModal } from './components/JobInterviewModal';
import { PlayerContractModal } from './components/PlayerContractModal';
import { BoardroomModal } from './components/BoardroomModal';
import { PendingSaleRequest, SaleDecisionModal } from './components/SaleDecisionModal';
import { MainMenuView, NewCareerConfig } from './components/MainMenuView';
import { evaluatePlayerSaleAgreement } from './game/saleDecision';
import { applyRealTransferToClubs } from './game/transferMarket';
import { CoachProfile, PreferredCoachStyle } from './game/clubsDb';
import {
  generateInitialAcademy,
  generateYouthProspect,
  promoteYouthToPlayer,
  trainYouthProspect,
} from './game/academy';
import { createPreAgreement } from './game/dynamicMarket';
import { computeSeasonAwards } from './game/awards';
import { PressView } from './components/PressView';
import { NationalTeamsView } from './components/NationalTeamsView';
import { UnemployedPanel } from './components/UnemployedPanel';
import {
  advanceConmebolSeasonByRound,
  advanceUefaBracketsByRound,
  generateFreeAgents,
  generateWeeklyWorldDigest,
} from './game/pressAndWorld';
import {
  applyForNationalTeam,
  buildInitialNationalWorld,
  generateNationalPool,
  generateNationalProposals,
  getFifaWindowStatus,
  organizeNationalFriendly,
  playNationalWindowMatch,
} from './game/nationalTeams';
import { advanceDomesticCupByRound } from './game/worldExtras';

const BOOST_COST = 1_200_000;
const SCOUT_COST = 300_000;
const YOUTH_SCOUT_COST = 350_000;
const YOUTH_TRAIN_COST = 200_000;
const CALM_REBELLION_BONUS = 250_000;

function ensureWorldInitialized(base: GameState): GameState {
  const hasFreeAgents = base.globalMarket.some((p) => p.isFreeAgent);
  const globalMarket = hasFreeAgents
    ? base.globalMarket
    : [...generateFreeAgents(base.country, base.division, 10), ...base.globalMarket];
  const youthAcademy =
    base.youthAcademy && base.youthAcademy.length > 0
      ? base.youthAcademy
      : generateInitialAcademy(
          base.country,
          6,
          base.clubs[base.clubId]?.youthAcademy ?? 6
        );
  const conmebolSeason =
    base.conmebolSeason || advanceConmebolSeasonByRound(undefined, base.allStandings, base.round);
  const uefaBrackets =
    base.uefaBrackets || advanceUefaBracketsByRound(base.uefaStandings, undefined, base.round);
  const year = Number((base.currentDate || '2026-01-01').slice(0, 4)) || 2026;
  const nationalWorld =
    base.nationalWorld &&
    base.nationalWorld.teams.length >= 100 &&
    base.nationalWorld.tournaments.every((t) => Boolean(t.startDate))
      ? {
          ...base.nationalWorld,
          proposals:
            base.nationalWorld.proposals && base.nationalWorld.proposals.length > 0
              ? base.nationalWorld.proposals
              : generateNationalProposals(
                  base.nationalWorld.teams,
                  base.managerReputation,
                  base.trophies
                ),
          activeWindow: getFifaWindowStatus(base.currentDate),
        }
      : {
          ...buildInitialNationalWorld(year),
          managedTeamId: base.nationalWorld?.managedTeamId ?? null,
          pool: base.nationalWorld?.pool ?? [],
          results: base.nationalWorld?.results ?? [],
          activeWindow: getFifaWindowStatus(base.currentDate),
        };
  const domesticCups = { ...(base.domesticCups || {}) };
  if (!domesticCups[base.country]) {
    domesticCups[base.country] = advanceDomesticCupByRound(
      undefined,
      base.country,
      base.allStandings,
      base.round,
      base.clubName
    );
  }

  const patched: GameState = {
    ...base,
    globalMarket,
    youthAcademy,
    conmebolSeason,
    uefaBrackets,
    nationalWorld,
    domesticCups,
    fanMood: base.fanMood ?? 65,
    classicHistory: base.classicHistory || [],
    pressProfile: base.pressProfile || { conservador: 0, ambicioso: 0, polemico: 0, protector: 0 },
    coachApproaches: base.coachApproaches || [],
    transferClauses: base.transferClauses || [],
  };

  if (patched.pressNews && patched.pressNews.length > 0 && patched.clubStreaks && patched.clubStreaks.length > 0) {
    return patched;
  }
  const digest = generateWeeklyWorldDigest(patched);
  return {
    ...patched,
    pressNews: patched.pressNews && patched.pressNews.length > 0 ? patched.pressNews : digest.pressNews,
    coachCarousel:
      patched.coachCarousel && patched.coachCarousel.length > 0
        ? patched.coachCarousel
        : digest.coachCarousel,
    clubStreaks:
      patched.clubStreaks && patched.clubStreaks.length > 0 ? patched.clubStreaks : digest.clubStreaks,
    pendingPressConference:
      patched.pendingPressConference !== undefined
        ? patched.pendingPressConference
        : digest.pressConference,
  };
}

export default function App() {
  const initialSaveRef = useRef<GameState | null | undefined>(undefined);
  if (initialSaveRef.current === undefined) {
    initialSaveRef.current = loadGameState();
  }
  const [screen, setScreen] = useState<'menu' | 'game'>('menu');
  const [savedPreview, setSavedPreview] = useState<GameState | null>(() => initialSaveRef.current ?? null);
  const [state, setState] = useState<GameState>(() =>
    ensureWorldInitialized(initialSaveRef.current || createInitialState())
  );
  const [activeTab, setActiveTab] = useState<NavTab>('mercado');
  const [isSimulating, setIsSimulating] = useState(false);
  const [matchMode, setMatchMode] = useState<'sim' | 'play'>('sim');
  const [matchSpeed, setMatchSpeed] = useState<1 | 2 | 3>(1);
  const [isHalftime, setIsHalftime] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [subsUsed, setSubsUsed] = useState(0);
  const [matchSubLog, setMatchSubLog] = useState<MatchSubLogEntry[]>([]);
  const [simMinute, setSimMinute] = useState(0);
  const [activeMatch, setActiveMatch] = useState<MatchResult | null>(
    () => state.matchHistory[0] || null
  );
  const [negotiatingPlayer, setNegotiatingPlayer] = useState<MarketPlayer | null>(null);
  const [managingPlayerId, setManagingPlayerId] = useState<string | null>(null);
  const [managingInitialTab, setManagingInitialTab] = useState<'renovar' | 'ceder' | 'transferible' | 'rescindir' | undefined>(undefined);
  const [pendingSale, setPendingSale] = useState<PendingSaleRequest | null>(null);
  const [interviewProfile, setInterviewProfile] = useState<ClubJobProfile | null>(null);
  const [boardroomOpen, setBoardroomOpen] = useState(false);
  const [blockedNegotiations, setBlockedNegotiations] = useState<Record<string, number>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const simIntervalRef = useRef<number | null>(null);
  const pendingStateRef = useRef<GameState | null>(null);
  const pendingMatchRef = useRef<MatchResult | null>(null);
  const pendingFiredNoticeRef = useRef<string | null>(null);
  const pendingLoanNoticeRef = useRef<string | null>(null);
  const pendingMarketHeadlineRef = useRef<string | null>(null);
  const playedGoalIndicesRef = useRef<Set<number>>(new Set());
  const noticeTimerRef = useRef<number | null>(null);
  const matchSpeedRef = useRef<1 | 2 | 3>(1);
  const isPausedRef = useRef(false);
  const halftimeTriggeredRef = useRef(false);
  const matchModeRef = useRef<'sim' | 'play'>('sim');
  const livePlayersRef = useRef<Player[]>(state.players);
  const liveTacticsRef = useRef<TeamTactics>(state.tactics);
  const soundEnabledRef = useRef(state.soundEnabled);

  useEffect(() => {
    livePlayersRef.current = state.players;
    liveTacticsRef.current = state.tactics;
    soundEnabledRef.current = state.soundEnabled;
  }, [state.players, state.tactics, state.soundEnabled]);

  useEffect(() => {
    if (screen !== 'game') return;
    saveGameState(state);
  }, [state, screen]);

  useEffect(() => {
    return () => {
      if (simIntervalRef.current !== null) window.clearInterval(simIntervalRef.current);
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const showNotice = useCallback((message: string) => {
    setNotice(message);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3800);
  }, []);

  const handleManualSave = useCallback(() => {
    const ts = saveGameState(state);
    setState((prev) => ({ ...prev, lastSavedAt: ts }));
    playClick(state.soundEnabled);
    showNotice(`Partida guardada (${formatSavedTime(ts)}).`);
  }, [state, showNotice]);

  const teamRating = useMemo(() => calculateTeamRating(state.players), [state.players]);
  const wageBill = useMemo(() => calculateWageBill(state.players), [state.players]);
  const managingPlayer = useMemo(
    () => (managingPlayerId ? state.players.find((p) => p.id === managingPlayerId) || null : null),
    [managingPlayerId, state.players]
  );
  const coachProfile: CoachProfile = useMemo(
    () => ({
      reputation: state.managerReputation,
      titles: state.trophies,
      experienceYears: state.managerExperienceYears,
      licenseLevel: state.managerLicenseLevel,
      style: state.managerStyle,
    }),
    [
      state.managerReputation,
      state.trophies,
      state.managerExperienceYears,
      state.managerLicenseLevel,
      state.managerStyle,
    ]
  );

  const nextRival = useMemo(() => {
    const found = findClubAnywhere(state.nextRivalId);
    if (found) {
      return {
        id: found.club.id,
        name: found.club.name,
        city: found.club.city,
        stadium: found.club.stadium,
        overall: state.clubOveralls?.[found.club.id] ?? found.club.overall,
        style: found.club.style,
        roster: state.clubRosters?.[found.club.id]
          ? [...state.clubRosters[found.club.id]]
          : [...found.club.roster],
        country: found.league.country,
        division: found.league.division,
        budget: found.club.budget,
      };
    }
    return pickRivalForCompetition(state.nextCompetition, state.country, state.rivals);
  }, [state.nextRivalId, state.nextCompetition, state.country, state.rivals, state.clubOveralls, state.clubRosters]);

  const nextCompetitionLabel = useMemo(
    () =>
      getCompetitionLabel(
        state.nextCompetition,
        state.country,
        state.division,
        state.internationalTournament
      ),
    [state.nextCompetition, state.country, state.division, state.internationalTournament]
  );

  const activeTable = useMemo(
    () => state.allStandings[state.leagueId] || [],
    [state.allStandings, state.leagueId]
  );

  const userRank = useMemo(() => {
    const idx = activeTable.findIndex((r) => r.clubId === state.clubId);
    return idx >= 0 ? idx + 1 : 1;
  }, [activeTable, state.clubId]);

  const userPoints = useMemo(() => {
    const row = activeTable.find((r) => r.clubId === state.clubId);
    return row ? row.points : 0;
  }, [activeTable, state.clubId]);

  const finalizeSimulation = useCallback(() => {
    if (simIntervalRef.current !== null) {
      window.clearInterval(simIntervalRef.current);
      simIntervalRef.current = null;
    }

    const finishedState = pendingStateRef.current;
    const finishedMatch = pendingMatchRef.current;
    const firedMsg = pendingFiredNoticeRef.current;
    const loanMsg = pendingLoanNoticeRef.current;
    const marketMsg = pendingMarketHeadlineRef.current;
    if (finishedState && finishedMatch) {
      let mergedState = finishedState;
      if (matchModeRef.current === 'play') {
        const liveById = new Map(livePlayersRef.current.map((p) => [p.id, p]));
        mergedState = {
          ...finishedState,
          tactics: liveTacticsRef.current,
          players: finishedState.players.map((p) => {
            const live = liveById.get(p.id);
            if (!live) return p;
            return {
              ...p,
              starter: live.starter,
              lineupSlot: live.lineupSlot,
              position: live.position,
            };
          }),
        };
      }
      setState(mergedState);
      setActiveMatch(finishedMatch);
      setSimMinute(90);
      setBlockedNegotiations((prev) => {
        const next: Record<string, number> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (v > 1) next[k] = v - 1;
        }
        return next;
      });
      playFullTimeTone(mergedState.soundEnabled, finishedMatch.outcome);
      if (firedMsg) {
        showNotice(firedMsg);
        setActiveTab('ligas');
      } else if (mergedState.pendingBoardMeeting && mergedState.pendingBoardMeeting.id !== state.pendingBoardMeeting?.id) {
        setBoardroomOpen(true);
        showNotice(`La directiva solicita hablar contigo: ${mergedState.pendingBoardMeeting.title}.`);
      } else if (loanMsg) {
        showNotice(loanMsg);
      } else if (marketMsg) {
        showNotice(marketMsg);
      }
    }

    pendingStateRef.current = null;
    pendingMatchRef.current = null;
    pendingFiredNoticeRef.current = null;
    pendingLoanNoticeRef.current = null;
    pendingMarketHeadlineRef.current = null;
    isPausedRef.current = false;
    halftimeTriggeredRef.current = false;
    setIsHalftime(false);
    setIsPaused(false);
    setIsSimulating(false);
  }, [showNotice, state.pendingBoardMeeting?.id]);

  const startPreparedMatch = useCallback(
    (mode: 'sim' | 'play') => {
      if (isSimulating) return;
      if (state.isUnemployed) {
        setActiveTab('plantilla');
        showNotice('Estás sin club. Avanza el tiempo o acepta una oferta para volver a dirigir.');
        return;
      }
      if (state.seasonFinished) {
        setActiveTab('partido');
        return;
      }

      const { nextState, match, firedNotice, loanNotice, marketHeadline } = simulateNextMatch(state);
      pendingStateRef.current = nextState;
      pendingMatchRef.current = match;
      pendingFiredNoticeRef.current = firedNotice || null;
      pendingLoanNoticeRef.current = loanNotice || null;
      pendingMarketHeadlineRef.current = marketHeadline || null;
      playedGoalIndicesRef.current = new Set();

      matchModeRef.current = mode;
      setMatchMode(mode);
      isPausedRef.current = false;
      halftimeTriggeredRef.current = false;
      setIsHalftime(false);
      setIsPaused(false);
      setSubsUsed(0);
      setMatchSubLog([]);

      setActiveMatch(match);
      setActiveTab('partido');
      setSimMinute(0);
      setIsSimulating(true);
      playWhistle(state.soundEnabled);

      if (mode === 'sim') {
        let currentMin = 0;
        simIntervalRef.current = window.setInterval(() => {
          currentMin += 5;
          if (currentMin >= 90) {
            finalizeSimulation();
            return;
          }
          match.goals.forEach((g, idx) => {
            if (g.minute <= currentMin && !playedGoalIndicesRef.current.has(idx)) {
              playedGoalIndicesRef.current.add(idx);
              const isUserGoal =
                (match.isUserHome && g.team === 'home') || (!match.isUserHome && g.team === 'away');
              playGoalChime(soundEnabledRef.current, isUserGoal);
            }
          });
          setSimMinute(currentMin);
        }, 85);
        return;
      }

      // Live played match: 1 min 45 s (105,000 ms) at x1 speed, with x2/x3 toggles and auto-pause at 45'
      const FULL_MATCH_MS = 105_000;
      const TICK_MS = 250;
      let elapsedMs = 0;
      let lastShownMin = 0;

      simIntervalRef.current = window.setInterval(() => {
        if (isPausedRef.current) return;

        elapsedMs += TICK_MS * matchSpeedRef.current;
        const nextMin = Math.min(90, Math.floor((elapsedMs / FULL_MATCH_MS) * 90));

        if (!halftimeTriggeredRef.current && nextMin >= 45) {
          halftimeTriggeredRef.current = true;
          elapsedMs = FULL_MATCH_MS / 2;
          lastShownMin = 45;
          isPausedRef.current = true;
          setIsPaused(true);
          setIsHalftime(true);
          match.goals.forEach((g, idx) => {
            if (g.minute <= 45 && !playedGoalIndicesRef.current.has(idx)) {
              playedGoalIndicesRef.current.add(idx);
              const isUserGoal =
                (match.isUserHome && g.team === 'home') || (!match.isUserHome && g.team === 'away');
              playGoalChime(soundEnabledRef.current, isUserGoal);
            }
          });
          setSimMinute(45);
          playWhistle(soundEnabledRef.current);
          return;
        }

        if (nextMin >= 90) {
          finalizeSimulation();
          return;
        }

        if (nextMin !== lastShownMin) {
          lastShownMin = nextMin;
          match.goals.forEach((g, idx) => {
            if (g.minute <= nextMin && !playedGoalIndicesRef.current.has(idx)) {
              playedGoalIndicesRef.current.add(idx);
              const isUserGoal =
                (match.isUserHome && g.team === 'home') || (!match.isUserHome && g.team === 'away');
              playGoalChime(soundEnabledRef.current, isUserGoal);
            }
          });
          setSimMinute(nextMin);
        }
      }, TICK_MS);
    },
    [isSimulating, state, finalizeSimulation]
  );

  const handleSimulateMatch = useCallback(() => startPreparedMatch('sim'), [startPreparedMatch]);
  const handlePlayMatch = useCallback(() => startPreparedMatch('play'), [startPreparedMatch]);

  const handleSetMatchSpeed = useCallback((speed: 1 | 2 | 3) => {
    playClick(soundEnabledRef.current);
    matchSpeedRef.current = speed;
    setMatchSpeed(speed);
  }, []);

  const handleTogglePause = useCallback(() => {
    if (isHalftime) return;
    playClick(soundEnabledRef.current);
    const nextPaused = !isPausedRef.current;
    isPausedRef.current = nextPaused;
    setIsPaused(nextPaused);
  }, [isHalftime]);

  const handleResumeMatch = useCallback(() => {
    playWhistle(soundEnabledRef.current);
    setIsHalftime(false);
    isPausedRef.current = false;
    setIsPaused(false);
  }, []);

  const handleLiveSubstitution = useCallback(
    (outPlayerId: string, inPlayerId: string) => {
      if (subsUsed >= 5) {
        showNotice('Ya agotaste los 5 cambios permitidos en este partido.');
        return;
      }
      const outP = state.players.find((p) => p.id === outPlayerId);
      const inP = state.players.find((p) => p.id === inPlayerId);
      if (!outP || !inP || !outP.starter || inP.starter) return;
      playClick(state.soundEnabled);
      setState((prev) => ({
        ...prev,
        players: prev.players.map((p) => {
          if (p.id === outPlayerId) return { ...p, starter: false, lineupSlot: undefined };
          if (p.id === inPlayerId) return { ...p, starter: true, lineupSlot: outP.lineupSlot };
          return p;
        }),
      }));
      setSubsUsed((c) => c + 1);
      setMatchSubLog((prev) => [
        ...prev,
        { minute: simMinute, outName: outP.name, inName: inP.name },
      ]);
      showNotice(`Cambio (${subsUsed + 1}/5): entra ${inP.name} por ${outP.name}.`);
    },
    [subsUsed, state.players, state.soundEnabled, simMinute, showNotice]
  );

  const handleSwapPlayers = useCallback(
    (idA: string, idB: string, slotA?: number, slotB?: number) => {
      if (idA === idB) return;
      playClick(state.soundEnabled);
      setState((prev) => {
        const pA = prev.players.find((p) => p.id === idA);
        const pB = prev.players.find((p) => p.id === idB);
        if (!pA || !pB || pA.onLoan || pB.onLoan) return prev;

        const targetSlotA = slotB ?? pB.lineupSlot;
        const targetSlotB = slotA ?? pA.lineupSlot;

        return {
          ...prev,
          players: prev.players.map((p) => {
            if (p.id === idA) {
              return {
                ...p,
                starter: pB.starter,
                lineupSlot: pB.starter ? targetSlotA : undefined,
              };
            }
            if (p.id === idB) {
              return {
                ...p,
                starter: pA.starter,
                lineupSlot: pA.starter ? targetSlotB : undefined,
              };
            }
            return p;
          }),
        };
      });
    },
    [state.soundEnabled]
  );

  const handleChangePlayerPosition = useCallback(
    (playerId: string, nextPos: Position) => {
      playClick(state.soundEnabled);
      setState((prev) => {
        const target = prev.players.find((p) => p.id === playerId);
        if (!target || target.onLoan || target.position === nextPos) return prev;
        showNotice(`${target.name} ahora juega como ${nextPos}.`);
        return {
          ...prev,
          players: prev.players.map((p) =>
            p.id === playerId ? { ...p, position: nextPos } : p
          ),
        };
      });
    },
    [state.soundEnabled, showNotice]
  );

  const handleToggleStarter = useCallback((playerId: string) => {
    playClick(state.soundEnabled);
    setState((prev) => {
      const target = prev.players.find((p) => p.id === playerId);
      if (!target || target.onLoan) return prev;
      const starterCount = prev.players.filter((p) => p.starter && !p.onLoan).length;
      if (!target.starter && starterCount >= 11) {
        showNotice('Ya tienes 11 titulares. Pasa a un jugador a suplente primero.');
        return prev;
      }
      return {
        ...prev,
        players: prev.players.map((p) =>
          p.id === playerId ? { ...p, starter: !p.starter } : p
        ),
      };
    });
  }, [state.soundEnabled, showNotice]);

  const handleAutoSelectXI = useCallback(() => {
    playClick(state.soundEnabled);
    setState((prev) => ({
      ...prev,
      players: autoSelectStartingXI(prev.players).map((p) => ({ ...p, lineupSlot: undefined })),
    }));
    showNotice('Once titular optimizado automáticamente.');
  }, [state.soundEnabled, showNotice]);

  const handleQuickToggleListed = useCallback((playerId: string) => {
    setState((prev) => {
      const player = prev.players.find((p) => p.id === playerId);
      if (!player || player.onLoan) return prev;
      playClick(prev.soundEnabled);
      const nextListed = !player.listedForTransfer;
      const asking = player.askingPrice && player.askingPrice > 0 ? player.askingPrice : Math.max(500_000, player.marketValue);
      showNotice(
        nextListed
          ? `${player.name} puesto en transferible. Las ofertas de clubes llegarán con el avance de las jornadas.`
          : `${player.name} retirado de la lista de transferibles.`
      );
      return {
        ...prev,
        players: prev.players.map((p) =>
          p.id === playerId ? { ...p, listedForTransfer: nextListed, askingPrice: asking } : p
        ),
      };
    });
  }, [showNotice]);

  const handleAcceptOffer = useCallback((offerId: string) => {
    const offer = state.transferOffers.find((o) => o.id === offerId);
    if (!offer) return;
    const activeCount = state.players.filter((p) => !p.onLoan).length;
    const player = state.players.find((p) => p.id === offer.playerId);
    if (!player) return;
    if (!player.onLoan && activeCount <= 12) {
      showNotice('Necesitas mantener al menos 12 jugadores activos en plantilla.');
      return;
    }
    playClick(state.soundEnabled);
    const decision = evaluatePlayerSaleAgreement({
      player,
      userClubId: state.clubId,
      userClubName: state.clubName,
      userCountry: state.country,
      buyerClub: offer.buyerClub,
      buyerRegion: offer.buyerRegion,
      offerAmount: offer.amount,
      clubs: state.clubs,
    });
    setPendingSale({
      player,
      offerId: offer.id,
      buyerClub: offer.buyerClub,
      buyerRegion: offer.buyerRegion,
      amount: offer.amount,
      decision,
    });
  }, [state, showNotice]);

  const handleConfirmPendingSale = useCallback(() => {
    if (!pendingSale) return;
    const { player, offerId, buyerClub, amount, sellOnPct, decision } = pendingSale;

    if (!decision.agrees) {
      setState((prev) => ({
        ...prev,
        transferOffers: offerId
          ? prev.transferOffers.filter((o) => o.id !== offerId)
          : prev.transferOffers.filter((o) => !(o.playerId === player.id && o.buyerClub === buyerClub)),
        marketFeed: [
          {
            id: `mf-ref-${Date.now()}`,
            season: prev.season,
            round: prev.round,
            type: 'se_queda' as const,
            headline: `${player.name} rechazó irse a ${buyerClub} y se queda`,
            detail: `El club había aceptado ${formatCompactEuro(amount)}, pero el futbolista no estuvo de acuerdo.`,
            playerName: player.name,
            fromClub: prev.clubName,
            toClub: buyerClub,
            amount,
          },
          ...(prev.marketFeed || []),
        ].slice(0, 45),
      }));
      showNotice(`${player.name} rechazó salir hacia ${buyerClub} y continúa en tu plantilla.`);
      setPendingSale(null);
      return;
    }

    setState((prev) => {
      const stillHere = prev.players.find((p) => p.id === player.id);
      if (!stillHere) return prev;
      playClick(prev.soundEnabled);
      const newBudget = prev.budget + amount;
      const applied = applyRealTransferToClubs({
        playerName: player.name,
        toClubName: buyerClub,
        playerOverall: player.overall,
        clubRosters: prev.clubRosters || {},
        clubOveralls: prev.clubOveralls || {},
        allStandings: prev.allStandings,
      });
      showNotice(
        `${player.name} aceptó el traspaso y fue vendido a ${buyerClub} por ${formatCompactEuro(amount)}${sellOnPct && sellOnPct > 0 ? ` + ${sellOnPct}% fut. venta` : ''}.`
      );
      return {
        ...prev,
        budget: newBudget,
        players: prev.players.filter((p) => p.id !== player.id),
        transferOffers: prev.transferOffers.filter((o) => o.playerId !== player.id),
        clubRosters: applied.clubRosters,
        clubOveralls: applied.clubOveralls,
        allStandings: applied.allStandings,
        marketFeed: [
          {
            id: `mf-sold-u-${Date.now()}`,
            season: prev.season,
            round: prev.round,
            type: 'transfer' as const,
            headline: `${prev.clubName} vendió a ${player.name} a ${buyerClub} (${formatCompactEuro(amount)})`,
            detail: `Acuerdo total entre clubes y futbolista${sellOnPct && sellOnPct > 0 ? ` (${sellOnPct}% fut. venta)` : ''}.`,
            playerName: player.name,
            fromClub: prev.clubName,
            toClub: buyerClub,
            amount,
          },
          ...(prev.marketFeed || []),
        ].slice(0, 45),
        ledger: [
          {
            id: `led-venta-${Date.now()}`,
            season: prev.season,
            round: prev.round,
            concept: `Venta de ${player.name} a ${buyerClub}${sellOnPct && sellOnPct > 0 ? ` (${sellOnPct}% fut. venta)` : ''}`,
            category: 'Venta',
            amount,
            balanceAfter: newBudget,
          },
          ...prev.ledger,
        ],
      };
    });
    setPendingSale(null);
    setManagingPlayerId(null);
  }, [pendingSale, showNotice]);

  const handleRejectOffer = useCallback((offerId: string) => {
    playClick(state.soundEnabled);
    setState((prev) => ({
      ...prev,
      transferOffers: prev.transferOffers.filter((o) => o.id !== offerId),
    }));
  }, [state.soundEnabled]);

  const handleBoostPlayer = useCallback((playerId: string) => {
    setState((prev) => {
      if (prev.budget < BOOST_COST) return prev;
      const player = prev.players.find((p) => p.id === playerId);
      if (!player || player.overall >= 94) return prev;
      playClick(prev.soundEnabled);
      const newOverall = player.overall + 1;
      const newSalary = Math.max(player.salary, estimateSalary(newOverall, player.position, prev.division));
      const newVal = calculatePlayerValuations({
        overall: newOverall,
        age: player.age,
        potential: Math.max(newOverall, player.potential),
        reputation: player.reputation,
        position: player.position,
        originCountry: prev.country,
        goalsLiga: player.goalsLiga,
        goalsCopa: player.goalsCopa,
        goalsInt: player.goalsInt,
        matchesInt: player.matchesInt,
        avgRating: player.avgRating,
      });
      const newBudget = prev.budget - BOOST_COST;
      showNotice(`${player.name} sube a ${newOverall} de media.`);
      return {
        ...prev,
        budget: newBudget,
        players: prev.players.map((p) =>
          p.id === playerId
            ? {
                ...p,
                overall: newOverall,
                potential: Math.max(newOverall, p.potential),
                salary: newSalary,
                marketValue: newVal.southAmerica,
              }
            : p
        ),
        ledger: [
          {
            id: `led-boost-${Date.now()}`,
            season: prev.season,
            round: prev.round,
            concept: `Entrenamiento intensivo: ${player.name} (+1 media)`,
            category: 'Renovación',
            amount: -BOOST_COST,
            balanceAfter: newBudget,
          },
          ...prev.ledger,
        ],
      };
    });
  }, [showNotice]);

  const handleCompleteSigning = useCallback(
    (params: {
      marketPlayer: MarketPlayer;
      transferFee: number;
      sellOnPercent: number;
      signingBonus: number;
      salary: number;
      role: SquadRole;
      dealType?: 'compra' | 'cesion' | 'cesion_opcion' | 'cesion_obligatoria' | 'trueque';
      swapPlayerId?: string;
      swapPlayerName?: string;
      bonusClauses?: Array<{ type: 'goles' | 'partidos' | 'clasificacion'; target: number; bonusAmount: number }>;
    }) => {
      const {
        marketPlayer: mp,
        transferFee,
        sellOnPercent,
        signingBonus,
        salary,
        role,
        dealType = 'compra',
        swapPlayerId,
        swapPlayerName,
        bonusClauses,
      } = params;
      const totalUpfront = transferFee + signingBonus;
      setState((prev) => {
        if (prev.budget < totalUpfront) {
          showNotice('Presupuesto insuficiente para cubrir traspaso + prima.');
          return prev;
        }
        playClick(prev.soundEnabled);
        const newBudget = prev.budget - totalUpfront;
        const basePlayers = swapPlayerId
          ? prev.players.filter((p) => p.id !== swapPlayerId)
          : prev.players;
        const starterSlotsFree = basePlayers.filter((p) => p.starter && !p.onLoan).length < 11;
        const dealLabel = mp.isFreeAgent
          ? 'Agente libre'
          : dealType === 'cesion'
          ? 'Cesión simple'
          : dealType === 'cesion_opcion'
          ? 'Cesión + opción'
          : dealType === 'cesion_obligatoria'
          ? 'Cesión obligatoria'
          : dealType === 'trueque' && swapPlayerName
          ? `Trueque por ${swapPlayerName}`
          : 'Compra';

        const signed: Player = {
          id: `p-${Date.now()}-${Math.floor(Math.random() * 999)}`,
          name: mp.name,
          age: mp.age,
          position: mp.position,
          overall: mp.overall,
          potential: mp.potential,
          reputation: mp.reputation,
          originCountry: mp.originCountry,
          salary,
          marketValue: mp.isFreeAgent
            ? Math.max(400_000, Math.round(mp.overall * mp.overall * 900))
            : Math.max(400_000, transferFee || mp.benchmarkSA || 800_000),
          contractYears: dealType === 'cesion' || dealType === 'cesion_opcion' ? 1 : 3,
          releaseClause: Math.max(
            1_500_000,
            Math.round(((transferFee || mp.overall * mp.overall * 1_100) * 2.1) / 500_000) * 500_000
          ),
          listedForTransfer: false,
          form: 'Óptima',
          starter: starterSlotsFree,
          stamina: 100,
          injuryRounds: 0,
          yellowCards: 0,
          suspendedRounds: 0,
          morale: 'Alta',
          goals: 0,
          goalsLiga: 0,
          goalsCopa: 0,
          goalsInt: 0,
          matches: 0,
          matchesInt: 0,
          avgRating: 6.8,
          note: `${role} · ${dealLabel}${sellOnPercent > 0 ? ` · ${sellOnPercent}% fut. venta` : ''}`,
        };

        const applied = mp.isFreeAgent
          ? {
              clubRosters: prev.clubRosters || {},
              clubOveralls: prev.clubOveralls || {},
              allStandings: prev.allStandings,
            }
          : applyRealTransferToClubs({
              playerName: mp.name,
              fromClubName: mp.clubName,
              playerOverall: mp.overall,
              clubRosters: prev.clubRosters || {},
              clubOveralls: prev.clubOveralls || {},
              allStandings: prev.allStandings,
            });
        showNotice(
          mp.isFreeAgent
            ? `¡Incorporación libre! ${mp.name} llega sin costo de traspaso (prima ${formatCompactEuro(signingBonus)}).`
            : dealType === 'trueque' && swapPlayerName
            ? `¡Trueque cerrado! Llega ${mp.name} y sale ${swapPlayerName} (+${formatCompactEuro(transferFee)}).`
            : `¡Fichado ${mp.name} (${dealLabel})! Pago: ${formatCompactEuro(transferFee)} + ${formatCompactEuro(signingBonus)} prima.`
        );
        return {
          ...prev,
          budget: newBudget,
          players: [...basePlayers, signed],
          globalMarket: prev.globalMarket.filter((m) => m.id !== mp.id),
          clubRosters: applied.clubRosters,
          clubOveralls: applied.clubOveralls,
          allStandings: applied.allStandings,
          transferClauses: bonusClauses
            ? [
                ...bonusClauses.map((bc, idx) => ({
                  id: `tc-${Date.now()}-${idx}`,
                  playerName: mp.name,
                  clubName: mp.clubName,
                  direction: 'pagar' as const,
                  type: bc.type,
                  target: bc.target,
                  progress: 0,
                  bonusAmount: bc.bonusAmount,
                  triggered: false,
                })),
                ...(prev.transferClauses || []),
              ]
            : prev.transferClauses || [],
          activeBiddingWars: (prev.activeBiddingWars || []).map((w) =>
            w.marketPlayerId === mp.id
              ? {
                  ...w,
                  status: 'vendido' as const,
                  roundsLeft: 1,
                  resolutionText: `¡${prev.clubName} ganó la puja y fichó a ${mp.name} por ${formatCompactEuro(transferFee)}!`,
                }
              : w
          ),
          marketFeed: [
            {
              id: `mf-sign-${Date.now()}`,
              season: prev.season,
              round: prev.round,
              type: 'transfer' as const,
              headline: mp.isFreeAgent
                ? `¡${prev.clubName} ficha libre a ${mp.name}!`
                : `¡${prev.clubName} cierra a ${mp.name} (${dealLabel})!`,
              detail: mp.isFreeAgent
                ? `Llega como agente libre sin costo de traspaso (${role}).`
                : `Operación con ${mp.clubName}${swapPlayerName ? ` incluyendo a ${swapPlayerName}` : ''} (${role}).`,
              playerName: mp.name,
              fromClub: mp.clubName,
              toClub: prev.clubName,
              amount: transferFee,
            },
            ...(prev.marketFeed || []),
          ].slice(0, 45),
          ledger: [
            {
              id: `led-fich-${Date.now()}`,
              season: prev.season,
              round: prev.round,
              concept: `${dealLabel}: ${mp.name} (${mp.clubName}${sellOnPercent > 0 ? `, ${sellOnPercent}% fut. venta` : ''})`,
              category: 'Fichaje',
              amount: -totalUpfront,
              balanceAfter: newBudget,
            },
            ...prev.ledger,
          ],
        };
      });
      setNegotiatingPlayer(null);
    },
    [showNotice]
  );

  const handleNegotiationCollapsed = useCallback(
    (marketPlayerId: string, reason: string) => {
      setBlockedNegotiations((prev) => ({ ...prev, [marketPlayerId]: 2 }));
      showNotice(reason);
    },
    [showNotice]
  );

  const handleRenewContract = useCallback(
    (params: {
      playerId: string;
      salary: number;
      years: number;
      releaseClause: number;
      signingBonus: number;
    }) => {
      const { playerId, salary, years, releaseClause, signingBonus } = params;
      setState((prev) => {
        const player = prev.players.find((p) => p.id === playerId);
        if (!player || prev.budget < signingBonus) return prev;
        playClick(prev.soundEnabled);
        const newBudget = prev.budget - signingBonus;
        showNotice(
          `${player.name} renovado (${years} ${years === 1 ? 'año' : 'años'}, cláusula ${formatCompactEuro(releaseClause)}).`
        );
        return {
          ...prev,
          budget: newBudget,
          players: prev.players.map((p) =>
            p.id === playerId
              ? { ...p, salary, contractYears: years, releaseClause, listedForTransfer: false }
              : p
          ),
          ledger:
            signingBonus > 0
              ? [
                  {
                    id: `led-ren-${Date.now()}`,
                    season: prev.season,
                    round: prev.round,
                    concept: `Prima renovación de ${player.name} (${years}a · cláus. ${formatCompactEuro(releaseClause)})`,
                    category: 'Renovación',
                    amount: -signingBonus,
                    balanceAfter: newBudget,
                  },
                  ...prev.ledger,
                ]
              : prev.ledger,
        };
      });
    },
    [showNotice]
  );

  const handleLoanPlayer = useCallback(
    (params: { playerId: string; loan: LoanDetails }) => {
      const { playerId, loan } = params;
      setState((prev) => {
        const player = prev.players.find((p) => p.id === playerId);
        const activeCount = prev.players.filter((p) => !p.onLoan).length;
        if (!player || player.onLoan || activeCount <= 12) return prev;
        playClick(prev.soundEnabled);
        const newBudget = prev.budget + loan.loanFee;
        showNotice(
          `${player.name} cedido a ${loan.toClubName} (${loan.salaryCoveredPct}% salario cubierto${loan.buyOption ? ` · compra ${formatCompactEuro(loan.buyOption)}` : ''}).`
        );
        return {
          ...prev,
          budget: newBudget,
          players: prev.players.map((p) =>
            p.id === playerId ? { ...p, starter: false, onLoan: loan } : p
          ),
          transferOffers: prev.transferOffers.filter((o) => o.playerId !== playerId),
          ledger:
            loan.loanFee > 0
              ? [
                  {
                    id: `led-ces-${Date.now()}`,
                    season: prev.season,
                    round: prev.round,
                    concept: `Cargo cesión de ${player.name} a ${loan.toClubName}`,
                    category: 'Venta',
                    amount: loan.loanFee,
                    balanceAfter: newBudget,
                  },
                  ...prev.ledger,
                ]
              : prev.ledger,
        };
      });
    },
    [showNotice]
  );

  const handleRecallLoan = useCallback(
    (playerId: string) => {
      setState((prev) => {
        const player = prev.players.find((p) => p.id === playerId);
        if (!player || !player.onLoan) return prev;
        playClick(prev.soundEnabled);
        showNotice(`${player.name} repescado desde ${player.onLoan.toClubName}.`);
        return {
          ...prev,
          players: prev.players.map((p) =>
            p.id === playerId ? { ...p, onLoan: undefined } : p
          ),
        };
      });
    },
    [showNotice]
  );

  const handleToggleTransferListed = useCallback(
    (params: { playerId: string; listed: boolean; askingPrice: number }) => {
      const { playerId, listed, askingPrice } = params;
      setState((prev) => {
        const player = prev.players.find((p) => p.id === playerId);
        if (!player) return prev;
        playClick(prev.soundEnabled);
        showNotice(
          listed
            ? `${player.name} puesto en transferible (${formatCompactEuro(askingPrice)}).`
            : `${player.name} retirado de la lista de transferibles.`
        );
        return {
          ...prev,
          players: prev.players.map((p) =>
            p.id === playerId ? { ...p, listedForTransfer: listed, askingPrice } : p
          ),
        };
      });
    },
    [showNotice]
  );

  const handleAcceptSaleFromModal = useCallback(
    (params: { playerId: string; buyerClub: string; amount: number; sellOnPct: number }) => {
      const { playerId, buyerClub, amount, sellOnPct } = params;
      const player = state.players.find((p) => p.id === playerId);
      const activeCount = state.players.filter((p) => !p.onLoan).length;
      if (!player || (!player.onLoan && activeCount <= 12)) return;
      const matchingOffer = state.transferOffers.find(
        (o) => o.playerId === playerId && o.buyerClub === buyerClub
      );
      const buyerRec = Object.values(state.clubs).find(
        (c) => c.name.toLowerCase() === buyerClub.toLowerCase()
      );
      const buyerRegion =
        matchingOffer?.buyerRegion ??
        (!buyerRec ? 'europa' : buyerRec.country === state.country ? 'mismo_pais' : 'sudamerica');

      playClick(state.soundEnabled);
      const decision = evaluatePlayerSaleAgreement({
        player,
        userClubId: state.clubId,
        userClubName: state.clubName,
        userCountry: state.country,
        buyerClub,
        buyerRegion,
        offerAmount: amount,
        clubs: state.clubs,
      });
      setManagingPlayerId(null);
      setPendingSale({
        player,
        offerId: matchingOffer?.id,
        buyerClub,
        buyerRegion,
        amount,
        sellOnPct,
        decision,
      });
    },
    [state]
  );

  const handleTerminateContract = useCallback(
    (params: { playerId: string; indemnity: number }) => {
      const { playerId, indemnity } = params;
      setState((prev) => {
        const player = prev.players.find((p) => p.id === playerId);
        const activeCount = prev.players.filter((p) => !p.onLoan).length;
        if (!player || (!player.onLoan && activeCount <= 12) || prev.budget < indemnity) return prev;
        playClick(prev.soundEnabled);
        const newBudget = prev.budget - indemnity;
        showNotice(
          `Contrato de ${player.name} rescindido (indemnización ${formatCompactEuro(indemnity)}).`
        );
        return {
          ...prev,
          budget: newBudget,
          players: prev.players.filter((p) => p.id !== playerId),
          transferOffers: prev.transferOffers.filter((o) => o.playerId !== playerId),
          ledger: [
            {
              id: `led-resc-${Date.now()}`,
              season: prev.season,
              round: prev.round,
              concept: `Rescisión de contrato de ${player.name}`,
              category: 'Renovación',
              amount: -indemnity,
              balanceAfter: newBudget,
            },
            ...prev.ledger,
          ],
        };
      });
      setManagingPlayerId(null);
    },
    [showNotice]
  );

  const handleRefreshScouts = useCallback(() => {
    setState((prev) => {
      if (prev.budget < SCOUT_COST) return prev;
      playClick(prev.soundEnabled);
      const newBudget = prev.budget - SCOUT_COST;
      const newPlayers = [
        ...generateRegionalScouts(prev.country, prev.division, 2),
        ...generateRegionalScouts(prev.country === 'BR' ? 'AR' : 'BR', 1, 2),
      ];
      showNotice('Ojeadores trajeron 4 nuevos objetivos al mercado.');
      return {
        ...prev,
        budget: newBudget,
        globalMarket: [...newPlayers, ...prev.globalMarket],
        ledger: [
          {
            id: `led-scout-${Date.now()}`,
            season: prev.season,
            round: prev.round,
            concept: 'Informe de ojeadores sudamericanos',
            category: 'Renovación',
            amount: -SCOUT_COST,
            balanceAfter: newBudget,
          },
          ...prev.ledger,
        ],
      };
    });
  }, [showNotice]);

  const handleScoutYouth = useCallback(() => {
    setState((prev) => {
      if (prev.budget < YOUTH_SCOUT_COST) {
        showNotice(`Necesitas ${formatCompactEuro(YOUTH_SCOUT_COST)} para captar un juvenil.`);
        return prev;
      }
      playClick(prev.soundEnabled);
      const level = prev.clubs[prev.clubId]?.youthAcademy ?? 6;
      const prospect = generateYouthProspect(prev.country, level);
      const newBudget = prev.budget - YOUTH_SCOUT_COST;
      showNotice(`Nuevo juvenil captado: ${prospect.name} (${prospect.position}, ${prospect.overall}/${prospect.potential} pot).`);
      return {
        ...prev,
        budget: newBudget,
        youthAcademy: [prospect, ...(prev.youthAcademy || [])],
        ledger: [
          {
            id: `led-yscout-${Date.now()}`,
            season: prev.season,
            round: prev.round,
            concept: `Captación de juvenil: ${prospect.name}`,
            category: 'Renovación',
            amount: -YOUTH_SCOUT_COST,
            balanceAfter: newBudget,
          },
          ...prev.ledger,
        ],
      };
    });
  }, [showNotice]);

  const handleTrainYouth = useCallback((youthId: string) => {
    setState((prev) => {
      if (prev.budget < YOUTH_TRAIN_COST) {
        showNotice(`Necesitas ${formatCompactEuro(YOUTH_TRAIN_COST)} para entrenar al juvenil.`);
        return prev;
      }
      const list = prev.youthAcademy || [];
      const target = list.find((y) => y.id === youthId);
      if (!target) return prev;
      playClick(prev.soundEnabled);
      const { updated, leveledUp } = trainYouthProspect(target);
      const newBudget = prev.budget - YOUTH_TRAIN_COST;
      showNotice(
        leveledUp
          ? `¡${updated.name} subió a ${updated.overall} de media en Fuerzas Básicas!`
          : `${updated.name} entrenó bien (${updated.progress}% hacia el siguiente punto).`
      );
      return {
        ...prev,
        budget: newBudget,
        youthAcademy: list.map((y) => (y.id === youthId ? updated : y)),
        ledger: [
          {
            id: `led-ytrain-${Date.now()}`,
            season: prev.season,
            round: prev.round,
            concept: `Entrenamiento cantera: ${updated.name}`,
            category: 'Renovación',
            amount: -YOUTH_TRAIN_COST,
            balanceAfter: newBudget,
          },
          ...prev.ledger,
        ],
      };
    });
  }, [showNotice]);

  const handlePromoteYouth = useCallback((youthId: string) => {
    setState((prev) => {
      const list = prev.youthAcademy || [];
      const target = list.find((y) => y.id === youthId);
      if (!target) return prev;
      playClick(prev.soundEnabled);
      const promoted = promoteYouthToPlayer(target, prev.country, prev.division);
      showNotice(`¡${promoted.name} subió al primer equipo! (${promoted.overall} media, pot. ${promoted.potential}).`);
      return {
        ...prev,
        players: [...prev.players, promoted],
        youthAcademy: list.filter((y) => y.id !== youthId),
      };
    });
  }, [showNotice]);

  const handleReleaseYouth = useCallback((youthId: string) => {
    setState((prev) => {
      const list = prev.youthAcademy || [];
      const target = list.find((y) => y.id === youthId);
      if (!target) return prev;
      playClick(prev.soundEnabled);
      showNotice(`${target.name} quedó libre de la cantera.`);
      return {
        ...prev,
        youthAcademy: list.filter((y) => y.id !== youthId),
      };
    });
  }, [showNotice]);

  const handleResolveRebellion = useCallback((playerId: string) => {
    setState((prev) => {
      const target = prev.players.find((p) => p.id === playerId);
      if (!target) return prev;
      playClick(prev.soundEnabled);
      const canPayBonus = prev.budget >= CALM_REBELLION_BONUS;
      const newBudget = canPayBonus ? prev.budget - CALM_REBELLION_BONUS : prev.budget;
      const nextSalary = canPayBonus
        ? target.salary
        : Math.round((target.salary * 1.1) / 1000) * 1000;
      showNotice(
        canPayBonus
          ? `Hablaste con ${target.name} y calmaste el vestuario (prima ${formatCompactEuro(CALM_REBELLION_BONUS)}).`
          : `Acordaste un ajuste salarial (+10%) con ${target.name} y volvió al grupo.`
      );
      return {
        ...prev,
        budget: newBudget,
        players: prev.players.map((p) =>
          p.id === playerId
            ? { ...p, morale: 'Normal' as const, rebellionReason: undefined, salary: nextSalary }
            : p
        ),
        ledger: canPayBonus
          ? [
              {
                id: `led-reb-${Date.now()}`,
                season: prev.season,
                round: prev.round,
                concept: `Prima de paz / gestión vestuario: ${target.name}`,
                category: 'Renovación',
                amount: -CALM_REBELLION_BONUS,
                balanceAfter: newBudget,
              },
              ...prev.ledger,
            ]
          : prev.ledger,
      };
    });
  }, [showNotice]);

  const handleCreatePreAgreement = useCallback(
    (params: {
      marketPlayer: MarketPlayer;
      dealType: 'compra' | 'cesion' | 'cesion_opcion' | 'cesion_obligatoria' | 'trueque';
      agreedFee: number;
      agreedSalary: number;
      swapPlayerName?: string;
    }) => {
      setState((prev) => {
        playClick(prev.soundEnabled);
        const saWin = getTransferWindowStatus(prev.currentDate, 'sudamerica');
        const windowTarget = saWin.isOpen ? saWin.windowName : `próx. ${saWin.windowName}`;
        const existing = (prev.preAgreements || []).some(
          (pa) => pa.marketPlayerId === params.marketPlayer.id
        );
        if (existing) {
          showNotice(`Ya tienes un pre-acuerdo activo por ${params.marketPlayer.name}.`);
          return prev;
        }
        const pre = createPreAgreement({
          player: params.marketPlayer,
          dealType: params.dealType,
          agreedFee: params.agreedFee,
          agreedSalary: params.agreedSalary,
          windowTarget,
          swapPlayerName: params.swapPlayerName,
        });
        const dealLabel =
          params.dealType === 'cesion'
            ? 'cesión simple'
            : params.dealType === 'cesion_opcion'
            ? 'cesión + opción'
            : params.dealType === 'cesion_obligatoria'
            ? 'cesión obligatoria'
            : params.dealType === 'trueque'
            ? `trueque${params.swapPlayerName ? ` (${params.swapPlayerName})` : ''}`
            : 'compra';
        showNotice(
          `Pre-acuerdo (${dealLabel}) cerrado por ${params.marketPlayer.name} (${formatCompactEuro(params.agreedFee)}).`
        );
        return {
          ...prev,
          preAgreements: [pre, ...(prev.preAgreements || [])],
          marketFeed: [
            {
              id: `mf-pre-${Date.now()}`,
              season: prev.season,
              round: prev.round,
              type: 'preacuerdo' as const,
              headline: `${prev.clubName} apalabra ${dealLabel} de ${params.marketPlayer.name}`,
              detail: `Operación acordada con ${params.marketPlayer.clubName} para ${windowTarget}.`,
              playerName: params.marketPlayer.name,
              fromClub: params.marketPlayer.clubName,
              toClub: prev.clubName,
              amount: params.agreedFee,
            },
            ...(prev.marketFeed || []),
          ].slice(0, 45),
        };
      });
      setNegotiatingPlayer(null);
    },
    [showNotice]
  );

  const handleExecutePreAgreement = useCallback(
    (preId: string) => {
      setState((prev) => {
        const pre = (prev.preAgreements || []).find((p) => p.id === preId);
        if (!pre) return prev;
        if (prev.budget < pre.agreedFee) {
          showNotice(`Presupuesto insuficiente (${formatCompactEuro(pre.agreedFee)} requeridos).`);
          return prev;
        }
        playClick(prev.soundEnabled);
        const newBudget = prev.budget - pre.agreedFee;
        const basePlayers =
          pre.dealType === 'trueque' && pre.swapPlayerName
            ? prev.players.filter((p) => p.name !== pre.swapPlayerName)
            : prev.players;
        const starterSlotsFree = basePlayers.filter((p) => p.starter && !p.onLoan).length < 11;
        const isLoan = pre.dealType === 'cesion' || pre.dealType === 'cesion_opcion';
        const dealLabel =
          pre.dealType === 'cesion'
            ? 'cesión simple'
            : pre.dealType === 'cesion_opcion'
            ? 'cesión + opción'
            : pre.dealType === 'cesion_obligatoria'
            ? 'cesión obligatoria'
            : pre.dealType === 'trueque'
            ? `trueque${pre.swapPlayerName ? ` por ${pre.swapPlayerName}` : ''}`
            : 'compra definitiva';
        const signed: Player = {
          id: `p-pre-${Date.now()}-${Math.floor(Math.random() * 999)}`,
          name: pre.playerName,
          age: pre.age,
          position: pre.position,
          overall: pre.overall,
          potential: pre.potential,
          reputation: Math.max(48, pre.overall - 2),
          originCountry: pre.originCountry,
          salary: pre.agreedSalary,
          marketValue: Math.max(500_000, pre.agreedFee),
          contractYears: isLoan ? 1 : 3,
          releaseClause: Math.max(1_500_000, Math.round((Math.max(1_000_000, pre.agreedFee) * 2.1) / 500_000) * 500_000),
          listedForTransfer: false,
          form: 'Óptima',
          starter: starterSlotsFree,
          stamina: 100,
          injuryRounds: 0,
          yellowCards: 0,
          suspendedRounds: 0,
          morale: 'Alta',
          goals: 0,
          goalsLiga: 0,
          goalsCopa: 0,
          goalsInt: 0,
          matches: 0,
          matchesInt: 0,
          avgRating: 6.8,
          note: `Pre-acuerdo (${dealLabel} · ${pre.fromClub})`,
        };
        const applied = applyRealTransferToClubs({
          playerName: pre.playerName,
          fromClubName: pre.fromClub,
          playerOverall: pre.overall,
          clubRosters: prev.clubRosters || {},
          clubOveralls: prev.clubOveralls || {},
          allStandings: prev.allStandings,
        });
        showNotice(
          `¡Pre-acuerdo ejecutado! ${pre.playerName} ya es jugador de ${prev.clubName} (${dealLabel}).`
        );
        return {
          ...prev,
          budget: newBudget,
          players: [...basePlayers, signed],
          globalMarket: prev.globalMarket.filter((m) => m.id !== pre.marketPlayerId),
          preAgreements: (prev.preAgreements || []).filter((p) => p.id !== preId),
          clubRosters: applied.clubRosters,
          clubOveralls: applied.clubOveralls,
          allStandings: applied.allStandings,
          marketFeed: [
            {
              id: `mf-expre-${Date.now()}`,
              season: prev.season,
              round: prev.round,
              type: 'transfer' as const,
              headline: `¡${prev.clubName} hace efectivo el pre-acuerdo por ${pre.playerName}!`,
              detail: `Llega procedente de ${pre.fromClub} (${dealLabel}).`,
              playerName: pre.playerName,
              fromClub: pre.fromClub,
              toClub: prev.clubName,
              amount: pre.agreedFee,
            },
            ...(prev.marketFeed || []),
          ].slice(0, 45),
          ledger:
            pre.agreedFee > 0
              ? [
                  {
                    id: `led-expre-${Date.now()}`,
                    season: prev.season,
                    round: prev.round,
                    concept: `Pre-acuerdo (${dealLabel}): ${pre.playerName}`,
                    category: 'Fichaje',
                    amount: -pre.agreedFee,
                    balanceAfter: newBudget,
                  },
                  ...prev.ledger,
                ]
              : prev.ledger,
        };
      });
    },
    [showNotice]
  );

  const handleCancelPreAgreement = useCallback(
    (preId: string) => {
      setState((prev) => {
        const pre = (prev.preAgreements || []).find((p) => p.id === preId);
        if (!pre) return prev;
        playClick(prev.soundEnabled);
        showNotice(`Pre-acuerdo por ${pre.playerName} cancelado.`);
        return {
          ...prev,
          preAgreements: (prev.preAgreements || []).filter((p) => p.id !== preId),
        };
      });
    },
    [showNotice]
  );

  const handleTransferHijacked = useCallback(
    (player: MarketPlayer, rivalClub: string, inflatedFee: number) => {
      setState((prev) => {
        const applied = applyRealTransferToClubs({
          playerName: player.name,
          fromClubName: player.clubName,
          toClubName: rivalClub,
          playerOverall: player.overall,
          clubRosters: prev.clubRosters || {},
          clubOveralls: prev.clubOveralls || {},
          allStandings: prev.allStandings,
        });
        return {
          ...prev,
          globalMarket: prev.globalMarket.filter((m) => m.id !== player.id),
          preAgreements: (prev.preAgreements || []).filter((pa) => pa.marketPlayerId !== player.id),
          clubRosters: applied.clubRosters,
          clubOveralls: applied.clubOveralls,
          allStandings: applied.allStandings,
          marketFeed: [
            {
              id: `mf-hij-${Date.now()}`,
              season: prev.season,
              round: prev.round,
              type: 'robo' as const,
              headline: `¡ROBO DE FICHAJE! ${rivalClub} se lleva a ${player.name} (${formatCompactEuro(inflatedFee)})`,
              detail: `El club rival irrumpió en la negociación con una propuesta superior y dejó sin efecto tu operación.`,
              playerName: player.name,
              fromClub: player.clubName,
              toClub: rivalClub,
              amount: inflatedFee,
            },
            ...(prev.marketFeed || []),
          ].slice(0, 45),
        };
      });
      showNotice(`¡${rivalClub} te robó el fichaje de ${player.name}!`);
      setNegotiatingPlayer(null);
    },
    [showNotice]
  );

  const handlePreviewGala = useCallback(() => {
    setState((prev) => {
      playClick(prev.soundEnabled);
      const record = computeSeasonAwards(prev);
      const existing = (prev.seasonAwards || []).filter((a) => a.season !== prev.season);
      showNotice(`Gala de premios T${prev.season} calculada: Balón de Oro, The Best, Rey de América y Mejores XI.`);
      return {
        ...prev,
        seasonAwards: [record, ...existing],
      };
    });
  }, [showNotice]);

  const handleAnswerPress = useCallback(
    (optionId: string) => {
      setState((prev) => {
        const pc = prev.pendingPressConference;
        if (!pc) return prev;
        const opt = pc.options.find((o) => o.id === optionId);
        if (!opt) return prev;
        playClick(prev.soundEnabled);
        const nextTrust = Math.max(0, Math.min(100, prev.boardTrust + opt.trustDelta));
        const nextRep = Math.max(40, Math.min(99, Number((prev.managerReputation + opt.repDelta).toFixed(1))));
        const updatedPlayers =
          opt.moraleEffect === 'neutral'
            ? prev.players
            : prev.players.map((p) => {
                if (p.onLoan) return p;
                if (opt.moraleEffect === 'boost') {
                  return { ...p, morale: p.morale === 'Rebelde' ? ('Normal' as const) : ('Alta' as const) };
                }
                return {
                  ...p,
                  morale: p.morale === 'Alta' ? ('Normal' as const) : p.morale,
                };
              });
        showNotice(`${opt.reaction} (Confianza ${opt.trustDelta >= 0 ? `+${opt.trustDelta}` : opt.trustDelta}%)`);
        const prevProf = prev.pressProfile || { conservador: 0, ambicioso: 0, polemico: 0, protector: 0 };
        const nextProf = {
          conservador: prevProf.conservador + (opt.tone === 'humilde' ? 1 : 0),
          ambicioso: prevProf.ambicioso + (opt.tone === 'ambiciosa' ? 1 : 0),
          polemico: prevProf.polemico + (opt.tone === 'polemica' ? 1 : 0),
          protector: prevProf.protector + (opt.tone === 'protectora' ? 1 : 0),
        };
        return {
          ...prev,
          boardTrust: nextTrust,
          managerReputation: nextRep,
          pressProfile: nextProf,
          fanMood: Math.max(5, Math.min(100, (prev.fanMood ?? 65) + (opt.tone === 'ambiciosa' ? 3 : opt.tone === 'polemica' ? -2 : 1))),
          players: updatedPlayers,
          pendingPressConference: null,
          pressNews: [
            {
              id: `pn-rep-${Date.now()}`,
              season: prev.season,
              round: prev.round,
              date: prev.currentDate,
              category: opt.tone === 'polemica' ? ('polemica' as const) : ('destacada' as const),
              headline: `Declaraciones en ${prev.clubName}: ${opt.label}`,
              summary: opt.reaction,
              clubName: prev.clubName,
            },
            ...(prev.pressNews || []),
          ].slice(0, 40),
        };
      });
    },
    [showNotice]
  );

  const handleTakeNationalJob = useCallback(
    (teamId: string) => {
      setState((prev) => {
        const world = prev.nationalWorld || buildInitialNationalWorld(Number(prev.currentDate.slice(0, 4)) || 2026);
        const team = world.teams.find((t) => t.id === teamId);
        if (!team) return prev;
        playClick(prev.soundEnabled);
        showNotice(`¡Ahora diriges a la Selección de ${team.name} en paralelo a ${prev.isUnemployed ? 'tu carrera libre' : prev.clubName}!`);
        return {
          ...prev,
          nationalWorld: {
            ...world,
            managedTeamId: team.id,
            pool: generateNationalPool(team.id, team.overall),
            scoutedLog: [
              `Asumiste el mando de ${team.name} (${team.confederation}). Ya puedes revisar tu lista de 42 convocables.`,
              ...world.scoutedLog,
            ].slice(0, 14),
          },
        };
      });
    },
    [showNotice]
  );

  const handleLeaveNationalJob = useCallback(() => {
    setState((prev) => {
      if (!prev.nationalWorld) return prev;
      playClick(prev.soundEnabled);
      showNotice('Dejaste el cargo de seleccionador nacional.');
      return {
        ...prev,
        nationalWorld: { ...prev.nationalWorld, managedTeamId: null, pool: [] },
      };
    });
  }, [showNotice]);

  const handleToggleCallUp = useCallback((playerId: string) => {
    setState((prev) => {
      if (!prev.nationalWorld) return prev;
      const pool = prev.nationalWorld.pool;
      const target = pool.find((p) => p.id === playerId);
      if (!target) return prev;
      const calledCount = pool.filter((p) => p.calledUp).length;
      if (!target.calledUp && calledCount >= 23) {
        showNotice('Ya tienes 23 convocados. Desconvoca a un jugador primero.');
        return prev;
      }
      playClick(prev.soundEnabled);
      return {
        ...prev,
        nationalWorld: {
          ...prev.nationalWorld,
          pool: pool.map((p) => (p.id === playerId ? { ...p, calledUp: !p.calledUp } : p)),
        },
      };
    });
  }, [showNotice]);

  const handleOrganizeFriendly = useCallback(
    (opponentId: string, isHome: boolean) => {
      setState((prev) => {
        if (!prev.nationalWorld) return prev;
        const { nextWorld, result } = organizeNationalFriendly(
          prev.nationalWorld,
          opponentId,
          prev.currentDate,
          isHome
        );
        if (!result) return prev;
        playClick(prev.soundEnabled);
        showNotice(`Amistoso disputado: ${result.homeScore}-${result.awayScore} vs ${result.opponent} (${result.outcome}).`);
        return { ...prev, nationalWorld: nextWorld };
      });
    },
    [showNotice]
  );

  const handleApplyNationalJob = useCallback(
    (teamId: string) => {
      setState((prev) => {
        if (!prev.nationalWorld) return prev;
        const { nextWorld, message } = applyForNationalTeam(
          prev.nationalWorld,
          teamId,
          prev.managerReputation,
          prev.trophies
        );
        playClick(prev.soundEnabled);
        showNotice(message);
        return { ...prev, nationalWorld: nextWorld };
      });
    },
    [showNotice]
  );

  const handleRespondNationalProposal = useCallback(
    (proposalId: string, action: 'aceptar' | 'negociar' | 'rechazar') => {
      setState((prev) => {
        if (!prev.nationalWorld) return prev;
        const list = prev.nationalWorld.proposals || [];
        const prop = list.find((p) => p.id === proposalId);
        if (!prop) return prev;
        playClick(prev.soundEnabled);

        if (action === 'rechazar') {
          showNotice(`Rechazaste la propuesta de ${prop.flag} ${prop.teamName}.`);
          return {
            ...prev,
            nationalWorld: {
              ...prev.nationalWorld,
              proposals: list.filter((p) => p.id !== proposalId),
            },
          };
        }

        if (action === 'negociar') {
          const raised = Math.round((prop.salaryBonus * 1.18) / 1000) * 1000;
          showNotice(`${prop.flag} ${prop.teamName} mejoró la prima a $${raised.toLocaleString('es-ES')}.`);
          return {
            ...prev,
            nationalWorld: {
              ...prev.nationalWorld,
              proposals: list.map((p) =>
                p.id === proposalId
                  ? {
                      ...p,
                      salaryBonus: raised,
                      status: 'negociando' as const,
                      note: 'Aceptaron mejorar tu prima salarial. Listo para firmar.',
                    }
                  : p
              ),
            },
          };
        }

        // aceptar
        const team = prev.nationalWorld.teams.find((t) => t.id === prop.teamId);
        if (!team) return prev;
        showNotice(`¡Firmaste con ${prop.flag} ${prop.teamName}! Doble mando activo.`);
        return {
          ...prev,
          nationalWorld: {
            ...prev.nationalWorld,
            managedTeamId: team.id,
            pool: generateNationalPool(team.id, team.overall),
            proposals: list.filter((p) => p.id !== proposalId),
            scoutedLog: [
              `¡Oficial! Asumes ${prop.flag} ${prop.teamName} (${team.confederation}). Objetivo: ${prop.objective}.`,
              ...prev.nationalWorld.scoutedLog,
            ].slice(0, 14),
          },
        };
      });
    },
    [showNotice]
  );

  const handleRefreshNationalProposals = useCallback(() => {
    setState((prev) => {
      if (!prev.nationalWorld) return prev;
      playClick(prev.soundEnabled);
      const fresh = generateNationalProposals(
        prev.nationalWorld.teams,
        prev.managerReputation,
        prev.trophies
      );
      showNotice(`Llegaron ${fresh.length} nuevas propuestas de federaciones.`);
      return {
        ...prev,
        nationalWorld: { ...prev.nationalWorld, proposals: fresh },
      };
    });
  }, [showNotice]);

  const handlePlayNationalMatch = useCallback(() => {
    setState((prev) => {
      if (!prev.nationalWorld?.managedTeamId) return prev;
      const { nextWorld, result } = playNationalWindowMatch(prev.nationalWorld, prev.currentDate);
      if (!result) return prev;
      playWhistle(prev.soundEnabled);
      showNotice(
        `${result.competition}: ${result.homeScore}-${result.awayScore} vs ${result.opponent} (${result.outcome})`
      );
      return {
        ...prev,
        nationalWorld: nextWorld,
        managerReputation: Math.min(99, Number((prev.managerReputation + (result.outcome === 'V' ? 0.6 : result.outcome === 'E' ? 0.1 : -0.3)).toFixed(1))),
      };
    });
  }, [showNotice]);

  const switchToClub = useCallback(
    (
      country: SouthAmericanCountry,
      division: DivisionLevel,
      clubId: string,
      agreedBudget?: number,
      objective?: BoardObjective
    ) => {
      if (simIntervalRef.current !== null) {
        window.clearInterval(simIntervalRef.current);
        simIntervalRef.current = null;
      }
      const next: GameState = ensureWorldInitialized({
        ...createClubGameState(country, division, clubId, {
          preserveReputation: state.managerReputation,
          customBudget: agreedBudget,
          clubs: state.clubs,
          experienceYears: state.managerExperienceYears,
          licenseLevel: state.managerLicenseLevel,
          style: state.managerStyle,
          career: {
            wins: state.careerWins,
            draws: state.careerDraws,
            losses: state.careerLosses,
            promotions: state.careerPromotions,
            intMatches: state.careerIntMatches,
            trophies: state.trophies,
            recentForm: state.recentForm,
            blockedJobs: state.blockedJobs,
          },
        }),
        isUnemployed: false,
        formerClubName: undefined,
        nationalWorld: state.nationalWorld,
        pressProfile: state.pressProfile,
        classicHistory: state.classicHistory || [],
        seasonAwards: state.seasonAwards || [],
        trophyCabinet: state.trophyCabinet || [],
      });
      setState(next);
      setInterviewProfile(null);
      setActiveMatch(null);
      setIsSimulating(false);
      setIsHalftime(false);
      setIsPaused(false);
      setSubsUsed(0);
      setMatchSubLog([]);
      isPausedRef.current = false;
      halftimeTriggeredRef.current = false;
      setSimMinute(0);
      setActiveTab('plantilla');
      playWhistle(next.soundEnabled);
      const objText = objective ? ` · Objetivo: ${objective}` : '';
      showNotice(
        `¡Bienvenido a ${next.clubName}! (${COUNTRY_META[country].name} · ${division}ª Div.)${objText} · Presupuesto ${formatCompactEuro(next.budget)}.`
      );
    },
    [state, showNotice]
  );

  const handleAskForJob = useCallback(
    (_country: SouthAmericanCountry, _division: DivisionLevel, clubId: string, _clubOverall: number) => {
      const cooldown = state.blockedJobs[clubId] || 0;
      if (cooldown > 0) {
        showNotice(`Debes esperar ${cooldown} jornadas para volver a entrevistarte con este club.`);
        return;
      }
      const profile = buildClubJobProfile(state, clubId);
      if (!profile) return;
      playClick(state.soundEnabled);
      setInterviewProfile(profile);
    },
    [state, showNotice]
  );

  const handleJobHired = useCallback(
    (params: {
      clubId: string;
      country: SouthAmericanCountry;
      division: DivisionLevel;
      agreedBudget: number;
      objective: BoardObjective;
    }) => {
      switchToClub(
        params.country,
        params.division,
        params.clubId,
        params.agreedBudget,
        params.objective
      );
    },
    [switchToClub]
  );

  const handleJobRejected = useCallback(
    (clubId: string, reason: string) => {
      setState((prev) => ({
        ...prev,
        blockedJobs: { ...prev.blockedJobs, [clubId]: 3 },
      }));
      showNotice(reason);
    },
    [showNotice]
  );

  const handleAcceptJobOffer = useCallback(
    (offer: JobOffer) => {
      const cooldown = state.blockedJobs[offer.clubId] || 0;
      if (cooldown > 0) {
        showNotice(`Este club ya cerró negociaciones contigo recientemente (${cooldown} j).`);
        return;
      }
      const profile = buildClubJobProfile(state, offer.clubId);
      if (profile) {
        playClick(state.soundEnabled);
        setInterviewProfile(profile);
      } else {
        switchToClub(offer.country, offer.division, offer.clubId, offer.budget);
      }
    },
    [state, switchToClub, showNotice]
  );

  const handleChangeManagerStyle = useCallback(
    (style: PreferredCoachStyle) => {
      playClick(state.soundEnabled);
      setState((prev) => ({ ...prev, managerStyle: style }));
      showNotice(`Estilo de DT actualizado.`);
    },
    [state.soundEnabled, showNotice]
  );

  const handleRefreshJobOffers = useCallback(() => {
    playClick(state.soundEnabled);
    setState((prev) => ({
      ...prev,
      jobOffers: generateJobOffers(prev.managerReputation, prev.clubId, prev.division),
    }));
    showNotice('Ofertas de banquillo actualizadas según tu reputación.');
  }, [state.soundEnabled, showNotice]);

  const handleStartNewSeason = useCallback(() => {
    playWhistle(state.soundEnabled);
    setState((prev) => {
      const next = advanceToNewSeason(prev);
      const divNote =
        next.division < prev.division
          ? ' ¡Ascenso a 1ª División!'
          : next.division > prev.division
          ? ' Descenso a 2ª División.'
          : '';
      const cupNote =
        next.internationalTournament === 'libertadores'
          ? ' · ¡Clasificado a Copa Libertadores!'
          : next.internationalTournament === 'sudamericana'
          ? ' · ¡Clasificado a Copa Sudamericana!'
          : '';
      showNotice(`Temporada ${next.season} iniciada.${divNote}${cupNote}`);
      return next;
    });
    setActiveMatch(null);
    setSimMinute(0);
  }, [state.soundEnabled, showNotice]);

  const handleSimulateDays = useCallback(
    (days: number) => {
      if (isSimulating) return;
      playClick(state.soundEnabled);
      const { nextState, headline, daysAdvanced } = simulateDays(state, days);
      setState(nextState);
      showNotice(
        headline
          ? `+${daysAdvanced} ${daysAdvanced === 1 ? 'día' : 'días'} · ${headline}`
          : `Avanzaste ${daysAdvanced} ${daysAdvanced === 1 ? 'día' : 'días'} (${formatShortDateEs(nextState.currentDate)}).`
      );
    },
    [isSimulating, state, showNotice]
  );

  const handleSimulateToRound = useCallback(
    (targetRound: number) => {
      if (isSimulating || state.seasonFinished) return;
      playClick(state.soundEnabled);
      const out = simulateToRound(state, targetRound);
      setState(out.nextState);
      if (out.lastMatch) setActiveMatch(out.lastMatch);
      if (out.stopReason) {
        if (out.nextState.pendingBoardMeeting && out.nextState.pendingBoardMeeting.id !== state.pendingBoardMeeting?.id) {
          setBoardroomOpen(true);
        }
        showNotice(
          `Simulados ${out.matchesPlayed} partidos (${out.wins}V ${out.draws}E ${out.losses}D). ${out.stopReason}`
        );
      } else {
        showNotice(
          `Simulados ${out.matchesPlayed} ${out.matchesPlayed === 1 ? 'partido' : 'partidos'}: ${out.wins}V · ${out.draws}E · ${out.losses}D (hasta ${formatShortDateEs(out.nextState.currentDate)}).`
        );
      }
    },
    [isSimulating, state, showNotice]
  );

  const handleSimulateToWindowEnd = useCallback(() => {
    if (isSimulating) return;
    const closeDate = getActiveWindowCloseDate(state.currentDate);
    if (!closeDate) {
      showNotice('No hay ningún mercado abierto en esta fecha.');
      return;
    }
    let curr = state;
    let remaining = Math.min(90, Math.max(0, daysBetween(curr.currentDate, closeDate)));
    let safety = 0;
    while (remaining > 0 && safety < 50) {
      const step = Math.min(2, remaining);
      const res = simulateDays(curr, step);
      curr = res.nextState;
      remaining -= step;
      safety += 1;
    }
    setState(curr);
    playClick(curr.soundEnabled);
    showNotice(`Ventana avanzada hasta el cierre (${formatShortDateEs(curr.currentDate)}). Revisa las pujas y movimientos.`);
  }, [isSimulating, state, showNotice]);

  const handleChangeTactics = useCallback(
    (next: TeamTactics) => {
      playClick(state.soundEnabled);
      setState((prev) => ({ ...prev, tactics: next }));
    },
    [state.soundEnabled]
  );

  const handleApplyBoardOutcome = useCallback(
    (params: {
      trustDelta: number;
      newContract?: ManagerContract;
      budgetBoost?: number;
      resolveMeeting?: boolean;
      message: string;
    }) => {
      playClick(state.soundEnabled);
      setState((prev) => {
        const nextBudget = prev.budget + (params.budgetBoost || 0);
        const nextTrust = Math.max(0, Math.min(100, prev.boardTrust + params.trustDelta));
        return {
          ...prev,
          budget: nextBudget,
          boardTrust: nextTrust,
          managerContract: params.newContract ?? prev.managerContract,
          pendingBoardMeeting: params.resolveMeeting ? null : prev.pendingBoardMeeting,
          ledger:
            params.budgetBoost && params.budgetBoost > 0
              ? [
                  {
                    id: `led-board-${Date.now()}`,
                    season: prev.season,
                    round: prev.round,
                    concept: 'Inyección extraordinaria de la directiva',
                    category: 'Patrocinio',
                    amount: params.budgetBoost,
                    balanceAfter: nextBudget,
                  },
                  ...prev.ledger,
                ]
              : prev.ledger,
        };
      });
      showNotice(params.message);
    },
    [state.soundEnabled, showNotice]
  );

  const handleResign = useCallback(() => {
    playClick(state.soundEnabled);
    setBoardroomOpen(false);
    setState((prev) => ({
      ...prev,
      isUnemployed: true,
      formerClubName: prev.clubName,
      boardTrust: 0,
      pendingBoardMeeting: null,
      managerReputation: Math.max(40, Number((prev.managerReputation - 2).toFixed(1))),
      blockedJobs: { ...prev.blockedJobs, [prev.clubId]: 6 },
      jobOffers: generateJobOffers(Math.max(40, prev.managerReputation - 2), prev.clubId, prev.division),
    }));
    setActiveTab('plantilla');
    showNotice(`Dimitiste de ${state.clubName}. Quedas sin trabajo: avanza el tiempo para recibir ofertas.`);
  }, [state.clubName, state.soundEnabled, showNotice]);

  const handleRespondApproach = useCallback(
    (approachId: string, action: 'contactar' | 'representante' | 'esperar' | 'rechazar') => {
      const target = (state.coachApproaches || []).find((a) => a.id === approachId);
      if (!target) return;
      playClick(state.soundEnabled);

      if (action === 'rechazar') {
        setState((prev) => ({
          ...prev,
          boardTrust: prev.isUnemployed ? 0 : Math.min(100, prev.boardTrust + 4),
          coachApproaches: (prev.coachApproaches || []).map((a) =>
            a.id === approachId ? { ...a, status: 'rechazado' as const } : a
          ),
        }));
        showNotice(`Rechazaste el sondeo de ${target.targetName}.`);
        return;
      }

      if (action === 'esperar') {
        setState((prev) => ({
          ...prev,
          coachApproaches: (prev.coachApproaches || []).map((a) =>
            a.id === approachId ? { ...a, status: 'esperando' as const, roundsLeft: a.roundsLeft + 2 } : a
          ),
        }));
        showNotice(`Pediste tiempo a ${target.targetName}. Mantienen el interés 2 rondas más.`);
        return;
      }

      if (action === 'representante') {
        const improvedText =
          target.motive === 'plata'
            ? 'Tu representante consiguió +20% de prima salarial.'
            : 'Tu representante logró mejor presupuesto y cláusula de salida.';
        setState((prev) => ({
          ...prev,
          coachApproaches: (prev.coachApproaches || []).map((a) =>
            a.id === approachId
              ? {
                  ...a,
                  status: 'representante' as const,
                  budgetOrBonus: Math.round(a.budgetOrBonus * 1.15),
                  improvedOffer: improvedText,
                }
              : a
          ),
        }));
        showNotice(`${improvedText} (${target.targetName})`);
        return;
      }

      // action === 'contactar'
      if (target.targetKind === 'seleccion') {
        handleTakeNationalJob(target.targetId);
        setState((prev) => ({
          ...prev,
          coachApproaches: (prev.coachApproaches || []).filter((a) => a.id !== approachId),
        }));
        setActiveTab('selecciones');
        return;
      }

      if (target.country && target.division) {
        setState((prev) => ({
          ...prev,
          coachApproaches: (prev.coachApproaches || []).filter((a) => a.id !== approachId),
        }));
        switchToClub(target.country, target.division, target.targetId, target.budgetOrBonus);
      }
    },
    [state.coachApproaches, state.soundEnabled, handleTakeNationalJob, switchToClub, showNotice]
  );

  const handleContinueSave = useCallback(() => {
    const loaded = loadGameState() || savedPreview;
    if (!loaded) return;
    playClick(loaded.soundEnabled);
    setState(loaded);
    setSavedPreview(loaded);
    setActiveMatch(loaded.matchHistory[0] || null);
    setIsSimulating(false);
    setSimMinute(0);
    setNegotiatingPlayer(null);
    setManagingPlayerId(null);
    setPendingSale(null);
    setInterviewProfile(null);
    setBoardroomOpen(false);
    setActiveTab('plantilla');
    setScreen('game');
  }, [savedPreview]);

  const handleDeleteSave = useCallback(() => {
    clearGameState();
    setSavedPreview(null);
    showNotice('Partida guardada eliminada.');
  }, [showNotice]);

  const handleStartNewCareer = useCallback(
    (config: NewCareerConfig) => {
      if (simIntervalRef.current !== null) {
        window.clearInterval(simIntervalRef.current);
        simIntervalRef.current = null;
      }
      const presetRepOffset =
        config.preset === 'experimentado' ? -4 : config.preset === 'promesa' ? -10 : -16;
      const expYears =
        config.preset === 'experimentado' ? 5 : config.preset === 'promesa' ? 2 : 0;
      const clubInfo = findClubAnywhere(config.clubId);
      const baseOvr = clubInfo?.club.overall ?? 74;
      const startRep = Math.max(48, Math.min(86, baseOvr + presetRepOffset));
      const fresh =
        config.region === 'eu' && config.euCountry
          ? createEuropeanClubGameState(config.euCountry, config.division, config.clubId, {
              preserveReputation: startRep,
              experienceYears: expYears,
              style: config.style,
            })
          : createClubGameState(config.country, config.division, config.clubId, {
              preserveReputation: startRep,
              experienceYears: expYears,
              style: config.style,
            });
      const seeded: GameState = ensureWorldInitialized(fresh);
      const ts = saveGameState(seeded);
      const persisted: GameState = { ...seeded, lastSavedAt: ts };
      playClick(persisted.soundEnabled);
      setState(persisted);
      setSavedPreview(persisted);
      setActiveMatch(null);
      setIsSimulating(false);
      setSimMinute(0);
      setBlockedNegotiations({});
      setNegotiatingPlayer(null);
      setManagingPlayerId(null);
      setPendingSale(null);
      setInterviewProfile(null);
      setBoardroomOpen(false);
      setActiveTab('plantilla');
      setScreen('game');
      showNotice(`¡Bienvenido a ${persisted.clubName}! Nueva carrera iniciada.`);
    },
    [showNotice]
  );

  const handleReturnToMenu = useCallback(() => {
    if (simIntervalRef.current !== null) {
      window.clearInterval(simIntervalRef.current);
      simIntervalRef.current = null;
    }
    const ts = saveGameState(state);
    setSavedPreview({ ...state, lastSavedAt: ts });
    setIsSimulating(false);
    setBoardroomOpen(false);
    setScreen('menu');
  }, [state]);

  const handleResetGame = useCallback(() => {
    if (simIntervalRef.current !== null) {
      window.clearInterval(simIntervalRef.current);
      simIntervalRef.current = null;
    }
    clearGameState();
    const fresh = createInitialState();
    setState(fresh);
    setSavedPreview(null);
    setActiveMatch(null);
    setIsSimulating(false);
    setIsHalftime(false);
    setIsPaused(false);
    setSubsUsed(0);
    setMatchSubLog([]);
    isPausedRef.current = false;
    halftimeTriggeredRef.current = false;
    setSimMinute(0);
    setScreen('menu');
    showNotice('Partida reiniciada. Elige tu próximo club.');
  }, [showNotice]);

  const fifaActiveNow = Boolean(state.nationalWorld?.activeWindow?.active);
  const navItems: Array<{ id: NavTab; label: string }> = [
    { id: 'plantilla', label: state.isUnemployed ? 'Sin club' : 'Plantilla' },
    { id: 'calendario', label: 'Calendario' },
    { id: 'partido', label: 'Partido' },
    { id: 'mercado', label: state.transferOffers.length > 0 ? `Mercado · ${state.transferOffers.length}` : 'Mercado' },
    { id: 'prensa', label: state.pendingPressConference ? 'Prensa · 1' : 'Prensa' },
    { id: 'selecciones', label: fifaActiveNow ? 'Selecciones · FIFA' : 'Selecciones' },
    { id: 'ligas', label: 'Ligas' },
    { id: 'clubes', label: 'Clubes' },
    { id: 'finanzas', label: 'Finanzas' },
  ];

  if (screen === 'menu') {
    return (
      <>
        <MainMenuView
          savedGame={savedPreview}
          onContinueSave={handleContinueSave}
          onDeleteSave={handleDeleteSave}
          onStartNewCareer={handleStartNewCareer}
        />
        {notice && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-40 rounded-lg border border-[#28384B] bg-[#131E2A] px-4 py-2.5 text-sm text-[#F0F4F8] shadow-lg max-w-md"
          >
            {notice}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B1117] text-[#F0F4F8] flex flex-col">
      <header className="sticky top-0 z-30 border-b border-[#1E2B3A] bg-[#0B1117]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 md:gap-8 px-4 md:px-8 h-16">
          <button
            type="button"
            onClick={() => setActiveTab('plantilla')}
            className="font-display text-2xl font-bold tracking-tight text-[#F0F4F8] hover:text-[#34D399] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {state.isUnemployed ? 'Sin club' : state.clubName}
          </button>

          <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-6">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive ? 'text-[#F0F4F8]' : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
                  }`}
                >
                  {item.label}
                  {isActive && <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#10B981]" />}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            disabled={isSimulating}
            onClick={() => setActiveTab(state.isUnemployed ? 'plantilla' : 'partido')}
            className="rounded-lg bg-[#10B981] px-4 py-2 text-sm font-semibold text-[#062118] transition-colors hover:bg-[#34D399] disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSimulating
              ? `Jugando ${simMinute}'`
              : state.isUnemployed
              ? 'Buscar club'
              : state.seasonFinished
              ? 'Fin temporada'
              : 'Siguiente partido'}
          </button>
        </div>

        <nav aria-label="Navegación móvil" className="flex md:hidden items-center gap-1 overflow-x-auto border-t border-[#1A2533] px-4 py-1.5">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === item.id ? 'bg-[#1D2B3A] text-[#F0F4F8]' : 'text-[#8B9CB0]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <div className="border-b border-[#1A2533] bg-[#0E151E]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 md:px-8 py-2.5 text-sm">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 tabular-nums">
            <div className="flex items-baseline gap-2">
              <span className="text-xs text-[#7C8EA3]">Presupuesto</span>
              <span className={`font-mono text-sm font-semibold ${state.budget < 0 ? 'text-[#F87171]' : 'text-[#34D399]'}`}>
                {formatCurrency(state.budget)}
              </span>
            </div>

            <span className="hidden sm:inline text-[#1E2B3A]" aria-hidden="true">|</span>

            <div className="flex items-baseline gap-2">
              <span className="text-xs text-[#7C8EA3]">Media XI</span>
              <span className="font-mono text-sm font-semibold text-[#F0F4F8]">{teamRating}</span>
            </div>

            <span className="hidden sm:inline text-[#1E2B3A]" aria-hidden="true">|</span>

            <div className="flex items-baseline gap-2">
              <span className="text-xs text-[#7C8EA3]">Rep. DT</span>
              <span className="font-mono text-sm font-semibold text-[#34D399]">{Math.round(state.managerReputation)}</span>
            </div>

            <span className="hidden sm:inline text-[#1E2B3A]" aria-hidden="true">|</span>

            <div className="flex items-baseline gap-2">
              <span className="text-xs text-[#7C8EA3]">Confianza</span>
              <span
                className={`font-mono text-sm font-semibold ${
                  state.boardTrust <= 30
                    ? 'text-[#F87171]'
                    : state.boardTrust <= 55
                    ? 'text-[#FBBF24]'
                    : 'text-[#E2E8F0]'
                }`}
              >
                {state.boardTrust}%
              </span>
            </div>

            <span className="hidden md:inline text-[#1E2B3A]" aria-hidden="true">|</span>

            <div className="flex items-baseline gap-2 text-xs text-[#94A3B8]">
              <span className="font-mono text-[#E2E8F0]">{formatShortDateEs(state.currentDate)}</span>
              <span aria-hidden="true">·</span>
              <span>{COUNTRY_META[state.country].name} · {state.division}ª</span>
              <span aria-hidden="true">·</span>
              <span>T{state.season} J{state.round}/{state.maxRounds}</span>
              <span aria-hidden="true">·</span>
              <span>{userRank}º ({userPoints} pts)</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setBoardroomOpen(true)}
              className={`relative inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                state.pendingBoardMeeting
                  ? 'border-[#F59E0B]/70 bg-[#F59E0B]/15 text-[#FBBF24]'
                  : 'border-[#28384B] bg-[#111923] text-[#E2E8F0] hover:border-[#10B981]/60 hover:text-[#34D399]'
              }`}
            >
              <Briefcase className="h-3.5 w-3.5" />
              Directiva
              <span className="hidden sm:inline font-mono text-[10px] opacity-80">
                · {state.managerContract.yearsLeft}a
              </span>
              {state.pendingBoardMeeting && (
                <span className="h-2 w-2 rounded-full bg-[#FBBF24]" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handleManualSave}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#28384B] bg-[#111923] px-2.5 py-1 text-xs font-medium text-[#E2E8F0] hover:border-[#10B981]/60 hover:text-[#34D399] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              Guardar
              <span className="hidden sm:inline font-mono text-[11px] text-[#7C8EA3]">
                · {formatSavedTime(state.lastSavedAt)}
              </span>
            </button>

            <button
              type="button"
              onClick={handleReturnToMenu}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#28384B] bg-[#111923] px-2.5 py-1 text-xs font-medium text-[#CBD5E1] hover:border-[#10B981]/60 hover:text-[#34D399] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Home className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Menú</span>
            </button>

            <button
              type="button"
              onClick={() => setState((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }))}
              aria-label={state.soundEnabled ? 'Silenciar efectos' : 'Activar efectos'}
              className="inline-flex items-center gap-1 text-xs text-[#7C8EA3] hover:text-[#E2E8F0] transition-colors cursor-pointer"
            >
              {state.soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {state.nationalWorld?.activeWindow?.active && state.nationalWorld.managedTeamId && (() => {
        const mt = state.nationalWorld.teams.find((t) => t.id === state.nationalWorld?.managedTeamId);
        if (!mt) return null;
        return (
          <div className="border-b border-[#10B981]/40 bg-[#0B2620] px-4 md:px-8 py-2">
            <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#34D399]">
                ★ Fecha FIFA activa · Prioridad: {mt.flag || ''} {mt.name} — {state.nationalWorld.activeWindow?.label} (club en segundo plano)
              </span>
              {activeTab !== 'selecciones' && (
                <button
                  type="button"
                  onClick={() => setActiveTab('selecciones')}
                  className="rounded-md bg-[#10B981] px-2.5 py-1 text-[11px] font-semibold text-[#062118] hover:bg-[#34D399] cursor-pointer"
                >
                  Ir a Selección
                </button>
              )}
            </div>
          </div>
        );
      })()}

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 md:px-8 py-8">
        {state.isUnemployed && (activeTab === 'plantilla' || activeTab === 'calendario' || activeTab === 'partido' || activeTab === 'mercado') && (
          <UnemployedPanel
            formerClubName={state.formerClubName}
            currentDate={state.currentDate}
            reputation={state.managerReputation}
            trophies={state.trophies}
            jobOffers={state.jobOffers}
            coachApproaches={state.coachApproaches || []}
            onAdvanceDays={handleSimulateDays}
            onAcceptOffer={handleAcceptJobOffer}
            onRespondApproach={handleRespondApproach}
            onGoToNationalTeams={() => setActiveTab('selecciones')}
          />
        )}

        {!state.isUnemployed && activeTab === 'plantilla' && (
          <SquadView
            players={state.players}
            youthAcademy={state.youthAcademy || []}
            academyLevel={state.clubs[state.clubId]?.youthAcademy ?? 6}
            userCountry={state.country}
            teamRating={teamRating}
            wageBill={wageBill}
            budget={state.budget}
            tactics={state.tactics}
            onChangeTactics={handleChangeTactics}
            onToggleStarter={handleToggleStarter}
            onSwapPlayers={handleSwapPlayers}
            onChangePlayerPosition={handleChangePlayerPosition}
            onAutoSelectXI={handleAutoSelectXI}
            onQuickToggleListed={handleQuickToggleListed}
            onBoostPlayer={handleBoostPlayer}
            onResolveRebellion={handleResolveRebellion}
            onScoutYouth={handleScoutYouth}
            onTrainYouth={handleTrainYouth}
            onPromoteYouth={handlePromoteYouth}
            onReleaseYouth={handleReleaseYouth}
            onManagePlayer={(id) => {
              setManagingInitialTab(undefined);
              setManagingPlayerId(id);
            }}
          />
        )}

        {!state.isUnemployed && activeTab === 'calendario' && (
          <CalendarView
            clubName={state.clubName}
            season={state.season}
            currentDate={state.currentDate}
            round={state.round}
            maxRounds={state.maxRounds}
            seasonFinished={state.seasonFinished}
            schedule={state.schedule}
            clubOveralls={state.clubOveralls}
            onGoToNextMatch={() => setActiveTab('partido')}
            onSimulateToRound={handleSimulateToRound}
            onSimulateToWindowEnd={handleSimulateToWindowEnd}
            onSimulateDays={handleSimulateDays}
            onStartNewSeason={handleStartNewSeason}
          />
        )}

        {!state.isUnemployed && activeTab === 'partido' && (
          <MatchView
            clubName={state.clubName}
            clubStadium={state.clubStadium}
            currentDate={state.currentDate}
            season={state.season}
            round={state.round}
            maxRounds={state.maxRounds}
            seasonFinished={state.seasonFinished}
            userRating={teamRating}
            players={state.players}
            tactics={state.tactics}
            preferredStyle={state.clubs[state.clubId]?.coachRequirements.preferredStyle}
            nextRival={nextRival}
            nextCompetition={state.nextCompetition}
            nextCompetitionLabel={nextCompetitionLabel}
            nextMatchIsHome={state.nextMatchIsHome}
            isSimulating={isSimulating}
            matchMode={matchMode}
            matchSpeed={matchSpeed}
            isHalftime={isHalftime}
            isPaused={isPaused}
            simMinute={simMinute}
            subsUsed={subsUsed}
            maxSubs={5}
            matchSubLog={matchSubLog}
            activeMatch={activeMatch}
            matchHistory={state.matchHistory}
            userRank={userRank}
            onChangeTactics={handleChangeTactics}
            onPlayMatch={handlePlayMatch}
            onSimulateMatch={handleSimulateMatch}
            onSetMatchSpeed={handleSetMatchSpeed}
            onTogglePause={handleTogglePause}
            onResumeMatch={handleResumeMatch}
            onLiveSubstitution={handleLiveSubstitution}
            onSkipSimulation={finalizeSimulation}
            onStartNewSeason={handleStartNewSeason}
          />
        )}

        {!state.isUnemployed && activeTab === 'mercado' && (
          <MarketView
            currentDate={state.currentDate}
            budget={state.budget}
            userClubId={state.clubId}
            userCountry={state.country}
            userClubName={state.clubName}
            userDivision={state.division}
            userClubOverall={teamRating}
            allStandings={state.allStandings}
            globalMarket={state.globalMarket}
            transferOffers={state.transferOffers}
            marketFeed={state.marketFeed || []}
            activeBiddingWars={state.activeBiddingWars || []}
            blockedNegotiations={blockedNegotiations}
            onOpenNegotiation={(player) => setNegotiatingPlayer(player)}
            onRefreshScouts={handleRefreshScouts}
            onAcceptOffer={handleAcceptOffer}
            onRejectOffer={handleRejectOffer}
            onCounterOfferPlayer={(playerId) => {
              setManagingInitialTab('transferible');
              setManagingPlayerId(playerId);
            }}
            onSimulateDays={handleSimulateDays}
            preAgreements={state.preAgreements || []}
            onExecutePreAgreement={handleExecutePreAgreement}
            onCancelPreAgreement={handleCancelPreAgreement}
          />
        )}

        {activeTab === 'ligas' && (
          <LeaguesView
            activeCountry={state.country}
            activeDivision={state.division}
            activeClubId={state.clubId}
            managerReputation={state.managerReputation}
            allStandings={state.allStandings}
            internationalTournament={state.internationalTournament}
            internationalStandings={state.internationalStandings}
            clubs={state.clubs}
            coach={coachProfile}
            jobOffers={state.jobOffers}
            blockedJobs={state.blockedJobs}
            careerWins={state.careerWins}
            careerDraws={state.careerDraws}
            careerLosses={state.careerLosses}
            careerPromotions={state.careerPromotions}
            recentForm={state.recentForm}
            players={state.players}
            season={state.season}
            trophies={state.trophies}
            onChangeManagerStyle={handleChangeManagerStyle}
            onAskForJob={handleAskForJob}
            onAcceptJobOffer={handleAcceptJobOffer}
            onRefreshJobOffers={handleRefreshJobOffers}
            europeanStandings={state.europeanStandings}
            uefaStandings={state.uefaStandings}
            uefaEpsCountries={state.uefaEpsCountries}
            conmebolSeason={state.conmebolSeason}
            uefaBrackets={state.uefaBrackets}
            domesticCup={state.domesticCups?.[state.country]}
            round={state.round}
            seasonAwards={state.seasonAwards || []}
            trophyCabinet={state.trophyCabinet || []}
            onPreviewGala={handlePreviewGala}
          />
        )}

        {activeTab === 'prensa' && (
          <PressView
            clubName={state.isUnemployed ? 'Agente libre' : state.clubName}
            season={state.season}
            round={state.round}
            currentDate={state.currentDate}
            pressNews={state.pressNews || []}
            pendingPressConference={state.pendingPressConference || null}
            coachCarousel={state.coachCarousel || []}
            clubStreaks={state.clubStreaks || []}
            fanMood={state.fanMood}
            classicHistory={state.classicHistory}
            pressProfile={state.pressProfile}
            coachApproaches={state.coachApproaches}
            onAnswerPress={handleAnswerPress}
            onRespondApproach={handleRespondApproach}
          />
        )}

        {activeTab === 'selecciones' && state.nationalWorld && (
          <NationalTeamsView
            world={state.nationalWorld}
            currentDate={state.currentDate}
            clubName={state.isUnemployed ? 'Sin club' : state.clubName}
            managerReputation={state.managerReputation}
            trophies={state.trophies}
            onTakeNationalJob={handleTakeNationalJob}
            onLeaveNationalJob={handleLeaveNationalJob}
            onToggleCallUp={handleToggleCallUp}
            onPlayWindowMatch={handlePlayNationalMatch}
            onOrganizeFriendly={handleOrganizeFriendly}
            onApplyNationalJob={handleApplyNationalJob}
            onRespondProposal={handleRespondNationalProposal}
            onRefreshProposals={handleRefreshNationalProposals}
          />
        )}

        {activeTab === 'clubes' && (
          <ClubsDbView
            clubs={state.clubs}
            activeClubId={state.clubId}
            coach={coachProfile}
            blockedJobs={state.blockedJobs}
            onAskForJob={handleAskForJob}
          />
        )}

        {activeTab === 'finanzas' && (
          <FinancesView
            budget={state.budget}
            wageBill={wageBill}
            ledger={state.ledger}
            transferClauses={state.transferClauses}
            lastSavedAt={state.lastSavedAt}
            onManualSave={handleManualSave}
            onResetGame={handleResetGame}
          />
        )}
      </main>

      {negotiatingPlayer && (
        <NegotiationModal
          player={negotiatingPlayer}
          budget={state.budget}
          userClubId={state.clubId}
          userClubName={state.clubName}
          userCountry={state.country}
          userDivision={state.division}
          userClubOverall={teamRating}
          userRank={userRank}
          userTotalTeams={Math.max(1, activeTable.length)}
          managerReputation={state.managerReputation}
          allStandings={state.allStandings}
          userPlayers={state.players}
          onClose={() => setNegotiatingPlayer(null)}
          onCompleteSigning={handleCompleteSigning}
          onNegotiationCollapsed={handleNegotiationCollapsed}
          onCreatePreAgreement={handleCreatePreAgreement}
          onTransferHijacked={handleTransferHijacked}
        />
      )}

      {interviewProfile && (
        <JobInterviewModal
          profile={interviewProfile}
          state={state}
          onClose={() => setInterviewProfile(null)}
          onHired={handleJobHired}
          onRejected={handleJobRejected}
        />
      )}

      {managingPlayer && (
        <PlayerContractModal
          player={managingPlayer}
          clubs={state.clubs}
          userClubId={state.clubId}
          userClubName={state.clubName}
          userCountry={state.country}
          userDivision={state.division}
          budget={state.budget}
          canLosePlayer={state.players.filter((p) => !p.onLoan).length > 12}
          initialTab={managingInitialTab}
          initialOffers={state.transferOffers.filter((o) => o.playerId === managingPlayer.id)}
          onClose={() => {
            setManagingPlayerId(null);
            setManagingInitialTab(undefined);
          }}
          onRenew={handleRenewContract}
          onLoan={handleLoanPlayer}
          onRecallLoan={handleRecallLoan}
          onToggleListed={handleToggleTransferListed}
          onAcceptSale={handleAcceptSaleFromModal}
          onTerminate={handleTerminateContract}
        />
      )}

      {pendingSale && (
        <SaleDecisionModal
          pending={pendingSale}
          onConfirm={handleConfirmPendingSale}
          onClose={() => setPendingSale(null)}
        />
      )}

      {boardroomOpen && (
        <BoardroomModal
          state={state}
          meeting={state.pendingBoardMeeting}
          userRank={userRank}
          totalTeams={Math.max(1, activeTable.length)}
          onClose={() => setBoardroomOpen(false)}
          onApplyBoardOutcome={handleApplyBoardOutcome}
          onResign={handleResign}
        />
      )}

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 rounded-lg border border-[#28384B] bg-[#131E2A] px-4 py-2.5 text-sm text-[#F0F4F8] shadow-lg max-w-md"
        >
          {notice}
        </div>
      )}
    </div>
  );
}
