import {
  NationalConfederation,
  NationalJobProposal,
  NationalMatchResult,
  NationalPoolPlayer,
  NationalQualifierRow,
  NationalTeam,
  NationalTournamentState,
  NationalWorldState,
  Position,
} from './types';
import { FIRST_NAMES, LAST_NAMES } from './data';
import { getPlayerPhotoUrl } from './soccerWikiIndex';
import { getNationalTournamentHost } from './venues';
import { getNationalFlag } from './nationalFlags';

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

const mkTeam = (
  id: string,
  name: string,
  code: string,
  confederation: NationalConfederation,
  overall: number,
  coach: string,
  rank: number,
  qualifiedWorldCup = false
): NationalTeam => ({
  id,
  name,
  code,
  flag: getNationalFlag(name),
  confederation,
  overall,
  coach,
  rank,
  qualifiedWorldCup,
});

export const INITIAL_NATIONAL_TEAMS: NationalTeam[] = [
  // CONMEBOL (10)
  mkTeam('nt-arg', 'Argentina', 'ARG', 'CONMEBOL', 89, 'Lionel Scaloni', 1, true),
  mkTeam('nt-bra', 'Brasil', 'BRA', 'CONMEBOL', 86, 'Carlo Ancelotti', 5, true),
  mkTeam('nt-col', 'Colombia', 'COL', 'CONMEBOL', 83, 'Néstor Lorenzo', 9, true),
  mkTeam('nt-uru', 'Uruguay', 'URU', 'CONMEBOL', 83, 'Marcelo Bielsa', 11, true),
  mkTeam('nt-ecu', 'Ecuador', 'ECU', 'CONMEBOL', 80, 'Sebastián Beccacece', 24, true),
  mkTeam('nt-par', 'Paraguay', 'PAR', 'CONMEBOL', 77, 'Gustavo Alfaro', 41, true),
  mkTeam('nt-ven', 'Venezuela', 'VEN', 'CONMEBOL', 75, 'Fernando Batista', 44),
  mkTeam('nt-chi', 'Chile', 'CHI', 'CONMEBOL', 75, 'Ricardo Gareca', 46),
  mkTeam('nt-per', 'Perú', 'PER', 'CONMEBOL', 73, 'Óscar Ibáñez', 40),
  mkTeam('nt-bol', 'Bolivia', 'BOL', 'CONMEBOL', 70, 'Óscar Villegas', 79),

  // UEFA (54 — sin Rusia)
  mkTeam('nt-esp', 'España', 'ESP', 'UEFA', 89, 'Luis de la Fuente', 2, true),
  mkTeam('nt-fra', 'Francia', 'FRA', 'UEFA', 88, 'Didier Deschamps', 3, true),
  mkTeam('nt-eng', 'Inglaterra', 'ENG', 'UEFA', 87, 'Thomas Tuchel', 4, true),
  mkTeam('nt-por', 'Portugal', 'POR', 'UEFA', 86, 'Roberto Martínez', 6, true),
  mkTeam('nt-ger', 'Alemania', 'GER', 'UEFA', 85, 'Julian Nagelsmann', 8, true),
  mkTeam('nt-ned', 'Países Bajos', 'NED', 'UEFA', 84, 'Ronald Koeman', 7, true),
  mkTeam('nt-ita', 'Italia', 'ITA', 'UEFA', 83, 'Luciano Spalletti', 10),
  mkTeam('nt-bel', 'Bélgica', 'BEL', 'UEFA', 82, 'Rudi Garcia', 12, true),
  mkTeam('nt-cro', 'Croacia', 'CRO', 'UEFA', 80, 'Zlatko Dalić', 13, true),
  mkTeam('nt-sui', 'Suiza', 'SUI', 'UEFA', 79, 'Murat Yakin', 18, true),
  mkTeam('nt-aut', 'Austria', 'AUT', 'UEFA', 79, 'Ralf Rangnick', 21, true),
  mkTeam('nt-den', 'Dinamarca', 'DEN', 'UEFA', 79, 'Brian Riemer', 22),
  mkTeam('nt-nor', 'Noruega', 'NOR', 'UEFA', 79, 'Ståle Solbakken', 29, true),
  mkTeam('nt-tur', 'Turquía', 'TUR', 'UEFA', 78, 'Vincenzo Montella', 26, true),
  mkTeam('nt-swe', 'Suecia', 'SWE', 'UEFA', 77, 'Jon Dahl Tomasson', 27, true),
  mkTeam('nt-ukr', 'Ucrania', 'UKR', 'UEFA', 77, 'Serhiy Rebrov', 25),
  mkTeam('nt-cze', 'República Checa', 'CZE', 'UEFA', 76, 'Ivan Hašek', 37, true),
  mkTeam('nt-pol', 'Polonia', 'POL', 'UEFA', 76, 'Michał Probierz', 32),
  mkTeam('nt-srb', 'Serbia', 'SRB', 'UEFA', 76, 'Dragan Stojković', 33),
  mkTeam('nt-gre', 'Grecia', 'GRE', 'UEFA', 76, 'Ivan Jovanović', 38),
  mkTeam('nt-sco', 'Escocia', 'SCO', 'UEFA', 75, 'Steve Clarke', 42, true),
  mkTeam('nt-hun', 'Hungría', 'HUN', 'UEFA', 75, 'Marco Rossi', 35),
  mkTeam('nt-wal', 'Gales', 'WAL', 'UEFA', 75, 'Craig Bellamy', 29),
  mkTeam('nt-bih', 'Bosnia y Herzegovina', 'BIH', 'UEFA', 74, 'Sergej Barbarez', 54, true),
  mkTeam('nt-svk', 'Eslovaquia', 'SVK', 'UEFA', 74, 'Francesco Calzona', 43),
  mkTeam('nt-svn', 'Eslovenia', 'SVN', 'UEFA', 74, 'Matjaž Kek', 50),
  mkTeam('nt-rou', 'Rumanía', 'ROU', 'UEFA', 74, 'Mircea Lucescu', 45),
  mkTeam('nt-geo', 'Georgia', 'GEO', 'UEFA', 74, 'Willy Sagnol', 58),
  mkTeam('nt-irl', 'Irlanda', 'IRL', 'UEFA', 73, 'Heimir Hallgrímsson', 60),
  mkTeam('nt-fin', 'Finlandia', 'FIN', 'UEFA', 72, 'Jacob Friis', 62),
  mkTeam('nt-alb', 'Albania', 'ALB', 'UEFA', 72, 'Sylvinho', 65),
  mkTeam('nt-isl', 'Islandia', 'ISL', 'UEFA', 71, 'Åge Hareide', 70),
  mkTeam('nt-isr', 'Israel', 'ISR', 'UEFA', 72, 'Ran Ben Shimon', 76),
  mkTeam('nt-mne', 'Montenegro', 'MNE', 'UEFA', 71, 'Robert Prosinečki', 73),
  mkTeam('nt-mkd', 'Macedonia del Norte', 'MKD', 'UEFA', 70, 'Blagoja Milevski', 67),
  mkTeam('nt-nir', 'Irlanda del Norte', 'NIR', 'UEFA', 70, 'Michael O’Neill', 71),
  mkTeam('nt-bul', 'Bulgaria', 'BUL', 'UEFA', 69, 'Ilian Iliev', 82),
  mkTeam('nt-kos', 'Kosovo', 'KOS', 'UEFA', 70, 'Franco Foda', 99),
  mkTeam('nt-arm', 'Armenia', 'ARM', 'UEFA', 69, 'John van ’t Schip', 100),
  mkTeam('nt-aze', 'Azerbaiyán', 'AZE', 'UEFA', 68, 'Fernando Santos', 117),
  mkTeam('nt-blr', 'Bielorrusia', 'BLR', 'UEFA', 67, 'Carlos Alós', 98),
  mkTeam('nt-kaz', 'Kazajistán', 'KAZ', 'UEFA', 68, 'Ali Aliyev', 110),
  mkTeam('nt-lux', 'Luxemburgo', 'LUX', 'UEFA', 68, 'Luc Holtz', 92),
  mkTeam('nt-cyp', 'Chipre', 'CYP', 'UEFA', 67, 'Sofronis Avgousti', 129),
  mkTeam('nt-est', 'Estonia', 'EST', 'UEFA', 66, 'Jürgen Henn', 123),
  mkTeam('nt-lva', 'Letonia', 'LVA', 'UEFA', 65, 'Paolo Nicolato', 140),
  mkTeam('nt-ltu', 'Lituania', 'LTU', 'UEFA', 65, 'Edgaras Jankauskas', 142),
  mkTeam('nt-fro', 'Islas Feroe', 'FRO', 'UEFA', 64, 'Eyðun Klakstein', 137),
  mkTeam('nt-mda', 'Moldavia', 'MDA', 'UEFA', 64, 'Serghei Cleșcenco', 151),
  mkTeam('nt-mlt', 'Malta', 'MLT', 'UEFA', 62, 'Emilio De Leo', 168),
  mkTeam('nt-and', 'Andorra', 'AND', 'UEFA', 60, 'Koldo Álvarez', 171),
  mkTeam('nt-gib', 'Gibraltar', 'GIB', 'UEFA', 58, 'Julio Ribas', 196),
  mkTeam('nt-lie', 'Liechtenstein', 'LIE', 'UEFA', 57, 'Konrad Fünfstück', 204),
  mkTeam('nt-smr', 'San Marino', 'SMR', 'UEFA', 54, 'Roberto Cevoli', 210),

  // CONCACAF (8)
  mkTeam('nt-usa', 'Estados Unidos', 'USA', 'CONCACAF', 79, 'Mauricio Pochettino', 16, true),
  mkTeam('nt-mex', 'México', 'MEX', 'CONCACAF', 78, 'Javier Aguirre', 17, true),
  mkTeam('nt-can', 'Canadá', 'CAN', 'CONCACAF', 77, 'Jesse Marsch', 31, true),
  mkTeam('nt-pan', 'Panamá', 'PAN', 'CONCACAF', 74, 'Thomas Christiansen', 36, true),
  mkTeam('nt-crc', 'Costa Rica', 'CRC', 'CONCACAF', 73, 'Miguel Herrera', 49),
  mkTeam('nt-jam', 'Jamaica', 'JAM', 'CONCACAF', 72, 'Steve McClaren', 61),
  mkTeam('nt-hai', 'Haití', 'HAI', 'CONCACAF', 69, 'Sébastien Migné', 83, true),
  mkTeam('nt-cuw', 'Curazao', 'CUW', 'CONCACAF', 68, 'Dick Advocaat', 89, true),

  // CAF (24 CAN 2025 + Mundial 2026)
  mkTeam('nt-mar', 'Marruecos', 'MAR', 'CAF', 82, 'Walid Regragui', 14, true),
  mkTeam('nt-sen', 'Senegal', 'SEN', 'CAF', 81, 'Pape Thiaw', 19, true),
  mkTeam('nt-egy', 'Egipto', 'EGY', 'CAF', 79, 'Hossam Hassan', 33, true),
  mkTeam('nt-civ', 'Costa de Marfil', 'CIV', 'CAF', 79, 'Emerse Faé', 38, true),
  mkTeam('nt-nig', 'Nigeria', 'NGA', 'CAF', 79, 'Éric Chelle', 39),
  mkTeam('nt-alg', 'Argelia', 'ALG', 'CAF', 78, 'Vladimir Petković', 34, true),
  mkTeam('nt-tun', 'Túnez', 'TUN', 'CAF', 76, 'Sami Trabelsi', 47, true),
  mkTeam('nt-gha', 'Ghana', 'GHA', 'CAF', 76, 'Otto Addo', 63, true),
  mkTeam('nt-cmr', 'Camerún', 'CMR', 'CAF', 76, 'Marc Brys', 48),
  mkTeam('nt-mli', 'Malí', 'MLI', 'CAF', 75, 'Tom Saintfiet', 51),
  mkTeam('nt-bfa', 'Burkina Faso', 'BFA', 'CAF', 74, 'Brama Traoré', 66),
  mkTeam('nt-rsa', 'Sudáfrica', 'RSA', 'CAF', 74, 'Hugo Broos', 57, true),
  mkTeam('nt-cod', 'RD del Congo', 'COD', 'CAF', 74, 'Sébastien Desabre', 59, true),
  mkTeam('nt-gab', 'Gabón', 'GAB', 'CAF', 72, 'Thierry Mouyouma', 84),
  mkTeam('nt-cpv', 'Cabo Verde', 'CPV', 'CAF', 72, 'Bubista', 70, true),
  mkTeam('nt-ang', 'Angola', 'ANG', 'CAF', 72, 'Pedro Gonçalves', 85),
  mkTeam('nt-zam', 'Zambia', 'ZAM', 'CAF', 71, 'Avram Grant', 87),
  mkTeam('nt-gnq', 'Guinea Ecuatorial', 'GNQ', 'CAF', 71, 'Juan Micha', 93),
  mkTeam('nt-ben', 'Benín', 'BEN', 'CAF', 69, 'Gernot Rohr', 94),
  mkTeam('nt-uga', 'Uganda', 'UGA', 'CAF', 69, 'Paul Put', 90),
  mkTeam('nt-ken', 'Kenia', 'KEN', 'CAF', 69, 'Benni McCarthy', 102),
  mkTeam('nt-moz', 'Mozambique', 'MOZ', 'CAF', 69, 'Chiquinho Conde', 96),
  mkTeam('nt-tan', 'Tanzania', 'TAN', 'CAF', 68, 'Hemed Suleiman', 106),
  mkTeam('nt-com', 'Comoras', 'COM', 'CAF', 68, 'Stefano Cusin', 103),
  mkTeam('nt-zim', 'Zimbabue', 'ZIM', 'CAF', 67, 'Michael Nees', 121),
  mkTeam('nt-sdn', 'Sudán', 'SDN', 'CAF', 67, 'Kwesi Appiah', 113),
  mkTeam('nt-bot', 'Botsuana', 'BOT', 'CAF', 65, 'Morena Ramoreboli', 136),

  // AFC (24 Copa Asiática 2023/24 + 2027)
  mkTeam('nt-jpn', 'Japón', 'JPN', 'AFC', 82, 'Hajime Moriyasu', 15, true),
  mkTeam('nt-kor', 'Corea del Sur', 'KOR', 'AFC', 80, 'Hong Myung-bo', 22, true),
  mkTeam('nt-irn', 'Irán', 'IRN', 'AFC', 78, 'Amir Ghalenoei', 20, true),
  mkTeam('nt-aus', 'Australia', 'AUS', 'AFC', 77, 'Tony Popovic', 25, true),
  mkTeam('nt-uzb', 'Uzbekistán', 'UZB', 'AFC', 75, 'Timur Kapadze', 55, true),
  mkTeam('nt-qat', 'Catar', 'QAT', 'AFC', 74, 'Luis García', 45, true),
  mkTeam('nt-ksa', 'Arabia Saudita', 'KSA', 'AFC', 74, 'Hervé Renard', 56, true),
  mkTeam('nt-irq', 'Irak', 'IRQ', 'AFC', 73, 'Jesús Casas', 52, true),
  mkTeam('nt-jor', 'Jordania', 'JOR', 'AFC', 72, 'Jamal Sellami', 64, true),
  mkTeam('nt-uae', 'Emiratos Árabes Unidos', 'UAE', 'AFC', 72, 'Paulo Bento', 66),
  mkTeam('nt-oma', 'Omán', 'OMA', 'AFC', 70, 'Rasheed Jaber', 78),
  mkTeam('nt-bhr', 'Baréin', 'BHR', 'AFC', 70, 'Dragan Talajić', 80),
  mkTeam('nt-chn', 'China', 'CHN', 'AFC', 70, 'Branko Ivanković', 86),
  mkTeam('nt-syr', 'Siria', 'SYR', 'AFC', 69, 'José Lana', 93),
  mkTeam('nt-ple', 'Palestina', 'PLE', 'AFC', 69, 'Ihab Abu Jazar', 98),
  mkTeam('nt-tha', 'Tailandia', 'THA', 'AFC', 69, 'Masatada Ishii', 97),
  mkTeam('nt-kgz', 'Kirguistán', 'KGZ', 'AFC', 68, 'Maksim Lisitsyn', 101),
  mkTeam('nt-tjk', 'Tayikistán', 'TJK', 'AFC', 68, 'Gela Shekiladze', 104),
  mkTeam('nt-vie', 'Vietnam', 'VIE', 'AFC', 68, 'Kim Sang-sik', 108),
  mkTeam('nt-idn', 'Indonesia', 'IDN', 'AFC', 68, 'Patrick Kluivert', 120),
  mkTeam('nt-lbn', 'Líbano', 'LBN', 'AFC', 67, 'Miodrag Radulović', 115),
  mkTeam('nt-ind', 'India', 'IND', 'AFC', 66, 'Manolo Márquez', 126),
  mkTeam('nt-mas', 'Malasia', 'MAS', 'AFC', 66, 'Peter Cklamovski', 132),
  mkTeam('nt-hkg', 'Hong Kong', 'HKG', 'AFC', 64, 'Ashley Westwood', 155),
];

