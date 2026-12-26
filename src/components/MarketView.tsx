import { useMemo, useState } from 'react';
import { RefreshCw, Search, Handshake, Check, X, Flame, MessageSquare, Clock, Globe } from 'lucide-react';
import {
  ActiveBiddingWar,
  CountryCode,
  DivisionLevel,
  LeagueRow,
  MarketEventType,
  MarketFeedEvent,
  MarketPlayer,
  Position,
  PreAgreement,
  SouthAmericanCountry,
  TransferOffer,
} from '../game/types';
import { COUNTRY_META, SOUTH_AMERICAN_COUNTRIES, getCountryName } from '../game/leagues';
import { buildSellerContext } from '../game/negotiation';
import { EUR_TO_USD, formatCompactEuro, formatOfferMoney, getBuyerPrice } from '../game/valuation';
import { formatDateEs, formatShortDateEs, getTransferWindowStatus } from '../game/calendar';

interface MarketViewProps {
  currentDate: string;
  budget: number;
  userClubId: string;
  userCountry: SouthAmericanCountry;
  userClubName: string;
  userDivision: DivisionLevel;
  userClubOverall: number;
  allStandings: Record<string, LeagueRow[]>;
  globalMarket: MarketPlayer[];
  transferOffers: TransferOffer[];
  marketFeed: MarketFeedEvent[];
  activeBiddingWars: ActiveBiddingWar[];
  blockedNegotiations: Record<string, number>;
  onOpenNegotiation: (player: MarketPlayer) => void;
  onRefreshScouts: () => void;
  onAcceptOffer: (offerId: string) => void;
  onRejectOffer: (offerId: string) => void;
  onCounterOfferPlayer: (playerId: string) => void;
  onSimulateDays: (days: number) => void;
  preAgreements?: PreAgreement[];
  onExecutePreAgreement?: (preId: string) => void;
  onCancelPreAgreement?: (preId: string) => void;
}

const SCOUT_COST = 300_000;

