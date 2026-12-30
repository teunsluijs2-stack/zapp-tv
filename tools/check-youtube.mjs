// Zoekt op YouTube de officiële livestreams en hele afleveringen van zenders die geen eigen open
// stream hebben, en schrijft ze naar js/ytlive.js. Alleen de kanalen van de rechthebbenden zelf,
// en alleen video's die ingebed mogen worden. De app speelt ze in de gewone YouTube-speler.
// Lukt een kanaal niet, dan blijft de vorige stand staan.

import { writeFile } from 'node:fs/promises';

// lists: de lijsten in de app. De NL-lijst (js/top30.js) verwijst met `yt` naar de id.
export const CHANNELS = [
  { id: 'cartoonnetwork', handle: 'cartoonnetworkuk', name: 'Cartoon Network', lists: ['kids', 'k_toons'], aliases: ['CN', 'Cartoon Network UK'] },
  { id: 'wbkids', handle: 'wbkids', name: 'WB Kids', lists: ['kids', 'k_toons'], aliases: ['Warner Bros Kids', 'Tom and Jerry', 'Looney Tunes'] },
  { id: 'cartoonito', handle: 'cartoonito', name: 'Cartoonito', lists: ['kids', 'k_small'], aliases: [] },
  { id: 'natgeokids', handle: 'natgeokids', name: 'Nat Geo Kids', lists: ['kids'], aliases: ['National Geographic Kids'] },
  { id: 'natgeo', handle: 'natgeo', name: 'National Geographic', lists: ['nature'], aliases: ['Nat Geo', 'NatGeo'] },
  { id: 'natgeoanimals', handle: 'natgeoanimals', name: 'Nat Geo Animals', lists: ['nature'], aliases: ['National Geographic Animals', 'Nat Geo Wild'] },
  { id: 'discovery', handle: 'discovery', name: 'Discovery', lists: ['space'], aliases: ['Discovery Channel'] },
  { id: 'sciencechannel', handle: 'sciencechannel', name: 'Science Channel', lists: ['space'], aliases: ['Discovery Science'] },
  { id: 'bbcearthscience', handle: 'bbcearthscience', name: 'BBC Earth Science', lists: ['bbc', 'space'], aliases: [] },
  { id: 'bbctimestamp', handle: 'bbctimestamp', name: 'BBC Timestamp', lists: ['bbc', 'history'], aliases: ['BBC History'] },
  { id: 'bbccomedygreats', handle: 'bbccomedygreats', name: 'BBC Comedy Greats', lists: ['bbc', 'comedy'], aliases: [] },
  { id: 'sailgp', handle: 'sailgp', name: 'SailGP', lists: ['sp_sail'], aliases: ['Sail GP'] },
  { id: 'goldengloberace', handle: 'goldengloberace', name: 'Golden Globe Race', lists: ['sp_sail'], aliases: [] },
  { id: 'disneychannel', handle: 'disneychannel', name: 'Disney Channel', lists: ['kids'], aliases: ['Disney'] },
  { id: 'disneyjr', handle: 'disneyjr', name: 'Disney Jr.', lists: ['kids', 'k_small'], aliases: ['Disney Junior'] },
  { id: 'nickjr', handle: 'nickjr', name: 'Nick Jr.', lists: ['kids', 'k_small'], aliases: ['Nick Junior', 'Paw Patrol'] },
  { id: 'boomerang', handle: 'boomeranguk', name: 'Boomerang', lists: ['kids', 'k_toons'], aliases: ['Tom en Jerry', 'Scooby Doo'] },
  { id: 'blueynl', handle: 'bluey-officieelnederland', name: 'Bluey (NL)', lists: ['kids', 'k_nl', 'k_small'], aliases: ['Bluey'] },
  { id: 'nijntje', handle: 'nijntje', name: 'Nijntje (NL)', lists: ['kids', 'k_nl', 'k_small'], aliases: ['Nijntje', 'Miffy'] },
  { id: 'mashanl', handle: 'mashabeardutch', name: 'Masha en de Beer (NL)', lists: ['kids', 'k_nl', 'k_small'], aliases: ['Masha en de Beer'] },
  { id: 'teletubbiesnl', handle: 'teletubbiesnederlands', name: 'Teletubbies (NL)', lists: ['kids', 'k_nl', 'k_small'], aliases: ['Teletubbies'] },
  { id: 'pocoyonl', handle: 'pocoyonederland', name: 'Pocoyo (NL)', lists: ['kids', 'k_nl', 'k_small'], aliases: ['Pocoyo'] },
  { id: 'tlc', handle: 'tlc', name: 'TLC (US)', lists: ['reality'], aliases: [] },
  { id: 'hgtv', handle: 'hgtv', name: 'HGTV', lists: ['home'], aliases: [] },
  { id: 'foodnetwork', handle: 'foodnetwork', name: 'Food Network', lists: ['food'], aliases: [] },
  { id: 'topgearclassic', handle: 'topgearclassic', name: 'Top Gear Classic', lists: ['bbc', 'cars'], aliases: [] },
  // Livecamera's: dieren, treinen en de aarde vanuit de ruimte.
  { id: 'africam', handle: 'africamvideos', name: 'Africam', lists: ['cams', 'nature'], aliases: ['Safari live', 'Drinkplaats'] },
  { id: 'explorecams', handle: 'explorelivenaturecams', name: 'Explore Nature Cams', lists: ['cams', 'nature'], aliases: ['Explore.org'] },
  { id: 'birdcams', handle: 'cornellbirdcams', name: 'Cornell Bird Cams', lists: ['cams', 'nature'], aliases: ['Vogelcamera'] },
  { id: 'montereybay', handle: 'montereybayaquarium', name: 'Monterey Bay Aquarium', lists: ['cams', 'blue'], aliases: ['Aquarium', 'Pinguïns'] },
  { id: 'virtualrailfan', handle: 'virtualrailfan', name: 'Virtual Railfan', lists: ['cams', 'cars'], aliases: ['Treinen live', 'Trains'] },
  { id: 'railcowgirl', handle: 'railcowgirl', name: 'RailCowGirl', lists: ['cams', 'chill'], aliases: ['Treinrit Noorwegen', 'Cab view'] },
  { id: 'kittenacademy', handle: 'kittenacademy', name: 'Kitten Academy', lists: ['cams', 'kids'], aliases: ['Kittens', 'Katten'] },
  { id: 'sen', handle: 'sen', name: 'Sen: de aarde live', lists: ['cams', 'space'], aliases: ['ISS', 'Aarde vanuit de ruimte'] },
  { id: 'nasayt', handle: 'nasa', name: 'NASA Live', lists: ['cams', 'space'], aliases: ['NASA'] },
  { id: 'lofigirl', handle: 'lofigirl', name: 'Lofi Girl', lists: ['mu_calm', 'chill'], aliases: ['Lofi'] },
  { id: 'nhkworld', handle: 'nhkworldjapan', name: 'NHK World Japan', lists: ['nw_asia', 'free'], aliases: ['NHK'] },
  { id: 'weltlive', handle: 'weltvideotv', name: 'WELT Live', lists: ['de'], aliases: ['WELT', 'N24'] },
  { id: 'euronewsde', handle: 'euronewsde', name: 'Euronews Deutsch', lists: ['de'], aliases: [] },
];