export const EURO_2024_GROUPS = [
  { name: 'Grupo A', teams: ['Alemania', 'Escocia', 'Hungría', 'Suiza'], topClubs: 'Bayern Múnich, Bayer Leverkusen, Celtic, Ferencváros, Bologna' },
  { name: 'Grupo B', teams: ['Albania', 'Croacia', 'España', 'Italia'], topClubs: 'Inter de Milán, FC Barcelona, Real Madrid, Dinamo Zagreb, Atalanta' },
  { name: 'Grupo C', teams: ['Dinamarca', 'Eslovenia', 'Inglaterra', 'Serbia'], topClubs: 'Manchester City, Arsenal, Estrella Roja, Brentford, RB Leipzig' },
  { name: 'Grupo D', teams: ['Austria', 'Francia', 'Países Bajos', 'Polonia'], topClubs: 'PSG, Real Madrid, RB Leipzig, Ajax, Feyenoord, Juventus' },
  { name: 'Grupo E', teams: ['Bélgica', 'Eslovaquia', 'Rumanía', 'Ucrania'], topClubs: 'Shakhtar Donetsk, Dinamo de Kiev, FCSB, Slovan Bratislava, Manchester City' },
  { name: 'Grupo F', teams: ['Georgia', 'Portugal', 'República Checa', 'Turquía'], topClubs: 'Slavia Praga, Sparta Praga, Galatasaray, Fenerbahçe, Porto, Benfica' },
];

