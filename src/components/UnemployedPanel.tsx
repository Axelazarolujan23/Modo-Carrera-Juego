import { Briefcase, CalendarClock, Globe2, TrendingUp, Award, DollarSign, Shield } from 'lucide-react';
import { CoachApproach, JobOffer } from '../game/types';
import { formatCompactEuro } from '../game/valuation';
import { formatShortDateEs } from '../game/calendar';
import { getClubLogoUrl } from '../game/soccerWikiIndex';

interface UnemployedPanelProps {
  formerClubName?: string;
  currentDate: string;
  reputation: number;
  trophies: number;
  jobOffers: JobOffer[];
  coachApproaches: CoachApproach[];
  onAdvanceDays: (days: number) => void;
  onAcceptOffer: (offer: JobOffer) => void;
  onRespondApproach: (approachId: string, action: 'contactar' | 'representante' | 'esperar' | 'rechazar') => void;
  onGoToNationalTeams: () => void;
}

const MOTIVE_META = {
  plata: { label: 'Por dinero', icon: DollarSign, cls: 'bg-[#F59E0B]/15 text-[#FCD34D] border-[#F59E0B]/40' },
  proyecto: { label: 'Por proyecto', icon: TrendingUp, cls: 'bg-[#3B82F6]/15 text-[#93C5FD] border-[#3B82F6]/40' },
  prestigio: { label: 'Por prestigio', icon: Award, cls: 'bg-[#A855F7]/15 text-[#D8B4FE] border-[#A855F7]/40' },
};

