import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  FolderOpen,
  Play,
  Plus,
  Search,
  Shuffle,
  Trash2,
} from 'lucide-react';
import stadiumHero from '../assets/images/stadium_hero_night_1798227482916.jpg';
import {
  COUNTRY_META,
  LEAGUES,
  SOUTH_AMERICAN_COUNTRIES,
  TOTAL_REAL_CLUBS,
} from '../game/leagues';
import {
  CLUBS_DB,
  PreferredCoachStyle,
  getStyleLabel,
} from '../game/clubsDb';
import {
  EUROPEAN_LEAGUES,
  EURO_COUNTRY_META,
  TOTAL_EUROPEAN_CLUBS,
} from '../game/europeanLeagues';
import { formatShortDateEs } from '../game/calendar';
import { formatSavedTime } from '../game/storage';
import { formatCompactEuro } from '../game/valuation';
import { DivisionLevel, EuropeanCountry, GameState, SouthAmericanCountry } from '../game/types';

export type MenuMode = 'home' | 'select' | 'random';
export type RandomFilter = 'all' | 'primera' | 'segunda' | 'sleeping';
export type CoachPreset = 'debutante' | 'promesa' | 'experimentado';

interface PlayableClubEntry {
  id: string;
  name: string;
  city: string;
  stadium: string;
  region: 'sa' | 'eu';
  country: SouthAmericanCountry;
  euCountry?: EuropeanCountry;
  countryLabel: string;
  division: DivisionLevel;
  leagueName: string;
  overall: number;
  budget: number;
  reputationCurrent: number;
  reputationHistorical: number;
  titlesNational: number;
  titlesInternational: number;
  pressure: number;
  trainingFacilities: number;
  youthAcademy: number;
  preferredStyle: PreferredCoachStyle;
  isSleepingGiant: boolean;
}

const SA_PLAYABLE_CLUBS: PlayableClubEntry[] = LEAGUES.flatMap((league) =>
  league.clubs.map((club) => {
    const rec = CLUBS_DB[club.id];
    const repCur = rec?.reputationCurrent ?? club.overall;
    const repHist = rec?.reputationHistorical ?? club.overall;
    return {
      id: club.id,
      name: club.name,
      city: club.city,
      stadium: club.stadium,
      region: 'sa' as const,
      country: league.country,
      countryLabel: COUNTRY_META[league.country].name,
      division: league.division,
      leagueName: league.name,
      overall: club.overall,
      budget: rec?.budgetBase ?? club.budget,
      reputationCurrent: repCur,
      reputationHistorical: repHist,
      titlesNational: rec?.titlesNational ?? 0,
      titlesInternational: rec?.titlesInternational ?? 0,
      pressure: rec?.pressure ?? 5,
      trainingFacilities: rec?.trainingFacilities ?? 5,
      youthAcademy: rec?.youthAcademy ?? 5,
      preferredStyle: rec?.coachRequirements.preferredStyle ?? 'equilibrado',
      isSleepingGiant: repHist - repCur >= 8,
    };
  })
);

const EU_PLAYABLE_CLUBS: PlayableClubEntry[] = EUROPEAN_LEAGUES.flatMap((league) =>
  league.clubs.map((club) => {
    const repCur = Math.min(98, club.overall + 3);
    const repHist = Math.min(99, club.overall + (club.overall >= 82 ? 6 : 3));
    return {
      id: club.id,
      name: club.name,
      city: club.city,
      stadium: `Estadio de ${club.city}`,
      region: 'eu' as const,
      country: 'AR' as SouthAmericanCountry,
      euCountry: league.country,
      countryLabel: EURO_COUNTRY_META[league.country].name,
      division: league.division,
      leagueName: league.name,
      overall: club.overall,
      budget: club.budgetEur,
      reputationCurrent: repCur,
      reputationHistorical: repHist,
      titlesNational: club.overall >= 85 ? 12 : club.overall >= 80 ? 5 : 1,
      titlesInternational: club.overall >= 86 ? 4 : club.overall >= 82 ? 1 : 0,
      pressure: club.overall >= 84 ? 9 : league.division === 1 ? 7 : 5,
      trainingFacilities: league.division === 1 ? 8 : 6,
      youthAcademy: league.division === 1 ? 8 : 6,
      preferredStyle: 'equilibrado' as PreferredCoachStyle,
      isSleepingGiant: league.division === 2 && club.overall >= 71,
    };
  })
);