// Nederlandse zenders zonder open stream: de nieuwste lange video's van hun eigen kanaal (of van de
// omroepen die op die zender uitzenden). `id` is de naam in js/top30.js, `from` staat in de app.
export const EPISODES = [
  { id: 'NPO 1', from: 'KRO-NCRV, AVROTROS en MAX', handles: ['kro-ncrv', 'avrotros', 'omroepmax'] },
  { id: 'NPO 2', from: 'Nieuwsuur, NTR en VPRO', handles: ['nieuwsuur', 'ntr', 'vpro'] },
  { id: 'NPO 3', from: 'NPO Zapp', handles: ['npozapp'] },
  { id: 'NPO Politiek en Nieuws', from: 'Nieuwsuur en NOS', handles: ['nos', 'nieuwsuur'], min: 90 },
  { id: 'RTL 4', from: 'RTL en RTL Boulevard', handles: ['rtl', 'rtlboulevard'] },
  { id: 'RTL 5', from: 'Videoland', handles: ['videoland'] },
  { id: 'RTL 7', from: 'RTL', handles: ['rtl'], start: 5 },
  { id: 'RTL 8', from: 'RTL', handles: ['rtl'], start: 10 },
  { id: 'RTL Z', from: 'RTL Nieuws', handles: ['rtlnieuws'], min: 60 },
  { id: 'SBS6', from: 'SBS6', handles: ['sbs6'] },
  { id: 'Net5', from: 'NET5', handles: ['net5'] },
  { id: 'Comedy Central', from: 'Comedy Central NL', handles: ['comedycentralnl'], min: 120 },
  { id: 'TLC', from: 'TLC Nederland', handles: ['tlcnederland'] },
  { id: 'Discovery Channel', from: 'Discovery Nederland', handles: ['discoverynederland'] },
  { id: 'National Geographic', from: 'National Geographic Nederland', handles: ['natgeonl'] },
  { id: '24Kitchen', from: '24Kitchen', handles: ['24kitchen'], min: 120 },
  { id: 'Nickelodeon', from: 'Nickelodeon Nederlands', handles: ['nickelodeonnederlands'] },
  { id: 'MTV', from: 'MTV Nederland', handles: ['mtvnederland'] },
  { id: 'ESPN 1', from: 'ESPN NL', handles: ['espnnl'] },
  { id: 'Eurosport 1', from: 'Eurosport Nederland', handles: ['eurosport_nl'] },
];

