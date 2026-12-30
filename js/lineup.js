// Zenderselectie op basis van de publieke playlists van iptv-org
// (https://github.com/iptv-org/iptv). Die playlists bevatten zowel officiële,
// gratis streams als herdistributies van betaalzenders door derden. Deze module
// kiest per land maximaal 30 zenders en laat alleen streams door die door de
// omroep zelf of door een officieel gratis platform (FAST) worden aangeboden.
// js/health.js (elke 6 uur bijgewerkt door tools/check-streams.mjs) zegt welke
// streams niet werken; die worden overgeslagen.
import HEALTH from './health.js';
import { RADIO_M3U } from './radio.js';

const asSets = (h) => ({ dead: new Set(h?.dead || []), nocors: new Set(h?.nocors || []) });
const DEFAULT_HEALTH = asSets(HEALTH);

export const PLAYLIST_URL = (file) => (file.startsWith('https://') ? file
  : `https://raw.githubusercontent.com/iptv-org/iptv/master/streams/${file}.m3u`);
const MOVIE_WORDS = /movie|film|cinema|kino|western|horror|thriller|cine\b|ciné/i;
const CAT = (c) => CATEGORY(c);
const FAST_FILE = /^([a-z]{2}_(samsung|xumo|roku|plex|tubi|vizio|rakuten|stingray|stirr|firetv|sofast)|radio|official)$/;
const NATURE = /nature|wildlife|inwild|real wild|terra mater|\bearth\b|animal|planet|ocean|\bpets?\b|outdoor|safari|bird|\bfish|\bzoos?\b|marine|reef|forest/i;
const ODD = /paranormal|ghost|myster|ufo|alien|weird|strange|odd|bounty|pawn|tiny house|awesome|fail|retro|arcade|game ?show|bob ross|chess|poker|magic|unsolved|monster|truck|auction|storage|whisperer|mst3k|mystery science|doctor who|bigfoot|conspir|crime|jail|survivor|wipeout|wheel|jeopardy|price is|antique|hoarder|ripley|unexplained|cryptid|haunt|science fiction|sci-fi|cult|b-movie|anime|cartoon|kung ?fu|wrestling|strongman|lumberjack|rodeo|bull|dog show|cat video|pet collective/i;
const VARIANT = /(\s+(au|br|de|es|fr|it|uk|us|usa|ca|en|italy|poland|polska|france|germany|deutschland|spain|españa|brasil|brazil|international|intl|australia|canada|latino|latam|mexico|alto adige|sudtirol|south tyrol|moldova|turkiye|east|west|asia|europe|emea|live event|sd|hd|pol))+$/i;
// FAST-platforms waarvan de thema's hun zenders halen (met reclame, gratis en legaal).
const FAST = ['us_samsung', 'us_xumo', 'us_roku', 'us_plex', 'us_tubi', 'us_vizio', 'us_stirr', 'uk_samsung', 'uk_rakuten', 'ca_samsung', 'au_samsung'];
// Muziek: ook de officiële Stingray-kanalen (tientallen genres, van fado tot italo disco).
const MUSIC_FAST = [...FAST, 'ca_stingray'];
const CATEGORY = (c) => `https://raw.githubusercontent.com/iptv-org/iptv/gh-pages/categories/${c}.m3u`;

export const MAX_PER_COUNTRY = 30;
// Telewinkelen hoort in geen enkele lijst.
const SHOPPING = /\bqvc\b|gems tv|\btjc\b|shopping|\bhsn\b|ideal world|jewell?ery|shop ?lc|\btsc\b|teleshop|best direct/i;

const MOVIE_LIKE = /movie|film|cinema|kino|western|horror|thriller|cine\b|ciné|shudder|scares|scream|flix|romanc|crackle|grjngo|\bamc\b/i;
const MUSICY = /music|musik|vevo|\bmtv\b|hits|radio|stingray|qello|concert|xite|trace (?!sport)|\bnow (\d0s|rock)|\bfm\b|jukebox|karaoke|beats|jazz|rock\b|(?<!tiny |battery)pop\b|country (hits|greats|music|network)|hip.?hop|dance|classical|classica|disco|reggae|\bsoul\b(?! flix)|vinyl|billboard|k-?pop/i;
const MOVIE_FAST = ['us_samsung', 'us_vizio', 'us_tubi', 'us_roku', 'us_xumo', 'us_plex', 'uk_samsung', 'au_samsung', 'de_rakuten', 'uk_rakuten'];
// Bouwstenen voor de lijsten hieronder. `all` = bronnen waarvan elke zender meetelt.
function theme(code, cats, match, excl, { all = [], geo = false, max = 40, not = null } = {}) {
  return { code, max, open: true, theme: true, excl, geo, not,
    files: [...all, ...[...cats, ...FAST].filter((f) => !all.includes(f)).map((file) => (file.file ? file : { file, match }))] };
}
const movie = (code, genre, genreOnly = false) => ({ code, max: 40, open: true, theme: true, excl: 'movies',
  files: [{ file: CAT('movies'), match: genre }, ...MOVIE_FAST.map((file) => ({ file, match: [genreOnly ? MOVIE_LIKE : MOVIE_WORDS, genre] }))] });
