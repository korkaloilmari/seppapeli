// Sepän paja - pelin data: materiaalit, esineet, toiveet, asiakkaat, päivitykset, repliikit.
(() => {
  const S = window.S = window.S || {};
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  // ---------------------------------------------------------------------------
  // MATERIAALIT
  // Lämpöarvot 0..1-asteikolla. heat = takomisikkuna, burn = palamisraja,
  // cool = jäähtyminen /s ilmassa, quench = ihanteellinen sammutuslämpö ja upotusaika (s).
  // Lisäkentät (valinnaisia käyttää):
  //   heatRate   - kuumenemisnopeuden kerroin ahjossa (1 = rauta)
  //   hardenable - kuinka paljon karkaisu vaikuttaa lopputulokseen 0..1
  //   desc       - lyhyt kuvaus materiaalinvalintaan
  //   weld       - takohitsauslämpö 0..1 (n. burn - 0.08, vähintään heat.hi + 0.02;
  //                ahjon viive saa metallin ylittämään merkin, joten marginaali palamisrajaan)
  //   recipe     - null = tunnettu alusta; muuten { price, minRep, source, desc }
  //   extraStages - null tai lisävaiheet, jotka lisätään heti 'heat'in jälkeen (esim. ['fold'])
  // ---------------------------------------------------------------------------
  const MATERIALS = {
    iron: {
      id: 'iron', name: 'Rauta', elat: 'raudasta', cost: 3, minRep: 0,
      colors: ['#2b2b31', '#5d5e66', '#9a9ca6', '#c9cbd2'],
      heat: { lo: 0.55, hi: 0.78 },   // leveä, anteeksiantava ikkuna
      burn: 0.93,
      cool: 0.045,
      quench: { temp: 0.62, time: 2.2 },
      props: { weight: 1.0, hardness: 0.45, toughness: 0.65, beauty: 0.25 },
      value: 1.0,
      heatRate: 1.0, hardenable: 0.5,
      desc: 'Luotettava ja anteeksiantava. Hyvä aloittelijalle.',
      weld: 0.85, recipe: null, extraStages: null,
    },
    steel: {
      id: 'steel', name: 'Teräs', elat: 'teräksestä', cost: 7, minRep: 15,
      colors: ['#23272f', '#55606e', '#98a5b6', '#d6dee8'],
      heat: { lo: 0.68, hi: 0.82 },   // kuumempi ja kapeampi ikkuna
      burn: 0.91,
      cool: 0.062,                     // jäähtyy nopeasti
      quench: { temp: 0.72, time: 1.6 },  // lyhyt, tarkka upotus
      props: { weight: 0.95, hardness: 0.82, toughness: 0.75, beauty: 0.4 },
      value: 1.5,
      heatRate: 0.85, hardenable: 1.0,
      desc: 'Kova ja terävä, mutta vaativa. Karkaisu ratkaisee kaiken.',
      weld: 0.84, recipe: null, extraStages: null,
    },
    bronze: {
      id: 'bronze', name: 'Pronssi', elat: 'pronssista', cost: 6, minRep: 10,
      colors: ['#3a2312', '#7a4a22', '#b87b3a', '#e4b46c'],
      heat: { lo: 0.42, hi: 0.66 },   // matala ja leveä ikkuna
      burn: 0.82,
      cool: 0.035,                     // pysyy lämpimänä pitkään
      quench: { temp: 0.45, time: 3.0 },
      props: { weight: 1.1, hardness: 0.35, toughness: 0.55, beauty: 0.7 },
      value: 1.35,
      heatRate: 1.25, hardenable: 0.15,
      desc: 'Kaunis ja helppo kuumentaa, mutta pehmeä. Ei pidä terää.',
      weld: 0.74, recipe: null, extraStages: null,
    },
    silver: {
      id: 'silver', name: 'Hopea', elat: 'hopeasta', cost: 18, minRep: 45,
      colors: ['#3a3c45', '#7d818d', '#c5c9d3', '#f5f7fb'],
      heat: { lo: 0.40, hi: 0.54 },   // kapea ikkuna...
      burn: 0.60,                      // ...ja palamisraja aivan vieressä
      cool: 0.055,
      quench: { temp: 0.42, time: 2.6 },
      props: { weight: 1.3, hardness: 0.15, toughness: 0.35, beauty: 0.95 },
      value: 2.2,
      heatRate: 1.4, hardenable: 0.05,
      desc: 'Upea ja kallis. Pehmeä kuin voi ja palaa helposti.',
      weld: 0.57, recipe: null, extraStages: null,
    },

    // --- Seokset (reseptillä opittavat) ---
    damascus: {
      id: 'damascus', name: 'Damaskoteräs', elat: 'damaskoteräksestä', cost: 16, minRep: 50,
      colors: ['#1e2026', '#4b4f5a', '#8d93a0', '#d3d8e2'],
      heat: { lo: 0.66, hi: 0.82 },   // teräksen tapaan kuuma ikkuna
      burn: 0.92,
      cool: 0.058,
      quench: { temp: 0.70, time: 1.8 },
      props: { weight: 0.95, hardness: 0.88, toughness: 0.85, beauty: 0.85 },
      value: 2.4,
      heatRate: 0.85, hardenable: 0.95,
      desc: 'Kerroksista taivutettu teräs, jossa aaltokuvio. Kova, sitkeä ja kallis.',
      weld: 0.84, extraStages: ['fold'],
      recipe: { price: 480, minRep: 50, source: 'merchant',
        desc: 'Itäisten seppien salaisuus: tanko taivutetaan ja hitsataan yhä uudelleen, kunnes pinnassa lainehtii kuvio.' },
    },
    whitebronze: {
      id: 'whitebronze', name: 'Valkopronssi', elat: 'valkopronssista', cost: 9, minRep: 35,
      colors: ['#3b3527', '#86795a', '#cfc39c', '#f6efd8'],
      heat: { lo: 0.38, hi: 0.58 },   // matala ja melko leveä ikkuna
      burn: 0.74,
      cool: 0.04,
      quench: { temp: 0.42, time: 2.8 },
      props: { weight: 1.15, hardness: 0.3, toughness: 0.45, beauty: 0.85 },
      value: 1.8,
      heatRate: 1.3, hardenable: 0.1,
      desc: 'Tinalla vaalennettu pronssi. Kiiltää kuin hopea, mutta maksaa puolet.',
      weld: 0.66, extraStages: null,
      recipe: { price: 280, minRep: 35, source: 'merchant',
        desc: 'Pronssiin lisätään reilusti tinaa. Kaunis kuin hopea, mutta pehmeä ja helppo polttaa.' },
    },
    gold: {
      id: 'gold', name: 'Kulta', elat: 'kullasta', cost: 35, minRep: 60,
      colors: ['#5a3d0a', '#a87414', '#e8b62c', '#fff098'],
      heat: { lo: 0.34, hi: 0.44 },      // hyvin kapea takomisikkuna
      burn: 0.50,                         // sulaa/palaa heti jos ei varo
      cool: 0.068,                        // jäähtyy nopeasti
      quench: { temp: 0.36, time: 2.2 },
      props: { weight: 1.45, hardness: 0.12, toughness: 0.30, beauty: 1.0 },
      value: 3.2,
      heatRate: 1.55,                     // kuumenee erittäin nopeasti
      hardenable: 0.0,
      desc: 'Kuninkaallisen puhdasta kultaa. Kuumenee hetkessä ja sulaa varomattoman käsiin.',
      weld: 0.46,                         // 0.04 alle palamisrajan!
      extraStages: null,
      recipe: { price: 0, minRep: 60, source: 'king',
        desc: 'Kuninkaan hovista opittu kullantaonnan taito.' },
    },
  };

  // Kahvamateriaalit (Laajennus 6: hilt-vaihe)
  const HILT_MATERIALS = [
    { id: 'oak',     name: 'Tammi',          cost: 0,  colors: ['#4a2e14', '#7a4e26', '#a8723c'], beauty: 0.45, durability: 0.85, desc: 'Vahva ja luotettava tammivarsi (ilmainen).' },
    { id: 'leather', name: 'Nahkakääre',     cost: 6,  colors: ['#3a1d14', '#6b3622', '#9a5436'], beauty: 0.72, durability: 0.78, desc: 'Pitävä ja tyylikäs nahkakääre (+kauneus).' },
    { id: 'bone',    name: 'Luu & messinki', cost: 14, colors: ['#8a806e', '#cfc4aa', '#f2ead8'], beauty: 0.96, durability: 0.70, desc: 'Hienostunut luukahva messinkirenkain (huippukauneus).' },
  ];

  // ---------------------------------------------------------------------------
  // ESINEET
  // shape: '#' = metallia, '.' = tyhjää. Kaikki rivit saman pituisia.
  // edge (lisäkenttä): leikkaava terä tai null.
  //   Muoto: taulukko [x, y]-pisteitä (sarake, rivi) shape-ruudukossa. Jokainen piste on
  //   '#'-ruutu. Pisteet ovat JÄRJESTYKSESSÄ pitkin terää, joten niitä voi käyttää
  //   polkuna hionnassa (alusta loppuun).
  //   - kirves: terän reunan oikeanpuoleisin ruutu jokaiselta riviltä ylhäältä alas
  //   - miekka: terän yläreuna väistimestä kärkeen, sitten alareuna kärjestä takaisin
  //     väistimeen (kärki mukana kerran)
  // time: perustyöaika SEKUNTEINA todellista aikaa (käytetään wishScore 'fast' -kaavassa
  //   suoraan result.timeSpentin kanssa).
  // group:    'arki' | 'ase' | 'varuste' | 'koriste'
  // recipe:   null = tunnettu alusta; muuten { price, minRep, source: 'shop'|'merchant'|'blueprint', desc }
  // stages:   null = vanha ketju (heat, hammer, shape, quench [+ grind]); muuten täsmällinen
  //           ketju ilman materiaalivaihetta (ks. stagesFor)
  // masterOf: null tai vanhan esineen id, jonka mestariversio tämä on
  // ---------------------------------------------------------------------------
  const SHAPE_NAILS = [
    '#####..#####..#####',
    '#####..#####..#####',
    '.###....###....###.',
    '.###....###....###.',
    '.###....###....###.',
    '.###....###....###.',
    '.###....###....###.',
    '.###....###....###.',
    '.###....###....###.',
    '.###....###....###.',
    '..#......#......#..',
    '..#......#......#..',
  ];
  const SHAPE_HORSESHOE = [
    '####............####',
    '####............####',
    '####............####',
    '####............####',
    '####............####',
    '####............####',
    '####............####',
    '#####..........#####',
    '.####..........####.',
    '.#####........#####.',
    '..######....######..',
    '..################..',
    '...##############...',
    '.....##########.....',
  ];
  const SHAPE_AXE = [
    '................###.',
    '..............######',
    '.##..........#######',
    '####........########',
    '####.......#########',
    '####################',
    '####################',
    '####################',
    '####################',
    '####.......#########',
    '####........########',
    '.##..........#######',
    '..............######',
    '................###.',
  ];
  const SHAPE_SWORD = [
    '.........###............................',
    '.........###............................',
    '.##......##########################.....',
    '######################################..',
    '########################################',
    '######################################..',
    '.##......##########################.....',
    '.........###............................',
    '.........###............................',
  ];

  // --- Laajennuksen esineet (reseptillä opittavat) ---
  // Kypärän, rengaspanssarin ja turnauskypärän ketjussa ei ole muotoiluvaihetta, mutta
  // shape tarvitaan silti piirtoon ja varakäyttöön.
  const SHAPE_SHOVEL = [
    '.......##.......',
    '.......##.......',
    '......####......',
    '.##############.',
    '################',
    '################',
    '################',
    '################',
    '################',
    '.##############.',
    '.##############.',
    '..############..',
    '...##########...',
    '.....######.....',
  ];
  const SHAPE_SICKLE = [
    '........#######.......',
    '.....############.....',
    '...#####.......#####..',
    '..####............###.',
    '.###...............##.',
    '.###................#.',
    '###...................',
    '###...................',
    '###...................',
    '.###..................',
    '.####.................',
    '..#####...............',
    '...##############.....',
    '.....############.....',
  ];
  const SHAPE_KEY = [
    '..####....................',
    '.######...................',
    '##....##..................',
    '##....####################',
    '##....####################',
    '##....##...........##.##..',
    '.######............##.##..',
    '..####.............#####..',
  ];
  const SHAPE_DAGGER = [
    '......##..................',
    '......##.##############...',
    '.##...##################..',
    '##########################',
    '.##...##################..',
    '......##.##############...',
    '......##..................',
  ];
  const SHAPE_SPEAR = [
    '................#####.........',
    '..............##########......',
    '###.........##############....',
    '############################..',
    '##############################',
    '############################..',
    '###.........##############....',
    '..............##########......',
    '................#####.........',
  ];
  const SHAPE_MACE = [
    '........###........',
    '...##...###...##...',
    '..####..###..####..',
    '....###########....',
    '.....#########.....',
    '###################',
    '###################',
    '###################',
    '.....#########.....',
    '....###########....',
    '..####.#####.####..',
    '...##..#####..##...',
    '.......#####.......',
    '.......#####.......',
  ];
  const SHAPE_CANDLE = [
    '.......##.......',
    '.......##.......',
    '..############..',
    '...##########...',
    '......####......',
    '.......##.......',
    '......####......',
    '.......##.......',
    '.......##.......',
    '.......##.......',
    '......####......',
    '....########....',
    '..###..##..###..',
    '.##..........##.',
  ];
  const SHAPE_HINGE = [
    '###.................###.......',
    '###................##.##......',
    '###...................####....',
    '############################..',
    '########.######.##############',
    '############################..',
    '###...................####....',
    '###................##.##......',
    '###.................###.......',
  ];
  const SHAPE_HELMET = [
    '........########........',
    '.....##############.....',
    '...##################...',
    '..####################..',
    '.######################.',
    '.######################.',
    '########################',
    '########################',
    '########################',
    '########################',
    '########################',
    '########################',
    '.###..............######',
    '.###................####',
  ];
  const SHAPE_MAIL = [
    '....#####......#####....',
    '..########....########..',
    '.######################.',
    '########################',
    '########################',
    '########################',
    '#####.############.#####',
    '#####.############.#####',
    '.###..############..###.',
    '......############......',
    '......############......',
    '......############......',
    '.....##############.....',
    '.....##.##.##.##.##.....',
  ];
  const SHAPE_SPURS = [
    '###.......................',
    '#####.....................',
    '..#####...................',
    '....#####..........#..#..#',
    '......######........#.#.#.',
    '........##########...###..',
    '...........###############',
    '........##########...###..',
    '......######........#.#.#.',
    '....#####..........#..#..#',
    '..#####...................',
    '#####.....................',
    '###.......................',
  ];
  const SHAPE_RING = [
    '.....####.....',
    '....######....',
    '....######....',
    '...########...',
    '..##########..',
    '..###....###..',
    '.###......###.',
    '.###......###.',
    '.###......###.',
    '.###......###.',
    '.###......###.',
    '..####..####..',
    '...########...',
    '....######....',
  ];
  const SHAPE_WARAXE = [
    '.....................####.',
    '...................#######',
    '..................########',
    '....#####.......##########',
    '....#####......###########',
    '..########################',
    '##########################',
    '##########################',
    '..########################',
    '....#####....#############',
    '....#####....#############',
    '..............############',
    '...............##########.',
    '.................######...',
  ];
  const SHAPE_KNIGHTSWORD = [
    '.........####...........................',
    '..........##............................',
    '..........##............................',
    '.##.......##.###################........',
    '#####################################...',
    '########################################',
    '#####################################...',
    '.##.......##.###################........',
    '..........##............................',
    '..........##............................',
    '.........####...........................',
  ];
  const SHAPE_TOURNEYHELM = [
    '....##############....',
    '..##################..',
    '.####################.',
    '######################',
    '######################',
    '......################',
    '######################',
    '######################',
    '###.#.#.##############',
    '######################',
    '###.#.#.##############',
    '######################',
    '.#####################',
    '..###################.',
  ];
  const SHAPE_CROWN = [
    '.............##.............',
    '............####............',
    '.......##....##....##.......',
    '......####..####..####......',
    '.##....##...####...##....##.',
    '####..####..####..####..####',
    '.###..####.######.####..###.',
    '.##########################.',
    '.##########################.',
    '..########################..',
    '..########################..',
    '..########################..',
  ];

  // --- Laajennus 5: kampanjan erikoisesineet ---
  const SHAPE_COURIER_SHOE = [
    '###........###',
    '###........###',
    '###........###',
    '###........###',
    '###........###',
    '.###......###.',
    '.####....####.',
    '..##########..',
    '...########...',
    '....######....',
  ];
  const SHAPE_LANCE_TIP = [
    '.......####...................',
    '......#########...............',
    '###..###############..........',
    '##########################....',
    '##############################',
    '##########################....',
    '###..###############..........',
    '......#########...............',
    '.......####...................',
  ];
  const SHAPE_CHALICE = [
    '.##############.',
    '################',
    '################',
    '.##############.',
    '..############..',
    '....########....',
    '......####......',
    '.....######.....',
    '......####......',
    '.....######.....',
    '...##########...',
    '.##############.',
  ];
  const SHAPE_MARSHAL_BLADE = [
    '.......####.........................',
    '........###.........................',
    '.###....#########################...',
    '##################################..',
    '####################################',
    '##################################..',
    '.###....#########################...',
    '........###.........................',
    '.......####.........................',
  ];

  // --- Laajennus 8: valettavat esineet ---
  const SHAPE_CAULDRON = [
    '..##############..',
    '##################',
    '##.############.##',
    '.################.',
    '.################.',
    '.################.',
    '.################.',
    '..##############..',
    '...############...',
    '....##########....',
    '...###..##..###...',
    '..##....##....##..',
  ];
  const SHAPE_BELL = [
    '......####......',
    '.....##..##.....',
    '.....######.....',
    '....########....',
    '...##########...',
    '...##########...',
    '...##########...',
    '..############..',
    '..############..',
    '.##############.',
    '################',
    '......####......',
  ];
  const SHAPE_MEDALLION = [
    '....####....',
    '...##..##...',
    '....####....',
    '...######...',
    '..########..',
    '.##########.',
    '############',
    '############',
    '.##########.',
    '..########..',
    '...######...',
    '....####....',
  ];
  const SHAPE_CANDELABRA = [
    '..........##..........',
    '..##.....####.....##..',
    '.####....####....####.',
    '..##......##......##..',
    '..##......##......##..',
    '..###.....##.....###..',
    '...################...',
    '....##############....',
    '.........####.........',
    '..........##..........',
    '.......########.......',
    '.....############.....',
  ];

  // Terän laskenta pohjakuviosta (ajetaan kerran latauksessa, ei riippuvuuksia).
  function rightEdge(shape) {
    const out = [];
    shape.forEach((row, y) => {
      const x = row.lastIndexOf('#');
      if (x >= 0) out.push([x, y]);
    });
    return out;
  }
  function bladeEdges(shape, x0) {
    const top = [], bot = [];
    const w = shape[0].length;
    for (let x = x0; x < w; x++) {
      let t = -1, b = -1;
      for (let y = 0; y < shape.length; y++) {
        if (shape[y][x] === '#') { if (t < 0) t = y; b = y; }
      }
      if (t < 0) continue;
      top.push([x, t]);
      if (b !== t) bot.push([x, b]);
    }
    return top.concat(bot.reverse());
  }

  const ITEMS = {
    nails: {
      id: 'nails', name: 'Naulat', part: 'nauloja', gen: 'naulojen',
      basePrice: 8, minRep: 0,
      units: { min: 1, max: 2, ideal: 1 }, hits: 6, grind: false, time: 60,
      shape: SHAPE_NAILS, edge: null,
      wishes: ['durable', 'fast'],
      group: 'arki', recipe: null, stages: null, masterOf: null,
    },
    horseshoe: {
      id: 'horseshoe', name: 'Hevosenkenkä', part: 'hevosenkengän', gen: 'hevosenkengän',
      basePrice: 16, minRep: 0,
      units: { min: 1, max: 3, ideal: 2 }, hits: 10, grind: false, time: 90,
      shape: SHAPE_HORSESHOE, edge: null,
      wishes: ['durable', 'light', 'fast'],
      group: 'arki', recipe: null, stages: null, masterOf: null,
    },
    axe: {
      id: 'axe', name: 'Kirves', part: 'kirveen', gen: 'kirveen',
      basePrice: 34, minRep: 8,
      units: { min: 2, max: 4, ideal: 3 }, hits: 14, grind: true, time: 145,
      shape: SHAPE_AXE, edge: rightEdge(SHAPE_AXE),
      wishes: ['sharp', 'durable', 'light', 'beautiful', 'fast'],
      group: 'arki', recipe: null, stages: ['heat', 'hammer', 'shape', 'quench', 'grind', 'hilt'], masterOf: null,
    },
    sword: {
      id: 'sword', name: 'Miekka', part: 'miekan', gen: 'miekan',
      basePrice: 75, minRep: 25,
      units: { min: 3, max: 6, ideal: 4 }, hits: 20, grind: true, time: 195,
      shape: SHAPE_SWORD, edge: bladeEdges(SHAPE_SWORD, 12),
      wishes: ['sharp', 'light', 'beautiful', 'durable', 'fast'],
      group: 'ase', recipe: null, stages: ['heat', 'hammer', 'shape', 'quench', 'grind', 'hilt'], masterOf: null,
    },

    // --- Arkiset työkalut ---
    shovel: {
      id: 'shovel', name: 'Lapion terä', part: 'lapion terän', gen: 'lapion terän',
      basePrice: 18, minRep: 0,
      units: { min: 2, max: 3, ideal: 2 }, hits: 10, grind: false, time: 110,
      shape: SHAPE_SHOVEL, edge: null,
      wishes: ['durable', 'light', 'fast'],
      group: 'arki', stages: ['heat', 'hammer', 'shape', 'quench', 'hilt'], masterOf: null,
      recipe: { price: 50, minRep: 0, source: 'shop',
        desc: 'Leveä terä ojiin ja kasvimaalle. Helppo työ, jota kysytään joka kylässä.' },
    },
    sickle: {
      id: 'sickle', name: 'Sirppi', part: 'sirpin', gen: 'sirpin',
      basePrice: 26, minRep: 5,
      units: { min: 1, max: 3, ideal: 2 }, hits: 10, grind: true, time: 135,
      shape: SHAPE_SICKLE,
      // sisäkaaren terä kärjestä kantaan
      edge: [[20, 5], [19, 4], [18, 3], [17, 2], [16, 2], [15, 2], [14, 1], [13, 1], [12, 1], [11, 1],
        [10, 1], [9, 1], [8, 1], [7, 2], [6, 2], [5, 3], [4, 3], [3, 4], [3, 5], [2, 6], [2, 7], [2, 8],
        [3, 9], [4, 10], [5, 11], [6, 11], [7, 12], [8, 12], [9, 12], [10, 12], [11, 12]],
      wishes: ['sharp', 'light', 'durable', 'fast'],
      group: 'arki', stages: ['heat', 'hammer', 'shape', 'quench', 'grind', 'hilt'], masterOf: null,
      recipe: { price: 75, minRep: 5, source: 'shop',
        desc: 'Kaareva terä viljan leikkuuseen. Sisäkaaren hionta vaatii tarkkuutta.' },
    },
    key: {
      id: 'key', name: 'Avain', part: 'avaimen', gen: 'avaimen',
      basePrice: 22, minRep: 10,
      units: { min: 1, max: 2, ideal: 1 }, hits: 6, grind: false, time: 100,
      shape: SHAPE_KEY, edge: null,
      wishes: ['beautiful', 'durable', 'fast'],
      group: 'arki', stages: ['heat', 'hammer', 'shape', 'engrave'], masterOf: null,
      recipe: { price: 90, minRep: 10, source: 'shop',
        desc: 'Arkun tai oven avain. Pieni työ, mutta kaiverrettu kahva ilahduttaa.' },
    },
    cauldron: {
      id: 'cauldron', name: 'Valurautapata', part: 'valurautapadan', gen: 'valurautapadan',
      basePrice: 48, minRep: 12,
      units: { min: 3, max: 5, ideal: 4 }, hits: 10, grind: false, time: 125,
      shape: SHAPE_CAULDRON, edge: null,
      wishes: ['durable', 'light'],
      group: 'arki', stages: ['heat', 'cast', 'rivet'], masterOf: null,
      recipe: { price: 85, minRep: 12, source: 'shop',
        desc: 'Kestävä kolmijalkainen valurautapata keittotulelle.' },
    },

    // --- Aseet ---
    dagger: {
      id: 'dagger', name: 'Tikari', part: 'tikarin', gen: 'tikarin',
      basePrice: 42, minRep: 15,
      units: { min: 1, max: 3, ideal: 2 }, hits: 12, grind: true, time: 140,
      shape: SHAPE_DAGGER, edge: bladeEdges(SHAPE_DAGGER, 9),
      wishes: ['sharp', 'light', 'beautiful', 'fast'],
      group: 'ase', stages: ['heat', 'hammer', 'shape', 'quench', 'grind', 'hilt'], masterOf: null,
      recipe: { price: 130, minRep: 15, source: 'shop',
        desc: 'Lyhyt kaksiteräinen ase vyölle. Kauppiaat ja vartijat haluavat sellaisen.' },
    },
    spear: {
      id: 'spear', name: 'Keihäänkärki', part: 'keihäänkärjen', gen: 'keihäänkärjen',
      basePrice: 52, minRep: 20,
      units: { min: 2, max: 3, ideal: 2 }, hits: 12, grind: true, time: 160,
      shape: SHAPE_SPEAR, edge: bladeEdges(SHAPE_SPEAR, 12),
      wishes: ['sharp', 'durable', 'light', 'fast'],
      group: 'ase', stages: ['heat', 'hammer', 'weld', 'shape', 'quench', 'grind'], masterOf: null,
      recipe: { price: 160, minRep: 20, source: 'shop',
        desc: 'Lehtimäinen kärki, jonka putki takohitsataan varren ympärille sopivaksi.' },
    },
    mace: {
      id: 'mace', name: 'Nuijan pää', part: 'nuijan pään', gen: 'nuijan pään',
      basePrice: 64, minRep: 30,
      units: { min: 3, max: 5, ideal: 4 }, hits: 18, grind: false, time: 175,
      shape: SHAPE_MACE, edge: null,
      wishes: ['durable', 'beautiful', 'fast'],
      group: 'ase', stages: ['heat', 'hammer', 'shape', 'weld', 'quench', 'hilt'], masterOf: null,
      recipe: { price: 210, minRep: 30, source: 'shop',
        desc: 'Laipallinen nuijan pää. Laipat takohitsataan runkoon, ja kypärät rytisevät.' },
    },

    // --- Koriste-esineet ---
    candle: {
      id: 'candle', name: 'Kynttilänjalka', part: 'kynttilänjalan', gen: 'kynttilänjalan',
      basePrice: 40, minRep: 20,
      units: { min: 1, max: 3, ideal: 2 }, hits: 8, grind: false, time: 125,
      shape: SHAPE_CANDLE, edge: null,
      wishes: ['beautiful', 'light', 'fast'],
      group: 'koriste', stages: ['heat', 'cast', 'engrave'], masterOf: null,
      recipe: { price: 120, minRep: 20, source: 'shop',
        desc: 'Kolmijalkainen jalka pöydälle tai alttarille. Kaunis metalli maksaa itsensä takaisin.' },
    },
    hinge: {
      id: 'hinge', name: 'Koristeltu sarana', part: 'koristellun saranan', gen: 'koristellun saranan',
      basePrice: 50, minRep: 25,
      units: { min: 1, max: 2, ideal: 1 }, hits: 8, grind: false, time: 150,
      shape: SHAPE_HINGE, edge: null,
      wishes: ['beautiful', 'durable', 'fast'],
      group: 'koriste', stages: ['heat', 'hammer', 'shape', 'rivet', 'engrave'], masterOf: null,
      recipe: { price: 150, minRep: 25, source: 'blueprint',
        desc: 'Liljapäinen saranaraudoitus kirkon tai kartanon oveen. Opitaan asiakkaan piirustuksesta.' },
    },
    medallion: {
      id: 'medallion', name: 'Riipus', part: 'riipuksen', gen: 'riipuksen',
      basePrice: 70, minRep: 20,
      units: { min: 1, max: 2, ideal: 1 }, hits: 8, grind: false, time: 130,
      shape: SHAPE_MEDALLION, edge: null,
      wishes: ['beautiful', 'light'],
      group: 'koriste', stages: ['heat', 'cast', 'engrave', 'polish'], masterOf: null,
      recipe: { price: 110, minRep: 20, source: 'blueprint',
        desc: 'Hienostunut valettu ja kaiverrettu kaulariipus.' },
    },
    bell: {
      id: 'bell', name: 'Pronssikello', part: 'pronssikellon', gen: 'pronssikellon',
      basePrice: 85, minRep: 25,
      units: { min: 2, max: 4, ideal: 3 }, hits: 10, grind: false, time: 165,
      shape: SHAPE_BELL, edge: null,
      wishes: ['beautiful', 'durable'],
      group: 'koriste', stages: ['heat', 'cast', 'engrave', 'polish'], masterOf: null,
      recipe: { price: 140, minRep: 25, source: 'shop',
        desc: 'Kirkasääninen valettu kello kylän torniin tai kartanoon.' },
    },
    ring: {
      id: 'ring', name: 'Sormus', part: 'sormuksen', gen: 'sormuksen',
      basePrice: 50, minRep: 50,   // 1 harkko + 3 vaihetta: 60 oli ~2x miekan tuotto/min
      units: { min: 1, max: 1, ideal: 1 }, hits: 4, grind: false, time: 100,
      shape: SHAPE_RING, edge: null,
      wishes: ['beautiful', 'light', 'fast'],
      group: 'koriste', stages: ['heat', 'cast', 'engrave'], masterOf: null,
      recipe: { price: 220, minRep: 50, source: 'blueprint',
        desc: 'Sinettisormus hienolle sormelle. Pieni, mutta kaiverrus näkyy kauas. Opitaan piirustuksesta.' },
    },

    // --- Varusteet ---
    helmet: {
      id: 'helmet', name: 'Kypärä', part: 'kypärän', gen: 'kypärän',
      basePrice: 85, minRep: 35,
      units: { min: 3, max: 5, ideal: 4 }, hits: 14, grind: false, time: 168,
      shape: SHAPE_HELMET, edge: null,
      wishes: ['durable', 'light', 'beautiful', 'fast'],
      group: 'varuste', stages: ['heat', 'dish', 'rivet', 'quench', 'polish'], masterOf: null,
      recipe: { price: 260, minRep: 35, source: 'shop',
        desc: 'Nenäsuojainen kupukypärä. Levy taotaan kuvuksi ja reunavanne niitataan kiinni.' },
    },
    mail: {
      id: 'mail', name: 'Rengaspanssari', part: 'rengaspanssarin', gen: 'rengaspanssarin',
      basePrice: 100, minRep: 40,
      units: { min: 4, max: 6, ideal: 5 }, hits: 16, grind: false, time: 150,
      shape: SHAPE_MAIL, edge: null,
      wishes: ['durable', 'light', 'fast'],
      group: 'varuste', stages: ['heat', 'hammer', 'rivet'], masterOf: null,
      recipe: { price: 300, minRep: 40, source: 'shop',
        desc: 'Tuhansia renkaita, joista jokainen pujotetaan neljään naapuriin ja niitataan. Kärsivällisyyttä.' },
    },
    spurs: {
      id: 'spurs', name: 'Kannukset', part: 'kannukset', gen: 'kannusten',
      basePrice: 68, minRep: 45,
      units: { min: 1, max: 3, ideal: 2 }, hits: 10, grind: false, time: 153,
      shape: SHAPE_SPURS, edge: null,
      wishes: ['beautiful', 'light', 'durable', 'fast'],
      group: 'varuste', stages: ['heat', 'hammer', 'shape', 'engrave', 'polish'], masterOf: null,
      recipe: { price: 200, minRep: 45, source: 'blueprint',
        desc: 'Ratsastajan kannukset tähtipyörällä. Ritarit ovat niistä tarkkoja. Opitaan piirustuksesta.' },
    },

    // --- Mestariversiot ---
    waraxe: {
      id: 'waraxe', name: 'Sotakirves', part: 'sotakirveen', gen: 'sotakirveen',
      basePrice: 72, minRep: 40,
      units: { min: 3, max: 5, ideal: 4 }, hits: 22, grind: true, time: 245,
      shape: SHAPE_WARAXE, edge: rightEdge(SHAPE_WARAXE),
      wishes: ['sharp', 'durable', 'beautiful', 'light', 'fast'],
      group: 'ase', stages: ['heat', 'hammer', 'weld', 'shape', 'quench', 'grind', 'hilt'], masterOf: 'axe',
      recipe: { price: 340, minRep: 40, source: 'merchant',
        desc: 'Partainen sotakirves takapiikillä. Teräksinen terä hitsataan rautaiseen runkoon.' },
    },
    knightsword: {
      id: 'knightsword', name: 'Ritarin miekka', part: 'ritarin miekan', gen: 'ritarin miekan',
      basePrice: 155, minRep: 55,
      units: { min: 4, max: 6, ideal: 5 }, hits: 28, grind: true, time: 300,
      shape: SHAPE_KNIGHTSWORD, edge: bladeEdges(SHAPE_KNIGHTSWORD, 13),
      wishes: ['sharp', 'beautiful', 'light', 'durable', 'fast'],
      group: 'ase', stages: ['heat', 'hammer', 'shape', 'quench', 'grind', 'engrave', 'polish', 'hilt'], masterOf: 'sword',
      recipe: { price: 520, minRep: 55, source: 'merchant',
        desc: 'Pitkä, tasapainoinen terä ja leveä väistin. Kaiverrus kertoo, kenen miekka on.' },
    },
    tourneyhelm: {
      id: 'tourneyhelm', name: 'Turnauskypärä', part: 'turnauskypärän', gen: 'turnauskypärän',
      basePrice: 175, minRep: 65,
      units: { min: 4, max: 6, ideal: 5 }, hits: 20, grind: false, time: 248,
      shape: SHAPE_TOURNEYHELM, edge: null,
      wishes: ['durable', 'beautiful', 'light', 'fast'],
      group: 'varuste', stages: ['heat', 'dish', 'rivet', 'quench', 'engrave', 'polish'], masterOf: 'helmet',
      recipe: { price: 600, minRep: 65, source: 'merchant',
        desc: 'Umpinainen ruukkukypärä silmärakoineen. Turnauksissa ei katsota hintaa, vaan kiiltoa.' },
    },
    candelabra: {
      id: 'candelabra', name: 'Kynttiläkruunu', part: 'kynttiläkruunun', gen: 'kynttiläkruunun',
      basePrice: 175, minRep: 55,
      units: { min: 3, max: 5, ideal: 4 }, hits: 14, grind: false, time: 210,
      shape: SHAPE_CANDELABRA, edge: null,
      wishes: ['beautiful', 'durable'],
      group: 'koriste', stages: ['heat', 'cast', 'engrave', 'polish'], masterOf: 'candle',
      recipe: { price: 420, minRep: 55, source: 'merchant',
        desc: 'Kolmihaarainen mestaritason valettu kynttiläkruunu juhlasaleihin.' },
    },

    // --- Kuninkaan haaste ---
    crown: {
      id: 'crown', name: 'Kuninkaan kruunu', part: 'kuninkaan kruunun', gen: 'kuninkaan kruunun',
      group: 'koriste', basePrice: 300, minRep: 999,
      units: { min: 4, max: 4, ideal: 4 },
      hits: 24, grind: false, time: 360,
      shape: SHAPE_CROWN,
      edge: null,
      wishes: ['beautiful', 'durable'],
      stages: ['heat', 'hammer', 'weld', 'shape', 'engrave', 'gemset'],
      masterOf: null,
      royalOnly: true,
      recipe: { price: 0, minRep: 999, source: 'king',
        desc: 'Kuninkaan jalokivin koristeltu kultakruunu.' },
    },

    // --- Laajennus 5: kampanjan erikoisesineet (vain erikoishahmoille) ---
    courierShoe: {
      id: 'courierShoe', name: 'Kilpakenkä', part: 'kilpakengän', gen: 'kilpakengän',
      group: 'arki', basePrice: 45, minRep: 999,
      units: { min: 2, max: 2, ideal: 2 }, hits: 8, grind: false, time: 75,
      shape: SHAPE_COURIER_SHOE, edge: null,
      wishes: ['fast', 'light'],
      stages: ['heat', 'hammer', 'shape', 'quench'],
      recipe: null, masterOf: null, specialOnly: true,
    },
    lanceTip: {
      id: 'lanceTip', name: 'Turnajaispeitsi', part: 'turnajaispeitsen', gen: 'turnajaispeitsen',
      group: 'ase', basePrice: 110, minRep: 999,
      units: { min: 3, max: 3, ideal: 3 }, hits: 14, grind: true, time: 140,
      shape: SHAPE_LANCE_TIP, edge: bladeEdges(SHAPE_LANCE_TIP, 7),
      wishes: ['sharp', 'durable'],
      stages: ['heat', 'hammer', 'shape', 'quench', 'grind'],
      recipe: null, masterOf: null, specialOnly: true,
    },
    chalice: {
      id: 'chalice', name: 'Alttarimalja', part: 'alttarimaljan', gen: 'alttarimaljan',
      group: 'koriste', basePrice: 160, minRep: 999,
      units: { min: 3, max: 3, ideal: 3 }, hits: 12, grind: false, time: 180,
      shape: SHAPE_CHALICE, edge: null,
      wishes: ['beautiful'],
      stages: ['heat', 'dish', 'shape', 'engrave'],
      recipe: null, masterOf: null, specialOnly: true,
    },
    marshalBlade: {
      id: 'marshalBlade', name: 'Hovimarsalkan miekka', part: 'hovimarsalkan miekan', gen: 'hovimarsalkan miekan',
      group: 'ase', basePrice: 240, minRep: 999,
      units: { min: 4, max: 4, ideal: 4 }, hits: 20, grind: true, time: 310,
      shape: SHAPE_MARSHAL_BLADE, edge: bladeEdges(SHAPE_MARSHAL_BLADE, 11),
      wishes: ['sharp', 'beautiful'],
      stages: ['heat', 'weld', 'shape', 'quench', 'grind', 'engrave', 'polish', 'hilt'],
      recipe: null, masterOf: null, specialOnly: true,
    },
  };

  // ---------------------------------------------------------------------------
  // TOIVEET  (desc = lisäkenttä tilauskorttiin)
  // ---------------------------------------------------------------------------
  const WISHES = {
    light:     { id: 'light',     label: 'Kevyt',    attr: 'weight',     want: 'low',  desc: 'Vähän metallia, kevyt materiaali' },
    sharp:     { id: 'sharp',     label: 'Terävä',   attr: 'sharpness',  want: 'high', desc: 'Hyvä karkaisu ja huolellinen hionta' },
    durable:   { id: 'durable',   label: 'Kestävä',  attr: 'durability', want: 'high', desc: 'Huolellinen vasarointi, ei halkeamia' },
    beautiful: { id: 'beautiful', label: 'Kaunis',   attr: 'beauty',     want: 'high', desc: 'Tarkka muoto, kiilto, kaunis metalli' },
    fast:      { id: 'fast',      label: 'Nopeasti', attr: null,         want: 'time', desc: 'Asiakkaalla on kiire' },
  };

  function wishScore(wishId, result, item) {
    const w = WISHES[wishId];
    if (!w || !result) return 1;
    if (w.want === 'time') {
      let it = item;
      if (typeof it === 'string') it = ITEMS[it];
      if (!it) it = ITEMS[result.item];
      const base = it && it.time ? it.time : 90;
      return clamp(1.5 - (result.timeSpent || 0) / (base * 1.2), 0, 1);
    }
    const v = result.attrs && typeof result.attrs[w.attr] === 'number' ? result.attrs[w.attr] : 50;
    if (w.want === 'high') return clamp((v - 40) / 50, 0, 1);
    if (w.want === 'low') return clamp((60 - v) / 50, 0, 1);
    return 1;
  }

  // ---------------------------------------------------------------------------
  // ASIAKKAAT (mainevaatimuksen mukaisessa järjestyksessä)
  // Lisäkentät (valinnaisia): mats = materiaalit joita tyyppi todennäköisimmin vaatii
  //   (matChance-tilanteessa), favWishes = tyypin suosimat toiveet.
  // blueprintChance = todennäköisyys, että asiakas tuo piirustuksen tuntemattomasta esineestä.
  // ---------------------------------------------------------------------------
  const CUSTOMERS = [
    { id: 'villager', name: 'Kyläläinen', minRep: 0, items: ['nails', 'horseshoe', 'shovel', 'sickle', 'key'],
      budget: 1.0, patience: 1.0, toughness: 0.25, wishChance: 0.2, matChance: 0.05, repairChance: 0.25,
      blueprintChance: 0.06,
      names: ['Matti', 'Liisa', 'Pekka', 'Kaisa', 'Heikki', 'Anni', 'Juho', 'Elina', 'Olli', 'Marketta', 'Simo', 'Aino'],
      style: 'peasant', mats: ['iron'], favWishes: ['durable', 'fast'] },
    { id: 'farmer', name: 'Talollinen', minRep: 5, items: ['nails', 'horseshoe', 'axe', 'shovel', 'sickle', 'candle', 'cauldron'],
      budget: 1.1, patience: 0.95, toughness: 0.45, wishChance: 0.35, matChance: 0.1, repairChance: 0.3,
      blueprintChance: 0.08,
      names: ['Antti', 'Riitta', 'Jaakko', 'Maija', 'Tuomas', 'Kerttu', 'Lauri', 'Helka', 'Martti', 'Saara'],
      style: 'farmer', mats: ['iron', 'steel'], favWishes: ['durable', 'fast', 'sharp'] },
    { id: 'merchant', name: 'Kauppias', minRep: 15, items: ['nails', 'horseshoe', 'axe', 'sword', 'key', 'hinge', 'candle', 'ring', 'dagger', 'cauldron', 'bell', 'medallion'],
      budget: 1.3, patience: 0.8, toughness: 0.7, wishChance: 0.45, matChance: 0.35, repairChance: 0.15,
      blueprintChance: 0.15,
      names: ['Henrik', 'Margareta', 'Klaus', 'Agneta', 'Pietari', 'Brita', 'Hannu', 'Ulrika', 'Didrik', 'Gertrud'],
      style: 'merchant', mats: ['bronze', 'steel', 'silver', 'whitebronze'], favWishes: ['beautiful', 'fast', 'light'] },
    { id: 'guard', name: 'Vartija', minRep: 30, items: ['horseshoe', 'axe', 'sword', 'spear', 'mace', 'helmet', 'mail', 'dagger'],
      budget: 1.25, patience: 0.75, toughness: 0.45, wishChance: 0.5, matChance: 0.3, repairChance: 0.35,
      blueprintChance: 0.08,
      names: ['Erkki', 'Sigfrid', 'Mikko', 'Ragnar', 'Jussi', 'Eino', 'Sven', 'Kustaa'],
      style: 'guard', mats: ['steel', 'iron'], favWishes: ['durable', 'sharp'] },
    { id: 'knight', name: 'Ritari', minRep: 50, items: ['sword', 'axe', 'horseshoe', 'helmet', 'mail', 'spurs', 'knightsword', 'waraxe', 'tourneyhelm', 'medallion'],
      budget: 1.6, patience: 0.7, toughness: 0.35, wishChance: 0.65, matChance: 0.5, repairChance: 0.3,
      blueprintChance: 0.12,
      names: ['Herra Arvid', 'Herra Torkel', 'Herra Knut', 'Herra Sten', 'Herra Måns', 'Herra Bo', 'Herra Bengt'],
      style: 'knight', mats: ['steel', 'silver', 'damascus'], favWishes: ['sharp', 'durable', 'light'] },
    { id: 'noble', name: 'Aatelinen', minRep: 75, items: ['sword', 'axe', 'horseshoe', 'ring', 'spurs', 'knightsword', 'tourneyhelm', 'candle', 'bell', 'medallion', 'candelabra'],
      budget: 2.1, patience: 0.6, toughness: 0.3, wishChance: 0.8, matChance: 0.7, repairChance: 0.1,
      blueprintChance: 0.14,
      names: ['Kreivi Ulfsson', 'Kreivitär Elin', 'Vapaaherra Gyllen', 'Herttuatar Sofia', 'Paroni Leijona', 'Kreivi Hornsköld'],
      style: 'noble', mats: ['silver', 'bronze', 'steel', 'damascus', 'whitebronze'], favWishes: ['beautiful', 'light', 'sharp'] },
  ];

  // ---------------------------------------------------------------------------
  // PÄIVITYKSET  levels[0] = lähtötaso. val = kerroin. name = tason nimi (lisäkenttä).
  // ---------------------------------------------------------------------------
  const UPGRADES = {
    hammer: { name: 'Vasara', desc: 'Leveämpi ajoitusikkuna vasaroidessa', levels: [
      { cost: 0,   val: 1.0,  name: 'Kulunut vasara' },
      { cost: 40,  val: 1.2,  name: 'Tasapainotettu vasara' },
      { cost: 120, val: 1.4,  name: 'Mestarin vasara' },
      { cost: 320, val: 1.65, name: 'Kuninkaallinen vasara' } ] },
    bellows: { name: 'Palkeet', desc: 'Ahjo kuumenee nopeammin', levels: [
      { cost: 0,   val: 1.0,  name: 'Vuotavat palkeet' },
      { cost: 35,  val: 1.25, name: 'Paikatut palkeet' },
      { cost: 110, val: 1.5,  name: 'Nahkapalkeet' },
      { cost: 300, val: 1.8,  name: 'Kaksoispalkeet' } ] },
    anvil: { name: 'Alasin', desc: 'Muotoilu tarkempaa ja tehokkaampaa', levels: [
      { cost: 0,   val: 1.0,  name: 'Kivenmurikka' },
      { cost: 50,  val: 1.2,  name: 'Rauta-alasin' },
      { cost: 140, val: 1.4,  name: 'Sarvialasin' },
      { cost: 360, val: 1.6,  name: 'Mestarin alasin' } ] },
    quench: { name: 'Sammutusallas', desc: 'Leveämpi karkaisuikkuna', levels: [
      { cost: 0,   val: 1.0,  name: 'Vesisanko' },
      { cost: 45,  val: 1.25, name: 'Puusaavi' },
      { cost: 130, val: 1.5,  name: 'Tammisaavi' },
      { cost: 340, val: 1.75, name: 'Lähdevesiallas' } ] },
    grind: { name: 'Hiomakivi', desc: 'Hionta terävöittää nopeammin', levels: [
      { cost: 0,   val: 1.0,  name: 'Kovasin' },
      { cost: 55,  val: 1.25, name: 'Kammella pyörivä kivi' },
      { cost: 150, val: 1.55, name: 'Polkukivi' },
      { cost: 380, val: 1.9,  name: 'Vesirattaan kivi' } ] },

    // --- Laajennus 2 ---
    // tongs: metallin jäähtymisen jakaja (metalli jäähtyy cool / val)
    tongs: { name: 'Pihdit', desc: 'Parempi ote: metalli jäähtyy hitaammin', levels: [
      { cost: 0,   val: 1.0,  name: 'Kuluneet pihdit' },
      { cost: 45,  val: 1.25, name: 'Kaarileukapihdit' },
      { cost: 130, val: 1.5,  name: 'Sepän pihtisarja' },
      { cost: 330, val: 1.8,  name: 'Mestarin pihdit' } ] },
    // coal: hiilten hiipumisen kerroin (pienempi = hiilet pysyvät kuumina pidempään)
    coal: { name: 'Kivihiili', desc: 'Hiilet hiipuvat hitaammin ahjossa', levels: [
      { cost: 0,   val: 1.0,  name: 'Puuhiili' },
      { cost: 40,  val: 0.8,  name: 'Kuiva lehtipuuhiili' },
      { cost: 120, val: 0.65, name: 'Kivihiili' },
      { cost: 310, val: 0.5,  name: 'Koksi' } ] },
    // oil: taso 0 = ei öljyä (val 0); tasot 1-3 = öljy käytössä, val = öljyn ikkunan leveyskerroin
    oil: { name: 'Öljyallas', desc: 'Karkaisu öljyyn: leveämpi ikkuna, vähemmän halkeamia', levels: [
      { cost: 0,   val: 0,    name: 'Ei öljyä' },
      { cost: 90,  val: 1.0,  name: 'Talisaavi' },
      { cost: 200, val: 1.3,  name: 'Pellavaöljyallas' },
      { cost: 400, val: 1.6,  name: 'Lämmitetty öljyallas' } ] },
    // molds: muotoiluvaiheen aloitusaukkojen kerroin (pienempi = valmiimpi alku)
    molds: { name: 'Taontamuotit', desc: 'Valmiimpi aihio muotoilun alkuun', levels: [
      { cost: 0,   val: 1.0,  name: 'Ei muotteja' },
      { cost: 60,  val: 0.75, name: 'Tuurna ja pistimet' },
      { cost: 160, val: 0.55, name: 'Alasimen muottirauta' },
      { cost: 380, val: 0.4,  name: 'Mestarin muottisarja' } ] },
  };

  function upgradeVal(key) {
    const u = UPGRADES[key];
    if (!u) return 1;
    const st = S.state && S.state.upgrades;
    const lv = st && typeof st[key] === 'number' ? clamp(st[key] | 0, 0, u.levels.length - 1) : 0;
    return u.levels[lv].val;
  }

  // ---------------------------------------------------------------------------
  // MAINE
  // ---------------------------------------------------------------------------
  const REP_TIERS = [
    { min: 0,   name: 'Kylänseppä' },
    { min: 20,  name: 'Tunnettu seppä' },
    { min: 45,  name: 'Mestariseppä' },
    { min: 75,  name: 'Kuninkaan seppä' },
    { min: 100, name: 'Legendaarinen seppä' },
  ];

  function repTier(rep) {
    let t = REP_TIERS[0];
    for (const tier of REP_TIERS) if ((rep || 0) >= tier.min) t = tier;
    return t;
  }

  // ---------------------------------------------------------------------------
  // REPLIIKIT
  // Placeholderit:
  //   order, orderBy[*]  {item} = ITEMS[].part (objektimuoto: nauloja / hevosenkengän / kirveen / miekan)
  //   repair             {item} = ITEMS[].gen  (genetiivi: naulojen / hevosenkengän / kirveen / miekan)
  //   orderMat           {material} = MATERIALS[].elat (raudasta / teräksestä / ...)
  //   haggle.offer, haggle.counterOk  {price} = valmis rahamerkkijono, esim. S.fmtMoney(n) -> "12 mk"
  //   greetName          {name} = asiakkaan nimi (valinnainen lisäkenttä)
  //   blueprint          {item} = ITEMS[].part (kuten order)
  //   learned            {item} = ITEMS[].name tai MATERIALS[].name (opittu resepti)
  //   Muissa kentissä (myös merchant*) ei placeholdereita.
  // Placeholderit eivät koskaan ole lauseen alussa paitsi {price} (numero) ja {name}.
  // ---------------------------------------------------------------------------
  const LINES = {
    greet: [
      'Päivää, seppä!',
      'Hyvää päivää. Onpa täällä kuuma.',
      'Terve! Olethan sinä se uusi seppä?',
      'Jumalan terve. Toivottavasti en tule pahaan aikaan.',
      'Hei! Kuulin, että täältä saa hyvää jälkeä.',
      'Huh, mikä kalke. Päivää vain.',
      'Päivää! Ovesi narisee, kannattaisi rasvata.',
      'No terve. Haisee hiileltä, eli oikeassa paikassa ollaan.',
      'Tervehdys, mestari. Tai melkein mestari.',
    ],
    greetName: [
      'Päivää! Nimeni on {name}.',
      'Terve, seppä. {name} tässä.',
      '{name} on nimeni, ja asiaa minulla on.',
      'Hyvää päivää. Olen {name}, ehkä olet kuullut minusta.',
    ],
    greetBy: {
      villager: [
        'Päivää, seppä! Pölyt jalasta vain.',
        'Terve terve. Kylällä puhutaan sinusta.',
        'Hei! Ihan pikainen asia.',
        'Päivää. Äiti lähetti minut.',
      ],
      farmer: [
        'Päivää. Tulin suoraan pellolta, anteeksi multa.',
        'Terve. Sato oli hyvä, joten on varaa asioida.',
        'No päivää. Lehmät on lypsetty, nyt asioille.',
        'Terve, seppä. Kevät tulee, työkalut kutsuvat.',
      ],
      merchant: [
        'Hyvää päivää! Liiketoimia, liiketoimia.',
        'Tervehdys, arvon seppä. Aika on rahaa.',
        'Päivää. Toivon, että hintasi ovat kohtuulliset.',
        'Hyvää päivää! Tulin juuri etelän markkinoilta.',
      ],
      guard: [
        'Päivää. Vartiovuoro alkaa pian, joten asiaan.',
        'Terve, seppä. Kaikki rauhallista täällä?',
        'Seis! Siis… päivää vain. Tottumus.',
        'Päivää. Kapteeni lähetti minut.',
      ],
      knight: [
        'Tervehdys, seppä. Olen tullut asialle.',
        'Jumalan rauhaa. Kuulin, että olet taitava.',
        'Hyvää päivää. Haarniska kolisee, älä välitä siitä.',
        'Tervehdys. Hevoseni odottaa ulkona, joten olen lyhytsanainen.',
      ],
      noble: [
        'Hmm. Täällä haisee noelta. Päivää.',
        'Seppä. Saat kumartaa. Tai älä, kunhan teet työsi hyvin.',
        'Tervehdys. Älä koske viittaani nokisin käsin.',
        'Päivää. En yleensä käy tällaisissa paikoissa itse.',
      ],
    },

    order: [
      'Tarvitsisin {item}.',
      'Takoisitko minulle {item}?',
      'Haluaisin tilata {item}.',
      'Asiaan: tarvitsen {item}, ja pian.',
      'Saisinko {item}? Vaimo käski hakea.',
      'Tee minulle {item}, ole hyvä.',
      'Olen tullut hakemaan {item}. Siis tilaamaan. Ensin tilaamaan.',
      'Kuulemma osaat takoa {item}. Näytä taitosi.',
      'Naapuri kehui sinua. Takoisitko minullekin {item}?',
    ],
    orderBy: {
      villager: [
        'Tarvitsisin {item}. Maksan rehellisellä rahalla.',
        'Kissa pudotti vanhan kaivoon. Tarvitsen {item}.',
        'Voisitko takoa {item}? En ole rikas, mutta olen reilu.',
        'Mökille tarvitaan… siis minä tarvitsen {item}.',
      ],
      farmer: [
        'Kevättöiden alla tarvitsen {item}.',
        'Talo ei pyöri ilman työkaluja. Takoisitko {item}?',
        'Lehmä katsoi minua oudosti, joten tarvitsen {item}. Älä kysy.',
        'Pelto ei kynnä itseään. Tee minulle {item}.',
      ],
      merchant: [
        'Hyvä seppä, tilaisin {item}. Kauppa käy, kun tavara on hyvää.',
        'Asiakkaani vaativat parasta. Takoisitko {item}?',
        'Liiketoimet vaativat {item}. Älä kysy enempää.',
        'Kuulin, että pajasi on seudun parhaita. Tilaisin {item}.',
      ],
      guard: [
        'Kapteeni käski hankkia {item}. Käskyt ovat käskyjä.',
        'Rosvoja on liikkeellä. Tarvitsen {item}.',
        'Portilla on kylmää ja tylsää. Takoisitko {item}?',
        'Varuskunta maksaa, joten tee minulle {item}.',
      ],
      knight: [
        'Ritarin kunnia vaatii {item}.',
        'Turnaus lähestyy. Tarvitsen {item}, seppä.',
        'Lohikäärmeitä ei ole olemassa, mutta varmuuden vuoksi: takoisitko {item}?',
        'Kuninkaan palveluksessa tarvitsen {item}.',
      ],
      noble: [
        'Hovissani ei käy mikä tahansa. Tilaan {item}.',
        'Palvelijani on lomalla, joten tulin itse. Haluan {item}.',
        'Olen kuullut sinusta hyvää. Tee minulle {item}, ja tee se ylväästi.',
        'Naapurikartanon kreivi kehuskelee sepällään. Takoisitko minulle {item}?',
      ],
    },
    orderMat: [
      'Ja tehtynä {material}, jos sopii.',
      'Työ on tehtävä {material}. Siitä en jousta.',
      'Vain {material} tehty kelpaa minulle.',
      'Muista: {material}. Ei mitään halpaa korviketta.',
      'Isoisäni sanoi aina, että parhaat taotaan {material}.',
      'Ja {material}, kiitos. Olen tarkka näistä asioista.',
      'Tee työ {material}. Raha ei ole ongelma. Melkein.',
    ],
    wish: {
      light: [
        'Mahdollisimman kevyt, kiitos. Selkä on jo valmiiksi kipeä.',
        'Kevyt, ole hyvä. En jaksa raahata alasinta mukanani.',
        'Ei mitään raskasta. Kevyt ja näppärä.',
        'Teethän siitä kevyen? Edellinen painoi kuin synnit.',
        'Kevyt! Muuten jaksan heilauttaa sitä vain kerran.',
      ],
      sharp: [
        'Terävä sen olla pitää. Niin terävä, että hiuskin halkeaa.',
        'Haluan sen niin terävän, että pelkkä katse leikkaa.',
        'Tylsällä ei tee mitään. Hio se kunnolla.',
        'Teroita hyvin. Viimeksi jouduin lyömään kolmesti.',
        'Terävä, seppä. Terävämpi kuin anoppini kieli.',
      ],
      durable: [
        'Kestävää tavaraa, kiitos. En halua palata viikon päästä.',
        'Kestävyys on tärkeintä. Olen tunnetusti kovakourainen.',
        'Tee kestävää. Lapsenlapsetkin saavat vielä käyttää.',
        'Kunhan kestää. Kauneudella ei pellolla mitään tee.',
        'Lujaa tekoa, jos saan pyytää. Halpa tulee kalliiksi.',
      ],
      beautiful: [
        'Ja kaunis sen pitää olla. Hovissa katsotaan tarkkaan.',
        'Tee siitä kaunis. Ulkonäkö on puoli voittoa.',
        'Kiiltävä ja sievä, ole hyvä. Aion esitellä sitä.',
        'Kaunis, kaunis, kaunis! Muulla ei ole niin väliä.',
        'Kauneutta, seppä. Tavallisia kaluja on kaikilla.',
      ],
      fast: [
        'Ja nopeasti, minulla on kiire.',
        'Pidä kiirettä, ole kiltti. Aurinko ei odota.',
        'Nopeasti, jos mahdollista. Hevonen odottaa ulkona.',
        'Kiire on. Älä jää haaveilemaan ahjon ääreen.',
        'Mitä nopeammin, sen parempi. Aika on rahaa.',
      ],
    },
    repair: [
      'Tarvitsisin {item} korjauksen. Se on kokenut kovia.',
      'Voisitko katsoa {item} kuntoa? Ei ole enää entisensä.',
      'Isäni aikainen kalu. Ehtisitkö oikoa {item} lommot?',
      'Joku istui päälle. Ehkä. Pystytkö palauttamaan {item} muodon?',
      'Sain tämän perinnöksi, mutta {item} kunto on surkea.',
      'Älä kysy mitä tapahtui. Korjaisitko vain {item} vauriot?',
      'Pudotin sen kaivoon ja kaivoin takaisin. Saisitko {item} taas kuntoon?',
    ],
    impatient: [
      'Kauanko tässä vielä menee?',
      'Ehdinkö jo vanheta tässä odotellessa?',
      'Hmph. Aurinkokin liikkuu nopeammin.',
      'Seppä hyvä, minulla on muutakin tekemistä.',
      'Joko kohta? Partani kasvaa.',
      'Kuulen kalketta, mutta en näe edistystä.',
      'Tämä on jo kolmas kerta, kun vilkaisen ovea.',
    ],
    leaveAngry: [
      'Riittää! Menen naapurikylän sepälle.',
      'En jaksa odottaa enää. Hyvästi!',
      'Tästä kerron koko kylälle!',
      'Hukkaan meni koko aamupäivä. Pah!',
      'Etanakin olisi ollut nopeampi.',
      'Ei kiitos. Taon itse, jos on pakko.',
    ],
    decline: [
      'Vai niin. No, kysyn muualta.',
      'Harmi. Luulin, että osaat asiasi.',
      'Selvä. En tule toiste.',
      'Liian vaikeaa? Ymmärrän. Tai en ymmärrä.',
      'Hmph. Kaikki työt eivät sitten kelpaa.',
      'No, ehkä ensi kerralla.',
    ],
    react: {
      great: [
        'Ihmeellistä! Tämä on mestarin työtä!',
        'Ohhoh. En ole koskaan nähnyt mitään näin hienoa.',
        'Täydellinen! Kerron tästä kaikille.',
        'Tämän ripustan seinälle. Tai käytän. Tai molempia.',
        'Jopas jotakin! Kätesi ovat kultaa.',
        'Isoisäni itkisi ilosta, jos näkisi tämän.',
      ],
      good: [
        'Hyvää työtä, seppä.',
        'Oikein mainio. Juuri tällaista hain.',
        'Siistiä jälkeä. Olen tyytyväinen.',
        'Kelpaa hyvin! Tästä on iloa pitkään.',
        'No niin, tämä on asiallinen kapine.',
        'Hyvä! Vaimokin on varmasti tyytyväinen.',
      ],
      ok: [
        'No… ajaa asiansa.',
        'Ihan kelvollinen. Ei mitään ihmeellistä.',
        'Tällä pärjää. Kai.',
        'Hmm. Olen nähnyt parempaakin, mutta myös huonompaa.',
        'Käy se. Kunhan kukaan ei katso liian tarkkaan.',
        'Kelpaa, vaikka ei tästä lauluja tehdä.',
      ],
      bad: [
        'Hmm. Tämä ei ole sitä, mitä odotin.',
        'Onko tämä vielä kesken?',
        'Vinossa ja kolhuilla. Mitä tässä tapahtui?',
        'Tällä ei kauaa leikitä.',
        'Lapsenikin takoisi paremman. Eikä hän ole seppä.',
        'Huh. Ehkä se näyttää paremmalta hämärässä.',
      ],
      awful: [
        'Mikä tämä on? Kammottava!',
        'Tätäkö kutsut sepän työksi?',
        'Tämä hajoaa jo katseesta!',
        'Ei. Ei, ei, ei. Ei tällaista.',
        'Pyysin esinettä, en romua.',
        'Pappi pitäisi kutsua siunaamaan tämä. Tai hautaamaan.',
      ],
    },
    wrongMaterial: [
      'Hetkinen, pyysin aivan eri metallia!',
      'Tämä ei ole sitä materiaalia, jota tilasin.',
      'Väri on väärä. Luuletko, etten huomaa?',
      'Kuuntelitko ollenkaan, mitä sanoin?',
      'Eri metalli! Tästä en maksa täyttä hintaa.',
      'Hmm, tämä ei ole sovittua. Huomasin kyllä.',
    ],
    haggle: {
      offer: [
        'Annan tästä {price}.',
        'Sanotaanko {price}? Se on reilu hinta.',
        'Tarjoan {price}. Kättä päälle?',
        'Kukkarossani olisi {price} juuri tätä varten.',
        'Mitä sanot, {price}?',
        '{price} on mielestäni sopiva.',
        'Voin maksaa {price}. Ei sentään omaisuutta.',
      ],
      accept: [
        'No hyvä on, ansaitsit sen.',
        'Kova tinkijä! Sovittu.',
        'Hmph. Kelpaa, olkoon menneeksi.',
        'Laatu maksaa. Tässä, ota.',
        'Sovittu! Hyvää kauppaa.',
        'Myönnetään, tämä on sen arvoinen.',
      ],
      counterOk: [
        'Liikaa. Mutta {price} käy.',
        'Tavataan puolivälissä: {price}.',
        'En noin paljoa. {price}, viimeinen tarjous.',
        'Ahnehdit hieman. Sanotaan {price}.',
        'Hmm… {price}, ja olemme ystäviä.',
        'Kukkaro ei veny niin pitkälle. {price}?',
      ],
      counterAngry: [
        'Häpeämätöntä! Saat vähemmän, ja ole kiitollinen.',
        'Ryöstöä! Maksan vähemmän, koska kehtasit.',
        'Tuollaista ahneutta! Otat sen, mitä annan.',
        'Luuletko, että olen tyhmä? Saat vähemmän.',
        'Pah! Kerron tästä muillekin. Tässä on rahasi.',
        'Hinta laski juuri, kun avasit suusi.',
      ],
      refuse: [
        'Ei käy. Pysyn tarjouksessani.',
        'Ei. Tarjoukseni on reilu.',
        'En maksa enempää, vaikka itkisit.',
        'Ei, ei. Alkuperäinen hinta tai ei mitään.',
        'Haha, hyvä yritys. Ei.',
        'Ei onnistu. Kukkaroni on tyhjempi kuin luulet.',
      ],
      leave: [
        'Unohda koko kauppa! Lähden.',
        'Tämä on törkeää. Hyvästi!',
        'Pidä romusi, minä lähden.',
        'En jää kuuntelemaan tällaista. Hyvää päivänjatkoa.',
        'Sinä ja hintasi. Menen muualle.',
        'Riittää! Koko kylä kuulee tästä.',
      ],
    },
    dayStart: [
      'Uusi päivä, uudet kujeet. Ahjo odottaa.',
      'Kukko kiekuu. Hiilet hehkuvat. Töihin!',
      'Aamu valkenee. Toivottavasti asiakkaita riittää.',
      'Kylmä aamu. Hyvä päivä ahjon ääressä.',
      'Vasara on käden jatke. Avataan ovet.',
      'Torilta kuuluu jo hälinää. Avataan paja.',
      'Uusi aamu. Eilisen kolhut on unohdettu.',
    ],
    dayEnd: [
      'Päivä on pulkassa. Ahjon hiillos hiipuu.',
      'Aurinko laskee. Hyvin tehty, seppä.',
      'Ovet kiinni. Huomenna uudestaan.',
      'Käsiä kolottaa, mutta kukkaro kilisee.',
      'Ilta saapuu. Aika pestä noki kasvoilta.',
      'Taas yksi päivä alasimen ääressä.',
      'Kapakasta kuuluu laulua. Ansaittu lepo.',
    ],

    // --- Laajennus 2: piirustukset ja kiertelevä kauppias ---
    blueprint: [
      'Toin piirustuksen. Osaisitko takoa tämän mukaan {item}?',
      'Katso tätä piirrosta. Juuri tämän mukaan tarvitsisin {item}.',
      'Isoisäni piirsi tämän aikoinaan. Saisitko tehtyä siitä {item}?',
      'Tässä on kaavio, sain sen etelän sepältä. Takoisitko minulle {item}?',
      'En tiedä, osaatko, mutta tässä on piirustus. Haluaisin {item}.',
      'Piirsin tämän itse kynttilän valossa. Tee minulle {item}, ole hyvä.',
    ],
    learned: [
      'Pidä piirustus, en tarvitse sitä enää. Nyt osaat takoa: {item}.',
      'Opit sen nopeasti! Tästä lähtien pajastasi saa: {item}.',
      'Tuo piirros jää sinulle. Uusi taito: {item}.',
      'Näyttää siltä, että taito tarttui. Muista tämä: {item}.',
      'Hyvä! Kerron kaikille, että täältä saa nyt: {item}.',
    ],
    merchantGreet: [
      'Terve, seppä! Kiertelevä kauppias, tieltä tullut ja tielle menossa.',
      'Päivää päivää! Tuon tietoa kaukaisista pajoista, hyvään hintaan tietysti.',
      'Hei vain! Kävin juuri Visbyssä, Lyypekissä ja vähän eksyksissä.',
      'Tervehdys! Repussani on enemmän salaisuuksia kuin papin rippituolissa.',
      'Päivää, mestari! Ei, en myy hevosia. Vain viisautta, ja sitäkin rajoitetusti.',
      'No terve! Taas kylmä matka, mutta pajassasi on lämmin. Ja kauppa kutsuu.',
    ],
    merchantPitch: [
      'Katso näitä kääröjä. Jokainen on aidon sepän käsialaa, vannon partani kautta.',
      'Tällaisia ei näe joka päivä. Ei ainakaan näin edullisesti.',
      'Ostitpa yhden tai kolme, en kerro kilpailijoillesi mitään.',
      'Nämä opit maksavat itsensä takaisin jo ensimmäisestä työstä. Melkein.',
      'Valitse huolella. Ensi kerralla en ehkä ole näin anteliaalla tuulella.',
      'Damaskon mestarit itkisivät, jos tietäisivät, mitä täällä myydään.',
    ],
    merchantBye: [
      'Hyvästi, seppä! Tie kutsuu, ja kapakka sen varrella.',
      'Kiitos kaupoista! Tai kuuntelusta, sekin on jotain.',
      'Jatkan matkaa. Pidä ahjo kuumana, palaan vielä.',
      'Näkemiin! Jos joku kysyy, en ollut täällä.',
      'Hyvää jatkoa! Seuraavalla kerralla tuon vielä parempia.',
      'Jumalan haltuun. Ja vasara käteen, töitä riittää.',
    ],
    merchantNoMoney: [
      'Kukkarosi on kevyempi kuin luulit. Ehkä ensi kerralla.',
      'Ei, ei. Viisaus maksaa, eikä se ota velkaa.',
      'Takoa ensin, ostaa sitten. Niin se maailma toimii.',
      'Hmm. Tuolla rahalla saisit vain kääreen, et sisältöä.',
      'Velaksi en myy. Viimeinen velallinen pakeni Ruotsiin, ja hevoseni kanssa.',
      'Säästä vielä hetki. Minä en katoa minnekään. No, kylläkin, mutta palaan.',
    ],

    // --- Laajennus 4: Kuninkaan kruunuhaaste ---
    king: {
      arrive: [
        'Seppä! Olemme kuulleet taidoistasi koko valtakunnassa.',
        'Nouse, seppä. Valtakunta tarvitsee parhaan vasaran, ja meidät ohjattiin luoksesi.',
      ],
      order: [
        'Taot meille uuden kuninkaan kruunun kullasta ja jalokivistä. Toimme itse puhtaimman kullan ja hovimme kalleimmat kivet. Emme hyväksy mitään täydellisyyttä vähempää.',
      ],
      guardWarn: [
        'Kuningasta ei pidä odotuttaa, seppä.',
        'Valitse sanasi ja iskusi tarkoin. Majesteetti katsoo.',
      ],
      decline: [
        'Kieltäydyt kuninkaan käskystä? Häpeä! Valtakunta muistaa tämän pelkuruuden.',
      ],
      master: [
        'Uskomaton mestariteos! Kulta hehkuu ja jalokivet loistavat kuin tähdet. Tästä päivästä alkaen olet Kuninkaan kruunuseppä!',
      ],
      passed: [
        'Arvokas ja kelvollinen kruunu. Täytit velvollisuutesi kunnialla, seppä. Ota palkkiosi ja kuninkaallinen kullantaonnan oppi.',
      ],
      failed: [
        'Tätäkö kehtaat tarjota kuninkaallesi? Pois silmistäni! Kruunu hylätään, mutta oppi kullasta jääköön muistutukseksi tappiostasi.',
      ],
      day9Hint: [
        'Huhu kiertää kylällä: huomenna pajaan saapuu itse kuningas...',
      ],
    },

    // --- Laajennus 7: tilauskeskustelu ja taktinen myyntipuhe ---
    talk: {
      purpose: {
        light: [
          'Kannan tätä mukanani pitkät päivät, kevyt olisi kullanarvoinen.',
          'Lähden pitkälle taipaleelle. Jos tämä painaa liikaa, selkäni katkeaa.',
          'Tarvitsen ketterän kalun aamusta iltaan - keveys ratkaisee kaiken.',
          'Käteni väsyy jo ajatuksesta. Tee siitä niin kevyt kuin taidat!',
        ],
        sharp: [
          'Lähden susimetsään - terän on leikattava kerralla!',
          'Tällä ei saa jäädä sahaamaan. Haluan terän, joka puraisee heti.',
          'Edellinen työkalu oli tylsä kuin kapakan puulusikka. Nyt tarvitaan terävyyttä!',
          'Metsänreunassa ei ole varaa toiseen iskuun. Hio tämä huipputeräväksi.',
        ],
        durable: [
          'Tämä joutuu kovaan käyttöön, kestävyys on kaikkein tärkeintä.',
          'Kivikko ja pakkanen eivät armoa tunne. Lujaa tekoa sen olla pitää.',
          'Meidän suvussa kalut periytyvät isältä pojalle - tee kestävä!',
          'En halua palata ensi kuussa korjauttamaan. Kestävyys ennen kaikkea.',
        ],
        beautiful: [
          'Tulee juhlapöytään ja vieraiden nähtäväksi - kauneus ratkaisee.',
          'Aion esitellä tätä markkinoilla. Kiilto ja siisti muoto ovat pääasia.',
          'Pitäjän hienoin väki katsoo tätä tarkkaan. Tee siitä oikea katseenvangitsija.',
          'Tämä menee lahjaksi tärkeälle ihmiselle - kauneudesta en tingi.',
        ],
        fast: [
          'Kärryt odottavat jo portilla, kiire on kova!',
          'Päivänvalo karkaa ja matkaa on vielä peninkulma. Tee niin ripeästi kuin voit!',
          'Hevoseni potkii jo maata ulkona. Mitä nopeammin valmis, sen parempi.',
          'Aikaa ei ole tuhlattavaksi - kiire painaa päälle!',
        ],
        none: [
          'Ihan arkikäyttöön vain, peruslaatu riittää.',
          'Tavalliseen päivän askareeseen. Ei mitään erikoisia koukeroita.',
          'Kunhan toimii niin kuin pitääkin, olen tyytyväinen.',
          'Ei mitään ihmeellistä tarvetta - kunnollinen perusjälki riittää mainiosti.',
        ],
      },
      budget: {
        high: [
          'Rahasta ei ole pulaa, jos työ on mestarillista.',
          'Kukkaroni on painava tänään. Hyvästä jäljestä maksan avokätisesti.',
          'Älä säästele vaivaa - kultaa ja hopeaa löytyy, kunhan laatu vakuuttaa.',
          'En katso markkoja, kun haen parasta. Tee kunnolla, niin palkitsen hyvin.',
        ],
        mid: [
          'Maksan reilun hinnan kunnon työstä.',
          'Kohtuullinen kukkaro, kohtuullinen hinta. Eiköhän me sopuun päästä.',
          'En ole rikas mutta en rutiköyhä. Rehellinen hinta rehellisestä työstä.',
          'Kyllä tästä kunnon palkkio irtoaa, kunhan et pyydä kuuta taivaalta.',
        ],
        low: [
          'Pussi on ohut, joten pidä kulut kurissa.',
          'Kylmä talvi söi säästöt. Jokainen markka on laskettu tarkkaan.',
          'Ei ole paljoa varaa tuhlata, seppä. Yksinkertainen ja edullinen riittää.',
          'Kukkaroni kaikuu tyhjyyttään, joten älä odota ihmeitä hinnassa.',
        ],
      },
      rumor: {
        general: [
          'Kuulin kapakassa, että myllärin aasi söi voudin verokirjan. Koko kylä nauroi!',
          'Suden jälkiä näkyi taas metsänlaidassa. Vartijat teroittavat keihäitään.',
          'Leipuri poltti aamulla kolme uunillista leipää, mutta syytti tuulta.',
          'Naapurikylän seppä kuulemma taivutti hevosenkengän vahingossa solmuun.',
          'Kaivolla puhuttiin, että kevät tulee tänä vuonna etuajassa - tai sitten myöhässä.',
          'Majatalon isäntä laimensi olutta taas. Kohta juodaan pelkkää kaivovettä.',
          'Torilla kierteli eilen silmänkääntäjä, joka kadotti kahden kauppiaan kukkarot.',
          'Kirkonkello kumahti yöllä itsestään. Pappi sanoo tuuleksi, mummot kummitukseksi.',
        ],
        merchant: [
          'Maantiellä näkyi jo kiertelevän kauppiaan kärry! Huomenna lienee taas harvinaisia oppeja tarjolla.',
          'Kuulin torilla, että se kiertelevä kauppias saapuu huomenna kylään uusien kääröjensä kanssa.',
          'Kauppiaan hevonen tunnistettiin jo majatalon tallissa - huomenna hän kolkuttaa pajaasi.',
          'Huomenna kannattaa pitää kukkaro valmiina: kiertelevä kauppias tuo kuulemma uusia reseptejä!',
        ],
        special: [
          'Kylällä supistaan, että huomenna pajaan saapuu arvovaltainen erikoisvieras vaativalle asialle.',
          'Majatalossa liikkui huhu tärkeästä matkalaisesta, joka etsii huomenna seudun taitavinta seppää.',
          'Huomenna ei ole tavallinen päivä - kuulin, että erikoinen tilaus on jo matkalla pajaasi.',
          'Pidä ahjo kuumana huomisaamuna! Kylän porteilla puhuttiin merkittävästä vieraasta.',
        ],
        king: [
          'Koko kylä kuhisee! Kuninkaan airuet ratsastivat ohi - itse majesteetti saapuu pajaasi huomenna!',
          'Oletko kuullut? Huomenna itse kuningas astuu pajasi kynnyksen yli suuren tehtävän kanssa!',
          'Linnasta tuli sana: huomenna kuningas koettelee taitojasi. Tästä puhutaan vuosisatoja!',
          'Kiillota alasin ja lakaise lattia, seppä - huomenna vieraaksesi saapuu itse kuningas!',
        ],
      },
      pitch: {
        craftOk: [
          'Totta puhut - katso tätä viimeistelyä! Maksan mielelläni hieman enemmän.',
          'Hmm… täytyy myöntää, että työnjälki on ensiluokkaista. Korotan tarjoustani.',
          'Kyllä, tämä tuntuu kädessä aidolta mestarintyöltä. Olkoon menneeksi, nostan hintaa!',
          'Tällaista tarkkuutta ei näe joka pajassa. Ansaitset paremman palkkion.',
        ],
        craftFail: [
          'Vai mestarillista? Minähän näen kolhut paljaalla silmällä!',
          'Älä nyt naurata, seppä. Tämä jälki ei kyllä lisähintaa ansaitse.',
          'Katsoitko itse tätä valossa? Työnjäljellä et tätä minulle myy.',
          'Hmph. Kehut työtäsi liikaa - jälki puhuu toista kieltä.',
        ],
        matOk: [
          'Totta tosiaan, tämä ei ole mitään halpaa kylärautaa. Voin joustaa hinnassa.',
          'Arvokas metalli ja pitkä vaiva näkyvät kyllä. Ymmärrän, miksi pyydät enemmän.',
          'Hyvä huomio - tällaisen metallin työstö vaatii taitoa. Olen valmis neuvottelemaan.',
          'Kieltämättä kelpo ainesta ja kova työ takana. Pehmenen hieman tinkimisessä.',
        ],
        matFail: [
          'Tavallista rautaa tämä vain on, älä yritä kääriä sitä kullaksi!',
          'Eihän tähän mennyt kuin hetki ja pala halpaa rautaa. Ei mene läpi.',
          'Minä tunnen kyllä arkiraudan, kun sen näen. Turha vedota materiaaliin.',
          'Hmph, ei tässä mitään harvinaista metallia ole. Pysyn kannassani.',
        ],
        bluffOk: [
          'Ai, hovin seppäkö tekee samalla tavalla? No sittenhän tämä on todellinen löytö!',
          'Vai vielä salainen etelän menetelmä! No hyvä on, maksan enemmän ennen kuin muut ehtivät.',
          'Todellako näin harvinainen kappale? Siinä tapauksessa nostan tarjoustani heti!',
          'Heh, vakuutit minut! En halua jäädä ilman tällaista harvinaisuutta.',
        ],
        bluffFail: [
          'Luuletko minua hölmöksi?! Älä yritä puijata rehellistä asiakasta!',
          'Puhdasta pötyä! Tuollaisesta höpötyksestä hinta vain laskee!',
          'Minua ei nenästä vedetä, seppä! Olen kiertänyt monet markkinat.',
          'Hah, mikä satu! Yritätkö huijata minua? Nyt suutuin tosissani!',
        ],
        calmOk: [
          'No… anteeksi kiivastumiseni. Olet oikeassa, hoidetaan tämä sovussa.',
          'Heh, osaatpa puhua kauniisti. Olkoon, rauhoitun ja jatketaan kauppaa.',
          'Kiitos ystävällisistä sanoista, seppä. Pyyhin otsani ja katsotaan hintaa uudelleen.',
          'Totta, ei tässä kannata riidellä. Kiitos kärsivällisyydestäsi, jatketaan.',
        ],
      },
    },
  };

  // ---------------------------------------------------------------------------
  // LAAJENNUS 5: 10 PÄIVÄN KAMPANJAN ERIKOISHAHMOT (päivät 2, 4, 6, 8)
  // ---------------------------------------------------------------------------
  const SPECIALS = {
    2: {
      day: 2, id: 'courier', name: 'Sanansaattaja', title: 'Kuninkaan postiratsastaja',
      style: 'courier', item: 'courierShoe', material: 'iron',
      badge: 'AIKAHAASTE',
      ruleText: 'Valmiiksi alle 1:15 · Laatu >= 60',
      timeLimit: 75, minQuality: 60, maxFlaws: null, minSharp: null, minBeauty: null, challengeDiff: 0,
      reward: 110, repPass: 10, repFail: -2,
      lines: {
        arrive: 'Huhu! Anteeksi kiire, seppä! Kuninkaan sinetöity viesti polttaa laukussa ja ori pudotti kenkänsä tienmutkaan!',
        order: 'Taotko minulle kevyen kilpakengän? Toin oman rautaharkon mukanani, mutta kello käy: jos kenkä ei ole valmis alle 1:15 ja kelvollista työtä, myöhästyn linnasta!',
        pass: 'Mahtavaa! Kevyt kuin tuuli ja valmis hetkessä! Tässä palkkiosi, kerron koko maantien varrella, että täällä vasara laulaa!',
        fail: 'Voi ei, tämä ei nyt pelasta ratsuani… Aika tai jälki petti. Minun on jatkettava ontuen seuraavaan kylään!',
        decline: 'Etkö ehdi? No voi harmi… Ei auta, minun on kokeiltava onneani seuraavalla taipaleella!',
      },
    },
    4: {
      day: 4, id: 'joustKnight', name: 'Sir Valdemar', title: 'Turnajaisritari',
      style: 'joustKnight', item: 'lanceTip', material: 'steel',
      badge: 'VIRHEETÖN TERÄ',
      ruleText: '0 puutetta · Terävyys >= 78 · Laatu >= 70',
      timeLimit: null, minQuality: 70, maxFlaws: 0, minSharp: 78, minBeauty: null, challengeDiff: 0,
      reward: 220, repPass: 12, repFail: -3,
      lines: {
        arrive: 'Tervehdys, kylänseppä! Suuret turnajaiset alkavat aamunkoitteessa, ja edellinen peitsenkärkeni särkyi harjoituskentällä.',
        order: 'Toin parasta terästä mukanani. Tao minulle turnajaispeitsi, jossa ei ole ainuttakaan puutetta ja jonka terä leikkaa tuultakin! Vain virheetön ja huipputerävä kelpaa ritarin kunnialle.',
        pass: 'Loistavaa työtä! Katso tätä kärkeä: ei naarmuakaan, ja terä loistaa kuin jääpuikko. Tällä voitetaan turnajaiset, ota palkkiosi!',
        fail: 'Hmph… Tässä on virheitä tai terä on liian tylsä. En voi ratsastaa kentälle tällaisella peitsellä. Pettymys, seppä.',
        decline: 'Kieltäydytkö ritarin haasteesta? Harmillista. Etsin sepän, jonka käsi ei vapise teräksen edessä.',
      },
    },
    6: {
      day: 6, id: 'abbot', name: 'Apotti Tuomas', title: 'Luostarin apotti',
      style: 'abbot', item: 'chalice', material: 'silver',
      badge: 'MESTARILLINEN KAUNEUS',
      ruleText: 'Kauneus >= 80 · Laatu >= 72',
      timeLimit: null, minQuality: 72, maxFlaws: null, minSharp: null, minBeauty: 80, challengeDiff: 0,
      reward: 320, repPass: 14, repFail: -3,
      lines: {
        arrive: 'Rauhaa pajallesi, hyvä seppä. Luostarimme juhlamessu lähestyy, ja vanha hopeamaljamme on aikojen saatossa tummunut ja kulunut.',
        order: 'Toin luostarin aarrekammiosta puhdasta hopeaa. Tao ja kaiverra meille uusi alttarimalja, joka loistaa pyhää kauneutta. Kiirettä ei ole, mutta jäljen on oltava mestarillisen kaunista.',
        pass: 'Taivas varjele, kuinka hieno! Hopea kimaltaa kuin aamunkaste ja kaiverrus on puhdasta taidetta. Siunaus pajallesi, ja ota kiitoksemme kultana!',
        fail: 'Voi hyvänen aika… Hopea on jalometalli, eikä tämä malja tee sille oikeutta. Emme voi nostaa tätä alttarille. Ehkä ensi kerralla, seppä.',
        decline: 'Ymmärrän, hopea on arka metalli ja vaatii vakaata kättä. Kuljen eteenpäin rauhassa, hyvästi.',
      },
    },
    8: {
      day: 8, id: 'marshal', name: 'Hovimarsalkka', title: 'Kuninkaan hovimarsalkka',
      style: 'marshal', item: 'marshalBlade', material: 'damascus',
      badge: 'KUNINKAAN ESIKOE',
      ruleText: 'Laatu >= 75 · Damaskoteräs',
      timeLimit: null, minQuality: 75, maxFlaws: null, minSharp: null, minBeauty: null, challengeDiff: 0.5,
      reward: 480, repPass: 16, repFail: -4,
      lines: {
        arrive: 'Seppä. Olen kuninkaan hovimarsalkka. Majesteetti suunnittelee suurta tilausta kahden päivän kuluttua, ja minun tehtäväni on koetella, oletko maineeseesi nähden luottamuksen arvoinen.',
        order: 'Toin hovin varastosta aitoa damaskoterästä. Tao minulle hovimarsalkan miekka: kerrostettu, tarkasti hitsattu, hiottu ja kaiverrettu. Tämä on esikoe kuninkaan silmissä, eikä armoa anneta.',
        pass: 'Vaikuttavaa! Damaskon aaltokuvio elää terässä ja tasapaino on moitteeton. Raportoin majesteetille, että olet valmis. Ota palkkiosi ja valmistaudu kymmenenteen päivään!',
        fail: 'Ei riitä… Hovi vaatii parempaa kuin tämä. Pelkään pahoin, ettei majesteetti ole tyytyväinen raporttiini. Harjoittele vielä ennen kymmenettä päivää!',
        decline: 'Vetäydytkö kuninkaan esikokeesta? Merkitsen tämän muistiin. Älä silti luule, että kuningas unohtaa pajasi.',
      },
    },
  };

  // '{price}' -> vars.price. Puuttuva muuttuja jätetään ennalleen.
  function fmt(str, vars) {
    if (typeof str !== 'string') return '';
    if (!vars) return str;
    return str.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : m));
  }

  // ---------------------------------------------------------------------------
  // RESEPTIT
  // S.state.recipes = taulukko tunnettuja item- ja materiaali-id:itä.
  // Vanhassa tallennuksessa kenttä voi puuttua -> käytetään oletuslistaa.
  // ---------------------------------------------------------------------------
  const DEFAULT_RECIPES = ['nails', 'horseshoe', 'axe', 'sword', 'iron', 'steel', 'bronze', 'silver'];

  // Vaiheiden suomenkieliset nimet (esim. reseptikaupan "takomisvaiheet lyhyesti").
  const STAGE_NAMES = {
    material: 'Materiaali', heat: 'Ahjo', hammer: 'Vasarointi', shape: 'Muotoilu', quench: 'Karkaisu',
    grind: 'Hionta', weld: 'Takohitsaus', fold: 'Kerrostus', dish: 'Kupuntaonta', rivet: 'Niittaus',
    engrave: 'Kaiverrus', gemset: 'Jalokivet', hilt: 'Kahva', polish: 'Sinistys', cast: 'Valaminen',
  };

  const RECIPE_GROUP_ORDER = ['arki', 'ase', 'varuste', 'koriste', 'seos'];

  function recipeEntry(id) {
    return ITEMS[id] || MATERIALS[id] || null;
  }

  // true jos id on tunnettu. Esineet/materiaalit joilla recipe on null ovat aina tunnettuja,
  // paitsi specialOnly-esineet, jotka eivät koskaan jää tavallisiksi resepteiksi.
  function knows(id) {
    if (id === undefined || id === null) return false;
    const e = recipeEntry(id);
    if (e && e.specialOnly) return false;
    const st = S.state;
    const list = st && Array.isArray(st.recipes) ? st.recipes : DEFAULT_RECIPES;
    if (list.indexOf(id) >= 0) return true;
    return !!(e && !e.recipe);
  }

  // Lisää id:n tunnettuihin. Palauttaa true jos resepti oli uusi.
  function learn(id) {
    const st = S.state;
    const e = recipeEntry(id);
    if (!st || !e || e.specialOnly || e.royalOnly) return false;
    if (!Array.isArray(st.recipes)) st.recipes = DEFAULT_RECIPES.slice();
    if (st.recipes.indexOf(id) >= 0) return false;
    st.recipes.push(id);
    return true;
  }

  // Korjauksessa säilytettävät vaiheet (esineen omassa järjestyksessä).
  const REPAIR_STAGES = ['heat', 'hammer', 'shape', 'quench', 'rivet', 'cast'];

  // Takomisketju. Uusi työ: ['material', ...]; korjaus ilman materiaalivaihetta.
  function stagesFor(itemId, matId, repair) {
    const it = ITEMS[itemId];
    let chain;
    if (it && Array.isArray(it.stages) && it.stages.length) chain = it.stages.slice();
    else {
      chain = ['heat', 'hammer', 'shape', 'quench'];
      if (it && it.grind) chain.push('grind');
    }
    if (repair) {
      const rep = chain.filter((k) => REPAIR_STAGES.indexOf(k) >= 0);
      return rep.length ? rep : ['heat', 'hammer', 'shape', 'quench'];
    }
    const mat = matId ? MATERIALS[matId] : null;
    const extra = mat && Array.isArray(mat.extraStages) ? mat.extraStages.filter((k) => chain.indexOf(k) < 0) : [];
    if (extra.length) {
      const hi = chain.indexOf('heat');
      chain.splice(hi >= 0 ? hi + 1 : 0, 0, ...extra);
    }
    return ['material'].concat(chain);
  }

  // Kaikki opittavat reseptit (recipe != null), ryhmittäin ja hinnan mukaan.
  function recipeList() {
    const out = [];
    for (const id of Object.keys(ITEMS)) {
      const it = ITEMS[id];
      if (!it || !it.recipe) continue;
      const r = it.recipe;
      out.push({ id, kind: 'item', name: it.name, price: r.price || 0, minRep: r.minRep || 0,
        source: r.source || 'shop', desc: r.desc || '', group: it.group || 'arki' });
    }
    for (const id of Object.keys(MATERIALS)) {
      const m = MATERIALS[id];
      if (!m || !m.recipe) continue;
      const r = m.recipe;
      out.push({ id, kind: 'material', name: m.name, price: r.price || 0, minRep: r.minRep || 0,
        source: r.source || 'merchant', desc: r.desc || '', group: 'seos' });
    }
    const gi = (g) => { const i = RECIPE_GROUP_ORDER.indexOf(g); return i < 0 ? 99 : i; };
    out.sort((a, b) => gi(a.group) - gi(b.group) || a.price - b.price);
    return out;
  }

  // ---------------------------------------------------------------------------
  // PÄIVÄN KYLÄNTAPAHTUMAT (päivästä 2 alkaen, ei päivän 10 kruunuhaasteessa)
  // ---------------------------------------------------------------------------
  const EVENTS = [
    {
      id: 'tournament',
      name: 'Turnajaiset lähestyvät',
      short: 'Turnajaiset',
      desc: 'Ritarit ja sotilaat valmistautuvat turnajaisiin. Aseista ja varusteista maksetaan tänään +25 %.',
      effect: 'Aseet & varusteet +25 %',
      icon: 'crown',
      customerBoost: ['knight', 'guard', 'noble'],
      groupBonus: { ase: 1.25, varuste: 1.25 },
    },
    {
      id: 'market',
      name: 'Markkinapäivä',
      short: 'Markkinapäivä',
      desc: 'Kylän tori kuhisee väkeä! Asiakkaita käy tiheämmin ja heillä on +15 % isompi budjetti, mutta kiire painaa.',
      effect: 'Hinta +15 %, kiireisemmät asiakkaat',
      icon: 'coin',
      priceMult: 1.15,
      gapMult: 0.65,
      patienceMult: 1.22,
      haggleMood: -0.08,
    },
    {
      id: 'harvest',
      name: 'Sadonkorjuu',
      short: 'Sadonkorjuu',
      desc: 'Kyläläiset tarvitsevat kipeästi työkaluja ja korjauksia. Arki- ja korjaustöistä saa tänään +30 %.',
      effect: 'Arki- ja korjaustyöt +30 %',
      icon: 'hammer',
      customerBoost: ['villager', 'farmer'],
      groupBonus: { arki: 1.30 },
      repairBonus: 1.30,
      repairChanceAdd: 0.12,
    },
    {
      id: 'wedding',
      name: 'Hääjuhlat kylässä',
      short: 'Hääjuhlat',
      desc: 'Kylässä vietetään juhlia ja ilo on ylimmillään! Koristeista maksetaan +30 % ja asiakkaat ovat leppoisia.',
      effect: 'Koristeet +30 %, parempi pinna',
      icon: 'star',
      groupBonus: { koriste: 1.30 },
      haggleMood: 0.14,
      patienceMult: 0.85,
    },
    {
      id: 'richVein',
      name: 'Rikas malmisuoni',
      short: 'Halpa metalli',
      desc: 'Kaivokselta löytyi rikas suoni! {matName} maksaa tänään vain puolet normaalista hinnastaan.',
      effect: '{matName} -50 %',
      icon: 'gem',
      pickDiscountMat: true,
      discountMult: 0.5,
    },
    {
      id: 'caveIn',
      name: 'Kaivos sortui',
      short: 'Kaivossortuma',
      desc: 'Malmin saanti takkuaa: rauta ja teräs maksavat +40 %, mutta asiakkaat maksavat töistä +20 % enemmän.',
      effect: 'Rauta/teräs +40 %, työt +20 %',
      icon: 'fire',
      matCostMult: { iron: 1.40, steel: 1.40 },
      priceMult: 1.20,
    },
    {
      id: 'caravan',
      name: 'Karavaanin ohikulku',
      short: 'Karavaani',
      desc: 'Kaukokauppiaat etsivät hienoja metalleja. Pronssi-, hopea- ja damaskotöistä maksetaan tänään +25 %.',
      effect: 'Pronssi/hopea/damasko +25 %',
      icon: 'pouch',
      matBonus: { bronze: 1.25, silver: 1.25, damascus: 1.25, brass: 1.25 },
    },
    {
      id: 'inspection',
      name: 'Vartioston tarkastus',
      short: 'Tarkastus',
      desc: 'Kylän vartiosto arvioi sepän laatua. Yli 80 p. töistä saa tuplamaineen, mutta heikoista töistä sakotetaan.',
      effect: '80+ p. tuplamaine, <50 p. sakko',
      icon: 'star',
      customerBoost: ['guard', 'knight'],
      repHigh: 2,
      repLowPenalty: -1,
    },
    {
      id: 'armyMarch',
      name: 'Sotajoukko marssii ohi',
      short: 'Sotajoukko',
      desc: 'Sotilaat tarvitsevat pikaisia korjauksia aseisiinsa. Korjauksia tulee runsaasti ja niistä maksetaan +25 %.',
      effect: 'Paljon korjauksia, korjaus +25 %',
      icon: 'hammer',
      customerBoost: ['guard', 'knight'],
      repairChanceAdd: 0.35,
      repairBonus: 1.25,
      patienceMult: 1.15,
    },
    {
      id: 'feastEve',
      name: 'Pyhäpäivän aatto',
      short: 'Pyhäaatto',
      desc: 'Kylässä on rauhallinen tunnelma. Asiakkailla ei ole kiire: kärsivällisyys kuluu puolet hitaammin ja pinna kestää.',
      effect: 'Kärsivällisyys ×2, leppoisa päivä',
      icon: 'heart',
      gapMult: 1.35,
      patienceMult: 0.5,
      haggleMood: 0.16,
    },
  ];

  S.data = { MATERIALS, HILT_MATERIALS, ITEMS, WISHES, CUSTOMERS, UPGRADES, REP_TIERS, LINES, SPECIALS, EVENTS, fmt, wishScore, upgradeVal, repTier,
    DEFAULT_RECIPES, STAGE_NAMES, knows, learn, stagesFor, recipeList };
})();
