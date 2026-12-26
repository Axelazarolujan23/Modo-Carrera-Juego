import { Award, Crown, Star, Trophy } from 'lucide-react';
import {
  BestXIEntry,
  SeasonAwardsRecord,
  TrophyCabinetEntry,
} from '../game/types';

interface AwardsViewProps {
  seasonAwards: SeasonAwardsRecord[];
  trophyCabinet: TrophyCabinetEntry[];
  onPreviewCurrentGala?: () => void;
  currentSeason: number;
}

function BestXICard({
  title,
  subtitle,
  entries,
  accent,
}: {
  title: string;
  subtitle: string;
  entries: BestXIEntry[];
  accent: 'blue' | 'gold';
}) {
  const accentText = accent === 'blue' ? 'text-[#60A5FA]' : 'text-[#FBBF24]';
  const rows: Array<BestXIEntry[]> = [
    entries.filter((e) => e.pos === 'DEL'),
    entries.filter((e) => e.pos === 'MED'),
    entries.filter((e) => e.pos === 'DEF'),
    entries.filter((e) => e.pos === 'POR'),
  ];

  return (
    <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 space-y-4">
      <div>
        <h3 className={`font-display text-2xl font-bold ${accentText}`}>{title}</h3>
        <p className="text-xs text-[#8B9CB0]">{subtitle}</p>
      </div>

      <div
        className="rounded-lg border border-[#1E3B2F] p-4 space-y-3"
        style={{
          background:
            'repeating-linear-gradient(180deg, #0D261D 0px, #0D261D 34px, #0B2119 34px, #0B2119 68px)',
        }}
      >
        {rows.map((line, lineIdx) => (
          <div key={lineIdx} className="flex flex-wrap items-center justify-around gap-2">
            {line.map((p, i) => (
              <div
                key={`${p.name}-${i}`}
                className="flex flex-col items-center text-center min-w-[76px]"
              >
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-full border-2 font-display text-sm font-bold tabular-nums ${
                    p.isUserPlayer
                      ? 'border-[#34D399] bg-[#10B981] text-[#062118]'
                      : accent === 'blue'
                      ? 'border-[#60A5FA] bg-[#0F1B2D] text-[#E0F2FE]'
                      : 'border-[#FBBF24] bg-[#1B170E] text-[#FEF3C7]'
                  }`}
                >
                  {p.overall}
                </div>
                <span className="mt-1 max-w-[96px] truncate rounded bg-[#091218]/90 px-1.5 py-0.5 text-[10px] font-medium text-[#F0F4F8]">
                  {p.name.split(' ').slice(-1)[0]}
                </span>
                <span className="max-w-[96px] truncate text-[9px] text-[#A3B3C6]">
                  {p.club}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function AwardsView({
  seasonAwards,
  trophyCabinet,
  onPreviewCurrentGala,
  currentSeason,
}: AwardsViewProps) {
  const latest = seasonAwards[0] || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-xl border border-[#1E2B3A] bg-[#111923] p-5">
        <div>
          <h2 className="font-display text-3xl font-bold text-[#F0F4F8]">
            Premios anuales y vitrina del entrenador
          </h2>
          <p className="text-xs text-[#8B9CB0]">
            Balón de Oro, The Best, Rey de América, Bota de Oro, Mejor XI de Europa y de Sudamérica al cierre de cada temporada.
          </p>
        </div>

        {onPreviewCurrentGala && (
          <button
            type="button"
            onClick={onPreviewCurrentGala}
            className="inline-flex items-center gap-2 rounded-lg border border-[#F59E0B]/55 bg-[#F59E0B]/15 px-4 py-2 text-xs font-semibold text-[#FBBF24] hover:bg-[#F59E0B]/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trophy className="h-3.5 w-3.5" />
            Proyección Gala T{currentSeason}
          </button>
        )}
      </div>

      {/* Latest Gala */}
      {latest ? (
        <div className="space-y-5">
          <div className="flex items-center justify-between border-b border-[#1E2B3A] pb-2">
            <h3 className="font-display text-2xl font-bold text-[#F0F4F8]">
              Gala de Premios · Temporada {latest.season}
            </h3>
            <span className="font-mono text-xs text-[#8B9CB0]">
              Tu club: {latest.userClubName} ({latest.userRank}º)
            </span>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-xl border border-[#F59E0B]/40 bg-[#111923] p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#FBBF24]">
                <Crown className="h-4 w-4" />
                Balón de Oro
              </div>
              <div className="font-display text-2xl font-bold text-[#F0F4F8] leading-tight">
                {latest.ballonDor.name}
              </div>
              <div className="text-xs text-[#94A3B8]">
                {latest.ballonDor.club} · Med {latest.ballonDor.rating}
              </div>
              <div className="text-[11px] font-mono text-[#7C8EA3]">{latest.ballonDor.statLabel}</div>
            </div>

            <div className="rounded-xl border border-[#3B82F6]/40 bg-[#111923] p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#60A5FA]">
                <Star className="h-4 w-4" />
                The Best (FIFA)
              </div>
              <div className="font-display text-2xl font-bold text-[#F0F4F8] leading-tight">
                {latest.theBest.name}
              </div>
              <div className="text-xs text-[#94A3B8]">
                {latest.theBest.club} · Med {latest.theBest.rating}
              </div>
              <div className="text-[11px] text-[#7C8EA3]">{latest.theBest.statLabel}</div>
            </div>

            <div className="rounded-xl border border-[#10B981]/40 bg-[#111923] p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#34D399]">
                <Trophy className="h-4 w-4" />
                Rey de América
              </div>
              <div className="font-display text-2xl font-bold text-[#F0F4F8] leading-tight">
                {latest.reyDeAmerica.name}
              </div>
              <div className="text-xs text-[#94A3B8]">
                {latest.reyDeAmerica.club}
                {latest.reyDeAmerica.isUserPlayer ? ' · ¡Tu jugador!' : ''}
              </div>
              <div className="text-[11px] font-mono text-[#7C8EA3]">{latest.reyDeAmerica.statLabel}</div>
            </div>

            <div className="rounded-xl border border-[#28384B] bg-[#111923] p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#E2E8F0]">
                <Award className="h-4 w-4 text-[#FBBF24]" />
                Bota de Oro
              </div>
              <div className="font-display text-2xl font-bold text-[#F0F4F8] leading-tight">
                {latest.goldenBoot.name}
              </div>
              <div className="text-xs text-[#94A3B8]">{latest.goldenBoot.club}</div>
              <div className="text-[11px] font-mono text-[#34D399]">{latest.goldenBoot.statLabel}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <BestXICard
              title="Mejor Equipo de Europa del Año"
              subtitle={`Temporada ${latest.season} · XI ideal UEFA (4-3-3)`}
              entries={latest.bestXI_EU}
              accent="blue"
            />
            <BestXICard
              title="Mejor Equipo de Sudamérica del Año"
              subtitle={`Temporada ${latest.season} · XI ideal CONMEBOL (4-3-3)`}
              entries={latest.bestXI_SA}
              accent="gold"
            />
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-10 text-center space-y-2">
          <Trophy className="h-8 w-8 text-[#FBBF24] mx-auto opacity-80" />
          <p className="text-sm text-[#CBD5E1]">
            Los premios anuales se entregan automáticamente al terminar la temporada.
          </p>
          <p className="text-xs text-[#7C8EA3]">
            También puedes pulsar «Proyección Gala T{currentSeason}» arriba para ver cómo van las votaciones.
          </p>
        </div>
      )}

      {/* Trophy Cabinet */}
      <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 space-y-3">
        <h3 className="font-display text-2xl font-bold text-[#F0F4F8]">
          Vitrina de trofeos del entrenador ({trophyCabinet.length})
        </h3>
        {trophyCabinet.length === 0 ? (
          <p className="text-xs text-[#7C8EA3]">
            Aún no has levantado un título o premio individual en tu carrera.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {trophyCabinet.map((tr) => (
              <div
                key={tr.id}
                className="flex items-center gap-3 rounded-lg border border-[#1E2B3A] bg-[#0D141D] p-3.5"
              >
                <Trophy
                  className={`h-5 w-5 shrink-0 ${
                    tr.kind === 'premio' ? 'text-[#34D399]' : 'text-[#FBBF24]'
                  }`}
                />
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-[#F0F4F8]">{tr.title}</div>
                  <div className="font-mono text-[11px] text-[#7C8EA3]">
                    Temporada {tr.season} · {tr.clubName}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Historical Champions Table */}
      {seasonAwards.length > 0 && (
        <div className="space-y-3">
          <h3 className="font-display text-2xl font-bold text-[#F0F4F8]">
            Historial de campeones por temporada
          </h3>
          <div className="overflow-x-auto rounded-xl border border-[#1E2B3A] bg-[#111923]">
            <table className="w-full min-w-[740px] text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#1E2B3A] text-[#7C8EA3]">
                  <th className="py-3 pl-4 pr-2">Temp.</th>
                  <th className="py-3 px-2">Liga local</th>
                  <th className="py-3 px-2">Libertadores</th>
                  <th className="py-3 px-2">Sudamericana</th>
                  <th className="py-3 px-2">Champions</th>
                  <th className="py-3 px-2">Balón de Oro</th>
                  <th className="py-3 pl-2 pr-4">Rey de América</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2533]">
                {seasonAwards.map((rec) => (
                  <tr key={rec.season} className="hover:bg-[#172230]">
                    <td className="py-2.5 pl-4 pr-2 font-mono font-semibold text-[#F0F4F8]">T{rec.season}</td>
                    <td className="py-2.5 px-2 text-[#CBD5E1]">{rec.leagueChampion}</td>
                    <td className="py-2.5 px-2 text-[#FBBF24]">{rec.libertadoresChampion}</td>
                    <td className="py-2.5 px-2 text-[#38BDF8]">{rec.sudamericanaChampion}</td>
                    <td className="py-2.5 px-2 text-[#60A5FA]">{rec.championsChampion}</td>
                    <td className="py-2.5 px-2 text-[#E2E8F0]">{rec.ballonDor.name}</td>
                    <td className="py-2.5 pl-2 pr-4 text-[#34D399]">{rec.reyDeAmerica.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