const music = (code, genre, extra = []) => ({ code, max: 40, open: true, theme: true, excl: 'music',
  files: [{ file: CAT('music'), match: genre }, ...MUSIC_FAST.map((file) => ({ file, match: [MUSICY, genre] })), ...extra.map((file) => ({ file, match: genre }))] });
// Series: zenders met één serie of show non-stop (zoals The Bob Ross Channel) en seriezenders.
const series = (code, match) => ({ code, max: 60, open: true, theme: true, excl: 'series',
  files: [CAT('series'), CAT('classic'), CAT('entertainment'), CAT('comedy'), CAT('documentary'), CAT('lifestyle'), ...FAST].map((file) => ({ file, match })) });
const KIDS_FILES = [CAT('kids'), CAT('animation'), CAT('family')];
const SPORT_FILES = [CAT('sports'), CAT('outdoor')];
// Eén show non-stop. Namen van FAST-kanalen die één programma uitzenden.
const ONE_SHOW = /bob ross|doctor who|midsomer|murder,? she wrote|little house|saved by the bell|21 jump|dawson|lassie|leave it to beaver|lone ranger|death valley days|alfred hitchcock|carol burnett|johnny carson|conan|graham norton|silent witness|mcleod|van helsing|portlandia|anger management|are we there yet|walking dead|hell'?s kitchen|kitchen nightmares|masterchef|great british (menu|bak)|come dine|four in a bed|hotel inspector|homes under|location,? location|a new life in the sun|escape to the country|bargain hunt|cash in the attic|antiques road|repair shop|this old house|tiny house nation|property brothers|million dollar listing|top gear|top chef|project runway|survivor|fear factor|wipeout|ninja warrior|america'?s got talent|american idol|america says|family feud|deal or no deal|let'?s make a deal|tipping point|pointless|8 out of 10 cats|funniest home videos|\bafv\b|mr\.? bean(?! anim)|duck dynasty|ice road|ax men|wicked tuna|highway thru hell|storage wars|hardcore pawn|operation repo|hoarders|intervention|undercover boss|bad girls club|don'?t tell the bride|dog the bounty|ghost hunters|most haunted|unsolved mysteries|deadly women|first 48|60 days in|alaska state troopers|live pd|on patrol|dr\.? phil|dr\.? g\b|divorce court|judge|untold stories of the er|ancient aliens|modern marvels|mythbusters|river monsters|robot wars|monster jam|bondi|jack hann?a|osbournes|hot ones|mst3k|mystery science|rifftrax|the chat show|forensic files|cops\b|baywatch|star trek|bonanza|gunsmoke|matlock|columbo|perry mason|frasier|cheers|three's company|happy days|i love lucy/i;
const SERIES = /^(?!.*(movie|cinevault|unsolved|xplored|million dollar|housewives|top chef|bravo vault))(?=.*(drama|sitcom|series|serie|novela|k ?drama|britbox|acorn|mhz|cw (forever|gold)|vault|tv ?land|shout! tv|classic tv|tv classics|retro tv|throwback|western bound|comedy (central|vault|gold)|sony one|viki|telenovela|demand drama|dramas?\b))/i;
const XMAS_NAME = /christmas|xmas|hallmark movies|holiday (hits|movie|classic|music|favou?rite)|holidayscape|navidad|weihnacht|kerst|\bnoel\b|yule|jingle/i;
const XMAS_URL = /christmas|xmas|holidaymovie/i;
const XMAS_RETITLE = [[/greatchristmas/i, 'GREAT! christmas'], [/holidaymoviefavorites/i, 'Holiday Movie Favorites']];
// Live uit de ruimte en van de aarde: Space Live (sen, met ISS-beelden), WildEarth (live safari)
// en de panoramacamera's van Peer TV. NASA staat niet in de iptv-org-lijsten; die nemen we
// hier zelf op. Werkt een stream niet, dan haalt de streamcontrole hem weg.
const LIVE = /space live|wildearth|peer tv south tyrol|\bnasa\b/i;
const OFFICIAL_M3U = '#EXTM3U\n#EXTINF:-1 tvg-id="NASATV.us@Public",NASA TV\nhttps://ntv1.akamaized.net/hls/live/2014075/NASA-NTV1-HLS/master.m3u8';
// Officiële gratis zenders die niet (of zonder landlabel) in de gebruikte lijsten staan.
// Superyacht TV zendt 24/7 gratis uit vanuit Monaco. Discovery is in Italië sinds oktober 2025
// een gratis zender; Warner Bros. Discovery geeft de livestream alleen in Italië vrij.
const OFFICIAL_SAIL = '#EXTINF:-1 tvg-id="SuperyachtTV.mc@SD",Superyacht TV\nhttps://sy.wns.live/hls/stream.m3u8';
const OFFICIAL_DISC = '#EXTINF:-1 tvg-id="DiscoveryChannel.it@SD",Discovery Channel Italy [Geo-blocked]\nhttps://streaming.aurora.enhanced.live/live/mpc/enl0eG1mLmVncmVzcy5mZDJ2eHI=/out/v1/IT_SIMULCAST/DISCOVERYCHANNEL/CMAF/index.m3u8';
// National Geographic Abu Dhabi: vrij te ontvangen zender van Abu Dhabi Media (eigen CDN, Arabisch).
const OFFICIAL_NATGEO = '#EXTINF:-1 tvg-id="NationalGeographicAbuDhabi.ae@SD",National Geographic Abu Dhabi\nhttps://admdn2.cdn.mangomolo.com/nagtv/smil:nagtv.stream.smil/playlist.m3u8';
// Cartoonito en Boing: gratis zusterzenders van Cartoon Network, via Mediaset (Italië en Spanje).
const OFFICIAL_TOONS = `#EXTINF:-1 tvg-id="Cartoonito.it@SD",Cartoonito Italy [Geo-blocked]
https://live02-seg.msf.cdn.mediaset.net/live/ch-la/la-clr.isml/index.m3u8
#EXTINF:-1 tvg-id="Boing.it@SD",Boing Italy [Geo-blocked]
https://live02-seg.msf.cdn.mediaset.net/live/ch-kb/kb-clr.isml/index.m3u8
#EXTINF:-1 tvg-id="Boing.es@SD",Boing TV Spain
https://mdslivehls-i.akamaihd.net/hls/live/571647/boing/bitrate_1.m3u8`;
const TOONS = { file: 'official', match: /^(cartoonito|boing)\b/i };
// IJshockey (FloHockey 24/7 en het gratis kanaal van de NHL) en zeilen.
const HOCKEY = /hockey|\bnhl\b/i;
const SAIL = /sailing|sailgp|nautical channel|yacht|boating/i;
const BBC = /\bbbc\b|doctor who classic|antiques roadshow uk/i;
// Slow TV: beelden zonder haast (haardvuur, natuur zonder commentaar, vliegen en rijden door mooie landschappen).
const SLOW = /fireplace|cozy vibes|nature moments|naturescape|zenlife|dronetv|fun roads|aquarium|slow ?tv|scenic|yule ?log|train ride|cab ?ride|ocean vibes|window seat/i;
const NEWS_OK = /^(?!.*(trailers|miracle channel|radijas|gurbaani))/i;
const news = (code, match, id) => ({ code, max: 40, open: true, excl: 'news', files: [{ file: CAT('news'), match: [NEWS_OK, ...(match ? [match] : [])], id }] });