export const COPA_AMERICA_2024_GROUPS = [
  { name: 'Grupo A', teams: ['Argentina', 'Canadá', 'Chile', 'Perú'], topClubs: 'River Plate, Universitario, Alianza Lima, Colo-Colo, CF Montréal, Inter Miami' },
  { name: 'Grupo B', teams: ['Ecuador', 'Jamaica', 'México', 'Venezuela'], topClubs: 'Independiente del Valle, Liga de Quito, Club América, Chivas, Monterrey' },
  { name: 'Grupo C', teams: ['Bolivia', 'Estados Unidos', 'Panamá', 'Uruguay'], topClubs: 'Bolívar, The Strongest, Flamengo, Peñarol, Nacional, Borussia Dortmund' },
  { name: 'Grupo D', teams: ['Brasil', 'Colombia', 'Costa Rica', 'Paraguay'], topClubs: 'Real Madrid, Flamengo, Palmeiras, Deportivo Saprissa, Herediano, Libertad' },
];

export const AFCON_2025_GROUPS = [
  { name: 'Grupo A', teams: ['Comoras', 'Malí', 'Marruecos', 'Zambia'], topClubs: 'Wydad AC, Raja Casablanca, Al-Hilal, ZESCO United, Stade Malien' },
  { name: 'Grupo B', teams: ['Angola', 'Egipto', 'Sudáfrica', 'Zimbabue'], topClubs: 'Al-Ahly, Zamalek, Mamelodi Sundowns, Orlando Pirates, Petro de Luanda' },
  { name: 'Grupo C', teams: ['Nigeria', 'Tanzania', 'Túnez', 'Uganda'], topClubs: 'Espérance de Tunis, Étoile du Sahel, Young Africans, Simba SC, Vipers SC' },
  { name: 'Grupo D', teams: ['Benín', 'Botsuana', 'RD del Congo', 'Senegal'], topClubs: 'TP Mazembe, AS Vita Club, Township Rollers, Al-Nassr, Villarreal' },
  { name: 'Grupo E', teams: ['Argelia', 'Burkina Faso', 'Guinea Ecuatorial', 'Sudán'], topClubs: 'CR Belouizdad, MC Alger, Al-Hilal Omdurmán, Al-Merrikh' },
  { name: 'Grupo F', teams: ['Camerún', 'Costa de Marfil', 'Gabón', 'Mozambique'], topClubs: 'ASEC Mimosas, Coton Sport, Black Bulls, Al-Ahli, Manchester United' },
];

