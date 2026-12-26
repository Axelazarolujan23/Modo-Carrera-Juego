import { Trophy } from 'lucide-react';

export interface BracketMatch {
  id: string;
  homeName: string;
  awayName: string;
  homeScore?: number | string;
  awayScore?: number | string;
  winner?: 'home' | 'away';
  note?: string;
}

interface KnockoutBracketProps {
  title: string;
  accent?: 'gold' | 'sky' | 'blue' | 'emerald';
  r16: BracketMatch[];
  qf: BracketMatch[];
  sf: BracketMatch[];
  finalMatch: BracketMatch | null;
  championName?: string;
  userClubName?: string;
}

function MatchNode({
  match,
  accentClass,
  userClubName,
}: {
  match: BracketMatch;
  accentClass: string;
  userClubName?: string;
}) {
  const isUserHome = userClubName && match.homeName === userClubName;
  const isUserAway = userClubName && match.awayName === userClubName;

  return (
    <div className="rounded-lg border border-[#1E2B3A] bg-[#111923] overflow-hidden text-xs shadow-sm min-w-[180px]">
      <div
        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-[#1A2533] ${
          match.winner === 'home' ? 'bg-white/[0.03]' : ''
        }`}
      >
        <span
          className={`truncate ${
            match.winner === 'home'
              ? `${accentClass} font-semibold`
              : isUserHome
              ? 'text-[#34D399] font-medium'
              : 'text-[#CBD5E1]'
          }`}
        >
          {match.homeName}
        </span>
        <span className="font-mono font-semibold text-[#F0F4F8] tabular-nums shrink-0">
          {match.homeScore ?? '—'}
        </span>
      </div>
      <div
        className={`flex items-center justify-between gap-2 px-2.5 py-1.5 ${
          match.winner === 'away' ? 'bg-white/[0.03]' : ''
        }`}
      >
        <span
          className={`truncate ${
            match.winner === 'away'
              ? `${accentClass} font-semibold`
              : isUserAway
              ? 'text-[#34D399] font-medium'
              : 'text-[#CBD5E1]'
          }`}
        >
          {match.awayName}
        </span>
        <span className="font-mono font-semibold text-[#F0F4F8] tabular-nums shrink-0">
          {match.awayScore ?? '—'}
        </span>
      </div>
      {match.note && (
        <div className="border-t border-[#1A2533] bg-[#0D141D] px-2.5 py-1 text-[10px] font-mono text-[#7C8EA3] truncate">
          {match.note}
        </div>
      )}
    </div>
  );
}

export function KnockoutBracket({
  title,
  accent = 'gold',
  r16,
  qf,
  sf,
  finalMatch,
  championName,
  userClubName,
}: KnockoutBracketProps) {
  const accentText =
    accent === 'sky'
      ? 'text-[#38BDF8]'
      : accent === 'blue'
      ? 'text-[#60A5FA]'
      : accent === 'emerald'
      ? 'text-[#34D399]'
      : 'text-[#FBBF24]';
  const champBorder =
    accent === 'sky'
      ? 'border-[#0EA5E9]/50 bg-[#0EA5E9]/10'
      : accent === 'blue'
      ? 'border-[#3B82F6]/50 bg-[#3B82F6]/10'
      : accent === 'emerald'
      ? 'border-[#10B981]/50 bg-[#10B981]/10'
      : 'border-[#F59E0B]/50 bg-[#F59E0B]/10';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-xl font-bold text-[#F0F4F8]">{title}</h3>
        <span className="text-[11px] text-[#7C8EA3]">Cuadro visual de eliminación directa</span>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="grid grid-cols-[200px_200px_200px_210px] gap-6 min-w-[880px] items-stretch">
          {/* Octavos */}
          <div className="flex flex-col">
            <div className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-[#7C8EA3]">
              Octavos de final
            </div>
            <div className="flex flex-1 flex-col justify-around gap-3">
              {r16.length === 0 ? (
                <div className="text-xs text-[#64748B]">Pendiente de definir</div>
              ) : (
                r16.map((m) => (
                  <MatchNode key={m.id} match={m} accentClass={accentText} userClubName={userClubName} />
                ))
              )}
            </div>
          </div>

          {/* Cuartos */}
          <div className="flex flex-col">
            <div className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-[#7C8EA3]">
              Cuartos de final
            </div>
            <div className="flex flex-1 flex-col justify-around gap-6">
              {qf.length === 0 ? (
                <div className="text-xs text-[#64748B]">Por jugar</div>
              ) : (
                qf.map((m) => (
                  <MatchNode key={m.id} match={m} accentClass={accentText} userClubName={userClubName} />
                ))
              )}
            </div>
          </div>

          {/* Semifinales */}
          <div className="flex flex-col">
            <div className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-[#7C8EA3]">
              Semifinales
            </div>
            <div className="flex flex-1 flex-col justify-around gap-10">
              {sf.length === 0 ? (
                <div className="text-xs text-[#64748B]">Por jugar</div>
              ) : (
                sf.map((m) => (
                  <MatchNode key={m.id} match={m} accentClass={accentText} userClubName={userClubName} />
                ))
              )}
            </div>
          </div>

          {/* Final & Campeón */}
          <div className="flex flex-col justify-center gap-4">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#7C8EA3]">
              Gran Final
            </div>
            {finalMatch ? (
              <MatchNode match={finalMatch} accentClass={accentText} userClubName={userClubName} />
            ) : (
              <div className="rounded-lg border border-dashed border-[#28384B] p-4 text-center text-xs text-[#64748B]">
                Final por definir
              </div>
            )}

            {championName && (
              <div className={`rounded-xl border p-4 text-center space-y-1 ${champBorder}`}>
                <Trophy className={`h-6 w-6 mx-auto ${accentText}`} />
                <div className="text-[10px] uppercase tracking-wider text-[#94A3B8]">
                  Campeón
                </div>
                <div className={`font-display text-2xl font-bold leading-tight ${accentText}`}>
                  {championName}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
