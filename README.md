# Tony TV

**Zap de wereld rond. Gratis.**

Een gratis web-app (PWA) voor iPhone en Android met live tv en een tv-gids voor Nederland, het Verenigd Koninkrijk en de Verenigde Staten, plus nieuws- en filmzenders van over de hele wereld. In het Nederlands en het Engels. Pauzeren, terugspoelen en een programma vanaf het begin kijken, streamen naar je tv via AirPlay of Chromecast. Het ontwerp is gebaseerd op Ziggo GO: donker thema, genummerde zenders, zappen met vegen, favorieten en een gids per zender.

Alles in de app is gratis en legaal. Er worden geen betaalde diensten gebruikt.

## App installeren

Scan de code met de camera van je iPhone, of open **https://teunsluijs2-stack.github.io/zapp-tv/?install** in Safari. Het installatiescherm opent dan vanzelf.

<img src="icons/install-qr.svg" width="180" alt="QR-code naar Tony TV">

Tony TV kiest per situatie de kortste route:

| Waar je de link opent | Wat er gebeurt |
|---|---|
| Safari op iPhone of iPad | Drie stappen, met een bewegende pijl naar de knop waarop je moet tikken (Delen, of ••• op iOS 26). |
| Chrome, Firefox of Edge op iPhone | Knop "Open in Safari": daar gaat installeren het makkelijkst. |
| Instagram, Facebook, TikTok enz. | Daar kan installeren niet. Knop om de pagina in Safari (iPhone) of Chrome (Android) te openen. |
| Chrome op Android of computer | Direct het installatievenster van de browser. |
| Computer zonder installatieknop | QR-code om met je iPhone te scannen. |

Bij het eerste bezoek verschijnt onderin een balk "Tony TV als app". Tik je die weg, dan komt hij pas na 14 dagen terug. De knop **Installeer app** bovenin en de optie onder Instellingen blijven altijd beschikbaar, en verdwijnen zodra Tony TV als app draait.

## Tabbladen

| Tabblad | Inhoud |
|---|---|
| 📍 NL regio | 30 regionale en lokale omroepen, Tweede Kamer, TMF, Qmusic. Spelen direct. |
| 🇳🇱 Top 30 | De 30 grootste Nederlandse zenders met programmering, plus ZDF (alleen in Duitsland). Zie hieronder wat er gratis kan. Heeft een zender geen open stream, dan speelt Tony TV de officiële livestream of de nieuwste afleveringen van zijn eigen YouTube-kanaal (zie YouTube hieronder). BBC One en BBC Two verschijnen alleen als ze in je eigen playlist staan: de BBC biedt er geen vrije stream van aan. |
| 🇬🇧 UK | 30 gratis zenders: GB News, TalkTV, talkSPORT, Sky News Weather, Bloomberg, FIFA+ ... |
| 🇺🇸 US | 30 gratis zenders: NBC News NOW, CBS News, LiveNOW from FOX, PBS Kids, Weather Channel ... |
| ✨ Ontdek | 70 gratis kanalen met shows, reality, documentaires en muziek (Samsung TV Plus, Rakuten TV, met reclame): TMF, Just For Laughs Gags, Homes Under the Hammer, Wicked Tuna, Waterbear, History Hit ... |
| 📰 Nieuws | 70 nieuwszenders van over de hele wereld: HLN Live, DW, Al Jazeera, euronews, Africanews, France 24, Reuters, CNN International, NBC News NOW, ABC News (Australië), CGTN, Arirang, Rai News 24 ... |
| 🎬 Films | Ruim 40 gratis filmzenders: GREAT! movies, MovieSphere, Scares by Shudder, AMC Thrillers, Gravitas Movies, Rakuten TV-filmkanalen, MyTime Movie Network ... |

Nieuws en Films komen van officiële gratis platforms en omroepen. Sommige zenders zijn alleen in bepaalde landen te zien.

### Eerste keer openen

Tony TV start met een korte animatie: het logo springt aan als een oude tv. Bij het eerste bezoek kies je daarna **Nederlands of English**, en volgt een rondleiding van negen stappen in die taal. Een spotlight licht steeds de echte knop in de app uit: de categorieën, Verras me, wat er nu op is, de gids, Stemming, waarom KIJK en NLZiet een link zijn, zappen door te vegen, AirPlay en casten, en het menu ⋯ (Meerbeeld, Samen kijken, Wat heb ik gemist?, Werkt niet?). De spotlight houdt rekening met de speler en de categoriebalk die bovenin vast blijven staan. Je kunt hem overslaan, en later terugzien via **Instellingen > Rondleiding**. De taal wissel je met één tik op de knop **NL | EN** in de kopbalk (de actieve taal is oranje), of onder **Instellingen > Taal**. Tik op het logo bovenin voor een kleine verrassing: het logo zapt, er springen tv-dingetjes uit en je krijgt een grapje of weetje. Vijf keer snel tikken toont het oude testbeeld met de klok (tik erop of wacht 5 seconden).

Onderin: **TV**, **Gids** (programmering per zender, tik op een programma voor de omschrijving, ▶ om direct naar de stream te gaan), **Favorieten** en **Instellingen**.

### Top 30: wat kun je gratis kijken?

| Zenders | Gratis kijken |
|---|---|
| NPO 1, NPO 2, NPO 3, NPO 1 Extra, NPO 2 Extra, NPO Politiek en Nieuws | Ja, de app opent direct de live-pagina van de zender in **NPO Start** (gratis) |
| SBS6, Net5, Veronica, SBS9, Viaplay TV | Niet live. Gratis **terugkijken in KIJK**, of **live in NLZiet** met een gratis proefperiode (daarna betaald als je niet opzegt) |
| AT5 | Ja, speelt direct in Tony TV |
| RTL 4, 5, 7, 8, RTL Z en de themazenders (Discovery, TLC, National Geographic, Comedy Central, ESPN, Ziggo Sport, Eurosport ...) | Nee. Er bestaat geen gratis legale livestream. De programmering staat wel in de gids. |

NPO- en Talpa-zenders zijn beveiligd met kopieerbeveiliging (DRM) en kunnen daarom alleen in hun eigen app spelen. Vanuit NPO Start en KIJK kun je zelf ook naar je tv streamen.