// Makers met een eigen kanaal: niet live, wel altijd iets te zien. Hun nieuwste video's spelen achter elkaar.
export const MAKERS = [
  { id: 'notillgrowers', handles: ['notillgrowers'], name: 'No-Till Growers', lists: ['green'], aliases: ['No Till Growers'] },
  { id: 'huwrichards', handles: ['huwrichards'], name: 'Huw Richards', lists: ['green'], aliases: ['Hugh Richards'] },
  { id: 'selfsufficientme', handles: ['selfsufficientme'], name: 'Self Sufficient Me', lists: ['green'], aliases: ['Selfsufficientme'] },
  { id: 'mossybottom', handles: ['mossybottom'], name: 'Mossy Bottom', lists: ['green'], aliases: [] },
  { id: 'paulsellers', handles: ['paul.sellers'], name: 'Paul Sellers', lists: ['green'], aliases: ['Woodworking'] },
  { id: 'erikgrankvist', handles: ['erikgrankvist'], name: 'Erik Grankvist', lists: ['green', 'chill'], aliases: ['Erik Grandqvist'] },
  { id: 'primitivetechnology', handles: ['primitivetechnology9550'], name: 'Primitive Technology', lists: ['green', 'chill'], aliases: [] },
  { id: 'weltgeist', handles: ['weltgeistyt'], name: 'Weltgeist', lists: ['mind'], aliases: [] },
  { id: 'academyofideas', handles: ['academyofideas'], name: 'Academy of Ideas', lists: ['mind'], aliases: [] },
  { id: 'einzelganger', handles: ['einzelgänger'], name: 'Einzelgänger', lists: ['mind'], aliases: ['Einzelganger'] },
  // Zeilen: wedstrijden en mensen die op een boot leven of er een bouwen.
  { id: 'vendeeglobetv', handles: ['vendeeglobetv'], name: 'Vendée Globe', lists: ['sp_sail'], aliases: ['Vendee Globe'] },
  { id: 'americascup', handles: ['americascup'], name: "America's Cup", lists: ['sp_sail'], aliases: ['Americas Cup'] },
  { id: 'theoceanrace', handles: ['theoceanrace'], name: 'The Ocean Race', lists: ['sp_sail'], aliases: ['Volvo Ocean Race'] },
  { id: '52superseries', handles: ['52superseries'], name: '52 Super Series', lists: ['sp_sail'], aliases: [] },
  { id: 'wmrt', handles: ['wmrt'], name: 'World Match Racing Tour', lists: ['sp_sail'], aliases: [] },
  { id: 'cycatv', handles: ['cycatv'], name: 'Sydney Hobart (CYCA TV)', lists: ['sp_sail'], aliases: ['Sydney Hobart Yacht Race'] },
  { id: 'yachtingworld', handles: ['yachtingworld'], name: 'Yachting World', lists: ['sp_sail'], aliases: [] },
  { id: 'planetsailonline', handles: ['planetsailonline'], name: 'PlanetSail', lists: ['sp_sail'], aliases: ['Planet Sail'] },
  { id: 'erikaanderaa', handles: ['erikaanderaa'], name: 'No Bullshit Just Sailing', lists: ['sp_sail'], aliases: ['Erik Aanderaa'] },
  { id: 'sampsonboatco', handles: ['sampsonboatco'], name: 'Tally Ho (Sampson Boat Co)', lists: ['sp_sail'], aliases: ['Sampson Boat', 'Leo Goolden'] },
  { id: 'acorntoarabella', handles: ['acorntoarabella'], name: 'Acorn to Arabella', lists: ['sp_sail'], aliases: ['Bootbouwen'] },
  { id: 'sailinglavagabonde', handles: ['sailinglavagabonde'], name: 'Sailing La Vagabonde', lists: ['sp_sail'], aliases: [] },
  { id: 'sailinguma', handles: ['sailinguma'], name: 'Sailing Uma', lists: ['sp_sail'], aliases: [] },
  { id: 'svdelos', handles: ['svdelos'], name: 'SV Delos', lists: ['sp_sail'], aliases: ['Sailing Delos'] },
  { id: 'gonewiththewynns', handles: ['gonewiththewynns'], name: 'Gone with the Wynns', lists: ['sp_sail'], aliases: [] },
  { id: 'windhippiesailing', handles: ['windhippiesailing'], name: 'Wind Hippie Sailing', lists: ['sp_sail'], aliases: [] },
  { id: 'thesailingfrenchman', handles: ['thesailingfrenchman'], name: 'The Sailing Frenchman', lists: ['sp_sail'], aliases: [] },
  { id: 'saillife', handles: ['saillife'], name: 'Sail Life', lists: ['sp_sail'], aliases: [] },
  // Wintersport
  { id: 'biathlonworld', handles: ['biathlonworld'], name: 'Biathlon', lists: ['sp_winter'], aliases: ['IBU'] },
  { id: 'skiandsnowboardworldcup', handles: ['skiandsnowboardworldcup'], name: 'Ski & Snowboard World Cup', lists: ['sp_winter'], aliases: ['FIS', 'Skiën', 'Skispringen'] },
  { id: 'skatingisu', handles: ['skatingisu'], name: 'Schaatsen (ISU)', lists: ['sp_winter'], aliases: ['Skating ISU', 'Shorttrack', 'Kunstrijden', 'Schaatsen'] },
  { id: 'worldcurling', handles: ['worldcurling'], name: 'World Curling', lists: ['sp_winter'], aliases: ['Curling'] },
  { id: 'ibsf', handles: ['ibsf'], name: 'Bobslee & skeleton (IBSF)', lists: ['sp_winter'], aliases: ['Bobsleeën', 'IBSF'] },
  // Balsporten en rackets
  { id: 'volleyballworld', handles: ['volleyballworld'], name: 'Volleyball World', lists: ['sp_ball'], aliases: ['Volleybal'] },
  { id: 'fiba', handles: ['fiba'], name: 'FIBA Basketball', lists: ['sp_ball'], aliases: ['Basketbal'] },
  { id: 'fihockey', handles: ['fihockey'], name: 'FIH Hockey', lists: ['sp_ball'], aliases: ['Hockey'] },
  { id: 'worldrugby', handles: ['worldrugby'], name: 'World Rugby', lists: ['sp_ball'], aliases: ['Rugby'] },
  { id: 'bwf', handles: ['bwf'], name: 'BWF Badminton', lists: ['sp_ball'], aliases: ['Badminton'] },
  { id: 'wttglobal', handles: ['wttglobal'], name: 'World Table Tennis', lists: ['sp_ball'], aliases: ['Tafeltennis', 'Pingpong'] },
  { id: 'premierpadelofficial', handles: ['premierpadelofficial'], name: 'Premier Padel', lists: ['sp_ball'], aliases: ['Padel'] },
  // Atletiek, fietsen en water
  { id: 'olympics', handles: ['olympics'], name: 'Olympic Games', lists: ['sp_athl', 'sport'], aliases: ['Olympische Spelen'] },
  { id: 'worldathletics', handles: ['worldathletics'], name: 'World Athletics', lists: ['sp_athl', 'sport'], aliases: ['Atletiek'] },
  { id: 'europeanathletics', handles: ['europeanathletics'], name: 'European Athletics', lists: ['sp_athl'], aliases: [] },
  { id: 'gcnracing', handles: ['gcnracing'], name: 'GCN Racing', lists: ['sp_athl'], aliases: ['Wielrennen', 'Fietsen'] },
  { id: 'ucimtbworldseries', handles: ['uci_mtbworldseries'], name: 'UCI Mountain Bike', lists: ['sp_athl'], aliases: ['Mountainbike'] },
  { id: 'worldtriathlon', handles: ['worldtriathlon'], name: 'World Triathlon', lists: ['sp_athl'], aliases: ['Triatlon'] },
  { id: 'ironmantriathlon', handles: ['ironmantriathlon'], name: 'IRONMAN', lists: ['sp_athl'], aliases: [] },
  { id: 'worldaquatics', handles: ['worldaquatics'], name: 'World Aquatics', lists: ['sp_athl'], aliases: ['Zwemmen'] },
  { id: 'worldrowingofficial', handles: ['worldrowingofficial'], name: 'World Rowing', lists: ['sp_athl'], aliases: ['Roeien'] },
  { id: 'crossfit', handles: ['crossfit'], name: 'CrossFit', lists: ['sp_athl'], aliases: [] },
  // Motorsport en surfen
  { id: 'formula1', handles: ['formula1'], name: 'Formula 1', lists: ['sp_action', 'sport'], aliases: ['Formule 1', 'F1'] },
  { id: 'wrc', handles: ['wrc'], name: 'WRC Rally', lists: ['sp_action', 'sport'], aliases: ['Rally'] },
  { id: 'fiawec', handles: ['fiawec'], name: 'FIA WEC (Le Mans)', lists: ['sp_action'], aliases: ['Le Mans'] },
  { id: 'fiaformulae', handles: ['fiaformulae'], name: 'Formula E', lists: ['sp_action'], aliases: ['Formule E'] },
  { id: 'gtworld', handles: ['gtworld'], name: 'GT World', lists: ['sp_action'], aliases: [] },
  { id: 'wsl', handles: ['wsl'], name: 'World Surf League', lists: ['sp_action'], aliases: ['Surfen'] },
  { id: 'redbull', handles: ['redbull'], name: 'Red Bull', lists: ['sp_action'], aliases: [] },
  { id: 'redbullbike', handles: ['redbullbike'], name: 'Red Bull Bike', lists: ['sp_action'], aliases: [] },
  { id: 'bundesliga', handles: ['bundesliga'], name: 'Bundesliga', lists: ['sp_foot'], aliases: [] },
  // Bijzondere sporten
  { id: 'jellesmarbleruns', handles: ['jellesmarbleruns'], name: "Jelle's Marble Runs", lists: ['sp_odd', 'free'], aliases: ['Knikkerrace', 'Knikkers'] },
  { id: 'worldchasetag', handles: ['worldchasetag'], name: 'World Chase Tag', lists: ['sp_odd', 'free'], aliases: ['Tikkertje'] },
  { id: 'redbullcliffdiving', handles: ['redbullcliffdiving'], name: 'Red Bull Cliff Diving', lists: ['sp_odd'], aliases: ['Klifduiken'] },
  { id: 'worldcubeassociationofficial', handles: ['worldcubeassociationofficial'], name: 'Speedcubing', lists: ['sp_odd'], aliases: ["Rubik's Cube", 'Kubus'] },
  { id: 'officialpdc', handles: ['officialpdc'], name: 'PDC Darts', lists: ['sp_odd'], aliases: ['Darts'] },
  { id: 'worldsnookertour', handles: ['worldsnookertour'], name: 'World Snooker Tour', lists: ['sp_odd'], aliases: ['Snooker'] },
  { id: 'worldnineballtour1', handles: ['worldnineballtour1'], name: 'World Nineball Tour', lists: ['sp_odd'], aliases: ['Poolbiljart'] },
  { id: 'worldarcherytv', handles: ['worldarcherytv'], name: 'World Archery', lists: ['sp_odd'], aliases: ['Boogschieten'] },
  { id: 'theworldsstrongestman', handles: ['theworldsstrongestman'], name: "The World's Strongest Man", lists: ['sp_odd'], aliases: ['Sterkste man'] },
  { id: 'chess', handles: ['chess'], name: 'Chess.com', lists: ['sp_odd'], aliases: ['Schaken'] },
  { id: 'feichannel', handles: ['feichannel'], name: 'FEI Paardensport', lists: ['sp_odd'], aliases: ['Paarden', 'FEI'] },
  // Makers en uitvinders
  { id: 'colinfurze', handles: ['colinfurze'], name: 'Colin Furze', lists: ['make'], aliases: [] },
  { id: 'theslowmoguys', handles: ['theslowmoguys'], name: 'The Slow Mo Guys', lists: ['make', 'free'], aliases: ['Slow motion'] },
  { id: 'hydraulicpresschannel', handles: ['hydraulicpresschannel'], name: 'Hydraulic Press Channel', lists: ['make'], aliases: [] },
  { id: 'wintergatan', handles: ['wintergatan'], name: 'Wintergatan (Marble Machine)', lists: ['make', 'free'], aliases: ['Marble Machine'] },
  { id: 'stuffmadehere', handles: ['stuffmadehere'], name: 'Stuff Made Here', lists: ['make'], aliases: [] },
  { id: 'htme', handles: ['htme'], name: 'How To Make Everything', lists: ['make'], aliases: [] },
  { id: 'nilered', handles: ['nilered'], name: 'NileRed', lists: ['make'], aliases: ['Scheikunde'] },
  { id: 'mymechanics', handles: ['mymechanics'], name: 'my mechanics', lists: ['make'], aliases: ['Restauratie'] },
  { id: 'baumgartnerrestoration', handles: ['baumgartnerrestoration'], name: 'Baumgartner Restoration', lists: ['make', 'free'], aliases: ['Schilderijen restaureren'] },
  { id: 'technologyconnections', handles: ['technologyconnections'], name: 'Technology Connections', lists: ['make'], aliases: [] },
  { id: 'practicalengineeringchannel', handles: ['practicalengineeringchannel'], name: 'Practical Engineering', lists: ['make'], aliases: ['Bruggen'] },
  { id: 'smartereveryday', handles: ['smartereveryday'], name: 'SmarterEveryDay', lists: ['make'], aliases: [] },
  // Korte films
  { id: 'watchdust', handles: ['watchdust'], name: 'DUST', lists: ['short'], aliases: ['Sci-fi kort'] },
  { id: 'omeleto', handles: ['omeleto'], name: 'Omeleto', lists: ['short'], aliases: [] },
  { id: 'shortoftheweek', handles: ['shortoftheweek'], name: 'Short of the Week', lists: ['short'], aliases: [] },
  { id: 'watchalter', handles: ['watchalter'], name: 'ALTER', lists: ['short'], aliases: ['Horror kort'] },
  // Weten en verwonderen
  { id: 'kurzgesagt', handles: ['kurzgesagt'], name: 'Kurzgesagt', lists: ['space'], aliases: [] },
  { id: 'veritasium', handles: ['veritasium'], name: 'Veritasium', lists: ['space'], aliases: [] },
  { id: 'vsauce', handles: ['vsauce'], name: 'Vsauce', lists: ['space'], aliases: [] },
  { id: 'historyoftheuniverse', handles: ['historyoftheuniverse'], name: 'History of the Universe', lists: ['space'], aliases: [] },
  { id: 'ted', handles: ['ted'], name: 'TED', lists: ['mind'], aliases: ['TED Talks'] },
  { id: 'tastinghistory', handles: ['tastinghistory'], name: 'Tasting History', lists: ['history', 'food'], aliases: ['Max Miller'] },
  { id: 'townsends', handles: ['townsends'], name: 'Townsends', lists: ['history'], aliases: ['18e eeuw'] },
  { id: 'rijksmuseumamsterdam', handles: ['rijksmuseumamsterdam'], name: 'Rijksmuseum', lists: ['history'], aliases: [] },
  { id: 'tomscottgo', handles: ['tomscottgo'], name: 'Tom Scott', lists: ['travel', 'free'], aliases: [] },
  { id: 'greatbigstory', handles: ['greatbigstory'], name: 'Great Big Story', lists: ['travel', 'free'], aliases: [] },
  { id: 'geographynow', handles: ['geographynow'], name: 'Geography Now', lists: ['travel'], aliases: [] },
  { id: 'rambalac', handles: ['rambalac'], name: 'Rambalac: wandelen in Japan', lists: ['travel', 'chill'], aliases: ['Japan'] },
  { id: 'prowalktours', handles: ['prowalktours'], name: 'Prowalk Tours', lists: ['travel', 'chill'], aliases: ['Stadswandeling'] },
  { id: 'cruisingthecut', handles: ['cruisingthecut'], name: 'Cruising the Cut', lists: ['travel', 'chill'], aliases: ['Narrowboat'] },
  { id: 'crackingthecryptic', handles: ['crackingthecryptic'], name: 'Cracking the Cryptic', lists: ['games', 'odd'], aliases: ['Sudoku'] },
  { id: 'nprmusic', handles: ['nprmusic'], name: 'NPR Tiny Desk', lists: ['mu_live', 'free'], aliases: ['Tiny Desk'] },
  { id: 'boilerroom', handles: ['boilerroom'], name: 'Boiler Room', lists: ['mu_live', 'mu_dance'], aliases: [] },
  // Duitsland
  { id: 'tagesschau', handles: ['tagesschau'], name: 'tagesschau', lists: ['de'], aliases: [], lang: 'de', min: 240 },
  { id: 'zdfheute', handles: ['zdfheute'], name: 'ZDFheute', lists: ['de'], aliases: [], lang: 'de' },
  { id: 'heuteshow', handles: ['heuteshow'], name: 'heute-show', lists: ['de'], aliases: [], lang: 'de' },
  { id: 'zdfmagazinroyale', handles: ['zdfmagazinroyale'], name: 'ZDF Magazin Royale', lists: ['de'], aliases: ['Böhmermann'], lang: 'de' },
  { id: 'extra3', handles: ['extra3'], name: 'extra 3', lists: ['de'], aliases: [], lang: 'de' },
  { id: 'zdfdoku', handles: ['zdfdoku'], name: 'ZDFdoku', lists: ['de'], aliases: ['ZDFinfo Doku'], lang: 'de' },
  { id: 'terraxleschundco', handles: ['terraxleschundco'], name: 'Terra X Lesch & Co', lists: ['de'], aliases: ['Harald Lesch'], lang: 'de' },
  { id: 'terraxhistory', handles: ['terraxhistory'], name: 'Terra X History', lists: ['de'], aliases: [], lang: 'de' },
  { id: 'terraxnature', handles: ['terrax_nature'], name: 'Terra X Nature', lists: ['de'], aliases: [], lang: 'de' },
  { id: 'artede', handles: ['artede'], name: 'ARTE Dokus', lists: ['de'], aliases: ['ARTEde'], lang: 'de' },
  { id: 'ndrdoku', handles: ['ndrdoku'], name: 'NDR Doku', lists: ['de'], aliases: [], lang: 'de' },
  { id: 'wdrdoku', handles: ['wdrdoku'], name: 'WDR Doku', lists: ['de'], aliases: [], lang: 'de' },
  { id: 'swrdoku', handles: ['swrdoku'], name: 'SWR Doku', lists: ['de'], aliases: [], lang: 'de' },
  { id: 'bayerischerrundfunk', handles: ['bayerischerrundfunk'], name: 'Bayerischer Rundfunk', lists: ['de'], aliases: ['BR'], lang: 'de' },
  { id: 'hessischerrundfunkard', handles: ['hessischerrundfunkard'], name: 'Hessischer Rundfunk', lists: ['de'], aliases: ['HR'], lang: 'de' },
  { id: 'ardreisen', handles: ['ardreisen'], name: 'ARD Reisen', lists: ['de'], aliases: [], lang: 'de' },
  { id: 'ardcrimetime', handles: ['ardcrimetime'], name: 'ARD Crime Time', lists: ['de'], aliases: [], lang: 'de' },
  { id: 'servustv', handles: ['servustv'], name: 'ServusTV On', lists: ['de'], aliases: ['ServusTV'], lang: 'de' },
  { id: 'baresfuerrares', handles: ['baresfuerrares'], name: 'Bares für Rares', lists: ['de'], aliases: [], lang: 'de' },
  { id: 'quarks', handles: ['quarks'], name: 'Quarks', lists: ['de'], aliases: [], lang: 'de' },
  { id: 'maithinkx', handles: ['maithinkx'], name: 'MAITHINK X', lists: ['de'], aliases: [], lang: 'de' },
  { id: 'galileooffiziell', handles: ['galileooffiziell'], name: 'Galileo', lists: ['de'], aliases: ['ProSieben'], lang: 'de' },
  { id: 'kabeleins', handles: ['kabeleins'], name: 'Kabel Eins', lists: ['de'], aliases: [], lang: 'de' },
  { id: 'derspiegel', handles: ['derspiegel'], name: 'DER SPIEGEL', lists: ['de'], aliases: ['Spiegel TV'], lang: 'de' },
  { id: 'weltdoku', handles: ['weltdoku'], name: 'WELT Doku', lists: ['de'], aliases: [], lang: 'de' },
  { id: 'strgf', handles: ['strg_f'], name: 'STRG_F', lists: ['de'], aliases: [], lang: 'de' },
  { id: 'ykollektiv', handles: ['ykollektiv'], name: 'Y-Kollektiv', lists: ['de'], aliases: [], lang: 'de' },
  { id: 'simplicissimus', handles: ['simplicissimus'], name: 'Simplicissimus', lists: ['de'], aliases: [], lang: 'de' },
  { id: 'kurzgesagtde', handles: ['kurzgesagtde'], name: 'Dinge Erklärt', lists: ['de'], aliases: ['Kurzgesagt Deutsch'], lang: 'de' },
  { id: 'sandmann', handles: ['sandmann'], name: 'Unser Sandmännchen (DE)', lists: ['de', 'kids'], aliases: ['Sandmann'], lang: 'de' },
  { id: 'checkerwelt', handles: ['checkerwelt'], name: 'CHECKER WELT (DE)', lists: ['de', 'kids'], aliases: ['Checker Tobi'], lang: 'de' },
  { id: 'zdftivi', handles: ['zdftivi'], name: 'ZDFtivi (DE)', lists: ['de', 'kids'], aliases: [], lang: 'de' },
  // Kinderzenders in het Nederlands
  { id: 'hetklokhuis', handles: ['hetklokhuis'], name: 'Het Klokhuis', lists: ['kids', 'k_nl', 'k_learn'], aliases: ['Klokhuis'], lang: 'nl' },
  { id: 'kinderenvoorkinderen', handles: ['kinderenvoorkinderen.'], name: 'Kinderen voor Kinderen', lists: ['kids', 'k_nl'], aliases: ['KvK'], lang: 'nl', min: 120 },
  { id: 'peppapignederlandsofficial', handles: ['peppapignederlandsofficial'], name: 'Peppa Pig (NL)', lists: ['kids', 'k_nl', 'k_small'], aliases: ['Peppa Pig'], lang: 'nl' },
  { id: 'pawpatrolnederlands', handles: ['pawpatrolnederlands'], name: 'PAW Patrol (NL)', lists: ['kids', 'k_nl', 'k_small'], aliases: ['Paw Patrol'], lang: 'nl' },
  { id: 'brandweermansam', handles: ['brandweermansam'], name: 'Brandweerman Sam (NL)', lists: ['kids', 'k_nl', 'k_small'], aliases: [], lang: 'nl' },
  { id: 'bobdebouwerofficieel', handles: ['bobdebouwerofficieel'], name: 'Bob de Bouwer (NL)', lists: ['kids', 'k_nl', 'k_small'], aliases: [], lang: 'nl' },
  { id: 'dikkiedik', handles: ['dikkiedik'], name: 'Dikkie Dik (NL)', lists: ['kids', 'k_nl', 'k_small'], aliases: [], lang: 'nl', min: 60 },
  { id: 'woezelenpip', handles: ['woezelenpip'], name: 'Woezel & Pip (NL)', lists: ['kids', 'k_nl', 'k_small'], aliases: [], lang: 'nl', min: 60 },
  { id: 'desmurfennl', handles: ['desmurfennl'], name: 'De Smurfen (NL)', lists: ['kids', 'k_nl', 'k_toons'], aliases: ['Smurfen'], lang: 'nl' },
  { id: 'wickiedeviking', handles: ['wickiedeviking'], name: 'Wickie de Viking (NL)', lists: ['kids', 'k_nl', 'k_toons'], aliases: [], lang: 'nl' },
  // Kinderen: ontdekken, tekenen, bewegen en meer tekenfilms
  { id: 'scishowkids', handles: ['scishowkids'], name: 'SciShow Kids', lists: ['kids', 'k_learn'], aliases: [] },
  { id: 'crashcoursekids', handles: ['crashcoursekids'], name: 'Crash Course Kids', lists: ['kids', 'k_learn'], aliases: [] },
  { id: 'teded', handles: ['teded'], name: 'TED-Ed', lists: ['kids', 'k_learn'], aliases: [] },
  { id: 'peekabookidz', handles: ['peekaboo_kidz'], name: 'Peekaboo Kidz', lists: ['kids', 'k_learn'], aliases: [] },
  { id: 'freeschool', handles: ['freeschool'], name: 'Free School', lists: ['kids', 'k_learn'], aliases: [] },
  { id: 'bbcearthkids', handles: ['bbcearthkids'], name: 'BBC Earth Kids', lists: ['kids', 'k_learn'], aliases: [] },
  { id: 'artforkidshub', handles: ['artforkidshub'], name: 'Art for Kids Hub', lists: ['kids', 'k_learn'], aliases: ['Tekenen'] },
  { id: 'cosmickidsyoga', handles: ['cosmickidsyoga'], name: 'Cosmic Kids Yoga', lists: ['kids', 'k_learn'], aliases: ['Yoga', 'Bewegen'] },
  { id: 'storylineonline', handles: ['storylineonline'], name: 'Storyline Online', lists: ['kids', 'k_learn'], aliases: ['Voorlezen'] },
  { id: 'sesamestreet', handles: ['sesamestreet'], name: 'Sesame Street', lists: ['kids', 'k_small'], aliases: ['Sesamstraat'] },
  { id: 'numberblocks', handles: ['numberblocks'], name: 'Numberblocks', lists: ['kids', 'k_small'], aliases: [] },
  { id: 'officialalphablocks', handles: ['officialalphablocks'], name: 'Alphablocks', lists: ['kids', 'k_small'], aliases: [] },
  { id: 'thomasandfriends', handles: ['thomasandfriends'], name: 'Thomas & Friends', lists: ['kids', 'k_small'], aliases: ['Thomas de Trein'] },
  { id: 'thedodokids', handles: ['thedodokids'], name: 'Dodo Kids', lists: ['kids', 'k_small'], aliases: ['Dieren'] },
  { id: 'shaunthesheepofficial', handles: ['shaunthesheepofficial'], name: 'Shaun the Sheep', lists: ['kids', 'k_toons'], aliases: ['Shaun het Schaap'] },
  { id: 'pingu', handles: ['pingu'], name: 'Pingu', lists: ['kids', 'k_toons'], aliases: [] },
  { id: 'simonscat', handles: ['simonscat'], name: "Simon's Cat", lists: ['kids', 'k_toons'], aliases: [] },
  { id: 'lego', handles: ['lego'], name: 'LEGO', lists: ['kids', 'k_toons'], aliases: [] },
  { id: 'paddingtonbearofficial', handles: ['paddingtonbearofficial'], name: 'Paddington', lists: ['kids', 'k_toons'], aliases: ['Beertje Paddington'] },
].map((m) => ({ lang: 'en', old: true, min: 240, keep: 10, ...m }));

