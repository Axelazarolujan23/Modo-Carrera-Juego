import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Check, AlertCircle, Search } from 'lucide-react';
import {
  ClubRecord,
  CoachProfile,
  LeagueTier,
  evaluateCoachCompatibility,
  getClubStatusLabel,
  getStyleLabel,
} from '../game/clubsDb';
import { COUNTRY_META, SOUTH_AMERICAN_COUNTRIES } from '../game/leagues';
import { DivisionLevel, SouthAmericanCountry } from '../game/types';
import { formatCompactEuro } from '../game/valuation';

type SortKey =
  | 'name'
  | 'country'
  | 'league'
  | 'reputationCurrent'
  | 'reputationHistorical'
  | 'titlesNational'
  | 'titlesInternational'
  | 'budgetBase'
  | 'trainingFacilities'
  | 'youthAcademy'
  | 'fanbase'
  | 'pressure';

interface ClubsDbViewProps {
  clubs: Record<string, ClubRecord>;
  activeClubId: string;
  coach: CoachProfile;
  blockedJobs: Record<string, number>;
  onAskForJob: (
    country: SouthAmericanCountry,
    division: DivisionLevel,
    clubId: string,
    clubOverall: number
  ) => void;
}

export function ClubsDbView({
  clubs,
  activeClubId,
  coach,
  blockedJobs,
  onAskForJob,
}: ClubsDbViewProps) {
  const [countryFilter, setCountryFilter] = useState<'ALL' | SouthAmericanCountry>('ALL');
  const [leagueFilter, setLeagueFilter] = useState<'ALL' | LeagueTier>('ALL');
  const [onlySleeping, setOnlySleeping] = useState(false);
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('reputationHistorical');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [selectedClubId, setSelectedClubId] = useState<string | null>(activeClubId);

  const clubList = useMemo(() => Object.values(clubs), [clubs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = clubList.filter((c) => {
      if (countryFilter !== 'ALL' && c.country !== countryFilter) return false;
      if (leagueFilter !== 'ALL' && c.league !== leagueFilter) return false;
      if (onlySleeping && c.reputationHistorical - c.reputationCurrent < 8) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.city.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'string' && typeof bv === 'string') {
        return av.localeCompare(bv, 'es') * mult;
      }
      return ((av as number) - (bv as number)) * mult;
    });
  }, [clubList, countryFilter, leagueFilter, onlySleeping, query, sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'name' || key === 'country' || key === 'league' ? 'asc' : 'desc');
    }
  };

  const selectedClub = selectedClubId ? clubs[selectedClubId] : null;
  const selectedCompat = selectedClub ? evaluateCoachCompatibility(selectedClub, coach) : null;

  const SortIcon = ({ col }: { col: SortKey }) => {
    if (sortKey !== col) return null;
    return sortDir === 'asc' ? (
      <ArrowUp className="inline h-3 w-3 ml-0.5 text-[#34D399]" />
    ) : (
      <ArrowDown className="inline h-3 w-3 ml-0.5 text-[#34D399]" />
    );
  };

  const sleepingCount = useMemo(
    () => clubList.filter((c) => c.reputationHistorical - c.reputationCurrent >= 8).length,
    [clubList]
  );

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between border-b border-[#1E2B3A] pb-5">
        <div>
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#F0F4F8]">
            Base de datos de clubes
          </h1>
          <p className="mt-1 text-sm text-[#8B9CB0] tabular-nums">
            {clubList.length} clubes sudamericanos (2026) · {sleepingCount} clubes dormidos o en reconstrucción ·
            Los datos con <span className="font-mono text-[#CBD5E1]">est.</span> son estimados según su liga y tradición.
          </p>
        </div>
        <div className="text-xs font-mono text-[#94A3B8] tabular-nums shrink-0">
          Tu licencia: <strong className="text-[#34D399]">{coach.licenseLevel}/5</strong> · Exp:{' '}
          <strong className="text-[#F0F4F8]">{coach.experienceYears}a</strong> · Estilo:{' '}
          <strong className="text-[#F0F4F8]">{getStyleLabel(coach.style)}</strong>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#64748B]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar club o ciudad..."
              className="rounded-lg border border-[#1E2B3A] bg-[#111923] pl-8 pr-3 py-1.5 text-xs text-[#F0F4F8] placeholder-[#64748B] focus:border-[#10B981] focus:outline-none w-52"
            />
          </div>

          <select
            aria-label="Filtrar por país"
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value as 'ALL' | SouthAmericanCountry)}
            className="rounded-lg border border-[#1E2B3A] bg-[#111923] px-3 py-1.5 text-xs text-[#E2E8F0] cursor-pointer"
          >
            <option value="ALL">Todos los países (7)</option>
            {SOUTH_AMERICAN_COUNTRIES.map((code) => (
              <option key={code} value={code}>
                {COUNTRY_META[code].name} ({code})
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por liga"
            value={leagueFilter}
            onChange={(e) => setLeagueFilter(e.target.value as 'ALL' | LeagueTier)}
            className="rounded-lg border border-[#1E2B3A] bg-[#111923] px-3 py-1.5 text-xs text-[#E2E8F0] cursor-pointer"
          >
            <option value="ALL">Todas las ligas</option>
            <option value="primera">Primera División</option>
            <option value="segunda">Segunda División</option>
          </select>

          <button
            type="button"
            onClick={() => setOnlySleeping((v) => !v)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              onlySleeping
                ? 'border-[#F59E0B]/60 bg-[#F59E0B]/15 text-[#FBBF24]'
                : 'border-[#1E2B3A] bg-[#111923] text-[#94A3B8] hover:text-[#E2E8F0]'
            }`}
          >
            Solo dormidos / reconstrucción
          </button>
        </div>

        <div className="text-xs font-mono text-[#7C8EA3] tabular-nums">
          Mostrando {filtered.length} de {clubList.length}
        </div>
      </div>

      {/* Selected Club Detail Panel */}
      {selectedClub && selectedCompat && (
        <div className="rounded-xl border border-[#243447] bg-[#111923] p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h2 className="font-display text-2xl font-bold text-[#F0F4F8]">
                  {selectedClub.name}
                </h2>
                <span className="font-mono text-xs text-[#94A3B8]">
                  {selectedClub.city}, {COUNTRY_META[selectedClub.country].name} ·{' '}
                  {selectedClub.league === 'primera' ? 'Primera' : 'Segunda'}
                </span>
                <span
                  className={`text-xs font-medium ${
                    selectedCompat.isSleepingGiant ? 'text-[#FBBF24]' : 'text-[#34D399]'
                  }`}
                >
                  {selectedCompat.statusTag}
                  {selectedCompat.sleepingGap >= 8 && ` (brecha ${selectedCompat.sleepingGap})`}
                </span>
                {selectedClub.estimated && (
                  <span className="text-[11px] font-mono text-[#64748B]">Datos estimados</span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#8B9CB0] tabular-nums">
                <span>
                  Techo salarial:{' '}
                  <strong className="font-mono text-[#E2E8F0]">
                    {formatCompactEuro(selectedClub.salaryCap)}/jorn.
                  </strong>
                </span>
                <span>
                  Clásicos:{' '}
                  <strong className="text-[#CBD5E1]">
                    {selectedClub.rivalIds
                      .map((rid) => clubs[rid]?.name || rid)
                      .join(', ')}
                  </strong>
                </span>
                <span>
                  Compatibilidad DT:{' '}
                  <strong
                    className={`font-mono ${
                      selectedCompat.meetsAll ? 'text-[#34D399]' : 'text-[#FBBF24]'
                    }`}
                  >
                    {selectedCompat.percent}%
                  </strong>
                </span>
              </div>
            </div>

            {selectedClub.id === activeClubId ? (
              <span className="text-xs font-medium text-[#34D399] shrink-0">Tu club actual</span>
            ) : (blockedJobs[selectedClub.id] || 0) > 0 ? (
              <button
                type="button"
                disabled
                className="rounded-lg border border-[#1E2B3A] px-3.5 py-2 text-xs font-medium text-[#64748B] cursor-not-allowed shrink-0"
              >
                Bloqueado ({blockedJobs[selectedClub.id]} j)
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  onAskForJob(
                    selectedClub.country,
                    selectedClub.league === 'primera' ? 1 : 2,
                    selectedClub.id,
                    selectedClub.reputationCurrent
                  )
                }
                className="rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#062118] hover:bg-[#34D399] transition-colors cursor-pointer shrink-0"
              >
                Preguntar por puesto / entrevistar
              </button>
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#1E2B3A] pt-4 sm:grid-cols-3 lg:grid-cols-5">
            {selectedCompat.checks.map((chk) => (
              <div
                key={chk.label}
                className="rounded-lg border border-[#1E2B3A] bg-[#0B1117] px-3 py-2 text-xs"
              >
                <div className="flex items-center justify-between text-[#7C8EA3]">
                  <span>{chk.label}</span>
                  {chk.ok ? (
                    <Check className="h-3.5 w-3.5 text-[#34D399]" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5 text-[#F87171]" />
                  )}
                </div>
                <div className="mt-1 font-mono text-[11px] tabular-nums">
                  <span className={chk.ok ? 'text-[#34D399]' : 'text-[#F87171]'}>
                    {chk.current}
                  </span>{' '}
                  <span className="text-[#64748B]">/ req. {chk.required}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sortable 12-Column Clubes Table */}
      <div className="overflow-x-auto rounded-xl border border-[#1E2B3A] bg-[#111923]">
        <table className="w-full min-w-[1060px] text-left border-collapse">
          <thead>
            <tr className="border-b border-[#1E2B3A] text-xs font-medium text-[#7C8EA3] select-none">
              <th className="py-3 pl-4 pr-2 cursor-pointer hover:text-[#F0F4F8]" onClick={() => handleSort('name')}>
                Club <SortIcon col="name" />
              </th>
              <th className="py-3 px-2 text-center cursor-pointer hover:text-[#F0F4F8]" onClick={() => handleSort('country')}>
                País <SortIcon col="country" />
              </th>
              <th className="py-3 px-2 cursor-pointer hover:text-[#F0F4F8]" onClick={() => handleSort('league')}>
                Liga <SortIcon col="league" />
              </th>
              <th className="py-3 px-2 text-right cursor-pointer hover:text-[#F0F4F8]" onClick={() => handleSort('reputationCurrent')}>
                Rep. act. <SortIcon col="reputationCurrent" />
              </th>
              <th className="py-3 px-2 text-right cursor-pointer hover:text-[#F0F4F8]" onClick={() => handleSort('reputationHistorical')}>
                Rep. hist. <SortIcon col="reputationHistorical" />
              </th>
              <th className="py-3 px-2 text-right cursor-pointer hover:text-[#F0F4F8]" onClick={() => handleSort('titlesNational')}>
                Tít. nac. <SortIcon col="titlesNational" />
              </th>
              <th className="py-3 px-2 text-right cursor-pointer hover:text-[#F0F4F8]" onClick={() => handleSort('titlesInternational')}>
                Tít. int. <SortIcon col="titlesInternational" />
              </th>
              <th className="py-3 px-2 text-right cursor-pointer hover:text-[#F0F4F8]" onClick={() => handleSort('budgetBase')}>
                Presupuesto <SortIcon col="budgetBase" />
              </th>
              <th className="py-3 px-2 text-right cursor-pointer hover:text-[#F0F4F8]" onClick={() => handleSort('trainingFacilities')}>
                Instal. <SortIcon col="trainingFacilities" />
              </th>
              <th className="py-3 px-2 text-right cursor-pointer hover:text-[#F0F4F8]" onClick={() => handleSort('youthAcademy')}>
                Cantera <SortIcon col="youthAcademy" />
              </th>
              <th className="py-3 px-2 text-right cursor-pointer hover:text-[#F0F4F8]" onClick={() => handleSort('fanbase')}>
                Afición <SortIcon col="fanbase" />
              </th>
              <th className="py-3 pl-2 pr-4 text-right cursor-pointer hover:text-[#F0F4F8]" onClick={() => handleSort('pressure')}>
                Presión <SortIcon col="pressure" />
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1A2533]">
            {filtered.map((club) => {
              const gap = club.reputationHistorical - club.reputationCurrent;
              const isSelected = club.id === selectedClubId;
              const isUser = club.id === activeClubId;

              return (
                <tr
                  key={club.id}
                  onClick={() => setSelectedClubId(club.id)}
                  className={`cursor-pointer transition-colors ${
                    isUser
                      ? 'bg-[#10B981]/12 hover:bg-[#10B981]/18'
                      : isSelected
                      ? 'bg-[#1B2838]'
                      : 'hover:bg-[#172230]'
                  }`}
                >
                  <td className="py-2.5 pl-4 pr-2">
                    <div className={`text-sm ${isUser ? 'font-semibold text-[#34D399]' : 'text-[#E2E8F0]'}`}>
                      {club.name}
                      {club.estimated && (
                        <span className="ml-1.5 font-mono text-[10px] text-[#64748B]">est.</span>
                      )}
                      {gap >= 8 && (
                        <span className="ml-2 text-[10px] font-medium text-[#FBBF24]">
                          {gap >= 14 ? 'Dormido' : 'Reconstrucción'}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-[#64748B]">{club.city}</div>
                  </td>
                  <td className="py-2.5 px-2 text-center font-mono text-xs text-[#94A3B8]">
                    {club.country}
                  </td>
                  <td className="py-2.5 px-2 text-xs text-[#94A3B8] whitespace-nowrap">
                    {club.league === 'primera' ? '1ª' : '2ª'}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-sm text-[#E2E8F0] tabular-nums">
                    {club.reputationCurrent}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-sm text-[#CBD5E1] tabular-nums">
                    {club.reputationHistorical}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-sm text-[#CBD5E1] tabular-nums">
                    {club.titlesNational}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-sm text-[#34D399] tabular-nums">
                    {club.titlesInternational > 0 ? club.titlesInternational : '—'}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-xs text-[#CBD5E1] tabular-nums whitespace-nowrap">
                    {formatCompactEuro(club.budgetBase)}
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-xs text-[#94A3B8] tabular-nums">
                    {club.trainingFacilities}/10
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-xs text-[#94A3B8] tabular-nums">
                    {club.youthAcademy}/10
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono text-xs text-[#94A3B8] tabular-nums">
                    {club.fanbase}/10
                  </td>
                  <td
                    className={`py-2.5 pl-2 pr-4 text-right font-mono text-xs font-semibold tabular-nums ${
                      club.pressure >= 9
                        ? 'text-[#F87171]'
                        : club.pressure >= 7
                        ? 'text-[#FBBF24]'
                        : 'text-[#94A3B8]'
                    }`}
                  >
                    {club.pressure}/10
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
