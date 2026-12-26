import { useMemo, useState } from 'react';
import {
  Play,
  Pause,
  FastForward,
  Trophy,
  RotateCcw,
  Zap,
  ArrowLeftRight,
} from 'lucide-react';
import { CompetitionType, MatchResult, Player, RivalClub, TeamTactics } from '../game/types';
import { formatCurrency, formatSignedCurrency } from '../game/engine';
import { formatDateEs } from '../game/calendar';
import {
  FORMATION_OPTIONS,
  MENTALITY_OPTIONS,
  PRESSING_OPTIONS,
  TEMPO_OPTIONS,
  WIDTH_OPTIONS,
  getTacticsEffect,
} from '../game/boardroom';
import { PreferredCoachStyle } from '../game/clubsDb';
import { getClubLogoUrl } from '../game/soccerWikiIndex';

export interface MatchSubLogEntry {
  minute: number;
  outName: string;
  inName: string;
}

interface MatchViewProps {
  clubName: string;
  clubStadium: string;
  currentDate: string;
  season: number;
  round: number;
  maxRounds: number;
  seasonFinished: boolean;
  userRating: number;
  players: Player[];
  tactics: TeamTactics;
  preferredStyle?: PreferredCoachStyle;
  nextRival: RivalClub;
  nextCompetition: CompetitionType;
  nextCompetitionLabel: string;
  nextMatchIsHome: boolean;
  isSimulating: boolean;
  matchMode: 'sim' | 'play';
  matchSpeed: 1 | 2 | 3;
  isHalftime: boolean;
  isPaused: boolean;
  simMinute: number;
  subsUsed: number;
  maxSubs?: number;
  matchSubLog: MatchSubLogEntry[];
  activeMatch: MatchResult | null;
  matchHistory: MatchResult[];
  userRank: number;
  onChangeTactics: (next: TeamTactics) => void;
  onPlayMatch: () => void;
  onSimulateMatch: () => void;
  onSetMatchSpeed: (speed: 1 | 2 | 3) => void;
  onTogglePause: () => void;
  onResumeMatch: () => void;
  onLiveSubstitution: (outPlayerId: string, inPlayerId: string) => void;
  onSkipSimulation: () => void;
  onStartNewSeason: () => void;
}

const STADIUM_IMAGE = '/src/assets/images/hero_stadium_night_1798217767028.jpg';
const CREST_IMAGE = '/src/assets/images/club_crest_valderas_1798217765730.jpg';