export function UnemployedPanel({
  formerClubName,
  currentDate,
  reputation,
  trophies,
  jobOffers,
  coachApproaches,
  onAdvanceDays,
  onAcceptOffer,
  onRespondApproach,
  onGoToNationalTeams,
}: UnemployedPanelProps) {
  const activeApproaches = coachApproaches.filter((a) => a.status !== 'rechazado');

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="rounded-xl border border-[#EF4444]/40 bg-gradient-to-br from-[#231215] via-[#131922] to-[#0B1117] p-6 md:p-8 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#EF4444]/40 bg-[#EF4444]/15 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-[#FCA5A5]">
              <Briefcase className="h-3.5 w-3.5" />
              Sin trabajo · Agente libre de banquillo
            </span>
            <h1 className="font-display text-4xl font-bold text-[#F0F4F8]">
              {formerClubName
                ? `Ya no diriges a ${formerClubName}`
                : 'Actualmente no diriges ningún club'}
            </h1>
            <p className="text-sm text-[#94A3B8] max-w-2xl">
              Avanza el tiempo en el calendario para escuchar ofertas y sondeos de otros clubes o selecciones nacionales. Reputación actual: <strong className="text-[#34D399]">{Math.round(reputation)}</strong> · Títulos: <strong className="text-[#F0F4F8]">{trophies}</strong>.
            </p>
          </div>
          <div className="font-mono text-xs text-[#CBD5E1] bg-[#0B1117]/80 border border-[#243447] rounded-lg px-3 py-2">
            {formatShortDateEs(currentDate)}
          </div>
        </div>

        {/* Advance Time Controls */}
        <div className="flex flex-wrap items-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => onAdvanceDays(7)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#062118] hover:bg-[#34D399] cursor-pointer"
          >
            <CalendarClock className="h-4 w-4" />
            Avanzar +7 días
          </button>
          <button
            type="button"
            onClick={() => onAdvanceDays(14)}
            className="rounded-lg border border-[#243447] bg-[#111923] px-4 py-2 text-xs font-medium text-[#E2E8F0] hover:border-[#10B981]/60 cursor-pointer"
          >
            Avanzar +14 días
          </button>
          <button
            type="button"
            onClick={() => onAdvanceDays(30)}
            className="rounded-lg border border-[#243447] bg-[#111923] px-4 py-2 text-xs font-medium text-[#E2E8F0] hover:border-[#10B981]/60 cursor-pointer"
          >
            Avanzar +30 días
          </button>
          <button
            type="button"
            onClick={onGoToNationalTeams}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#3B82F6]/40 bg-[#3B82F6]/10 px-4 py-2 text-xs font-medium text-[#93C5FD] hover:bg-[#3B82F6]/20 cursor-pointer"
          >
            <Globe2 className="h-4 w-4" />
            Ver Selecciones
          </button>
        </div>
      </div>

      {/* Sondeos y tentaciones */}
      {activeApproaches.length > 0 && (
        <section className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 space-y-3">
          <h2 className="font-display text-2xl font-bold text-[#F0F4F8]">
            Sondeos recibidos ({activeApproaches.length})
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {activeApproaches.map((a) => {
              const meta = MOTIVE_META[a.motive];
              const Icon = meta.icon;
              return (
                <div key={a.id} className="rounded-lg border border-[#243447] bg-[#0B1117] p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm text-[#F0F4F8]">{a.targetName}</div>
                      <div className="text-[11px] text-[#7C8EA3]">
                        {a.targetKind === 'seleccion' ? 'Selección Nacional' : `${a.country} · ${a.division}ª Div.`} · Med {a.overall} · {a.roundsLeft} rondas
                      </div>
                    </div>
                    <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold ${meta.cls}`}>
                      <Icon className="h-3 w-3" /> {meta.label}
                    </span>
                  </div>
                  <p className="text-xs text-[#CBD5E1]">{a.motiveDetail}</p>
                  {a.improvedOffer && (
                    <div className="text-[11px] text-[#34D399] font-medium">{a.improvedOffer}</div>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onRespondApproach(a.id, 'contactar')}
                      className="rounded-md bg-[#10B981] px-3 py-1.5 text-[11px] font-semibold text-[#062118] hover:bg-[#34D399] cursor-pointer"
                    >
                      Iniciar contactos
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespondApproach(a.id, 'representante')}
                      className="rounded-md border border-[#3B82F6]/45 bg-[#3B82F6]/10 px-2.5 py-1.5 text-[11px] font-medium text-[#93C5FD] hover:bg-[#3B82F6]/20 cursor-pointer"
                    >
                      Mandar representante
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespondApproach(a.id, 'esperar')}
                      className="rounded-md border border-[#243447] px-2.5 py-1.5 text-[11px] text-[#CBD5E1] hover:text-white cursor-pointer"
                    >
                      Esperar
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespondApproach(a.id, 'rechazar')}
                      className="rounded-md border border-[#EF4444]/40 px-2.5 py-1.5 text-[11px] text-[#FCA5A5] hover:bg-[#EF4444]/15 cursor-pointer"
                    >
                      Rechazar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Ofertas de banquillo */}
      <section className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 space-y-3">
        <h2 className="font-display text-2xl font-bold text-[#F0F4F8]">
          Ofertas formales disponibles ({jobOffers.length})
        </h2>
        {jobOffers.length === 0 ? (
          <p className="text-xs text-[#8B9CB0]">
            No hay ofertas firmes todavía. Avanza +7 o +14 días para que lleguen nuevas propuestas.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {jobOffers.map((offer) => {
              const logo = getClubLogoUrl(offer.clubName);
              return (
                <div key={offer.id} className="rounded-lg border border-[#1E2B3A] bg-[#0B1117] p-4 space-y-2.5 flex flex-col justify-between">
                  <div className="flex items-start gap-3">
                    {logo ? (
                      <img src={logo} alt={offer.clubName} className="h-10 w-10 object-contain shrink-0" />
                    ) : (
                      <Shield className="h-9 w-9 text-[#34D399] shrink-0" />
                    )}
                    <div>
                      <div className="font-semibold text-sm text-[#F0F4F8]">{offer.clubName}</div>
                      <div className="text-[11px] text-[#7C8EA3]">
                        {offer.leagueName} · Med {offer.overall}
                      </div>
                      <div className="text-[11px] text-[#34D399] font-mono mt-0.5">
                        Presupuesto {formatCompactEuro(offer.budget)}
                      </div>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#94A3B8]">{offer.reason}</p>
                  <button
                    type="button"
                    onClick={() => onAcceptOffer(offer)}
                    className="w-full rounded-md bg-[#10B981] py-2 text-xs font-semibold text-[#062118] hover:bg-[#34D399] cursor-pointer"
                  >
                    Firmar / Entrevistarse
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