const FILE = new URL('../js/ytlive.js', import.meta.url);
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  'Accept-Language': 'en', Cookie: 'SOCS=CAI; CONSENT=YES+1',
};
const get = (url, lang = 'en') => fetch(url, { headers: { ...HEADERS, 'Accept-Language': lang }, signal: AbortSignal.timeout(20e3) });

/** Alle video's in de paginagegevens die nu live zijn: [id, titel]. */
function livesIn(node, out = []) {
  if (!node || typeof node !== 'object') return out;
  const v = node.videoRenderer || node.gridVideoRenderer;
  const l = node.lockupViewModel;
  if (v) {
    if (/"style":"LIVE"|BADGE_STYLE_TYPE_LIVE_NOW/.test(JSON.stringify(v))) out.push([v.videoId, v.title?.runs?.[0]?.text || '']);
  } else if (l) {
    if (/BADGE_STYLE_LIVE|"text":"LIVE"/.test(JSON.stringify(l.contentImage || ''))) out.push([l.contentId, l.metadata?.lockupMetadataViewModel?.title?.content || '']);
  } else for (const k of Object.keys(node)) livesIn(node[k], out);
  return out;
}

// "🔴 LIVE: Predator Battles | Savage Kingdom | #live" wordt "Predator Battles".
const clean = (t) => t.normalize('NFKC').replace(/#\S+|@\S+/g, '').replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, '')
  .split(/\s*[|\u2014]\s*/).map((p) => p.replace(/^\W*(live(stream)?( now)?|watch now)\b[\s:!–—-]*(24\/7\b[\s:!]*)?/i, '').trim()).filter(Boolean)[0]?.replace(/^from the /i, '').replace(/\s+([!?])/g, '$1').replace(/\s+/g, ' ').slice(0, 70) || '';

async function page(handle, tab, lang) {
  const res = await get(`https://www.youtube.com/@${encodeURIComponent(handle)}/${tab}`, lang);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const m = (await res.text()).match(/var ytInitialData = (\{.*?\});<\/script>/s);
  const data = m && JSON.parse(m[1]);
  const channelId = data?.metadata?.channelMetadataRenderer?.externalId;
  if (!channelId) throw new Error('geen kanaalgegevens');
  return data;
}

// oEmbed geeft 401 als inbedden uitstaat, en noemt het kanaal waar de video van is.
async function embeddable(v, handle) {
  const o = await get(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${v}`);
  if (!o.ok) return false;
  const { author_url: by = '' } = await o.json();
  return decodeURIComponent(by).toLowerCase().endsWith(`/@${handle}`);
}

/** Gewone video's op een kanaalpagina: { v, title, sec, age }. */
function videosIn(node, out = []) {
  if (!node || typeof node !== 'object') return out;
  const l = node.lockupViewModel;
  const r = node.videoRenderer || node.gridVideoRenderer;
  const secs = (t) => (t || '').split(':').reduce((s, x) => s * 60 + Number(x), 0);
  if (l) {
    const m = l.metadata?.lockupMetadataViewModel;
    out.push({ v: l.contentId, title: m?.title?.content || '', sec: secs(JSON.stringify(l.contentImage || '').match(/"text":"(\d+:[\d:]+)"/)?.[1]), age: JSON.stringify(m?.metadata || '').match(/"content":"([^"]* (?:ago|geleden))"/)?.[1] || '' });
  } else if (r) out.push({ v: r.videoId, title: r.title?.runs?.[0]?.text || '', sec: secs(r.lengthText?.simpleText), age: r.publishedTimeText?.simpleText || '' });
  else for (const k of Object.keys(node)) videosIn(node[k], out);
  return out;
}

async function episodes(ch) {
  const perHandle = await Promise.all(ch.handles.map(async (h) => {
    const all = videosIn(await page(h, 'videos', ch.lang || 'nl'))
      .filter((x) => x.sec >= (ch.min || 480) && (ch.old || !/\b([3-9]|\d\d) (years|jaar) /.test(x.age)) && !/trailer|teaser/i.test(x.title));
    const good = [];
    for (const x of all.slice(0, 14)) if (good.length < (ch.keep || 14) && await embeddable(x.v, h)) good.push({ v: x.v, t: clean(x.title) });
    return good;
  }));
  // Om en om van elk kanaal, nieuwste eerst.
  const videos = [];
  for (let i = 0; i < 14; i++) for (const l of perHandle) if (l[i] && videos.length < (ch.keep || 18)) videos.push(l[i]);
  // Dezelfde bron voor meer zenders: elk begint op een andere plek.
  const from = (ch.start || 0) % (videos.length || 1);
  return { ...ch, videos: [...videos.slice(from), ...videos.slice(0, from)] };
}

async function check(ch) {
  const data = await page(ch.handle, 'streams');
  const found = [...new Map(livesIn(data)).entries()].slice(0, 4);
  const videos = [];
  for (const [v, title] of found) if (await embeddable(v, ch.handle)) videos.push({ v, t: clean(title) });
  return { ...ch, videos };
}

const old = await import(FILE).catch(() => null);
async function run(list, fn, before, word) {
  const prev = new Map((before || []).map((c) => [c.id, c]));
  const out = [];
  let next = 0;
  await Promise.all(Array.from({ length: 12 }, async () => {
    while (next < list.length) {
      const i = next++;
      const ch = list[i];
      for (let attempt = 0; !out[i]; attempt++) {
        try {
          out[i] = await fn(ch);
          console.log(`${ch.name || ch.id}: ${out[i].videos.length} ${word}${out[i].videos[0] ? ` (${out[i].videos[0].t})` : ''}`);
        } catch (e) {
          if (attempt < 1) { await new Promise((r) => setTimeout(r, 2000)); continue; }
          console.log(`${ch.name || ch.id}: niet gecontroleerd (${e.message}), vorige stand blijft`);
          out[i] = { ...ch, videos: prev.get(ch.id)?.videos || [] };
        }
      }
    }
  }));
  return out;
}
const live = await run(CHANNELS, check, old?.default, 'live');
const eps = await run(EPISODES, episodes, old?.episodes, "video's");
const makers = await run(MAKERS, episodes, old?.makers, "video's");
const slim = (l) => `[\n${l.map(({ handle, handles, min, start, lang, keep, old: _, ...c }) => JSON.stringify(c)).join(',\n')}\n]`;
await writeFile(FILE, `// Gegenereerd door tools/check-youtube.mjs: officiële livestreams en afleveringen op YouTube.\nexport default ${slim(live)};\nexport const episodes = ${slim(eps)};\nexport const makers = ${slim(makers)};\n`);
console.log(`YouTube: ${live.filter((c) => c.videos.length).length}/${live.length} kanalen live, ${eps.filter((c) => c.videos.length).length}/${eps.length} zenders met afleveringen, ${makers.filter((c) => c.videos.length).length}/${makers.length} makers`);
