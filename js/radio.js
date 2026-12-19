// Radio: officiële streams van de zenders zelf (geen doorgeefluiken).
// Speelt in de app als audio, met een eigen radiokaart in beeld. Niet in Verras me.
// De streamcontrole (tools/check-streams.mjs) haalt zenders die niet werken eruit.
const stw = (call) => `https://playerservices.streamtheworld.com/api/livestream-redirect/${call}.mp3`;
const bbc = (id) => `https://as-hls-ww-live.akamaized.net/pool_904/live/ww/${id}/${id}.isml/${id}-audio%3d96000.norewind.m3u8`;
const fip = (id) => `https://icecast.radiofrance.fr/${id}-hifi.aac`;
const soma = (id) => `https://ice1.somafm.com/${id}-128-mp3`;

export const RADIO = [
  // Nederland
  { id: 'NPORadio2.nl', name: 'NPO Radio 2', url: 'https://icecast.omroep.nl/radio2-bb-mp3' },
  { id: 'NPO3FM.nl', name: 'NPO 3FM', url: 'https://icecast.omroep.nl/3fm-bb-mp3' },
  { id: 'NPORadio1.nl', name: 'NPO Radio 1', url: 'https://icecast.omroep.nl/radio1-bb-mp3' },
  { id: 'NPOKlassiek.nl', name: 'NPO Klassiek', url: 'https://icecast.omroep.nl/radio4-bb-mp3' },
  { id: 'NPORadio5.nl', name: 'NPO Radio 5', url: 'https://icecast.omroep.nl/radio5-bb-mp3' },
  { id: 'Qmusic.nl', name: 'Qmusic', url: 'https://icecast-qmusicnl-cdp.triple-it.nl/Qmusic_nl_live_96.mp3' },
  { id: 'Radio538.nl', name: 'Radio 538', url: stw('RADIO538') },
  { id: 'SkyRadio.nl', name: 'Sky Radio', url: stw('SKYRADIO') },
  { id: 'Radio10.nl', name: 'Radio 10', url: stw('RADIO10') },
  { id: 'RadioVeronica.nl', name: 'Radio Veronica', url: stw('VERONICA') },
  { id: 'KINK.nl', name: 'KINK', url: stw('KINK') },
  { id: 'SLAM.nl', name: 'SLAM!', url: 'https://stream.slam.nl/slam_mp3' },
  { id: '100NL.nl', name: '100% NL', url: 'https://stream.100p.nl/100pctnl.mp3' },
  // België
  { id: 'StuBru.be', name: 'Studio Brussel', url: 'https://icecast.vrtcdn.be/stubru-high.mp3' },
  { id: 'MNM.be', name: 'MNM', url: 'https://icecast.vrtcdn.be/mnm-high.mp3' },
  // Verenigd Koninkrijk (BBC, wereldwijde streams)
  { id: 'BBCRadio1.uk', name: 'BBC Radio 1', url: bbc('bbc_radio_one') },
  { id: 'BBCRadio2.uk', name: 'BBC Radio 2', url: bbc('bbc_radio_two') },
  { id: 'BBC6Music.uk', name: 'BBC Radio 6 Music', url: bbc('bbc_6music') },
  { id: 'BBCWorldService.uk', name: 'BBC World Service', url: bbc('bbc_world_service') },
  // Frankrijk: FIP en zijn themazenders
  { id: 'FIP.fr', name: 'FIP', url: fip('fip') },
  { id: 'FIPJazz.fr', name: 'FIP Jazz', url: fip('fipjazz') },
  { id: 'FIPGroove.fr', name: 'FIP Groove', url: fip('fipgroove') },
  { id: 'FIPElectro.fr', name: 'FIP Electro', url: fip('fipelectro') },
  { id: 'FIPRock.fr', name: 'FIP Rock', url: fip('fiprock') },
  { id: 'FIPWorld.fr', name: 'FIP Monde', url: fip('fipworld') },
  { id: 'FIPReggae.fr', name: 'FIP Reggae', url: fip('fipreggae') },
  // Onafhankelijke radio, zonder reclame
  { id: 'KEXP.us', name: 'KEXP Seattle', url: 'https://kexp-mp3-128.streamguys1.com/kexp128.mp3' },
  { id: 'NTS1.uk', name: 'NTS 1', url: 'https://stream-relay-geo.ntslive.net/stream' },
  { id: 'NTS2.uk', name: 'NTS 2', url: 'https://stream-relay-geo.ntslive.net/stream2' },
  { id: 'RadioParadise.us', name: 'Radio Paradise', url: 'https://stream.radioparadise.com/aac-128' },
  { id: 'SomaFMGrooveSalad.us', name: 'SomaFM Groove Salad', url: soma('groovesalad') },
  { id: 'SomaFMDroneZone.us', name: 'SomaFM Drone Zone', url: soma('dronezone') },
  { id: 'SomaFMSecretAgent.us', name: 'SomaFM Secret Agent', url: soma('secretagent') },
  { id: 'SomaFMLush.us', name: 'SomaFM Lush', url: soma('lush') },
  { id: 'SomaFMIndiePop.us', name: 'SomaFM Indie Pop Rocks!', url: soma('indiepop') },
  { id: 'SomaFMDeepSpaceOne.us', name: 'SomaFM Deep Space One', url: soma('deepspaceone') },
  { id: 'SomaFMU80s.us', name: 'SomaFM Underground 80s', url: soma('u80s') },
];

/** Als m3u-tekst, zodat de gewone zenderselectie hem kan lezen. */
export const RADIO_M3U = '#EXTM3U\n' + RADIO.map((r) => `#EXTINF:-1 tvg-id="${r.id}",${r.name}\n${r.url}`).join('\n');
