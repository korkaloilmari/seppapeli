// Sepän paja / Tao & Tingi – Sepän kronikka:
// 19 saavutusta, mestariteosgalleria (95+ nimeäminen), esinekirja ja oma 5×5 sepänleima.
// Täysin itsenäinen moduuli: käärii S.setScene, S.hud ja S.fx.draw ilman muutoksia muihin tiedostoihin.
window.S = window.S || {};
(() => {
  const S = window.S;
  const STORE_KEY = 'seppa_chronicle_v1';

  // ---------------------------------------------------------------------------
  // 19 valittua saavutusta
  // ---------------------------------------------------------------------------
  const ACHS = [
    { id: 'first_forge',     name: 'Ensimmäinen kipinä', desc: 'Valmista ensimmäinen esineesi.' },
    { id: 'perfect_100',     name: 'Täydellinen taonta', desc: 'Saa täydet 100/100 laatu esineestä.' },
    { id: 'master_class',    name: 'Mestariluokka',      desc: 'Tao 5 esinettä vähintään 90 laadulla.', goal: 5, stat: 'highQuality90' },
    { id: 'tough_haggler',   name: 'Kova tinkijä',       desc: 'Myy esine vähintään +40 % yli perushinnan.' },
    { id: 'flawless_day',    name: 'Virheetön päivä',    desc: 'Päivä läpi ilman puutteita tai suuttuneita.' },
    { id: 'gold_finger',     name: 'Kultasormi',         desc: 'Tienaa yli 500 mk yhden päivän aikana.' },
    { id: 'merchant_friend', name: 'Kauppiaan kaveri',   desc: 'Osta 5 kertaa kiertelevältä kauppiaalta.', goal: 5, stat: 'merchantBuys' },
    { id: 'rich_smith',      name: 'Rikas seppä',        desc: 'Kerää kassaan 2 000 mk samanaikaisesti.' },
    { id: 'damascus_master', name: 'Damaskomestari',     desc: 'Tao damaskoteräksinen esine (laatu 85+).' },
    { id: 'blued_blade',     name: 'Sinistetty terä',    desc: 'Tee lämpösinistys ja kiillotus (laatu 85+).' },
    { id: 'own_mark',        name: 'Oma leima',          desc: 'Piirrä 5×5 sepänleima ja lyö se työhön.' },
    { id: 'master_tools',    name: 'Mestarityökalut',    desc: 'Päivitä mikä tahansa työkalu maksimitasolle.' },
    { id: 'recipe_collector',name: 'Reseptinkerääjä',    desc: 'Opi vähintään 10 eri reseptiä.', goal: 10, stat: 'recipesMax' },
    { id: 'jack_of_all',     name: 'Monitaituri',        desc: 'Tao vähintään 10 erilaista esinettä.', goal: 10, stat: 'distinctItems' },
    { id: 'king_favorite',   name: 'Kuninkaan suosikki', desc: 'Suorita kuninkaan haaste kunnialla.' },
    { id: 'village_legend',  name: 'Kylän legenda',      desc: 'Saavuta korkein mainetaso.' },
    { id: 'charred_sale',    name: 'Hiiltynyt kauppa',   desc: 'Polta metalli, mutta saa työ silti kaupaksi!', secret: true },
    { id: 'last_second',     name: 'Viime sekunnilla',   desc: 'Myy työ kun kärsivällisyyttä on alle 15 %.', secret: true },
    { id: 'diligent_repair', name: 'Ahkera korjaaja',    desc: 'Korjaa 5 asiakkaiden rikkinäistä esinettä.', goal: 5, stat: 'repairs' },
  ];
  const ACH_BY_ID = {};
  for (const a of ACHS) ACH_BY_ID[a.id] = a;

  const MARK_PRESETS = {
    Alasin: [
      1,1,1,1,1,
      0,1,1,1,0,
      0,0,1,0,0,
      0,1,1,1,0,
      1,1,1,1,1,
    ],
    Miekka: [
      0,0,1,0,0,
      0,0,1,0,0,
      0,0,1,0,0,
      0,1,1,1,0,
      0,0,1,0,0,
    ],
    Kruunu: [
      1,0,1,0,1,
      1,1,1,1,1,
      1,1,1,1,1,
      0,1,1,1,0,
      0,0,0,0,0,
    ],
    Riimu: [
      0,1,0,1,0,
      0,1,1,0,0,
      0,1,0,1,0,
      0,1,1,0,0,
      0,1,0,0,0,
    ],
  };

  const MASTER_NAMES = [
    'Pohjan Terä', 'Aamurusko', 'Tulen Kieli', 'Sudenhammas', 'Kylän Kilpi',
    'Talven Viima', 'Ukkosen Vasara', 'Kultakipinä', 'Kuninkaan Tahto', 'Rautakynsi',
    'Yön Kipinä', 'Haltijan Laita', 'Valkea Salama', 'Karhun Koura', 'Hiilloksen Sydän',
  ];

  // ---------------------------------------------------------------------------
  // Tallennus (pysyy yli tallennusten localStoragessa)
  // ---------------------------------------------------------------------------
  function defaultData() {
    return {
      v: 1,
      unlocked: {},
      stats: {
        forged: 0,
        highQuality90: 0,
        repairs: 0,
        merchantBuys: 0,
        bestQuality: 0,
        bestSale: 0,
        bestDayEarned: 0,
        totalEarned: 0,
        recipesMax: 0,
        distinctItems: 0,
      },
      items: {},     // itemId -> { count, bestQ, bestPaid }
      hall: [],      // top 4: { id, item, material, quality, paid, day, name, mark }
      mark: new Array(25).fill(0),
      markDrawn: false,
    };
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return defaultData();
      const d = JSON.parse(raw);
      const base = defaultData();
      if (d && typeof d === 'object') {
        base.unlocked = (d.unlocked && typeof d.unlocked === 'object') ? d.unlocked : {};
        base.stats = Object.assign(base.stats, d.stats || {});
        base.items = (d.items && typeof d.items === 'object') ? d.items : {};
        base.hall = Array.isArray(d.hall) ? d.hall.slice(0, 4) : [];
        if (Array.isArray(d.mark) && d.mark.length === 25) base.mark = d.mark.map((x) => (x ? 1 : 0));
        base.markDrawn = !!d.markDrawn || base.mark.some((x) => x);
      }
      return base;
    } catch (e) {
      return defaultData();
    }
  }

  function saveData() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(D)); } catch (e) { /* */ }
  }

  let D = loadData();

  // ---------------------------------------------------------------------------
  // Ilmoitukset (toast) ja tila
  // ---------------------------------------------------------------------------
  const toasts = []; // { title, desc, t, dur }
  let open = false;
  let tab = 'achs'; // 'achs' | 'hall' | 'items' | 'mark'
  let page = 0;
  let namingWorkId = null; // jos nimetään 95+ mestariteosta
  let namingText = '';
  let lastForged = null;   // { hallId, item, material, quality, flaws, repair, baseVal }
  let lastLogLen = 0;
  let lastDayChecked = -1;
  let dayHadFlaw = false;
  let dayHadAngry = false;
  let lastMerchantOrderId = -1;
  let lastMerchantBought = 0;
  let lastPatienceRatio = 1;
  let modalJustToggled = false;

  function sfx(name) {
    try { if (S.audio && S.audio.sfx) S.audio.sfx(name); } catch (e) { /* */ }
  }

  function unlock(id) {
    const a = ACH_BY_ID[id];
    if (!a || D.unlocked[id]) return false;
    D.unlocked[id] = { at: Date.now(), day: (S.state && S.state.day) || 1 };
    saveData();
    toasts.push({ title: 'Saavutus: ' + a.name, desc: a.desc, t: 0, dur: 4.4 });
    sfx('upgrade');
    return true;
  }

  function unlockedCount() {
    let n = 0;
    for (const a of ACHS) if (D.unlocked[a.id]) n++;
    return n;
  }

  function markHasPixels(m) {
    return Array.isArray(m) && m.some((x) => x);
  }

  function itemInfo(id) {
    const map = S.data && S.data.ITEMS;
    if (map && map[id]) return map[id];
    return { name: id || 'Esine', baseValue: 30 };
  }

  function matInfo(id) {
    const map = S.data && S.data.MATERIALS;
    if (map && map[id]) return map[id];
    return { name: id || 'Rauta', value: 1 };
  }

  function estimateBasePrice(res) {
    const it = itemInfo(res.item);
    const mat = matInfo(res.material);
    const bv = Number(it.baseValue || it.price || 35);
    const mv = Number(mat.value || 1);
    const qf = 0.55 + 0.85 * ((Number(res.quality) || 50) / 100);
    const rf = res.repair ? 0.55 : 1;
    return Math.max(10, Math.round(bv * mv * qf * rf));
  }

  // ---------------------------------------------------------------------------
  // Takomistuloksen kirjaaminen
  // ---------------------------------------------------------------------------
  function onForgeComplete(res) {
    if (!res || res.quality == null) return;
    const q = Math.round(Number(res.quality) || 0);
    const day = (S.state && S.state.day) || 1;
    const flaws = Array.isArray(res.flaws) ? res.flaws : [];

    D.stats.forged++;
    if (q > D.stats.bestQuality) D.stats.bestQuality = q;
    if (q >= 90) D.stats.highQuality90++;
    if (res.repair) D.stats.repairs++;
    if (flaws.length > 0) dayHadFlaw = true;

    const itId = res.item || 'nails';
    if (!D.items[itId]) D.items[itId] = { count: 0, bestQ: 0, bestPaid: 0 };
    D.items[itId].count++;
    if (q > D.items[itId].bestQ) D.items[itId].bestQ = q;
    D.stats.distinctItems = Object.keys(D.items).length;

    // Lisätään mestariteosgalleriaan (Top 4)
    const stamped = D.markDrawn && markHasPixels(D.mark);
    const entry = {
      id: 'w_' + Date.now() + '_' + Math.floor(Math.random() * 999),
      item: itId,
      material: res.material || 'iron',
      quality: q,
      paid: 0,
      day,
      name: '',
      mark: stamped ? D.mark.slice() : null,
    };
    D.hall.push(entry);
    D.hall.sort((a, b) => (b.quality - a.quality) || (b.paid - a.paid));
    if (D.hall.length > 4) D.hall.length = 4;

    lastForged = {
      hallId: entry.id,
      item: itId,
      material: res.material || 'iron',
      quality: q,
      flaws: flaws.slice(),
      repair: !!res.repair,
      baseVal: estimateBasePrice(res),
      consumed: false,
    };

    // Saavutustarkistukset
    unlock('first_forge');
    if (q >= 100) unlock('perfect_100');
    if (D.stats.highQuality90 >= 5) unlock('master_class');
    if (res.material === 'damascus' && q >= 85) unlock('damascus_master');
    if (res.scores && res.scores.polish != null && res.scores.polish >= 85) unlock('blued_blade');
    else if (res.polishTint && q >= 85) unlock('blued_blade');
    if (stamped) unlock('own_mark');
    if (D.stats.distinctItems >= 10) unlock('jack_of_all');
    if (D.stats.repairs >= 5) unlock('diligent_repair');

    // Jos 95+ laatu, ilmoitetaan mahdollisuudesta nimetä mestariteos Kronikassa
    if (q >= 95) {
      toasts.push({
        title: 'Mestariteos (' + q + '/100)!',
        desc: 'Paina K nimetäksesi työsi Kronikassa.',
        t: 0,
        dur: 4.5,
      });
    }
    saveData();
  }

  // ---------------------------------------------------------------------------
  // Jatkuva tarkkailu (kaupat, rahat, reseptit, työkalut, maine, päivän loppu)
  // ---------------------------------------------------------------------------
  function checkGlobalState() {
    const st = S.state;
    if (!st) return;

    // Päivän vaihtuminen nollaa päiväkohtaiset virheliput
    const day = Number(st.day) || 1;
    if (day !== lastDayChecked) {
      lastDayChecked = day;
      dayHadFlaw = false;
      dayHadAngry = false;
      lastLogLen = (st.today && Array.isArray(st.today.log)) ? st.today.log.length : 0;
    }

    // Kassavarat
    if ((Number(st.money) || 0) >= 2000) unlock('rich_smith');

    // Päivän tienesti
    const earned = (st.today && Number(st.today.earned)) || 0;
    if (earned > D.stats.bestDayEarned) { D.stats.bestDayEarned = earned; saveData(); }
    if (earned >= 500) unlock('gold_finger');

    // Reseptit
    if (st.recipes && typeof st.recipes === 'object') {
      let rc = 0;
      for (const k in st.recipes) if (st.recipes[k]) rc++;
      if (rc > D.stats.recipesMax) { D.stats.recipesMax = rc; saveData(); }
      if (rc >= 10) unlock('recipe_collector');
    }

    // Työkalut maksimitasolla
    if (st.upgrades && typeof st.upgrades === 'object') {
      const upMeta = (S.data && S.data.UPGRADES) || {};
      for (const k in st.upgrades) {
        const lvl = Number(st.upgrades[k]) || 0;
        const maxLvl = (upMeta[k] && Array.isArray(upMeta[k].levels)) ? upMeta[k].levels.length - 1 : 3;
        if (maxLvl > 0 && lvl >= maxLvl) { unlock('master_tools'); break; }
      }
    }

    // Kuninkaan suosikki & Kylän legenda
    if (st.royalTitle) unlock('king_favorite');
    const rep = Number(st.rep) || 0;
    const tiers = (S.data && S.data.REP_TIERS) || [];
    const topMin = tiers.length ? (tiers[tiers.length - 1].min || 100) : 100;
    if (rep >= topMin) unlock('village_legend');

    // Kiertelevän kauppiaan ostot
    const cur = S.shop && S.shop.current;
    if (cur && cur.merchant && Array.isArray(cur.offers)) {
      if (cur.id !== lastMerchantOrderId) {
        lastMerchantOrderId = cur.id;
        lastMerchantBought = cur.offers.filter((x) => x && x.bought).length;
      } else {
        const nowBought = cur.offers.filter((x) => x && x.bought).length;
        if (nowBought > lastMerchantBought) {
          D.stats.merchantBuys += (nowBought - lastMerchantBought);
          lastMerchantBought = nowBought;
          if (D.stats.merchantBuys >= 5) unlock('merchant_friend');
          saveData();
        }
      }
    }

    // Asiakkaan kärsivällisyyden seuranta ennen myyntiä
    if (cur && !cur.merchant && cur.customer) {
      const c = cur.customer;
      const p = c.maxPatience ? (c.patience / c.maxPatience) : c.patience;
      if (isFinite(p)) lastPatienceRatio = Math.max(0, Math.min(1, p));
    }

    // Päivän tapahtumaloki (myynnit & vihaiset lähdöt)
    const log = (st.today && Array.isArray(st.today.log)) ? st.today.log : [];
    if (log.length > lastLogLen) {
      for (let i = lastLogLen; i < log.length; i++) {
        const e = log[i];
        if (!e) continue;
        const paid = Number(e.paid) || 0;
        const note = String(e.note || '').toLowerCase();
        if (paid <= 0 && (note.indexOf('lähti') >= 0 || note.indexOf('herm') >= 0 || note.indexOf('kielt') >= 0 || note.indexOf('suutt') >= 0)) {
          dayHadAngry = true;
        }
        if (paid > 0) {
          D.stats.totalEarned += paid;
          if (paid > D.stats.bestSale) D.stats.bestSale = paid;

          if (lastForged && !lastForged.consumed) {
            lastForged.consumed = true;
            const itRec = D.items[lastForged.item];
            if (itRec && paid > itRec.bestPaid) itRec.bestPaid = paid;
            // Päivitä hall-of-fame-kortin myyntihinta
            const hItem = D.hall.find((h) => h.id === lastForged.hallId);
            if (hItem) hItem.paid = paid;

            // Kova tinkijä: vähintään +40 % yli perushinnan!
            if (lastForged.baseVal > 0 && paid >= lastForged.baseVal * 1.40) {
              unlock('tough_haggler');
            }
            // Hiiltynyt kauppa: Palanut kohta mutta meni silti kaupaksi!
            if (lastForged.flaws.indexOf('Palanut kohta') >= 0) {
              unlock('charred_sale');
            }
            // Viime sekunnilla: kärsivällisyys alle 15 %
            if (lastPatienceRatio > 0 && lastPatienceRatio < 0.15) {
              unlock('last_second');
            }
          }
          saveData();
        }
      }
      lastLogLen = log.length;
    }
  }

  function onDayEnd() {
    const st = S.state;
    if (!st || !st.today) return;
    if ((Number(st.today.earned) || 0) >= 500) unlock('gold_finger');
    if ((Number(st.today.served) || 0) >= 1 && !dayHadFlaw && !dayHadAngry) {
      unlock('flawless_day');
    }
  }

  // ---------------------------------------------------------------------------
  // Kääritään S.setScene
  // ---------------------------------------------------------------------------
  if (typeof S.setScene === 'function') {
    const origSetScene = S.setScene;
    S.setScene = function wrappedSetScene(name, params) {
      if (name === 'forge' && params && typeof params.onDone === 'function' && !(params.order && params.order.devTest)) {
        const origOnDone = params.onDone;
        params = Object.assign({}, params, {
          onDone: (res) => {
            try { onForgeComplete(res); } catch (e) { /* */ }
            return origOnDone(res);
          },
        });
      }
      if (name === 'dayEnd') {
        try { onDayEnd(); } catch (e) { /* */ }
      }
      return origSetScene.call(this, name, params);
    };
  }

  // ---------------------------------------------------------------------------
  // Ticker + näppäimistö (K avaa/sulkee, Esc sulkee, nimisyöttö)
  // ---------------------------------------------------------------------------
  function chronicleTick(dt) {
    dt = Math.min(0.1, Math.max(0, Number(dt) || 0));
    modalJustToggled = false;
    checkGlobalState();
    for (let i = toasts.length - 1; i >= 0; i--) {
      toasts[i].t += dt;
      if (toasts[i].t >= toasts[i].dur) toasts.splice(i, 1);
    }
  }
  S.tickers = S.tickers || [];
  S.tickers.push(chronicleTick);

  window.addEventListener('keydown', (e) => {
    if (S.devOpen || (S.tut && S.tut.isOpen && S.tut.isOpen())) return;

    // Jos nimetään mestariteosta
    if (namingWorkId) {
      if (e.code === 'Escape') {
        e.preventDefault(); e.stopPropagation();
        namingWorkId = null; namingText = '';
        sfx('click');
        return;
      }
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault(); e.stopPropagation();
        const w = D.hall.find((h) => h.id === namingWorkId);
        if (w) { w.name = namingText.trim().slice(0, 22); saveData(); }
        namingWorkId = null; namingText = '';
        sfx('pickup');
        return;
      }
      if (e.code === 'Backspace') {
        e.preventDefault(); e.stopPropagation();
        namingText = namingText.slice(0, -1);
        return;
      }
      if (e.key && e.key.length === 1 && namingText.length < 22) {
        e.preventDefault(); e.stopPropagation();
        namingText += e.key;
        return;
      }
      return;
    }

    if (open && e.code === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      open = false; modalJustToggled = true;
      sfx('click');
      return;
    }
    if (e.code === 'KeyK' && S.scene !== 'forge') {
      e.preventDefault(); e.stopPropagation();
      open = !open; modalJustToggled = true;
      sfx('click');
    }
  }, true);

  // ---------------------------------------------------------------------------
  // Piirto: 5×5 sepänleima, HUD-nappi, toast-ilmoitus ja Kronikka-ikkuna
  // ---------------------------------------------------------------------------
  function drawStamp(ctx, mark, x, y, pxSize, col, bg) {
    if (bg) S.rect(x - 1, y - 1, pxSize * 5 + 2, pxSize * 5 + 2, bg);
    if (!Array.isArray(mark)) return;
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        if (mark[r * 5 + c]) S.rect(x + c * pxSize, y + r * pxSize, pxSize, pxSize, col || '#ffd27a');
      }
    }
  }

  function drawToasts(ctx) {
    if (!toasts.length) return;
    const t = toasts[0];
    const enter = Math.min(1, t.t / 0.25);
    const exit = Math.min(1, Math.max(0, (t.dur - t.t) / 0.35));
    const a = enter * exit;
    const bw = 270, bh = 34;
    const bx = Math.round((S.W - bw) / 2);
    const by = Math.round(24 - (1 - enter) * 14);
    ctx.save();
    ctx.globalAlpha = a;
    S.panel(bx, by, bw, bh, 'wood');
    S.rect(bx + 2, by + 2, bw - 4, 1, '#ffd27a');
    S.text(t.title, bx + bw / 2, by + 6, { align: 'center', color: '#ffd27a' });
    S.text(t.desc, bx + bw / 2, by + 18, { align: 'center', color: '#f4e9d8' });
    ctx.restore();
  }

  function drawChronicleModal(ctx) {
    // Himmennetty tausta
    S.rect(0, 0, S.W, S.H, 'rgba(8,5,4,0.74)');

    const px = 28, py = 22, pw = 584, ph = 316;
    S.panel(px, py, pw, ph, 'wood');
    S.text('Sepän kronikka', S.W / 2, py + 9, { align: 'center', scale: 2, color: '#ffd27a' });

    if (S.button('chr_close', px + pw - 62, py + 8, 52, 18, 'Sulje', { small: true }) && !modalJustToggled) {
      open = false; namingWorkId = null; sfx('click'); return;
    }

    // Välilehdet
    const tabs = [
      ['achs', 'Saavutukset (' + unlockedCount() + '/' + ACHS.length + ')'],
      ['hall', 'Mestariteokset'],
      ['items', 'Esinekirja'],
      ['mark', 'Sepänleima'],
    ];
    let tx = px + 12;
    const ty = py + 32;
    for (const [id, lbl] of tabs) {
      const tw = Math.max(96, S.textWidth(lbl) + 18);
      if (S.button('chr_tab_' + id, tx, ty, tw, 18, lbl, { small: true, active: tab === id })) {
        tab = id; page = 0; namingWorkId = null; sfx('click');
      }
      tx += tw + 6;
    }

    const bx = px + 12, by = py + 56, bw = pw - 24, bh = ph - 68;
    S.panel(bx, by, bw, bh, 'dark');

    if (tab === 'achs') {
      const perPage = 8;
      const pages = Math.max(1, Math.ceil(ACHS.length / perPage));
      page = Math.max(0, Math.min(pages - 1, page));
      const slice = ACHS.slice(page * perPage, (page + 1) * perPage);
      const colW = Math.floor((bw - 24) / 2);
      const rowH = 50;

      for (let i = 0; i < slice.length; i++) {
        const a = slice[i];
        const col = i % 2, row = Math.floor(i / 2);
        const cx = bx + 8 + col * (colW + 8);
        const cy = by + 8 + row * (rowH + 5);
        const got = !!D.unlocked[a.id];
        S.rect(cx, cy, colW, rowH, got ? '#2e2214' : '#1b1410');
        S.rect(cx, cy, colW, 1, got ? '#c89b44' : '#3a2c22');
        S.rect(cx, cy + rowH - 1, colW, 1, '#0e0906');

        // Pieni mitali-ikoni
        const mx = cx + 12, my = cy + 16;
        S.rect(mx - 5, my - 5, 10, 10, got ? '#e8b040' : '#3a3028');
        S.rect(mx - 3, my - 3, 6, 6, got ? '#fff0a8' : '#241c16');
        if (got) S.rect(mx - 1, my - 1, 2, 2, '#9a5a10');

        const hidden = a.secret && !got;
        const title = hidden ? 'Salainen saavutus' : a.name;
        const desc = hidden ? '??? (Pelaamalla selviää!)' : a.desc;
        S.text(title, cx + 26, cy + 6, { color: got ? '#ffd27a' : '#8a7a68' });
        const dLines = S.wrap(desc, colW - 34);
        dLines.slice(0, 2).forEach((l, li) => S.text(l, cx + 26, cy + 18 + li * 10, { color: got ? '#e8dcc8' : '#6c5f52' }));

        if (a.goal && !got) {
          const curVal = Math.min(a.goal, Number(D.stats[a.stat]) || 0);
          S.text(curVal + '/' + a.goal, cx + colW - 8, cy + 6, { align: 'right', color: '#a89270' });
        } else if (got) {
          S.text('OK', cx + colW - 8, cy + 6, { align: 'right', color: '#9fe07a' });
        }
      }

      // Sivutus
      S.text('Sivu ' + (page + 1) + ' / ' + pages, bx + bw / 2, by + bh - 16, { align: 'center', color: '#c8b08a' });
      if (S.button('chr_prev', bx + 10, by + bh - 22, 64, 16, '< Edell.', { small: true, enabled: page > 0 }) && page > 0) {
        page--; sfx('click');
      }
      if (S.button('chr_next', bx + bw - 74, by + bh - 22, 64, 16, 'Seur. >', { small: true, enabled: page < pages - 1 }) && page < pages - 1) {
        page++; sfx('click');
      }
    } else if (tab === 'hall') {
      // Yläosa: elinikäiset ennätykset
      const st = D.stats;
      S.text('Ennätykset', bx + 10, by + 8, { color: '#ffd27a' });
      const recs = [
        ['Paras laatu:', st.bestQuality + '/100'],
        ['Kallein kauppa:', S.fmtMoney ? S.fmtMoney(st.bestSale) : (st.bestSale + ' mk')],
        ['Paras päivä:', S.fmtMoney ? S.fmtMoney(st.bestDayEarned) : (st.bestDayEarned + ' mk')],
        ['Taottuja töitä:', String(st.forged)],
        ['Korjauksia:', String(st.repairs)],
      ];
      for (let i = 0; i < recs.length; i++) {
        const rx = bx + 10 + (i % 3) * 182;
        const ry = by + 22 + Math.floor(i / 3) * 12;
        S.text(recs[i][0] + ' ' + recs[i][1], rx, ry, { color: '#e8dcc8' });
      }
      S.rect(bx + 8, by + 50, bw - 16, 1, '#3a2a20');
      S.text('Parhaat mestariteokset (Top 4)', bx + 10, by + 56, { color: '#ffd27a' });

      if (!D.hall.length) {
        S.text('Ei vielä taottuja töitä. Aloita takominen!', bx + bw / 2, by + 120, { align: 'center', color: '#8a7a68' });
      } else {
        const cw = Math.floor((bw - 24) / 2), ch = 82;
        for (let i = 0; i < D.hall.length; i++) {
          const w = D.hall[i];
          const col = i % 2, row = Math.floor(i / 2);
          const cx = bx + 8 + col * (cw + 8);
          const cy = by + 70 + row * (ch + 6);
          S.rect(cx, cy, cw, ch, '#261b12');
          S.rect(cx, cy, cw, 1, w.quality >= 95 ? '#ffd27a' : '#4a3828');

          // Pikselikuva
          if (S.spr && S.spr.drawItem) {
            try { S.spr.drawItem(ctx, w.item, w.material, cx + 34, cy + 40, { scale: 1.5, quality: w.quality }); } catch (e) { /* */ }
          }
          // Sepänleima kortin vasemmassa alakulmassa
          if (w.mark) drawStamp(ctx, w.mark, cx + 6, cy + ch - 18, 2, '#ffd27a', '#160e08');

          const it = itemInfo(w.item);
          const mat = matInfo(w.material);
          const heading = w.name ? ('"' + w.name + '"') : it.name;
          S.text(heading, cx + 68, cy + 8, { color: w.name ? '#ffe89a' : '#f4e9d8' });
          S.text((w.name ? it.name + ' · ' : '') + (mat.name || w.material), cx + 68, cy + 20, { color: '#b8a080' });
          S.text('Laatu: ' + w.quality + '/100', cx + 68, cy + 34, { color: w.quality >= 90 ? '#9fe07a' : '#ffd27a' });
          S.text('Hinta: ' + (w.paid ? (S.fmtMoney ? S.fmtMoney(w.paid) : w.paid + ' mk') : '-') + '  (Pv ' + w.day + ')', cx + 68, cy + 46, { color: '#c8b08a' });

          if (w.quality >= 95) {
            const lbl = w.name ? 'Muuta nimi' : 'Nimeä (95+)';
            if (S.button('chr_name_' + i, cx + 68, cy + 60, 86, 16, lbl, { small: true })) {
              namingWorkId = w.id;
              namingText = w.name || '';
              sfx('click');
            }
          }
        }
      }

      // Nimisyöttödialogi päällä
      if (namingWorkId) {
        const nx = 160, ny = 122, nw = 320, nh = 104;
        S.panel(nx, ny, nw, nh, 'wood');
        S.text('Nimeä mestariteos', S.W / 2, ny + 10, { align: 'center', color: '#ffd27a' });
        S.rect(nx + 18, ny + 28, nw - 36, 20, '#140e0a');
        S.rect(nx + 18, ny + 28, nw - 36, 1, '#c89b44');
        const caret = Math.floor(((S.time && S.time.t) || 0) * 2) % 2 === 0 ? '|' : '';
        S.text(namingText + caret, nx + 24, ny + 35, { color: '#fff0c8' });
        if (S.button('chr_rand_name', nx + 18, ny + 56, 94, 18, 'Arvo nimi', { small: true })) {
          namingText = MASTER_NAMES[Math.floor(Math.random() * MASTER_NAMES.length)];
          sfx('click');
        }
        if (S.button('chr_save_name', nx + 120, ny + 56, 90, 18, 'Tallenna', { small: true, active: true })) {
          const w = D.hall.find((h) => h.id === namingWorkId);
          if (w) { w.name = namingText.trim().slice(0, 22); saveData(); }
          namingWorkId = null; namingText = '';
          sfx('pickup');
        }
        if (S.button('chr_cancel_name', nx + 218, ny + 56, 84, 18, 'Peruuta', { small: true })) {
          namingWorkId = null; namingText = ''; sfx('click');
        }
        S.text('Kirjoita näppäimistöllä ja paina Enter', S.W / 2, ny + 82, { align: 'center', color: '#a89270' });
      }
    } else if (tab === 'items') {
      const allItems = (S.data && S.data.ITEMS) ? Object.keys(S.data.ITEMS) : Object.keys(D.items);
      const perPage = 9;
      const pages = Math.max(1, Math.ceil(allItems.length / perPage));
      page = Math.max(0, Math.min(pages - 1, page));
      const slice = allItems.slice(page * perPage, (page + 1) * perPage);

      S.text('Esine', bx + 42, by + 8, { color: '#ffd27a' });
      S.text('Taottu', bx + 230, by + 8, { color: '#ffd27a' });
      S.text('Paras laatu', bx + 320, by + 8, { color: '#ffd27a' });
      S.text('Kallein myynti', bx + 440, by + 8, { color: '#ffd27a' });
      S.rect(bx + 8, by + 20, bw - 16, 1, '#3a2a20');

      for (let i = 0; i < slice.length; i++) {
        const id = slice[i];
        const it = itemInfo(id);
        const rec = D.items[id];
        const ry = by + 25 + i * 22;
        if (i % 2 === 1) S.rect(bx + 8, ry - 2, bw - 16, 20, 'rgba(255,220,170,0.03)');
        if (rec && S.spr && S.spr.drawItem) {
          try { S.spr.drawItem(ctx, id, 'iron', bx + 22, ry + 7, { scale: 0.7, quality: rec.bestQ }); } catch (e) { /* */ }
        }
        S.text(it.name || id, bx + 42, ry + 4, { color: rec ? '#f4e9d8' : '#6c5f52' });
        S.text(rec ? String(rec.count) + ' kpl' : '-', bx + 230, ry + 4, { color: rec ? '#e8dcc8' : '#5a4e42' });
        S.text(rec ? (rec.bestQ + '/100') : '-', bx + 320, ry + 4, { color: rec && rec.bestQ >= 90 ? '#9fe07a' : rec ? '#ffd27a' : '#5a4e42' });
        S.text(rec && rec.bestPaid ? (S.fmtMoney ? S.fmtMoney(rec.bestPaid) : rec.bestPaid + ' mk') : '-', bx + 440, ry + 4, { color: rec && rec.bestPaid ? '#ffd27a' : '#5a4e42' });
      }

      S.text('Sivu ' + (page + 1) + ' / ' + pages, bx + bw / 2, by + bh - 16, { align: 'center', color: '#c8b08a' });
      if (S.button('chr_iprev', bx + 10, by + bh - 22, 64, 16, '< Edell.', { small: true, enabled: page > 0 }) && page > 0) {
        page--; sfx('click');
      }
      if (S.button('chr_inext', bx + bw - 74, by + bh - 22, 64, 16, 'Seur. >', { small: true, enabled: page < pages - 1 }) && page < pages - 1) {
        page++; sfx('click');
      }
    } else if (tab === 'mark') {
      S.text('Piirrä oma 5×5 sepänleima (klik klik!)', bx + 16, by + 12, { color: '#ffd27a' });
      S.text('Leima lyödään automaattisesti mestariteoksiisi.', bx + 16, by + 24, { color: '#c8b08a' });

      const gx = bx + 24, gy = by + 44, cell = 30;
      S.rect(gx - 4, gy - 4, cell * 5 + 8, cell * 5 + 8, '#100a06');
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          const idx = r * 5 + c;
          const x0 = gx + c * cell, y0 = gy + r * cell;
          const on = !!D.mark[idx];
          const hov = S.hover && S.hover(x0 + 1, y0 + 1, cell - 2, cell - 2);
          S.rect(x0 + 1, y0 + 1, cell - 2, cell - 2, on ? '#e8b244' : (hov ? '#3a2c20' : '#241a12'));
          if (on) S.rect(x0 + 3, y0 + 3, cell - 6, 3, '#fff0b0');
          if (hov && S.input && S.input.pressed) {
            D.mark[idx] = on ? 0 : 1;
            D.markDrawn = markHasPixels(D.mark);
            saveData();
            sfx('click');
          }
        }
      }

      // Esikatselu rautamedaljongissa
      const ex = bx + 230, ey = by + 48;
      S.text('Esikatselu kuumassa raudassa:', ex, ey - 8, { color: '#e8dcc8' });
      S.rect(ex, ey + 6, 96, 96, '#3a3430');
      S.rect(ex + 2, ey + 8, 92, 92, '#282220');
      drawStamp(ctx, D.mark, ex + 23, ey + 29, 10, '#ffae42', '#1a120e');

      // Valmiit mallit + tyhjennys
      S.text('Valmiit mallit:', ex, ey + 114, { color: '#ffd27a' });
      let px0 = ex;
      for (const name of Object.keys(MARK_PRESETS)) {
        if (S.button('chr_pre_' + name, px0, ey + 128, 66, 18, name, { small: true })) {
          D.mark = MARK_PRESETS[name].slice();
          D.markDrawn = true;
          saveData();
          sfx('click');
        }
        px0 += 72;
      }
      if (S.button('chr_clear_mark', ex, ey + 154, 92, 18, 'Tyhjennä', { small: true })) {
        D.mark = new Array(25).fill(0);
        D.markDrawn = false;
        saveData();
        sfx('click');
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Kääritään S.hud (lisätään Kronikka-nappi yläpalkkiin) ja S.fx.draw (overlay)
  // ---------------------------------------------------------------------------
  if (typeof S.hud === 'function') {
    const origHud = S.hud;
    S.hud = function wrappedHud(ctx) {
      origHud.call(this, ctx);
      if (S.scene !== 'forge' && !S.devOpen) {
        const lbl = 'Kronikka ' + unlockedCount() + '/' + ACHS.length;
        const w = Math.max(76, S.textWidth(lbl) + 12);
        if (S.button('hud_chronicle', 356, 3, w, 14, lbl, { small: true, active: open }) && !modalJustToggled) {
          open = !open;
          modalJustToggled = true;
          sfx('click');
        }
      }
    };
  }

  if (S.fx && typeof S.fx.draw === 'function') {
    const origFxDraw = S.fx.draw;
    S.fx.draw = function wrappedFxDraw(ctx) {
      origFxDraw.call(this, ctx);
      // Aloitusruudun Kronikka-nappi oikeassa yläkulmassa
      if (S.scene === 'title' && !open && !S.devOpen) {
        const lbl = 'Kronikka (' + unlockedCount() + '/' + ACHS.length + ')';
        const w = Math.max(92, S.textWidth(lbl) + 14);
        if (S.button('title_chronicle', S.W - w - 10, 8, w, 18, lbl, { small: true }) && !modalJustToggled) {
          open = true; modalJustToggled = true; sfx('click');
        }
      }
      if (open && !S.devOpen) {
        drawChronicleModal(ctx);
      }
      drawToasts(ctx);
    };
  }

  // Estetään klikkausten läpimeno taustanäkymään ja pysäytetään taustapäivitys kun Kronikka on auki
  if (S.scenes && typeof S.scenes === 'object') {
    for (const k of Object.keys(S.scenes)) {
      const sc = S.scenes[k];
      if (!sc) continue;
      if (typeof sc.update === 'function') {
        const origUpd = sc.update;
        sc.update = function guardedUpdate(dt) {
          if (open) return;
          return origUpd.call(this, dt);
        };
      }
      if (typeof sc.draw === 'function') {
        const origDrw = sc.draw;
        sc.draw = function guardedDraw(ctx) {
          if (!open || !S.input) return origDrw.call(this, ctx);
          const sv = {
            x: S.input.x, y: S.input.y,
            down: S.input.down, pressed: S.input.pressed, released: S.input.released,
            rdown: S.input.rdown, rpressed: S.input.rpressed, rreleased: S.input.rreleased,
            wheel: S.input.wheel,
          };
          S.input.x = -999; S.input.y = -999;
          S.input.down = false; S.input.pressed = false; S.input.released = false;
          S.input.rdown = false; S.input.rpressed = false; S.input.rreleased = false;
          S.input.wheel = 0;
          try { return origDrw.call(this, ctx); }
          finally { Object.assign(S.input, sv); }
        };
      }
    }
  }

  // Julkinen rajapinta
  S.chronicle = {
    open: (t) => { if (t) tab = t; open = true; },
    close: () => { open = false; namingWorkId = null; },
    isOpen: () => open,
    unlock,
    data: () => D,
    achievements: ACHS,
  };
})();