Let op: SBS9 is in 2024 omgedoopt tot Viaplay TV, dus nummer 11 en 13 kunnen dezelfde zender zijn.

## Functies

- **Pauzeren en terugspoelen:** terugspoel-buffer (hls.js) tot 60 minuten vanaf het inschakelen. Biedt de omroep zelf een terugkijkvenster, dan kun je ook daarin spoelen. Knoppen voor -30 s en +30 s, een tijdlijn en een "Live"-knop.
- **Vanaf begin:** in de speler en bij het programma dat nu loopt in de gids. De app springt naar de start van het programma. Is dat begin niet meer beschikbaar, dan kijk je vanaf het vroegste punt en meldt de app hoeveel je mist.
- **Tv-gids, realtime:** nu en straks bij elke zender, met een voortgangsbalk die per seconde meeloopt. Het programma wisselt automatisch op het moment dat het vorige eindigt en bijgewerkte info op het vergrendelscherm. Kijk je uitgesteld (gepauzeerd of teruggespoeld), dan toont de app het programma dat jij op dat moment ziet. Gidsgegevens worden elke 30 minuten en bij het openen van de app opnieuw opgehaald.
- **Dag-overzicht per zender** in het tabblad Gids, met omschrijvingen; de NU-markering schuift vanzelf mee.
- **Naar tv streamen:** AirPlay op iPhone en iPad. Bij AirPlay schakelt de app automatisch naar de directe stream, zodat je tv direct beeld en geluid krijgt.
- **Indeling:** acht hoofdgroepen op één rustige rij (icoon met naam), met alle subcategorieën eronder in beeld. Tijdens scrollen wordt de balk compact: alleen iconen en één schuifbare rij. Ontdek (Mix, BBC, Slow TV, Curiosa, Comedy, Adult Swim, Reality, Spelshows), Docu (Live, Blue Planet, Natuur, Geschiedenis, Wetenschap, Misdaad, Auto & techniek, Eten, Reizen, Wonen & stijl, Tuin & ambacht, Filosofie), Films (Alles, Eén show, Series, Actie & horror, Romantiek & drama, Westerns & klassiekers, Familie), Kids (Alles, Peuters, Tekenfilms, Anime & manga), Sport (Alles, Voetbal, IJshockey, Zeilen, Vechtsport, Actie & motor, Bijzonder), Muziek (Alles, Concerten, Radio, Pop, Dance, Retro, Hip-hop & R&B, Rock & country, Jazz & klassiek, Rustig, Latin & wereld), Nieuws (Alles, Europa, Amerika, Azië & Oceanië, Midden-Oosten & Afrika, Economie, Weer) en Landen (Top 30, NL, Duitsland, België, Spanje, UK, US, Canada, India, Afrika, Midden-Oosten). Binnen een groep staat elke zender maar in één subcategorie (`excl` in `js/lineup.js`); een subcategorie met minder dan 4 zenders blijft verborgen (Live, BBC, IJshockey en Zeilen mogen kleiner zijn). Zenders die alleen in hun eigen land spelen staan onderaan met "alleen in ..."; met een VPN in dat land staat er "speelt via je VPN". Playlists van FAST-platforms (Samsung TV Plus, Xumo, Roku, Plex, Tubi, Vizio, Rakuten, Stingray, Stirr) gelden als officieel, ook via een algemeen CDN.
- **BBC, IJshockey en Zeilen:** BBC bundelt de officiële gratis kanalen van de BBC (News, Earth, Drama Classics, Top Gear, Doctor Who Classic, Food, Comedy ...). IJshockey heeft FloHockey 24/7 en het gratis kanaal van de NHL; Zeilen heeft Nautical Channel, Yachting TV, Superyacht TV en America's Boating Channel. In Wetenschap staan ook Asharq Discovery (Arabisch) en Discovery Channel Italy (alleen in Italië). Bij National Geographic en Discovery Channel toont de app gratis zenders die erop lijken.
- **Radio:** 37 officiële radiozenders (NPO, Qmusic, 538, StuBru, BBC, FIP, KEXP, NTS, SomaFM ...) in `js/radio.js`. In beeld staat dan een rustige kaart met het logo. Radio speelt door als je de app wegklikt en zit niet in Verras me.
- **VPN:** het schildje bovenin toont in welk land je nu online bent. Een website kan zelf geen VPN-verbinding maken (de browser geeft daar geen toegang toe), dus Tony TV opent een gratis VPN-app: Windscribe Free (zelf het land kiezen: VS, VK, Nederland, Zwitserland; 10 GB per maand) of Proton VPN Free (onbeperkt, Proton kiest het land). Albanië zit alleen in betaalde VPN's. De vlag werkt automatisch bij als je terugkomt in de app. **Eén tik VPN op de iPhone:** maak één keer in de app Opdrachten de opdracht `Tony VPN` met de taak Stel VPN in (Windscribe, Verbind); daarna start één tik op het schildje de VPN. Staat de VPN al op het gekozen land, dan opent het scherm met Zet VPN uit (via de opdracht `Tony VPN uit`). Windscribe heeft geen opdracht-taak om een land te kiezen; de opdracht verbindt met het land dat je laatst in Windscribe koos. Klopt het land na het verbinden niet, dan opent het VPN-scherm met Open Windscribe om het juiste land één keer te kiezen. In Safari springt Opdrachten na afloop vanzelf terug naar Tony TV; als app op het beginscherm tik je linksboven op ◀. **Tv met VPN:** een tv (AirPlay, Chromecast) haalt een zender zelf op en kijkt dus niet via de VPN van je telefoon. De beste oplossing is een VPN op de tv zelf: op Google TV en Android TV (zoals Sony en Philips) staat Windscribe gratis in Google Play; kies daar het land en zet Allow LAN traffic aan. Tik daarna in Tony TV op Mijn tv heeft VPN (of zet Tv met eigen VPN aan bij Instellingen): AirPlay en casten gaan dan direct, in volle kwaliteit. Staat de VPN aan en heeft de tv geen eigen VPN, dan toont Tony TV bij AirPlay of casten de keuze: VPN op je tv, scherm spiegelen (Scherm synchroniseren op de iPhone, Smart View of Scherm casten op Android; de telefoon speelt dan via de VPN, en Tony TV blokkeert het doorgeven van de stream zodat iOS blijft spiegelen) of direct naar de tv zonder VPN, voor zenders die ook thuis spelen. Op Android moet in Windscribe eenmalig LAN-verkeer toestaan aan. Dit keuzescherm verschijnt alleen als er volgens een verse meting echt een VPN aan staat. **Zender met VPN nodig:** onder het beeld staat dan een groene balk "Alleen in ..." met een pijl naar het schildje (dat zachtjes oplicht) en de knop VPN aanzetten, die het juiste land al kiest. Is de VPN aan, dan verdwijnt de balk en start de zender opnieuw.
- **Ondertiteling:** stuurt een zender ondertiteling mee (WebVTT-sporen of CEA-608/708 in de stream), dan verschijnt de CC-knop in de speler. De app tekent de tekst zelf (hls.js met `renderTextTracksNatively: false`); in de systeemspeler van Safari (en via AirPlay) doet iOS dat. De keuze blijft bewaard en de taal volgt de app (Nederlands, anders Engels, anders het eerste spoor).
- **Stemming (onderbalk, tussen Gids en Favorieten):** kies Lachen, Rustig, Leren, Thrill, Liefde, Muziek, Kids of Sport. Tony zoekt in de gids wat daar nu bij past: programma's die net begonnen zijn of binnen 5 minuten beginnen staan bovenaan, met de reden erbij ("begon 3 min geleden"). "Kies er een voor mij" kiest uit de vijf beste; speelt die niet, dan stilletjes een andere.
- **Zappen als vroeger:** veeg over het beeld omhoog of omlaag voor de volgende of vorige zender, met een kort sneeuwbeeld en het zendernummer groot in beeld. Tik op het nummer linksboven voor een cijferblok, of typ cijfers op het toetsenbord (1, 2 = zender 12).
- **Meer (⋯ in de speler):** één knop voor de extra's, zodat het beeld rustig blijft:
  - **Meerbeeld:** twee tot vier zenders tegelijk (de huidige, je favorieten of de buren in de lijst). Alleen het gekozen beeld heeft geluid; tik op een ander beeld om het geluid daarheen te halen. Een zender uit de lijst komt in het gekozen beeld. Sluiten speelt de gekozen zender gewoon verder.
  - **Samen kijken:** deel een link; wie hem opent kijkt dezelfde zender, even ver achter live, en pauze, spoelen en zappen gaan voor iedereen mee. Emoji-reacties zweven over het beeld. De server geeft alleen die afspraken door; het beeld haalt ieder zelf bij de omroep.
  - **Wat heb ik gemist?:** de ondertiteling van de laatste 5 minuten in drie korte punten (Tony TV-AI, kan fouten bevatten). De app leest de ondertiteling daarvoor ook stil mee als CC uit staat; net ingeschakeld haalt de server de ondertitels van de laatste minuten zelf uit de stream (alleen WebVTT-sporen).
  - **Werkt niet?:** controleert internet, het land van je VPN, of de omroep de stream nog stuurt (en of hij je weigert), en of andere kijkers een storing melden, en geeft een concreet advies plus drie vergelijkbare zenders die het nu wel doen.