export const ASIAN_CUP_2024_GROUPS = [
  { name: 'Grupo A', teams: ['Catar', 'China', 'Líbano', 'Tayikistán'], topClubs: 'Al-Sadd, Al-Duhail, Shanghai Port, Istiklol, Al-Ahed' },
  { name: 'Grupo B', teams: ['Australia', 'India', 'Siria', 'Uzbekistán'], topClubs: 'Pakhtakor, Nasaf, Mumbai City, Mohun Bagan, Melbourne City' },
  { name: 'Grupo C', teams: ['Emiratos Árabes Unidos', 'Hong Kong', 'Irán', 'Palestina'], topClubs: 'Persépolis, Esteghlal, Shabab Al-Ahli, Kitchee, Jabal Al-Mukaber' },
  { name: 'Grupo D', teams: ['Indonesia', 'Irak', 'Japón', 'Vietnam'], topClubs: 'Persib Bandung, Hanoi FC, Al-Quwa Al-Jawiya, Arsenal, Real Sociedad' },
  { name: 'Grupo E', teams: ['Baréin', 'Corea del Sur', 'Jordania', 'Malasia'], topClubs: 'Johor Darul Ta’zim, Ulsan HD, Al-Hussein, Al-Riffa, Bayern Múnich' },
  { name: 'Grupo F', teams: ['Arabia Saudita', 'Kirguistán', 'Omán', 'Tailandia'], topClubs: 'Al-Hilal, Al-Nassr, Buriram United, Dordoi Bishkek, Al-Seeb' },
];

export const UEFA_NATIONS_LEAGUE_TIERS = [
  {
    name: 'Liga A (16)',
    teams: ['Alemania', 'Bélgica', 'Bosnia y Herzegovina', 'Croacia', 'Dinamarca', 'Escocia', 'España', 'Francia', 'Hungría', 'Israel', 'Italia', 'Países Bajos', 'Polonia', 'Portugal', 'Serbia', 'Suiza'],
  },
  {
    name: 'Liga B (16)',
    teams: ['Albania', 'Austria', 'Gales', 'Georgia', 'Grecia', 'Inglaterra', 'Irlanda', 'Islandia', 'Kazajistán', 'Montenegro', 'Noruega', 'República Checa', 'Eslovenia', 'Turquía', 'Ucrania', 'Finlandia'],
  },
  {
    name: 'Liga C (16)',
    teams: ['Armenia', 'Azerbaiyán', 'Bielorrusia', 'Bulgaria', 'Chipre', 'Eslovaquia', 'Estonia', 'Islas Feroe', 'Kosovo', 'Letonia', 'Lituania', 'Luxemburgo', 'Macedonia del Norte', 'Irlanda del Norte', 'Rumanía', 'Suecia'],
  },
  {
    name: 'Liga D (6)',
    teams: ['Andorra', 'Gibraltar', 'Liechtenstein', 'Malta', 'Moldavia', 'San Marino'],
  },
];

export const UEFA_NL_QUARTERFINALISTS = [
  'Alemania', 'Bélgica', 'España', 'Francia', 'Inglaterra', 'Noruega', 'Países Bajos', 'Portugal',
];

export const WORLD_CUP_2026_GROUPS = [
  { name: 'CONCACAF Anf. (3)', teams: ['Canadá', 'Estados Unidos', 'México'] },
  { name: 'CONCACAF Clas. (3)', teams: ['Curazao', 'Haití', 'Panamá'] },
  { name: 'CONMEBOL (6)', teams: ['Argentina', 'Brasil', 'Colombia', 'Ecuador', 'Paraguay', 'Uruguay'] },
  { name: 'UEFA (16)', teams: ['Alemania', 'Austria', 'Bélgica', 'Bosnia y Herzegovina', 'Croacia', 'Escocia', 'España', 'Francia', 'Inglaterra', 'Noruega', 'Países Bajos', 'Portugal', 'República Checa', 'Suecia', 'Suiza', 'Turquía'] },
  { name: 'CAF (10)', teams: ['Argelia', 'Cabo Verde', 'Costa de Marfil', 'Egipto', 'Ghana', 'Marruecos', 'RD del Congo', 'Senegal', 'Sudáfrica', 'Túnez'] },
  { name: 'AFC (9)', teams: ['Arabia Saudita', 'Australia', 'Catar', 'Irak', 'Irán', 'Japón', 'Jordania', 'Corea del Sur', 'Uzbekistán'] },
];