const PLAYABLE_CLUBS: PlayableClubEntry[] = [...SA_PLAYABLE_CLUBS, ...EU_PLAYABLE_CLUBS];

function pickRandomClub(
  filter: RandomFilter,
  excludeId?: string,
  regionFilter: 'ALL' | 'sa' | 'eu' = 'ALL'
): PlayableClubEntry {
  const pool = PLAYABLE_CLUBS.filter((c) => {
    if (regionFilter !== 'ALL' && c.region !== regionFilter) return false;
    if (filter === 'primera' && c.division !== 1) return false;
    if (filter === 'segunda' && c.division !== 2) return false;
    if (filter === 'sleeping' && !c.isSleepingGiant) return false;
    return true;
  });
  const base = pool.length > 0 ? pool : PLAYABLE_CLUBS;
  const filtered = excludeId && base.length > 1 ? base.filter((c) => c.id !== excludeId) : base;
  return filtered[Math.floor(Math.random() * filtered.length)];
}

export interface NewCareerConfig {
  region?: 'sa' | 'eu';
  euCountry?: EuropeanCountry;
  country: SouthAmericanCountry;
  division: DivisionLevel;
  clubId: string;
  style: PreferredCoachStyle;
  preset: CoachPreset;
}

interface MainMenuViewProps {
  savedGame: GameState | null;
  onContinueSave: () => void;
  onDeleteSave: () => void;
  onStartNewCareer: (config: NewCareerConfig) => void;
}

const PRESET_INFO: Record<
  CoachPreset,
  { label: string; summary: string; repOffset: number; expYears: number }
> = {
  debutante: {
    label: 'Debutante',
    summary: 'Licencia inicial · 0 años exp.',
    repOffset: -16,
    expYears: 0,
  },
  promesa: {
    label: 'Promesa',
    summary: 'Experiencia en formativas · 2 años exp.',
    repOffset: -10,
    expYears: 2,
  },
  experimentado: {
    label: 'Experimentado',
    summary: 'DT con recorrido · 5 años exp.',
    repOffset: -4,
    expYears: 5,
  },
};

