import { Flame, Mic, Newspaper, TrendingDown, TrendingUp, UserCog, Eye, Heart, Award, DollarSign, Shield } from 'lucide-react';
import {
  ClassicRecord,
  ClubStreakItem,
  CoachApproach,
  CoachCarouselItem,
  PressConference,
  PressNewsCategory,
  PressNewsItem,
  PressProfile,
} from '../game/types';
import { formatShortDateEs } from '../game/calendar';
import { getPressProfileLabel } from '../game/worldExtras';

interface PressViewProps {
  clubName: string;
  season: number;
  round: number;
  currentDate: string;
  pressNews: PressNewsItem[];
  pendingPressConference: PressConference | null;
  coachCarousel: CoachCarouselItem[];
  clubStreaks: ClubStreakItem[];
  fanMood?: number;
  classicHistory?: ClassicRecord[];
  pressProfile?: PressProfile;
  coachApproaches?: CoachApproach[];
  onAnswerPress: (optionId: string) => void;
  onRespondApproach?: (approachId: string, action: 'contactar' | 'representante' | 'esperar' | 'rechazar') => void;
}

const CATEGORY_META: Record<PressNewsCategory, { label: string; tone: string }> = {
  destacada: { label: 'Portada', tone: 'bg-[#10B981]/20 text-[#34D399] border-[#10B981]/40' },
  despido: { label: 'Banquillos', tone: 'bg-[#EF4444]/20 text-[#FCA5A5] border-[#EF4444]/40' },
  fichaje: { label: 'Mercado', tone: 'bg-[#3B82F6]/20 text-[#93C5FD] border-[#3B82F6]/40' },
  scouting: { label: 'Radar DT', tone: 'bg-[#F59E0B]/20 text-[#FCD34D] border-[#F59E0B]/40' },
  racha: { label: 'Racha', tone: 'bg-[#0EA5E9]/20 text-[#7DD3FC] border-[#0EA5E9]/40' },
  polemica: { label: 'Polémica', tone: 'bg-[#A855F7]/20 text-[#D8B4FE] border-[#A855F7]/40' },
};

const TONE_LABELS: Record<'humilde' | 'ambiciosa' | 'protectora' | 'polemica', string> = {
  humilde: 'Perfil bajo',
  ambiciosa: 'Ambiciosa',
  protectora: 'Defiende al grupo',
  polemica: 'Explosiva',
};