const STAR_POOLS: Record<string, Array<{ name: string; club: string; pos: Position; ovr: number; age: number }>> = {
  'nt-arg': [
    { name: 'Lionel Messi', club: 'Inter Miami', pos: 'DEL', ovr: 89, age: 39 },
    { name: 'Lautaro Martínez', club: 'Inter de Milán', pos: 'DEL', ovr: 88, age: 29 },
    { name: 'Julián Álvarez', club: 'Atlético de Madrid', pos: 'DEL', ovr: 87, age: 26 },
    { name: 'Alexis Mac Allister', club: 'Liverpool', pos: 'MED', ovr: 86, age: 27 },
    { name: 'Enzo Fernández', club: 'Chelsea', pos: 'MED', ovr: 84, age: 25 },
    { name: 'Emiliano Martínez', club: 'Aston Villa', pos: 'POR', ovr: 87, age: 34 },
  ],
  'nt-bra': [
    { name: 'Vinícius Júnior', club: 'Real Madrid', pos: 'DEL', ovr: 90, age: 26 },
    { name: 'Rodrygo', club: 'Real Madrid', pos: 'DEL', ovr: 86, age: 25 },
    { name: 'Raphinha', club: 'FC Barcelona', pos: 'DEL', ovr: 87, age: 29 },
    { name: 'Alisson Becker', club: 'Liverpool', pos: 'POR', ovr: 88, age: 33 },
    { name: 'Marquinhos', club: 'PSG', pos: 'DEF', ovr: 86, age: 31 },
  ],
  'nt-col': [
    { name: 'Luis Díaz', club: 'Liverpool', pos: 'DEL', ovr: 86, age: 29 },
    { name: 'James Rodríguez', club: 'Club León', pos: 'MED', ovr: 81, age: 34 },
  ],
  'nt-ecu': [
    { name: 'Moisés Caicedo', club: 'Chelsea', pos: 'MED', ovr: 86, age: 24 },
    { name: 'Piero Hincapié', club: 'Bayer Leverkusen', pos: 'DEF', ovr: 83, age: 24 },
    { name: 'Kendry Páez', club: 'Chelsea', pos: 'MED', ovr: 78, age: 19 },
  ],
  'nt-esp': [
    { name: 'Lamine Yamal', club: 'FC Barcelona', pos: 'DEL', ovr: 89, age: 19 },
    { name: 'Rodri', club: 'Manchester City', pos: 'MED', ovr: 91, age: 30 },
    { name: 'Pedri', club: 'FC Barcelona', pos: 'MED', ovr: 88, age: 23 },
  ],
  'nt-fra': [
    { name: 'Kylian Mbappé', club: 'Real Madrid', pos: 'DEL', ovr: 91, age: 27 },
    { name: 'Ousmane Dembélé', club: 'PSG', pos: 'DEL', ovr: 87, age: 29 },
    { name: 'William Saliba', club: 'Arsenal', pos: 'DEF', ovr: 87, age: 25 },
  ],
  'nt-eng': [
    { name: 'Jude Bellingham', club: 'Real Madrid', pos: 'MED', ovr: 90, age: 23 },
    { name: 'Harry Kane', club: 'Bayern Múnich', pos: 'DEL', ovr: 89, age: 33 },
    { name: 'Bukayo Saka', club: 'Arsenal', pos: 'DEL', ovr: 88, age: 25 },
  ],
  'nt-nor': [
    { name: 'Erling Haaland', club: 'Manchester City', pos: 'DEL', ovr: 91, age: 26 },
    { name: 'Martin Ødegaard', club: 'Arsenal', pos: 'MED', ovr: 88, age: 27 },
  ],
  'nt-por': [
    { name: 'Cristiano Ronaldo', club: 'Al-Nassr', pos: 'DEL', ovr: 84, age: 41 },
    { name: 'Bruno Fernandes', club: 'Manchester United', pos: 'MED', ovr: 87, age: 32 },
    { name: 'Rafael Leão', club: 'AC Milan', pos: 'DEL', ovr: 85, age: 27 },
  ],
};

export const WORLD_CUP_SLOTS: Record<NationalConfederation, number> = {
  CONMEBOL: 6,
  UEFA: 16,
  CONCACAF: 6,
  CAF: 10,
  AFC: 9,
};

export function getRequiredRepForTeam(team: NationalTeam): number {
  if (team.overall >= 85) return 82;
  if (team.overall >= 80) return 75;
  if (team.overall >= 75) return 68;
  if (team.overall >= 70) return 60;
  return 50;
}

export function getFifaWindowStatus(isoDate: string): {
  active: boolean;
  label: string;
  daysLeft: number;
  phase: 'eliminatorias' | 'nations' | 'torneo_mayor' | 'amistoso';
} | null {
  const [, mStr, dStr] = isoDate.split('-');
  const m = Number(mStr);
  const d = Number(dStr);

  if (m === 3 && d >= 22 && d <= 31) {
    return { active: true, label: 'Fecha FIFA de Marzo · Cuartos Nations / Cierre Elim.', daysLeft: Math.max(1, 31 - d), phase: 'eliminatorias' };
  }
  if (m === 6 && d >= 1 && d <= 13) {
    return { active: true, label: 'Final Four UEFA Nations League (9–13 jun)', daysLeft: Math.max(1, 14 - d), phase: 'nations' };
  }
  if ((m === 6 && d >= 19) || (m === 7 && d <= 17)) {
    const daysLeft = m === 6 ? 30 - d + 17 : Math.max(1, 18 - d);
    return { active: true, label: 'Ventana de Torneos Mayores (CAN / Mundial / Copa América)', daysLeft, phase: 'torneo_mayor' };
  }
  if (m === 9 && d >= 24) {
    return { active: true, label: 'Fecha FIFA de Septiembre · Nations League / Elim.', daysLeft: Math.max(1, 31 - d), phase: 'nations' };
  }
  if (m === 10 && d >= 8 && d <= 17) {
    return { active: true, label: 'Fecha FIFA de Octubre · Nations League', daysLeft: Math.max(1, 18 - d), phase: 'nations' };
  }
  if (m === 11 && d >= 10 && d <= 18) {
    return { active: true, label: 'Fecha FIFA de Noviembre · Cierre grupos Nations', daysLeft: Math.max(1, 19 - d), phase: 'eliminatorias' };
  }
  if ((m === 12 && d >= 23) || (m === 1 && d <= 21)) {
    const daysLeft = m === 12 ? 31 - d + 21 : Math.max(1, 22 - d);
    return { active: true, label: 'Copa Asiática AFC (23 dic – 21 ene)', daysLeft, phase: 'torneo_mayor' };
  }
  return null;
}

export function generateNationalProposals(
  teams: NationalTeam[],
  managerRep: number,
  trophies: number
): NationalJobProposal[] {
  const effectiveScore = managerRep + trophies * 3;
  const eligible = teams.filter((t) => {
    const req = getRequiredRepForTeam(t);
    return effectiveScore >= req - 10 && effectiveScore <= req + 24;
  });
  const pool = eligible.length >= 3 ? eligible : teams.filter((t) => t.overall <= 74);
  const picked = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);

  return picked.map((t, idx) => {
    const req = getRequiredRepForTeam(t);
    return {
      id: `nprop-${t.id}-${Date.now()}-${idx}`,
      teamId: t.id,
      teamName: t.name,
      flag: t.flag || getNationalFlag(t.name),
      confederation: t.confederation,
      overall: t.overall,
      rank: t.rank,
      objective:
        t.overall >= 82
          ? 'Llegar mínimo a semifinales del torneo continental'
          : t.overall >= 74
          ? 'Clasificar al Mundial y competir en fase de grupos'
          : 'Subir en el ranking FIFA y dar salto competitivo',
      salaryBonus: Math.round((t.overall * 1400 + (100 - t.rank) * 500) / 1000) * 1000,
      minRepRequired: req,
      source: 'invitacion',
      status: 'pendiente',
      note: 'La federación sigue tu campaña y te envió una propuesta formal.',
    };
  });
}