export function MatchView({
  clubName,
  clubStadium,
  currentDate,
  season,
  round,
  maxRounds,
  seasonFinished,
  userRating,
  players,
  tactics,
  preferredStyle,
  nextRival,
  nextCompetition,
  nextCompetitionLabel,
  nextMatchIsHome,
  isSimulating,
  matchMode,
  matchSpeed,
  isHalftime,
  isPaused,
  simMinute,
  subsUsed,
  maxSubs = 5,
  matchSubLog,
  activeMatch,
  matchHistory,
  userRank,
  onChangeTactics,
  onPlayMatch,
  onSimulateMatch,
  onSetMatchSpeed,
  onTogglePause,
  onResumeMatch,
  onLiveSubstitution,
  onSkipSimulation,
  onStartNewSeason,
}: MatchViewProps) {
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(null);
  const [showLivePanel, setShowLivePanel] = useState(false);
  const [selectedOutId, setSelectedOutId] = useState<string | null>(null);
  const tacticsFx = getTacticsEffect(tactics, preferredStyle);

  const onPitchPlayers = useMemo(
    () =>
      players
        .filter((p) => p.starter && !p.onLoan)
        .sort((a, b) => a.position.localeCompare(b.position) || b.overall - a.overall),
    [players]
  );

  const benchPlayers = useMemo(
    () =>
      players
        .filter((p) => !p.starter && !p.onLoan)
        .sort((a, b) => b.overall - a.overall),
    [players]
  );

  const displayedMatch =
    selectedHistoryId
      ? matchHistory.find((m) => m.id === selectedHistoryId) || activeMatch
      : activeMatch;

  const isViewingLatestLive = !selectedHistoryId && isSimulating && activeMatch;
  const isPlayLive = Boolean(isViewingLatestLive && matchMode === 'play');
  const shouldShowSubsPanel = isPlayLive && (isHalftime || showLivePanel);

  const visibleGoals = displayedMatch
    ? isViewingLatestLive
      ? displayedMatch.goals.filter((g) => g.minute <= simMinute)
      : displayedMatch.goals
    : [];

  const liveHomeGoals = visibleGoals.filter((g) => g.team === 'home').length;
  const liveAwayGoals = visibleGoals.filter((g) => g.team === 'away').length;

  const activeLiveVar = useMemo(() => {
    if (!displayedMatch?.varChecks?.length) return null;
    if (isViewingLatestLive) {
      return (
        displayedMatch.varChecks.find((v) => simMinute >= v.minute && simMinute <= v.minute + 10) ||
        null
      );
    }
    return null;
  }, [displayedMatch, isViewingLatestLive, simMinute]);

  const outcomeLabel = (o: 'V' | 'E' | 'D') =>
    o === 'V' ? 'Victoria' : o === 'E' ? 'Empate' : 'Derrota';

  const outcomeClass = (o: 'V' | 'E' | 'D') =>
    o === 'V'
      ? 'text-[#34D399]'
      : o === 'E'
      ? 'text-[#FBBF24]'
      : 'text-[#F87171]';

  const homeTeamName = displayedMatch
    ? displayedMatch.homeTeam
    : nextMatchIsHome
    ? clubName
    : nextRival.name;
  const awayTeamName = displayedMatch
    ? displayedMatch.awayTeam
    : nextMatchIsHome
    ? nextRival.name
    : clubName;

  const homeLogo = getClubLogoUrl(homeTeamName);
  const awayLogo = getClubLogoUrl(awayTeamName);

  const homeRating = displayedMatch
    ? displayedMatch.isUserHome
      ? displayedMatch.userRating
      : displayedMatch.rivalRating
    : nextMatchIsHome
    ? userRating
    : nextRival.overall;

  const awayRating = displayedMatch
    ? displayedMatch.isUserHome
      ? displayedMatch.rivalRating
      : displayedMatch.userRating
    : nextMatchIsHome
    ? nextRival.overall
    : userRating;

  const ratingDiff = userRating - nextRival.overall;
  const difficultyText =
    ratingDiff >= 5
      ? 'Favorito claro'
      : ratingDiff >= 1
      ? 'Ligera ventaja'
      : ratingDiff <= -5
      ? 'Rival muy exigente'
      : ratingDiff <= -1
      ? 'Partido difícil'
      : 'Duelo muy parejo';

  const homeScorers = visibleGoals.filter((g) => g.team === 'home');
  const awayScorers = visibleGoals.filter((g) => g.team === 'away');

  const activeCompLabel = displayedMatch ? displayedMatch.competitionLabel : nextCompetitionLabel;
  const activeCompType = displayedMatch ? displayedMatch.competition : nextCompetition;

  const speedDurationHint =
    matchSpeed === 1 ? '1:45 min' : matchSpeed === 2 ? '0:52 min' : '0:35 min';

  return (
    <section className="space-y-8">
      {/* Stadium Matchday Hero */}
      <div className="relative overflow-hidden rounded-xl border border-[#1E2B3A] bg-[#0F1722]">
        <img
          src={STADIUM_IMAGE}
          alt="Estadio de fútbol iluminado de noche"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover object-center opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0B1117]/85 via-[#0B1117]/78 to-[#0B1117]/95" />

        <div className="relative z-10 p-6 md:p-8 lg:p-10">
          {/* Top metadata line */}
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#A3B3C6]">
            <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
              <span
                className={
                  activeCompType === 'copa_internacional'
                    ? 'text-[#FBBF24] font-semibold'
                    : activeCompType === 'copa_nacional'
                    ? 'text-[#34D399] font-semibold'
                    : 'text-[#E2E8F0] font-semibold'
                }
              >
                {activeCompLabel}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                T{season} · J{displayedMatch ? displayedMatch.round : round}/{maxRounds}
              </span>
              <span aria-hidden="true">·</span>
              <span>{formatDateEs(currentDate)}</span>
              <span aria-hidden="true">·</span>
              <span>
                {displayedMatch
                  ? displayedMatch.isUserHome
                    ? clubStadium
                    : `Estadio de ${displayedMatch.homeTeam}`
                  : nextMatchIsHome
                  ? clubStadium
                  : nextRival.stadium}
              </span>
            </div>

            {displayedMatch && !isViewingLatestLive && (
              <span className={`font-semibold ${outcomeClass(displayedMatch.outcome)}`}>
                {outcomeLabel(displayedMatch.outcome)}
              </span>
            )}
            {isViewingLatestLive && (
              <span className="font-mono font-semibold text-[#34D399] tabular-nums">
                {isHalftime
                  ? "Entretiempo · 45'"
                  : isPaused
                  ? `En pausa · ${simMinute}'`
                  : matchMode === 'play'
                  ? `En vivo (x${matchSpeed}) · ${simMinute}'`
                  : `Simulando · ${simMinute}'`}
              </span>
            )}
          </div>

          {/* Scoreboard Grid */}
          <div className="mt-8 grid grid-cols-1 items-center gap-6 md:grid-cols-[1fr_auto_1fr]">
            {/* Home Team */}
            <div className="flex items-center gap-4 md:justify-end md:text-right">
              <div className="order-2 md:order-1">
                <div className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#F0F4F8]">
                  {homeTeamName}
                </div>
                <div className="mt-1 font-mono text-xs text-[#94A3B8] tabular-nums">
                  Local · Media {homeRating}
                </div>
              </div>
              {homeLogo ? (
                <img
                  src={homeLogo}
                  alt={`Escudo de ${homeTeamName}`}
                  referrerPolicy="no-referrer"
                  className="order-1 md:order-2 h-14 w-14 rounded-lg border border-[#28384B] bg-[#0B1117]/60 object-contain p-1 shrink-0"
                />
              ) : homeTeamName === clubName ? (
                <img
                  src={CREST_IMAGE}
                  alt={`Escudo de ${clubName}`}
                  referrerPolicy="no-referrer"
                  className="order-1 md:order-2 h-14 w-14 rounded-lg border border-[#28384B] object-cover shrink-0"
                />
              ) : (
                <div className="order-1 md:order-2 flex h-14 w-14 items-center justify-center rounded-lg border border-[#28384B] bg-[#16212E] font-display text-2xl font-bold text-[#CBD5E1] shrink-0">
                  {homeTeamName.slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>

            {/* Center Score / VS */}
            <div className="flex flex-col items-center justify-center px-4">
              {displayedMatch ? (
                <div className="font-display text-6xl md:text-7xl font-bold leading-none tracking-tight text-[#F0F4F8] tabular-nums">
                  {isViewingLatestLive ? liveHomeGoals : displayedMatch.homeGoals}
                  <span className="mx-3 text-[#475569]">-</span>
                  {isViewingLatestLive ? liveAwayGoals : displayedMatch.awayGoals}
                </div>
              ) : (
                <div className="font-display text-5xl font-bold leading-none text-[#64748B]">
                  VS
                </div>
              )}
              {isViewingLatestLive && (
                <div className="mt-3 flex flex-col items-center gap-1.5">
                  <div className="h-1.5 w-36 overflow-hidden rounded-full bg-[#1E2B3A]">
                    <div
                      className={`h-full transition-transform duration-150 origin-left ${
                        isHalftime ? 'bg-[#FBBF24]' : 'bg-[#10B981]'
                      }`}
                      style={{ transform: `scaleX(${Math.min(1, simMinute / 90)})` }}
                    />
                  </div>
                  {matchMode === 'play' && (
                    <span className="font-mono text-[10px] text-[#8B9CB0] tabular-nums">
                      Duración total a x{matchSpeed}: {speedDurationHint} · Cambios {subsUsed}/{maxSubs}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Away Team */}
            <div className="flex items-center gap-4 md:justify-start">
              {awayLogo ? (
                <img
                  src={awayLogo}
                  alt={`Escudo de ${awayTeamName}`}
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 rounded-lg border border-[#28384B] bg-[#0B1117]/60 object-contain p-1 shrink-0"
                />
              ) : awayTeamName === clubName ? (
                <img
                  src={CREST_IMAGE}
                  alt={`Escudo de ${clubName}`}
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 rounded-lg border border-[#28384B] object-cover shrink-0"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-[#28384B] bg-[#16212E] font-display text-2xl font-bold text-[#CBD5E1] shrink-0">
                  {awayTeamName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div>
                <div className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#F0F4F8]">
                  {awayTeamName}
                </div>
                <div className="mt-1 font-mono text-xs text-[#94A3B8] tabular-nums">
                  Visitante · Media {awayRating}
                </div>
              </div>
            </div>
          </div>

          {/* LIVE VAR CHECK OVERLAY BANNER (visible in BOTH sim & play modes!) */}
          {activeLiveVar && (
            <div className="mt-5 rounded-lg border border-[#A855F7]/70 bg-[#2A1042]/90 px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-lg">
              <div className="flex items-center gap-3">
                <span className="rounded bg-[#A855F7] px-2.5 py-1 font-mono text-xs font-extrabold uppercase tracking-widest text-white">
                  VAR {activeLiveVar.minute}&apos;
                </span>
                <div>
                  <div className="text-sm font-bold text-[#F3E8FF]">
                    Revisión VAR en curso · {activeLiveVar.team === 'home' ? homeTeamName : awayTeamName}
                  </div>
                  <div className="text-xs text-[#D8B4FE]">
                    {activeLiveVar.reason} → <strong>{activeLiveVar.decision}</strong>
                  </div>
                </div>
              </div>
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wide text-[#E9D5FF]">
                {/anulad|corregid|penal concedid|roja direct/i.test(activeLiveVar.decision)
                  ? 'Decisión modificada'
                  : 'Decisión confirmada'}
              </span>
            </div>
          )}

          {/* Goalscorers Display */}
          {displayedMatch && (
            <div className="mt-8 grid grid-cols-1 gap-4 border-t border-[#1E2B3A]/90 pt-5 md:grid-cols-2">
              <div className="space-y-1.5 md:text-right md:pr-6">
                <div className="text-xs font-medium text-[#7C8EA3]">
                  Goleadores · {displayedMatch.homeTeam}
                </div>
                {homeScorers.length === 0 ? (
                  <p className="text-sm text-[#64748B]">Sin goles</p>
                ) : (
                  homeScorers.map((g, i) => (
                    <div key={`${g.minute}-${i}`} className="text-sm text-[#E2E8F0]">
                      <span className="font-medium">{g.scorer}</span>{' '}
                      <span className="font-mono text-xs text-[#34D399] tabular-nums">
                        {g.minute}&apos;
                      </span>{' '}
                      <span className="text-xs text-[#8B9CB0]">· {g.detail}</span>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-1.5 md:pl-6 md:border-l md:border-[#1E2B3A]/90">
                <div className="text-xs font-medium text-[#7C8EA3]">
                  Goleadores · {displayedMatch.awayTeam}
                </div>
                {awayScorers.length === 0 ? (
                  <p className="text-sm text-[#64748B]">Sin goles</p>
                ) : (
                  awayScorers.map((g, i) => (
                    <div key={`${g.minute}-${i}`} className="text-sm text-[#E2E8F0]">
                      <span className="font-mono text-xs text-[#F59E0B] tabular-nums">
                        {g.minute}&apos;
                      </span>{' '}
                      <span className="font-medium">{g.scorer}</span>{' '}
                      <span className="text-xs text-[#8B9CB0]">· {g.detail}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Live Substitutions Log */}
          {matchSubLog.length > 0 && isViewingLatestLive && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-[#1E2B3A]/80 pt-3 text-xs text-[#A3B3C6]">
              {matchSubLog.map((s, idx) => (
                <span key={`${s.minute}-${idx}`} className="font-mono tabular-nums">
                  {s.minute}&apos; <span className="text-[#34D399]">▲ {s.inName}</span>{' '}
                  <span className="text-[#F87171]">▼ {s.outName}</span>
                </span>
              ))}
            </div>
          )}

          {/* Live Minute-by-Minute Commentary Feed */}
          {displayedMatch?.commentary && displayedMatch.commentary.length > 0 && (isViewingLatestLive || !selectedHistoryId) && (
            <div className="mt-5 rounded-lg border border-[#1E2B3A] bg-[#0B1117]/88 p-3.5 max-h-44 overflow-y-auto space-y-1.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#7C8EA3] mb-1">
                Narración minuto a minuto
              </div>
              {[...displayedMatch.commentary]
                .filter((ev) => !isViewingLatestLive || ev.minute <= simMinute)
                .reverse()
                .map((ev, idx) => {
                  const color =
                    ev.type === 'gol'
                      ? 'text-[#34D399] font-semibold'
                      : ev.type === 'roja' || ev.type === 'lesion'
                      ? 'text-[#F87171] font-medium'
                      : ev.type === 'amarilla' || ev.type === 'palo' || ev.type === 'penal'
                      ? 'text-[#FBBF24]'
                      : ev.type === 'var'
                      ? 'text-[#C084FC] font-semibold'
                      : ev.type === 'atajada' || ev.type === 'tiro_libre'
                      ? 'text-[#38BDF8]'
                      : 'text-[#CBD5E1]';
                  const tag =
                    ev.type === 'gol'
                      ? 'GOL'
                      : ev.type === 'var'
                      ? 'VAR'
                      : ev.type === 'amarilla'
                      ? 'AMAR.'
                      : ev.type === 'roja'
                      ? 'ROJA'
                      : ev.type === 'lesion'
                      ? 'LESIÓN'
                      : ev.type === 'penal'
                      ? 'PENAL'
                      : ev.type === 'palo'
                      ? 'PALO'
                      : ev.type === 'atajada'
                      ? 'ATAJ.'
                      : ev.type === 'tiro_libre'
                      ? 'T.L.'
                      : ev.type === 'ocasion'
                      ? 'OCAS.'
                      : '';
                  return (
                    <div key={`${ev.minute}-${ev.type}-${idx}`} className="flex items-start gap-2 text-xs">
                      <span className="font-mono text-[11px] text-[#7C8EA3] tabular-nums w-8 shrink-0">
                        {ev.minute}&apos;
                      </span>
                      {tag && (
                        <span className={`font-mono text-[10px] font-bold w-12 shrink-0 ${color}`}>
                          {tag}
                        </span>
                      )}
                      <span className={color}>{ev.text}</span>
                    </div>
                  );
                })}
            </div>
          )}

          {/* Halftime Banner (ONLY in played match mode) */}
          {isPlayLive && isHalftime && (
            <div className="mt-6 rounded-lg border border-[#F59E0B]/55 bg-[#F59E0B]/12 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <div className="font-display text-xl font-bold text-[#FBBF24]">
                  Entretiempo · Minuto 45&apos;
                </div>
                <p className="text-xs text-[#FDE68A]/90">
                  Ajusta la formación, instrucciones tácticas o realiza hasta {maxSubs - subsUsed} cambios restantes antes de reanudar.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedOutId(null);
                    onResumeMatch();
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#10B981] px-5 py-2.5 text-sm font-semibold text-[#062118] hover:bg-[#34D399] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Iniciar 2.º tiempo
                </button>
                <button
                  type="button"
                  onClick={onSkipSimulation}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#F59E0B]/60 bg-[#0B1117]/80 px-4 py-2.5 text-xs font-medium text-[#FDE68A] hover:bg-[#16212E] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <FastForward className="h-3.5 w-3.5" />
                  Saltar partido
                </button>
              </div>
            </div>
          )}

          {/* Action Bar */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
            {seasonFinished && !isSimulating ? (
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="inline-flex items-center gap-2 text-sm text-[#34D399] font-medium">
                  <Trophy className="h-4 w-4" />
                  Temporada {season} completada · Has terminado en {userRank}º lugar
                </div>
                <button
                  type="button"
                  onClick={onStartNewSeason}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-6 py-2.5 text-sm font-semibold text-[#062118] transition-colors hover:bg-[#34D399] whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  Comenzar Temporada {season + 1}
                </button>
              </div>
            ) : isSimulating ? (
              matchMode === 'play' ? (
                <>
                  {/* Speed toggles */}
                  <div className="inline-flex items-center rounded-lg border border-[#28384B] bg-[#0D141D] p-1">
                    {([1, 2, 3] as const).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => onSetMatchSpeed(sp)}
                        className={`rounded-md px-3 py-1.5 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                          matchSpeed === sp
                            ? 'bg-[#10B981] text-[#042117]'
                            : 'text-[#94A3B8] hover:text-white'
                        }`}
                      >
                        x{sp}
                      </button>
                    ))}
                  </div>

                  {!isHalftime && (
                    <button
                      type="button"
                      onClick={onTogglePause}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#28384B] bg-[#16212E] px-4 py-2 text-xs font-medium text-[#F0F4F8] hover:border-[#10B981] transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {isPaused ? (
                        <>
                          <Play className="h-3.5 w-3.5 fill-current text-[#34D399]" />
                          Reanudar
                        </>
                      ) : (
                        <>
                          <Pause className="h-3.5 w-3.5 text-[#FBBF24]" />
                          Pausar
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setShowLivePanel((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      shouldShowSubsPanel
                        ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                        : 'border-[#28384B] bg-[#16212E] text-[#F0F4F8] hover:border-[#10B981]'
                    }`}
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                    Cambios ({subsUsed}/{maxSubs})
                  </button>

                  <button
                    type="button"
                    onClick={onSkipSimulation}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#334155] bg-[#16212E] px-4 py-2 text-xs font-medium text-[#F0F4F8] hover:border-[#10B981] transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <FastForward className="h-3.5 w-3.5 text-[#10B981]" />
                    Ir al final
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onSkipSimulation}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#334155] bg-[#16212E] px-5 py-2.5 text-sm font-medium text-[#F0F4F8] transition-colors hover:border-[#10B981] whitespace-nowrap cursor-pointer"
                >
                  <FastForward className="h-4 w-4 text-[#10B981]" />
                  Ir al final del partido
                </button>
              )
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedHistoryId(null);
                    setShowLivePanel(false);
                    setSelectedOutId(null);
                    onPlayMatch();
                  }}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-6 py-2.5 text-sm font-semibold text-[#062118] transition-colors hover:bg-[#34D399] whitespace-nowrap cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Jugar partido (1:45 min)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedHistoryId(null);
                    setShowLivePanel(false);
                    setSelectedOutId(null);
                    onSimulateMatch();
                  }}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#2C3E52] bg-[#16212E] px-5 py-2.5 text-sm font-medium text-[#F0F4F8] transition-colors hover:border-[#10B981]/60 hover:text-[#34D399] whitespace-nowrap cursor-pointer"
                >
                  <Zap className="h-4 w-4 text-[#FBBF24]" />
                  Simular rápido
                </button>
                {selectedHistoryId && (
                  <button
                    type="button"
                    onClick={() => setSelectedHistoryId(null)}
                    className="rounded-lg border border-[#28384B] bg-[#111923] px-4 py-2.5 text-sm text-[#CBD5E1] hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                  >
                    Ver último partido
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Live Tactics & 5-Substitutions Panel (Halftime or Manual Toggle in Play Mode) */}
      {shouldShowSubsPanel && (
        <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 space-y-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-[#1E2B3A] pb-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F0F4F8]">
                Dirección en vivo · Cambios y táctica
              </h2>
              <p className="text-xs text-[#8B9CB0]">
                Tienes <strong className="text-[#34D399]">{maxSubs - subsUsed}</strong>{' '}
                {maxSubs - subsUsed === 1 ? 'cambio disponible' : 'cambios disponibles'} ({subsUsed}/{maxSubs} usados).
                Selecciona un titular que sale y luego elige su relevo del banquillo.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Formación en vivo"
                value={tactics.formation}
                onChange={(e) => onChangeTactics({ ...tactics, formation: e.target.value as TeamTactics['formation'] })}
                className="rounded-md border border-[#1E2B3A] bg-[#0D141D] px-2.5 py-1.5 text-xs font-mono text-[#F0F4F8] cursor-pointer"
              >
                {FORMATION_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
              <select
                aria-label="Mentalidad en vivo"
                value={tactics.mentality}
                onChange={(e) => onChangeTactics({ ...tactics, mentality: e.target.value as TeamTactics['mentality'] })}
                className="rounded-md border border-[#1E2B3A] bg-[#0D141D] px-2.5 py-1.5 text-xs text-[#F0F4F8] cursor-pointer"
              >
                {MENTALITY_OPTIONS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
              <select
                aria-label="Presión en vivo"
                value={tactics.pressing}
                onChange={(e) => onChangeTactics({ ...tactics, pressing: e.target.value as TeamTactics['pressing'] })}
                className="rounded-md border border-[#1E2B3A] bg-[#0D141D] px-2.5 py-1.5 text-xs text-[#F0F4F8] cursor-pointer"
              >
                {PRESSING_OPTIONS.map((p) => <option key={p} value={p}>Presión {p}</option>)}
              </select>
              <select
                aria-label="Ritmo en vivo"
                value={tactics.tempo || 'Equilibrado'}
                onChange={(e) => onChangeTactics({ ...tactics, tempo: e.target.value as TeamTactics['tempo'] })}
                className="rounded-md border border-[#1E2B3A] bg-[#0D141D] px-2.5 py-1.5 text-xs text-[#F0F4F8] cursor-pointer"
              >
                {TEMPO_OPTIONS.map((t) => <option key={t} value={t}>Ritmo {t}</option>)}
              </select>
              <select
                aria-label="Amplitud en vivo"
                value={tactics.width || 'Equilibrado'}
                onChange={(e) => onChangeTactics({ ...tactics, width: e.target.value as TeamTactics['width'] })}
                className="rounded-md border border-[#1E2B3A] bg-[#0D141D] px-2.5 py-1.5 text-xs text-[#F0F4F8] cursor-pointer"
              >
                {WIDTH_OPTIONS.map((w) => <option key={w} value={w}>Amplitud {w}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {/* On pitch */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#94A3B8]">
                1. En campo — pulsa quién sale
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-[#1A2533] rounded-lg border border-[#1E2B3A] bg-[#0D141D]">
                {onPitchPlayers.map((p) => {
                  const isSel = selectedOutId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={subsUsed >= maxSubs}
                      onClick={() => setSelectedOutId(isSel ? null : p.id)}
                      className={`flex w-full items-center justify-between px-3.5 py-2 text-left text-xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                        isSel ? 'bg-[#EF4444]/15 text-[#FCA5A5]' : 'hover:bg-[#16212E] text-[#E2E8F0]'
                      }`}
                    >
                      <span className="truncate">
                        <span className="font-mono font-semibold text-[#94A3B8] mr-2">{p.position}</span>
                        {p.name}
                        {(p.injuryRounds || 0) > 0 && (
                          <span className="ml-1.5 text-[10px] text-[#F87171]">· Lesionado</span>
                        )}
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        <span
                          className={`font-mono text-[10px] tabular-nums ${
                            (Math.max(25, (p.stamina ?? 96) - Math.round((simMinute / 90) * 24))) < 55
                              ? 'text-[#F87171]'
                              : (Math.max(25, (p.stamina ?? 96) - Math.round((simMinute / 90) * 24))) < 72
                              ? 'text-[#FBBF24]'
                              : 'text-[#34D399]'
                          }`}
                        >
                          {Math.max(25, (p.stamina ?? 96) - Math.round((simMinute / 90) * 24))}%
                        </span>
                        <span className="font-mono font-semibold tabular-nums">{p.overall}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bench */}
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#94A3B8]">
                2. Banquillo — pulsa quién entra
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-[#1A2533] rounded-lg border border-[#1E2B3A] bg-[#0D141D]">
                {benchPlayers.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!selectedOutId || subsUsed >= maxSubs}
                    onClick={() => {
                      if (!selectedOutId) return;
                      onLiveSubstitution(selectedOutId, p.id);
                      setSelectedOutId(null);
                    }}
                    className="flex w-full items-center justify-between px-3.5 py-2 text-left text-xs text-[#E2E8F0] hover:bg-[#10B981]/15 hover:text-[#34D399] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span className="truncate">
                      <span className="font-mono font-semibold text-[#94A3B8] mr-2">{p.position}</span>
                      {p.name}
                    </span>
                    <span className="font-mono font-semibold tabular-nums">{p.overall}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Pre-match Tactical Setup Bar */}
      {!seasonFinished && !isSimulating && (
        <div className="flex flex-col gap-3 rounded-xl border border-[#1E2B3A] bg-[#111923] p-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="text-xs font-semibold text-[#F0F4F8]">Planteamiento táctico previo</div>
            <div className="text-[11px] text-[#8B9CB0]">
              {tacticsFx.summary}
              {tacticsFx.matchesBoardStyle && preferredStyle ? ' · Afinidad con el estilo del club.' : ''}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Formación"
              value={tactics.formation}
              onChange={(e) => onChangeTactics({ ...tactics, formation: e.target.value as TeamTactics['formation'] })}
              className="rounded-md border border-[#1E2B3A] bg-[#0D141D] px-2.5 py-1.5 text-xs font-mono text-[#F0F4F8] cursor-pointer"
            >
              {FORMATION_OPTIONS.map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>

            <select
              aria-label="Mentalidad"
              value={tactics.mentality}
              onChange={(e) => onChangeTactics({ ...tactics, mentality: e.target.value as TeamTactics['mentality'] })}
              className="rounded-md border border-[#1E2B3A] bg-[#0D141D] px-2.5 py-1.5 text-xs text-[#F0F4F8] cursor-pointer"
            >
              {MENTALITY_OPTIONS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>

            <select
              aria-label="Presión"
              value={tactics.pressing}
              onChange={(e) => onChangeTactics({ ...tactics, pressing: e.target.value as TeamTactics['pressing'] })}
              className="rounded-md border border-[#1E2B3A] bg-[#0D141D] px-2.5 py-1.5 text-xs text-[#F0F4F8] cursor-pointer"
            >
              {PRESSING_OPTIONS.map((p) => (
                <option key={p} value={p}>Presión {p}</option>
              ))}
            </select>

            <select
              aria-label="Ritmo"
              value={tactics.tempo || 'Equilibrado'}
              onChange={(e) => onChangeTactics({ ...tactics, tempo: e.target.value as TeamTactics['tempo'] })}
              className="rounded-md border border-[#1E2B3A] bg-[#0D141D] px-2.5 py-1.5 text-xs text-[#F0F4F8] cursor-pointer"
            >
              {TEMPO_OPTIONS.map((t) => (
                <option key={t} value={t}>Ritmo {t}</option>
              ))}
            </select>

            <select
              aria-label="Amplitud"
              value={tactics.width || 'Equilibrado'}
              onChange={(e) => onChangeTactics({ ...tactics, width: e.target.value as TeamTactics['width'] })}
              className="rounded-md border border-[#1E2B3A] bg-[#0D141D] px-2.5 py-1.5 text-xs text-[#F0F4F8] cursor-pointer"
            >
              {WIDTH_OPTIONS.map((w) => (
                <option key={w} value={w}>Amplitud {w}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Match Stats & Financial Breakdown OR Next Rival Preview */}
      {displayedMatch && !isViewingLatestLive ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Stats */}
          <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-6">
            <h2 className="font-display text-2xl font-bold text-[#F0F4F8]">
              Estadísticas del encuentro
            </h2>
            <div className="mt-5 space-y-5">
              <div>
                <div className="mb-1.5 flex justify-between text-sm tabular-nums">
                  <span className="font-mono font-medium text-[#F0F4F8]">{displayedMatch.possessionHome}%</span>
                  <span className="text-[#8B9CB0]">Posesión</span>
                  <span className="font-mono font-medium text-[#F0F4F8]">{100 - displayedMatch.possessionHome}%</span>
                </div>
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-[#1E2B3A]">
                  <div
                    className="bg-[#10B981]"
                    style={{ width: `${displayedMatch.possessionHome}%` }}
                  />
                  <div
                    className="bg-[#475569]"
                    style={{ width: `${100 - displayedMatch.possessionHome}%` }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 border-t border-[#1E2B3A] pt-4 text-center">
                <div className="font-mono text-xl font-semibold text-[#F0F4F8] tabular-nums">
                  {displayedMatch.shotsHome}
                </div>
                <div className="self-center text-xs text-[#8B9CB0]">Remates</div>
                <div className="font-mono text-xl font-semibold text-[#F0F4F8] tabular-nums">
                  {displayedMatch.shotsAway}
                </div>
              </div>

              <div className="grid grid-cols-3 border-t border-[#1E2B3A] pt-4 text-center">
                <div className="font-mono text-xl font-semibold text-[#F0F4F8] tabular-nums">
                  {displayedMatch.xgHome.toFixed(2)}
                </div>
                <div className="self-center text-xs text-[#8B9CB0]">Goles esperados (xG)</div>
                <div className="font-mono text-xl font-semibold text-[#F0F4F8] tabular-nums">
                  {displayedMatch.xgAway.toFixed(2)}
                </div>
              </div>
            </div>
          </div>

          {/* Matchweek Economy */}
          <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-6">
            <h2 className="font-display text-2xl font-bold text-[#F0F4F8]">
              Balance económico de la jornada
            </h2>
            <div className="mt-5 divide-y divide-[#1A2533] text-sm">
              <div className="flex justify-between py-2.5">
                <span className="text-[#94A3B8]">
                  Taquilla {displayedMatch.isUserHome ? '(local)' : '(partido fuera)'}
                </span>
                <span className="font-mono text-[#34D399] tabular-nums">
                  {formatSignedCurrency(displayedMatch.finances.ticketSales)}
                </span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-[#94A3B8]">Patrocinio y televisión</span>
                <span className="font-mono text-[#34D399] tabular-nums">
                  {formatSignedCurrency(displayedMatch.finances.sponsorship)}
                </span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-[#94A3B8]">
                  Prima por resultado ({outcomeLabel(displayedMatch.outcome)})
                </span>
                <span className={`font-mono tabular-nums ${displayedMatch.finances.prizeMoney > 0 ? 'text-[#34D399]' : 'text-[#64748B]'}`}>
                  {formatSignedCurrency(displayedMatch.finances.prizeMoney)}
                </span>
              </div>
              <div className="flex justify-between py-2.5">
                <span className="text-[#94A3B8]">Salarios de la plantilla</span>
                <span className="font-mono text-[#F87171] tabular-nums">
                  {formatSignedCurrency(-displayedMatch.finances.wagesPaid)}
                </span>
              </div>
              <div className="flex justify-between pt-3.5 text-base font-semibold">
                <span className="text-[#F0F4F8]">Resultado neto</span>
                <span className={`font-mono tabular-nums ${displayedMatch.finances.net >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
                  {formatSignedCurrency(displayedMatch.finances.net)}
                </span>
              </div>
            </div>
          </div>

          {/* MVP / Figura del partido + VAR summary */}
          <div className="lg:col-span-2 grid grid-cols-1 gap-4 md:grid-cols-[320px_1fr]">
            <div className="rounded-xl border border-[#F59E0B]/45 bg-gradient-to-br from-[#191F2B] via-[#111923] to-[#0D141D] p-5 flex flex-col justify-between">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#FBBF24]">
                Figura del partido (MVP)
              </div>
              <div className="mt-2 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-display text-3xl font-bold text-[#F0F4F8] truncate">
                    {displayedMatch.mvpName}
                  </div>
                  <div className="text-xs text-[#94A3B8] truncate">
                    {displayedMatch.mvpTeam || (displayedMatch.isUserHome ? displayedMatch.homeTeam : displayedMatch.awayTeam)}
                  </div>
                </div>
                <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#F59E0B]/20 border border-[#F59E0B]/50 font-display text-3xl font-bold text-[#FBBF24] tabular-nums shrink-0">
                  {(displayedMatch.mvpRating ?? 8.1).toFixed(1)}
                </div>
              </div>
              {displayedMatch.varChecks && displayedMatch.varChecks.length > 0 && (
                <div className="mt-4 pt-3 border-t border-[#1E2B3A] space-y-1">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[#C084FC]">
                    Revisiones VAR ({displayedMatch.varChecks.length})
                  </div>
                  {displayedMatch.varChecks.map((vc, idx) => (
                    <div key={idx} className="text-[11px] text-[#CBD5E1]">
                      <span className="font-mono text-[#C084FC] mr-1">{vc.minute}&apos;</span>
                      {vc.decision}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Individual Ratings for BOTH Teams */}
            {(displayedMatch.userRatings?.length || displayedMatch.rivalRatings?.length) ? (
              <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 grid grid-cols-1 gap-5 md:grid-cols-2">
                {[
                  {
                    team: displayedMatch.isUserHome ? displayedMatch.homeTeam : displayedMatch.awayTeam,
                    rows: displayedMatch.userRatings || [],
                    accent: 'text-[#34D399]',
                  },
                  {
                    team: displayedMatch.isUserHome ? displayedMatch.awayTeam : displayedMatch.homeTeam,
                    rows: displayedMatch.rivalRatings || [],
                    accent: 'text-[#38BDF8]',
                  },
                ].map((side) => (
                  <div key={side.team}>
                    <div className={`text-xs font-semibold mb-2.5 flex items-center justify-between ${side.accent}`}>
                      <span className="truncate">{side.team}</span>
                      <span className="text-[10px] font-mono text-[#64748B]">Calif. 1–10</span>
                    </div>
                    <div className="divide-y divide-[#1A2533] text-xs">
                      {side.rows.map((pr, idx) => {
                        const rColor =
                          pr.rating >= 8.0
                            ? 'bg-[#10B981]/20 text-[#34D399] border-[#10B981]/40'
                            : pr.rating >= 6.8
                            ? 'bg-[#1E2B3A] text-[#E2E8F0] border-[#28384B]'
                            : 'bg-[#EF4444]/15 text-[#FCA5A5] border-[#EF4444]/35';
                        return (
                          <div key={`${pr.name}-${idx}`} className="flex items-center justify-between py-1.5 gap-2">
                            <div className="min-w-0 flex items-center gap-1.5 truncate">
                              <span className="font-mono text-[10px] text-[#64748B] w-7 shrink-0">{pr.position}</span>
                              <span className="truncate text-[#E2E8F0]">{pr.name}</span>
                              {pr.isMvp && (
                                <span className="text-[9px] font-bold text-[#FBBF24] shrink-0">MVP</span>
                              )}
                              {pr.goals > 0 && (
                                <span className="font-mono text-[10px] text-[#34D399] shrink-0">⚽{pr.goals}</span>
                              )}
                              {pr.yellow && <span className="text-[10px]">🟨</span>}
                              {pr.red && <span className="text-[10px]">🟥</span>}
                            </div>
                            <span className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded border tabular-nums shrink-0 ${rColor}`}>
                              {pr.rating.toFixed(1)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        /* Upcoming Opponent Scouting Card */
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3 rounded-xl border border-[#1E2B3A] bg-[#111923] p-6">
          <div>
            <div className="text-xs text-[#7C8EA3]">Próximo rival</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#F0F4F8]">
              {nextRival.name}
            </div>
            <div className="mt-1 text-sm text-[#94A3B8]">
              {nextRival.city} · {nextRival.style}
            </div>
          </div>
          <div className="md:border-l md:border-[#1E2B3A] md:pl-6">
            <div className="text-xs text-[#7C8EA3]">Comparativa de medias</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#F0F4F8] tabular-nums">
              {userRating} <span className="text-[#64748B] font-normal">vs</span> {nextRival.overall}
            </div>
            <div className="mt-1 text-sm text-[#94A3B8]">{difficultyText}</div>
          </div>
          <div className="md:border-l md:border-[#1E2B3A] md:pl-6">
            <div className="text-xs text-[#7C8EA3]">Condición</div>
            <div className="mt-1 font-display text-2xl font-bold text-[#F0F4F8]">
              {nextMatchIsHome ? 'En casa' : 'Visitante'}
            </div>
            <div className="mt-1 text-sm text-[#94A3B8]">
              {nextMatchIsHome
                ? 'Ingresos de taquilla garantizados'
                : 'Sin ingresos de taquilla esta jornada'}
            </div>
          </div>
          {nextRival.roster.length > 0 && (
            <div className="md:col-span-3 border-t border-[#1E2B3A] pt-4 text-xs text-[#8B9CB0]">
              <span className="font-medium text-[#CBD5E1]">Figuras actuales de {nextRival.name}: </span>
              <span>{nextRival.roster.slice(0, 7).join(' · ')}</span>
            </div>
          )}
        </div>
      )}

      {/* Match History */}
      <div className="space-y-3">
        <h2 className="font-display text-2xl font-bold text-[#F0F4F8]">
          Historial de partidos
        </h2>
        <div className="overflow-x-auto rounded-xl border border-[#1E2B3A] bg-[#111923]">
          <table className="w-full min-w-[680px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E2B3A] text-xs font-medium text-[#7C8EA3]">
                <th className="py-3 pl-4 pr-3 w-24">Jornada</th>
                <th className="py-3 px-3">Encuentro</th>
                <th className="py-3 px-3 text-center w-24">Resultado</th>
                <th className="py-3 px-3 w-24">Estado</th>
                <th className="py-3 px-3">Goleadores</th>
                <th className="py-3 pl-3 pr-4 text-right w-32">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A2533]">
              {matchHistory.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-[#8B9CB0]">
                    Aún no has disputado ningún partido. Elige «Jugar partido (1:45 min)» o «Simular rápido».
                  </td>
                </tr>
              ) : (
                matchHistory.map((m) => {
                  const scorersSummary =
                    m.goals.length === 0
                      ? 'Sin goles'
                      : m.goals.map((g) => `${g.scorer} (${g.minute}')`).join(', ');
                  const isSelected = selectedHistoryId === m.id;
                  return (
                    <tr
                      key={m.id}
                      onClick={() => setSelectedHistoryId(m.id)}
                      className={`cursor-pointer transition-colors hover:bg-[#172230] ${
                        isSelected ? 'bg-[#10B981]/[0.07]' : ''
                      }`}
                    >
                      <td className="py-3 pl-4 pr-3">
                        <div className="font-mono text-xs text-[#94A3B8] tabular-nums">
                          T{m.season} · J{m.round}
                        </div>
                        <div
                          className={`text-[10px] ${
                            m.competition === 'copa_internacional'
                              ? 'text-[#FBBF24]'
                              : m.competition === 'copa_nacional'
                              ? 'text-[#34D399]'
                              : 'text-[#64748B]'
                          }`}
                        >
                          {m.competition === 'copa_internacional'
                            ? 'Internacional'
                            : m.competition === 'copa_nacional'
                            ? 'Copa Nac.'
                            : 'Liga'}
                        </div>
                        {m.varChecks && m.varChecks.length > 0 && (
                          <span className="mt-1 inline-block rounded border border-[#A855F7]/40 bg-[#A855F7]/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#D8B4FE]">
                            VAR ({m.varChecks.length})
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-sm text-[#F0F4F8]">
                        {m.homeTeam} <span className="text-[#64748B]">vs</span> {m.awayTeam}
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-sm font-semibold text-[#F0F4F8] tabular-nums">
                        {m.homeGoals} - {m.awayGoals}
                      </td>
                      <td className={`py-3 px-3 text-xs font-medium ${outcomeClass(m.outcome)}`}>
                        {outcomeLabel(m.outcome)}
                      </td>
                      <td className="py-3 px-3 text-xs text-[#94A3B8] max-w-xs truncate" title={scorersSummary}>
                        {scorersSummary}
                      </td>
                      <td
                        className={`py-3 pl-3 pr-4 text-right font-mono text-xs tabular-nums ${
                          m.finances.net >= 0 ? 'text-[#34D399]' : 'text-[#F87171]'
                        }`}
                      >
                        {formatCurrency(m.finances.net)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