export const COUNTRIES = [
  { code: 'nl', label: 'Nederland', flag: '🇳🇱' },
  { code: 'uk', label: 'Verenigd Koninkrijk', flag: '🇬🇧' },
  { code: 'us', label: 'Verenigde Staten', flag: '🇺🇸' },
  // Ontdek: gratis kanalen met reclame (Samsung TV Plus, Rakuten TV e.d.).
  { code: 'free', label: 'Ontdek', flag: '✨', max: 90,
    files: ['nl_samsung', 'be_samsung', 'nl', 'de_samsung', 'uk_samsung', 'uk_rakuten', 'us_samsung', 'us_xumo', 'us_roku', 'us_plex', 'ca_samsung'] },
  // Nieuwszenders van over de hele wereld en gratis filmzenders.
  { code: 'news', label: 'Nieuws', flag: '📰', max: 70, files: [{ file: CATEGORY('news'), match: NEWS_OK }] },
  { code: 'movies', label: 'Films', flag: '🎬', max: 70,
    files: [CATEGORY('movies'), ...['us_samsung', 'us_vizio', 'us_tubi', 'us_roku', 'us_xumo',
      'uk_samsung', 'au_samsung', 'de_rakuten'].map((file) => ({ file, match: MOVIE_WORDS }))] },

  // Kerst: kerstfilm- en kerstmuziekzenders (in de app zichtbaar van 6 tot en met 31 december).
  // GREAT! romance heet in de playlist nog zo, maar zendt in de kerstperiode GREAT! christmas uit;
  // zulke zenders herkennen we aan hun stream. Amerikaanse kerstzenders staan achteraan, met label.
  { code: 'xmas', label: 'Kerst', flag: '🎄', max: 30, open: true, theme: true, geo: 'all',
    files: [CAT('movies'), CAT('music'), CAT('family'), 'ca_stingray', ...FAST].map((file) => ({ file, match: XMAS_NAME, url: XMAS_URL, retitle: XMAS_RETITLE })) },

  // Thema's (Ontdek en Docu), films, muziek en nieuws in subcategorieën. Ze komen uit
  // de categorie-playlists van iptv-org en de FAST-platforms. Lijsten met dezelfde
  // `excl` delen geen zenders: de eerste lijst (in deze volgorde) die past, krijgt hem.
  // Adult Swim: de officiële streams van Warner Bros. Discovery (alleen te zien in de VS).
  theme('adultswim', ['us', CAT('animation'), CAT('comedy')], /adult ?swim/i, 'themes', { geo: 'all' }),
  // BBC: alle officiële gratis kanalen van BBC Studios. Zonder `excl`: ze blijven ook in hun thema staan.
  theme('bbc', [], BBC, undefined, { max: 20 }),
  // Live (Docu) en Slow TV (Ontdek, code 'chill') vóór de andere thema's, zodat zij deze zenders krijgen.
  theme('live', ['official', CAT('relax'), CAT('travel'), CAT('outdoor')], LIVE, 'themes', { max: 12 }),
  theme('chill', [CAT('relax'), CAT('travel'), 'us', 'ca_stingray'], SLOW, 'themes', { max: 20 }),
  theme('kids', [...KIDS_FILES, TOONS], /kids|kidz|cartoon|anim(?!e|al)|toon|junior|jr\b|baby|lego|pok[eé]mon|moonbug|ryan|sesame|teletubb|paw patrol|peppa|happy ?kids|ninjago|barney|zoo ?moo|duck ?tv|bluey|blippi|super simple|pocoyo|smurf|sonic|barbie|rabbids|slugterra|rainbow ruby|strawberry|dennis and gnasher|kidoodle|sensical|mattel|looloo|einstein|all babies|mr\.? bean anim|hot wheels|kartoon|botflix|pbs kids|tiny ?pop|ssundee|mark rober|mrbeast|ben azelart|pocket\.?watch|brat tv|dhar mann|video game heroes|kids ?tv/i, 'themes', { max: 60, geo: 'priority' }),
  // Kids per leeftijd en smaak (Alles = 'kids'). Anime eerst, dan peuters, dan de rest.
  theme('k_anime', [CAT('animation'), CAT('kids'), CAT('entertainment'), CAT('classic')], /anime|manga|crunchy|retro ?crush|yu-?gi|naruto|dragon ?ball|one piece|hunter x|jojo|sailor moon|gundam|japanim|hidive|tokusatsu|kaiju|midnight pulp|ultraman|mr\.? bean anime/i, 'kids', { not: /midnight pulp/i }),
  theme('k_small', KIDS_FILES, /baby|toddler|preschool|junior|jr\b|teletubb|cocomelon|blippi|super simple|little (baby|kids|ones)|baby shark|moonbug|pinkfong|looloo|ryan|ms\.? rachel|sesame|barney|caillou|bluey|peppa|paw patrol|pocoyo|rainbow ruby|duck ?tv|zoo ?moo|nursery|rhyme|einstein|all babies|kidoodle|tiny ?pop|sensical|mattel|strawberry|happy ?kids/i, 'kids'),
  theme('k_toons', [...KIDS_FILES, TOONS], /cartoon|toon|anim(?!e|al)|lego|ninjago|pok[eé]mon|sonic|transformers|power rangers|turtles|garfield|smurf|spongebob|scooby|looney|tom and jerry|mr\.? bean anim|kartoon|botflix|pbs kids|barbie|rabbids|slugterra|dennis|hot wheels|kids|kidz/i, 'kids', { not: /lassie|ninja kidz|ssundee|mr ?beast|mark rober|ben azelart|pocket\.?watch|brat tv|dhar mann|video game heroes/i, geo: 'priority' }),
  theme('games', [CAT('entertainment'), CAT('classic')], /game ?show|quiz|jeopardy|wheel of|price is|family feud|deal or no|millionaire|buzzr|name game|poker|chess|bingo|let'?s make a deal|match game|press your luck/i, 'themes'),
  theme('sport', [...SPORT_FILES, { file: 'us_sofast', match: SAIL }], /^(?!.*shooting)(?=.*(sport|hockey|nautical channel|red bull|strongman|fifa|golazo|soccer|football|futbol|calcio|pickleball|surf|skate|fight|boxing|wrestl|\bwwe\b|\btna\b|\bufc\b|\bpfl\b|extreme|golf|tennis|racing|nfl|nba|mlb|nhl|pga|olymp|athlet|\bski|bike|climb|marathon|stadium|ocho|poker|billiard|bowling|darts|rugby|cricket|motogp|nascar|nhra|x games|rally|fite\b|grappl|overtime|team usa))/i, 'themes', { max: 56 }),
  // IJshockey en zeilen eerst: kleine lijsten die anders in Actie & motor zouden opgaan.
  theme('sp_hockey', [...SPORT_FILES, 'us_firetv'], HOCKEY, 'sport', { max: 12 }),
  theme('sp_sail', ['us_sofast', 'official', ...SPORT_FILES], SAIL, 'sport', { max: 12 }),
  // Sport per soort (Alles = 'sport'). Officiële clubzenders: Real Madrid TV, Inter TV, Porto Canal, Top Barça.
  theme('sp_foot', [...SPORT_FILES, 'it', 'pt', 'es'], /golazo|fifa|soccer|(?<!american )football(?! ?(league|nfl))|futbol|fútbol|calcio|real madrid|inter tv \(italy|porto canal|top bar[cç]a|tudn|bein|laliga|la liga|uefa|solocalcio|soccer anthems/i, 'sport', { geo: 'priority' }),
  theme('sp_fight', SPORT_FILES, /wrestl|\bwwe\b|\btna\b|fight|combat|\bmma\b|\bufc\b|boxing|kickbox|\bpfl\b|glory|bellator|top rank|grappl|fite\b|swerve/i, 'sport'),
  theme('sp_action', [...SPORT_FILES, CAT('auto')], /red bull|surf|skate|x games|extreme|freesport|outside tv|\bski|snow|climb|bike|bmx|moto ?gp|motocross|nascar|nhra|rally|racer|speed ?sport|monster jam|fuel tv|sail|wake|flo ?racing/i, 'sport'),
  theme('sp_odd', [...SPORT_FILES, CAT('entertainment')], /ocho|poker|billiard|snooker|darts|bowling|sumo|cornhole|pickleball|rodeo|bull ?riding|lumberjack|chess|e-?sports|team liquid|horse|equus|strongman|robot wars|ninja warrior|cricket|rugby|lacrosse|disc golf|curling|table tennis|arm ?wrestl/i, 'sport'),
  theme('crime', [CAT('documentary'), CAT('entertainment'), CAT('series')], /crime|cops|court|detective|murder|forensic|jail|prison|fbi|csi|unsolved|homicide|killer|investigat|live ?pd|cold case|law ?&|dateline|48 hours|bounty/i, 'themes', { not: /divorce/i }),
  theme('cars', [CAT('auto'), CAT('documentary')], /motor|\bcars?\b|auto|garage|top gear|truck|racing|drive|wheels|speed|mech|aviation|\bplanes?\b|\btrains?\b|machine|engineer|how it'?s made|mega|build|torque/i, 'themes', { not: /robot wars/i }),
  theme('food', [CAT('cooking')], /\bfood|cook|kitchen|\bchefs?\b|\bbak(e|ing|ers?)\b|tasty|tastemade(?! travel)|recipe|grill|bbq|gusto|menu|meateater|cuisine|\beat(s|ing)?\b|bon app|emeril|jamie oliver|rachael ray|martha stewart/i, 'themes'),
  theme('travel', [CAT('travel')], /travel|journey|explor|adventure earth|voyage|getaway|destination|wanderlust|drone|globe|places|world ?trip|cruise/i, 'themes'),
  // Blue Planet: oceanen en onze planeet, met BBC Earth (Blue Planet, Planet Earth) voorop.
  theme('blue', [CAT('outdoor'), CAT('documentary'), CAT('relax')], /^(?!.*tank)(?=.*(bbc earth|planet|\bearth\b|\bocean|\bsea\b|marine|reef|shark|whale|dolphin|underwater|deep|aquarium|waterbear|earth ?touch|terra mater))/i, 'themes'),
  theme('nature', [{ file: 'official', match: /^national geographic/i }, CAT('outdoor'), CAT('documentary')], NATURE, 'themes'),
  theme('history', [CAT('documentary'), CAT('culture'), CAT('classic'), CAT('education')], /histor|ancient|war\b|wwii|military|archive|heritage|biograph|antique|roadshow|medieval|egypt|civiliz|museum/i, 'themes', { not: /torque|ax men|deal zone|alone by|ice road/i }),
  theme('space', [{ file: 'official', match: /^discovery channel italy/i }, { file: 'sa', match: /^asharq discovery/i }, CAT('science'), CAT('documentary'), CAT('education'), 'us'], /\bspace\b|nasa|cosm(o|ic)|astro|scien(?!tology)|curiosity|wonder|engineer|mythbust|futur|planetarium|physics|smithsonian|nova\b/i, 'themes', { not: /mystery science|motores/i, geo: 'priority' }),
  theme('home', [CAT('lifestyle')], /\bhome|house|garden|diy|renovat|design|decor|fixer|property|real estate|craft|fashion|beauty|style|wellness|yoga|fitness|makeover/i, 'themes', { not: /little house|housewives|funniest|home videos/i }),
  theme('reality', [CAT('entertainment'), CAT('lifestyle'), CAT('series')], /reality|housewives|survivor|bachelor|love island|big brother|pawn|storage|hoarder|tiny house|dance moms|project runway|whisperer|vanderpump|kardashian|ice road|ax men|deadliest|gold rush|wicked tuna|duck dynasty|jersey shore|bad girls|real\b|four in a bed|come dine|undercover boss|wife swap|deal zone|alone by history/i, 'themes', { not: /real america'?s voice/i }),
  theme('comedy', [CAT('comedy')], /comed|laugh|funny|gags|stand.?up|sitcom|prank|snl|dry ?bar|riff|chat show|mr bean|afv|funniest/i, 'themes', { all: [CAT('comedy')] }),
  theme('odd', [CAT('entertainment'), CAT('classic'), CAT('culture')], /paranormal|ghost|myster|\bufos?\b|alien|weird|strange|bigfoot|conspir|unexplained|cryptid|haunt|ripley|bob ross|mst3k|mystery science|doctor who|sci-?fi|science fiction|cult|b-movie|retro|arcade|magic|monster|kung ?fu|lumberjack|rodeo|pet collective|awesome|fail|wipeout|odd/i, 'themes', { not: /acorn|mhz|britbox|\bion\b|^mystery tv|mysteria|vevo|stingray|ufop|monster jam/i }),

  // Films per genre (Alles = 'movies'). Genre-zenders als "Western Mania" heten niet altijd "movies".
  movie('m_action', /action|sci-?fi|adventure|martial|kung ?fu|ninja|hero|spy|explos|horror|thriller|scream|terror|fright|chiller|shudder|scares|zombie|suspense|noir|slasher/i, true),
  movie('m_romance', /romance|romantic|love|drama|hallmark|lifetime|passion|novela|heart|wedding|women|her\b/i, true),
  movie('m_classic', /classic|western|retro|vintage|golden|black ?& ?white|silent|grindhouse|cult|b-movie|oldies|matinee|cowboy|timeless/i, true),
  movie('m_family', /family|kids|anim(?!e)|disney|pixar|dreamworks|cartoon|junior|holiday|comed|funny|laugh|rom-?com|parody/i),

  // Muziek per genre (Alles = 'music')
  { code: 'music', label: 'Muziek', flag: '🎵', max: 80, open: true, theme: true, files: [CAT('music'), ...MUSIC_FAST.map((file) => ({ file, match: MUSICY }))] },
  // Concerten eerst, dan rustig en dance, en pop als laatste (vangt de rest).
  music('mu_live', /qello|concert|live music|festival|magenta musik|our vinyl|unplugged|tiny desk|live at|sessions?\b|backstage|qwest|jazz & beyond|billboard|electric now|deluxe music/i, ['de']),
  music('mu_jazz', /jazz|classical|klassi|opera|symphon|piano|lounge|blues|mezzo|qwest|stingray (classica|jazz)/i),
  music('mu_calm', /piano|focus|noise|\bspa\b|zen|ambient|lounge|cozy|easy listening|soft hits|sleep|relax|chill|lo-?fi|calm|meditat/i),
  music('mu_dance', /dance|edm|electro|techno|house|(?<!breakfast )club|\bdj\b|trance|italo|disco|tiktok|y2k|euro hits|tomorrowland|defected|rave/i),
  music('mu_retro', /70s|80s|90s|00s|oldies|retro|classic hits|gold|nostalg|decades|throwback|eighties|nineties|seventies/i),
  music('mu_urban', /hip.?hop|\brap\b|r&b|rnb|urban|trace|\bsoul\b(?! flix)|funk|afro/i),
  music('mu_rock', /rock|metal|punk|alternative|indie|grunge|country|folk|americana|bluegrass/i),
  music('mu_latin', /latin|latino|reggae|salsa|bollywood|k-?pop|kpop|afro|world|arab|turk|bhangra|j-?pop|desi|tropical|cumbia|banda|persian|balkan|fado|mpb|bossa|mexican|thai|franco|italo(?! disco)|greek|celtic/i),
  music('mu_pop', /pop|hits|top ?\d+|charts|xite|kiss|qmusic|\bmtv\b|capital|heart|vevo|music|musik|beats|tmf/i),
  // Radio: officiële streams (zie js/radio.js). Niet in Verras me.
  { code: 'mu_radio', max: 60, open: true, radio: true, files: ['radio'] },

  // Series en shows (onder Films & series)
  series('oneshow', ONE_SHOW),
  series('series', SERIES),

  // Nieuws per regio en onderwerp (Alles = 'news')
  { code: 'nw_biz', max: 40, open: true, excl: 'news', files: [CAT('business'), { file: CAT('news'), match: /business|bloomberg|cnbc|financ|market|money|economy|yahoo finance|stock/i }] },
  { code: 'nw_weather', max: 40, open: true, excl: 'news', files: [CAT('weather'), ...FAST.map((file) => ({ file, match: /weather|accuweather|wetter|météo|meteo/i }))] },
  news('nw_eu', null, /\.(nl|be|de|fr|uk|ie|it|es|pt|ch|at|se|no|dk|fi|pl|cz|gr|ro|hu|bg|hr|rs|si|sk|ua|lt|lv|ee|lu|is|mt|cy|al|mk|ba|md|eu)@/i),
  news('nw_am', null, /\.(us|ca|mx|br|ar|cl|co|pe|ve|ec|uy|py|bo|cr|pa|gt|hn|sv|ni|do|pr|cu|jm|tt)@/i),
  news('nw_asia', null, /\.(cn|jp|kr|in|pk|bd|lk|np|id|my|sg|ph|th|vn|tw|hk|au|nz|kz|uz|mn)@/i),
  news('nw_mea', null, /\.(ae|sa|qa|kw|bh|om|jo|lb|iq|sy|ps|il|ye|ir|tr|eg|ma|dz|tn|ly|ng|gh|ke|za|et|ug|tz|sn|ci|cm|rw|so|sd|cg|cd)@/i),

  // Landen en regio's
  // Duitsland, België en Spanje: de publieke omroepen en regionale zenders. Zenders die alleen
  // in eigen land te zien zijn (ZDF, La 1 ...) staan achteraan, met een label.
  { code: 'de', label: 'Duitsland', flag: '🇩🇪', max: 80, open: true, geo: 'priority', not: /yol tv|one adria|\bhse\b|^ndr (mecklenburg|schleswig)/i,
    files: ['de', 'de_rakuten', 'de_samsung', { file: 'at', match: /^(w24|tirol tv|tv 1 ober|kronehit|hitradio)/i }, { file: 'ch', match: /wedotv|telez|tele m1/i }] },
  { code: 'be', label: 'België', flag: '🇧🇪', max: 40, open: true, geo: 'priority', files: ['be'] },
  { code: 'es', label: 'Spanje', flag: '🇪🇸', max: 32, open: true, geo: 'priority', files: ['es', 'es_rakuten', 'es_samsung'] },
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
  const parts = await Promise.allSettled(playlistFiles(country).map(async ({ file, match, id, url, retitle }) => {
    const entries = parseM3U(file === 'radio' ? RADIO_M3U : file === 'official' ? [OFFICIAL_M3U, OFFICIAL_SAIL, OFFICIAL_DISC, OFFICIAL_NATGEO, OFFICIAL_TOONS].join('\n') : await getText(PLAYLIST_URL(file)));
    const tests = [].concat(match || []);
    // Playlists van een FAST-platform (Samsung TV Plus, Xumo, Roku, Plex, Tubi, Vizio, Rakuten)
    // bevatten alleen de officiële zenders van dat platform, ook als ze via een algemeen CDN lopen.
    const trusted = FAST_FILE.test(file);
    // `url`: ook zenders waarvan de stream past (een seizoensnaam staat soms alleen in de URL);
    // `retitle`: [[stream, naam]] geeft zo'n zender de naam die hij nu draagt.
    // Het land uit de bestandsnaam (us_samsung) labelt zenders zonder tvg-id die alleen daar spelen.
    const cc = (file.match(/^([a-z]{2})_/) || [])[1];
    const named = (e) => {
      const r = (retitle || []).find(([re]) => re.test(e.url));
      return r ? { ...e, title: e.title.replace(/^[^([]*/, `${r[1]} `), logo: '', retitled: true } : e;
    };
    return entries.filter((e) => (tests.every((r) => r.test(e.title)) || (url && url.test(e.url))) && (!id || id.test(e.id || '')))
      .map((e) => ({ ...named(e), ...(trusted ? { trusted } : {}), ...(cc ? { cc } : {}) }));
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
    'Now80s', 'Now90s00s', 'HorseCountryTV', 'ZeeOne',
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
  // Duitsland: ARD en regionale omroepen; ZDF, 3sat, arte en phoenix alleen in Duitsland (achteraan).
  de: [
    'DasErste', 'tagesschau24', 'KiKA', 'ARDalpha', 'NDRFernsehen.de@Hamburg', 'NDRFernsehen.de@Niedersachsen',
    'NDRFernsehenInternational', 'WDRFernsehen.de@Koln', 'BRFernsehen.de@Sud', 'hrfernsehen', 'SRFernsehen',
    'DW.de@English', 'Hamburg1', 'MunchenTV', 'RegioTVStuttgart', 'MagentaMusik360', 'DeluxeMusic',
    'SWR3VisualRadio', 'WDR1Live', 'DASDING908', 'RockAntenne', 'TerraMaterWILD.de@German', 'AdventureEarth',
    'AutenticHistory', 'AutenticTravel', 'ZDF', 'ZDFneo', 'ZDFinfo', '3sat', 'phoenix', 'arte', 'rbbFernsehen.de@Berlin',
    'MDRFernsehen.de@Sachsen', 'RadioBremenFernsehen', 'SWRFernsehenBadenWurttemberg',
  ],
  // België: wat gratis en zonder inlog te zien is (VRT 1 en Canvas vragen een account).
  be: [
    'HLNLive', 'Bruzz', 'ATV', 'CanalZ', 'KanaalZ', 'QMusic', 'JoeFM', 'StuBru', 'MNM', 'Radio1', 'Radio2', 'Klara',
    'BelRTL', 'RadioContact', 'FunVision', 'BX1', 'TVLux', 'Vedia', 'TVcom', 'TeleMB', 'Telesambre', 'ACTV', 'Bouke',
    'QU4TRELiegeMedia', 'Matele', 'EbS', 'EbSPlus', 'CanalZoom',
  ],
  // Spanje: RTVE en de regionale omroepen; La 1, Clan, Teledeporte en TV3 alleen in Spanje (achteraan).
  es: [
    'La2', '24Horas', 'Telemadrid', '3CatInfo', 'TelevisionCanaria', 'GaliciaTVEuropa', 'El33.es@Originals', 'Esport3.es@Originals',
    'BonDiaTV', 'RNEparatodos', 'AtlanticoTelevision', '24HorasCanarias', '24HorasCatalunya', 'La2Canarias', 'La2Catalunya',
    '3CatCameresdeltemps', '3CatPlatsbruts', 'OndaCadiz', 'TeleElx', '7TV', 'La1', 'Clan', 'Teledeporte', 'TV3', 'ETB1', 'ETB2', 'SX3',
  ],
  // Voetbal: officiële zenders van clubs en de FIFA.
  sp_foot: [
    'CBSSportsGolazoNetwork', 'FIFAPlus.uk@English', 'FIFAPlusWomen', 'beINSPORTSXTRA', 'InterTV.it@SD', 'PortoCanal',
    'SportitaliaSolocalcio', 'beINSPORTSXTRAenEspanol', 'FIFAPlus.uk@Spain', 'FIFAPlus.uk@German', 'RealMadridTVEnglish',
  ],
  blue: ['BBCEarth', 'LoveThePlanet', 'WaterBear', 'EarthTouch', 'TerraMaterWILD'],
  adultswim: ['AdultSwim', 'AdultSwimRickandMorty', 'AdultSwimRobotChicken', 'AdultSwimAquaTeenHungerForce', 'AdultSwimSamuraiJack',
    'AdultSwimMetalocalypse', 'AdultSwimTheVentureBros', 'AdultSwimPrimal', 'AdultSwimTheEricAndreShow', 'AdultSwimChannel5',
    'AdultSwimDreamCorpLLC', 'AdultSwimOffTheAir', 'AdultSwimInfomercials', 'AdultSwimLastStreamOnTheLeft', 'AdultSwimBlackJesus',
    'AdultSwimYourPrettyFaceIsGoingToHell'],
  kids: ['Cartoonito.it@SD', 'Boing.it@SD'],
  k_toons: ['Cartoonito.it@SD', 'Boing.it@SD'],
  nature: ['NationalGeographicAbuDhabi', 'WaterBear', 'BBCEarth', 'PBSNature', 'LoveNature', 'SamsungWildlife', 'WildEarth', 'NatureTime', 'EarthTouch'],
  space: ['NASA', 'NASATV', 'NASAPlus', 'CuriosityNow', 'PBSScience', 'Mythbusters', 'AsharqDiscovery', 'DiscoveryChannel.it@SD'],
  bbc: ['BBCNews.uk@NorthAmerica', 'BBCEarth', 'BBCDrama', 'TopGear', 'DoctorWhoClassic', 'BBCFood', 'BBCHomeGarden', 'AntiquesRoadshowUK'],
  sp_hockey: ['FloHockey', 'NHLNetwork'],
  sp_sail: ['NauticalChannel', 'YachtingTV', 'SuperyachtTV'],
  live: ['NASATV', 'SpaceLivepoweredbysen', 'WildEarth', 'PeerTVSouthTyrol'],
  chill: ['StingrayNaturescape', 'DroneTV', 'FunRoads', 'ZenLIFEbyStingray'],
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
  /\.fast\.rakuten\.tv$/, /\.cdn\.turner\.com$/, /\.warnermediacdn\.com$/, /(^|\.)stingray\.com$/, /(^|\.)bloomberg\.com$/, /\.frequency\.stream$/, /(^|\.)its-newid\.net$/,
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
  /hopslan\.com$/, /thatsoretro\.com$/, /klowdtv\.com$/, /anixa\.tv$/, /muzkurd\.com$/, /tinyurl\.com$/, /ddns\.net$/, /dpdns\.org$/, /goprimetime\.info$/,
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

const NAME_FIXES = { 'NH Niews': 'NH Nieuws', 'L1mburg TV': 'L1 Limburg', 'NHL Network': 'NHL', 'Asharq Discovery': 'Asharq Discovery (AR)' };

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
  const country = COUNTRIES.find((c) => c.code === cc);
  const open = !!country?.open;
  // Lijsten met `geo`: ook streams die alleen in hun eigen land spelen (gemarkeerd, achteraan).
  // 'all' = elke zender mag; 'priority' = alleen de zenders uit de redactionele lijst.
  const geoOk = !!country?.geo;
  const usable = entries
    .filter((e) => !e.needsHeaders && isAllowedUrl(e.url) && !dead.has(e.url))
    .map((e) => ({ ...e, ...cleanName(e.title) }))
    .filter((e) => !SHOPPING.test(e.name) && !country?.not?.test(e.name))
    .filter((e) => geoOk || !e.tags.includes('Geo-blocked'));
  // Thema's: Engelstalige en Nederlandstalige zenders eerst.
  // FAST-platforms (Engelstalig) tellen ook als eerste keus.
  if (country?.theme) {
    const rank = (e) => (e.trusted || /\.(us|uk|ca|au|ie|nz|nl|be)(@|$)/i.test(e.id || '') ? 0 : 1);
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
      ...(country?.radio ? { radio: true } : {}),
      ...(e.tags.includes('Geo-blocked') ? { geo: (e.id.match(/\.([a-z]{2})(@|$)/) || [])[1] || e.cc || 'xx' } : {}),
      logo: e.logo,
      // Draagt nu een andere naam (en dus een ander logo) dan normaal: geen eigen logo tonen.
      ...(e.retitled ? { retitled: true } : {}),
      // Streams met CORS eerst: die spelen in elke browser, ook met terugspoelen.
      urls: [...new Set(alternatives.map((a) => a.url))].sort((a, b) => nocors.has(a) - nocors.has(b)),
    });
  };

  for (const key of PRIORITY[cc] || []) {
    const hits = usable.filter((e) => matchesKey(e.id, key));
    if (!hits.length) continue;
    // Bij twijfel liever een stream van een bekend platform vooraan.
    const geoOf = (e) => e.tags.includes('Geo-blocked');
    hits.sort((a, b) => (geoOf(a) - geoOf(b)) || (isPlatformUrl(b.url) - isPlatformUrl(a.url)));
    const firstId = hits[0].id;
    add(hits[0], hits.filter((h) => h.id === firstId));
  }

  for (const e of usable) {
    if (chosen.length >= max) break;
    if (e.tags.includes('Not 24/7')) continue;
    if (e.tags.includes('Geo-blocked') && country?.geo !== 'all') continue;
    if (!isPlatformUrl(e.url) && !e.trusted && !(open && isOwnDomain(e.id, e.url))) continue;
    const alts = usable.filter((h) => h.id && h.id === e.id && isPlatformUrl(h.url));
    add(e, alts.length ? alts : [e]);
  }

  // Zenders die alleen in hun eigen land spelen achteraan.
  chosen.sort((a, b) => !!a.geo - !!b.geo);
  return chosen.map((c, i) => ({ ...c, number: i + 1, country: cc }));
}
