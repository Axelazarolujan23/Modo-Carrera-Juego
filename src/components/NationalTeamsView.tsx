import { useMemo, useState } from 'react';
import {
  Calendar,
  Globe2,
  Play,
  Shield,
  Users,
  Eye,
  Award,
  LogOut,
  Handshake,
  Send,
  RefreshCw,
} from 'lucide-react';
import {
  NationalConfederation,
  NationalWorldState,
} from '../game/types';
import { getCupLogoUrl, getManagerPhotoUrl } from '../game/soccerWikiIndex';
import { getNationalFlag } from '../game/nationalFlags';
import { getRequiredRepForTeam } from '../game/nationalTeams';

interface NationalTeamsViewProps {
  world: NationalWorldState;
  currentDate: string;
  clubName: string;
  managerReputation: number;
  trophies: number;
  onTakeNationalJob: (teamId: string) => void;
  onLeaveNationalJob: () => void;
  onToggleCallUp: (playerId: string) => void;
  onPlayWindowMatch: () => void;
  onOrganizeFriendly: (opponentId: string, isHome: boolean) => void;
  onApplyNationalJob: (teamId: string) => void;
  onRespondProposal: (proposalId: string, action: 'aceptar' | 'negociar' | 'rechazar') => void;
  onRefreshProposals: () => void;
}

const CONFS: NationalConfederation[] = ['CONMEBOL', 'UEFA', 'CONCACAF', 'CAF', 'AFC'];

