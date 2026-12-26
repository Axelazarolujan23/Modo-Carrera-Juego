import type { InternationalTournament, NationalTournamentId, UefaTournament } from './types';

export interface VenueInfo {
  city: string;
  country: string;
  stadium: string;
  label: string;
}

const mk = (city: string, country: string, stadium: string): VenueInfo => ({
  city,
  country,
  stadium,
  label: `${stadium} · ${city}, ${country}`,
});

export const LIBERTADORES_VENUES: VenueInfo[] = [
  mk('Montevideo', 'Uruguay', 'Estadio Centenario'),
  mk('Buenos Aires', 'Argentina', 'Estadio Monumental'),
  mk('Río de Janeiro', 'Brasil', 'Estadio Maracanã'),
  mk('Lima', 'Perú', 'Estadio Monumental'),
  mk('Santiago', 'Chile', 'Estadio Nacional'),
  mk('Guayaquil', 'Ecuador', 'Estadio Monumental Isidro Romero'),
  mk('Medellín', 'Colombia', 'Estadio Atanasio Girardot'),
  mk('Brasilia', 'Brasil', 'Estadio Mané Garrincha'),
];

export const SUDAMERICANA_VENUES: VenueInfo[] = [
  mk('Asunción', 'Paraguay', 'Estadio ueno La Nueva Olla'),
  mk('Córdoba', 'Argentina', 'Estadio Mario Alberto Kempes'),
  mk('Santa Cruz', 'Bolivia', 'Estadio Tahuichi Aguilera'),
  mk('Barranquilla', 'Colombia', 'Estadio Metropolitano'),
  mk('Quito', 'Ecuador', 'Estadio Rodrigo Paz Delgado'),
  mk('Belo Horizonte', 'Brasil', 'Estadio Mineirão'),
  mk('Montevideo', 'Uruguay', 'Estadio Centenario'),
  mk('Curitiba', 'Brasil', 'Ligga Arena'),
];

export const CHAMPIONS_VENUES: VenueInfo[] = [
  mk('Budapest', 'Hungría', 'Puskás Aréna'),
  mk('Madrid', 'España', 'Riyadh Air Metropolitano'),
  mk('Londres', 'Inglaterra', 'Wembley Stadium'),
  mk('Múnich', 'Alemania', 'Allianz Arena'),
  mk('Milán', 'Italia', 'San Siro'),
  mk('París', 'Francia', 'Stade de France'),
  mk('Lisboa', 'Portugal', 'Estádio da Luz'),
  mk('Estambul', 'Turquía', 'Atatürk Olympic Stadium'),
];

export const EUROPA_VENUES: VenueInfo[] = [
  mk('Estambul', 'Turquía', 'Beşiktaş Stadium'),
  mk('Fráncfort', 'Alemania', 'Deutsche Bank Park'),
  mk('Bilbao', 'España', 'San Mamés'),
  mk('Dublín', 'Irlanda', 'Aviva Stadium'),
  mk('Roma', 'Italia', 'Stadio Olimpico'),
  mk('Oporto', 'Portugal', 'Estádio do Dragão'),
  mk('Ámsterdam', 'Países Bajos', 'Johan Cruyff ArenA'),
  mk('Lyon', 'Francia', 'Groupama Stadium'),
];

export const CONFERENCE_VENUES: VenueInfo[] = [
  mk('Leipzig', 'Alemania', 'Red Bull Arena'),
  mk('Estambul', 'Turquía', 'Beşiktaş Park'),
  mk('Wrocław', 'Polonia', 'Tarczyński Arena'),
  mk('Atenas', 'Grecia', 'Agia Sophia Stadium'),
  mk('Sevilla', 'España', 'Estadio La Cartuja'),
  mk('Praga', 'República Checa', 'Fortuna Arena'),
  mk('Basilea', 'Suiza', 'St. Jakob-Park'),
  mk('Bruselas', 'Bélgica', 'Stade Roi Baudouin'),
];

export function getClubFinalVenue(
  cup: InternationalTournament | UefaTournament,
  season: number
): VenueInfo {
  const idx = Math.max(0, season - 1);
  if (cup === 'libertadores') return LIBERTADORES_VENUES[idx % LIBERTADORES_VENUES.length];
  if (cup === 'sudamericana') return SUDAMERICANA_VENUES[idx % SUDAMERICANA_VENUES.length];
  if (cup === 'champions') return CHAMPIONS_VENUES[idx % CHAMPIONS_VENUES.length];
  if (cup === 'europa') return EUROPA_VENUES[idx % EUROPA_VENUES.length];
  return CONFERENCE_VENUES[idx % CONFERENCE_VENUES.length];
}

export function getNextClubFinalVenue(
  cup: InternationalTournament | UefaTournament,
  season: number
): VenueInfo {
  return getClubFinalVenue(cup, season + 1);
}

const NATIONAL_HOST_ROTATIONS: Record<NationalTournamentId, string[]> = {
  mundial: [
    'Estados Unidos, México y Canadá',
    'España, Portugal y Marruecos',
    'Arabia Saudita',
    'Argentina, Uruguay y Paraguay',
  ],
  copa_america: [
    'Estados Unidos',
    'Ecuador',
    'Brasil',
    'Colombia y Perú',
  ],
  eurocopa: [
    'Alemania',
    'Reino Unido e Irlanda',
    'Italia y Turquía',
    'Francia y España',
  ],
  nations_uefa: [
    'Sede Final Four · Alemania',
    'Sede Final Four · Países Bajos',
    'Sede Final Four · Portugal',
    'Sede Final Four · España',
  ],
  nations_concacaf: [
    'Inglewood / Los Ángeles (EE. UU.)',
    'Ciudad de México (México)',
    'Miami (EE. UU.)',
    'Toronto (Canadá)',
  ],
  afcon: [
    'Kenia, Tanzania y Uganda',
    'Marruecos',
    'Egipto',
    'Senegal y Costa de Marfil',
  ],
  asian_cup: [
    'Arabia Saudita',
    'Catar',
    'Japón y Corea del Sur',
    'Australia',
  ],
  confederaciones: [
    'Sede rotativa FIFA · Tokio',
    'Sede rotativa FIFA · Doha',
    'Sede rotativa FIFA · Londres',
    'Sede rotativa FIFA · Buenos Aires',
  ],
};

export function getNationalTournamentHost(id: NationalTournamentId, seasonIndex: number): string {
  const list = NATIONAL_HOST_ROTATIONS[id] || ['Sede internacional'];
  const idx = Math.max(0, seasonIndex) % list.length;
  return list[idx];
}

export interface DrawPotItem {
  name: string;
  sublabel?: string;
}

export interface DrawPot {
  potLabel: string;
  items: DrawPotItem[];
}

export function buildDrawPots<T>(
  items: T[],
  getName: (item: T) => string,
  getSub: (item: T) => string | undefined,
  potCount = 4
): DrawPot[] {
  const safeCount = Math.max(1, potCount);
  const perPot = Math.max(1, Math.ceil(items.length / safeCount));
  const pots: DrawPot[] = [];
  for (let i = 0; i < safeCount; i++) {
    const slice = items.slice(i * perPot, (i + 1) * perPot);
    if (slice.length === 0) continue;
    pots.push({
      potLabel: `Bombo ${i + 1}`,
      items: slice.map((it) => ({ name: getName(it), sublabel: getSub(it) })),
    });
  }
  return pots;
}
