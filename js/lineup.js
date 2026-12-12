// Zenderselectie op basis van de publieke playlists van iptv-org
// (https://github.com/iptv-org/iptv). Die playlists bevatten zowel officiële,
// gratis streams als herdistributies van betaalzenders door derden. Deze module
// kiest per land maximaal 30 zenders en laat alleen streams door die door de
// omroep zelf of door een officieel gratis platform (FAST) worden aangeboden.
// js/health.js (elke 6 uur bijgewerkt door tools/check-streams.mjs) zegt welke
// streams niet werken; die worden overgeslagen.
import HEALTH from './health.js';

const asSets = (h) => ({ dead: new Set(h?.dead || []), nocors: new Set(h?.nocors || []) });
const DEFAULT_HEALTH = asSets(HEALTH);

export const PLAYLIST_URL = (file) => (file.startsWith('https://') ? file
  : `https://raw.githubusercontent.com/iptv-org/iptv/master/streams/${file}.m3u`);
const MOVIE_WORDS = /movie|film|cinema|kino|western|horror|thriller|cine\b|ciné/i;
const CAT = (c) => CATEGORY(c);
const FAST_FILE = /^[a-z]{2}_(samsung|xumo|roku|plex|tubi|vizio|rakuten)$/;
const NATURE = /nature|wildlife|inwild|real wild|terra mater|\bearth\b|animal|planet|ocean|\bpets?\b|outdoor|safari|bird|\bfish|garden|\bzoo|marine|reef|forest/i;
const ODD = /paranormal|ghost|myster|ufo|alien|weird|strange|odd|bounty|pawn|tiny house|awesome|fail|retro|arcade|game ?show|bob ross|chess|poker|magic|unsolved|monster|truck|auction|storage|whisperer|mst3k|mystery science|doctor who|bigfoot|conspir|crime|jail|survivor|wipeout|wheel|jeopardy|price is|antique|hoarder|ripley|unexplained|cryptid|haunt|science fiction|sci-fi|cult|b-movie|anime|cartoon|kung ?fu|wrestling|strongman|lumberjack|rodeo|bull|dog show|cat video|pet collective/i;
const VARIANT = /(\s+(au|br|de|es|fr|it|uk|us|usa|ca|en|italy|poland|polska|france|germany|deutschland|spain|españa|brasil|brazil|international|intl|australia|canada|latino|latam|mexico|alto adige|sudtirol|south tyrol|moldova|turkiye|east|west|asia|europe|emea|live event|sd|hd|pol))+$/i;
// FAST-platforms waarvan de thema's hun zenders halen (met reclame, gratis en legaal).
const FAST = ['us_samsung', 'us_xumo', 'us_roku', 'us_plex', 'us_tubi', 'us_vizio', 'uk_samsung', 'uk_rakuten', 'ca_samsung', 'au_samsung'];
const CATEGORY = (c) => `https://raw.githubusercontent.com/iptv-org/iptv/gh-pages/categories/${c}.m3u`;

export const MAX_PER_COUNTRY = 30;

const MOVIE_LIKE = /movie|film|cinema|kino|western|horror|thriller|cine\b|ciné|shudder|scares|scream|flix|romanc|crackle|grjngo|\bamc\b/i;
const MUSICY = /music|vevo|mtv|hits|radio|stingray|qello|concert|xite|trace|\bnow\b|\bfm\b|jukebox|karaoke|beats|jazz|rock|pop\b|country|hip.?hop|dance|classical/i;
const MOVIE_FAST = ['us_samsung', 'us_vizio', 'us_tubi', 'us_roku', 'us_xumo', 'us_plex', 'uk_samsung', 'au_samsung', 'de_rakuten', 'uk_rakuten'];
// Bouwstenen voor de lijsten hieronder. `all` = bronnen waarvan elke zender meetelt.
function theme(code, cats, match, excl, { all = [], geo = false } = {}) {
  return { code, max: 40, open: true, theme: true, excl, geo,
    files: [...all, ...[...cats, ...FAST].filter((f) => !all.includes(f)).map((file) => ({ file, match }))] };
}
const movie = (code, genre, genreOnly = false) => ({ code, max: 40, open: true, theme: true, excl: 'movies',
  files: [{ file: CAT('movies'), match: genre }, ...MOVIE_FAST.map((file) => ({ file, match: [genreOnly ? MOVIE_LIKE : MOVIE_WORDS, genre] }))] });
