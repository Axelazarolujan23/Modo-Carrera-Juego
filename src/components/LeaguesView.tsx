import { useState } from 'react';
import { Briefcase, MapPin, RefreshCw, Trophy, Check, AlertCircle } from 'lucide-react';
import { buildDrawPots, getClubFinalVenue, getNextClubFinalVenue } from '../game/venues';
import { getCupLogoUrl } from '../game/soccerWikiIndex';
import {
  COUNTRY_META,
  SOUTH_AMERICAN_COUNTRIES,
  TOTAL_REAL_CLUBS,
  getLeagueByCountryAndDivision,
} from '../game/leagues';
import {
  DivisionLevel,
  InternationalRow,
  InternationalTournament,
  JobOffer,
  LeagueRow,
  Player,
  SouthAmericanCountry,
} from '../game/types';
import { formatCompactEuro } from '../game/valuation';
import { getClubHistoryScore, getManagerTierLabel } from '../game/career';
import {
  ClubRecord,
  CoachProfile,
  PreferredCoachStyle,
  evaluateCoachCompatibility,
  getStyleLabel,
} from '../game/clubsDb';
import { getCountryQuotas, getQualificationSpot } from '../game/competitions';
import {
  DEFAULT_EPS_COUNTRIES,
  EURO_COUNTRY_META,
  EuroLeagueRow,
  TOTAL_EUROPEAN_CLUBS,
  UEFA_LEAGUE_PHASE_SIZE,
  UEFA_MAX_MATCHES,
  UefaTableRow,
} from '../game/europeanLeagues';
import { DomesticCupState, EuropeanCountry, SeasonAwardsRecord, TrophyCabinetEntry, UefaBracketState, UefaTournament } from '../game/types';
import { ConmebolSeason } from '../game/conmebolEngine';
import { EuropeanLeaguesPanel } from './EuropeanLeaguesPanel';
import { ConmebolTournamentPanel } from './ConmebolTournamentPanel';
import { AwardsView } from './AwardsView';
import { KnockoutBracket } from './KnockoutBracket';

interface LeaguesViewProps {
  activeCountry: SouthAmericanCountry;
  activeDivision: DivisionLevel;
  activeClubId: string;
  managerReputation: number;
  allStandings: Record<string, LeagueRow[]>;
  internationalTournament: InternationalTournament | null;
  internationalStandings: Record<InternationalTournament, InternationalRow[]>;
  clubs: Record<string, ClubRecord>;
  coach: CoachProfile;
  jobOffers: JobOffer[];
  blockedJobs: Record<string, number>;
  careerWins: number;
  careerDraws: number;
  careerLosses: number;
  careerPromotions: number;
  recentForm: Array<'V' | 'E' | 'D'>;
  players: Player[];
  season: number;
  trophies: number;
  onChangeManagerStyle: (style: PreferredCoachStyle) => void;
  onAskForJob: (country: SouthAmericanCountry, division: DivisionLevel, clubId: string, clubOverall: number) => void;
  onAcceptJobOffer: (offer: JobOffer) => void;
  onRefreshJobOffers: () => void;
  europeanStandings?: Record<string, EuroLeagueRow[]>;
  uefaStandings?: Record<UefaTournament, UefaTableRow[]>;
  uefaEpsCountries?: EuropeanCountry[];
  conmebolSeason?: ConmebolSeason;
  uefaBrackets?: Partial<Record<UefaTournament, UefaBracketState>>;
  domesticCup?: DomesticCupState;
  round?: number;
  seasonAwards?: SeasonAwardsRecord[];
  trophyCabinet?: TrophyCabinetEntry[];
  onPreviewGala?: () => void;
}