export function PressView({
  clubName,
  season,
  round,
  currentDate,
  pressNews,
  pendingPressConference,
  coachCarousel,
  clubStreaks,
  fanMood = 65,
  classicHistory = [],
  pressProfile,
  coachApproaches = [],
  onAnswerPress,
  onRespondApproach,
}: PressViewProps) {
  const headline = pressNews[0] || null;
  const archive = pressNews.slice(1);
  const topStreaks = clubStreaks.filter((s) => s.kind === 'racha_top');
  const crisisClubs = clubStreaks.filter((s) => s.kind === 'crisis');
  const profileMeta = getPressProfileLabel(pressProfile);
  const openApproaches = coachApproaches.filter((a) => a.status !== 'rechazado');

  return (
    <div className="space-y-8">
      {/* Masthead */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1E2B3A] pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-[#34D399]">
            <Newspaper className="h-3.5 w-3.5" />
            <span>Edición Deportiva · Temporada {season} · Jornada {round}</span>
          </div>
          <h1 className="mt-1 font-display text-4xl font-bold tracking-tight text-[#F0F4F8]">
            Sala de Prensa y Mundo Fútbol
          </h1>
          <p className="mt-1 text-sm text-[#8B9CB0]">
            Noticias de la semana, ruedas de prensa de {clubName}, despidos de técnicos y rachas en Sudamérica y Europa.
          </p>
        </div>
        <div className="font-mono text-xs text-[#94A3B8]">
          {formatShortDateEs(currentDate)}
        </div>
      </div>

      {/* Hero Editorial: Noticia de la semana + Rueda de prensa */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Noticia de la semana */}
        <article className="lg:col-span-7 relative overflow-hidden rounded-xl border border-[#243447] bg-gradient-to-br from-[#132231] via-[#0F1822] to-[#0B1117] p-6 md:p-7 flex flex-col justify-between min-h-[240px]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full bg-[#10B981]/10 blur-3xl"
          />
          {headline ? (
            <>
              <div className="space-y-3 relative">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${CATEGORY_META[headline.category].tone}`}
                  >
                    Noticia de la semana · {CATEGORY_META[headline.category].label}
                  </span>
                  <span className="font-mono text-[11px] text-[#7C8EA3]">
                    J{headline.round} · {formatShortDateEs(headline.date)}
                  </span>
                </div>
                <h2 className="font-display text-3xl md:text-4xl font-bold leading-tight text-[#F0F4F8]">
                  {headline.headline}
                </h2>
                <p className="text-sm md:text-base leading-relaxed text-[#CBD5E1]">
                  {headline.summary}
                </p>
              </div>
              {(headline.clubName || headline.playerName || headline.coachName) && (
                <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-[#1E2B3A] pt-3 text-xs text-[#8B9CB0]">
                  {headline.clubName && (
                    <span>
                      Club: <strong className="text-[#E2E8F0]">{headline.clubName}</strong>
                    </span>
                  )}
                  {headline.playerName && (
                    <span>
                      Protagonista: <strong className="text-[#34D399]">{headline.playerName}</strong>
                    </span>
                  )}
                  {headline.coachName && (
                    <span>
                      DT: <strong className="text-[#E2E8F0]">{headline.coachName}</strong>
                    </span>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="text-sm text-[#8B9CB0]">
              Aún no hay titulares esta semana. Juega o simula la siguiente jornada para mover la portada deportiva.
            </div>
          )}
        </article>

        {/* Rueda de prensa interactiva */}
        <section className="lg:col-span-5 rounded-xl border border-[#243447] bg-[#111923] p-6 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#FBBF24]">
                <Mic className="h-4 w-4" />
                <span>Rueda de prensa</span>
              </div>
              {pendingPressConference && (
                <span className="rounded-md bg-[#F59E0B]/15 border border-[#F59E0B]/40 px-2 py-0.5 text-[11px] font-medium text-[#FCD34D]">
                  {pendingPressConference.contextLabel}
                </span>
              )}
            </div>

            {pendingPressConference ? (
              <>
                <div className="text-[11px] text-[#7C8EA3]">
                  Pregunta de <strong className="text-[#CBD5E1]">{pendingPressConference.journalist}</strong>
                </div>
                <p className="text-sm md:text-base font-medium leading-snug text-[#F0F4F8]">
                  «{pendingPressConference.question}»
                </p>
                <div className="space-y-2 pt-2">
                  {pendingPressConference.options.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onAnswerPress(opt.id)}
                      className="w-full text-left rounded-lg border border-[#1E2B3A] bg-[#0B1117] px-3.5 py-2.5 text-xs text-[#E2E8F0] hover:border-[#10B981]/60 hover:bg-[#10B981]/10 transition-colors cursor-pointer space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[#34D399]">
                          {TONE_LABELS[opt.tone]}
                        </span>
                        <span className="font-mono text-[10px] text-[#64748B]">
                          Confianza {opt.trustDelta >= 0 ? `+${opt.trustDelta}` : opt.trustDelta}
                        </span>
                      </div>
                      <div className="leading-snug">{opt.label}</div>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="py-8 text-center space-y-2">
                <p className="text-sm text-[#CBD5E1]">No hay comparecencia pendiente esta jornada.</p>
                <p className="text-xs text-[#7C8EA3]">
                  Los periodistas volverán a preguntar tras los próximos partidos o movimientos de mercado.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Hinchada, Identidad de Prensa y Clásicos */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-4 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#F472B6]">
              <Heart className="h-3.5 w-3.5" /> Ánimo de la hinchada
            </span>
            <span className="font-mono font-bold text-[#F0F4F8]">{fanMood}%</span>
          </div>
          <div className="h-2 rounded-full bg-[#1E2B3A] overflow-hidden">
            <div
              className={`h-full transition-all ${fanMood >= 65 ? 'bg-[#10B981]' : fanMood >= 40 ? 'bg-[#F59E0B]' : 'bg-[#EF4444]'}`}
              style={{ width: `${fanMood}%` }}
            />
          </div>
          <p className="text-[11px] text-[#7C8EA3]">
            Los clásicos y las ruedas de prensa moldean el pulso de la tribuna de {clubName}.
          </p>
        </div>

        <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-4 space-y-1.5">
          <div className="text-xs font-semibold text-[#34D399]">Identidad ante la prensa</div>
          <div className="font-display text-2xl font-bold text-[#F0F4F8]">{profileMeta.label}</div>
          <p className="text-[11px] text-[#8B9CB0]">{profileMeta.description}</p>
        </div>

        <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-4 space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FBBF24]">
            <Shield className="h-3.5 w-3.5" /> Historial de clásicos ({classicHistory.length})
          </div>
          {classicHistory.length === 0 ? (
            <p className="text-[11px] text-[#7C8EA3]">Aún no disputaste un clásico oficial esta carrera.</p>
          ) : (
            <div className="space-y-1 max-h-20 overflow-y-auto pr-1">
              {classicHistory.slice(0, 4).map((cl) => (
                <div key={cl.id} className="flex items-center justify-between text-[11px]">
                  <span className="text-[#CBD5E1] truncate">vs {cl.rivalName} (T{cl.season})</span>
                  <span className={`font-mono font-semibold ${cl.outcome === 'V' ? 'text-[#34D399]' : cl.outcome === 'D' ? 'text-[#F87171]' : 'text-[#FBBF24]'}`}>
                    {cl.scoreLabel} ({cl.outcome})
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sondeos y tentaciones de banquillo (plata / proyecto / prestigio) */}
      {openApproaches.length > 0 && onRespondApproach && (
        <section className="rounded-xl border border-[#F59E0B]/35 bg-[#111923] p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-[#1E2B3A] pb-2.5">
            <h3 className="font-display text-2xl font-bold text-[#F0F4F8]">
              Sondeos hacia ti (clubes y selecciones)
            </h3>
            <span className="font-mono text-xs text-[#FCD34D]">{openApproaches.length} activos</span>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {openApproaches.map((a) => (
              <div key={a.id} className="rounded-lg border border-[#243447] bg-[#0B1117] p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-[#F0F4F8]">{a.targetName}</div>
                    <div className="text-[11px] text-[#7C8EA3]">
                      {a.targetKind === 'seleccion' ? 'Selección Nacional' : `${a.country} · ${a.division}ª Div.`} · Med {a.overall} · {a.roundsLeft}j rest.
                    </div>
                  </div>
                  <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-semibold ${
                    a.motive === 'plata'
                      ? 'border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#FCD34D]'
                      : a.motive === 'proyecto'
                      ? 'border-[#3B82F6]/40 bg-[#3B82F6]/15 text-[#93C5FD]'
                      : 'border-[#A855F7]/40 bg-[#A855F7]/15 text-[#D8B4FE]'
                  }`}>
                    {a.motive === 'plata' ? <DollarSign className="h-3 w-3" /> : a.motive === 'proyecto' ? <TrendingUp className="h-3 w-3" /> : <Award className="h-3 w-3" />}
                    {a.motive === 'plata' ? 'Por dinero' : a.motive === 'proyecto' ? 'Por proyecto' : 'Por prestigio'}
                  </span>
                </div>
                <p className="text-xs text-[#CBD5E1]">{a.motiveDetail}</p>
                {a.improvedOffer && <div className="text-[11px] text-[#34D399] font-medium">{a.improvedOffer}</div>}
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => onRespondApproach(a.id, 'contactar')}
                    className="rounded-md bg-[#10B981] px-3 py-1 text-[11px] font-semibold text-[#062118] hover:bg-[#34D399] cursor-pointer"
                  >
                    Iniciar contactos
                  </button>
                  <button
                    type="button"
                    onClick={() => onRespondApproach(a.id, 'representante')}
                    className="rounded-md border border-[#3B82F6]/45 bg-[#3B82F6]/10 px-2.5 py-1 text-[11px] font-medium text-[#93C5FD] cursor-pointer"
                  >
                    Mandar representante
                  </button>
                  <button
                    type="button"
                    onClick={() => onRespondApproach(a.id, 'esperar')}
                    className="rounded-md border border-[#243447] px-2.5 py-1 text-[11px] text-[#CBD5E1] cursor-pointer"
                  >
                    Esperar
                  </button>
                  <button
                    type="button"
                    onClick={() => onRespondApproach(a.id, 'rechazar')}
                    className="rounded-md border border-[#EF4444]/40 px-2.5 py-1 text-[11px] text-[#FCA5A5] cursor-pointer"
                  >
                    Rechazar
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Banquillos en movimiento + Termómetro de rachas */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Banquillos en movimiento */}
        <section className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#1E2B3A] pb-3">
            <div className="flex items-center gap-2">
              <UserCog className="h-4 w-4 text-[#FCA5A5]" />
              <h3 className="font-display text-2xl font-bold text-[#F0F4F8]">
                Banquillos en movimiento
              </h3>
            </div>
            <span className="font-mono text-xs text-[#7C8EA3]">{coachCarousel.length} mov.</span>
          </div>

          {coachCarousel.length === 0 ? (
            <p className="text-xs text-[#7C8EA3]">
              Calma en los banquillos por ahora. Con el correr de las fechas llegarán despidos y relevos.
            </p>
          ) : (
            <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
              {coachCarousel.map((c) => (
                <div
                  key={c.id}
                  className="rounded-lg border border-[#1E2B3A] bg-[#0B1117] p-3 space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#F0F4F8]">
                      {c.clubName}{' '}
                      <span className="text-[10px] font-mono text-[#7C8EA3]">({c.region})</span>
                    </span>
                    <span className="rounded border border-[#EF4444]/40 bg-[#EF4444]/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#FCA5A5]">
                      {c.action === 'despido' ? 'Despido' : c.action === 'contratacion' ? 'Fichaje DT' : 'Ratificado'} · J{c.round}
                    </span>
                  </div>
                  <div className="text-xs text-[#CBD5E1]">
                    {c.outgoingCoach && (
                      <span>
                        Sale: <strong className="text-[#FCA5A5]">{c.outgoingCoach}</strong>
                      </span>
                    )}
                    {c.outgoingCoach && c.incomingCoach && ' · '}
                    {c.incomingCoach && (
                      <span>
                        Llega: <strong className="text-[#34D399]">{c.incomingCoach}</strong>
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#7C8EA3]">{c.reason}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Termómetro de rachas */}
        <section className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[#1E2B3A] pb-3">
            <div className="flex items-center gap-2">
              <Flame className="h-4 w-4 text-[#FBBF24]" />
              <h3 className="font-display text-2xl font-bold text-[#F0F4F8]">
                Rachas y crisis de clubes
              </h3>
            </div>
            <span className="font-mono text-xs text-[#7C8EA3]">Sudamérica y Europa</span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#34D399]">
                <TrendingUp className="h-3.5 w-3.5" />
                <span>En alza / pelean todo</span>
              </div>
              {topStreaks.length === 0 ? (
                <p className="text-xs text-[#7C8EA3]">Sin rachas destacadas aún.</p>
              ) : (
                topStreaks.map((s) => (
                  <div
                    key={s.clubId}
                    className="rounded-lg border border-[#10B981]/25 bg-[#10B981]/8 p-2.5 space-y-0.5"
                  >
                    <div className="text-xs font-semibold text-[#F0F4F8]">
                      {s.clubName}{' '}
                      <span className="text-[10px] font-mono text-[#34D399]">{s.region}</span>
                    </div>
                    <div className="text-[11px] text-[#A7F3D0]">{s.headline}</div>
                    <div className="text-[10px] text-[#8B9CB0]">{s.detail}</div>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#FCA5A5]">
                <TrendingDown className="h-3.5 w-3.5" />
                <span>En crisis / presión</span>
              </div>
              {crisisClubs.length === 0 ? (
                <p className="text-xs text-[#7C8EA3]">Sin clubes en crisis por ahora.</p>
              ) : (
                crisisClubs.map((s) => (
                  <div
                    key={s.clubId}
                    className="rounded-lg border border-[#EF4444]/25 bg-[#EF4444]/8 p-2.5 space-y-0.5"
                  >
                    <div className="text-xs font-semibold text-[#F0F4F8]">
                      {s.clubName}{' '}
                      <span className="text-[10px] font-mono text-[#FCA5A5]">{s.region}</span>
                    </div>
                    <div className="text-[11px] text-[#FECACA]">{s.headline}</div>
                    <div className="text-[10px] text-[#8B9CB0]">{s.detail}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Archivo de noticias y Radar de técnicos */}
      <section className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[#1E2B3A] pb-3">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-[#FCD34D]" />
            <h3 className="font-display text-2xl font-bold text-[#F0F4F8]">
              Boletín semanal y radar de entrenadores
            </h3>
          </div>
          <span className="font-mono text-xs text-[#7C8EA3]">{archive.length} notas</span>
        </div>

        {archive.length === 0 ? (
          <p className="text-xs text-[#7C8EA3]">
            Avanza algunas jornadas para acumular reportes de scouting, rumores y novedades del fútbol mundial.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {archive.map((item) => (
              <article
                key={item.id}
                className="rounded-lg border border-[#1E2B3A] bg-[#0B1117] p-4 space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${CATEGORY_META[item.category].tone}`}
                  >
                    {CATEGORY_META[item.category].label}
                  </span>
                  <span className="font-mono text-[10px] text-[#64748B]">
                    T{item.season} J{item.round} · {formatShortDateEs(item.date)}
                  </span>
                </div>
                <h4 className="text-sm font-semibold text-[#F0F4F8] leading-snug">
                  {item.headline}
                </h4>
                <p className="text-xs text-[#94A3B8] leading-relaxed">{item.summary}</p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