export function applyForNationalTeam(
  world: NationalWorldState,
  teamId: string,
  managerRep: number,
  trophies: number
): { nextWorld: NationalWorldState; accepted: boolean; message: string } {
  const team = world.teams.find((t) => t.id === teamId);
  if (!team) return { nextWorld: world, accepted: false, message: 'Selección no encontrada.' };

  const req = getRequiredRepForTeam(team);
  const score = managerRep + trophies * 4;
  const existing = world.proposals || [];

  if (score + 4 < req) {
    const rejected: NationalJobProposal = {
      id: `nprop-rej-${team.id}-${Date.now()}`,
      teamId: team.id,
      teamName: team.name,
      flag: team.flag || getNationalFlag(team.name),
      confederation: team.confederation,
      overall: team.overall,
      rank: team.rank,
      objective: '—',
      salaryBonus: 0,
      minRepRequired: req,
      source: 'postulacion',
      status: 'rechazada',
      note: `Tu reputación (${Math.round(managerRep)}) no alcanza aún el perfil exigido (${req}+). Suma títulos o campañas destacadas.`,
    };
    return {
      nextWorld: {
        ...world,
        proposals: [rejected, ...existing.filter((p) => p.teamId !== team.id)].slice(0, 8),
        scoutedLog: [
          `Postulación rechazada: la federación de ${team.flag} ${team.name} exige Rep. ${req}+ (tienes ${Math.round(managerRep)}).`,
          ...world.scoutedLog,
        ].slice(0, 14),
      },
      accepted: false,
      message: `${team.flag} ${team.name} rechazó tu postulación (exigen Rep. ${req}+).`,
    };
  }

  const offer: NationalJobProposal = {
    id: `nprop-app-${team.id}-${Date.now()}`,
    teamId: team.id,
    teamName: team.name,
    flag: team.flag || getNationalFlag(team.name),
    confederation: team.confederation,
    overall: team.overall,
    rank: team.rank,
    objective:
      team.overall >= 82
        ? 'Pelear el título continental y clasificar con holgura'
        : team.overall >= 74
        ? 'Clasificar al Mundial 2026/2030'
        : 'Crecer en eliminatorias y foguear Sub-23',
    salaryBonus: Math.round((team.overall * 1300 + (100 - Math.min(95, team.rank)) * 450) / 1000) * 1000,
    minRepRequired: req,
    source: 'postulacion',
    status: 'pendiente',
    note: `Tras tu postulación, ${team.name} abrió negociación formal contigo.`,
  };

  return {
    nextWorld: {
      ...world,
      proposals: [offer, ...existing.filter((p) => p.teamId !== team.id)].slice(0, 8),
      scoutedLog: [
        `¡Negociación abierta! ${team.flag} ${team.name} evaluó tu perfil y te envió una oferta formal.`,
        ...world.scoutedLog,
      ].slice(0, 14),
    },
    accepted: true,
    message: `¡${team.flag} ${team.name} aceptó entrevistarte! Revisa su propuesta arriba.`,
  };
}

export function generateNationalPool(teamId: string, teamOverall: number): NationalPoolPlayer[] {
  const stars = STAR_POOLS[teamId] || [];
  const pool: NationalPoolPlayer[] = [];

  stars.forEach((s, idx) => {
    pool.push({
      id: `np-star-${teamId}-${idx}`,
      name: s.name,
      club: s.club,
      position: s.pos,
      overall: s.ovr,
      age: s.age,
      fitness: 88 + Math.floor(Math.random() * 12),
      form: idx < 3 ? 'Excelente' : 'Buena',
      calledUp: true,
      youthLevel: s.age <= 20 ? 'Sub-20' : s.age <= 23 ? 'Sub-23' : 'Mayor',
      photoUrl: getPlayerPhotoUrl(s.name),
    });
  });

  const positions: Position[] = ['POR', 'DEF', 'DEF', 'DEF', 'MED', 'MED', 'MED', 'DEL', 'DEL'];
  const clubsSample = ['Liga local', 'Premier League', 'LaLiga', 'Serie A', 'Brasileirão', 'Liga Profesional', 'Bundesliga', 'Ligue 1'];

  while (pool.length < 42) {
    const idx = pool.length;
    const pos = positions[idx % positions.length];
    const youthLevel: 'Sub-20' | 'Sub-23' | 'Mayor' =
      idx >= 36 ? 'Sub-20' : idx >= 30 ? 'Sub-23' : 'Mayor';
    const age =
      youthLevel === 'Sub-20'
        ? 18 + Math.floor(Math.random() * 3)
        : youthLevel === 'Sub-23'
        ? 21 + Math.floor(Math.random() * 3)
        : 24 + Math.floor(Math.random() * 10);
    const ovrDelta =
      youthLevel === 'Sub-20' ? -10 : youthLevel === 'Sub-23' ? -6 : -3 + Math.floor(Math.random() * 5);
    const overall = Math.max(63, Math.min(89, teamOverall + ovrDelta));
    pool.push({
      id: `np-${teamId}-${idx}`,
      name: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
      club: pick(clubsSample),
      position: pos,
      overall,
      age,
      fitness: 78 + Math.floor(Math.random() * 22),
      form: Math.random() < 0.3 ? 'Excelente' : Math.random() < 0.72 ? 'Buena' : 'Regular',
      calledUp: pool.filter((p) => p.calledUp).length < 23 && youthLevel === 'Mayor',
      youthLevel,
    });
  }

  return pool.sort((a, b) => Number(b.calledUp) - Number(a.calledUp) || b.overall - a.overall);
}