export function MainMenuView({
  savedGame,
  onContinueSave,
  onDeleteSave,
  onStartNewCareer,
}: MainMenuViewProps) {
  const [mode, setMode] = useState<MenuMode>('home');
  const [imgError, setImgError] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Selector state
  const [regionTab, setRegionTab] = useState<'sa' | 'eu'>('sa');
  const [search, setSearch] = useState('');
  const [countryFilter, setCountryFilter] = useState<SouthAmericanCountry | EuropeanCountry | 'ALL'>('ALL');
  const [divisionFilter, setDivisionFilter] = useState<DivisionLevel | 'ALL'>('ALL');
  const [selectedClubId, setSelectedClubId] = useState<string>(() => {
    const defaultClub = PLAYABLE_CLUBS.find((c) => c.id === savedGame?.clubId) || PLAYABLE_CLUBS[0];
    return defaultClub.id;
  });
  const [coachStyle, setCoachStyle] = useState<PreferredCoachStyle>('equilibrado');
  const [coachPreset, setCoachPreset] = useState<CoachPreset>('debutante');

  // Randomizer state
  const [randomRegion, setRandomRegion] = useState<'ALL' | 'sa' | 'eu'>('ALL');
  const [randomFilter, setRandomFilter] = useState<RandomFilter>('all');
  const [rolledClub, setRolledClub] = useState<PlayableClubEntry>(() => pickRandomClub('all', undefined, 'ALL'));
  const [isRolling, setIsRolling] = useState(false);
  const rollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rollTimerRef.current !== null) window.clearInterval(rollTimerRef.current);
    };
  }, []);

  const filteredClubs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return PLAYABLE_CLUBS.filter((c) => {
      if (c.region !== regionTab) return false;
      if (countryFilter !== 'ALL') {
        if (regionTab === 'sa' && c.country !== countryFilter) return false;
        if (regionTab === 'eu' && c.euCountry !== countryFilter) return false;
      }
      if (divisionFilter !== 'ALL' && c.division !== divisionFilter) return false;
      if (q) {
        const hay = `${c.name} ${c.city} ${c.leagueName} ${c.countryLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => b.overall - a.overall || a.name.localeCompare(b.name));
  }, [regionTab, search, countryFilter, divisionFilter]);

  const selectedClub = useMemo(
    () => PLAYABLE_CLUBS.find((c) => c.id === selectedClubId) || filteredClubs[0] || PLAYABLE_CLUBS[0],
    [selectedClubId, filteredClubs]
  );

  const savedSummary = useMemo(() => {
    if (!savedGame) return null;
    const table = savedGame.allStandings?.[savedGame.leagueId] || [];
    const idx = table.findIndex((r) => r.clubId === savedGame.clubId);
    const rank = idx >= 0 ? idx + 1 : 1;
    const pts = idx >= 0 ? table[idx].points : 0;
    const avgOvr =
      savedGame.players.length > 0
        ? Math.round(
            [...savedGame.players]
              .filter((p) => p.starter)
              .reduce((s, p, _, arr) => s + p.overall / Math.max(1, arr.length), 0)
          )
        : 72;
    return { rank, pts, avgOvr };
  }, [savedGame]);

  const triggerRoll = (filter: RandomFilter, regionOpt: 'ALL' | 'sa' | 'eu' = randomRegion) => {
    if (rollTimerRef.current !== null) {
      window.clearInterval(rollTimerRef.current);
      rollTimerRef.current = null;
    }
    setIsRolling(true);
    let ticks = 0;
    const totalTicks = 8;
    rollTimerRef.current = window.setInterval(() => {
      ticks += 1;
      setRolledClub((prev) => pickRandomClub(filter, prev.id, regionOpt));
      if (ticks >= totalTicks) {
        if (rollTimerRef.current !== null) {
          window.clearInterval(rollTimerRef.current);
          rollTimerRef.current = null;
        }
        setIsRolling(false);
      }
    }, 55);
  };

  const openRandomMode = () => {
    setMode('random');
    triggerRoll(randomFilter, randomRegion);
  };

  const launchClub = (club: PlayableClubEntry) => {
    onStartNewCareer({
      region: club.region,
      euCountry: club.euCountry,
      country: club.country,
      division: club.division,
      clubId: club.id,
      style: coachStyle,
      preset: coachPreset,
    });
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#0B1117] text-[#F0F4F8] flex flex-col">
      {/* Stadium Background Layer with Measured Contrast Scrim */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {!imgError ? (
          <img
            src={stadiumHero}
            alt="Estadio de fútbol de noche iluminado antes del inicio del partido"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover object-center opacity-45 scale-[1.01]"
          />
        ) : (
          <div className="h-full w-full bg-[radial-gradient(ellipse_at_top_right,#13302A_0%,#0B1117_60%)]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1117] via-[#0B1117]/86 to-[#0B1117]/55" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1117] via-transparent to-[#0B1117]/75" />
      </div>

      {/* Minimal Top Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-[1280px] items-center justify-between gap-6 px-5 md:px-10 h-16">
        <button
          type="button"
          onClick={() => setMode('home')}
          className="font-display text-2xl font-bold tracking-tight text-[#F0F4F8] hover:text-[#34D399] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Banquillo Global
        </button>

        <nav aria-label="Acciones de inicio" className="flex items-center gap-6 text-sm font-medium text-[#94A3B8]">
          {mode !== 'home' && (
            <button
              type="button"
              onClick={() => setMode('home')}
              className="inline-flex items-center gap-1.5 hover:text-[#F0F4F8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Inicio
            </button>
          )}
          <button
            type="button"
            onClick={() => setMode('select')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'select' ? 'text-[#34D399]' : 'hover:text-[#F0F4F8]'
            }`}
          >
            Elegir club
          </button>
          <button
            type="button"
            onClick={openRandomMode}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mode === 'random' ? 'text-[#34D399]' : 'hover:text-[#F0F4F8]'
            }`}
          >
            Al azar
          </button>
        </nav>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto flex w-full max-w-[1280px] flex-1 flex-col justify-center px-5 md:px-10 py-8 md:py-12">
        {mode === 'home' && (
          <div className="space-y-14">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
              {/* Left Hero Copy & Main Actions */}
              <div className="max-w-2xl space-y-6">
                <p className="text-xs font-medium text-[#34D399] tracking-wide">
                  Simulador de gestión futbolística · Temporada 2026/27
                </p>

                <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold leading-[0.98] tracking-tight text-[#F0F4F8] text-balance">
                  Tu carrera empieza en la banda
                </h1>

                <p className="text-base md:text-lg text-[#94A3B8] leading-relaxed max-w-xl">
                  Toma el mando de cualquiera de los {TOTAL_REAL_CLUBS} clubes de Sudamérica o las {TOTAL_EUROPEAN_CLUBS} potencias europeas, negocia fichajes, conquista copas con sedes rotativas y dirige selecciones en Fechas FIFA.
                </p>

                {/* Primary Entry Buttons */}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  {savedGame ? (
                    <>
                      <button
                        type="button"
                        onClick={onContinueSave}
                        className="inline-flex items-center gap-2.5 rounded-lg bg-[#10B981] px-6 py-3.5 text-sm font-semibold text-[#062118] transition-colors hover:bg-[#34D399] cursor-pointer whitespace-nowrap"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        Cargar partida
                      </button>
                      <button
                        type="button"
                        onClick={() => setMode('select')}
                        className="inline-flex items-center gap-2 rounded-lg border border-[#2C3E52] bg-[#111923]/90 px-5 py-3.5 text-sm font-medium text-[#F0F4F8] transition-colors hover:border-[#10B981]/60 hover:text-[#34D399] cursor-pointer whitespace-nowrap"
                      >
                        <Plus className="h-4 w-4" />
                        Nueva partida
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setMode('select')}
                      className="inline-flex items-center gap-2.5 rounded-lg bg-[#10B981] px-6 py-3.5 text-sm font-semibold text-[#062118] transition-colors hover:bg-[#34D399] cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="h-4 w-4" />
                      Nueva partida
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={openRandomMode}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#2C3E52] bg-[#0E151E]/85 px-5 py-3.5 text-sm font-medium text-[#CBD5E1] transition-colors hover:border-[#F59E0B]/60 hover:text-[#FBBF24] cursor-pointer whitespace-nowrap"
                  >
                    <Shuffle className="h-4 w-4" />
                    Equipo al azar
                  </button>
                </div>
              </div>

              {/* Right Column: Saved Game Panel (only when a save exists) */}
              {savedGame && savedSummary && (
                <div className="rounded-xl border border-[#1E2B3A] bg-[#111923]/92 backdrop-blur-sm p-6 space-y-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-xs text-[#7C8EA3]">Partida guardada</p>
                      <h2 className="mt-1 font-display text-3xl font-bold text-[#F0F4F8] leading-tight">
                        {savedGame.clubName}
                      </h2>
                      <p className="mt-1 text-xs text-[#94A3B8] tabular-nums">
                        {savedGame.europeanCareer
                          ? `${EURO_COUNTRY_META[savedGame.europeanCareer.country].name} · ${savedGame.europeanCareer.leagueName}`
                          : `${COUNTRY_META[savedGame.country].name} · ${savedGame.division}ª División`}{' '}
                        · {formatShortDateEs(savedGame.currentDate)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[11px] text-[#7C8EA3]">Guardado</p>
                      <p className="font-mono text-xs text-[#CBD5E1] tabular-nums">
                        {formatSavedTime(savedGame.lastSavedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-[#1E2B3A] py-4 tabular-nums">
                    <div>
                      <div className="text-[11px] text-[#7C8EA3]">Temporada</div>
                      <div className="font-mono text-sm font-semibold text-[#F0F4F8]">
                        T{savedGame.season} · J{savedGame.round}/{savedGame.maxRounds}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#7C8EA3]">Posición</div>
                      <div className="font-mono text-sm font-semibold text-[#F0F4F8]">
                        {savedSummary.rank}º ({savedSummary.pts} pts)
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#7C8EA3]">Media XI</div>
                      <div className="font-mono text-sm font-semibold text-[#F0F4F8]">
                        {savedSummary.avgOvr}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] text-[#7C8EA3]">Presupuesto</div>
                      <div className={`font-mono text-sm font-semibold ${savedGame.budget < 0 ? 'text-[#F87171]' : 'text-[#34D399]'}`}>
                        {formatCompactEuro(savedGame.budget)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={onContinueSave}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 text-sm font-semibold text-[#062118] hover:bg-[#34D399] transition-colors cursor-pointer"
                    >
                      <FolderOpen className="h-4 w-4" />
                      Continuar carrera
                    </button>

                    {!confirmDelete ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#7C8EA3] hover:text-[#F87171] transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Eliminar guardado
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-[#F87171]">¿Borrar?</span>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDelete(false);
                            onDeleteSave();
                          }}
                          className="rounded-md bg-[#EF4444]/20 px-2.5 py-1 font-medium text-[#FCA5A5] hover:bg-[#EF4444]/30 cursor-pointer"
                        >
                          Sí, borrar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDelete(false)}
                          className="rounded-md px-2 py-1 text-[#94A3B8] hover:text-[#F0F4F8] cursor-pointer"
                        >
                          Cancelar
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Key Numbers Strip */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 border-t border-[#1E2B3A]/90 pt-6 tabular-nums">
              <div>
                <div className="font-display text-3xl font-bold text-[#F0F4F8]">{TOTAL_REAL_CLUBS}</div>
                <div className="text-xs text-[#7C8EA3]">Clubes jugables en Sudamérica</div>
              </div>
              <div>
                <div className="font-display text-3xl font-bold text-[#F0F4F8]">32 ligas</div>
                <div className="text-xs text-[#7C8EA3]">18 sudamericanas y 14 europeas</div>
              </div>
              <div>
                <div className="font-display text-3xl font-bold text-[#F0F4F8]">5 copas</div>
                <div className="text-xs text-[#7C8EA3]">Libertadores, Sudamericana y UEFA (36 eq.)</div>
              </div>
              <div>
                <div className="font-display text-3xl font-bold text-[#F0F4F8]">USD / EUR</div>
                <div className="text-xs text-[#7C8EA3]">Doble mercado y ventanas FIFA reales</div>
              </div>
            </div>
          </div>
        )}

        {mode === 'select' && (
          <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-[#1E2B3A] pb-4">
              <div>
                <h1 className="font-display text-4xl font-bold text-[#F0F4F8]">
                  Elegir equipo
                </h1>
                <p className="mt-1 text-sm text-[#94A3B8]">
                  Selecciona un club entre las 18 ligas sudamericanas o deja que el azar decida tu banquillo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const picked = pickRandomClub(
                    divisionFilter === 1 ? 'primera' : divisionFilter === 2 ? 'segunda' : 'all',
                    selectedClub?.id
                  );
                  setCountryFilter('ALL');
                  setDivisionFilter('ALL');
                  setSearch('');
                  setSelectedClubId(picked.id);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-[#2C3E52] bg-[#111923] px-4 py-2 text-xs font-medium text-[#FBBF24] hover:border-[#F59E0B]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shuffle className="h-3.5 w-3.5" />
                Elegir al azar
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px] items-start">
              {/* Left: Search, Filters & Club List */}
              <div className="space-y-4">
                <div className="flex flex-col gap-3 md:flex-row md:items-center">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar por club, ciudad o liga..."
                      className="w-full rounded-lg border border-[#1E2B3A] bg-[#111923]/95 pl-9 pr-3 py-2.5 text-sm text-[#F0F4F8] placeholder-[#64748B] focus:border-[#10B981]"
                    />
                  </div>

                  <div className="flex items-center gap-1 rounded-lg border border-[#1E2B3A] bg-[#111923]/95 p-1 shrink-0">
                    {(['ALL', 1, 2] as const).map((div) => (
                      <button
                        key={String(div)}
                        type="button"
                        onClick={() => setDivisionFilter(div)}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          divisionFilter === div
                            ? 'bg-[#10B981]/20 text-[#34D399]'
                            : 'text-[#8B9CB0] hover:text-[#F0F4F8]'
                        }`}
                      >
                        {div === 'ALL' ? 'Todas' : `${div}ª Div.`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Continent Toggle: Sudamérica vs Europa */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setRegionTab('sa');
                      setCountryFilter('ALL');
                      if (SA_PLAYABLE_CLUBS[0]) setSelectedClubId(SA_PLAYABLE_CLUBS[0].id);
                    }}
                    className={`rounded-lg border px-4 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                      regionTab === 'sa'
                        ? 'border-[#10B981]/60 bg-[#10B981]/20 text-[#34D399]'
                        : 'border-[#1E2B3A] bg-[#111923] text-[#94A3B8] hover:text-[#F0F4F8]'
                    }`}
                  >
                    Sudamérica ({SA_PLAYABLE_CLUBS.length} clubes)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRegionTab('eu');
                      setCountryFilter('ALL');
                      if (EU_PLAYABLE_CLUBS[0]) setSelectedClubId(EU_PLAYABLE_CLUBS[0].id);
                    }}
                    className={`rounded-lg border px-4 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                      regionTab === 'eu'
                        ? 'border-[#3B82F6]/60 bg-[#3B82F6]/20 text-[#60A5FA]'
                        : 'border-[#1E2B3A] bg-[#111923] text-[#94A3B8] hover:text-[#F0F4F8]'
                    }`}
                  >
                    Europa ({EU_PLAYABLE_CLUBS.length} clubes)
                  </button>
                </div>

                {/* Country Filter Bar */}
                <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-[#1E2B3A] bg-[#111923]/95 p-1">
                  <button
                    type="button"
                    onClick={() => setCountryFilter('ALL')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      countryFilter === 'ALL' ? 'bg-[#1D2B3A] text-[#F0F4F8]' : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
                    }`}
                  >
                    Todos ({regionTab === 'sa' ? SA_PLAYABLE_CLUBS.length : EU_PLAYABLE_CLUBS.length})
                  </button>
                  {regionTab === 'sa'
                    ? SOUTH_AMERICAN_COUNTRIES.map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => setCountryFilter(code)}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                            countryFilter === code ? 'bg-[#1D2B3A] text-[#F0F4F8]' : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
                          }`}
                        >
                          {COUNTRY_META[code].name}
                        </button>
                      ))
                    : (Object.keys(EURO_COUNTRY_META) as EuropeanCountry[]).map((code) => (
                        <button
                          key={code}
                          type="button"
                          onClick={() => setCountryFilter(code)}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                            countryFilter === code ? 'bg-[#1D2B3A] text-[#F0F4F8]' : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
                          }`}
                        >
                          {EURO_COUNTRY_META[code].name}
                        </button>
                      ))}
                </div>

                {/* Clubs Table */}
                <div className="overflow-hidden rounded-xl border border-[#1E2B3A] bg-[#111923]/92">
                  <div className="max-h-[460px] overflow-y-auto">
                    <table className="w-full text-left border-collapse">
                      <thead className="sticky top-0 z-10 bg-[#0E151E] border-b border-[#1E2B3A] text-xs font-medium text-[#7C8EA3]">
                        <tr>
                          <th className="py-2.5 pl-4 pr-2">Club</th>
                          <th className="py-2.5 px-2 hidden sm:table-cell">Liga</th>
                          <th className="py-2.5 px-2 text-right w-14">Med</th>
                          <th className="py-2.5 px-2 text-right w-24 hidden md:table-cell">Presup.</th>
                          <th className="py-2.5 pl-2 pr-4 text-right w-20">Rep.</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1A2533]">
                        {filteredClubs.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-10 text-center text-sm text-[#7C8EA3]">
                              No hay clubes que coincidan con tu búsqueda.
                            </td>
                          </tr>
                        ) : (
                          filteredClubs.map((club) => {
                            const isSelected = selectedClub?.id === club.id;
                            return (
                              <tr
                                key={club.id}
                                onClick={() => setSelectedClubId(club.id)}
                                className={`cursor-pointer transition-colors ${
                                  isSelected
                                    ? 'bg-[#10B981]/14 text-[#F0F4F8]'
                                    : 'hover:bg-[#172230] text-[#CBD5E1]'
                                }`}
                              >
                                <td className="py-2.5 pl-4 pr-2">
                                  <div className={`text-sm ${isSelected ? 'font-semibold text-[#34D399]' : 'font-medium text-[#E2E8F0]'}`}>
                                    {club.name}
                                    {club.isSleepingGiant && (
                                      <span className="ml-2 text-[10px] font-normal text-[#FBBF24]">
                                        En reconstrucción
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-[#64748B]">
                                    {club.city} · {club.countryLabel} · {club.division}ª
                                  </div>
                                </td>
                                <td className="py-2.5 px-2 text-xs text-[#8B9CB0] hidden sm:table-cell">
                                  {club.leagueName}
                                </td>
                                <td className="py-2.5 px-2 text-right font-mono text-sm font-semibold tabular-nums text-[#F0F4F8]">
                                  {club.overall}
                                </td>
                                <td className="py-2.5 px-2 text-right font-mono text-xs tabular-nums text-[#94A3B8] hidden md:table-cell">
                                  {formatCompactEuro(club.budget)}
                                </td>
                                <td className="py-2.5 pl-2 pr-4 text-right font-mono text-xs tabular-nums text-[#7C8EA3]">
                                  {club.reputationCurrent}/{club.reputationHistorical}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Right: Selected Club & Coach Profile */}
              {selectedClub && (
                <aside className="rounded-xl border border-[#1E2B3A] bg-[#111923]/95 p-5 space-y-5 lg:sticky lg:top-6">
                  <div>
                    <p className="text-xs text-[#7C8EA3]">
                      {selectedClub.countryLabel} · {selectedClub.leagueName} ({selectedClub.division}ª)
                    </p>
                    <h2 className="mt-1 font-display text-3xl font-bold text-[#F0F4F8] leading-tight">
                      {selectedClub.name}
                    </h2>
                    <p className="text-xs text-[#94A3B8] mt-1">
                      {selectedClub.city} · {selectedClub.stadium}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3 border-y border-[#1E2B3A] py-4 text-xs tabular-nums">
                    <div>
                      <div className="text-[#7C8EA3]">Media plantel</div>
                      <div className="font-mono text-base font-semibold text-[#F0F4F8]">{selectedClub.overall}</div>
                    </div>
                    <div>
                      <div className="text-[#7C8EA3]">Presupuesto base</div>
                      <div className="font-mono text-base font-semibold text-[#34D399]">
                        {formatCompactEuro(selectedClub.budget)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#7C8EA3]">Reputación act./hist.</div>
                      <div className="font-mono text-sm text-[#E2E8F0]">
                        {selectedClub.reputationCurrent} / {selectedClub.reputationHistorical}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#7C8EA3]">Exigencia directiva</div>
                      <div className={`font-mono text-sm ${selectedClub.pressure >= 8 ? 'text-[#F87171]' : selectedClub.pressure >= 6 ? 'text-[#FBBF24]' : 'text-[#34D399]'}`}>
                        {selectedClub.pressure}/10
                      </div>
                    </div>
                    <div>
                      <div className="text-[#7C8EA3]">Palmarés</div>
                      <div className="font-mono text-sm text-[#CBD5E1]">
                        {selectedClub.titlesNational} nac. · {selectedClub.titlesInternational} int.
                      </div>
                    </div>
                    <div>
                      <div className="text-[#7C8EA3]">Instalaciones / Cantera</div>
                      <div className="font-mono text-sm text-[#CBD5E1]">
                        {selectedClub.trainingFacilities}/10 · {selectedClub.youthAcademy}/10
                      </div>
                    </div>
                  </div>

                  {/* Coach Setup */}
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="coach-style-select" className="block text-xs text-[#8B9CB0] mb-1.5">
                        Tu estilo de entrenador
                      </label>
                      <select
                        id="coach-style-select"
                        value={coachStyle}
                        onChange={(e) => setCoachStyle(e.target.value as PreferredCoachStyle)}
                        className="w-full rounded-lg border border-[#28384B] bg-[#0B1117] px-3 py-2 text-xs text-[#F0F4F8] cursor-pointer"
                      >
                        {(['ofensivo', 'equilibrado', 'defensivo', 'cantera'] as PreferredCoachStyle[]).map((st) => (
                          <option key={st} value={st}>
                            {getStyleLabel(st)}
                          </option>
                        ))}
                      </select>
                      <p className="mt-1 text-[11px] text-[#64748B]">
                        Estilo preferido del club: {getStyleLabel(selectedClub.preferredStyle)}.
                      </p>
                    </div>

                    <div>
                      <span className="block text-xs text-[#8B9CB0] mb-1.5">Trayectoria inicial</span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {(['debutante', 'promesa', 'experimentado'] as CoachPreset[]).map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => setCoachPreset(preset)}
                            className={`rounded-md border px-2 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                              coachPreset === preset
                                ? 'border-[#10B981] bg-[#10B981]/15 text-[#34D399]'
                                : 'border-[#28384B] bg-[#0B1117] text-[#8B9CB0] hover:text-[#F0F4F8]'
                            }`}
                          >
                            {PRESET_INFO[preset].label}
                          </button>
                        ))}
                      </div>
                      <p className="mt-1 text-[11px] text-[#64748B]">
                        {PRESET_INFO[coachPreset].summary}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={() => launchClub(selectedClub)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#10B981] px-4 py-3 text-sm font-semibold text-[#062118] hover:bg-[#34D399] transition-colors cursor-pointer"
                    >
                      Comenzar carrera
                      <ChevronRight className="h-4 w-4" />
                    </button>
                    {savedGame && (
                      <p className="text-center text-[11px] text-[#7C8EA3]">
                        Al iniciar, reemplazará el guardado de {savedGame.clubName}.
                      </p>
                    )}
                  </div>
                </aside>
              )}
            </div>
          </div>
        )}

        {mode === 'random' && (
          <div className="mx-auto w-full max-w-2xl space-y-6">
            <div className="text-center space-y-2">
              <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#F0F4F8]">
                Equipo al azar
              </h1>
              <p className="text-sm text-[#94A3B8]">
                Filtra el tipo de reto y sortea tu próximo club entre los {TOTAL_REAL_CLUBS} equipos sudamericanos.
              </p>
            </div>

            {/* Randomizer Filter */}
            <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-lg border border-[#1E2B3A] bg-[#111923]/92 p-1.5">
              {(
                [
                  { id: 'ALL', label: 'SA + Europa' },
                  { id: 'sa', label: 'Solo Sudamérica' },
                  { id: 'eu', label: 'Solo Europa' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    setRandomRegion(r.id);
                    triggerRoll(randomFilter, r.id);
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    randomRegion === r.id
                      ? 'bg-[#10B981]/20 text-[#34D399]'
                      : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
                  }`}
                >
                  {r.label}
                </button>
              ))}
              <span className="mx-1 text-[#334155]">|</span>
              {(
                [
                  { id: 'all', label: 'Cualquier club' },
                  { id: 'primera', label: 'Solo 1ª Div.' },
                  { id: 'segunda', label: 'Solo 2ª Div.' },
                  { id: 'sleeping', label: 'En reconstrucción' },
                ] as Array<{ id: RandomFilter; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setRandomFilter(opt.id);
                    triggerRoll(opt.id, randomRegion);
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    randomFilter === opt.id
                      ? 'bg-[#1D2B3A] text-[#F0F4F8]'
                      : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Rolled Club Card */}
            <div
              className={`rounded-xl border border-[#1E2B3A] bg-[#111923]/95 p-6 sm:p-8 space-y-6 transition-opacity duration-150 ${
                isRolling ? 'opacity-70' : 'opacity-100'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                <div>
                  <p className="text-xs text-[#34D399]">
                    {rolledClub.countryLabel} · {rolledClub.leagueName} ({rolledClub.division}ª)
                    {rolledClub.isSleepingGiant ? ' · En reconstrucción' : ''}
                  </p>
                  <h2 className="mt-1.5 font-display text-4xl sm:text-5xl font-bold text-[#F0F4F8] leading-none">
                    {rolledClub.name}
                  </h2>
                  <p className="mt-2 text-xs text-[#94A3B8]">
                    {rolledClub.city} · {rolledClub.stadium}
                  </p>
                </div>
                <div className="sm:text-right shrink-0">
                  <div className="text-[11px] text-[#7C8EA3]">Media plantel</div>
                  <div className="font-display text-5xl font-bold leading-none text-[#F0F4F8] tabular-nums">
                    {rolledClub.overall}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 border-y border-[#1E2B3A] py-4 text-xs tabular-nums">
                <div>
                  <div className="text-[#7C8EA3]">Presupuesto</div>
                  <div className="font-mono text-sm font-semibold text-[#34D399]">
                    {formatCompactEuro(rolledClub.budget)}
                  </div>
                </div>
                <div>
                  <div className="text-[#7C8EA3]">Reputación</div>
                  <div className="font-mono text-sm font-semibold text-[#E2E8F0]">
                    {rolledClub.reputationCurrent}/{rolledClub.reputationHistorical}
                  </div>
                </div>
                <div>
                  <div className="text-[#7C8EA3]">Exigencia</div>
                  <div className="font-mono text-sm font-semibold text-[#E2E8F0]">
                    {rolledClub.pressure}/10
                  </div>
                </div>
                <div>
                  <div className="text-[#7C8EA3]">Palmarés</div>
                  <div className="font-mono text-sm font-semibold text-[#E2E8F0]">
                    {rolledClub.titlesNational} nac. · {rolledClub.titlesInternational} int.
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  disabled={isRolling}
                  onClick={() => launchClub(rolledClub)}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#10B981] px-5 py-3 text-sm font-semibold text-[#062118] hover:bg-[#34D399] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Aceptar y dirigir {rolledClub.name}
                </button>
                <button
                  type="button"
                  disabled={isRolling}
                  onClick={() => triggerRoll(randomFilter)}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#2C3E52] bg-[#0B1117] px-5 py-3 text-sm font-medium text-[#FBBF24] hover:border-[#F59E0B]/60 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Shuffle className="h-4 w-4" />
                  Volver a sortear
                </button>
              </div>
            </div>

            <div className="text-center">
              <button
                type="button"
                onClick={() => setMode('select')}
                className="text-xs text-[#94A3B8] hover:text-[#F0F4F8] transition-colors cursor-pointer"
              >
                ¿Prefieres elegir manualmente? Ver los {TOTAL_REAL_CLUBS} clubes
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