const music = (code, genre) => ({ code, max: 40, open: true, theme: true, excl: 'music',
  files: [{ file: CAT('music'), match: genre }, ...FAST.map((file) => ({ file, match: [MUSICY, genre] }))] });
const news = (code, match, id) => ({ code, max: 40, open: true, excl: 'news', files: [{ file: CAT('news'), match, id }] });

export const COUNTRIES = [
  { code: 'nl', label: 'Nederland', flag: '🇳🇱' },
  { code: 'uk', label: 'Verenigd Koninkrijk', flag: '🇬🇧' },
  { code: 'us', label: 'Verenigde Staten', flag: '🇺🇸' },
  // Ontdek: gratis kanalen met reclame (Samsung TV Plus, Rakuten TV e.d.).
  { code: 'free', label: 'Ontdek', flag: '✨', max: 90,
    files: ['nl_samsung', 'be_samsung', 'nl', 'de_samsung', 'uk_samsung', 'uk_rakuten', 'us_samsung', 'us_xumo', 'us_roku', 'us_plex', 'ca_samsung'] },
  // Nieuwszenders van over de hele wereld en gratis filmzenders.
  { code: 'news', label: 'Nieuws', flag: '📰', max: 70, files: [CATEGORY('news')] },
  { code: 'movies', label: 'Films', flag: '🎬', max: 70,
    files: [CATEGORY('movies'), ...['us_samsung', 'us_vizio', 'us_tubi', 'us_roku', 'us_xumo',
      'uk_samsung', 'au_samsung', 'de_rakuten'].map((file) => ({ file, match: MOVIE_WORDS }))] },

  // Thema's (Ontdek en Docu), films, muziek en nieuws in subcategorieën. Ze komen uit
  // de categorie-playlists van iptv-org en de FAST-platforms. Lijsten met dezelfde
  // `excl` delen geen zenders: de eerste lijst (in deze volgorde) die past, krijgt hem.
  // Adult Swim: de officiële streams van Warner Bros. Discovery (alleen te zien in de VS).
  theme('adultswim', ['us', CAT('animation'), CAT('comedy')], /adult ?swim/i, 'themes', { geo: true }),
  theme('kids', [CAT('kids'), CAT('animation')], /kids|cartoon|anim|toon|junior|baby|lego|pokemon|moonbug|ryan|sesame|teletubb|paw patrol|peppa|happy kids|ninjago|barney|zoo moo|duck ?tv|bluey/i, 'themes'),
  theme('games', [CAT('entertainment'), CAT('classic')], /game ?show|quiz|jeopardy|wheel of|price is|family feud|deal or no|millionaire|buzzr|name game|poker|chess|bingo|let'?s make a deal|match game|press your luck/i, 'themes'),
  theme('sport', [CAT('sports'), CAT('outdoor')], /sport|red bull|strongman|fifa|pickleball|surf|skate|fight|boxing|wrestl|extreme|golf|tennis|racing|nfl|nba|mlb|nhl|pga|olymp|athlet|ski|bike|climb|marathon|stadium/i, 'themes'),
  theme('crime', [CAT('documentary'), CAT('entertainment'), CAT('series')], /crime|cops|court|detective|murder|forensic|jail|prison|fbi|csi|unsolved|homicide|killer|investigat|live ?pd|cold case|law ?&|dateline|48 hours|bounty/i, 'themes'),
  theme('cars', [CAT('auto'), CAT('documentary')], /motor|\bcars?\b|auto|garage|top gear|truck|racing|drive|wheels|speed|mech|aviation|\bplanes?\b|\btrains?\b|machine|engineer|how it'?s made|mega|build/i, 'themes'),
  theme('food', [CAT('cooking')], /\bfood|cook|kitchen|\bchefs?\b|\bbak(e|ing|ers?)\b|tasty|tastemade(?! travel)|recipe|grill|bbq|gusto|menu|meateater|cuisine|eat/i, 'themes'),
  theme('travel', [CAT('travel')], /travel|journey|explor|adventure earth|voyage|getaway|destination|wanderlust|drone|globe|places|world ?trip|cruise/i, 'themes'),
  // Blue Planet: oceanen en onze planeet, met BBC Earth (Blue Planet, Planet Earth) voorop.
  theme('blue', [CAT('outdoor'), CAT('documentary'), CAT('relax')], /^(?!.*tank)(?=.*(bbc earth|planet|\bearth\b|\bocean|\bsea\b|marine|reef|shark|whale|dolphin|underwater|deep|aquarium|waterbear|earth ?touch|terra mater))/i, 'themes'),
  theme('nature', [CAT('outdoor'), CAT('documentary')], NATURE, 'themes'),
  theme('history', [CAT('documentary'), CAT('culture'), CAT('classic'), CAT('education')], /histor|ancient|war\b|wwii|military|archive|heritage|biograph|antique|roadshow|medieval|egypt|civiliz|museum/i, 'themes'),
  theme('space', [CAT('science'), CAT('documentary'), CAT('education'), 'us'], /\bspace\b|nasa|cosmo|astro|scien(?!tology)|curiosity|wonder|engineer|mythbust|futur|planetarium|physics|smithsonian|nova\b/i, 'themes'),
  theme('home', [CAT('lifestyle')], /\bhome|house|garden|diy|renovat|design|decor|fixer|property|real estate|craft|fashion|beauty|style|wellness|yoga|fitness|makeover/i, 'themes'),
  theme('reality', [CAT('entertainment'), CAT('lifestyle'), CAT('series')], /reality|housewives|survivor|bachelor|love island|big brother|pawn|storage|hoarder|tiny house|dance moms|project runway|whisperer|vanderpump|kardashian|ice road|ax men|deadliest|gold rush|wicked tuna|duck dynasty|jersey shore|bad girls|real\b|four in a bed|come dine|undercover boss|wife swap/i, 'themes'),
  theme('comedy', [CAT('comedy')], /comed|laugh|funny|gags|stand.?up|sitcom|prank|snl|dry ?bar|riff|chat show|mr bean|afv/i, 'themes', { all: [CAT('comedy')] }),
  theme('chill', [CAT('relax'), CAT('music'), CAT('outdoor'), CAT('travel')], /lo-?fi|chill|ambien|relax|lounge|vapor|synthwave|psyche|trance|\bzen|calm|fireplace|aquarium|slow ?tv|scenic|drone|visual|cosmic|meditat|sleep|aurora|naturescape|nature moments|naturetime|hypnos|space live|4k ultra/i, 'themes', { all: [CAT('relax')] }),
  theme('odd', [CAT('entertainment'), CAT('classic'), CAT('culture')], /paranormal|ghost|myster|ufo|alien|weird|strange|bigfoot|conspir|unexplained|cryptid|haunt|ripley|bob ross|mst3k|mystery science|doctor who|sci-?fi|science fiction|cult|b-movie|retro|arcade|magic|monster|kung ?fu|lumberjack|rodeo|pet collective|awesome|fail|wipeout|odd/i, 'themes'),

  // Films per genre (Alles = 'movies'). Genre-zenders als "Western Mania" heten niet altijd "movies".
  movie('m_action', /action|sci-?fi|adventure|martial|kung ?fu|ninja|hero|spy|explos|horror|thriller|scream|terror|fright|chiller|shudder|scares|zombie|suspense|noir|slasher/i, true),
  movie('m_romance', /romance|romantic|love|drama|hallmark|lifetime|passion|novela|heart|wedding|women|her\b/i, true),
  movie('m_classic', /classic|western|retro|vintage|golden|black ?& ?white|silent|grindhouse|cult|b-movie|oldies|matinee|cowboy|timeless/i, true),
  movie('m_family', /family|kids|anim|disney|pixar|dreamworks|cartoon|junior|holiday|comed|funny|laugh|rom-?com|parody/i),

  // Muziek per genre (Alles = 'music')
  { code: 'music', label: 'Muziek', flag: '🎵', max: 60, open: true, theme: true, files: [CAT('music'), ...FAST.map((file) => ({ file, match: MUSICY }))] },
  music('mu_retro', /70s|80s|90s|00s|oldies|retro|classic hits|gold|nostalg|decades|throwback|eighties|nineties|seventies/i),
  music('mu_urban', /hip.?hop|\brap\b|r&b|rnb|urban|trace|soul|funk|afro/i),
  music('mu_rock', /rock|metal|punk|alternative|indie|grunge|country|folk|americana|bluegrass/i),
  music('mu_jazz', /jazz|classical|klassi|opera|symphon|piano|lounge|blues|mezzo|qwest|stingray (classica|jazz)/i),
  music('mu_latin', /latin|latino|reggaeton|salsa|bollywood|k-?pop|afrobeat|world|arab|turk|bhangra|j-?pop|desi|tropical|cumbia|banda|persian|balkan/i),
  music('mu_pop', /pop|hits|top ?\d+|charts|xite|\bnow\b|kiss|qmusic|mtv|capital|heart|vevo|music|dance|edm|electro|techno|house|club|\bdj\b|beats/i),

  // Nieuws per regio en onderwerp (Alles = 'news')
  { code: 'nw_biz', max: 40, open: true, excl: 'news', files: [CAT('business'), { file: CAT('news'), match: /business|bloomberg|cnbc|financ|market|money|economy|yahoo finance|stock/i }] },
  { code: 'nw_weather', max: 40, open: true, excl: 'news', files: [CAT('weather'), ...FAST.map((file) => ({ file, match: /weather|accuweather|wetter|météo|meteo/i }))] },
  news('nw_eu', null, /\.(nl|be|de|fr|uk|ie|it|es|pt|ch|at|se|no|dk|fi|pl|cz|gr|ro|hu|bg|hr|rs|si|sk|ua|lt|lv|ee|lu|is|mt|cy|al|mk|ba|md|eu)@/i),
  news('nw_am', null, /\.(us|ca|mx|br|ar|cl|co|pe|ve|ec|uy|py|bo|cr|pa|gt|hn|sv|ni|do|pr|cu|jm|tt)@/i),
  news('nw_asia', null, /\.(cn|jp|kr|in|pk|bd|lk|np|id|my|sg|ph|th|vn|tw|hk|au|nz|kz|uz|mn)@/i),
  news('nw_mea', null, /\.(ae|sa|qa|kw|bh|om|jo|lb|iq|sy|ps|il|ye|ir|tr|eg|ma|dz|tn|ly|ng|gh|ke|za|et|ug|tz|sn|ci|cm|rw|so|sd|cg|cd)@/i),

  // Landen en regio's
  { code: 'ca', label: 'Canada', flag: '🇨🇦', max: 40, open: true, files: ['ca', 'ca_samsung'] },
  { code: 'in', label: 'India', flag: '🇮🇳', max: 40, open: true, files: ['in', 'in_samsung'] },
  // Afrika, met Zuid-Afrika vooraan (er zijn te weinig vrije Zuid-Afrikaanse streams voor een eigen lijst).
  { code: 'af', label: 'Afrika', flag: '🌍', max: 50, open: true,
    files: ['za', 'ng', 'gh', 'ke', 'tz', 'ug', 'et', 'rw', 'sn', 'ci', 'cm', 'bj', 'tg', 'ml', 'bf', 'ne', 'cd', 'cg', 'ga', 'ao', 'mz', 'zw', 'zm', 'mw', 'na', 'bw', 'mg', 'mu', 'so', 'sd', 'ma', 'dz', 'tn', 'ly', 'eg'] },
  { code: 'me', label: 'Midden-Oosten', flag: '🕌', max: 50, open: true,
    files: ['ae', 'sa', 'qa', 'kw', 'bh', 'om', 'jo', 'lb', 'iq', 'sy', 'ps', 'il', 'ye', 'ir'] },
];

// Een bron is een bestandsnaam, een volledige URL, of { file, match } om alleen
// zenders met een passende naam te nemen.
export const playlistFiles = (country) => (country.files || [country.code]).map((f) => (typeof f === 'string' ? { file: f } : f));

/** Haalt en combineert alle playlists van een lijst. `getText(url)` levert tekst. */
export async function fetchEntries(country, getText) {
  const parts = await Promise.allSettled(playlistFiles(country).map(async ({ file, match, id }) => {
    const entries = parseM3U(await getText(PLAYLIST_URL(file)));
    const tests = [].concat(match || []);
    // Playlists van een FAST-platform (Samsung TV Plus, Xumo, Roku, Plex, Tubi, Vizio, Rakuten)
    // bevatten alleen de officiële zenders van dat platform, ook als ze via een algemeen CDN lopen.
    const trusted = FAST_FILE.test(file);
    return entries.filter((e) => tests.every((r) => r.test(e.title)) && (!id || id.test(e.id || '')))
      .map((e) => (trusted ? { ...e, trusted } : e));
  }));
  if (parts.every((p) => p.status === 'rejected')) throw parts[0].reason;
  return parts.flatMap((p) => (p.status === 'fulfilled' ? p.value : []));
}

// Redactionele volgorde per land. Een item is een tvg-id zonder feed
// ("NH") of met feed ("BloombergTV.us@Europe").
export const PRIORITY = {
  nl: [
    'NH', 'AT5', 'RTVRijnmond', 'RTVUtrecht', 'OmroepBrabant', 'OmroepGelderland',
    'RTVOost', 'RTVNoord', 'RTVDrenthe', 'OmroepWest', 'OmroepZeeland',
    'OmroepFlevoland', 'OmropFryslan', 'L1TV', 'BVN', 'TweedeKamerActualiteitenkanaal',
    'TweedeKamerPlenairezaal', 'TMF', 'Qmusic', 'INFAST', 'Salto1', 'Salto2', 'UStad',
    'Studio040TV', 'Haarlem105TV', 'OmroepVenlo', 'DTVDenBosch', 'WOS', '1TwenteTV',
    'RTVNoordExtra', 'FomixTV', 'DanceTelevision',
  ],
  uk: [
    'GBNews', 'SkyNewsWeather', 'TalkTV', 'talkSPORT', 'BloombergTV.us@Europe',
    'EurovisionSport', 'FIFAPlus.uk@English', 'FIFAPlusWomen', 'GREATmovies',
    'GREATromance', 'TheGrahamNortonShow', 'MrBeanLiveAction', 'TinyPop', 'Pop',
    'Now80s', 'Now90s00s', 'HorseCountryTV', 'QVC', 'QVCBeauty', 'QVCExtra', 'QVCStyle',
    'GemsTV', 'TJC', 'ZeeOne', 'TBNUK', 'GODTV',
  ],
  us: [
    'NBCNewsNOW', 'LiveNOWfromFOX', 'ScrippsNews', 'CBSNewsNewYork', 'CBSNewsLosAngeles',
    'BloombergTV.us@US', 'YahooFinance', 'FoxWeather', 'TheWeatherChannel',
    'WeatherNation', 'CourtTV', 'NewsmaxTV', 'Dateline247', 'NBCLX', 'PBSKids',
    'WorldChannel.us@SD', 'Create', 'CBSSportsGolazoNetwork', 'NBCSportsNOW',
    'TennisChannel', 'beINSPORTSXTRA', 'SNLVault', 'ScaresbyShudder', 'IONPlus',
    'GritXtra', 'BounceXL', 'TheCountryNetwork', 'BloombergOriginals', 'SalemNewsChannel',
    'AspireTVLife', 'VevoPop',
  ],
  af: ['WildEarth', 'LN24SA', 'HopeChannelAfrica', 'FaithAfrica', 'NewsCentral', 'TVC', 'Galaxy'],
  blue: ['BBCEarth', 'LoveThePlanet', 'WaterBear', 'EarthTouch', 'TerraMaterWILD'],
  adultswim: ['AdultSwim', 'AdultSwimRickandMorty', 'AdultSwimRobotChicken', 'AdultSwimAquaTeenHungerForce', 'AdultSwimSamuraiJack',
    'AdultSwimMetalocalypse', 'AdultSwimTheVentureBros', 'AdultSwimPrimal', 'AdultSwimTheEricAndreShow', 'AdultSwimChannel5',
    'AdultSwimDreamCorpLLC', 'AdultSwimOffTheAir', 'AdultSwimInfomercials', 'AdultSwimLastStreamOnTheLeft', 'AdultSwimBlackJesus',
    'AdultSwimYourPrettyFaceIsGoingToHell'],
  nature: ['WaterBear', 'BBCEarth', 'PBSNature', 'LoveNature', 'SamsungWildlife', 'WildEarth', 'NatureTime', 'EarthTouch'],
  space: ['NASA', 'NASATV', 'NASAPlus', 'CuriosityNow', 'PBSScience', 'Mythbusters'],
  free: [
    'TMF', 'INFAST', 'Qmusic', 'DanceTelevision', 'JustforLaughsGags', 'FailArmy',
    'HomesUnderHammer', 'StrongmanChampionsLeague', 'TennisChannel',
    // Natuur, reizen, eten, wetenschap, humor en muziek
    'BBCEarth', 'TopGear', 'TheBobRossChannel', 'PBSNature', 'LoveNature', 'SamsungWildlife', 'WildEarth',
    'HistoryHit', 'TastemadeTravel', 'PBSTravel', 'BBCFood', 'AmericasTestKitchen', 'HellsKitchen',
    'Docurama', 'DocumentaryPlus', 'MysteryScienceTheater3000', 'DoctorWhoClassic', 'DryBarComedyPlus',
    'NBCComedyVault', 'GameShowCentral', 'AntiquesRoadshowUK', 'TinyHouseNation', 'LovePets', 'Vevo80s', 'VevoPop',
  ],
  // Officiële nieuwszenders, verspreid over de wereld.
  news: [
    'HLNLive', 'DW.de@English', 'AlJazeera.qa@English', 'EuronewsFrench', 'EuronewsItalian',
    'EuronewsGreek', 'EuronewsHungarian', 'AfricanewsEnglish', 'AfricanewsFrench',
    'France24.fr@Spanish', 'France24.fr@Arabic', 'ReutersTV', 'CNNInternational.us@Europe',
    'GBNews', 'CNBCUK', 'BloombergTV.us@Europe', 'NBCNewsNOW', 'ABCNewsLive1', 'CBSNewsNewYork',
    'LiveNOWfromFOX', 'ScrippsNews', 'NewsmaxTV', 'News12NewYork', 'CBCNewsNetwork', 'IciRDI',
    'CityNewsToronto', 'ABCNews.au@Sydney', 'CGTN', 'ArirangUN', 'KTV', 'i24NEWSEnglishWorld',
    'AlArabiyaEnglish', 'SkyNewsArabia.ae@HD', 'AsharqNews', 'RaiNews24.it@SD', 'RTSInfo',
    '24Horas.es', 'ERTNews', 'Digi24', 'ExpressenTV', 'MTVUutiset', 'DW.de@Espanol',
    'DW.de@Arabic', 'CGTNFrench', 'CGTNSpanish', 'AlJazeera.qa@Arabic', 'CNNenEspanol',
    'EstrellaNews', 'NewsmaxSpanish', 'Newsmax2', 'SalemNewsChannel', 'YahooFinance',
  ],
  movies: [
    'GREATmovies', 'MovieSphere', 'ScaresbyShudder', 'AMCThrillers', 'GravitasMovies',
    'MyTimeMovieNetwork', 'FilmRise', 'FilmRiseClassicTV', 'Cinevault', 'RakutenTVActionMovies',
    'RakutenTVComedyMovies', 'RakutenTVDramaMovies', 'RakutenTVFamilyMovies',
  ],
};

// Hosts van officiële gratis platforms. Alleen deze worden gebruikt om een
// land aan te vullen tot 30 zenders.
const PLATFORM_HOSTS = [
  /\.amagi\.tv$/, /\.mediatailor\.[a-z0-9-]+\.amazonaws\.com$/, /\.wurl\.com$/, /\.wurl\.tv$/, /\.transmit\.live$/, /\.lls\.pbs\.org$/,
  /(^|\.)pbskids\.org$/, /\.delivery\.roku\.com$/, /\.fast\.nbcuni\.com$/,
  /\.fast\.rakuten\.tv$/, /\.cdn\.turner\.com$/, /\.warnermediacdn\.com$/, /(^|\.)bloomberg\.com$/, /\.frequency\.stream$/, /(^|\.)its-newid\.net$/,
];

// Stream op het eigen domein van de zender (bijvoorbeeld aljazeera.net voor
// Al Jazeera): dan is het de omroep zelf en geen doorgifte door derden.
const GENERIC_LABELS = /^(www|live|stream|streams|streaming|cdn|hls|tv|media|video|edge|origin|player|ott|play|cloud|static|content|com|net|org|akamaized|cloudfront|amazonaws|global|ssl|secure|api|app)$/;
export function isOwnDomain(id, url) {
  const base = (id || '').split('.')[0].toLowerCase().replace(/[^a-z0-9]/g, '');
  if (base.length < 3) return false;
  return hostOf(url).split('.').some((lab) => lab.length >= 3 && !GENERIC_LABELS.test(lab)
    && (base.includes(lab) || lab.includes(base.slice(0, Math.max(4, Math.min(base.length, 6))))));
}

// Hosts die bekend staan als herdistributie door derden. Nooit gebruiken.
const BLOCKED_HOSTS = [
  /workers\.dev$/, /onrender\.com$/, /aynaott\.com$/, /aynascope\.net$/,
  /smartplaytv\.in$/, /stmify\.com$/, /cdn-redge\.media$/, /tvnow247/,
  /usnlive\.com$/, /cammonitorplus\.net$/, /protv\.ro$/, /\.lol$/, /rundle\.tv$/,
  /antik\.sk$/, /bhtelecom\.ba$/,
  // Doorgeefluiken en herstreams van derden (ook in de nieuws- en filmlijsten).
  /(^|\.)jmp2\.uk$/, /(^|\.)freem3u\.xyz$/, /pishow\.tv$/, /protokolldns\.xyz$/,
  /duckdns\.org$/, /bozztv\.com$/, /mjunoon\.tv$/, /tamashaweb\.com$/, /ottlive\.co\.in$/,
  /legitpro\.co\.in$/, /livelegitpro\.in$/, /tangotv\.in$/, /free\.hr$/, /bitred\.cl$/,
  /^raw\.githubusercontent\.com$/, /^github\.com$/, /rumble\.com$/, /playontv\.in$/,
];

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

export function hostOf(url) {
  try { return new URL(url).hostname.toLowerCase(); } catch { return ''; }
}

export function isAllowedUrl(url) {
  if (!url.startsWith('https://')) return false; // http faalt op een https-pagina
  const host = hostOf(url);
  if (!host || IPV4.test(host)) return false;
  if (/\.mpd(\?|$)/.test(url)) return false; // DASH speelt niet via hls.js
  return !BLOCKED_HOSTS.some((r) => r.test(host));
}

export const isPlatformUrl = (url) => PLATFORM_HOSTS.some((r) => r.test(hostOf(url)));

export function parseM3U(text) {
  const out = [];
  const lines = text.split(/\r?\n/);
  let cur = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith('#EXTINF')) {
      const id = (line.match(/tvg-id="([^"]*)"/) || [])[1] || '';
      const logo = (line.match(/tvg-logo="([^"]*)"/) || [])[1] || '';
      // Titel staat na de eerste komma buiten aanhalingstekens (titels kunnen zelf komma's bevatten).
      const title = ((line.match(/^#EXTINF:[^,"]*(?:"[^"]*"[^,"]*)*,(.*)$/) || [])[1] || '').trim();
      cur = { id, logo, title, needsHeaders: false };
    } else if (line.startsWith('#EXTVLCOPT') && cur) {
      // Referer of user-agent vereist: kan een browser niet meesturen.
      cur.needsHeaders = true;
    } else if (line && !line.startsWith('#') && cur) {
      out.push({ ...cur, url: line });
      cur = null;
    }
  }
  return out;
}

const NAME_FIXES = { 'NH Niews': 'NH Nieuws', 'L1mburg TV': 'L1 Limburg' };

function cleanName(title) {
  const tags = [];
  const name = title
    .replace(/\[([^\]]+)\]/g, (_, t) => { tags.push(...t.split(';').map((s) => s.trim())); return ''; })
    .replace(/\((\d{3,4}[pi])\)/, (_, q) => { tags.push(q); return ''; })
    .replace(/\s+/g, ' ')
    .trim();
  return { name: NAME_FIXES[name] || name, quality: tags.find((t) => /^\d+[pi]$/.test(t)) || '', tags };
}

function matchesKey(id, key) {
  if (key.includes('@')) return id === key;
  return id.split('.')[0] === key;
}

/**
 * Kiest maximaal `max` zenders: eerst de redactionele lijst (elke officieel
 * ogende host), daarna aanvulling uitsluitend van officiële FAST-platforms.
 */
const nameKeyOf = (name) => 'n:' + name.toLowerCase().replace(/\s*\([^)]*\)\s*$/, '').replace(/\s+[kw][a-z]{2,3}$/, '').replace(VARIANT, '').trim();

/** Alle lijsten op volgorde; lijsten met dezelfde `excl` delen geen zenders. */
export async function buildLineups(getText, health = DEFAULT_HEALTH, countries = COUNTRIES, log = () => {}) {
  const used = new Map();
  const out = {};
  for (const country of countries) {
    let entries;
    try { entries = await fetchEntries(country, getText); } catch (e) { log(country.code, 'playlist niet op te halen', e.message); continue; }
    const ex = country.excl ? (used.get(country.excl) || used.set(country.excl, new Set()).get(country.excl)) : null;
    const lineup = selectLineup(country.code, entries, undefined, health, ex);
    if (ex) for (const c of lineup) { ex.add(c.key); ex.add(nameKeyOf(c.name)); }
    out[country.code] = { lineup, entries };
  }
  return out;
}

export function selectLineup(cc, entries, max = COUNTRIES.find((c) => c.code === cc)?.max || MAX_PER_COUNTRY, health = DEFAULT_HEALTH, exclude = null) {
  const { dead, nocors } = health.dead instanceof Set ? health : asSets(health);
  const open = !!COUNTRIES.find((c) => c.code === cc)?.open;
  // Lijsten met `geo`: ook streams die alleen in hun eigen land spelen (gemarkeerd).
  const geoOk = !!COUNTRIES.find((c) => c.code === cc)?.geo;
  const usable = entries
    .filter((e) => !e.needsHeaders && isAllowedUrl(e.url) && !dead.has(e.url))
    .map((e) => ({ ...e, ...cleanName(e.title) }))
    .filter((e) => geoOk || !e.tags.includes('Geo-blocked'));
  // Thema's: Engelstalige en Nederlandstalige zenders eerst.
  if (COUNTRIES.find((c) => c.code === cc)?.theme) {
    const rank = (e) => (/\.(us|uk|ca|au|ie|nz|nl|be)(@|$)/i.test(e.id || '') ? 0 : 1);
    usable.sort((a, b) => rank(a) - rank(b));
  }

  const chosen = [];
  const seen = new Set();
  const add = (e, alternatives) => {
    const key = e.id || e.name;
    // Varianten van dezelfde zender (Red Bull TV UK, Red Bull TV DE ...) maar één keer.
    const nameKey = nameKeyOf(e.name);
    if (seen.has(key) || seen.has(nameKey) || chosen.length >= max) return;
    if (exclude && (exclude.has(key) || exclude.has(nameKey))) return;
    seen.add(key); seen.add(nameKey);
    chosen.push({
      key,
      id: e.id,
      name: e.name,
      quality: e.quality,
      part247: !e.tags.includes('Not 24/7'),
      ...(e.tags.includes('Geo-blocked') ? { geo: (e.id.match(/\.([a-z]{2})(@|$)/) || [])[1] || 'xx' } : {}),
      logo: e.logo,
      // Streams met CORS eerst: die spelen in elke browser, ook met terugspoelen.
      urls: [...new Set(alternatives.map((a) => a.url))].sort((a, b) => nocors.has(a) - nocors.has(b)),
    });
  };

  for (const key of PRIORITY[cc] || []) {
    const hits = usable.filter((e) => matchesKey(e.id, key));
    if (!hits.length) continue;
    // Bij twijfel liever een stream van een bekend platform vooraan.
    hits.sort((a, b) => isPlatformUrl(b.url) - isPlatformUrl(a.url));
    const firstId = hits[0].id;
    add(hits[0], hits.filter((h) => h.id === firstId));
  }

  for (const e of usable) {
    if (chosen.length >= max) break;
    if (e.tags.includes('Not 24/7')) continue;
    if (!isPlatformUrl(e.url) && !e.trusted && !(open && isOwnDomain(e.id, e.url))) continue;
    const alts = usable.filter((h) => h.id && h.id === e.id && isPlatformUrl(h.url));
    add(e, alts.length ? alts : [e]);
  }

  return chosen.map((c, i) => ({ ...c, number: i + 1, country: cc }));
}