export function buildInitialNationalWorld(year = 2026): NationalWorldState {
  const confs: NationalConfederation[] = ['CONMEBOL', 'UEFA', 'CONCACAF', 'CAF', 'AFC'];
  const qualifiers = {} as Record<NationalConfederation, NationalQualifierRow[]>;

  for (const conf of confs) {
    qualifiers[conf] = INITIAL_NATIONAL_TEAMS.filter((t) => t.confederation === conf).map((t) => ({
      teamId: t.id,
      name: t.name,
      code: t.code,
      overall: t.overall,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      points: 0,
      qualified: Boolean(t.qualifiedWorldCup),
    }));
  }

  const seasonIdx = Math.max(0, year - 2026);
  const tournaments: NationalTournamentState[] = [
    {
      id: 'nations_uefa',
      name: 'UEFA Nations League',
      year: 2027,
      region: 'UEFA',
      status: 'en_curso',
      host: getNationalTournamentHost('nations_uefa', seasonIdx),
      startDate: '2026-09-24',
      endDate: '2027-06-13',
      participantsCount: 54,
      formatNote: '54 selecciones (Rusia suspendida) en 4 divisiones. Cuartos: 25–30 mar 2027. Final Four: 9–13 jun 2027.',
      quarterfinalists: UEFA_NL_QUARTERFINALISTS,
      groups: UEFA_NATIONS_LEAGUE_TIERS,
      semifinals: [],
    },
    {
      id: 'eurocopa',
      name: 'Eurocopa UEFA',
      year: 2024,
      region: 'UEFA',
      status: 'programado',
      host: getNationalTournamentHost('eurocopa', seasonIdx),
      startDate: '2028-06-09',
      endDate: '2028-07-09',
      participantsCount: 24,
      formatNote: '24 selecciones en 6 grupos exactos (referencia Eurocopa 2024) con clubes de mayor presencia.',
      groups: EURO_2024_GROUPS,
      semifinals: [],
    },
    {
      id: 'copa_america',
      name: 'CONMEBOL Copa América',
      year: 2024,
      region: 'CONMEBOL + CONCACAF',
      status: 'programado',
      host: getNationalTournamentHost('copa_america', seasonIdx),
      startDate: '2028-06-15',
      endDate: '2028-07-16',
      participantsCount: 16,
      formatNote: '10 CONMEBOL + 6 invitados CONCACAF en 4 grupos exactos.',
      groups: COPA_AMERICA_2024_GROUPS,
      semifinals: [],
    },
    {
      id: 'afcon',
      name: 'Copa Africana de Naciones (CAN)',
      year: 2025,
      region: 'CAF',
      status: 'programado',
      host: 'Marruecos (próx. Kenia, Tanzania y Uganda 2027)',
      startDate: '2027-06-19',
      endDate: '2027-07-17',
      participantsCount: 24,
      formatNote: '24 selecciones en 6 grupos exactos (edición Marruecos 2025). Edición 2027 cierra el 17 jul 2027.',
      groups: AFCON_2025_GROUPS,
      semifinals: [],
    },
    {
      id: 'asian_cup',
      name: 'Copa Asiática de la AFC',
      year: 2024,
      region: 'AFC',
      status: 'programado',
      host: 'Catar (próx. Arabia Saudita dic 2027)',
      startDate: '2027-12-23',
      endDate: '2028-01-21',
      participantsCount: 24,
      formatNote: '24 selecciones en 6 grupos exactos (edición Catar 2023/24). Próxima edición: 23 dic 2027 – 21 ene 2028.',
      groups: ASIAN_CUP_2024_GROUPS,
      semifinals: [],
    },
    {
      id: 'mundial',
      name: 'Copa Mundial de la FIFA',
      year: 2026,
      region: 'Global (sin OFC)',
      status: 'programado',
      host: getNationalTournamentHost('mundial', seasonIdx),
      startDate: '2026-06-11',
      endDate: '2026-07-19',
      participantsCount: 47,
      formatNote: '47 selecciones clasificadas (Oceanía excluida).',
      groups: WORLD_CUP_2026_GROUPS,
      semifinals: [],
    },
    {
      id: 'nations_concacaf',
      name: 'CONCACAF Nations League',
      year: 2027,
      region: 'CONCACAF',
      status: 'en_curso',
      host: getNationalTournamentHost('nations_concacaf', seasonIdx),
      startDate: '2026-09-01',
      endDate: '2027-03-30',
      participantsCount: 41,
      formatNote: '41 selecciones CONCACAF. Fase final resuelta en marzo 2027.',
      semifinals: [],
    },
    {
      id: 'confederaciones',
      name: 'Copa Confederaciones',
      year: 2029,
      region: 'Global (sin OFC)',
      status: 'programado',
      host: getNationalTournamentHost('confederaciones', seasonIdx),
      startDate: '2029-06-15',
      endDate: '2029-07-02',
      participantsCount: 8,
      formatNote: 'Campeones continentales + anfitrión + campeón del Mundo (sede rotativa).',
      semifinals: [],
    },
  ];

  return {
    teams: INITIAL_NATIONAL_TEAMS,
    qualifiers,
    tournaments,
    activeWindow: null,
    managedTeamId: null,
    pool: [],
    proposals: generateNationalProposals(INITIAL_NATIONAL_TEAMS, 64, 0),
    scoutedLog: [
      'Las federaciones te evalúan por reputación y títulos: revisa tus propuestas formales o postula al banquillo.',
      'Cuando llega una Fecha FIFA, la selección pasa a ser tu prioridad principal sobre el club.',
    ],
    results: [],
  };
}

function simSingleMatchScore(aOvr: number, bOvr: number): [number, number] {
  const diff = (aOvr - bOvr) * 0.08;
  const sa = Math.max(0, Math.round(1.15 + diff + Math.random() * 1.9));
  const sb = Math.max(0, Math.round(1.05 - diff + Math.random() * 1.9));
  return [sa, sb];
}

export function advanceNationalWorldByRound(
  current: NationalWorldState | undefined,
  isoDate: string,
  round: number,
  year: number
): NationalWorldState {
  const base = current || buildInitialNationalWorld(year);
  const windowInfo = getFifaWindowStatus(isoDate);
  const winKey = `${year}-${isoDate.slice(5, 7)}-${round}`;

  const nextQualifiers: Record<NationalConfederation, NationalQualifierRow[]> = {
    CONMEBOL: base.qualifiers.CONMEBOL.map((r) => ({ ...r })),
    UEFA: base.qualifiers.UEFA.map((r) => ({ ...r })),
    CONCACAF: base.qualifiers.CONCACAF.map((r) => ({ ...r })),
    CAF: base.qualifiers.CAF.map((r) => ({ ...r })),
    AFC: base.qualifiers.AFC.map((r) => ({ ...r })),
  };

  if (round % 2 === 0) {
    (Object.keys(nextQualifiers) as NationalConfederation[]).forEach((conf) => {
      const rows = nextQualifiers[conf];
      const shuffled = [...rows].sort(() => Math.random() - 0.5);
      for (let i = 0; i + 1 < shuffled.length; i += 2) {
        const a = shuffled[i];
        const b = shuffled[i + 1];
        const [sa, sb] = simSingleMatchScore(a.overall + 1, b.overall);
        a.played += 1; b.played += 1;
        a.gf += sa; a.ga += sb;
        b.gf += sb; b.ga += sa;
        if (sa > sb) { a.won += 1; a.points += 3; b.lost += 1; }
        else if (sb > sa) { b.won += 1; b.points += 3; a.lost += 1; }
        else { a.drawn += 1; b.drawn += 1; a.points += 1; b.points += 1; }
      }
      rows.sort((x, y) => y.points - x.points || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf);
      const slots = WORLD_CUP_SLOTS[conf];
      rows.forEach((r, idx) => { r.qualified = idx < slots; });
    });
  }

  const seasonIdx = Math.max(0, year - 2026);
  const nextTournaments = base.tournaments.map((t) => {
    const start = t.startDate || `${t.year}-06-15`;
    const end = t.endDate || `${t.year}-07-15`;
    const rotatedHost = t.host || getNationalTournamentHost(t.id, seasonIdx);

    if (isoDate >= end && t.status !== 'finalizado') {
      const pool =
        t.id === 'copa_america'
          ? nextQualifiers.CONMEBOL
          : t.id === 'eurocopa'
          ? nextQualifiers.UEFA
          : t.id === 'nations_uefa'
          ? nextQualifiers.UEFA.filter((r) => UEFA_NL_QUARTERFINALISTS.includes(r.name))
          : t.id === 'nations_concacaf'
          ? nextQualifiers.CONCACAF
          : t.id === 'afcon'
          ? nextQualifiers.CAF
          : t.id === 'asian_cup'
          ? nextQualifiers.AFC
          : [
              ...nextQualifiers.CONMEBOL.slice(0, 6),
              ...nextQualifiers.UEFA.slice(0, 8),
              ...nextQualifiers.CAF.slice(0, 4),
              ...nextQualifiers.AFC.slice(0, 4),
              ...nextQualifiers.CONCACAF.slice(0, 4),
            ];
      const top = [...(pool.length >= 2 ? pool : nextQualifiers.CONMEBOL)].sort(
        (a, b) => b.overall + Math.random() * 6 - (a.overall + Math.random() * 6)
      );
      return {
        ...t,
        host: rotatedHost,
        status: 'finalizado' as const,
        champion: top[0]?.name || 'España',
        finalist: top[1]?.name || 'Argentina',
        semifinals: top.slice(0, 4).map((x) => x.name),
      };
    }

    if (isoDate >= start && isoDate < end && t.status === 'programado') {
      return { ...t, host: rotatedHost, status: 'en_curso' as const };
    }

    return { ...t, host: rotatedHost };
  });

  const scoutedLog = [...base.scoutedLog];
  if (base.managedTeamId && base.pool.length > 0 && !windowInfo && round % 2 === 1) {
    const sample = pick(base.pool);
    scoutedLog.unshift(
      `J${round}: Cuerpo técnico siguió a ${sample.name} (${sample.club}) · Estado físico ${sample.fitness}% (${sample.youthLevel}).`
    );
  }

  return {
    ...base,
    qualifiers: nextQualifiers,
    tournaments: nextTournaments,
    activeWindow: windowInfo,
    scoutedLog: scoutedLog.slice(0, 14),
    lastWindowKey: winKey,
  };
}

