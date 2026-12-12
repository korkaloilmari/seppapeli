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
    },
  };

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
    },
    horseshoe: {
      id: 'horseshoe', name: 'Hevosenkenkä', part: 'hevosenkengän', gen: 'hevosenkengän',
      basePrice: 16, minRep: 0,
      units: { min: 1, max: 3, ideal: 2 }, hits: 10, grind: false, time: 90,
      shape: SHAPE_HORSESHOE, edge: null,
      wishes: ['durable', 'light', 'fast'],
    },
    axe: {
      id: 'axe', name: 'Kirves', part: 'kirveen', gen: 'kirveen',
      basePrice: 34, minRep: 8,
      units: { min: 2, max: 4, ideal: 3 }, hits: 14, grind: true, time: 130,
      shape: SHAPE_AXE, edge: rightEdge(SHAPE_AXE),
      wishes: ['sharp', 'durable', 'light', 'beautiful', 'fast'],
    },
    sword: {
      id: 'sword', name: 'Miekka', part: 'miekan', gen: 'miekan',
      basePrice: 75, minRep: 25,
      units: { min: 3, max: 6, ideal: 4 }, hits: 20, grind: true, time: 180,
      shape: SHAPE_SWORD, edge: bladeEdges(SHAPE_SWORD, 12),
      wishes: ['sharp', 'light', 'beautiful', 'durable', 'fast'],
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
  // ---------------------------------------------------------------------------
  const CUSTOMERS = [
    { id: 'villager', name: 'Kyläläinen', minRep: 0, items: ['nails', 'horseshoe'],
      budget: 1.0, patience: 1.0, toughness: 0.25, wishChance: 0.2, matChance: 0.05, repairChance: 0.25,
      names: ['Matti', 'Liisa', 'Pekka', 'Kaisa', 'Heikki', 'Anni', 'Juho', 'Elina', 'Olli', 'Marketta', 'Simo', 'Aino'],
      style: 'peasant', mats: ['iron'], favWishes: ['durable', 'fast'] },
    { id: 'farmer', name: 'Talollinen', minRep: 5, items: ['nails', 'horseshoe', 'axe'],
      budget: 1.1, patience: 0.95, toughness: 0.45, wishChance: 0.35, matChance: 0.1, repairChance: 0.3,
      names: ['Antti', 'Riitta', 'Jaakko', 'Maija', 'Tuomas', 'Kerttu', 'Lauri', 'Helka', 'Martti', 'Saara'],
      style: 'farmer', mats: ['iron', 'steel'], favWishes: ['durable', 'fast', 'sharp'] },
    { id: 'merchant', name: 'Kauppias', minRep: 15, items: ['nails', 'horseshoe', 'axe', 'sword'],
      budget: 1.3, patience: 0.8, toughness: 0.7, wishChance: 0.45, matChance: 0.35, repairChance: 0.15,
      names: ['Henrik', 'Margareta', 'Klaus', 'Agneta', 'Pietari', 'Brita', 'Hannu', 'Ulrika', 'Didrik', 'Gertrud'],
      style: 'merchant', mats: ['bronze', 'steel', 'silver'], favWishes: ['beautiful', 'fast', 'light'] },
    { id: 'guard', name: 'Vartija', minRep: 30, items: ['horseshoe', 'axe', 'sword'],
      budget: 1.25, patience: 0.75, toughness: 0.45, wishChance: 0.5, matChance: 0.3, repairChance: 0.35,
      names: ['Erkki', 'Sigfrid', 'Mikko', 'Ragnar', 'Jussi', 'Eino', 'Sven', 'Kustaa'],
      style: 'guard', mats: ['steel', 'iron'], favWishes: ['durable', 'sharp'] },
    { id: 'knight', name: 'Ritari', minRep: 50, items: ['sword', 'axe', 'horseshoe'],
      budget: 1.6, patience: 0.7, toughness: 0.35, wishChance: 0.65, matChance: 0.5, repairChance: 0.3,
      names: ['Herra Arvid', 'Herra Torkel', 'Herra Knut', 'Herra Sten', 'Rouva Kristina', 'Herra Måns', 'Rouva Ingeborg'],
      style: 'knight', mats: ['steel', 'silver'], favWishes: ['sharp', 'durable', 'light'] },
    { id: 'noble', name: 'Aatelinen', minRep: 75, items: ['sword', 'axe', 'horseshoe'],
      budget: 2.1, patience: 0.6, toughness: 0.3, wishChance: 0.8, matChance: 0.7, repairChance: 0.1,
      names: ['Kreivi Ulfsson', 'Kreivitär Elin', 'Vapaaherra Gyllen', 'Herttuatar Sofia', 'Paroni Leijona', 'Kreivi Hornsköld'],
      style: 'noble', mats: ['silver', 'bronze', 'steel'], favWishes: ['beautiful', 'light', 'sharp'] },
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
      { cost: 130, val: 1.5,  name: 'Öljyallas' },
      { cost: 340, val: 1.75, name: 'Lähdevesiallas' } ] },
    grind: { name: 'Hiomakivi', desc: 'Hionta terävöittää nopeammin', levels: [
      { cost: 0,   val: 1.0,  name: 'Kovasin' },
      { cost: 55,  val: 1.25, name: 'Kammella pyörivä kivi' },
      { cost: 150, val: 1.55, name: 'Polkukivi' },
      { cost: 380, val: 1.9,  name: 'Vesirattaan kivi' } ] },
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
    { min: 0,  name: 'Kylänseppä' },
    { min: 20, name: 'Tunnettu seppä' },
    { min: 45, name: 'Mestariseppä' },
    { min: 75, name: 'Kuninkaan seppä' },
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
  //   Muissa kentissä ei placeholdereita.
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
  };

  // '{price}' -> vars.price. Puuttuva muuttuja jätetään ennalleen.
  function fmt(str, vars) {
    if (typeof str !== 'string') return '';
    if (!vars) return str;
    return str.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : m));
  }

  S.data = { MATERIALS, ITEMS, WISHES, CUSTOMERS, UPGRADES, REP_TIERS, LINES, fmt, wishScore, upgradeVal, repTier };
})();
