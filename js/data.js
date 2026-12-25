/* Diadochi: Wars of the Successors — static world data (no DOM dependencies) */
(function (root) {
  'use strict';

  const VIEW = { lonMin: 15, lonMax: 73, latMin: 14, latMax: 52, w: 1400, h: 1240 };
  const P = (lon, lat) => ({
    x: (lon - VIEW.lonMin) / (VIEW.lonMax - VIEW.lonMin) * VIEW.w,
    y: (VIEW.latMax - lat) / (VIEW.latMax - VIEW.latMin) * VIEW.h,
  });
  const poly = (pts) => pts.map(([lon, lat]) => P(lon, lat));

  // ---- Coastlines (lon, lat). Deliberately stylised, not survey-accurate. ----
  // Balkans & Greece (province land)
  const BALKANS = [[17.6,47.5],[21,47.8],[25,47.2],[28.5,46.2],[30.5,45.2],[29.7,44.3],[28.7,43.7],[28.2,43.0],[27.9,42.3],[28.3,41.7],[29.2,41.2],[28.2,40.95],[27.2,40.6],[26.3,40.35],[25.2,40.75],[24.2,40.9],[23.7,40.2],[23.9,39.6],[23.2,39.25],[23.35,38.75],[24.05,38.25],[23.65,37.95],[23.15,37.55],[23.25,36.75],[22.8,36.35],[22.15,36.55],[21.85,37.15],[21.55,37.6],[21.2,38.1],[20.8,38.6],[20.45,39.3],[19.95,39.85],[19.5,40.5],[19.25,41.5],[18.7,42.3],[18.0,43.0],[16.8,43.8]];
  // Asia: Anatolia, Levant, Mesopotamia, Persia, Central Asia
  const ASIA = [[25.9,40.15],[27.6,40.5],[29.2,41.05],[31.0,41.2],[33.0,42.0],[36.0,41.8],[39.0,41.25],[41.5,41.65],[43.2,42.5],[45.5,42.1],[47.5,41.4],[48.8,41.5],[49.8,40.6],[50.05,39.1],[49.3,38.1],[50.0,37.15],[51.6,36.85],[53.4,36.9],[54.5,37.5],[55.0,38.7],[55.6,40.6],[56.0,42.6],[57.2,44.6],[60,46.2],[64,46.4],[68,45.5],[72,44.3],[73.3,40],[73.2,36],[71.6,33],[70.2,30],[68.8,28],[67.3,25.8],[64.0,24.6],[61.0,24.9],[58.2,25.2],[56.4,26.6],[54.3,26.9],[52.4,27.9],[50.0,29.4],[48.4,30.2],[46.2,30.9],[43.5,30.8],[41.0,31.3],[39.2,32.2],[37.8,31.4],[36.4,29.9],[35.3,30.4],[34.75,31.15],[34.85,32.2],[35.15,33.2],[35.55,34.5],[35.95,35.8],[36.25,36.4],[35.8,36.9],[34.4,36.65],[33.0,36.2],[31.5,36.7],[30.2,36.25],[29.0,36.45],[27.8,36.85],[27.25,37.7],[26.7,38.5],[26.4,39.35]];
  // Egypt & Sinai
  const EGYPT = [[24.2,32.2],[26.5,31.65],[29.0,31.5],[31.4,31.55],[33.0,31.3],[34.6,31.3],[34.3,29.9],[32.8,29.75],[32.9,28.0],[33.0,26.0],[32.8,23.4],[31.3,23.0],[29.9,24.6],[28.7,26.8],[27.5,28.8],[25.5,29.9],[24.0,30.8],[23.3,31.5]];
  // Cyrenaica
  const CYRENE = [[19.6,33.1],[21.2,33.25],[22.8,33.0],[23.5,32.15],[22.6,31.45],[20.8,31.35],[19.4,32.1]];
  const CRETE = [[23.45,35.25],[24.4,35.55],[25.5,35.5],[26.3,35.35],[26.1,34.95],[25.0,34.85],[23.9,34.9],[23.35,35.0]];
  const RHODES = [[27.55,36.3],[27.95,36.48],[28.32,36.35],[28.2,35.95],[27.8,35.85],[27.5,36.0]];
  const CYPRUS = [[32.15,35.2],[32.9,35.65],[33.8,35.65],[34.55,35.55],[34.3,35.05],[33.4,34.75],[32.6,34.85]];

  const PROVINCE_LAND = [BALKANS, ASIA, EGYPT, CYRENE, CRETE, RHODES, CYPRUS].map(poly);

  // Decorative, unowned land for framing the map
  const DECOR_LAND = [
    // Arabia
    [[34.6,29.8],[36.4,29.9],[39.2,32.2],[43.5,30.8],[48.4,30.2],[50.0,29.4],[52.4,27.9],[54.3,26.9],[56.4,26.6],[58.2,25.2],[62.0,24.2],[66.0,23.2],[70.0,23.5],[74,23.8],[74,14],[36,14],[33.2,22.8],[33.1,26.0],[32.9,28.0],[34.3,29.9]],
    // Libya / Africa west
    [[15,34.6],[18,34.0],[19.3,33.5],[19.4,32.1],[20.8,31.35],[22.6,31.45],[23.5,31.5],[23.3,31.5],[24.0,30.8],[25.5,29.9],[27.5,28.8],[28.7,26.8],[29.9,24.6],[31.3,23.0],[31.5,14],[15,14]],
    // Scythia / northern steppe
    [[15,52],[15,44.6],[17.6,43.8],[18.0,43.0],[18.7,42.3],[19.25,41.5],[19.5,40.5],[20.45,39.3],[20.8,38.6],[21.2,38.1],[21.55,37.6],[21.85,37.15],[22.15,36.55],[22.8,36.35],[23.25,36.75],[23.15,37.55],[23.65,37.95],[24.05,38.25],[23.35,38.75],[23.2,39.25],[23.9,39.6],[23.7,40.2],[24.2,40.9],[25.2,40.75],[26.3,40.35],[27.2,40.6],[28.2,40.95],[29.2,41.2],[28.3,41.7],[27.9,42.3],[28.2,43.0],[28.7,43.7],[29.7,44.3],[30.5,45.2],[28.5,46.2],[25,47.2],[21,47.8],[17.6,47.5],[20,49.5],[26,50.5],[33,50.2],[40,51.5],[48,50.5],[56,50.2],[64,49.5],[73,48.5],[73,47],[73,52]],
    // India, east of the Indus
    [[67.3,25.8],[68.8,28],[70.2,30],[71.6,33],[73.2,36],[73.2,38],[73.3,36],[73.2,33],[73,28],[73,24],[71,23],[68.5,23.3],[66.0,23.2],[64.0,24.6],[61.0,24.9],[58.2,25.2],[56.4,26.6],[54.3,26.9],[54.3,27.8],[56.5,27.4],[59,27.2],[62,27.8],[65,27.6]],
    // tiny Italy heel
    [[15,41.2],[16.4,41.0],[17.2,40.5],[18.2,40.1],[17.8,39.6],[16.6,39.9],[15.8,40.2],[15,40.4]],
  ].map(poly);

  // ---- Playable powers ----
  const FACTIONS = {
    antigonus: {
      id: 'antigonus', name: 'Antigonus', epithet: 'the One-Eyed', realm: 'Phrygian Kingdom', title: 'Strategos of Asia',
      color: '#c98a32', dark: '#6d4614', light: '#f2d08a', monogram: 'ΑΝ',
      difficulty: 'Bold', stars: 3, trait: 'Veteran of Asia', traitDesc: 'All armies fight 12% harder when attacking.',
      blurb: 'Master of Anatolia and lord of the old royal army. The ablest soldier of the age — and the most envied.',
      startRenown: 28,
    },
    cassander: {
      id: 'cassander', name: 'Cassander', epithet: 'Son of Antipater', realm: 'Macedon', title: 'Regent of Macedon',
      color: '#b64a48', dark: '#631f1f', light: '#efb0a6', monogram: 'ΚΑ',
      difficulty: 'Steady', stars: 2, trait: 'Iron Discipline', traitDesc: 'Fortifications and public works cost 20% less.',
      blurb: 'Heir to Antipater\'s grip on Macedon and the homeland. Hold the Argead seat and the Successors must come to you.',
      startRenown: 24,
    },
    ptolemy: {
      id: 'ptolemy', name: 'Ptolemy', epithet: 'Soter', realm: 'Ptolemaic Egypt', title: 'Satrap of Egypt',
      color: '#2f9694', dark: '#155250', light: '#9cd8d1', monogram: 'ΠΤ',
      difficulty: 'Steady', stars: 2, trait: 'Granary of the World', traitDesc: 'Receives 18% more tax income from all provinces.',
      blurb: 'The wealth of the Nile is yours, and the sea-road to the Aegean. Defensible, rich and patient — Egypt endures.',
      startRenown: 22,
    },
    seleucus: {
      id: 'seleucus', name: 'Seleucus', epithet: 'Nicator', realm: 'Babylonia', title: 'Satrap of Babylon',
      color: '#4b77bd', dark: '#223f70', light: '#a8c6f0', monogram: 'ΣΕ',
      difficulty: 'Bold', stars: 3, trait: 'Cavalry Commander', traitDesc: 'Cavalry add half again as much shock to his armies.',
      blurb: 'A single satrapy between two rivers, and the whole sunrise behind it. The East is weak — take it before it hardens.',
      startRenown: 18,
    },
    lysimachus: {
      id: 'lysimachus', name: 'Lysimachus', epithet: 'the Daring', realm: 'Thrace', title: 'Satrap of Thrace',
      color: '#5c9457', dark: '#2b4d29', light: '#b4d9aa', monogram: 'ΛΥ',
      difficulty: 'Hard', stars: 4, trait: 'Shield of Thrace', traitDesc: 'Defending armies gain 25% extra power in hills and mountains.',
      blurb: 'A small rugged realm at the crossroads of Europe and Asia. Bold strokes — or the Getae and the Successors will bury you.',
      startRenown: 14,
    },
    eumenes: {
      id: 'eumenes', name: 'Eumenes', epithet: 'the Cardian', realm: 'Cappadocia', title: 'Royal General',
      color: '#8d5eb3', dark: '#462a60', light: '#d2b5ea', monogram: 'ΕΥ',
      difficulty: 'Hard', stars: 4, trait: 'Silver Shields', traitDesc: 'His armies gain 10% power in every battle.',
      blurb: 'The last champion of the Argead kings, hemmed in by Antigonus and Cassander. Your veterans are few, but peerless.',
      startRenown: 16,
    },
  };
  const FACTION_ORDER = ['antigonus', 'cassander', 'ptolemy', 'seleucus', 'lysimachus', 'eumenes'];
  const NEUTRAL = {
    id: 'free', name: 'Independent', epithet: 'Lords & Cities', realm: 'Independent Powers', title: 'Free Lords',
    color: '#8b8478', dark: '#4a453d', light: '#d7cfc0', monogram: 'ΕΛ',
    blurb: 'Unlucky satraps, mountain tribes and free cities. They send no envoys and make no treaties — only garrisons.',
  };

  // ---- Provinces ----
  // terrain: plains | hills | mountains | desert. capital = starting seat. imperial = one of the four great capitals.
  const PROVINCES = [
    { id: 'pella', name: 'Pella', region: 'Macedon', lon: 22.55, lat: 40.75, terrain: 'plains', owner: 'cassander', income: 15, manpower: 2600, walls: 2, agora: 1, capital: true, imperial: true, flavor: 'Seat of the Argead kings and the Companion cavalry.' },
    { id: 'thessaly', name: 'Thessaly', region: 'Macedon', lon: 22.15, lat: 39.55, terrain: 'plains', owner: 'cassander', income: 11, manpower: 2300, walls: 1, agora: 1, flavor: 'Horse-breeding plains and the pass of Tempe.' },
    { id: 'epirus', name: 'Epirus', region: 'Macedon', lon: 20.65, lat: 39.6, terrain: 'mountains', owner: 'cassander', income: 7, manpower: 1400, walls: 1, agora: 0, flavor: 'Rugged hills of the Molossian kings.' },
    { id: 'attica', name: 'Attica', region: 'Macedon', lon: 23.85, lat: 38.15, terrain: 'hills', owner: 'cassander', income: 16, manpower: 1800, walls: 2, agora: 1, flavor: 'Athens: schools, shipyards and a jealous memory of freedom.' },
    { id: 'peloponnese', name: 'Peloponnese', region: 'Macedon', lon: 22.3, lat: 37.25, terrain: 'hills', owner: 'cassander', income: 10, manpower: 2100, walls: 1, agora: 0, flavor: 'Sparta\'s faded banners and the mountain wall of Arcadia.' },
    { id: 'crete', name: 'Crete', region: 'Aegean', lon: 24.9, lat: 35.2, terrain: 'hills', owner: 'free', income: 8, manpower: 1000, walls: 1, agora: 1, coastal: true, flavor: 'Pirate havens and archers, claimed by no Successor.' },
    { id: 'rhodes', name: 'Rhodes', region: 'Aegean', lon: 27.95, lat: 36.2, terrain: 'hills', owner: 'free', income: 12, manpower: 800, walls: 2, agora: 2, coastal: true, flavor: 'The greatest trading harbor of the eastern seas.' },
    { id: 'lysimachia', name: 'Lysimachia', region: 'Thrace', lon: 26.65, lat: 40.52, terrain: 'plains', owner: 'lysimachus', income: 12, manpower: 1900, walls: 2, agora: 1, capital: true, flavor: 'A new city on the Chersonese, guarding the road to Asia.' },
    { id: 'odrysia', name: 'Odrysia', region: 'Thrace', lon: 25.2, lat: 42.25, terrain: 'hills', owner: 'lysimachus', income: 8, manpower: 1600, walls: 1, agora: 0, flavor: 'Thracian horsemen and the wild Rhodope mountains.' },
    { id: 'byzantion', name: 'Byzantion', region: 'Thrace', lon: 28.4, lat: 41.15, terrain: 'hills', owner: 'lysimachus', income: 14, manpower: 1000, walls: 2, agora: 2, coastal: true, flavor: 'Who holds the strait holds the grain route to the Black Sea.' },
    { id: 'dascylium', name: 'Hellespontine Phrygia', region: 'Anatolia', lon: 28.35, lat: 40.0, terrain: 'hills', owner: 'antigonus', income: 9, manpower: 1400, walls: 1, agora: 0, coastal: true, flavor: 'The gateway between Europe and Asia.' },
    { id: 'sardis', name: 'Lydia', region: 'Anatolia', lon: 28.15, lat: 38.55, terrain: 'plains', owner: 'antigonus', income: 15, manpower: 2100, walls: 2, agora: 1, flavor: 'Sardis of the golden river Pactolus.' },
    { id: 'caria', name: 'Caria', region: 'Anatolia', lon: 27.75, lat: 37.2, terrain: 'hills', owner: 'free', income: 11, manpower: 1200, walls: 2, agora: 1, coastal: true, flavor: 'Halicarnassus, the Mausoleum, and stubborn free Greeks.' },
    { id: 'lycia', name: 'Lycia', region: 'Anatolia', lon: 29.3, lat: 36.5, terrain: 'mountains', owner: 'antigonus', income: 7, manpower: 1000, walls: 1, agora: 0, coastal: true, flavor: 'Pine-clad mountains and the Lycian League.' },
    { id: 'celaenae', name: 'Greater Phrygia', region: 'Anatolia', lon: 30.2, lat: 38.35, terrain: 'plains', owner: 'antigonus', income: 14, manpower: 2100, walls: 2, agora: 1, capital: true, flavor: 'Antigonus\' treasure-city, where the rivers Maeander and Marsyas rise.' },
    { id: 'perge', name: 'Pisidia', region: 'Anatolia', lon: 30.75, lat: 37.15, terrain: 'mountains', owner: 'antigonus', income: 8, manpower: 1300, walls: 1, agora: 0, flavor: 'War-band country: every valley breeds spearmen and bandits.' },
    { id: 'nora', name: 'Cappadocia', region: 'Anatolia', lon: 33.9, lat: 38.35, terrain: 'mountains', owner: 'eumenes', income: 8, manpower: 1500, walls: 2, agora: 0, capital: true, flavor: 'The rock fortress of Nora, Eumenes\' mountain eyrie.' },
    { id: 'pontus', name: 'Pontus', region: 'Anatolia', lon: 36.1, lat: 40.6, terrain: 'hills', owner: 'eumenes', income: 9, manpower: 1400, walls: 1, agora: 0, coastal: true, flavor: 'Greek ports under the shadow of the Pontic Alps.' },
    { id: 'tarsus', name: 'Cilicia', region: 'Anatolia', lon: 34.95, lat: 37.05, terrain: 'plains', owner: 'eumenes', income: 12, manpower: 1600, walls: 1, agora: 1, coastal: true, flavor: 'The Cilician Gates and the rich plain of Tarsus.' },
    { id: 'cyprus', name: 'Cyprus', region: 'Levant', lon: 33.45, lat: 35.15, terrain: 'hills', owner: 'ptolemy', income: 10, manpower: 800, walls: 1, agora: 1, coastal: true, flavor: 'Copper, timber and the squadrons of the eastern sea.' },
    { id: 'antioch', name: 'Syria', region: 'Levant', lon: 36.5, lat: 36.35, terrain: 'plains', owner: 'antigonus', income: 12, manpower: 1700, walls: 1, agora: 1, coastal: true, flavor: 'The Orontes valley, gateway to the Levant.' },
    { id: 'phoenicia', name: 'Phoenicia', region: 'Levant', lon: 35.4, lat: 33.75, terrain: 'hills', owner: 'ptolemy', income: 15, manpower: 1100, walls: 2, agora: 2, coastal: true, flavor: 'Tyre and Sidon: purple dye, cedar ships and old money.' },
    { id: 'damascus', name: 'Coele-Syria', region: 'Levant', lon: 36.7, lat: 33.0, terrain: 'plains', owner: 'antigonus', income: 9, manpower: 1500, walls: 1, agora: 0, flavor: 'Oases and caravan roads between the desert and the sea.' },
    { id: 'judea', name: 'Judea', region: 'Levant', lon: 35.15, lat: 31.65, terrain: 'hills', owner: 'ptolemy', income: 9, manpower: 1500, walls: 1, agora: 0, flavor: 'Jerusalem and the hill country of Judaea.' },
    { id: 'petra', name: 'Nabataea', region: 'Levant', lon: 35.8, lat: 30.6, terrain: 'desert', owner: 'free', income: 8, manpower: 700, walls: 1, agora: 0, flavor: 'The rose-red city of the caravan lords.' },
    { id: 'alexandreia', name: 'Alexandreia', region: 'Egypt', lon: 29.9, lat: 31.15, terrain: 'plains', owner: 'ptolemy', income: 18, manpower: 2200, walls: 2, agora: 2, capital: true, imperial: true, coastal: true, flavor: 'Alexander\'s city between the sea and Lake Mareotis.' },
    { id: 'memphis', name: 'Middle Egypt', region: 'Egypt', lon: 31.0, lat: 29.4, terrain: 'plains', owner: 'ptolemy', income: 12, manpower: 2400, walls: 1, agora: 1, flavor: 'Memphis and the pyramids: the old heart of the Nile.' },
    { id: 'thebes', name: 'Upper Egypt', region: 'Egypt', lon: 32.3, lat: 26.3, terrain: 'desert', owner: 'ptolemy', income: 9, manpower: 1800, walls: 1, agora: 0, flavor: 'Thebes of the hundred gates and the golden caravan road.' },
    { id: 'cyrene', name: 'Cyrenaica', region: 'Africa', lon: 21.7, lat: 32.5, terrain: 'hills', owner: 'ptolemy', income: 9, manpower: 1200, walls: 1, agora: 1, coastal: true, flavor: 'Greek cities on the Libyan shore, rich in grain and silphium.' },
    { id: 'osroene', name: 'Osroene', region: 'Mesopotamia', lon: 39.2, lat: 36.9, terrain: 'plains', owner: 'seleucus', income: 9, manpower: 1500, walls: 1, agora: 0, flavor: 'Edessa and the fertile hills between the two rivers.' },
    { id: 'babylon', name: 'Babylonia', region: 'Mesopotamia', lon: 44.4, lat: 32.45, terrain: 'plains', owner: 'seleucus', income: 16, manpower: 2200, walls: 2, agora: 2, capital: true, imperial: true, flavor: 'Babylon: canals, astronomers and the memory of empire.' },
    { id: 'susiana', name: 'Susiana', region: 'Persia', lon: 48.25, lat: 32.1, terrain: 'plains', owner: 'seleucus', income: 13, manpower: 1600, walls: 2, agora: 1, imperial: true, flavor: 'Susa, winter palace of the Achaemenid kings.' },
    { id: 'media', name: 'Media', region: 'Persia', lon: 48.5, lat: 34.7, terrain: 'mountains', owner: 'seleucus', income: 11, manpower: 1700, walls: 1, agora: 0, flavor: 'Ecbatana, where the Zagros snows feed the Persian plateau.' },
    { id: 'armenia', name: 'Armenia', region: 'Persia', lon: 44.2, lat: 40.0, terrain: 'mountains', owner: 'free', income: 7, manpower: 1400, walls: 1, agora: 0, flavor: 'Highlands of horse and stone, jealously independent.' },
    { id: 'persis', name: 'Persis', region: 'Persia', lon: 52.7, lat: 29.9, terrain: 'hills', owner: 'seleucus', income: 12, manpower: 1500, walls: 2, agora: 1, flavor: 'Persepolis: the ceremonial heart of the conquered empire.' },
    { id: 'hyrcania', name: 'Hyrcania', region: 'Persia', lon: 53.7, lat: 36.8, terrain: 'hills', owner: 'free', income: 7, manpower: 1000, walls: 1, agora: 0, flavor: 'Forested hills at the southeastern corner of the Caspian.' },
    { id: 'parthia', name: 'Parthia', region: 'Persia', lon: 57.0, lat: 35.6, terrain: 'hills', owner: 'free', income: 7, manpower: 1300, walls: 1, agora: 0, flavor: 'Horse-archers of the Iranian steppe-edge.' },
    { id: 'carmania', name: 'Carmania', region: 'Persia', lon: 57.3, lat: 29.8, terrain: 'desert', owner: 'free', income: 5, manpower: 800, walls: 0, agora: 0, flavor: 'Salt deserts and copper hills on the road to India.' },
    { id: 'gedrosia', name: 'Gedrosia', region: 'East', lon: 61.3, lat: 26.7, terrain: 'desert', owner: 'free', income: 4, manpower: 600, walls: 0, agora: 0, coastal: true, flavor: 'The scorched coast that broke Alexander\'s army.' },
    { id: 'aria', name: 'Aria', region: 'East', lon: 62.3, lat: 34.0, terrain: 'mountains', owner: 'free', income: 8, manpower: 1200, walls: 1, agora: 0, flavor: 'Alexandria of the Arians, on the road to the Hindu Kush.' },
    { id: 'arachosia', name: 'Arachosia', region: 'East', lon: 65.3, lat: 31.2, terrain: 'mountains', owner: 'free', income: 7, manpower: 1000, walls: 1, agora: 0, flavor: 'Mountain passes between the plateau and the Indus.' },
    { id: 'bactria', name: 'Bactria', region: 'East', lon: 66.8, lat: 36.6, terrain: 'plains', owner: 'free', income: 12, manpower: 1800, walls: 2, agora: 1, flavor: 'Bactra of the golden plains and the thousand cities.' },
    { id: 'sogdiana', name: 'Sogdiana', region: 'East', lon: 66.5, lat: 39.7, terrain: 'plains', owner: 'free', income: 9, manpower: 1400, walls: 1, agora: 0, flavor: 'Maracanda, beyond the Oxus, at the edge of the known world.' },
  ];
  const PROVINCE_MAP = {};
  PROVINCES.forEach((p, i) => {
    p.index = i;
    p.size = p.capital || p.imperial ? 11 : 8;
    PROVINCE_MAP[p.id] = p;
  });

  // ---- Starting generals & armies ----
  const GENERALS = [
    // Antigonus
    { id: 'antigonus', faction: 'antigonus', name: 'Antigonus', epithet: 'the One-Eyed', martial: 9, bio: 'The old lion of Asia. Never beaten in the field.' },
    { id: 'demetrius', faction: 'antigonus', name: 'Demetrius', epithet: 'the Besieger', martial: 8, bio: 'Son of Antigonus; dashing, beloved, reckless.' },
    { id: 'nearchus', faction: 'antigonus', name: 'Nearchus', epithet: 'the Cretan', martial: 6, bio: 'Alexander\'s admiral, now commander of the Hellespont.' },
    { id: 'peithon', faction: 'antigonus', name: 'Peithon', epithet: 'of Babylon', martial: 5, bio: 'A veteran satrap with a soldier\'s eye.' },
    { id: 'philip_ag', faction: 'antigonus', name: 'Philip', epithet: 'the Agema', martial: 5, bio: 'Commander of the household spear-bearers.' },
    // Cassander
    { id: 'cassander', faction: 'cassander', name: 'Cassander', epithet: 'Son of Antipater', martial: 7, bio: 'Cold, patient and utterly unforgiving.' },
    { id: 'pleistarchus', faction: 'cassander', name: 'Pleistarchus', epithet: 'the King\'s Brother', martial: 6, bio: 'Brother of Cassander; steady in a press.' },
    { id: 'nictor', faction: 'cassander', name: 'Nicator', epithet: 'of Pella', martial: 5, bio: 'A Macedonian officer of the old school.' },
    { id: 'callias', faction: 'cassander', name: 'Callias', epithet: 'the Athenian', martial: 4, bio: 'A mercenary captain in Macedonian pay.' },
    // Ptolemy
    { id: 'ptolemy', faction: 'ptolemy', name: 'Ptolemy', epithet: 'Soter', martial: 8, bio: 'Alexander\'s boyhood friend; cautious, generous, shrewd.' },
    { id: 'menelaus', faction: 'ptolemy', name: 'Menelaus', epithet: 'of Egypt', martial: 5, bio: 'Ptolemy\'s brother, lord of the Libyan shore.' },
    { id: 'leontiscus', faction: 'ptolemy', name: 'Leontiscus', epithet: 'the Cypriot', martial: 6, bio: 'A prince of Cyprus and a fine cavalry leader.' },
    { id: 'patroclus', faction: 'ptolemy', name: 'Patroclus', epithet: 'the Admiral', martial: 6, bio: 'Master of the Ptolemaic fleet.' },
    { id: 'sosibius', faction: 'ptolemy', name: 'Sosibius', epithet: 'of Taras', martial: 4, bio: 'A trusted officer of the guard.' },
    // Seleucus
    { id: 'seleucus', faction: 'seleucus', name: 'Seleucus', epithet: 'Nicator', martial: 9, bio: 'A cavalryman of genius and a hunter of empires.' },
    { id: 'peucestas', faction: 'seleucus', name: 'Peucestas', epithet: 'the Persian', martial: 6, bio: 'The only Macedonian who learned Persian ways — and was loved for it.' },
    { id: 'antiochus', faction: 'seleucus', name: 'Antiochus', epithet: 'the Young', martial: 6, bio: 'Seleucus\' son; quick to learn, quicker to charge.' },
    { id: 'apama', faction: 'seleucus', name: 'Apama', epithet: 'the Bactrian', martial: 5, bio: 'A satrap\'s daughter with a talent for command.' },
    { id: 'blitor', faction: 'seleucus', name: 'Blitor', epithet: 'the Engineer', martial: 4, bio: 'Builder of roads and siege engines.' },
    // Lysimachus
    { id: 'lysimachus', faction: 'lysimachus', name: 'Lysimachus', epithet: 'the Daring', martial: 8, bio: 'A lion among the Successors; he fears nothing but obscurity.' },
    { id: 'agathocles', faction: 'lysimachus', name: 'Agathocles', epithet: 'the Heir', martial: 6, bio: 'Lysimachus\' son and eventual successor.' },
    { id: 'cleitus', faction: 'lysimachus', name: 'Cleitus', epithet: 'of Thrace', martial: 5, bio: 'A Thracian horseman risen through the ranks.' },
    { id: 'dromichaetes', faction: 'lysimachus', name: 'Dromichaetes', epithet: 'the Getan', martial: 5, bio: 'A Getan noble won over by Lysimachus\' gold.' },
    // Eumenes
    { id: 'eumenes', faction: 'eumenes', name: 'Eumenes', epithet: 'the Cardian', martial: 9, bio: 'A Greek secretary who became the finest soldier of the age.' },
    { id: 'eudamus', faction: 'eumenes', name: 'Eudamus', epithet: 'the Indian', martial: 6, bio: 'Commander of the elephants and the eastern riders.' },
    { id: 'antigenes', faction: 'eumenes', name: 'Antigenes', epithet: 'the Silver Shield', martial: 6, bio: 'Grizzled leader of the Argyraspides.' },
    { id: 'phoenix', faction: 'eumenes', name: 'Phoenix', epithet: 'of Tenedos', martial: 5, bio: 'A trusted captain of Eumenes\' household.' },
    { id: 'xennias', faction: 'eumenes', name: 'Xennias', epithet: 'the Thracian', martial: 4, bio: 'A mercenary captain with a price for every wall.' },
  ];
  const START_ARMIES = [
    { faction: 'antigonus', general: 'antigonus', prov: 'celaenae', troops: 10000, horse: 1600 },
    { faction: 'antigonus', general: 'demetrius', prov: 'sardis', troops: 7000, horse: 2400 },
    { faction: 'antigonus', general: 'nearchus', prov: 'dascylium', troops: 4500, horse: 700 },
    { faction: 'antigonus', general: 'peithon', prov: 'antioch', troops: 5000, horse: 900 },
    { faction: 'cassander', general: 'cassander', prov: 'pella', troops: 8500, horse: 1400 },
    { faction: 'cassander', general: 'pleistarchus', prov: 'thessaly', troops: 5000, horse: 900 },
    { faction: 'cassander', general: 'nictor', prov: 'peloponnese', troops: 3500, horse: 600 },
    { faction: 'ptolemy', general: 'ptolemy', prov: 'alexandreia', troops: 9000, horse: 1500 },
    { faction: 'ptolemy', general: 'menelaus', prov: 'cyrene', troops: 4000, horse: 700 },
    { faction: 'ptolemy', general: 'leontiscus', prov: 'phoenicia', troops: 5500, horse: 900 },
    { faction: 'ptolemy', general: 'patroclus', prov: 'cyprus', troops: 4000, horse: 500 },
    { faction: 'seleucus', general: 'seleucus', prov: 'babylon', troops: 8500, horse: 2200 },
    { faction: 'seleucus', general: 'peucestas', prov: 'persis', troops: 5000, horse: 1000 },
    { faction: 'seleucus', general: 'antiochus', prov: 'susiana', troops: 4000, horse: 800 },
    { faction: 'lysimachus', general: 'lysimachus', prov: 'lysimachia', troops: 7500, horse: 1800 },
    { faction: 'lysimachus', general: 'agathocles', prov: 'odrysia', troops: 4500, horse: 1100 },
    { faction: 'eumenes', general: 'eumenes', prov: 'nora', troops: 7000, horse: 900 },
    { faction: 'eumenes', general: 'eudamus', prov: 'tarsus', troops: 4500, horse: 900 },
    { faction: 'eumenes', general: 'antigenes', prov: 'pontus', troops: 3500, horse: 400 },
  ];

  // ---- Terrain, history & flavour ----
  const TERRAIN = {
    plains: { name: 'Plains', def: 0.0, color: '#d8c693', desc: 'Open ground. Cavalry and numbers tell.' },
    hills: { name: 'Hills', def: 0.2, color: '#cdb784', desc: 'Broken ground. +20% defence.' },
    mountains: { name: 'Mountains', def: 0.35, color: '#bda982', desc: 'Narrow passes. +35% defence.' },
    desert: { name: 'Desert', def: 0.1, color: '#e0cf9f', desc: 'Thirst and distance. +10% defence.' },
  };
  const IMPERIAL_CAPITALS = ['pella', 'alexandreia', 'babylon', 'susiana'];
  const HEGEMONY_PROVINCES = 16;
  const HEGEMONY_CAPITALS = 2;
  const CAMPAIGN_TURNS = 60;
  const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
  const START_YEAR = 321; // BCE

  const FLAVOR = {
    // Cosmetic place labels & decorations
    seaLabels: [
      { text: 'MARE INTERNUM', lon: 31.2, lat: 33.6, size: 24 },
      { text: 'MARE AEGAEUM', lon: 25.2, lat: 38.3, size: 12 },
      { text: 'PONTUS EUXINUS', lon: 35.2, lat: 43.3, size: 19 },
      { text: 'MARE CASPIUM', lon: 51.0, lat: 40.3, size: 15 },
      { text: 'SINUS PERSICUS', lon: 51.2, lat: 28.0, size: 12, rotate: -28 },
      { text: 'MARE RUBRUM', lon: 36.2, lat: 25.0, size: 13, rotate: -58 },
      { text: 'OCEANUS', lon: 62.5, lat: 21.6, size: 20 },
    ],
    landLabels: [
      { text: 'ARABIA', lon: 42.5, lat: 26.0, size: 22 },
      { text: 'LIBYA', lon: 19.0, lat: 26.5, size: 22 },
      { text: 'SCYTHIA', lon: 39.5, lat: 48.8, size: 23 },
      { text: 'INDIA', lon: 70.2, lat: 27.8, size: 20 },
    ],
    rivers: [
      // Nile
      [[31.2,31.2],[31.0,29.8],[31.1,28.5],[31.7,27.2],[32.3,26.2],[32.8,25.0],[32.6,23.6]],
      // Euphrates
      [[38.6,37.5],[38.3,36.2],[39.4,35.2],[40.5,34.4],[41.6,34.2],[42.8,33.2],[44.0,32.2],[45.6,31.4],[47.0,31.0],[47.8,30.4]],
      // Tigris
      [[40.2,38.0],[40.0,36.9],[41.5,36.0],[42.6,34.9],[43.6,34.0],[44.5,33.3],[45.8,32.7],[46.8,31.8],[47.8,30.9]],
      // Oxus
      [[68.5,37.6],[67.3,37.2],[66.0,37.6],[64.4,38.2],[63.0,38.8],[61.5,39.5],[60.2,40.6]],
      // Indus
      [[71.0,35.0],[70.3,33.2],[69.6,31.4],[68.6,29.6],[67.9,28.0],[67.4,26.2]],
      // Halys
      [[36.4,40.3],[35.4,39.6],[34.4,39.2],[33.6,38.8],[34.2,38.2]],
      // Orontes
      [[36.8,34.6],[36.5,35.2],[36.4,35.8],[36.3,36.3]],
    ],
    mountains: [
      // Taurus
      [[29.6,36.9],[30.6,37.3],[31.6,37.5],[32.7,37.7],[33.9,37.8],[35.0,37.9],[36.4,38.1]],
      // Zagros
      [[45.8,36.8],[46.8,35.6],[47.4,34.4],[48.3,33.4],[49.4,32.0],[50.4,30.9],[51.6,30.2]],
      // Caucasus
      [[40.6,42.6],[42.4,43.0],[44.2,43.2],[46.0,42.9],[47.6,42.1]],
      // Hindu Kush
      [[64.2,35.6],[65.6,36.0],[67.0,36.2],[68.4,36.5],[69.8,36.9]],
      // Rhodope
      [[23.7,41.7],[24.6,41.9],[25.4,41.7],[26.1,41.4]],
      // Lebanon / Anti-Lebanon
      [[35.6,34.4],[36.0,33.8],[36.4,33.2]],
      // Cyrenaican uplands
      [[21.2,32.8],[21.9,32.7],[22.5,32.4]],
    ],
    passes: [
      // [lon,lat] little pass triangles at mountain gaps
      [30.2,37.35],[34.6,37.85],[48.6,33.7],[66.5,36.1],[24.6,41.8],
    ],
  };

  // ---- Random / turning-point events ----
  const EVENTS = [
    {
      id: 'veterans_pay', title: 'The Veterans Demand Their Due', kicker: 'Court & Camp',
      text: 'Grizzled men who marched with Alexander crowd your hall. Their pay is three seasons in arrears, and their patience is shorter than their spears. "Silver for silver shields," their spokesman growls.',
      choices: [
        { label: 'Pay them in full', hint: 'Lose 60 talents · Armies gain +10 morale', effect: { gold: -60, allArmyMorale: 10 }, require: { gold: 60 } },
        { label: 'Promise plunder after the next victory', hint: 'All armies lose 8 morale · +8 renown', effect: { allArmyMorale: -8, renown: 8 } },
        { label: 'Remind them of their oath', hint: 'Lose 4 renown · no other cost', effect: { renown: -4 } },
      ],
    },
    {
      id: 'philosophers', title: 'A Philosopher at the Gate', kicker: 'Court & Camp',
      text: 'A dusty Athenian philosopher asks for bread and an hour of your time. He claims that justice, not the spear, is the true foundation of kingship. Your courtiers are already yawning.',
      choices: [
        { label: 'Hear him out and endow his school', hint: 'Lose 35 talents · +10 renown', effect: { gold: -35, renown: 10 }, require: { gold: 35 } },
        { label: 'Feed him and send him on his way', hint: '+2 renown', effect: { renown: 2 } },
        { label: 'Set the dogs on him', hint: 'Lose 5 renown · Armies +4 morale', effect: { renown: -5, allArmyMorale: 4 } },
      ],
    },
    {
      id: 'mercenaries', title: 'Mercenaries at the Gate', kicker: 'Soldiers of Fortune',
      text: 'A thousand landless Greek mercenaries under a scarred Arcadian captain offer their spears for silver. They look hungry enough to be dangerous — to someone.',
      choices: [
        { label: 'Enlist them (2,000 foot in your capital)', hint: 'Lose 55 talents · +2,000 troops at the capital', effect: { gold: -55, recruitAtCapital: 2000 }, require: { gold: 55 } },
        { label: 'Hire them to guard the treasury', hint: 'Lose 30 talents · Capital walls improve by 1', effect: { gold: -30, wallAtCapital: 1 }, require: { gold: 30 } },
        { label: 'Turn them away', hint: 'No effect' },
      ],
    },
    {
      id: 'priests', title: 'The Priests Read the Omens', kicker: 'Temple & Omen',
      text: 'The entrails of the sacrifice are said to be favorable — though the soothsayer is careful not to say for whom. A generous gift to the temples would settle the matter.',
      choices: [
        { label: 'Make a lavish sacrifice', hint: 'Lose 30 talents · +8 renown · +70 manpower', effect: { gold: -30, renown: 8, manpower: 700 }, require: { gold: 30 } },
        { label: 'Offer a modest libation', hint: '+2 renown', effect: { renown: 2 } },
        { label: 'Trust in your spears', hint: 'No effect' },
      ],
    },
    {
      id: 'harvest', title: 'A Bountiful Harvest', kicker: 'The Land',
      text: 'The grain stands high as a man\'s waist and the olive presses run day and night. Your stewards ask how the surplus should be used.',
      choices: [
        { label: 'Fill the treasury', hint: '+45 talents', effect: { gold: 45 } },
        { label: 'Fill the ranks', hint: '+2,500 manpower', effect: { manpower: 2500 } },
        { label: 'Hold a festival for the people', hint: '+8 renown · +8 morale', effect: { renown: 8, allArmyMorale: 8 } },
      ],
    },
    {
      id: 'defectors', title: 'A Rival\'s Officer Seeks Service', kicker: 'Court & Camp',
      text: 'An officer from a neighbouring realm arrives by night with a dozen horsemen, a map of his master\'s frontier, and a very high opinion of himself.',
      choices: [
        { label: 'Take him into your service', hint: 'Lose 25 talents · A new general joins your court', effect: { gold: -25, newGeneral: true }, require: { gold: 25 } },
        { label: 'Buy his map, dismiss the man', hint: 'Lose 15 talents · +3 renown', effect: { gold: -15, renown: 3 }, require: { gold: 15 } },
        { label: 'Send him back in chains', hint: '+6 renown · He will not forget', effect: { renown: 6 } },
      ],
    },
    {
      id: 'plague', title: 'Fever in the Camps', kicker: 'Camp & City',
      text: 'A summer fever creeps through the army camps. The physicians call for clean water and rest; your officers call for a march before the enemy hears.',
      choices: [
        { label: 'Pay for physicians and fresh provisions', hint: 'Lose 40 talents · Armies lose only 2 morale', effect: { gold: -40, allArmyMorale: -2 }, require: { gold: 40 } },
        { label: 'March as if nothing is wrong', hint: 'All armies lose 7 morale · -350 manpower', effect: { allArmyMorale: -7, manpower: -350 } },
      ],
    },
    {
      id: 'envoys_gifts', title: 'Gifts from a Nervous Neighbour', kicker: 'The Great Game',
      text: 'A nervous envoy presents amphorae of fine wine, a chest of silver and a beautifully written letter full of compliments. He asks only for "continued friendship".',
      choices: [
        { label: 'Accept with grave courtesy', hint: '+35 talents · +4 renown', effect: { gold: 35, renown: 4 } },
        { label: 'Accept, and send back a pointed message', hint: '+35 talents · +6 renown', effect: { gold: 35, renown: 6, threatenRival: true } },
      ],
    },
    {
      id: 'silver_shields', title: 'The Silver Shields Grow Restless', kicker: 'Court & Camp',
      text: 'The old Argyraspides have fought for forty years and buried more kings than they can count. They want to know what they are fighting for now.',
      choices: [
        { label: 'Give them land and a share of the spoils', hint: 'Lose 50 talents · Armies +12 morale', effect: { gold: -50, allArmyMorale: 12 }, require: { gold: 50 } },
        { label: 'Remind them of the glory they have won', hint: '+6 renown · Armies +3 morale', effect: { renown: 6, allArmyMorale: 3 } },
        { label: 'Threaten to disband the oldest companies', hint: 'All armies lose 10 morale', effect: { allArmyMorale: -10 } },
      ],
    },
  ];

  // Fixed turning-point events, triggered once when the new season begins
  const TURNING_POINTS = {
    9: {
      id: 'tp_319', title: 'The Regency Passes', kicker: 'Turning Point · 319 BC',
      text: 'Word arrives from Macedon: Antipater the regent is dead. His son Cassander claims the regency, while the old general Polyperchon intrigues for the Argead heirs. Every Successor must now decide whether to uphold the settlement or reach for more.',
      choices: [
        { label: 'Uphold the settlement of Triparadisus', hint: '+12 renown · Relations with all rivals +8', effect: { renown: 12, allRelations: 8 } },
        { label: 'The settlement is only parchment — take what you can hold', hint: '+25 renown · -10 relations with all rivals · +4 morale', effect: { renown: 25, allRelations: -10, allArmyMorale: 4 } },
      ],
    },
    21: {
      id: 'tp_316', title: 'The Tide of War Turns', kicker: 'Turning Point · 316 BC',
      text: 'Five years of war have redrawn the map. Veterans on every side are weary, and the great cities watch to see who will blink first. Your officers urge a decisive stroke before the season turns.',
      choices: [
        { label: 'Strike now — give every army a fresh offensive', hint: 'All armies gain +1 movement this season · +2 morale', effect: { allArmyMoves: 1, allArmyMorale: 2 } },
        { label: 'Consolidate what we hold', hint: '+80 talents · +1,500 manpower', effect: { gold: 80, manpower: 1500 } },
      ],
    },
    37: {
      id: 'tp_312', title: 'The Babylonian Reckoning', kicker: 'Turning Point · 312 BC',
      text: 'Astronomers in Babylon record a strange sign in the heavens. In the markets and the barracks, men whisper that the age of the Successors is passing and the age of kings is coming. Where will your realm stand when the dust settles?',
      choices: [
        { label: 'Seize the east: fortune favors the bold', hint: '+18 renown · Armies +8% fighting power for the rest of the campaign', effect: { renown: 18, permanentAttack: 0.08 } },
        { label: 'Fortify the heartland: let rivals bleed themselves', hint: '+15 renown · Capital walls +1 · +60 talents', effect: { renown: 15, wallAtCapital: 1, gold: 60 } },
      ],
    },
    49: {
      id: 'tp_309', title: 'The Year of Kings', kicker: 'Turning Point · 309 BC',
      text: 'The old fiction of a united Argead empire is threadbare. Your courtiers kneel, your soldiers cheer your name, and a diadem waits in the treasury. Shall you take the title that Alexander left vacant?',
      choices: [
        { label: 'Take the diadem: hail Basileus!', hint: '+30 renown · Kingship · -8 relations with rivals', effect: { renown: 30, kingship: true, allRelations: -8 } },
        { label: 'Remain first citizen in a free Hellenic world', hint: '+80 talents · +10 renown · +12 morale', effect: { gold: 80, renown: 10, allArmyMorale: 12 } },
      ],
    },
    57: {
      id: 'tp_307', title: 'The Gathering Storm', kicker: 'Turning Point · 307 BC',
      text: 'The final reckoning approaches. Rival armies mass on every frontier, and the fate of Alexander\'s world will be settled in the seasons ahead.',
      choices: [
        { label: 'Summon every man to the eagles', hint: '+3,000 manpower · All armies +1 movement this season', effect: { manpower: 3000, allArmyMoves: 1 } },
        { label: 'Empty the treasury into the war chest', hint: '+120 talents · Armies +6 morale', effect: { gold: 120, allArmyMorale: 6 } },
      ],
    },
  };

  // Quotes for the title / loading screen
  const QUOTES = [
    '“To the strongest.” — attributed to Alexander on his deathbed',
    '“I have fought many battles, but no battle has ever been won by fleeing.” — Eumenes',
    '“The empire is a great corpse, and the Successors are its wolves.”',
    '“Fortune favors the bold — but she keeps a ledger.” — Ptolemy',
  ];

  // Export
  const DG = root.DG = root.DG || {};
  DG.DATA = {
    VIEW, P, poly, PROVINCE_LAND, DECOR_LAND, LAND_RAW: { BALKANS, ASIA, EGYPT, CYRENE, CRETE, RHODES, CYPRUS },
    FACTIONS, FACTION_ORDER, NEUTRAL, PROVINCES, PROVINCE_MAP, GENERALS, START_ARMIES, TERRAIN,
    IMPERIAL_CAPITALS, HEGEMONY_PROVINCES, HEGEMONY_CAPITALS, CAMPAIGN_TURNS, SEASONS, START_YEAR,
    FLAVOR, EVENTS, TURNING_POINTS, QUOTES,
  };
})(typeof window !== 'undefined' ? window : globalThis);
