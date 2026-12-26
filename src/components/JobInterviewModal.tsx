import { useMemo, useState } from 'react';
import { X, Check, AlertCircle, ArrowRight } from 'lucide-react';
import {
  BoardObjective,
  ClubJobProfile,
  PitchStyle,
  evaluateBoardContract,
  evaluateInterviewPitch,
  getManagerTierLabel,
} from '../game/career';
import { COUNTRY_META } from '../game/leagues';
import { formatCompactEuro } from '../game/valuation';
import { GameState } from '../game/types';

interface JobInterviewModalProps {
  profile: ClubJobProfile;
  state: GameState;
  onClose: () => void;
  onHired: (params: {
    clubId: string;
    country: ClubJobProfile['country'];
    division: ClubJobProfile['division'];
    agreedBudget: number;
    objective: BoardObjective;
  }) => void;
  onRejected: (clubId: string, reason: string) => void;
}

type LogLine = { speaker: string; text: string; tone: 'neutral' | 'good' | 'warn' | 'bad' };

export function JobInterviewModal({
  profile,
  state,
  onClose,
  onHired,
  onRejected,
}: JobInterviewModalProps) {
  const [phase, setPhase] = useState<'interview' | 'terms' | 'closed'>('interview');
  const [pitch, setPitch] = useState<PitchStyle>(() => {
    if (profile.isRelegating) return 'salvacion';
    if (profile.division === 2) return 'ascenso';
    if (profile.isTitleRace || profile.historyScore >= 84) return 'titulo';
    return 'cantera';
  });

  const [extraBudgetPct, setExtraBudgetPct] = useState<number>(10);
  const [objective, setObjective] = useState<BoardObjective>(
    profile.isTitleRace || profile.division === 2
      ? 'Pelear título / ascenso'
      : 'Clasificar a copa'
  );
  const [patience, setPatience] = useState(3);
  const [lastCounter, setLastCounter] = useState<{
    extraPct: number;
    objective: BoardObjective;
  } | null>(null);

  const [logs, setLogs] = useState<LogLine[]>([
    {
      speaker: `Directiva de ${profile.clubName}`,
      text: `Evaluamos tu trayectoria antes de concederte el banquillo. Exigencia estimada: ${profile.requiredScore}/99 vs tu perfil de DT ${profile.managerScore}/99.`,
      tone: 'neutral',
    },
  ]);

  const totalMatches = state.careerWins + state.careerDraws + state.careerLosses;
  const winRate = totalMatches > 0 ? Math.round((state.careerWins / totalMatches) * 100) : 0;
  const tierLabel = useMemo(
    () => getManagerTierLabel(state.managerReputation, state.trophies),
    [state.managerReputation, state.trophies]
  );

  const diffTone =
    profile.difficulty === 'Casi imposible' || profile.difficulty === 'Muy difícil'
      ? 'text-[#F87171]'
      : profile.difficulty === 'Difícil'
      ? 'text-[#FBBF24]'
      : profile.difficulty === 'Media'
      ? 'text-[#E2E8F0]'
      : 'text-[#34D399]';

  const pitchOptions: Array<{ id: PitchStyle; label: string; hint: string }> = [
    { id: 'titulo', label: 'Pelear el título', hint: 'Ideal para clubes grandes o en zona alta' },
    { id: 'cantera', label: 'Potenciar jóvenes', hint: 'Ideal para presupuestos ajustados y formación' },
    { id: 'salvacion', label: 'Salvar la categoría', hint: 'Ideal para equipos en zona baja o descenso' },
    { id: 'ascenso', label: 'Plan de ascenso', hint: 'Ideal para clubes de Segunda División' },
  ];

  const handlePresentPitch = () => {
    const res = evaluateInterviewPitch(profile, pitch);
    if (res.status === 'accepted') {
      setLogs((prev) => [
        { speaker: `Directiva de ${profile.clubName}`, text: res.message, tone: 'good' },
        ...prev,
      ]);
      setPhase('terms');
      return;
    }

    setLogs((prev) => [
      { speaker: `Directiva de ${profile.clubName}`, text: res.message, tone: 'bad' },
      ...prev,
    ]);
    setPhase('closed');
    onRejected(profile.clubId, res.message);
  };

  const handleSubmitTerms = () => {
    const res = evaluateBoardContract(profile, extraBudgetPct, objective, patience);
    setPatience(res.patienceLeft);

    if (res.status === 'accepted') {
      onHired({
        clubId: profile.clubId,
        country: profile.country,
        division: profile.division,
        agreedBudget: res.agreedBudget,
        objective,
      });
      return;
    }

    if (res.status === 'counter') {
      setLastCounter({
        extraPct: res.counterExtraPct ?? 0,
        objective: res.counterObjective || objective,
      });
      setLogs((prev) => [
        { speaker: `Presidente de ${profile.clubName}`, text: res.message, tone: 'warn' },
        ...prev,
      ]);
      return;
    }

    setLogs((prev) => [
      { speaker: `Directiva de ${profile.clubName}`, text: res.message, tone: 'bad' },
      ...prev,
    ]);
    setPhase('closed');
    onRejected(profile.clubId, res.message);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Entrevista para dirigir a ${profile.clubName}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[#243447] bg-[#0F1722] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#1E2B3A] px-6 py-4">
          <div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h2 className="font-display text-3xl font-bold text-[#F0F4F8]">
                {profile.clubName}
              </h2>
              <span className="font-mono text-xs text-[#94A3B8]">
                {COUNTRY_META[profile.country].name} · {profile.leagueName} ({profile.division}ª Div.)
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#8B9CB0]">
              {profile.statusLabel} · Media {profile.clubOverall} · Fama / historia {profile.historyScore}/99 · Presupuesto base {formatCompactEuro(profile.budget)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar entrevista"
            className="rounded-lg p-1.5 text-[#7C8EA3] hover:bg-[#1A2533] hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Phase Bar */}
        <div className="flex items-center gap-4 border-b border-[#1E2B3A] bg-[#0B1117] px-6 py-2.5 text-xs font-medium">
          <span className={phase === 'interview' ? 'text-[#34D399]' : 'text-[#7C8EA3]'}>
            1. Entrevista con la directiva
            {phase === 'terms' && ' (Aprobada)'}
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-[#475569]" />
          <span className={phase === 'terms' ? 'text-[#34D399]' : 'text-[#64748B]'}>
            2. Presupuesto y objetivos
          </span>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Face-to-Face Comparison */}
          <div className="grid grid-cols-1 gap-4 rounded-lg border border-[#1E2B3A] bg-[#111923] p-4 sm:grid-cols-3">
            <div>
              <div className="text-[11px] text-[#7C8EA3]">Dificultad del cargo</div>
              <div className={`mt-0.5 font-display text-2xl font-bold ${diffTone}`}>
                {profile.difficulty}
              </div>
              <div className="text-[11px] text-[#64748B] font-mono tabular-nums">
                Aprobación base ~{profile.interviewChance}%
              </div>
            </div>

            <div>
              <div className="text-[11px] text-[#7C8EA3]">Tu reputación y logros</div>
              <div className="mt-0.5 font-mono text-lg font-semibold text-[#34D399] tabular-nums">
                {profile.managerScore} / 99
              </div>
              <div className="text-[11px] text-[#94A3B8] truncate">{tierLabel}</div>
            </div>

            <div>
              <div className="text-[11px] text-[#7C8EA3]">Tu balance como DT</div>
              <div className="mt-0.5 font-mono text-sm font-semibold text-[#F0F4F8] tabular-nums">
                {state.careerWins}V · {state.careerDraws}E · {state.careerLosses}D ({winRate}%)
              </div>
              <div className="text-[11px] text-[#64748B] tabular-nums">
                {state.trophies} títulos · {state.careerPromotions} ascensos · Racha:{' '}
                {state.recentForm.length > 0 ? state.recentForm.join(' ') : '—'}
              </div>
            </div>
          </div>

          {phase === 'interview' && (
            <>
              {/* CLUBS_DB Coach Requirements Checklist */}
              {profile.compatibility && (
                <div className="space-y-2.5 rounded-lg border border-[#1E2B3A] bg-[#111923] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#CBD5E1]">
                      Requisitos de {profile.clubName} para ser DT
                      {profile.isSleepingGiant && (
                        <span className="ml-2 text-[#FBBF24] font-normal">
                          · {profile.statusTag} (presión {profile.pressure}/10)
                        </span>
                      )}
                    </span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        profile.compatibility.meetsAll ? 'text-[#34D399]' : 'text-[#F87171]'
                      }`}
                    >
                      Compatibilidad: {profile.compatibility.percent}%
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                    {profile.compatibility.checks.map((chk) => (
                      <div
                        key={chk.label}
                        className="rounded-lg border border-[#1E2B3A] bg-[#0B1117] px-2.5 py-2 text-[11px]"
                      >
                        <div className="flex items-center justify-between text-[#7C8EA3]">
                          <span className="truncate">{chk.label}</span>
                          {chk.ok ? (
                            <Check className="h-3.5 w-3.5 shrink-0 text-[#34D399]" />
                          ) : (
                            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-[#F87171]" />
                          )}
                        </div>
                        <div className="mt-1 font-mono tabular-nums">
                          <span className={chk.ok ? 'text-[#34D399]' : 'text-[#F87171]'}>
                            {chk.current}
                          </span>
                          <span className="text-[#64748B]"> / {chk.required}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Realistic Factor Breakdown */}
              <div className="space-y-1.5 rounded-lg border border-[#1E2B3A] bg-[#111923] p-4 text-xs">
                <div className="font-medium text-[#CBD5E1] mb-2">
                  Qué pesa en la decisión de la directiva
                </div>
                {profile.factors.map((f, idx) => (
                  <div
                    key={idx}
                    className={`flex items-start gap-2 ${f.positive ? 'text-[#A7F3D0]' : 'text-[#FCA5A5]'}`}
                  >
                    {f.positive ? (
                      <Check className="h-3.5 w-3.5 mt-0.5 shrink-0 text-[#34D399]" />
                    ) : (
                      <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0 text-[#F87171]" />
                    )}
                    <span>{f.text}</span>
                  </div>
                ))}
              </div>

              {/* Project Pitch Selection */}
              <div className="space-y-3 rounded-lg border border-[#1E2B3A] bg-[#111923] p-4">
                <div className="text-xs font-medium text-[#CBD5E1]">
                  Elige tu enfoque en la entrevista
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {pitchOptions.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPitch(opt.id)}
                      className={`rounded-lg border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                        pitch === opt.id
                          ? 'border-[#10B981] bg-[#10B981]/12 text-[#F0F4F8]'
                          : 'border-[#1E2B3A] bg-[#0B1117] text-[#94A3B8] hover:border-[#334155]'
                      }`}
                    >
                      <div className="text-sm font-medium">{opt.label}</div>
                      <div className="text-[11px] text-[#7C8EA3] mt-0.5">{opt.hint}</div>
                    </button>
                  ))}
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={handlePresentPitch}
                    className="rounded-lg bg-[#10B981] px-5 py-2 text-sm font-semibold text-[#062118] hover:bg-[#34D399] transition-colors cursor-pointer"
                  >
                    Presentar proyecto a la directiva
                  </button>
                </div>
              </div>
            </>
          )}

          {phase === 'terms' && (
            <div className="space-y-4 rounded-lg border border-[#1E2B3A] bg-[#111923] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
                <span>Negocia tus condiciones de llegada a {profile.clubName}</span>
                <span className="font-mono text-[#FBBF24]">Paciencia directiva: {patience}/3</span>
              </div>

              <div>
                <div className="text-xs font-medium text-[#CBD5E1] mb-2">
                  Presupuesto extra de fichajes solicitado
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[0, 10, 20, 35].map((pct) => {
                    const projected = Math.round((profile.budget * (1 + pct / 100)) / 250_000) * 250_000;
                    return (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setExtraBudgetPct(pct)}
                        className={`rounded-lg border px-2 py-2 text-center transition-colors cursor-pointer ${
                          extraBudgetPct === pct
                            ? 'border-[#10B981] bg-[#10B981]/12 text-[#34D399]'
                            : 'border-[#1E2B3A] bg-[#0B1117] text-[#94A3B8]'
                        }`}
                      >
                        <div className="font-mono text-sm font-semibold">+{pct}%</div>
                        <div className="font-mono text-[10px] text-[#7C8EA3] tabular-nums">
                          {formatCompactEuro(projected)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-medium text-[#CBD5E1] mb-2">
                  Objetivo deportivo que prometes
                </div>
                <select
                  aria-label="Objetivo prometido"
                  value={objective}
                  onChange={(e) => setObjective(e.target.value as BoardObjective)}
                  className="w-full rounded-lg border border-[#1E2B3A] bg-[#0B1117] px-3 py-2 text-sm text-[#F0F4F8] cursor-pointer"
                >
                  <option value="Mitad de tabla">Mitad de tabla (menos exigencia)</option>
                  <option value="Clasificar a copa">Clasificar a copa (equilibrado)</option>
                  <option value="Pelear título / ascenso">Pelear título / ascenso (respalda más presupuesto)</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                {lastCounter && (
                  <button
                    type="button"
                    onClick={() => {
                      setExtraBudgetPct(lastCounter.extraPct);
                      setObjective(lastCounter.objective);
                    }}
                    className="rounded-lg border border-[#F59E0B]/50 px-3 py-2 text-xs font-medium text-[#FBBF24] hover:bg-[#F59E0B]/10 transition-colors cursor-pointer"
                  >
                    Aceptar contraoferta (+{lastCounter.extraPct}%)
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSubmitTerms}
                  className="rounded-lg bg-[#10B981] px-5 py-2 text-sm font-semibold text-[#062118] hover:bg-[#34D399] transition-colors cursor-pointer"
                >
                  Firmar condiciones
                </button>
              </div>
            </div>
          )}

          {/* Negotiation Log */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-[#7C8EA3]">Acta de la reunión</div>
            <div className="space-y-1.5 rounded-lg border border-[#1E2B3A] bg-[#0B1117] p-3">
              {logs.map((line, i) => (
                <div
                  key={i}
                  className={`text-xs leading-relaxed ${
                    line.tone === 'good'
                      ? 'text-[#34D399]'
                      : line.tone === 'warn'
                      ? 'text-[#FBBF24]'
                      : line.tone === 'bad'
                      ? 'text-[#F87171]'
                      : 'text-[#CBD5E1]'
                  }`}
                >
                  <strong className="font-semibold">{line.speaker}:</strong> {line.text}
                </div>
              ))}
            </div>
          </div>

          {phase === 'closed' && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-[#28384B] px-4 py-2 text-xs font-medium text-[#E2E8F0] hover:text-white cursor-pointer"
              >
                Cerrar entrevista
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