export function MarketView({
  currentDate,
  budget,
  userClubId,
  userCountry,
  userClubName,
  userDivision,
  userClubOverall,
  allStandings,
  globalMarket,
  transferOffers,
  marketFeed,
  activeBiddingWars,
  blockedNegotiations,
  onOpenNegotiation,
  onRefreshScouts,
  onAcceptOffer,
  onRejectOffer,
  onCounterOfferPlayer,
  onSimulateDays,
  preAgreements = [],
  onExecutePreAgreement,
  onCancelPreAgreement,
}: MarketViewProps) {
  const saWindow = useMemo(() => getTransferWindowStatus(currentDate, 'sudamerica'), [currentDate]);
  const euWindow = useMemo(() => getTransferWindowStatus(currentDate, 'europa'), [currentDate]);
  const [subTab, setSubTab] = useState<'explorar' | 'ofertas' | 'preacuerdos' | 'pujas'>('explorar');
  const [countryFilter, setCountryFilter] = useState<'ALL' | SouthAmericanCountry>('ALL');
  const [divFilter, setDivFilter] = useState<'ALL' | DivisionLevel>('ALL');
  const [posFilter, setPosFilter] = useState<'ALL' | Position>('ALL');
  const [search, setSearch] = useState('');
  const [perspective, setPerspective] = useState<'user' | 'eu'>('user');

  const [onlyFreeAgents, setOnlyFreeAgents] = useState(false);

  const freeAgentsCount = useMemo(
    () => globalMarket.filter((p) => p.isFreeAgent).length,
    [globalMarket]
  );

  const activeWarByMarketId = useMemo(() => {
    const map = new Map<string, ActiveBiddingWar>();
    for (const war of activeBiddingWars) {
      if (war.status === 'en_curso') map.set(war.marketPlayerId, war);
    }
    return map;
  }, [activeBiddingWars]);

  const openWarsCount = useMemo(
    () => activeBiddingWars.filter((w) => w.status === 'en_curso').length,
    [activeBiddingWars]
  );

  const filteredMarket = useMemo(() => {
    const q = search.trim().toLowerCase();
    return globalMarket
      .filter((p) => {
        if (onlyFreeAgents && !p.isFreeAgent) return false;
        if (countryFilter !== 'ALL' && p.originCountry !== countryFilter) return false;
        if (divFilter !== 'ALL' && p.division !== divFilter) return false;
        if (posFilter !== 'ALL' && p.position !== posFilter) return false;
        if (
          q &&
          !p.name.toLowerCase().includes(q) &&
          !p.clubName.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.overall + b.potential * 0.35 - (a.overall + a.potential * 0.35));
  }, [globalMarket, onlyFreeAgents, countryFilter, divFilter, posFilter, search]);

  const groupedOffers = useMemo(() => {
    const map = new Map<string, TransferOffer[]>();
    for (const offer of transferOffers) {
      const existing = map.get(offer.playerId) || [];
      existing.push(offer);
      map.set(offer.playerId, existing.sort((a, b) => b.amount - a.amount));
    }
    return Array.from(map.entries());
  }, [transferOffers]);

  const regionLabel = (region: TransferOffer['buyerRegion']) =>
    region === 'mismo_pais' ? 'Mismo país' : region === 'sudamerica' ? 'Sudamérica' : 'Europa';

  const buyerCountryPerspective: CountryCode = perspective === 'eu' ? 'EU' : userCountry;

  const diffTone = (diff: string) =>
    diff === 'Muy difícil'
      ? 'text-[#F87171]'
      : diff === 'Difícil'
      ? 'text-[#FBBF24]'
      : diff === 'Media'
      ? 'text-[#CBD5E1]'
      : 'text-[#34D399]';

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-[#1E2B3A] pb-5">
        <div>
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight text-[#F0F4F8]">
            Mercado de fichajes
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#8B9CB0]">
            <span>Tu club: <strong className="text-[#F0F4F8] font-medium">{userClubName}</strong> ({COUNTRY_META[userCountry].name} · {userDivision}ª Div.)</span>
            <span aria-hidden="true">·</span>
            <span>Sudamérica en <strong className="text-[#34D399] font-medium">USD ($)</strong> · Europa en <strong className="text-[#FBBF24] font-medium">EUR (€)</strong> (1 € ≈ {EUR_TO_USD.toFixed(2).replace('.', ',')} $)</span>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-[#111923] p-1 border border-[#1E2B3A] shrink-0 overflow-x-auto">
          <button
            type="button"
            onClick={() => setSubTab('explorar')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'explorar' ? 'bg-[#1D2B3A] text-[#F0F4F8]' : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
            }`}
          >
            Explorar ({globalMarket.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('ofertas')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'ofertas' ? 'bg-[#1D2B3A] text-[#F0F4F8]' : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
            }`}
          >
            Ofertas recibidas ({transferOffers.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('preacuerdos')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'preacuerdos' ? 'bg-[#1D2B3A] text-[#F0F4F8]' : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
            }`}
          >
            Pre-acuerdos ({preAgreements.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('pujas')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'pujas' ? 'bg-[#1D2B3A] text-[#F0F4F8]' : 'text-[#8B9CB0] hover:text-[#E2E8F0]'
            }`}
          >
            <Flame className={`h-3.5 w-3.5 ${openWarsCount > 0 ? 'text-[#F59E0B]' : ''}`} />
            Pujas y bombas ({openWarsCount})
          </button>
        </div>
      </div>

      {/* Dual SA/EU Transfer Windows + Simular días */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#1E2B3A] bg-[#111923] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs tabular-nums">
          <div className="flex items-center gap-2">
            <Globe className={`h-3.5 w-3.5 ${saWindow.isOpen ? 'text-[#34D399]' : 'text-[#64748B]'}`} />
            <span className="text-[#8B9CB0]">Sudamérica:</span>
            <strong className={saWindow.isOpen ? 'text-[#34D399]' : 'text-[#F87171]'}>
              {saWindow.isOpen ? `Abierto (${saWindow.daysLeft}d · cierra ${formatShortDateEs(saWindow.closeDate)})` : `Cerrado (abre ${formatShortDateEs(saWindow.nextOpenDate)})`}
            </strong>
          </div>
          <span className="hidden sm:inline text-[#1E2B3A]" aria-hidden="true">|</span>
          <div className="flex items-center gap-2">
            <Globe className={`h-3.5 w-3.5 ${euWindow.isOpen ? 'text-[#FBBF24]' : 'text-[#64748B]'}`} />
            <span className="text-[#8B9CB0]">Europa (€):</span>
            <strong className={euWindow.isOpen ? 'text-[#FBBF24]' : 'text-[#F87171]'}>
              {euWindow.isOpen ? `Abierto (${euWindow.daysLeft}d · cierra ${formatShortDateEs(euWindow.closeDate)})` : `Cerrado (abre ${formatShortDateEs(euWindow.nextOpenDate)})`}
            </strong>
          </div>
          <span className="hidden md:inline text-[#1E2B3A]" aria-hidden="true">|</span>
          <span className="font-mono text-[#94A3B8]">{formatDateEs(currentDate)}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] text-[#7C8EA3] mr-0.5 hidden sm:inline">Simular días:</span>
          <button
            type="button"
            onClick={() => onSimulateDays(1)}
            className="inline-flex items-center gap-1 rounded-md border border-[#28384B] bg-[#0D141D] px-3 py-1.5 text-xs font-medium text-[#E2E8F0] hover:border-[#10B981]/60 hover:text-[#34D399] cursor-pointer whitespace-nowrap"
          >
            <Clock className="h-3.5 w-3.5 text-[#10B981]" />
            +1 día
          </button>
          <button
            type="button"
            onClick={() => onSimulateDays(2)}
            className="inline-flex items-center gap-1 rounded-md bg-[#10B981]/15 border border-[#10B981]/40 px-3 py-1.5 text-xs font-semibold text-[#34D399] hover:bg-[#10B981]/25 cursor-pointer whitespace-nowrap"
          >
            <Clock className="h-3.5 w-3.5" />
            +2 días
          </button>
        </div>
      </div>

      {subTab === 'explorar' ? (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Jugador o club..."
                  className="w-52 rounded-lg border border-[#1E2B3A] bg-[#111923] py-2 pl-9 pr-3 text-sm text-[#F0F4F8] placeholder-[#64748B] focus:border-[#10B981]"
                />
              </div>

              <select
                aria-label="Filtrar por país"
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value as 'ALL' | SouthAmericanCountry)}
                className="rounded-lg border border-[#1E2B3A] bg-[#111923] px-3 py-2 text-sm text-[#F0F4F8] focus:border-[#10B981] cursor-pointer"
              >
                <option value="ALL">Todos los países (7)</option>
                {SOUTH_AMERICAN_COUNTRIES.map((code) => (
                  <option key={code} value={code}>
                    {COUNTRY_META[code].name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrar por división"
                value={divFilter}
                onChange={(e) =>
                  setDivFilter(e.target.value === 'ALL' ? 'ALL' : (Number(e.target.value) as DivisionLevel))
                }
                className="rounded-lg border border-[#1E2B3A] bg-[#111923] px-3 py-2 text-sm text-[#F0F4F8] focus:border-[#10B981] cursor-pointer"
              >
                <option value="ALL">1ª y 2ª Div.</option>
                <option value={1}>Primera División</option>
                <option value={2}>Segunda División</option>
              </select>

              <select
                aria-label="Filtrar por posición"
                value={posFilter}
                onChange={(e) => setPosFilter(e.target.value as 'ALL' | Position)}
                className="rounded-lg border border-[#1E2B3A] bg-[#111923] px-3 py-2 text-sm text-[#F0F4F8] focus:border-[#10B981] cursor-pointer"
              >
                <option value="ALL">Todas las pos.</option>
                <option value="POR">POR</option>
                <option value="DEF">DEF</option>
                <option value="MED">MED</option>
                <option value="DEL">DEL</option>
              </select>

              <button
                type="button"
                onClick={() => setOnlyFreeAgents((v) => !v)}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  onlyFreeAgents
                    ? 'border-[#10B981] bg-[#10B981]/20 text-[#34D399]'
                    : 'border-[#1E2B3A] bg-[#111923] text-[#CBD5E1] hover:border-[#10B981]/60'
                }`}
              >
                Libres ({freeAgentsCount})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-lg bg-[#111923] p-1 border border-[#1E2B3A]">
                <button
                  type="button"
                  onClick={() => setPerspective('user')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                    perspective === 'user' ? 'bg-[#10B981]/20 text-[#34D399]' : 'text-[#8B9CB0]'
                  }`}
                >
                  Precio tu club ({userCountry})
                </button>
                <button
                  type="button"
                  onClick={() => setPerspective('eu')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap ${
                    perspective === 'eu' ? 'bg-[#F59E0B]/20 text-[#FBBF24]' : 'text-[#8B9CB0]'
                  }`}
                >
                  Simular club Europa
                </button>
              </div>

              <button
                type="button"
                disabled={budget < SCOUT_COST}
                onClick={onRefreshScouts}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#28384B] bg-[#111923] px-3 py-2 text-xs font-medium text-[#E2E8F0] hover:border-[#10B981]/60 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Ojeadores ({formatCompactEuro(SCOUT_COST)})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {filteredMarket.length === 0 ? (
              <div className="col-span-full rounded-xl border border-[#1E2B3A] bg-[#111923] py-12 text-center text-sm text-[#8B9CB0]">
                No hay jugadores con esos filtros en este momento.
              </div>
            ) : (
              filteredMarket.map((player) => {
                const { price: userPrice, region: userRegion, valuation } = getBuyerPrice(
                  player,
                  userCountry
                );
                const { price: shownPrice, region: shownRegion } = getBuyerPrice(
                  player,
                  buyerCountryPerspective
                );
                const seller = buildSellerContext(
                  player,
                  userCountry,
                  userDivision,
                  userClubOverall,
                  userClubId,
                  allStandings
                );
                const cooldown = blockedNegotiations[player.id] || 0;
                const activeWar = activeWarByMarketId.get(player.id);
                const activeWarBidders = activeWar
                  ? activeWar.bids.filter((b) => b.status !== 'retirada')
                  : [];

                return (
                  <article
                    key={player.id}
                    className="flex flex-col justify-between rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 hover:border-[#2C3F56] transition-colors"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-baseline gap-2">
                            <h3 className="text-lg font-semibold text-[#F0F4F8] truncate">
                              {player.name}
                            </h3>
                            <span className="font-mono text-xs text-[#94A3B8]">
                              {player.position}
                            </span>
                            <span className="text-xs text-[#6E8196]">{player.age} años</span>
                            {player.isFreeAgent && (
                              <span className="font-mono text-[10px] font-bold uppercase text-[#34D399]">
                                · AGENTE LIBRE ($0)
                              </span>
                            )}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#8B9CB0]">
                            <span>{player.isFreeAgent ? 'Sin club (pase libre)' : `${player.clubName} (${seller.statusLabel})`}</span>
                            <span aria-hidden="true">·</span>
                            <span>{getCountryName(player.originCountry)} ({player.division}ª)</span>
                            <span aria-hidden="true">·</span>
                            <span>Nombre: <strong className="text-[#E2E8F0] font-medium">{player.reputation}</strong></span>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0 text-right">
                          <div>
                            <div className="text-[11px] text-[#7C8EA3]">Med</div>
                            <div className="font-display text-3xl font-bold leading-none text-[#F0F4F8] tabular-nums">
                              {player.overall}
                            </div>
                          </div>
                          <div className="border-l border-[#1E2B3A] pl-3">
                            <div className="text-[11px] text-[#7C8EA3]">Pot</div>
                            <div className={`font-display text-3xl font-bold leading-none tabular-nums ${player.potential - player.overall >= 5 ? 'text-[#34D399]' : 'text-[#94A3B8]'}`}>
                              {player.potential}
                            </div>
                          </div>
                        </div>
                      </div>

                      {player.note && (
                        <p className="mt-2.5 text-xs text-[#94A3B8]">{player.note}</p>
                      )}

                      {activeWar && activeWarBidders.length > 0 && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#FBBF24]">
                          <Flame className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {activeWarBidders.length >= 2
                              ? `Guerra de pujas (${activeWarBidders.length} clubes)`
                              : `Oferta activa de ${activeWarBidders[0].clubName}`}
                            {' · '}tope {formatCompactEuro(activeWarBidders[0].amount)} · cierra en {activeWar.roundsLeft}j
                          </span>
                        </div>
                      )}

                      <div className="mt-4 grid grid-cols-3 divide-x divide-[#1E2B3A] rounded-lg border border-[#1E2B3A] bg-[#0D141D]">
                        <div className={`px-3 py-2.5 ${userRegion === 'mismo_pais' && perspective === 'user' ? 'bg-[#10B981]/10' : ''}`}>
                          <div className="text-[11px] text-[#7C8EA3]">Mismo país</div>
                          <div className="mt-0.5 font-mono text-sm font-semibold text-[#E2E8F0] tabular-nums">
                            {formatCompactEuro(valuation.sameCountry)}
                          </div>
                          <div className="text-[11px] text-[#64748B] truncate">
                            ej. {valuation.exampleLocalClub}
                          </div>
                        </div>

                        <div className={`px-3 py-2.5 ${userRegion === 'sudamerica' && perspective === 'user' ? 'bg-[#10B981]/10' : ''}`}>
                          <div className="text-[11px] text-[#7C8EA3]">Sudamérica</div>
                          <div className="mt-0.5 font-mono text-sm font-semibold text-[#34D399] tabular-nums">
                            {formatCompactEuro(valuation.southAmerica)}
                          </div>
                          <div className="text-[11px] text-[#64748B] truncate">
                            ej. {valuation.exampleSAClub}
                          </div>
                        </div>

                        <div className={`px-3 py-2.5 ${perspective === 'eu' ? 'bg-[#F59E0B]/10' : ''}`}>
                          <div className="text-[11px] text-[#7C8EA3]">Europa (€)</div>
                          {valuation.hasEuropeanPull ? (
                            <>
                              <div className="mt-0.5 font-mono text-sm font-semibold text-[#FBBF24] tabular-nums">
                                {formatOfferMoney(valuation.europe, 'europa').primary}
                              </div>
                              <div className="text-[10px] font-mono text-[#64748B] truncate tabular-nums">
                                {formatOfferMoney(valuation.europe, 'europa').secondary} · {valuation.exampleEUClub}
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="mt-0.5 font-mono text-sm font-semibold text-[#64748B]">—</div>
                              <div className="text-[11px] text-[#64748B] truncate">{valuation.exampleEUClub}</div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="text-xs text-[#8B9CB0] tabular-nums">
                        <span>Dificultad: </span>
                        <strong className={`font-semibold ${diffTone(seller.difficulty)}`}>
                          {seller.difficulty}
                        </strong>
                        <span className="mx-2 text-[#475569]">·</span>
                        {shownRegion === 'europa' ? (
                          <span>
                            EU: <strong className="font-mono text-[#FBBF24]">{formatOfferMoney(shownPrice, 'europa').primary}</strong>
                            <span className="ml-1 text-[11px] text-[#64748B]">({formatOfferMoney(shownPrice, 'europa').secondary})</span>
                          </span>
                        ) : (
                          <span>Piden ~<strong className="font-mono text-[#F0F4F8]">{formatCompactEuro(seller.askPrice)}</strong></span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={cooldown > 0}
                        onClick={() => onOpenNegotiation(player)}
                        title={
                          cooldown > 0
                            ? `Negociación rota. Reintentar en ${cooldown} jornadas.`
                            : `Negociar con ${player.clubName} (ref. ${formatCompactEuro(userPrice)})`
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B981] px-4 py-2 text-xs font-semibold text-[#062118] transition-colors hover:bg-[#34D399] disabled:bg-[#1A2533] disabled:text-[#64748B] disabled:cursor-not-allowed whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Handshake className="h-3.5 w-3.5" />
                        {cooldown > 0 ? `Bloqueado (${cooldown} j)` : 'Negociar fichaje'}
                      </button>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      ) : subTab === 'ofertas' ? (
        <div className="space-y-4">
          {groupedOffers.length === 0 ? (
            <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-10 text-center space-y-2">
              <p className="text-sm font-medium text-[#E2E8F0]">No tienes ofertas activas en este momento.</p>
              <p className="text-xs text-[#7C8EA3]">
                En «Plantilla» pulsa «Ofertas» o «Gestionar → Transferible» sobre un jugador. No todos reciben 3 ofertas: según su momento pueden llegar 0, 1, 2 o desatarse una guerra de pujas.
              </p>
            </div>
          ) : (
            groupedOffers.map(([playerId, offers]) => (
              <div key={playerId} className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1E2B3A] pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="font-display text-2xl font-bold text-[#F0F4F8]">{offers[0].playerName}</h3>
                      {offers.length >= 2 && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#FBBF24]">
                          <Flame className="h-3.5 w-3.5" />
                          Guerra de pujas
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#8B9CB0]">
                      {offers.length} {offers.length === 1 ? 'club ofertando' : 'clubes compitiendo'}
                      {' · '}
                      Mejor oferta: <strong className="text-[#34D399] font-mono">{formatCompactEuro(offers[0].amount)}</strong>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onCounterOfferPlayer(playerId)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#28384B] bg-[#0D141D] px-3 py-1.5 text-xs font-medium text-[#E2E8F0] hover:border-[#10B981]/60 hover:text-[#34D399] transition-colors cursor-pointer"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    Contraofertar / % venta
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {offers.map((offer) => (
                    <div
                      key={offer.id}
                      className={`flex flex-col justify-between rounded-lg border p-4 ${
                        offer.isWarRaise
                          ? 'border-[#F59E0B]/50 bg-[#F59E0B]/[0.06]'
                          : 'border-[#1E2B3A] bg-[#0D141D]'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-[#F0F4F8]">{offer.buyerClub}</div>
                            <div className="text-xs text-[#8B9CB0]">
                              {regionLabel(offer.buyerRegion)} · {getCountryName(offer.buyerCountry)}
                            </div>
                          </div>
                          <span className={`font-mono text-xs font-semibold tabular-nums ${
                            (offer.daysLeft ?? offer.expiresInRounds) <= 1
                              ? 'text-[#F87171]'
                              : offer.buyerRegion === 'europa'
                              ? 'text-[#FBBF24]'
                              : offer.buyerRegion === 'sudamerica'
                              ? 'text-[#34D399]'
                              : 'text-[#94A3B8]'
                          }`}>
                            {offer.daysLeft !== undefined ? `${offer.daysLeft}d` : `${offer.expiresInRounds} j`}
                          </span>
                        </div>
                        <div className="mt-3 flex flex-wrap items-baseline gap-2">
                          <div className={`font-display text-3xl font-bold tabular-nums ${offer.buyerRegion === 'europa' ? 'text-[#FBBF24]' : 'text-[#F0F4F8]'}`}>
                            {formatOfferMoney(offer.amount, offer.buyerRegion).primary}
                          </div>
                          {formatOfferMoney(offer.amount, offer.buyerRegion).secondary && (
                            <span className="font-mono text-[11px] text-[#7C8EA3]">
                              {formatOfferMoney(offer.amount, offer.buyerRegion).secondary}
                            </span>
                          )}
                          {offer.isWarRaise && offer.previousAmount && (
                            <span className="font-mono text-[11px] text-[#FBBF24]">
                              ↑ desde {formatOfferMoney(offer.previousAmount, offer.buyerRegion).primary}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[#7C8EA3]">{offer.reason}</p>
                      </div>

                      <div className="mt-4 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onAcceptOffer(offer.id)}
                          className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-[#10B981] px-3 py-1.5 text-xs font-semibold text-[#062118] hover:bg-[#34D399] transition-colors cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Aceptar
                        </button>
                        <button
                          type="button"
                          onClick={() => onRejectOffer(offer.id)}
                          className="inline-flex items-center justify-center rounded-md border border-[#28384B] px-2.5 py-1.5 text-xs text-[#94A3B8] hover:border-[#EF4444]/60 hover:text-[#F87171] transition-colors cursor-pointer"
                          aria-label={`Rechazar oferta de ${offer.buyerClub}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      ) : subTab === 'preacuerdos' ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
            <span>
              Aquí gestionas jugadores <strong className="text-[#F0F4F8]">apalabrados en compra o cesión</strong> incluso cuando el mercado está cerrado.
            </span>
            <span className="font-mono text-[#60A5FA]">
              {saWindow.isOpen ? 'Ventana SA abierta — puedes ejecutar hoy' : `Próxima apertura SA: ${formatShortDateEs(saWindow.nextOpenDate)}`}
            </span>
          </div>

          {preAgreements.length === 0 ? (
            <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-10 text-center text-sm text-[#8B9CB0]">
              No tienes pre-acuerdos activos. En «Explorar», abre cualquier jugador y pulsa «Apalabrar compra» o «Apalabrar cesión».
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {preAgreements.map((pre) => (
                <div
                  key={pre.id}
                  className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-mono text-[11px] font-semibold uppercase text-[#60A5FA]">
                          {pre.dealType === 'cesion'
                            ? 'Pre-acuerdo · Cesión simple'
                            : pre.dealType === 'cesion_opcion'
                            ? 'Pre-acuerdo · Cesión + opción'
                            : pre.dealType === 'cesion_obligatoria'
                            ? 'Pre-acuerdo · Cesión obligatoria'
                            : pre.dealType === 'trueque'
                            ? `Pre-acuerdo · Trueque (${pre.swapPlayerName || 'jugador'})`
                            : 'Pre-acuerdo · Compra'}
                        </div>
                        <h3 className="font-display text-2xl font-bold text-[#F0F4F8] mt-0.5">
                          {pre.playerName}
                        </h3>
                        <p className="text-xs text-[#8B9CB0]">
                          {pre.fromClub} · {pre.position} · {pre.age}a · Med {pre.overall} / Pot {pre.potential}
                        </p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <div className="text-sm font-semibold text-[#34D399]">
                          {formatCompactEuro(pre.agreedFee)}
                        </div>
                        <div className="text-[10px] text-[#7C8EA3]">{pre.windowTarget}</div>
                      </div>
                    </div>
                    <p className="mt-2.5 text-xs text-[#CBD5E1]">{pre.statusNote}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    {onExecutePreAgreement && (
                      <button
                        type="button"
                        disabled={budget < pre.agreedFee}
                        onClick={() => onExecutePreAgreement(pre.id)}
                        className="flex-1 rounded-lg bg-[#10B981] px-3 py-2 text-xs font-semibold text-[#062118] hover:bg-[#34D399] disabled:opacity-40 cursor-pointer"
                      >
                        Cerrar y fichar ({formatCompactEuro(pre.agreedFee)})
                      </button>
                    )}
                    {onCancelPreAgreement && (
                      <button
                        type="button"
                        onClick={() => onCancelPreAgreement(pre.id)}
                        className="rounded-lg border border-[#28384B] px-3 py-2 text-xs text-[#94A3B8] hover:border-[#EF4444]/60 hover:text-[#F87171] cursor-pointer"
                      >
                        Cancelar
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
          {/* Active & Recently Resolved Bidding Wars */}
          <div className="xl:col-span-3 space-y-4">
            <div className="flex items-baseline justify-between border-b border-[#1E2B3A] pb-2">
              <h2 className="font-display text-2xl font-bold text-[#F0F4F8]">
                Guerras de pujas en vivo
              </h2>
              <span className="text-xs text-[#7C8EA3]">
                1, 2 o 3 clubes compitiendo · se resuelven jornada a jornada
              </span>
            </div>

            {activeBiddingWars.length === 0 ? (
              <div className="rounded-xl border border-[#1E2B3A] bg-[#111923] p-8 text-center text-sm text-[#8B9CB0]">
                Aún no hay pujas abiertas. Simula un partido para mover el mercado.
              </div>
            ) : (
              activeBiddingWars.map((war) => {
                const targetPlayer = globalMarket.find((m) => m.id === war.marketPlayerId);
                const cooldown = targetPlayer ? blockedNegotiations[targetPlayer.id] || 0 : 0;
                const activeCount = war.bids.filter((b) => b.status !== 'retirada').length;

                return (
                  <div
                    key={war.id}
                    className={`rounded-xl border p-4 space-y-3 ${
                      war.status === 'vendido'
                        ? 'border-[#10B981]/30 bg-[#10B981]/[0.05]'
                        : war.status === 'se_queda'
                        ? 'border-[#28384B] bg-[#0F1722] opacity-80'
                        : war.isShockDeal
                        ? 'border-[#F59E0B]/45 bg-[#111923]'
                        : 'border-[#1E2B3A] bg-[#111923]'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold text-[#F0F4F8]">{war.playerName}</h3>
                          <span className="font-mono text-xs text-[#8B9CB0]">
                            {war.position} · {war.age}a · Med {war.overall} · Pot {war.potential}
                          </span>
                          {war.isShockDeal && (
                            <span className="text-[11px] font-bold uppercase tracking-wide text-[#FBBF24]">
                              BOMBA
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#7C8EA3]">
                          Club actual: <strong className="text-[#CBD5E1]">{war.fromClub}</strong> ({getCountryName(war.originCountry)})
                        </div>
                      </div>

                      <div className="text-right font-mono text-xs">
                        {war.status === 'en_curso' ? (
                          <span className="text-[#FBBF24]">
                            {activeCount} {activeCount === 1 ? 'oferta' : 'en puja'} · {war.daysLeft !== undefined ? `${war.daysLeft}d` : `${war.roundsLeft}j`} para cierre
                          </span>
                        ) : war.status === 'vendido' ? (
                          <span className="font-semibold text-[#34D399]">FICHAJE CERRADO</span>
                        ) : (
                          <span className="text-[#94A3B8]">SE QUEDA</span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      {war.bids.map((bid, idx) => (
                        <div
                          key={`${war.id}-${bid.clubName}`}
                          className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs tabular-nums ${
                            bid.status === 'retirada'
                              ? 'border-[#1A2533] bg-[#0B1117] text-[#64748B] line-through'
                              : idx === 0
                              ? 'border-[#10B981]/35 bg-[#10B981]/[0.07] text-[#F0F4F8]'
                              : 'border-[#1E2B3A] bg-[#0D141D] text-[#CBD5E1]'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{bid.clubName}</span>
                            <span className="text-[11px] text-[#7C8EA3] uppercase no-underline">
                              {bid.region === 'europa' ? 'EU' : bid.region === 'sudamerica' ? 'SA' : 'LOC'}
                            </span>
                            {bid.status === 'subida' && (
                              <span className="text-[11px] font-semibold text-[#FBBF24]">↑ subió oferta</span>
                            )}
                            {bid.status === 'retirada' && (
                              <span className="text-[11px] text-[#F87171] no-underline">se bajó</span>
                            )}
                          </div>
                          <span className="font-mono font-semibold text-right">
                            <span className={bid.region === 'europa' && bid.status !== 'retirada' ? 'text-[#FBBF24]' : ''}>
                              {formatOfferMoney(bid.amount, bid.region).primary}
                            </span>
                            {formatOfferMoney(bid.amount, bid.region).secondary && bid.status !== 'retirada' && (
                              <span className="ml-1.5 text-[10px] font-normal text-[#7C8EA3]">
                                {formatOfferMoney(bid.amount, bid.region).secondary}
                              </span>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>

                    {war.status === 'en_curso' && targetPlayer ? (
                      <div className="flex items-center justify-end pt-1">
                        <button
                          type="button"
                          disabled={cooldown > 0}
                          onClick={() => onOpenNegotiation(targetPlayer)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#10B981] px-3.5 py-1.5 text-xs font-semibold text-[#062118] hover:bg-[#34D399] disabled:bg-[#1A2533] disabled:text-[#64748B] cursor-pointer"
                        >
                          <Handshake className="h-3.5 w-3.5" />
                          {cooldown > 0 ? `Bloqueado (${cooldown} j)` : 'Entrar a la puja'}
                        </button>
                      </div>
                    ) : war.resolutionText ? (
                      <p className="text-xs text-[#94A3B8]">{war.resolutionText}</p>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>

          {/* Live Market Feed Ticker */}
          <div className="xl:col-span-2 space-y-4">
            <div className="flex items-baseline justify-between border-b border-[#1E2B3A] pb-2">
              <h2 className="font-display text-2xl font-bold text-[#F0F4F8]">
                Últimos movimientos
              </h2>
              <span className="font-mono text-xs text-[#7C8EA3]">{marketFeed.length} eventos</span>
            </div>

            <div className="max-h-[680px] overflow-y-auto space-y-2 pr-1">
              {marketFeed.map((ev) => {
                const labelMap: Record<MarketEventType, { text: string; color: string }> = {
                  bomba: { text: 'BOMBA', color: 'text-[#FBBF24]' },
                  transfer: { text: 'FICHAJE', color: 'text-[#34D399]' },
                  puja: { text: 'PUJA', color: 'text-[#38BDF8]' },
                  retirada: { text: 'RETIRADA', color: 'text-[#F87171]' },
                  se_queda: { text: 'SE QUEDA', color: 'text-[#94A3B8]' },
                  oferta: { text: 'TU CLUB', color: 'text-[#34D399]' },
                  sondeo: { text: 'SONDEO', color: 'text-[#60A5FA]' },
                  contacto: { text: 'CONTACTO', color: 'text-[#A78BFA]' },
                  preacuerdo: { text: 'PRE-ACUERDO', color: 'text-[#38BDF8]' },
                  robo: { text: 'ROBO FICHAJE', color: 'text-[#F87171]' },
                  clausula: { text: 'CLÁUSULA', color: 'text-[#FBBF24]' },
                  rebeldia: { text: 'REBELDÍA', color: 'text-[#FB923C]' },
                  cesion_rumor: { text: 'RUMOR CESIÓN', color: 'text-[#7DD3FC]' },
                };
                const meta = labelMap[ev.type];

                return (
                  <div
                    key={ev.id}
                    className={`rounded-lg border p-3 text-xs ${
                      ev.type === 'bomba' || ev.type === 'clausula'
                        ? 'border-[#F59E0B]/40 bg-[#F59E0B]/[0.07]'
                        : ev.type === 'robo' || ev.type === 'rebeldia'
                        ? 'border-[#EF4444]/40 bg-[#EF4444]/[0.07]'
                        : 'border-[#1E2B3A] bg-[#111923]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className={`font-mono text-[10px] font-bold tracking-wider ${meta.color}`}>
                        {meta.text}
                      </span>
                      <span className="font-mono text-[10px] text-[#64748B]">
                        T{ev.season} · J{ev.round}
                      </span>
                    </div>
                    <div className="font-medium text-[#F0F4F8] leading-snug">{ev.headline}</div>
                    <div className="mt-0.5 text-[11px] text-[#7C8EA3] leading-snug">{ev.detail}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