export function LeaguesView({
  activeCountry,
  activeDivision,
  activeClubId,
  managerReputation,
  allStandings,
  internationalTournament,
  internationalStandings,
  clubs,
  coach,
  jobOffers,
  blockedJobs,
  careerWins,
  careerDraws,
  careerLosses,
  careerPromotions,
  recentForm,
  players,
  season,
  trophies,
  onChangeManagerStyle,
  onAskForJob,
  onAcceptJobOffer,
  onRefreshJobOffers,
  europeanStandings = {},
  uefaStandings = { champions: [], europa: [], conference: [] },
  uefaEpsCountries = DEFAULT_EPS_COUNTRIES,
  conmebolSeason,
  uefaBrackets = {},
  round = 1,
  seasonAwards = [],
  trophyCabinet = [],
  onPreviewGala,
  domesticCup,
}: LeaguesViewProps) {
  const [subTab, setSubTab] = useState<'tablas' | 'internacionales' | 'sorteos' | 'premios' | 'trabajos'>('tablas');
  const [drawTarget, setDrawTarget] = useState<InternationalTournament | UefaTournament>('libertadores');
  const [region, setRegion] = useState<'sa' | 'eu'>('sa');
  const [selectedCup, setSelectedCup] = useState<InternationalTournament | UefaTournament>(
    internationalTournament ?? 'libertadores'
  );
  const [selectedCountry, setSelectedCountry] = useState<SouthAmericanCountry>(activeCountry);
  const [selectedDivision, setSelectedDivision] = useState<DivisionLevel>(activeDivision);
  const [saCupShift, setSaCupShift] = useState(false);
  const [saChampExtra, setSaChampExtra] = useState(false);

  const selectedLeague = getLeagueByCountryAndDivision(selectedCountry, selectedDivision);
  const selectedRows = allStandings[selectedLeague.id] || [];
  const isViewingActiveLeague =
    selectedCountry === activeCountry && selectedDivision === activeDivision;

  const topScorers = [...players]
    .filter((p) => p.goals > 0)
    .sort((a, b) => b.goals - a.goals || b.goalsInt - a.goalsInt || b.overall - a.overall)
    .slice(0, 6);

  const clubBudgetMap = new Map(selectedLeague.clubs.map((c) => [c.id, c.budget]));

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-[#1E2B3A] pb-5">
        <div>
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#F0F4F8]">
            Ligas y banquillos
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#8B9CB0] tabular-nums">
            <span>32 divisiones · {TOTAL_REAL_CLUBS + TOTAL_EUROPEAN_CLUBS} clubes reales (SA + Europa)</span>
            <span aria-hidden="true">·</span>
            <span>
              Reputación de DT: <strong className="text-[#34D399] font-medium">{managerReputation}</strong>
            </span>
            {trophies > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>Títulos: <strong className="text-[#F0F4F8] font-medium">{trophies}</strong></span>
              </>
            )}
          </div>
        </div>

        {/* Sub-tabs */}
        <div className="flex items-center gap-1 rounded-lg bg-[#111923] p-1 border border-[#1E2B3A] shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setSubTab('tablas')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'tablas' ? 'bg-[#1D2B3A] text-[#F0F4F8]' : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
            }`}
          >
            Clasificaciones (32)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('internacionales')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'internacionales' ? 'bg-[#1D2B3A] text-[#F0F4F8]' : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
            }`}
          >
            <Trophy className="h-3.5 w-3.5 text-[#FBBF24]" />
            Copas Int. (5)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('sorteos')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'sorteos' ? 'bg-[#1D2B3A] text-[#F0F4F8]' : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
            }`}
          >
            <MapPin className="h-3.5 w-3.5 text-[#34D399]" />
            Copas y sorteos
          </button>
          <button
            type="button"
            onClick={() => setSubTab('premios')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'premios' ? 'bg-[#1D2B3A] text-[#F0F4F8]' : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
            }`}
          >
            Premios y Palmarés
          </button>
          <button
            type="button"
            onClick={() => setSubTab('trabajos')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'trabajos' ? 'bg-[#1D2B3A] text-[#F0F4F8]' : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
            }`}
          >
            <Briefcase className="h-3.5 w-3.5" />
            Mercado de DT ({jobOffers.length})
          </button>
        </div>
      </div>

      {subTab === 'tablas' ? (
        <div className="space-y-5">
          {/* Continent Switcher: Sudamérica (16) vs Europa (14) */}
          <div className="flex items-center gap-1 rounded-lg border border-[#1E2B3A] bg-[#0D141D] p-1 w-fit">
            <button
              type="button"
              onClick={() => setRegion('sa')}
              className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                region === 'sa'
                  ? 'bg-[#10B981]/20 text-[#34D399]'
                  : 'text-[#8B9CB0] hover:text-[#F0F4F8]'
              }`}
            >
              Sudamérica · 18 ligas (USD $)
            </button>
            <button
              type="button"
              onClick={() => setRegion('eu')}
              className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                region === 'eu'
                  ? 'bg-[#3B82F6]/20 text-[#60A5FA]'
                  : 'text-[#8B9CB0] hover:text-[#F0F4F8]'
              }`}
            >
              Europa · 14 ligas (EUR €)
            </button>
          </div>

          {region === 'eu' ? (
            <EuropeanLeaguesPanel
              europeanStandings={europeanStandings}
              epsCountries={uefaEpsCountries}
              season={season}
            />
          ) : (
          <>
          {/* Country & Division Selectors */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-[#1E2B3A] bg-[#111923] p-1">
              {SOUTH_AMERICAN_COUNTRIES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setSelectedCountry(code)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedCountry === code
                      ? 'bg-[#1D2B3A] text-[#F0F4F8]'
                      : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
                  }`}
                >
                  {COUNTRY_META[code].name}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-[#1E2B3A] bg-[#111923] p-1 shrink-0">
              {([1, 2] as const).map((div) => (
                <button
                  key={div}
                  type="button"
                  onClick={() => setSelectedDivision(div)}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    selectedDivision === div
                      ? 'bg-[#10B981]/20 text-[#34D399]'
                      : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
                  }`}
                >
                  {div === 1 ? '1ª División' : '2ª División'}
                </button>
              ))}
            </div>
          </div>

          {/* League Summary Line */}
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm text-[#94A3B8]">
            <div>
              <strong className="font-display text-2xl font-bold text-[#F0F4F8] mr-2">
                {selectedLeague.countryName} · {selectedLeague.name}
              </strong>
              <span className="text-xs text-[#7C8EA3] tabular-nums">
                {selectedLeague.clubs.length} equipos · Copa: {selectedLeague.cupName} · Mercado{' '}
                <strong className="font-mono text-[#E2E8F0]">
                  {selectedLeague.marketMultiplier.toFixed(2)}x
                </strong>
              </span>
            </div>
            {isViewingActiveLeague && (
              <span className="text-xs font-medium text-[#34D399]">
                Tu liga activa · Temporada {season}
              </span>
            )}
          </div>

          {/* Qualification Quota Legend */}
          {selectedDivision === 1 ? (() => {
            const q = getCountryQuotas(selectedCountry);
            const grpEnd = q.libGroups + (saChampExtra ? 1 : 0);
            const f2End = grpEnd + q.libPhase2;
            const f1End = f2End + q.libPhase1;
            const sudEnd = f1End + q.sudamericana + (saCupShift ? 1 : 0);
            return (
              <div className="space-y-2 rounded-xl border border-[#1E2B3A] bg-[#0D141D] p-3.5">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#8B9CB0] tabular-nums">
                  <span className="text-[#FBBF24]">■ Lib. Grupos: 1º–{grpEnd}º</span>
                  <span className="text-[#F59E0B]">
                    ■ Lib. Fase 2: {grpEnd + 1}º{f2End > grpEnd + 1 ? `–${f2End}º` : ''}
                  </span>
                  {q.libPhase1 > 0 && (
                    <span className="text-[#FCD34D]/85">■ Lib. Fase 1: {f1End}º</span>
                  )}
                  <span className="text-[#38BDF8]">
                    ■ {q.sudGroups > 0 ? 'Sud. Grupos' : 'Sud. Fase Nac.'}: {f1End + 1}º–{sudEnd}º
                  </span>
                  {selectedLeague.relegCount > 0 && (
                    <span className="text-[#F87171]">■ Descenso: últimos {selectedLeague.relegCount}</span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 border-t border-[#1E2B3A] pt-2">
                  <span className="text-[11px] text-[#7C8EA3]">Reglas CONMEBOL:</span>
                  <button
                    type="button"
                    onClick={() => setSaCupShift((v) => !v)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                      saCupShift
                        ? 'border-[#0EA5E9]/55 bg-[#0EA5E9]/15 text-[#38BDF8]'
                        : 'border-[#28384B] bg-[#111923] text-[#8B9CB0]'
                    }`}
                  >
                    Copa ({COUNTRY_META[selectedCountry].cupName}) libera cupo {saCupShift ? '· Activo' : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSaChampExtra((v) => !v)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                      saChampExtra
                        ? 'border-[#F59E0B]/55 bg-[#F59E0B]/15 text-[#FBBF24]'
                        : 'border-[#28384B] bg-[#111923] text-[#8B9CB0]'
                    }`}
                  >
                    Campeón Lib./Sud. vigente (+1 grupo) {saChampExtra ? '· Activo' : ''}
                  </button>
                </div>
              </div>
            );
          })() : (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#8B9CB0] tabular-nums">
              <span className="text-[#34D399]">■ Ascenso directo: 1º–{selectedLeague.promoCount}º</span>
              {selectedLeague.relegCount > 0 && (
                <span className="text-[#F87171]">■ Descenso: últimos {selectedLeague.relegCount}</span>
              )}
            </div>
          )}

          {/* Live Standings Table for ALL 16 Divisions */}
          <div className={`grid grid-cols-1 gap-8 ${isViewingActiveLeague ? 'lg:grid-cols-[1fr_290px]' : ''}`}>
            <div className="overflow-x-auto rounded-xl border border-[#1E2B3A] bg-[#111923]">
              <table className="w-full min-w-[820px] text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1E2B3A] text-xs font-medium text-[#7C8EA3]">
                    <th className="py-3 pl-4 pr-2 w-12">#</th>
                    <th className="py-3 px-3">Club</th>
                    <th className="py-3 px-2 w-28">Cupo</th>
                    <th className="py-3 px-2 text-right w-14">Med</th>
                    <th className="py-3 px-2 text-right w-12">PJ</th>
                    <th className="py-3 px-2 text-right w-12">V</th>
                    <th className="py-3 px-2 text-right w-12">E</th>
                    <th className="py-3 px-2 text-right w-12">D</th>
                    <th className="py-3 px-2 text-right w-16">DG</th>
                    <th className="py-3 px-2 text-right w-16">Pts</th>
                    <th className="py-3 pl-2 pr-4 text-right w-44">Puesto de DT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A2533]">
                  {selectedRows.map((row, index) => {
                    const gd = row.gf - row.ga;
                    const spot = getQualificationSpot(index + 1, selectedLeague, selectedRows.length, {
                      cupShift: saCupShift,
                      reigningChampExtra: saChampExtra ? 1 : 0,
                    });
                    const budget = clubBudgetMap.get(row.clubId);
                    const clubRec = clubs[row.clubId];
                    const historyScore = clubRec?.reputationHistorical ?? getClubHistoryScore(row.name, row.overall, selectedDivision);
                    const currentRep = clubRec?.reputationCurrent ?? row.overall;
                    const jobCooldown = blockedJobs[row.clubId] || 0;
                    const isDormido = historyScore - currentRep >= 8;

                    return (
                      <tr
                        key={row.clubId}
                        className={`transition-colors ${spot.borderClass} ${
                          row.isUser
                            ? 'bg-[#10B981]/12 hover:bg-[#10B981]/18'
                            : 'hover:bg-[#172230]'
                        }`}
                      >
                        <td className={`py-2.5 pl-4 pr-2 font-mono text-sm tabular-nums ${spot.textClass}`}>
                          {index + 1}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className={`text-sm ${row.isUser ? 'font-semibold text-[#34D399]' : 'text-[#E2E8F0]'}`}>
                            {row.name}
                            {isDormido && (
                              <span className="ml-2 text-[10px] font-medium text-[#FBBF24]">En reconstrucción</span>
                            )}
                          </div>
                          <div className="font-mono text-[10px] text-[#64748B] tabular-nums">
                            {budget !== undefined && <>Pres. ~{formatCompactEuro(budget)} · </>}
                            Rep {currentRep}/{historyScore}
                          </div>
                        </td>
                        <td className={`py-2.5 px-2 text-xs font-medium whitespace-nowrap ${spot.textClass}`}>
                          {spot.label}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-xs text-[#8B9CB0] tabular-nums">
                          {row.overall}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-sm text-[#CBD5E1] tabular-nums">
                          {row.played}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-sm text-[#CBD5E1] tabular-nums">
                          {row.won}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-sm text-[#CBD5E1] tabular-nums">
                          {row.drawn}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-sm text-[#CBD5E1] tabular-nums">
                          {row.lost}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-sm text-[#94A3B8] tabular-nums">
                          {gd > 0 ? `+${gd}` : gd}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono text-sm font-semibold text-[#F0F4F8] tabular-nums">
                          {row.points}
                        </td>
                        <td className="py-2.5 pl-2 pr-4 text-right">
                          {row.clubId === activeClubId ? (
                            <span className="text-xs font-medium text-[#34D399]">Tu club</span>
                          ) : jobCooldown > 0 ? (
                            <button
                              type="button"
                              disabled
                              className="rounded-md border border-[#1E2B3A] px-2.5 py-1 text-xs font-medium text-[#64748B] cursor-not-allowed whitespace-nowrap tabular-nums"
                            >
                              Bloqueado ({jobCooldown} j)
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                onAskForJob(selectedCountry, selectedDivision, row.clubId, row.overall)
                              }
                              className="rounded-md border border-[#28384B] px-2.5 py-1 text-xs font-medium text-[#CBD5E1] hover:border-[#10B981]/60 hover:text-[#34D399] transition-colors whitespace-nowrap cursor-pointer"
                            >
                              Preguntar por puesto
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {isViewingActiveLeague && (
              <aside className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 h-fit">
                <h2 className="font-display text-2xl font-bold text-[#F0F4F8]">
                  Goleadores del club
                </h2>
                <p className="text-xs text-[#7C8EA3] mt-0.5">Liga · Copa · Internacional</p>
                <div className="mt-4 divide-y divide-[#1A2533]">
                  {topScorers.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#7C8EA3]">
                      Aún no se han marcado goles en esta temporada.
                    </p>
                  ) : (
                    topScorers.map((p, idx) => (
                      <div key={p.id} className="flex items-center justify-between py-2.5">
                        <div>
                          <div className="text-sm font-medium text-[#F0F4F8]">
                            {idx + 1}. {p.name}
                          </div>
                          <div className="text-[11px] font-mono text-[#7C8EA3] tabular-nums">
                            L:{p.goalsLiga} · C:{p.goalsCopa} · I:{p.goalsInt}
                          </div>
                        </div>
                        <span className="font-display text-2xl font-bold text-[#34D399] tabular-nums">
                          {p.goals}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </aside>
            )}
          </div>
          </>
          )}
        </div>
      ) : subTab === 'internacionales' ? (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-[#1E2B3A] bg-[#111923] p-1 w-fit max-w-full">
              <button
                type="button"
                onClick={() => setSelectedCup('libertadores')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  selectedCup === 'libertadores'
                    ? 'bg-[#F59E0B]/20 text-[#FBBF24]'
                    : 'text-[#8B9CB0] hover:text-white'
                }`}
              >
                Libertadores
              </button>
              <button
                type="button"
                onClick={() => setSelectedCup('sudamericana')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  selectedCup === 'sudamericana'
                    ? 'bg-[#0EA5E9]/20 text-[#38BDF8]'
                    : 'text-[#8B9CB0] hover:text-white'
                }`}
              >
                Sudamericana
              </button>
              <span className="h-4 w-px bg-[#28384B] mx-0.5 shrink-0" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setSelectedCup('champions')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  selectedCup === 'champions'
                    ? 'bg-[#3B82F6]/20 text-[#60A5FA]'
                    : 'text-[#8B9CB0] hover:text-white'
                }`}
              >
                Champions League
              </button>
              <button
                type="button"
                onClick={() => setSelectedCup('europa')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  selectedCup === 'europa'
                    ? 'bg-[#F97316]/20 text-[#FB923C]'
                    : 'text-[#8B9CB0] hover:text-white'
                }`}
              >
                Europa League
              </button>
              <button
                type="button"
                onClick={() => setSelectedCup('conference')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  selectedCup === 'conference'
                    ? 'bg-[#10B981]/20 text-[#34D399]'
                    : 'text-[#8B9CB0] hover:text-white'
                }`}
              >
                Conference League
              </button>
            </div>

            <div className="text-xs text-[#8B9CB0]">
              {internationalTournament ? (
                <span>
                  Tu club disputa:{' '}
                  <strong className={internationalTournament === 'libertadores' ? 'text-[#FBBF24]' : 'text-[#38BDF8]'}>
                    {internationalTournament === 'libertadores' ? 'Copa Libertadores' : 'Copa Sudamericana'}
                  </strong>
                </span>
              ) : (
                <span className="text-[#94A3B8]">
                  Tu club no disputa torneo internacional esta temporada.
                </span>
              )}
            </div>
          </div>

          {domesticCup && (
            <div className="rounded-xl border border-[#1E2B3A] bg-[#0D141D] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-bold text-[#F0F4F8]">
                  {domesticCup.cupName} <span className="text-xs font-normal text-[#7C8EA3]">· Eliminación directa (boleto internacional)</span>
                </div>
                <span className="font-mono text-[11px] text-[#34D399]">
                  {domesticCup.champion ? `Campeón: ${domesticCup.champion}` : `Fase: ${domesticCup.stage.toUpperCase()} (avance auto)`}
                </span>
              </div>
              <KnockoutBracket
                title={`Llave · ${domesticCup.cupName}`}
                accent="emerald"
                r16={domesticCup.r16}
                qf={domesticCup.qf}
                sf={domesticCup.sf}
                finalMatch={domesticCup.finalMatch ?? null}
                championName={domesticCup.champion}
              />
            </div>
          )}

          {selectedCup === 'libertadores' || selectedCup === 'sudamericana' ? (
            <ConmebolTournamentPanel
              cup={selectedCup}
              allStandings={allStandings}
              conmebolSeason={conmebolSeason}
              currentRound={round}
              userClubName={clubs[activeClubId]?.name}
            />
          ) : (
            <>
              <div className="rounded-xl border border-[#1E2B3A] bg-[#0D141D] px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="font-semibold text-[#F0F4F8]">
                    Fase liga · {(uefaStandings[selectedCup] || []).length || UEFA_LEAGUE_PHASE_SIZE} equipos · Máx. {UEFA_MAX_MATCHES} partidos
                  </span>
                  <span className="text-[#60A5FA]">■ 1.º–8.º Octavos (directos)</span>
                  <span className="text-[#7DD3FC]">■ 9.º–16.º Play-off (cabezas de serie)</span>
                  <span className="text-[#FBBF24]">■ 17.º–24.º Play-off (no cabezas)</span>
                  <span className="text-[#F87171]">■ 25.º–36.º Eliminados</span>
                  <span className="inline-flex items-center gap-1 text-[#34D399] font-medium">
                    <MapPin className="h-3 w-3" />
                    Final T{season}: {getClubFinalVenue(selectedCup, season).label}
                  </span>
                </div>
                <span className="text-[#94A3B8] font-mono text-[10px]">
                  Avance automático · J{round} ({
                    uefaBrackets[selectedCup]?.champion
                      ? `Campeón: ${uefaBrackets[selectedCup]?.champion}`
                      : uefaBrackets[selectedCup]?.stage === 'semis'
                      ? 'Semifinales'
                      : uefaBrackets[selectedCup]?.stage === 'cuartos'
                      ? 'Cuartos de final'
                      : uefaBrackets[selectedCup]?.stage === 'octavos'
                      ? 'Octavos de final'
                      : 'Fase liga en curso'
                  })
                </span>
              </div>

              {uefaBrackets[selectedCup] && (uefaBrackets[selectedCup]!.r16.length > 0) && (
                <div className="rounded-xl border border-[#1E2B3A] bg-[#0D141D] p-4">
                  <KnockoutBracket
                    title={
                      selectedCup === 'champions'
                        ? 'Llave · UEFA Champions League'
                        : selectedCup === 'europa'
                        ? 'Llave · UEFA Europa League'
                        : 'Llave · UEFA Conference League'
                    }
                    accent="blue"
                    r16={uefaBrackets[selectedCup]!.r16}
                    qf={uefaBrackets[selectedCup]!.qf}
                    sf={uefaBrackets[selectedCup]!.sf}
                    finalMatch={uefaBrackets[selectedCup]!.finalMatch ?? null}
                    championName={uefaBrackets[selectedCup]!.champion}
                  />
                </div>
              )}

              <div className="overflow-x-auto rounded-xl border border-[#1E2B3A] bg-[#111923]">
                <table className="w-full min-w-[760px] text-left border-collapse">
                  <thead>
                    <tr className="border-b border-[#1E2B3A] text-xs font-medium text-[#7C8EA3]">
                      <th className="py-3 pl-4 pr-2 w-12">#</th>
                      <th className="py-3 px-3">Club</th>
                      <th className="py-3 px-2 w-32">País</th>
                      <th className="py-3 px-2 w-36">Fase / Zona</th>
                      <th className="py-3 px-2 text-right w-14">Med</th>
                      <th className="py-3 px-2 text-right w-16">PJ</th>
                      <th className="py-3 px-2 text-right w-12">V</th>
                      <th className="py-3 px-2 text-right w-12">E</th>
                      <th className="py-3 px-2 text-right w-12">D</th>
                      <th className="py-3 px-2 text-right w-16">DG</th>
                      <th className="py-3 pl-2 pr-4 text-right w-16">Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1A2533]">
                    {(uefaStandings[selectedCup] || []).map((row, idx) => {
                      const gd = row.gf - row.ga;
                      const rank = idx + 1;
                      const countryName =
                        row.countryLabel ||
                        (row.country !== 'OE' ? EURO_COUNTRY_META[row.country].name : 'Europa');
                      const zone =
                        rank <= 8
                          ? { label: 'Octavos directo', border: 'border-l-2 border-l-[#3B82F6]', text: 'text-[#60A5FA]' }
                          : rank <= 16
                          ? { label: 'Play-off (Cabeza)', border: 'border-l-2 border-l-[#38BDF8]', text: 'text-[#7DD3FC]' }
                          : rank <= 24
                          ? { label: 'Play-off', border: 'border-l-2 border-l-[#F59E0B]', text: 'text-[#FBBF24]' }
                          : { label: 'Eliminado', border: 'border-l-2 border-l-[#EF4444]/55', text: 'text-[#F87171]' };
                      return (
                        <tr
                          key={row.clubId}
                          className={`hover:bg-[#172230] ${zone.border} ${rank > 24 ? 'opacity-80' : ''}`}
                        >
                          <td className={`py-2.5 pl-4 pr-2 font-mono text-sm tabular-nums ${zone.text}`}>
                            {rank}
                          </td>
                          <td className="py-2.5 px-3 text-sm font-medium text-[#E2E8F0]">
                            {row.name}
                            {rank === 1 && (
                              <span className="ml-2 text-[10px] text-[#60A5FA]">Líder</span>
                            )}
                          </td>
                          <td className="py-2.5 px-2 text-xs text-[#8B9CB0]">
                            {countryName}
                          </td>
                          <td className={`py-2.5 px-2 text-xs font-medium whitespace-nowrap ${zone.text}`}>
                            {zone.label}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono text-xs text-[#8B9CB0] tabular-nums">{row.overall}</td>
                          <td className="py-2.5 px-2 text-right font-mono text-sm text-[#CBD5E1] tabular-nums">
                            {row.played}/{UEFA_MAX_MATCHES}
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono text-sm text-[#CBD5E1] tabular-nums">{row.won}</td>
                          <td className="py-2.5 px-2 text-right font-mono text-sm text-[#CBD5E1] tabular-nums">{row.drawn}</td>
                          <td className="py-2.5 px-2 text-right font-mono text-sm text-[#CBD5E1] tabular-nums">{row.lost}</td>
                          <td className="py-2.5 px-2 text-right font-mono text-sm text-[#94A3B8] tabular-nums">{gd > 0 ? `+${gd}` : gd}</td>
                          <td className="py-2.5 pl-2 pr-4 text-right font-mono text-sm font-semibold text-[#F0F4F8] tabular-nums">{row.points}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-[#7C8EA3]">
                Formato UEFA 2026/27: 36 equipos exactos (7 ligas + campeones de otras federaciones UEFA) disputan 8 partidos en fase de liga (jornadas 6, 10 y 14: 3 + 3 + 2). Top 8 va directo a Octavos, del 9.º al 24.º al play-off eliminatorio y del 25.º al 36.º queda eliminado.
              </p>
            </>
          )}
        </div>
      ) : subTab === 'sorteos' ? (
        <div className="space-y-6">
          {/* Rotating Final Venues Grid for all 5 International Club Cups */}
          <div className="space-y-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F0F4F8]">
                Sedes de las finales (Temporada {season})
              </h2>
              <p className="text-xs text-[#8B9CB0]">
                La sede cambia automáticamente cada año en Libertadores, Sudamericana, Champions League, Europa League y Conference League.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {(
                [
                  { id: 'libertadores', label: 'Copa Libertadores', accent: 'text-[#FBBF24] border-[#F59E0B]/40' },
                  { id: 'sudamericana', label: 'Copa Sudamericana', accent: 'text-[#38BDF8] border-[#0EA5E9]/40' },
                  { id: 'champions', label: 'Champions League', accent: 'text-[#60A5FA] border-[#3B82F6]/40' },
                  { id: 'europa', label: 'Europa League', accent: 'text-[#FB923C] border-[#F97316]/40' },
                  { id: 'conference', label: 'Conference League', accent: 'text-[#34D399] border-[#10B981]/40' },
                ] as Array<{ id: InternationalTournament | UefaTournament; label: string; accent: string }>
              ).map((c) => {
                const curVenue = getClubFinalVenue(c.id, season);
                const nextVenue = getNextClubFinalVenue(c.id, season);
                const logo = getCupLogoUrl(c.label);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setDrawTarget(c.id)}
                    className={`rounded-xl border bg-[#111923] p-4 text-left space-y-2 transition-colors cursor-pointer ${
                      drawTarget === c.id ? c.accent : 'border-[#1E2B3A] hover:border-[#334155]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      {logo ? (
                        <img src={logo} alt={c.label} className="h-7 w-7 object-contain shrink-0" />
                      ) : (
                        <Trophy className="h-5 w-5 text-[#FBBF24] shrink-0" />
                      )}
                      <span className="text-xs font-bold text-[#F0F4F8] leading-tight">{c.label}</span>
                    </div>
                    <div className="space-y-0.5 text-[11px]">
                      <div className="text-[#CBD5E1] font-medium">T{season}: {curVenue.city} ({curVenue.country})</div>
                      <div className="text-[#7C8EA3] truncate">{curVenue.stadium}</div>
                      <div className="text-[10px] text-[#64748B] pt-1 border-t border-[#1A2533]">
                        Próx. año (T{season + 1}): {nextVenue.city}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Draw Pots & Bracket Result */}
          {(() => {
            const isConmebol = drawTarget === 'libertadores' || drawTarget === 'sudamericana';
            const cupTitle =
              drawTarget === 'libertadores'
                ? 'Copa Libertadores'
                : drawTarget === 'sudamericana'
                ? 'Copa Sudamericana'
                : drawTarget === 'champions'
                ? 'UEFA Champions League'
                : drawTarget === 'europa'
                ? 'UEFA Europa League'
                : 'UEFA Conference League';
            const pots = isConmebol
              ? buildDrawPots(
                  (internationalStandings[drawTarget] || []).slice(0, 32),
                  (r) => r.name,
                  (r) => `${r.country} · Med ${r.overall}`,
                  4
                )
              : buildDrawPots(
                  (uefaStandings[drawTarget] || []).slice(0, 36),
                  (r) => r.name,
                  (r) => `${r.countryLabel || r.country} · Med ${r.overall}`,
                  4
                );
            const curVenue = getClubFinalVenue(drawTarget, season);

            return (
              <div className="rounded-xl border border-[#1E2B3A] bg-[#0D141D] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2B3A] pb-3">
                  <div>
                    <h3 className="font-display text-2xl font-bold text-[#F0F4F8]">
                      Sorteo y bombos · {cupTitle}
                    </h3>
                    <p className="text-xs text-[#8B9CB0]">
                      Final única T{season}: <strong className="text-[#34D399]">{curVenue.label}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCup(drawTarget);
                      setSubTab('internacionales');
                    }}
                    className="rounded-lg border border-[#243447] bg-[#111923] px-3 py-1.5 text-xs font-medium text-[#E2E8F0] hover:border-[#10B981]/50 cursor-pointer"
                  >
                    Abrir tabla y llave completa
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {pots.map((pot) => (
                    <div key={pot.potLabel} className="rounded-lg border border-[#1E2B3A] bg-[#111923] p-3 space-y-2">
                      <div className="text-xs font-bold uppercase tracking-wider text-[#34D399] border-b border-[#1A2533] pb-1.5">
                        {pot.potLabel}
                      </div>
                      <ul className="space-y-1 text-xs">
                        {pot.items.map((it, idx) => (
                          <li key={`${it.name}-${idx}`} className="flex items-center justify-between gap-2 text-[#E2E8F0]">
                            <span className="truncate">{it.name}</span>
                            {it.sublabel && (
                              <span className="text-[10px] font-mono text-[#64748B] shrink-0">{it.sublabel}</span>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* Domestic Cup Draw */}
          {domesticCup && (
            <div className="rounded-xl border border-[#1E2B3A] bg-[#0D141D] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-2xl font-bold text-[#F0F4F8]">
                    Sorteo Copa Nacional · {domesticCup.cupName}
                  </h3>
                  <p className="text-xs text-[#8B9CB0]">
                    Eliminación directa con boleto internacional para el campeón.
                  </p>
                </div>
                <span className="font-mono text-xs text-[#34D399]">
                  {domesticCup.champion ? `Campeón: ${domesticCup.champion}` : `Fase: ${domesticCup.stage.toUpperCase()}`}
                </span>
              </div>
              <KnockoutBracket
                title={`Cuadro sorteado · ${domesticCup.cupName}`}
                accent="emerald"
                r16={domesticCup.r16}
                qf={domesticCup.qf}
                sf={domesticCup.sf}
                finalMatch={domesticCup.finalMatch ?? null}
                championName={domesticCup.champion}
              />
            </div>
          )}
        </div>
      ) : subTab === 'premios' ? (
        <AwardsView
          seasonAwards={seasonAwards}
          trophyCabinet={trophyCabinet}
          currentSeason={season}
          onPreviewCurrentGala={onPreviewGala}
        />
      ) : (
        /* Manager Job Market Tab */
        <div className="space-y-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="space-y-0.5">
              <p className="text-sm text-[#94A3B0]">
                Mercado de entrenadores según tu perfil: <strong className="text-[#34D399] font-mono">Rep {Math.round(managerReputation)}</strong> · {getManagerTierLabel(managerReputation, trophies)} · Licencia <strong className="font-mono text-[#F0F4F8]">{coach.licenseLevel}/5</strong> · {coach.experienceYears}a exp.
              </p>
              <p className="text-xs text-[#64748B] font-mono tabular-nums">
                Balance: {careerWins}V · {careerDraws}E · {careerLosses}D · {trophies} títulos · {careerPromotions} ascensos · Racha:{' '}
                {recentForm.length > 0 ? recentForm.join(' ') : '—'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                aria-label="Tu estilo de juego"
                value={coach.style}
                onChange={(e) => onChangeManagerStyle(e.target.value as PreferredCoachStyle)}
                className="rounded-lg border border-[#28384B] bg-[#111923] px-3 py-2 text-xs text-[#E2E8F0] cursor-pointer"
              >
                {(['ofensivo', 'equilibrado', 'defensivo', 'cantera'] as PreferredCoachStyle[]).map((st) => (
                  <option key={st} value={st}>
                    Tu estilo: {getStyleLabel(st)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={onRefreshJobOffers}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#28384B] bg-[#111923] px-3.5 py-2 text-xs font-medium text-[#E2E8F0] hover:border-[#10B981]/60 transition-colors cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Buscar ofertas
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {jobOffers.length === 0 ? (
              <div className="col-span-full rounded-xl border border-[#1E2B3A] bg-[#111923] p-10 text-center text-sm text-[#8B9CB0]">
                No hay ofertas activas en este momento. Pulsa «Buscar ofertas» o revisa la pestaña Clubes.
              </div>
            ) : (
              jobOffers.map((offer) => {
                const clubRec = clubs[offer.clubId];
                const compat = clubRec ? evaluateCoachCompatibility(clubRec, coach) : null;
                const cooldown = blockedJobs[offer.clubId] || 0;

                return (
                  <div
                    key={offer.id}
                    className="flex flex-col justify-between rounded-xl border border-[#1E2B3A] bg-[#111923] p-5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-display text-2xl font-bold text-[#F0F4F8]">
                            {offer.clubName}
                          </h3>
                          <p className="text-xs text-[#8B9CB0]">
                            {COUNTRY_META[offer.country].name} · {offer.leagueName} ({offer.division}ª Div.)
                          </p>
                          {clubRec && (
                            <p className="mt-1 font-mono text-[11px] text-[#7C8EA3] tabular-nums">
                              Rep {clubRec.reputationCurrent} act. / {clubRec.reputationHistorical} hist. · Presión {clubRec.pressure}/10
                              {compat?.isSleepingGiant && (
                                <span className="ml-2 text-[#FBBF24] font-sans font-medium">
                                  · {compat.statusTag}
                                </span>
                              )}
                            </p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[11px] text-[#7C8EA3]">Compatib.</div>
                          <div
                            className={`font-display text-3xl font-bold leading-none tabular-nums ${
                              !compat
                                ? 'text-[#F0F4F8]'
                                : compat.meetsAll
                                ? 'text-[#34D399]'
                                : compat.percent >= 65
                                ? 'text-[#FBBF24]'
                                : 'text-[#F87171]'
                            }`}
                          >
                            {compat ? `${compat.percent}%` : `${offer.overall}`}
                          </div>
                        </div>
                      </div>

                      <p className="mt-3 text-xs text-[#94A3B8]">{offer.reason}</p>

                      {compat && (
                        <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-lg border border-[#1E2B3A] bg-[#0B1117] p-2.5 text-[11px]">
                          {compat.checks.map((chk) => (
                            <div
                              key={chk.label}
                              className={`flex items-center gap-1.5 ${
                                chk.ok ? 'text-[#A7F3D0]' : 'text-[#FCA5A5]'
                              }`}
                            >
                              {chk.ok ? (
                                <Check className="h-3 w-3 shrink-0 text-[#34D399]" />
                              ) : (
                                <AlertCircle className="h-3 w-3 shrink-0 text-[#F87171]" />
                              )}
                              <span className="truncate">
                                {chk.label}: <strong className="font-mono">{chk.required}</strong>
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="mt-3 flex items-center justify-between border-t border-[#1E2B3A] pt-3 text-xs">
                        <span className="text-[#7C8EA3]">Presupuesto base</span>
                        <span className="font-mono text-[#34D399] tabular-nums">
                          {formatCompactEuro(clubRec?.budgetBase ?? offer.budget)}
                        </span>
                      </div>
                    </div>

                    {cooldown > 0 ? (
                      <button
                        type="button"
                        disabled
                        className="mt-4 w-full rounded-lg border border-[#1E2B3A] py-2 text-xs font-medium text-[#64748B] cursor-not-allowed"
                      >
                        Bloqueado ({cooldown} j)
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onAcceptJobOffer(offer)}
                        className="mt-4 w-full rounded-lg bg-[#10B981] py-2 text-xs font-semibold text-[#062118] hover:bg-[#34D399] transition-colors cursor-pointer"
                      >
                        Entrevistar y negociar contrato
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </section>
  );
}