export function NationalTeamsView({
  world,
  currentDate,
  clubName,
  managerReputation,
  trophies,
  onLeaveNationalJob,
  onToggleCallUp,
  onPlayWindowMatch,
  onOrganizeFriendly,
  onApplyNationalJob,
  onRespondProposal,
  onRefreshProposals,
}: NationalTeamsViewProps) {
  const [subTab, setSubTab] = useState<'resumen' | 'convocatoria' | 'eliminatorias' | 'torneos'>('resumen');
  const [selectedConf, setSelectedConf] = useState<NationalConfederation>('CONMEBOL');
  const [dirConf, setDirConf] = useState<NationalConfederation | 'ALL'>('ALL');
  const [friendlyRivalId, setFriendlyRivalId] = useState<string>('');
  const [friendlyHome, setFriendlyHome] = useState<boolean>(true);

  const managedTeam = useMemo(
    () => (world.managedTeamId ? world.teams.find((t) => t.id === world.managedTeamId) || null : null),
    [world.managedTeamId, world.teams]
  );

  const calledUpCount = useMemo(
    () => world.pool.filter((p) => p.calledUp).length,
    [world.pool]
  );

  const winActive = Boolean(world.activeWindow?.active);
  const proposals = world.proposals || [];
  const activeProposals = proposals.filter((p) => p.status === 'pendiente' || p.status === 'negociando');
  const friendlyOptions = useMemo(
    () => world.teams.filter((t) => t.id !== managedTeam?.id).sort((a, b) => b.overall - a.overall),
    [world.teams, managedTeam?.id]
  );
  const selectedFriendlyId = friendlyRivalId || friendlyOptions[0]?.id || '';

  const filteredDirectory = useMemo(
    () =>
      world.teams
        .filter((t) => (dirConf === 'ALL' ? true : t.confederation === dirConf))
        .sort((a, b) => a.rank - b.rank),
    [world.teams, dirConf]
  );

  return (
    <div className="space-y-6">
      {/* Priority FIFA Window Banner */}
      {winActive && managedTeam && (
        <div className="rounded-xl border border-[#10B981]/60 bg-gradient-to-r from-[#0E3127] via-[#0F2420] to-[#111923] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#34D399] font-bold">
              ★ Fecha FIFA activa · Prioridad principal de Selección
            </div>
            <div className="text-base font-bold text-[#F0F4F8]">
              {managedTeam.flag || getNationalFlag(managedTeam.name)} {managedTeam.name} en concentración — {world.activeWindow?.label}
            </div>
            <p className="text-xs text-[#CBD5E1]">
              Tu club ({clubName}) queda en segundo plano durante esta ventana ({world.activeWindow?.daysLeft} días restantes).
            </p>
          </div>
          <button
            type="button"
            onClick={onPlayWindowMatch}
            className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2.5 text-sm font-semibold text-[#062118] hover:bg-[#34D399] cursor-pointer shrink-0"
          >
            <Play className="h-4 w-4" />
            Jugar fecha oficial FIFA
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1E2B3A] pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-[#34D399]">
            <Globe2 className="h-3.5 w-3.5" />
            <span>Fútbol de Selecciones · {world.teams.length} países (sin Oceanía)</span>
          </div>
          <h1 className="mt-1 font-display text-4xl font-bold tracking-tight text-[#F0F4F8]">
            {managedTeam
              ? `${managedTeam.flag || getNationalFlag(managedTeam.name)} Selección de ${managedTeam.name}`
              : 'Selecciones Nacionales'}
          </h1>
          <p className="mt-1 text-sm text-[#8B9CB0]">
            Dirigir una selección requiere propuesta o aprobación de la federación según tu reputación ({Math.round(managerReputation)}) y títulos ({trophies}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {winActive ? (
            <span className="rounded-md border border-[#10B981]/50 bg-[#10B981]/15 px-3 py-1.5 text-xs font-semibold text-[#34D399]">
              {world.activeWindow?.label} · {world.activeWindow?.daysLeft} días rest.
            </span>
          ) : (
            <span className="rounded-md border border-[#243447] bg-[#111923] px-3 py-1.5 text-xs text-[#94A3B8]">
              Entre Fechas FIFA · Modo scouting ({currentDate})
            </span>
          )}
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['resumen', managedTeam ? 'Panel & Amistosos' : `Propuestas (${activeProposals.length})`],
            ['convocatoria', `Convocatoria (${calledUpCount}/23)`],
            ['eliminatorias', 'Eliminatorias Mundial'],
            ['torneos', 'Torneos y Grupos'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`rounded-lg border px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors ${
              subTab === id
                ? 'border-[#10B981]/60 bg-[#10B981]/15 text-[#34D399]'
                : 'border-[#1E2B3A] bg-[#111923] text-[#94A3B8] hover:text-[#F0F4F8]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'resumen' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-5">
            {managedTeam ? (
              <div className="rounded-xl border border-[#10B981]/35 bg-gradient-to-br from-[#0F2420] via-[#101A24] to-[#0B1117] p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="text-xs font-mono text-[#34D399] uppercase">
                      {managedTeam.confederation} · Ranking FIFA #{managedTeam.rank}
                    </div>
                    <h2 className="font-display text-3xl font-bold text-[#F0F4F8] mt-0.5">
                      {managedTeam.flag || getNationalFlag(managedTeam.name)} {managedTeam.name} ({managedTeam.code})
                    </h2>
                    <p className="text-xs text-[#94A3B8] mt-1">
                      Doble mando activo: {clubName} ({winActive ? 'en segundo plano por Fecha FIFA' : 'prioridad liga'}) · Valoración {managedTeam.overall}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onLeaveNationalJob}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-1.5 text-xs text-[#FCA5A5] hover:bg-[#EF4444]/20 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Dejar selección
                  </button>
                </div>

                {/* Official match & friendly organizer */}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={onPlayWindowMatch}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#10B981] px-4 py-2 text-sm font-semibold text-[#062118] hover:bg-[#34D399] cursor-pointer"
                  >
                    <Play className="h-4 w-4" />
                    {winActive ? 'Jugar partido oficial Fecha FIFA' : 'Adelantar partido de Fecha FIFA'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubTab('convocatoria')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#243447] bg-[#111923] px-3.5 py-2 text-xs font-medium text-[#E2E8F0] hover:border-[#10B981]/50 cursor-pointer"
                  >
                    <Users className="h-3.5 w-3.5" />
                    Ajustar convocatoria ({calledUpCount}/23)
                  </button>
                </div>

                {/* Organize Friendly */}
                <div className="rounded-lg border border-[#1E2B3A] bg-[#0B1117]/90 p-4 space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wide text-[#FBBF24]">
                    Organizar amistoso internacional
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Seleccionar rival para amistoso"
                      value={selectedFriendlyId}
                      onChange={(e) => setFriendlyRivalId(e.target.value)}
                      className="flex-1 min-w-[200px] rounded-lg border border-[#243447] bg-[#111923] px-3 py-2 text-xs text-[#F0F4F8]"
                    >
                      {friendlyOptions.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.flag || getNationalFlag(t.name)} {t.name} ({t.confederation} · Med {t.overall} · #{t.rank})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => setFriendlyHome((v) => !v)}
                      className="rounded-lg border border-[#243447] bg-[#111923] px-3 py-2 text-xs text-[#CBD5E1] cursor-pointer"
                    >
                      {friendlyHome ? 'Local' : 'Visitante'}
                    </button>
                    <button
                      type="button"
                      disabled={!selectedFriendlyId}
                      onClick={() => onOrganizeFriendly(selectedFriendlyId, friendlyHome)}
                      className="rounded-lg bg-[#F59E0B] px-3.5 py-2 text-xs font-semibold text-[#171206] hover:bg-[#FBBF24] cursor-pointer"
                    >
                      Pactar y jugar
                    </button>
                  </div>
                </div>

                {world.results.length > 0 && (
                  <div className="border-t border-[#1E2B3A] pt-3 space-y-2">
                    <div className="text-xs font-semibold text-[#CBD5E1]">Últimos resultados internacionales</div>
                    <div className="space-y-1.5">
                      {world.results.slice(0, 6).map((r) => (
                        <div key={r.id} className="flex items-center justify-between rounded-md bg-[#0B1117]/80 px-3 py-1.5 text-xs">
                          <span className="text-[#94A3B8]">
                            {r.competition} · vs{' '}
                            <strong className="text-[#F0F4F8]">
                              {getNationalFlag(r.opponent)} {r.opponent}
                            </strong>
                          </span>
                          <span className={`font-mono font-semibold ${r.outcome === 'V' ? 'text-[#34D399]' : r.outcome === 'D' ? 'text-[#F87171]' : 'text-[#FBBF24]'}`}>
                            {r.homeScore}-{r.awayScore} ({r.outcome})
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                {/* Incoming Proposals / Negotiations */}
                <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-[#F0F4F8] flex items-center gap-2">
                        <Handshake className="h-5 w-5 text-[#34D399]" />
                        Propuestas de federaciones
                      </h2>
                      <p className="text-xs text-[#8B9CB0]">
                        Las selecciones te buscan según tu prestigio. También puedes negociar condiciones o postular abajo.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onRefreshProposals}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#243447] bg-[#0B1117] px-3 py-1.5 text-xs text-[#CBD5E1] hover:border-[#10B981]/50 cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Buscar sondeos
                    </button>
                  </div>

                  {proposals.length === 0 ? (
                    <p className="text-xs text-[#7C8EA3]">No hay propuestas activas ahora. Pulsa «Buscar sondeos» o postula en el directorio.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {proposals.map((prop) => (
                        <div
                          key={prop.id}
                          className={`rounded-lg border p-3.5 space-y-2 ${
                            prop.status === 'rechazada'
                              ? 'border-[#EF4444]/30 bg-[#1B1215]/80'
                              : 'border-[#1E2B3A] bg-[#0B1117]'
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <div className="text-sm font-bold text-[#F0F4F8]">
                                {prop.flag} {prop.teamName}{' '}
                                <span className="text-[11px] font-normal text-[#7C8EA3]">
                                  · {prop.confederation} · Med {prop.overall} · #{prop.rank}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#94A3B8] mt-0.5">{prop.note}</div>
                            </div>
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${
                                prop.status === 'rechazada'
                                  ? 'bg-[#EF4444]/20 text-[#FCA5A5]'
                                  : prop.status === 'negociando'
                                  ? 'bg-[#F59E0B]/20 text-[#FCD34D]'
                                  : 'bg-[#10B981]/15 text-[#34D399]'
                              }`}
                            >
                              {prop.source === 'invitacion' ? 'Invitación' : 'Postulación'} · {prop.status}
                            </span>
                          </div>

                          {prop.status !== 'rechazada' && (
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#1A2533] text-xs">
                              <span className="text-[#CBD5E1]">
                                Obj: {prop.objective} · Prima:{' '}
                                <strong className="font-mono text-[#34D399]">
                                  ${prop.salaryBonus.toLocaleString('es-ES')}
                                </strong>
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => onRespondProposal(prop.id, 'aceptar')}
                                  className="rounded-md bg-[#10B981] px-2.5 py-1 text-[11px] font-semibold text-[#062118] hover:bg-[#34D399] cursor-pointer"
                                >
                                  Aceptar cargo
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onRespondProposal(prop.id, 'negociar')}
                                  className="rounded-md border border-[#F59E0B]/50 bg-[#F59E0B]/10 px-2.5 py-1 text-[11px] font-medium text-[#FCD34D] hover:bg-[#F59E0B]/20 cursor-pointer"
                                >
                                  Negociar prima
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onRespondProposal(prop.id, 'rechazar')}
                                  className="rounded-md border border-[#243447] px-2.5 py-1 text-[11px] text-[#94A3B8] hover:text-[#FCA5A5] cursor-pointer"
                                >
                                  Rechazar
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Ask / Apply to any Federation */}
                <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-[#F0F4F8]">
                        Preguntar por un puesto (postularse)
                      </h2>
                      <p className="text-xs text-[#8B9CB0]">
                        No todas las federaciones aceptan: si tu reputación no alcanza, pueden rechazarte igual que en los clubes.
                      </p>
                    </div>
                    <select
                      aria-label="Filtrar confederación"
                      value={dirConf}
                      onChange={(e) => setDirConf(e.target.value as NationalConfederation | 'ALL')}
                      className="rounded-lg border border-[#243447] bg-[#0B1117] px-2.5 py-1.5 text-xs text-[#F0F4F8]"
                    >
                      <option value="ALL">Todas ({world.teams.length})</option>
                      {CONFS.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-[380px] overflow-y-auto pr-1">
                    {filteredDirectory.map((t) => {
                      const mgrImg = getManagerPhotoUrl(t.coach);
                      const reqRep = getRequiredRepForTeam(t);
                      const meets = Math.round(managerReputation) + trophies * 4 + 4 >= reqRep;
                      return (
                        <div key={t.id} className="flex items-center justify-between gap-2 rounded-lg border border-[#1E2B3A] bg-[#0B1117] p-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {mgrImg ? (
                              <img src={mgrImg} alt={t.coach} className="h-8 w-8 rounded-full object-cover border border-[#243447] shrink-0" />
                            ) : (
                              <div className="h-8 w-8 rounded-full bg-[#162230] flex items-center justify-center text-base shrink-0">
                                {t.flag || getNationalFlag(t.name)}
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#F0F4F8] truncate">
                                {t.flag || getNationalFlag(t.name)} {t.name}
                              </div>
                              <div className="text-[10px] text-[#7C8EA3] truncate">
                                #{t.rank} · Med {t.overall} · Exige Rep. {reqRep}+
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onApplyNationalJob(t.id)}
                            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-medium cursor-pointer shrink-0 ${
                              meets
                                ? 'border-[#10B981]/50 bg-[#10B981]/15 text-[#34D399] hover:bg-[#10B981]/25'
                                : 'border-[#334155] bg-[#162230] text-[#94A3B8] hover:text-[#F87171]'
                            }`}
                          >
                            <Send className="h-3 w-3" />
                            Postular
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Right sidebar: Scouting & FIFA Calendar */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#FBBF24] uppercase tracking-wide">
                <Eye className="h-4 w-4" />
                <span>Trabajo entre Fechas FIFA (Scouting y menores)</span>
              </div>
              <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
                {world.scoutedLog.map((line, i) => (
                  <div key={i} className="rounded-md bg-[#0B1117] px-3 py-2 text-xs text-[#CBD5E1]">
                    {line}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#34D399] uppercase tracking-wide">
                <Calendar className="h-4 w-4" />
                <span>Calendario Internacional FIFA</span>
              </div>
              <ul className="space-y-1.5 text-xs text-[#94A3B8]">
                <li>• <strong className="text-[#E2E8F0]">25–30 mar 2027:</strong> Cuartos UEFA Nations League, final CONCACAF NL y cierre elim. CAN.</li>
                <li>• <strong className="text-[#E2E8F0]">9–13 jun 2027:</strong> Final Four UEFA Nations League (final 13 jun 2027).</li>
                <li>• <strong className="text-[#E2E8F0]">19 jun – 17 jul 2027:</strong> Copa Africana de Naciones (CAN).</li>
                <li>• <strong className="text-[#E2E8F0]">23 dic 2027 – 21 ene 2028:</strong> Copa Asiática AFC.</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {subTab === 'convocatoria' && (
        <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 space-y-4">
          {!managedTeam ? (
            <p className="text-sm text-[#94A3B8]">Acepta primero una propuesta o postula a una selección para armar tu lista de 42 convocables.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm font-semibold text-[#F0F4F8]">
                  {managedTeam.flag || getNationalFlag(managedTeam.name)} {managedTeam.name} · Convocados: <span className="text-[#34D399]">{calledUpCount}</span>/23 (de {world.pool.length})
                </div>
                <span className="text-xs text-[#7C8EA3]">Incluye proyección Sub-20 y Sub-23</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 max-h-[520px] overflow-y-auto pr-1">
                {world.pool.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onToggleCallUp(p.id)}
                    className={`flex items-center justify-between gap-2 rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                      p.calledUp
                        ? 'border-[#10B981]/50 bg-[#10B981]/10'
                        : 'border-[#1E2B3A] bg-[#0B1117] hover:border-[#334155]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {p.photoUrl ? (
                        <img src={p.photoUrl} alt={p.name} className="h-9 w-9 rounded-full object-cover border border-[#243447] shrink-0" />
                      ) : (
                        <div className="h-9 w-9 rounded-full bg-[#162230] flex items-center justify-center text-[10px] font-mono text-[#94A3B8] shrink-0">
                          {p.position}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#F0F4F8] truncate">{p.name}</div>
                        <div className="text-[10px] text-[#7C8EA3] truncate">
                          {p.club} · {p.age}a · {p.youthLevel} · Fís {p.fitness}%
                        </div>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-xs font-bold text-[#F0F4F8]">{p.overall}</div>
                      <div className={`text-[10px] font-semibold ${p.calledUp ? 'text-[#34D399]' : 'text-[#64748B]'}`}>
                        {p.calledUp ? 'Citado' : 'Seguir'}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {subTab === 'eliminatorias' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {CONFS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setSelectedConf(c)}
                className={`rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                  selectedConf === c
                    ? 'border-[#10B981]/60 bg-[#10B981]/15 text-[#34D399]'
                    : 'border-[#1E2B3A] bg-[#111923] text-[#8B9CB0]'
                }`}
              >
                {c} ({(world.qualifiers[c] || []).length})
              </button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#1E2B3A] bg-[#111923]">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#1E2B3A] text-[#7C8EA3]">
                  <th className="py-2.5 pl-4">#</th>
                  <th className="py-2.5">Selección</th>
                  <th className="py-2.5 text-center">PJ</th>
                  <th className="py-2.5 text-center">G</th>
                  <th className="py-2.5 text-center">E</th>
                  <th className="py-2.5 text-center">P</th>
                  <th className="py-2.5 text-center">DG</th>
                  <th className="py-2.5 text-center">Pts</th>
                  <th className="py-2.5 pr-4 text-right">Estado</th>
                </tr>
              </thead>
              <tbody>
                {(world.qualifiers[selectedConf] || []).map((row, idx) => (
                  <tr key={row.teamId} className="border-b border-[#1A2533] last:border-0">
                    <td className="py-2.5 pl-4 font-mono text-[#94A3B8]">{idx + 1}</td>
                    <td className="py-2.5 font-semibold text-[#F0F4F8]">
                      {getNationalFlag(row.name)} {row.name}{' '}
                      <span className="font-mono text-[10px] text-[#64748B]">({row.code})</span>
                    </td>
                    <td className="py-2.5 text-center font-mono">{row.played}</td>
                    <td className="py-2.5 text-center font-mono text-[#34D399]">{row.won}</td>
                    <td className="py-2.5 text-center font-mono">{row.drawn}</td>
                    <td className="py-2.5 text-center font-mono text-[#F87171]">{row.lost}</td>
                    <td className="py-2.5 text-center font-mono">{row.gf - row.ga}</td>
                    <td className="py-2.5 text-center font-mono font-bold text-[#F0F4F8]">{row.points}</td>
                    <td className="py-2.5 pr-4 text-right">
                      {row.qualified ? (
                        <span className="rounded bg-[#10B981]/15 px-2 py-0.5 text-[10px] font-semibold text-[#34D399]">
                          Zona Mundial
                        </span>
                      ) : (
                        <span className="text-[10px] text-[#64748B]">En disputa</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'torneos' && (
        <div className="space-y-6">
          <div className="overflow-x-auto rounded-xl border border-[#1E2B3A] bg-[#111923]">
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#1E2B3A] bg-[#0D141D] text-[#7C8EA3]">
                  <th className="py-3 pl-4">Torneo</th>
                  <th className="py-3 px-2">Sede (rotativa)</th>
                  <th className="py-3 px-2 text-center">Participantes</th>
                  <th className="py-3 px-2 text-center">Inicio</th>
                  <th className="py-3 px-2 text-center">Resolución (Final)</th>
                  <th className="py-3 pr-4 text-right">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1A2533]">
                {world.tournaments.map((t) => (
                  <tr key={`tbl-${t.id}`} className="hover:bg-[#16212E]">
                    <td className="py-2.5 pl-4 font-semibold text-[#F0F4F8]">{t.name}</td>
                    <td className="py-2.5 px-2 text-[#CBD5E1]">{t.host || t.region}</td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#94A3B8]">
                      {t.participantsCount ?? '—'} sel.
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#94A3B8]">
                      {t.startDate || `${t.year}-06-15`}
                    </td>
                    <td className="py-2.5 px-2 text-center font-mono text-[#34D399]">
                      {t.endDate || `${t.year}-07-15`}
                    </td>
                    <td className="py-2.5 pr-4 text-right">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                          t.status === 'finalizado'
                            ? 'bg-[#10B981]/15 text-[#34D399]'
                            : t.status === 'en_curso'
                            ? 'bg-[#F59E0B]/15 text-[#FCD34D]'
                            : 'bg-[#1E2B3A] text-[#94A3B8]'
                        }`}
                      >
                        {t.status === 'finalizado' ? 'Finalizado' : t.status === 'en_curso' ? 'En curso' : 'Programado'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {world.tournaments.map((t) => {
              const cupImg = getCupLogoUrl(t.name);
              return (
                <div key={t.id} className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {cupImg ? (
                        <img src={cupImg} alt={t.name} className="h-10 w-10 object-contain shrink-0" />
                      ) : (
                        <Award className="h-8 w-8 text-[#FBBF24] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <h3 className="font-display text-2xl font-bold text-[#F0F4F8] leading-tight truncate">{t.name}</h3>
                        <div className="text-[11px] text-[#7C8EA3]">
                          {t.region} · {t.year} · Sede: <span className="text-[#CBD5E1]">{t.host || t.region}</span>
                        </div>
                      </div>
                    </div>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase shrink-0 ${
                        t.status === 'finalizado'
                          ? 'bg-[#10B981]/15 text-[#34D399]'
                          : t.status === 'en_curso'
                          ? 'bg-[#F59E0B]/15 text-[#FCD34D]'
                          : 'bg-[#1E2B3A] text-[#94A3B8]'
                      }`}
                    >
                      {t.status === 'finalizado' ? 'Finalizado' : t.status === 'en_curso' ? 'En curso' : 'Programado'}
                    </span>
                  </div>

                  {t.formatNote && (
                    <p className="text-xs text-[#94A3B8] leading-relaxed">{t.formatNote}</p>
                  )}

                  {t.quarterfinalists && t.quarterfinalists.length > 0 && (
                    <div className="rounded-lg border border-[#1E2B3A] bg-[#0B1117] p-3 space-y-1.5">
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#60A5FA]">
                        Cuartos de final (Liga A)
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {t.quarterfinalists.map((teamName) => (
                          <span key={teamName} className="rounded bg-[#162230] px-2 py-0.5 text-[11px] text-[#E2E8F0]">
                            {getNationalFlag(teamName)} {teamName}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {t.groups && t.groups.length > 0 && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {t.groups.map((g) => (
                        <div key={g.name} className="rounded-lg border border-[#1E2B3A] bg-[#0B1117] p-2.5 space-y-1.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-[#34D399]">
                            {g.name}
                          </div>
                          <div className="flex flex-wrap gap-x-2 gap-y-1 text-[11px] text-[#E2E8F0]">
                            {g.teams.map((tm) => (
                              <span key={tm} className="whitespace-nowrap">
                                {getNationalFlag(tm)} {tm}
                              </span>
                            ))}
                          </div>
                          {g.topClubs && (
                            <div className="border-t border-[#1A2533] pt-1 text-[10px] text-[#7C8EA3]">
                              <strong className="text-[#94A3B8]">Clubes:</strong> {g.topClubs}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {t.champion ? (
                    <div className="border-t border-[#1E2B3A] pt-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                      <div className="text-[#34D399] font-semibold flex items-center gap-1">
                        <Shield className="h-3.5 w-3.5" /> Campeón: {getNationalFlag(t.champion)} {t.champion}
                      </div>
                      <div className="text-[#94A3B8]">
                        Subcampeón: {t.finalist ? `${getNationalFlag(t.finalist)} ${t.finalist}` : '—'}
                      </div>
                    </div>
                  ) : (
                    <div className="border-t border-[#1E2B3A] pt-2.5 text-[11px] font-mono text-[#64748B]">
                      Resolución respetando fecha real: {t.endDate || `${t.year}-07-15`}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