- **Storingen samen opruimen:** speelt een zender niet, dan zie je een rustige kaart met drie vergelijkbare zenders, Opnieuw proberen en Werkt niet? in plaats van een zwart scherm. De app meldt dat (anoniem) aan de server. Melden minstens twee kijkers in drie uur een storing, dan staat de zender voor iedereen als "storing gemeld" onderaan de lijst en slaan Verras me en Stemming hem over. Speelt hij weer 10 seconden, dan verdwijnt de melding. Duurt het starten langer dan 15 seconden, dan verschijnt onderin het beeld "Duurt lang? Controleer".
- **Seizoenen en feestdagen:** rond feestdagen viert Tony rustig mee. Het logo krijgt iets op de bovenrand (waar de antennes de box in gaan), er springen passende emoji uit het logo, op het startscherm dwarrelt iets, en de lege speler krijgt een eigen decor (achter de tekst, weg zodra er iets speelt). Op de feestdag zelf volgt één keer een groet. Overlappen twee periodes, dan wint de dichtstbijzijnde feestdag. Met minder beweging (systeeminstelling) blijft alles stil staan.

  | Periode | Wanneer | Wat je ziet |
  |---|---|---|
  | Nieuwjaar | 1 t/m 6 januari | gouden antennes, gouden lampjes, skyline met lichtjes, nieuwjaarsgroet |
  | Valentijn | 1 t/m 14 februari | hartjes op de antennes, hartjesslinger, Liefde vooraan bij Stemming |
  | Carnaval | zaterdag een week ervoor t/m carnavalsdinsdag | narrenkap in rood, geel en groen, vlaggetjes, confetti, "Alaaf!" |
  | Pasen | twee weken t/m tweede paasdag | paashaasoren, pastelvlaggetjes, tulpen en paaseieren |
  | Koningsdag | de week ervoor t/m Koningsdag (26 april als 27 april op zondag valt) | kroon, oranje vlaggetjes en confetti |
  | Verjaardag | 9 mei | de maker van Tony TV is jarig: feesthoedje, ballonnen, taart, confetti en een eigen tekst op het startscherm |
  | Zomer | 21 juni t/m 5 juli | zonnebril op het logo, zon en golven met een zeilbootje |
  | Halloween | 18 t/m 31 oktober | heksenhoed, spinnenweb, maan, pompoenen, stemming 🎃 Griezel |
  | Sinterklaas | 21 november t/m 5 december | mijter, pepernoten, cadeautjes |
  | Kerst | 6 t/m 27 december | kerstmuts, kerstlampjes, sneeuwlandschap met sneeuwpop, categorie 🎄 Kerst en stemming 🎄 Kerst |
  | Oud en nieuw | 28 t/m 31 december | gouden antennes; om 23:59:50 (klok van je toestel) aftellen over het beeld met vuurwerk |

  Voorproefje: voeg `?seizoen=` met de naam aan de link toe (`nieuw`, `valentijn`, `carnaval`, `pasen`, `koningsdag`, `jarig`, `zomer`, `halloween`, `sint`, `kerst`, `oud`), of `?seizoen=aftellen` voor het aftellen binnen enkele seconden.
