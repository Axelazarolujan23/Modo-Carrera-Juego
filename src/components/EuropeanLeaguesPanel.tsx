import { useState } from 'react';
import { Trophy } from 'lucide-react';
import {
  DEFAULT_EPS_COUNTRIES,
  EUROPEAN_COUNTRIES,
  EURO_COUNTRY_META,
  EuroLeagueRow,
  PromotionPlayoffResult,
  UefaQuotaModifiers,
  getEuroLeague,
  getEuropeanQualificationSpot,
  getUefaBaseQuotas,
  simulatePromotionPlayoff,
} from '../game/europeanLeagues';
import { DivisionLevel, EuropeanCountry } from '../game/types';

interface EuropeanLeaguesPanelProps {
  europeanStandings: Record<string, EuroLeagueRow[]>;
  epsCountries: EuropeanCountry[];
  season: number;
}

function formatEurMillions(amount: number): string {
  const m = amount / 1_000_000;
  return `${m >= 100 ? Math.round(m) : m.toFixed(1).replace('.', ',')} M €`;
}

export function EuropeanLeaguesPanel({
  europeanStandings,
  epsCountries,
  season,
}: EuropeanLeaguesPanelProps) {
  const [country, setCountry] = useState<EuropeanCountry>('ES');
  const [division, setDivision] = useState<DivisionLevel>(1);
  const [cupShift, setCupShift] = useState(true);
  const [epsOverride, setEpsOverride] = useState<boolean | null>(null);
  const [titleHolderExtra, setTitleHolderExtra] = useState(false);
  const [playoffResult, setPlayoffResult] = useState<PromotionPlayoffResult | null>(null);

  const league = getEuroLeague(country, division);
  const rows = europeanStandings[league.id] || [];
  const baseQuotas = getUefaBaseQuotas(country);
  const isDefaultEps = (epsCountries.length > 0 ? epsCountries : DEFAULT_EPS_COUNTRIES).includes(country);
  const epsActive = epsOverride !== null ? epsOverride : isDefaultEps;

  const mods: UefaQuotaModifiers = {
    cupShift,
    epsBonus: epsActive,
    titleHolderExtra,
  };

  const uclDirectEnd = baseQuotas.uclDirect + (epsActive ? 1 : 0);
  const uclPrevEnd = uclDirectEnd + baseQuotas.uclQualifying;
  const uelDirectEnd = uclPrevEnd + baseQuotas.uelDirect + (cupShift ? 1 : 0);
  const uelPrevEnd = uelDirectEnd + baseQuotas.uelQualifying;
  const ueclEnd = uelPrevEnd + baseQuotas.ueclPlayoff;

  const totalEuropeTeams = ueclEnd + (titleHolderExtra ? 1 : 0);

  return (
    <div className="space-y-5">
      {/* Country & Division Selectors */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-[#1E2B3A] bg-[#111923] p-1">
          {EUROPEAN_COUNTRIES.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => {
                setCountry(code);
                setEpsOverride(null);
                setPlayoffResult(null);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                country === code
                  ? 'bg-[#1D2B3A] text-[#F0F4F8]'
                  : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
              }`}
            >
              {EURO_COUNTRY_META[code].name}
              <span className="ml-1 font-mono text-[10px] text-[#64748B]">
                {EURO_COUNTRY_META[code].uefaRank}º
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#1E2B3A] bg-[#111923] p-1 shrink-0">
          {([1, 2] as const).map((div) => (
            <button
              key={div}
              type="button"
              onClick={() => {
                setDivision(div);
                setPlayoffResult(null);
              }}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                division === div
                  ? 'bg-[#3B82F6]/20 text-[#60A5FA]'
                  : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
              }`}
            >
              {div === 1 ? '1ª División' : '2ª División'}
            </button>
          ))}
        </div>
      </div>

      {/* League Header */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm text-[#94A3B8]">
        <div>
          <strong className="font-display text-2xl font-bold text-[#F0F4F8] mr-2">
            {league.countryName} · {league.name}
          </strong>
          <span className="text-xs text-[#7C8EA3] tabular-nums">
            Ranking UEFA <strong className="font-mono text-[#E2E8F0]">{league.uefaRank}.º</strong> · {league.clubs.length} equipos · Copa: {league.cupName} · Temporada {season}
          </span>
        </div>
        {division === 1 && (
          <span className="font-mono text-xs text-[#60A5FA] tabular-nums">
            {totalEuropeTeams} clubes en Europa (con reglas activas)
          </span>
        )}
      </div>

      {/* Interactive UEFA Quota Modifiers & Legend */}
      {division === 1 ? (
        <div className="space-y-2.5 rounded-xl border border-[#1E2B3A] bg-[#0D141D] p-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] tabular-nums">
            <span className="text-[#60A5FA]">
              ■ Champions directo: 1º–{uclDirectEnd}º
            </span>
            {baseQuotas.uclQualifying > 0 && (
              <span className="text-[#93C5FD]">
                ■ UCL 3ª previa: {uclPrevEnd}º
              </span>
            )}
            {uelDirectEnd > uclPrevEnd && (
              <span className="text-[#FB923C]">
                ■ Europa League directo: {uclPrevEnd + 1}º{uelDirectEnd > uclPrevEnd + 1 ? `–${uelDirectEnd}º` : ''}
              </span>
            )}
            {baseQuotas.uelQualifying > 0 && (
              <span className="text-[#FDBA74]">
                ■ UEL 2ª previa: {uelPrevEnd}º
              </span>
            )}
            <span className="text-[#34D399]">
              ■ {baseQuotas.ueclLabel}: {ueclEnd}º
            </span>
            {titleHolderExtra && (
              <span className="text-[#C084FC]">
                ■ UCL (Campeón continental): {ueclEnd + 1}º
              </span>
            )}
            {league.relegCount > 0 && (
              <span className="text-[#F87171]">
                ■ Descenso: últimos {league.relegCount}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-[#1E2B3A] pt-2.5">
            <span className="text-[11px] text-[#7C8EA3] mr-1">Simular corrimientos UEFA:</span>
            <button
              type="button"
              onClick={() => setCupShift((v) => !v)}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                cupShift
                  ? 'border-[#F97316]/50 bg-[#F97316]/15 text-[#FB923C]'
                  : 'border-[#28384B] bg-[#111923] text-[#8B9CB0]'
              }`}
            >
              Copa ({baseQuotas.cupLabel}) ya clasificada {cupShift ? '· Activo' : ''}
            </button>
            <button
              type="button"
              onClick={() => setEpsOverride((prev) => !(prev !== null ? prev : isDefaultEps))}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                epsActive
                  ? 'border-[#3B82F6]/55 bg-[#3B82F6]/15 text-[#60A5FA]'
                  : 'border-[#28384B] bg-[#111923] text-[#8B9CB0]'
              }`}
            >
              Plaza EPS (+1 UCL) {epsActive ? '· Activo' : ''}
            </button>
            <button
              type="button"
              onClick={() => setTitleHolderExtra((v) => !v)}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors ${
                titleHolderExtra
                  ? 'border-[#A855F7]/55 bg-[#A855F7]/15 text-[#C084FC]'
                  : 'border-[#28384B] bg-[#111923] text-[#8B9CB0]'
              }`}
            >
              Campeón UCL/UEL vigente (+1) {titleHolderExtra ? '· Activo' : ''}
            </button>
          </div>

          {league.cupNote && (
            <p className="text-[11px] text-[#64748B]">{league.cupNote}</p>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#8B9CB0] tabular-nums">
          <span className="text-[#34D399]">■ 1º Campeón y 2º Ascenso directo</span>
          <span className="text-[#FBBF24]">■ 3º–6º Play-off / Reducido (semis y final)</span>
          {league.relegCount > 0 && (
            <span className="text-[#F87171]">■ Descenso: últimos {league.relegCount}</span>
          )}
        </div>
      )}

      {/* Standings Table */}
      <div className="overflow-x-auto rounded-xl border border-[#1E2B3A] bg-[#111923]">
        <table className="w-full min-w-[760px] text-left border-collapse">
          <thead>
            <tr className="border-b border-[#1E2B3A] text-xs font-medium text-[#7C8EA3]">
              <th className="py-3 pl-4 pr-2 w-12">#</th>
              <th className="py-3 px-3">Club</th>
              <th className="py-3 px-2 w-36">{division === 1 ? 'Cupo UEFA' : 'Ascenso / Zona'}</th>
              <th className="py-3 px-2 text-right w-14">Med</th>
              <th className="py-3 px-2 text-right w-12">PJ</th>
              <th className="py-3 px-2 text-right w-12">V</th>
              <th className="py-3 px-2 text-right w-12">E</th>
              <th className="py-3 px-2 text-right w-12">D</th>
              <th className="py-3 px-2 text-right w-16">DG</th>
              <th className="py-3 pl-2 pr-4 text-right w-16">Pts</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1A2533]">
            {rows.map((row, idx) => {
              const gd = row.gf - row.ga;
              const spot = getEuropeanQualificationSpot(idx + 1, league, rows.length, mods);
              return (
                <tr key={row.clubId} className={`transition-colors hover:bg-[#172230] ${spot.borderClass}`}>
                  <td className={`py-2.5 pl-4 pr-2 font-mono text-sm tabular-nums ${spot.textClass}`}>
                    {idx + 1}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="text-sm font-medium text-[#E2E8F0]">{row.name}</div>
                    <div className="font-mono text-[10px] text-[#64748B] tabular-nums">
                      Pres. ~{formatEurMillions(row.budgetEur)}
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
                  <td className="py-2.5 pl-2 pr-4 text-right font-mono text-sm font-semibold text-[#F0F4F8] tabular-nums">
                    {row.points}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Reducido / Play-off de Ascenso (3.º–6.º) en 2ª División Europea */}
      {division === 2 && rows.length >= 6 && (
        <div className="rounded-xl border border-[#1E2B3A] bg-[#0D141D] p-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-display text-2xl font-bold text-[#F0F4F8] flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[#FBBF24]" />
                Reducido / Play-off de Ascenso (3.º al 6.º)
              </h3>
              <p className="text-xs text-[#7C8EA3] mt-0.5">
                Ascienden directo <strong className="text-[#34D399]">{rows[0].name}</strong> (campeón) y{' '}
                <strong className="text-[#34D399]">{rows[1].name}</strong> (2.º). Del 3.º al 6.º juegan semifinales y final por el 3.er cupo.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPlayoffResult(simulatePromotionPlayoff(rows))}
              className="rounded-lg bg-[#F59E0B] px-4 py-2 text-xs font-semibold text-[#111923] hover:bg-[#FBBF24] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {playoffResult ? 'Volver a simular Play-off' : 'Simular Play-off (Semis y Final)'}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {/* Semifinal 1 */}
            <div className="rounded-lg border border-[#1E2B3A] bg-[#111923] p-3.5">
              <div className="text-[11px] font-medium text-[#FBBF24] mb-2">Semifinal 1 · 3.º vs 6.º</div>
              <div className="space-y-1.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className={playoffResult?.semi1.winnerName === rows[2].name ? 'font-semibold text-[#34D399]' : 'text-[#E2E8F0]'}>
                    3.º {rows[2].name}
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#F0F4F8]">
                    {playoffResult ? playoffResult.semi1.homeGoals : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={playoffResult?.semi1.winnerName === rows[5].name ? 'font-semibold text-[#34D399]' : 'text-[#E2E8F0]'}>
                    6.º {rows[5].name}
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#F0F4F8]">
                    {playoffResult ? playoffResult.semi1.awayGoals : '—'}
                  </span>
                </div>
              </div>
              {playoffResult && (
                <div className="mt-2 pt-2 border-t border-[#1E2B3A] text-[11px] text-[#7C8EA3]">
                  Clasifica: <strong className="text-[#34D399]">{playoffResult.semi1.winnerName}</strong>
                  {playoffResult.semi1.homeGoals === playoffResult.semi1.awayGoals && ' (pen.)'}
                </div>
              )}
            </div>

            {/* Semifinal 2 */}
            <div className="rounded-lg border border-[#1E2B3A] bg-[#111923] p-3.5">
              <div className="text-[11px] font-medium text-[#FBBF24] mb-2">Semifinal 2 · 4.º vs 5.º</div>
              <div className="space-y-1.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className={playoffResult?.semi2.winnerName === rows[3].name ? 'font-semibold text-[#34D399]' : 'text-[#E2E8F0]'}>
                    4.º {rows[3].name}
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#F0F4F8]">
                    {playoffResult ? playoffResult.semi2.homeGoals : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className={playoffResult?.semi2.winnerName === rows[4].name ? 'font-semibold text-[#34D399]' : 'text-[#E2E8F0]'}>
                    5.º {rows[4].name}
                  </span>
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#F0F4F8]">
                    {playoffResult ? playoffResult.semi2.awayGoals : '—'}
                  </span>
                </div>
              </div>
              {playoffResult && (
                <div className="mt-2 pt-2 border-t border-[#1E2B3A] text-[11px] text-[#7C8EA3]">
                  Clasifica: <strong className="text-[#34D399]">{playoffResult.semi2.winnerName}</strong>
                  {playoffResult.semi2.homeGoals === playoffResult.semi2.awayGoals && ' (pen.)'}
                </div>
              )}
            </div>

            {/* Final */}
            <div className="rounded-lg border border-[#F59E0B]/35 bg-[#111923] p-3.5">
              <div className="text-[11px] font-medium text-[#34D399] mb-2">Final por el ascenso</div>
              {playoffResult ? (
                <>
                  <div className="space-y-1.5 text-sm">
                    <div className="flex items-center justify-between">
                      <span className={playoffResult.final.winnerName === playoffResult.final.homeName ? 'font-semibold text-[#34D399]' : 'text-[#E2E8F0]'}>
                        {playoffResult.final.homeName}
                      </span>
                      <span className="font-mono text-sm font-semibold tabular-nums text-[#F0F4F8]">
                        {playoffResult.final.homeGoals}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className={playoffResult.final.winnerName === playoffResult.final.awayName ? 'font-semibold text-[#34D399]' : 'text-[#E2E8F0]'}>
                        {playoffResult.final.awayName}
                      </span>
                      <span className="font-mono text-sm font-semibold tabular-nums text-[#F0F4F8]">
                        {playoffResult.final.awayGoals}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 pt-2 border-t border-[#1E2B3A] text-[11px] text-[#34D399] font-medium">
                    Asciende: {playoffResult.promotedClub}
                    {playoffResult.final.homeGoals === playoffResult.final.awayGoals && ' (pen.)'}
                  </div>
                </>
              ) : (
                <p className="text-xs text-[#64748B] py-3">
                  Ganador Semi 1 vs Ganador Semi 2. Pulsa «Simular Play-off» para definir el tercer ascendido.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