export function playNationalWindowMatch(
  world: NationalWorldState,
  isoDate: string
): { nextWorld: NationalWorldState; result: NationalMatchResult | null } {
  if (!world.managedTeamId) return { nextWorld: world, result: null };
  const team = world.teams.find((t) => t.id === world.managedTeamId);
  if (!team) return { nextWorld: world, result: null };

  const rivals = world.teams.filter(
    (t) => t.id !== team.id && (Math.random() < 0.7 ? t.confederation === team.confederation : true)
  );
  const opponent = pick(rivals);
  const calledAvg =
    world.pool.filter((p) => p.calledUp).reduce((acc, p) => acc + p.overall, 0) /
    Math.max(1, world.pool.filter((p) => p.calledUp).length);
  const effectiveOvr = Math.round(team.overall * 0.65 + (calledAvg || team.overall) * 0.35);
  const isHome = Math.random() < 0.5;
  const [sa, sb] = simSingleMatchScore(effectiveOvr + (isHome ? 2 : 0), opponent.overall + (isHome ? 0 : 2));
  const outcome: 'V' | 'E' | 'D' = sa > sb ? 'V' : sa < sb ? 'D' : 'E';
  const compLabel =
    world.activeWindow?.phase === 'torneo_mayor'
      ? 'Torneo Mayor FIFA'
      : world.activeWindow?.phase === 'nations'
      ? `${team.confederation} Nations League`
      : world.activeWindow?.phase === 'amistoso'
      ? 'Amistoso Fecha FIFA'
      : `Eliminatorias ${team.confederation}`;

  const result: NationalMatchResult = {
    id: `nm-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    date: isoDate,
    label: world.activeWindow?.label || 'Fecha FIFA',
    competition: compLabel,
    opponent: opponent.name,
    homeScore: isHome ? sa : sb,
    awayScore: isHome ? sb : sa,
    isHome,
    outcome,
  };

  const nextQualifiers = { ...world.qualifiers };
  if (opponent.confederation === team.confederation) {
    nextQualifiers[team.confederation] = nextQualifiers[team.confederation]
      .map((row) => {
        if (row.teamId === team.id) {
          return {
            ...row,
            played: row.played + 1,
            won: row.won + (outcome === 'V' ? 1 : 0),
            drawn: row.drawn + (outcome === 'E' ? 1 : 0),
            lost: row.lost + (outcome === 'D' ? 1 : 0),
            gf: row.gf + sa,
            ga: row.ga + sb,
            points: row.points + (outcome === 'V' ? 3 : outcome === 'E' ? 1 : 0),
          };
        }
        return row;
      })
      .sort((x, y) => y.points - x.points || (y.gf - y.ga) - (x.gf - x.ga));
  }

  return {
    nextWorld: {
      ...world,
      qualifiers: nextQualifiers,
      results: [result, ...world.results].slice(0, 20),
      scoutedLog: [
        `${result.competition}: ${team.flag || ''} ${team.name} ${sa}-${sb} ${opponent.flag || ''} ${opponent.name} (${outcome}).`,
        ...world.scoutedLog,
      ].slice(0, 14),
    },
    result,
  };
}

export function organizeNationalFriendly(
  world: NationalWorldState,
  opponentId: string,
  isoDate: string,
  isHome: boolean
): { nextWorld: NationalWorldState; result: NationalMatchResult | null } {
  if (!world.managedTeamId) return { nextWorld: world, result: null };
  const team = world.teams.find((t) => t.id === world.managedTeamId);
  const opponent = world.teams.find((t) => t.id === opponentId && t.id !== team?.id);
  if (!team || !opponent) return { nextWorld: world, result: null };

  const calledAvg =
    world.pool.filter((p) => p.calledUp).reduce((acc, p) => acc + p.overall, 0) /
    Math.max(1, world.pool.filter((p) => p.calledUp).length);
  const effectiveOvr = Math.round(team.overall * 0.65 + (calledAvg || team.overall) * 0.35);
  const [sa, sb] = simSingleMatchScore(effectiveOvr + (isHome ? 2 : 0), opponent.overall + (isHome ? 0 : 2));
  const outcome: 'V' | 'E' | 'D' = sa > sb ? 'V' : sa < sb ? 'D' : 'E';

  const result: NationalMatchResult = {
    id: `nf-${Date.now()}-${Math.floor(Math.random() * 999)}`,
    date: isoDate,
    label: isHome ? 'Amistoso Internacional (Local)' : 'Amistoso Internacional (Visitante)',
    competition: 'Amistoso Organizado',
    opponent: opponent.name,
    homeScore: isHome ? sa : sb,
    awayScore: isHome ? sb : sa,
    isHome,
    outcome,
  };

  return {
    nextWorld: {
      ...world,
      results: [result, ...world.results].slice(0, 20),
      scoutedLog: [
        `Amistoso pactado: ${team.flag || ''} ${team.name} ${sa}-${sb} ${opponent.flag || ''} ${opponent.name} (${isHome ? 'Local' : 'Visitante'}).`,
        ...world.scoutedLog,
      ].slice(0, 14),
    },
    result,
  };
}