- **🎄 Kerst (categorie, 6 t/m 31 december):** vooraan in de categoriebalk staan de gratis kerstzenders: GREAT! christmas, Stingray Holiday Hits, Stingray Holidayscapes en drie Amerikaanse kerstfilmzenders (Hallmark Movies & More, Holiday Movie Favorites, Free Holiday Movies; met label, alleen te zien via de VS). Onder de lijst wijst Tony aan op hoeveel andere zenders er nu iets in kerstsfeer op is; één tik brengt je naar de stemming 🎄 Kerst.
- **Wat vind je leuk?:** bij de eerste start (en via Instellingen) kies je onderwerpen; de app zet passende zenders bij je favorieten.
- **AirPlay en je telefoon:** tijdens AirPlay toont Tony TV dezelfde zender ook op de telefoon (zonder geluid, in een tweede speler), in plaats van alleen "wordt afgespeeld op ...". Die tweede speler loopt gelijk met de tv: elke 2 seconden meet Tony TV waar de tv is (via de tijdstempels in de stream, of anders via de afstand tot het live-punt), haalt kleine verschillen rustig in door iets sneller of trager af te spelen en springt bij meer dan 2 seconden verschil. Een nieuwe versie van de app laadt nooit opnieuw tijdens het kijken, AirPlay of casten (dat zou de verbinding met de tv verbreken), maar pas als er niets speelt. Sluit iOS de app op de achtergrond toch af, dan toont de volgende start "Je keek via AirPlay naar ...": één tik speelt de zender weer, en gaat het beeld niet vanzelf naar de tv, dan licht het AirPlay-icoon op. De gekozen ondertiteling gaat via AirPlay mee naar de tv; die toont hem als de tv dat ondersteunt en in de AirPlay-instellingen van de tv Ondertiteling en bijschriften aan staat.
- **Ondertiteling (CC):** de CC-knop opent een menu met Uit, **English - provided by <zender>**, **English - automatically translated by Tony TV**, **Nederlands - geleverd door <zender>** en **Nederlands - automatisch vertaald door Tony TV** (plus andere talen die de zender meestuurt). Wat bij een zender niet kan, staat grijs met de reden. De keuze geldt voor alle zenders; kies je de ondertiteling van de zender en heeft een zender die taal niet, dan krijg je de vertaling. Het menu zweeft onder de CC-knop over de pagina, zodat het op elk scherm past. Tony TV tekent de tekst zelf, midden onderin: elke regel één keer, hoogstens twee regels, zonder opmaakcodes. Dat geldt ook voor de systeemspeler van Safari en voor de tweede speler tijdens AirPlay (alleen in het volledige scherm van iOS tekent Safari zelf). Heeft een zender naast bijschriften (CEA-608) ook echte ondertitels (WebVTT), dan kiest Tony TV de echte ondertitels, ook voor AirPlay. Bij alleen CEA-608 bepalen de omroep en de tv waar de tekst op de tv staat, tenzij de ondertitelserver aan staat (zie hieronder). Bij CEA-608 geldt CC1 als Engels en CC2 als Spaans.
- **Tony TV-logo op de tv:** spiegel je je scherm en kijk je beeldvullend, dan staat rechtsboven klein en doorschijnend het logo. Bij AirPlay en Chromecast speelt de tv de zender zelf af en kan de app er niets overheen zetten; bij YouTube mag dat niet.
- **Ondertitelserver voor AirPlay (optioneel, gratis):** `worker/ondertitels.js` is een Cloudflare Worker die je in je eigen gratis Cloudflare-account zet (Instellingen > Ondertiteling op de tv, met de knop Kopieer servercode en vier stappen). Staat hij aan en kijk je via AirPlay met ondertiteling, dan krijgt de tv een herschreven hoofdplaylist: precies één ondertitelspoor in de gekozen taal (Nederlands, English), geen CEA-608-bijschriften meer, en de tekst iets lager (onderkant op 95% van de beeldhoogte). CEA-608-bijschriften zet de worker om naar gewone WebVTT-ondertitels: midden onderin, hoogstens twee regels, rustig per zin of per regel. Beeld en geluid gaan niet via de worker; de tv haalt die rechtstreeks bij de omroep. Een andere taal kiezen tijdens AirPlay laadt de zender op de tv even opnieuw. **Nederlands, ook als de zender het niet heeft:** bijna geen gratis zender stuurt Nederlandse ondertiteling mee. Kies je Nederlands (standaard in de Nederlandse app) en heeft de zender alleen Engels, dan vertaalt de worker de Engelse ondertiteling automatisch met Workers AI (binding `AI`). Dat doet het taalmodel Gemma 4 (`@cf/google/gemma-4-26b-a4b-it`, met nadenken uitgeschakeld voor snelheid): alle regels van een segment in één verzoek, met de opdracht te vertalen zoals een ondertitelaar dat doet, dus natuurlijk Nederlands en halve zinnen als halve zinnen. Mist het model een regel, of is het model (tijdelijk) niet beschikbaar, dan vult het eenvoudigere vertaalmodel m2m100 aan. Op de tv gebeurt dat in de playlist (spoor Nederlands (vertaald)); op de telefoon vraagt de app de vertaling via `/vertaal` op, een halve minuut vooruit, zodat de regel klaarstaat als hij in beeld komt. Woord voor woord getypte bijschriften worden eerst samengevoegd tot hele regels, en tekst in hoofdletters wordt eerst gewone zinnen. Echte Nederlandse ondertiteling gaat altijd voor. Het blijft machinevertaling, dus niet foutloos. Gratis zijn 10.000 neurons per dag; een segment vertalen kost ongeveer 1,5 tot 2,5 neurons, wat neerkomt op zo'n 4 tot 8 uur ondertiteling per dag, afhankelijk van de zender; is dat op, dan zie je die dag weer Engels (de app meldt het één keer). Wie de code zelf in het dashboard plakt, moet bij Settings > Bindings een Workers AI-binding met de naam `AI` toevoegen; zonder binding werkt alles behalve het vertalen. Sinds versie 9 heeft de server ook `/samenvatting` (Wat heb ik gemist?), `/status` (storingen; kijkers tellen alleen met een dagelijks wisselende, niet terug te rekenen code van hun IP-adres) en `/samen` (Samen kijken, WebSocket). Die gebruiken twee Durable Objects (gratis, SQLite): `STATUS` met klasse `Storingen` en `ROOMS` met klasse `Kamer`; zonder die bindings werken ondertiteling en vertalen gewoon, alleen die drie extra's niet. Alle drie nemen alleen verzoeken aan vanaf de eigen app (GitHub Pages, tonytv.eu.org, Netlify of localhost). Kan de worker een zender niet bereiken (bijvoorbeeld alleen in de VS te zien), dan stuurt hij de tv door naar de originele stream, en als het afspelen via de worker mislukt, schakelt Tony TV zelf terug. Het gratis abonnement van Cloudflare (100.000 verzoeken per dag) is ruim genoeg: een uur kijken kost zo'n 1.200 verzoeken. Tony TV gebruikt standaard de server in `CC_SERVER` bovenin `js/app.js`, pas nadat die heeft geantwoord; bij Instellingen kun je een eigen adres invullen of het veld leeg opslaan om hem uit te zetten.
- **Andere app openen:** Tony TV pauzeert als je naar een andere app gaat (behalve bij casten, AirPlay, radio en beeld-in-beeld) en springt bij terugkomst naar live. Zo pakt Tony TV de AirPlay-verbinding van een andere app niet terug.
- **Verras me:** de knop naast het zoekveld kiest een willekeurige zender uit Ontdek, Films en NL regio (niet dezelfde als kort ervoor). Speelt die zender niet, dan pakt de app stilletjes een andere.
- **YouTube:** `tools/check-youtube.mjs` zoekt in dezelfde Action de lopende livestreams (Cartoon Network, National Geographic, Discovery, BBC, SailGP en andere), de nieuwste lange video's van Nederlandse zenders en omroepen, en die van makers met een eigen kanaal (Docu > Tuin & ambacht en Filosofie; `MAKERS` in het script). Alleen kanalen van de rechthebbenden zelf, en alleen video's die ingebed mogen worden; het resultaat staat in `js/ytlive.js`. `js/yt.js` speelt ze in de gewone YouTube-speler (youtube-nocookie.com), met de reclame van YouTube. In het kinderprofiel zijn ze verborgen, omdat de YouTube-speler naar andere video's linkt.
  - **Dezelfde functies als gewone zenders:** `js/yt.js` heeft dezelfde functies als `js/player.js`, en `P()` en `V()` in `js/app.js` geven steeds de speler die nu speelt. Pauze, spoelen, live, ondertiteling (ook automatisch vertaald, door YouTube), meerbeeld, Tony zapt, Verras me, stemmingen, favorieten, samen kijken, de telefoon als afstandsbediening, spraak, toetsen en de storingscontrole werken dus op allebei. De knoppen staan onder het beeld, want over de YouTube-speler mag niets heen liggen.
  - **Naar de tv** gaat via YouTube zelf: de app opent de zender in YouTube (met tv-icoon) of legt uit waar AirPlay in het beeld zit. Casten via de eigen verbinding van Tony TV staat YouTube niet toe.
  - **Meerbeeld:** YouTube wil minstens 200 bij 200 beeldpunten per speler en dat er maar één vanzelf start. Op een telefoon staat er dus één YouTube-beeld bij, over de volle breedte; op een groot scherm starten verdere YouTube-beelden na een tik.
  - **Niet mogelijk:** "Wat heb ik gemist?" (YouTube geeft de tekst van de ondertitels niet door), de oude-tv-filter en vegen over het beeld (vegen kan op de balk eronder).
- **Praat tegen Tony:** `js/stem.js` gebruikt de spraakherkenning van de browser. Het tv-geluid gaat uit tijdens het luisteren. Namen worden ook op klank vergeleken; bij twijfel geeft Tony keuzes. Werkt de herkenning niet (zoals soms in de app op het beginscherm van een iPhone), dan kun je dicteren met het toetsenbord.
- **Streamcontrole:** `tools/check-streams.mjs` test in de GitHub Action elke 6 uur alle streams (playlist, variant en eerste videosegment). Dode streams komen in `js/health.js`; de selectie slaat ze over, gebruikt een alternatieve URL van dezelfde zender of schuift de volgende kandidaat door. Een 401/403/451 geldt als regioblokkade vanaf de Amerikaanse server en blijft staan. Streams met CORS gaan voor, omdat die in elke browser spelen.
- **Casten (de Android-versie van AirPlay):** in Chrome op Android en in Chrome of Edge op de computer via Google Cast, met een balk onder het beeld: "Speelt op <tv>", wat er nu op is, pauze en stoppen. De balk kun je wegtikken (het cast-icoon haalt hem terug). Op je telefoon blijft het beeld zichtbaar zonder geluid, zodat je ondertiteling (CC) kunt aanzetten; die gaat ook naar de tv als de stream ondertiteling heeft. Wisselen van zender gaat meteen naar de tv. Op Android gaat het cast-icoon direct naar het Chromecast-menu als er een Chromecast of Google TV op het wifi-netwerk is. Anders toont het een keuze: **elke smart-tv** (de zender opent via een Android-intent in een gratis cast-app zoals Web Video Caster, die ook Samsung, LG, Philips, Sony, Fire TV en Roku vindt; zonder zo'n app opent de Play Store), Chromecast zoeken (Google Cast of het cast-menu van de browser) of het scherm spiegelen (Smart View op Samsung). AirPlay zelf bestaat alleen op Apple-apparaten.
- **Programma achter de zender:** in de lijst en in de speler staat het programma dat nu speelt direct achter de zendernaam, bijvoorbeeld "NPO 1 · NOS Journaal".
- **Zappen:** vegen over het beeld, knoppen, pijltjestoetsen, vergrendelscherm.
- **🛰️ Live (Docu):** live beelden uit de ruimte en van de aarde: NASA TV (als de officiële stream van NASA werkt), Space Live van sen (met beelden van het ISS), WildEarth (live safari) en de panoramacamera's van Peer TV in Zuid-Tirol.
- **🐌 Slow TV (Ontdek):** tv zonder haast: haardvuur (Fireplace Vibes, Cozy Vibes), natuur zonder commentaar (Stingray Naturescape, Nature Moments, ZenLIFE), vliegen met DroneTV en rijden over mooie wegen met Fun Roads. Alleen officiële gratis kanalen.
- **Oude tv:** het beeld als een bolle beeldbuis met beeldlijnen, of in zwart-wit. Kies het in Instellingen > Beeld, druk lang op het zendernummer, druk op O, of tik de geheime code in: 1980 (oude tv) of 1950 (zwart-wit). Dezelfde code nog eens zet het beeld weer normaal.
- **Zapgeluid:** een klik en even ruis bij het zappen, zoals de draaiknop van vroeger. Standaard uit (Instellingen > Zapgeluid).
- **📟 Teletekst:** de gids zoals vroeger, 40 tekens breed met blokletters en kleurtoetsen. 100 inhoud, 101 nu op tv, 102 vanavond, 103 favorieten, per groep een eigen reeks (200 Ontdek, 300 Docu, 400 Films ...), 888 zet de ondertiteling aan of uit. Tik op een zender om te kijken. Openen via ⋯ > Teletekst, de knop in de Gids of de toets T.
- **📱 Telefoon als afstandsbediening:** kijk je op een laptop of in de browser van je tv, kies dan ⋯ > Bedien met je telefoon (of Instellingen > Telefoon als afstandsbediening) en scan de QR-code. Je telefoon toont dan wat er op het scherm speelt, met knoppen voor zappen, pauze, geluid, ondertiteling, live en een cijferblok; een zender kiezen in de lijst op je telefoon zet hem op het scherm. Dat loopt via de eigen Tony TV-server (dezelfde kamers als samen kijken): alleen korte opdrachten, geen beeld.
- **🔀 Tony zapt voor je:** ⋯ > Tony zapt voor je kiest elke 1, 3, 10 of 30 minuten (zelf in te stellen met ⏱ in de balk) een andere zender: dwars door alle categorieën, elke keer een andere. Gestart vanuit Stemming blijft hij binnen je stemming; in het kinderprofiel binnen de kinderzenders. Een balk onder het beeld toont de volgende wissel, met Nu en Stop. Zelf een zender kiezen stopt het; een zender die niet speelt wordt overgeslagen.
- **👍 👎 Tony leert je smaak (`js/smaak.js`):** geef tijdens Tony zapt een duim. Uit die categorie kiest hij dan vaker of minder vaak; een zender met 👎 komt niet meer langs, ook niet bij Verras me. Eén op de vier keer kiest hij vrij, zodat het blijft verrassen. Bekijken en wissen: Instellingen > Wat Tony heeft geleerd. Blijft op je toestel.
- **▶ Verder waar je was (`js/verder.js`):** een YouTube-video gaat verder op de plek waar je stopte. Video's die je al zag, komen achteraan. Onder Favorieten staan maximaal drie video's waar je middenin zat. Livestreams en wat Tony zelf zapt tellen niet mee. Blijft op je toestel.
- **🔎 Zoeken op programma (`js/programmas.js`):** het zoekveld doorzoekt ook de gids: wat er nu is en wat er de komende 24 uur komt. Een onderwerp als voetbal, koken of nieuws werkt ook in het Engels en Duits.
- **🤫 Minder meldingen:** Tony meldt alleen wat je moet weten en niet al op het scherm ziet. Uitleg (`tip()` in `js/app.js`) verschijnt één keer.
- **Rustige weergave (`js/rust.js`):** Instellingen > Rustige weergave. Geen animaties, feestdecor, confetti, aftellen of sneeuw bij het zappen. Alleen wat iets vertelt blijft bewegen, zoals het laadrondje.
- **Verder waar je was in de app:** Tony opent op je laatste tab, categorie en plek in de lijst, met je laatste zender klaar. Niet in het kinderprofiel of via een deellink.
- **🔇 Geluid uit:** één knop links naast de zapknoppen (ook de toets M, of zeg "geluid uit"). Blijft staan als je zapt, ook bij YouTube en meerbeeld; tijdens casten naar een Chromecast dempt hij de tv. Na herstarten is er weer geluid.
- **⇄ Terug naar de vorige:** één knop rechts naast de zapknoppen wisselt tussen je laatste twee zenders (ook Backspace, of zeg "terug naar de vorige"). Hij verschijnt pas als er een vorige zender is.
- **⏳ Reclamewacht:** ⋯ > Reclamewacht. Zap rond tijdens de reclame; na 2 minuten ben je vanzelf terug. De ⇄-knop telt af, er komt geen extra balk bij. Een tik erop brengt je meteen terug. Live-zenders gaan verder op het live-moment.
- **🎯 Zapbingo (Beleef, `js/bingo.js`):** negen dingen om op tv te spotten, zoals een hond of een weerkaart. De kaart staat in de lijst onder het beeld en wordt bewaard.
- **🎪 Beleef (Ontdek):** vijf dingen om te doen, niet in het kinderprofiel. **Wereldreis:** elke avond een ander land; na drie minuten kijken krijg je een stempel in je Tony-paspoort. **Tijdmachine:** draai aan een jaar (1950 tot nu) en zie passende series, films en muziek; de jaren zijn die van de serie, niet van de uitzending. **Zenderquiz:** raad de zender aan een kort stukje live tv, met 1 tot 4 spelers om de beurt. **Reisradar:** wereldkaart met livecamera's, met dag en nacht. De camera's staan in `tools/check-cams.mjs` en worden elke 6 uur gecontroleerd; ze staan ook als gewone zenders bij Livecamera's.
- **🔎 Zoeken in alle zenders:** het zoekveld doorzoekt alle categorieën, ongeacht welke openstaat. Een zender die in meer lijsten staat, verschijnt één keer, met de categorie erbij. In het kinderprofiel alleen kinderzenders.
- **📺 Knoppen altijd bij de hand bij YouTube:** het beeld krijgt de hoogte die over is, zodat de knoppen van Tony TV eronder in beeld blijven (`fitYt`). Op een liggende telefoon staan ze ernaast. Volledig scherm gaat via Tony TV (`fs=0`), zodat de knoppen ook daar blijven; alleen op de iPhone houdt YouTube zijn eigen knop, want daar kan het niet anders.
- **Meer kanalen:** Livecamera's, Makers en Korte films (Ontdek), Wintersport, Balsporten en Atletiek & fietsen (Sport), In het Nederlands en Ontdekken (Kids), meer zeilen en ruim dertig Duitse kanalen. De lijst staat in `tools/check-youtube.mjs`; elke 6 uur ververst. YouTube-kanalen staan bewust niet in het kinderprofiel.
- **🎙️ Praat tegen Tony:** de microfoon naast het zoekveld (in Chrome, Edge en Safari). Zeg bijvoorbeeld "zet MTV aan", "zender 5", "volgende", "iets grappigs", "verras me", "ondertiteling aan", "pauze", "harder", "teletekst" of "zap voor me". Herkent Tony het niet, dan zoekt hij op wat je zei. De herkenning doet je browser (bij Chrome via Google, bij Safari via Apple).
- **🧸 Kinderprofiel:** Instellingen > Kinderprofiel. Een ouder kiest een pincode en desgewenst een kijktijd per dag (30 tot 120 minuten). Daarna zijn er alleen de kinderzenders (Alles, Peuters, Tekenfilms), zonder stemmingen, teletekst, samen kijken, meerbeeld of instellingen; de knop Instellingen heet dan Ouders. Is de tijd op, dan stopt het beeld rustig met "Tijd voor iets anders!"; een ouder kan met de pincode 15 minuten extra geven of het profiel uitzetten. Pincode vergeten: een rekensom voor volwassenen.
- **Favorieten, beeld-in-beeld, offline openen.**
- **Eigen playlist:** M3U-link toevoegen in Instellingen.
- **Nederlands en Engels:** de hele app, de rondleiding en de installatiehulp.

## Op je iPhone zetten (met tv-gids): GitHub Pages

De tv-gids wordt elke 6 uur automatisch bijgewerkt door een GitHub Action. Daarvoor heb je een gratis GitHub-account nodig.

1. Maak een gratis account op github.com en maak een nieuwe **openbare** repository, bijvoorbeeld `zapp-tv`.
2. Upload de inhoud van deze map (via "Add file" → "Upload files"; sleep alle bestanden en mappen erin, ook de map `.github`).
3. Ga naar **Settings → Pages**: kies "Deploy from a branch", branch `main`, map `/ (root)` → Save.
4. Ga naar **Actions** → "Gids en zenders bijwerken" → **Run workflow**. Na een paar minuten staat de gids klaar; daarna gebeurt dit vanzelf elke 6 uur.
5. Open `https://<gebruikersnaam>.github.io/zapp-tv/` in **Safari** op je iPhone en tik op **Installeer app** (zie [App installeren](#app-installeren)).

Tip: verborgen mappen zoals `.github` worden op een Mac soms niet meegesleept. Maak dan op GitHub via "Add file" → "Create new file" het bestand `.github/workflows/update.yml` en plak de inhoud erin.

**Snel testen zonder gids:** sleep de map naar https://app.netlify.com/drop (gratis). De zenders werken dan, maar de gids blijft leeg, omdat die alleen via de GitHub Action wordt gemaakt.

## Eigen domein (gratis): tonytv.eu.org

Plan voor een eigen adres zonder kosten, via [EU.org](https://nic.eu.org) (gratis domeinen sinds 1996, aanvragen worden met de hand beoordeeld en dat kan dagen tot weken duren).

1. **Cloudflare:** voeg in het dashboard het domein `tonytv.eu.org` toe (gratis abonnement). Cloudflare toont dan twee naamservers. Weigert Cloudflare het domein omdat het nog niet bestaat, gebruik dan voor de aanvraag de gratis DNS van Hurricane Electric (dns.he.net) en verhuis later naar Cloudflare.
2. **EU.org:** maak een account op nic.eu.org, vraag `tonytv.eu.org` aan en vul de twee naamservers in.
3. **Na goedkeuring:** DNS-records naar GitHub Pages (`CNAME` voor `tonytv.eu.org` en `www` naar `teunsluijs2-stack.github.io`, in Cloudflare op "DNS only"), daarna in de repository **Settings > Pages > Custom domain** het domein invullen en **Enforce HTTPS** aanzetten. GitHub stuurt het oude github.io-adres dan vanzelf door.

De ondertitelserver accepteert `tonytv.eu.org` en `www.tonytv.eu.org` al. Let op: favorieten en instellingen staan per adres in de browser; bij de verhuizing worden die meegenomen of moet je ze opnieuw instellen, en het icoon op het beginscherm zet je opnieuw neer vanaf het nieuwe adres.

## Reserve-adres: tony-tv.pages.dev

Werkt GitHub Pages even niet, dan draait dezelfde app op **https://tony-tv.pages.dev** (Cloudflare Pages, gratis).

- `node tools/reserve.mjs <map> op` pakt de app in (`worker/reserve.js` met alle bestanden) en publiceert hem. Dat gaat niet vanzelf bij een push.
- De tv-gids komt vers uit deze repository; lukt dat niet, dan geldt de gids van de laatste publicatie.
- Favorieten en instellingen horen bij het adres en gaan niet mee tussen beide.
- Limieten: 3 MB ingepakt en 100.000 verzoeken per dag, samen met de ondertitelserver.

## Waar de gegevens vandaan komen

- **Zenders:** de openbare playlists van [iptv-org/iptv](https://github.com/iptv-org/iptv), logo's uit [iptv-org/database](https://github.com/iptv-org/database). De app ververst ze elke 12 uur. Die playlists bevatten ook illegale doorgiftes van betaalzenders; `js/lineup.js` laat alleen streams door van de omroep zelf of van officiële gratis platforms (Amagi, Wurl, Samsung TV Plus, Rakuten TV, Roku, PBS, NBCUniversal, Bloomberg) en weigert bekende piraten-hosts.
- **Tv-gids:** gratis XMLTV-bestanden van epgshare01 (`epg_ripper_NL1`, `UK1`, `US2`). `tools/build-epg.mjs` koppelt ze op zendernaam aan de zenders in de app en schrijft kleine bestanden naar `epg/`. Niet elke zender heeft gidsgegevens; vooral kleine lokale omroepen ontbreken. Andere bronnen instellen kan met de variabele `EPG_SOURCES`.

## Lokaal draaien

```bash
cd zapp-tv
node tools/build-snapshot.mjs   # zenderlijst bijwerken (Node 18+)
node tools/build-epg.mjs        # tv-gids maken
python3 -m http.server 8080     # open http://localhost:8080
```

## Bestanden

```
index.html, css/app.css         Interface
js/app.js                       Navigatie, lijsten, gids, favorieten, instellingen
js/player.js                    Speler: terugspoel-buffer, AirPlay, Chromecast
js/radio.js                     Officiële radiozenders (stream-URL's)
js/vpn.js                       VPN-schildje: huidig land, Windscribe of Proton VPN openen
js/zap.js                       Zappen: vegen, sneeuwbeeld, groot nummer, cijferblok
js/storing.js                   Storingen delen, storingskaart, controle "Werkt niet?"
js/mood.js                      Stemming: passende programma's uit de gids
js/gemist.js                    "Wat heb ik gemist?": samenvatting van de ondertiteling
js/multiview.js                 Meerbeeld: twee tot vier zenders tegelijk
js/samen.js                     Samen kijken: kamer via WebSocket, emoji
js/seizoen.js                   Seizoenen en feestdagen: logo, decor, groeten, aftellen
js/retro.js                     Oude tv (beeldbuis, zwart-wit) en zapgeluid
js/teletekst.js                 Teletekst: de gids in 40 tekens, kleurtoetsen
js/afstand.js                   Telefoon als afstandsbediening (QR-code, kamer via WebSocket)
js/stem.js                      Praat tegen Tony: spraakopdrachten herkennen
js/kids.js                      Kinderprofiel: pincode, kijktijd, alleen kinderzenders
js/smaak.js, js/verder.js       Duimen bij Tony zapt; YouTube-video's hervatten
js/programmas.js                Zoeken in de gids
js/venster.js                   Venster voor de onderdelen van Beleef
js/wereldreis.js, js/tijdmachine.js, js/quiz.js, js/reisradar.js   Beleef
js/bingo.js                     Zapbingo
js/rust.js                      Rustige weergave
js/kaart.js                     Wereldkaart (Natural Earth, publiek domein)
js/cams.js                      Livecamera's met plaats (gegenereerd)
worker/ondertitels.js           Ondertitelserver voor AirPlay (Cloudflare Worker, optioneel)
worker/ondertitels.min.js       Zelfde server, compact (dit kopieert de knop in Instellingen)
js/lineup.js                    Playlists inlezen en zenders filteren
js/top30.js                     Top 30 NL en gratis kijkroutes
js/epg.js                       Gidsgegevens lezen in de app
js/i18n.js                      Nederlands en Engels, taalkeuze
js/logos.js, logos/             Zenderlogo's (gegenereerd)
js/snapshot.js                  Ingebouwde zenderlijst (fallback)
js/vendor/hls.min.js            hls.js 1.7.5 (Apache 2.0)
tools/build-snapshot.mjs        Zenderlijst genereren
tools/build-epg.mjs             Tv-gids genereren
tools/check-cams.mjs            Livecamera's voor de Reisradar controleren
tools/build-logos.py            Zenderlogo's zoeken en verkleinen (handmatig, zie hieronder)
.github/workflows/update.yml    Automatisch bijwerken elke 6 uur
sw.js, manifest.webmanifest, icons/   PWA
```

## Gebruikte open source

- [iptv-org/iptv](https://github.com/iptv-org/iptv) en [iptv-org/database](https://github.com/iptv-org/database) (Unlicense)
- [hls.js](https://github.com/video-dev/hls.js) (Apache 2.0)
- [tv-logo/tv-logos](https://github.com/tv-logo/tv-logos): zenderlogo's voor een donkere achtergrond. De logo's zijn merken van de zenders zelf.

### Zenderlogo's bijwerken

Tony TV gebruikt eigen, verkleinde logo's uit tv-logos (map `logos/`). Zenders die daar niet in staan, tonen het logo uit iptv-org. Bijwerken na nieuwe zenders:

```
git clone --depth 1 https://github.com/tv-logo/tv-logos /tmp/tv-logos
pip install pillow
python3 tools/build-logos.py /tmp/tv-logos
```
- Inspiratie: [4gray/iptvnator](https://github.com/4gray/iptvnator), [Web-IPTV/iptv](https://github.com/Web-IPTV/iptv)

## Bekende beperkingen

- RTL- en themazenders zijn niet gratis te kijken; de app toont alleen hun programmering.
- Terugkijken van gemiste programma's (zoals Ziggo Replay) kan niet; wel terugspoelen en Vanaf begin binnen wat sinds het inschakelen is gebufferd, of binnen het terugkijkvenster van de omroep. NPO Start en KIJK hebben zelf wel gratis terugkijken.
- AirPlay en casten via de browser schakelen over naar de directe stream; de terugspoel-buffer gaat dan niet mee.
- Casten in Samsung Internet en andere browsers hangt af van de browser en de tv; niet elke combinatie ondersteunt het. De cast-app-route werkt met de meeste smart-tv's.
- **Nachtmodus op Android:** de app meldt zich als donker (`color-scheme: dark`), zodat Chrome en Samsung Internet hem niet omkleuren.
- Losse streams en gidsbronnen kunnen tijdelijk offline zijn.
- De gids volgt het geplande schema. Loopt een uitzending uit (bijvoorbeeld bij live sport), dan wisselt de app op het geplande tijdstip en niet op het werkelijke.
