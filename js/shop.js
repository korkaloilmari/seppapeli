// Sepän paja - SHOP: scenet title, shop, dayEnd, upgrades + HUD, asiakkaat, tinkiminen
(() => {
  'use strict';
  const S = window.S = window.S || {};

  // ------------------------------------------------------------------
  // Vakiot
  // ------------------------------------------------------------------
  const CX = 170;            // asiakkaan paikka tiskillä (keskikohta)
  // asiakkaan jalkojen y tiskin takana (tiski y 255 peittää alaosan, kädet nojaavat tiskiin)
  const feetY = () => (S.spr && S.spr.CUSTOMER_SIZE && S.spr.CUSTOMER_SIZE.shopFeetY) || 275;
  // ovi drawShopBG:ssä: aukko x 150..216, y 92..227; kynnys = lattian raja
  const DOOR = { x: 150, y: 92, w: 66, h: 135, cx: 183, sill: 226 };
  const DOOR_X = DOOR.cx;    // mistä asiakas tulee / minne lähtee
  const ENTER_A = 0.9, ENTER_B = 1.2;   // ovella kävely (rajattu oviaukkoon), sitten tiskille
  const EXIT_B = 1.0, EXIT_A = 0.8;     // tiskiltä ovelle, sitten ulos oviaukon läpi
  const DAY_START = 480;     // 08:00
  const CLOSE_NEW = 1050;    // 17:30 - ei uusia asiakkaita
  const DAY_END = 1080;      // 18:00
  const FORGE_CLOCK_RATE = 0.5;  // pelimin / s takoessa (kaupassa 1 / 0.7)
  const LOW_MONEY = 10;          // upgrades: varoita jos osto veisi rahat tämän alle
  const MAX_ROUNDS = 3;
  const CPS = 55;            // kirjoituskone-efektin nopeus (merkkiä/s)
  // puhekuplan alareuna + 10 px häntä jää hahmon pään/hatun yläpuolelle (pää y ~177, hatut ~163-171)
  const BUBBLE_X = 18, BUBBLE_W = 388, BUBBLE_BOTTOM = 158, MAX_LINES = 12;
  const CARD_X = 418, CARD_Y = 26, CARD_W = 212, CARD_H = 228;
  const ITEM_X = 330, ITEM_Y = 248;     // esineen paikka tiskillä (efektien keskikohta)
  const COUNTER_REST = 264;             // esineen alareuna tiskin pöytälevyllä (levy y 255..267)
  // paperipaneelin värit (core.js PANEL_PAINTERS.paper): sisus ja ääriviiva
  const PAPER_FILL = '#e8d6ae', PAPER_EDGE = '#3a2414';

  const COL = {
    light: '#f4e9d8', gold: '#ffd36a', muted: '#bfa888', dim: '#8a7860',
    red: '#ff7a6a', green: '#9be36a', yellow: '#e8d060', ink: '#2b1a0e', inkSoft: '#5a4028',
  };

  // ------------------------------------------------------------------
  // Yleiset apurit
  // ------------------------------------------------------------------
  const D = () => S.data || {};
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const easeOut = (p) => 1 - (1 - p) * (1 - p);
  const easeIn = (p) => p * p;

  function safe(fn, fb) { try { return fn(); } catch (e) { return fb; } }
  function hasSpr(name) { return !!(S.spr && typeof S.spr[name] === 'function'); }
  function sfx(name, opts) { try { if (S.audio && typeof S.audio.sfx === 'function') S.audio.sfx(name, opts); } catch (e) { /* hiljaa */ } }
  function safeSave() { try { if (S.save && S.state) S.save.write(); } catch (e) { /* ei tallennusta */ } }
  function money(n) {
    n = Math.round(n || 0);
    return typeof S.fmtMoney === 'function' ? S.fmtMoney(n) : n + ' mk';
  }
  function tw(str, scale) { return typeof S.textWidth === 'function' ? S.textWidth(str, scale || 1) : String(str).length * 6 * (scale || 1); }
  function lineH() { return S.LINE_H || 10; }
  function lower(s) { return String(s || '').toLowerCase(); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clockStr(c) {
    c = Math.floor(clamp(c || 0, 0, 1439));
    return pad2(Math.floor(c / 60)) + ':' + pad2(c % 60);
  }
  function weightedPick(arr, w) {
    let sum = 0;
    for (const x of w) sum += x;
    let r = Math.random() * sum;
    for (let i = 0; i < arr.length; i++) { r -= w[i]; if (r <= 0) return arr[i]; }
    return arr[arr.length - 1];
  }

  function wrapText(str, maxW) {
    if (typeof S.wrap === 'function') {
      const r = safe(() => S.wrap(str, maxW, 1), null);
      if (Array.isArray(r)) return r;
    }
    const words = String(str).split(' ');
    const out = [];
    let cur = '';
    for (const w of words) {
      const t = cur ? cur + ' ' + w : w;
      if (tw(t) > maxW && cur) { out.push(cur); cur = w; } else cur = t;
    }
    if (cur) out.push(cur);
    return out;
  }

  // LINES-apurit (puolustavasti)
  function L(path, fb) {
    let o = D().LINES;
    for (const k of path.split('.')) o = (o && typeof o === 'object') ? o[k] : undefined;
    if (Array.isArray(o)) {
      const arr = o.filter((s) => typeof s === 'string' && s);
      if (arr.length) return S.pick(arr);
    }
    if (typeof o === 'string' && o) return o;
    return Array.isArray(fb) ? S.pick(fb) : (fb || '');
  }
  function fmt(str, vars) {
    str = String(str == null ? '' : str);
    let out = null;
    const f = D().fmt;
    if (typeof f === 'function') out = safe(() => f(str, vars || {}), null);
    if (typeof out !== 'string') out = str;
    return out.replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] != null) ? String(vars[k]) : '');
  }

  // DATA-apurit
  function itemObj(id) {
    const it = (D().ITEMS || {})[id];
    return it || { id, name: String(id || 'Esine'), part: lower(id), gen: lower(id), basePrice: 5, minRep: 0, wishes: [], time: 40 };
  }
  function matObj(id) { return id ? ((D().MATERIALS || {})[id] || null) : null; }
  function itemPart(it) { return it.part || lower(it.name); }
  function itemGen(it) { return it.gen || lower(it.name); }
  function unlockedMats() {
    const rep = (S.state && S.state.rep) || 0;
    return Object.entries(D().MATERIALS || {})
      .filter(([k, m]) => m && (m.minRep || 0) <= rep && knows(k))
      .map(([k, m]) => (m.id ? m : Object.assign({ id: k }, m)));
  }
  const FALLBACK_TYPE = {
    id: 'villager', name: 'Kyläläinen', minRep: 0, items: ['nails', 'horseshoe'], budget: 1, patience: 1,
    toughness: 0.3, wishChance: 0.2, matChance: 0.05, repairChance: 0.2, names: ['Matti', 'Liisa'], style: 'peasant',
  };
  function customerTypes() {
    const c = D().CUSTOMERS;
    return Array.isArray(c) && c.length ? c : [FALLBACK_TYPE];
  }
  function typeIndex(type) {
    const i = customerTypes().indexOf(type);
    return i < 0 ? 0 : i;
  }
  const FALLBACK_TIERS = [
    { min: 0, name: 'Kylänseppä' }, { min: 20, name: 'Tunnettu seppä' },
    { min: 45, name: 'Mestariseppä' }, { min: 75, name: 'Kuninkaan seppä' },
    { min: 100, name: 'Legendaarinen seppä' },
  ];
  function tierOf(rep) {
    const f = D().repTier;
    if (typeof f === 'function') {
      const t = safe(() => f(rep), null);
      if (t && t.name) return t;
    }
    const tiers = Array.isArray(D().REP_TIERS) && D().REP_TIERS.length ? D().REP_TIERS : FALLBACK_TIERS;
    let best = tiers[0];
    for (const t of tiers) if (rep >= (t.min || 0)) best = t;
    return best;
  }
  function wishLabel(id) {
    const w = (D().WISHES || {})[id];
    return w && w.label ? w.label : (id || '');
  }
  function wishScoreOf(wishId, res, item) {
    const f = D().wishScore;
    if (typeof f === 'function') {
      const v = safe(() => f(wishId, res, item), null);
      if (typeof v === 'number' && isFinite(v)) return clamp(v, 0, 1);
    }
    const W = (D().WISHES || {})[wishId];
    if (!W) return 0.5;
    if (W.want === 'time') return clamp(1.5 - (res.timeSpent || 0) / ((item.time || 40) * 1.2), 0, 1);
    const a = res.attrs || {};
    const v = a[W.attr] != null ? a[W.attr] : 50;
    return W.want === 'low' ? clamp((60 - v) / 50, 0, 1) : clamp((v - 40) / 50, 0, 1);
  }

  function ensureState() {
    if (!S.state) S.state = S.newState();
    const st = S.state;
    if (typeof st.money !== 'number') st.money = 30;
    if (typeof st.rep !== 'number') st.rep = 0;
    if (typeof st.day !== 'number') st.day = 1;
    if (typeof st.clock !== 'number') st.clock = DAY_START;
    st.upgrades = st.upgrades || {};
    for (const k of Object.keys(D().UPGRADES || {})) if (typeof st.upgrades[k] !== 'number') st.upgrades[k] = 0;
    st.stats = Object.assign({ served: 0, earned: 0, best: 0, angry: 0 }, st.stats || {});
    st.today = Object.assign({ earned: 0, served: 0, repStart: st.rep, log: [] }, st.today || {});
    if (!Array.isArray(st.today.log)) st.today.log = [];
    if (typeof st.today.spent !== 'number') st.today.spent = 0;
    if (typeof st.today.visitors !== 'number') st.today.visitors = 0;
    if (typeof st.today.recipes !== 'number') st.today.recipes = 0;   // reseptiostot (kauppias + reseptikauppa)
    // laajennus 2: reseptit ja kiertelevä kauppias (vanhat tallennukset)
    if (!Array.isArray(st.recipes)) st.recipes = defaultRecipes().slice();
    st.recipes = st.recipes.filter((r) => typeof r === 'string' && r);
    if (!st.merchant || typeof st.merchant !== 'object') st.merchant = { day: 0 };
    if (typeof st.merchant.day !== 'number') st.merchant.day = 0;
    if (typeof st.merchant.checked !== 'number') st.merchant.checked = 0;
    if (typeof st.merchant.due !== 'number') st.merchant.due = 0;
    // laajennus 4: päivän 10 kuninkaan kruunuhaaste
    st.kingChallenge = st.kingChallenge || null;
    st.royalTitle = st.royalTitle || null;
    // laajennus 5: päivien 2/4/6/8 erikoishahmot
    st.specialsDone = (st.specialsDone && typeof st.specialsDone === 'object') ? st.specialsDone : {};
    // Päivän 1 tutoriaali (vanhat tallennukset ohitetaan)
    if (!st.tut || typeof st.tut !== 'object') {
      st.tut = { done: (st.day || 1) > 1 || !!(st.stats && st.stats.served > 0), seen: {} };
    }
    if (!st.tut.seen || typeof st.tut.seen !== 'object') st.tut.seen = {};
    // päivän kyläntapahtumat
    if (st.event === undefined) st.event = null;
    if (st.lastEventId === undefined) st.lastEventId = null;
  }

  // ------------------------------------------------------------------
  // Päivän kyläntapahtumat (Kylän uutiset)
  // ------------------------------------------------------------------
  function activeEvent() {
    const st = S.state;
    if (!st || !st.event || st.event.day !== st.day) return null;
    if (st.day < 2) return null;
    if (st.day === 10 && !st.kingChallenge) return null;
    const list = D().EVENTS;
    if (!Array.isArray(list)) return null;
    const base = list.find((e) => e && e.id === st.event.id);
    if (!base) return null;
    const ev = Object.assign({}, base);
    if (base.pickDiscountMat && st.event.matId) {
      const m = matObj(st.event.matId);
      const mn = m ? m.name : 'Metalli';
      ev.matId = st.event.matId;
      ev.desc = String(base.desc || '').replace(/\{matName\}/g, mn);
      ev.effect = String(base.effect || '').replace(/\{matName\}/g, mn);
      ev.matCostMult = {};
      ev.matCostMult[st.event.matId] = base.discountMult || 0.5;
    }
    return ev;
  }

  S.matCost = function (matId) {
    const m = matObj(matId);
    const base = m ? (m.cost || 0) : 0;
    if (base <= 0) return 0;
    const ev = activeEvent();
    const mult = ev && ev.matCostMult && ev.matCostMult[matId] != null ? ev.matCostMult[matId] : 1;
    return Math.max(1, Math.round(base * mult));
  };

  function rollDailyEvent() {
    const st = S.state;
    if (!st) return;
    if (st.day < 2 || (st.day === 10 && !st.kingChallenge)) { st.event = null; return; }
    if (st.event && st.event.day === st.day) return;
    const list = D().EVENTS;
    if (!Array.isArray(list) || !list.length) { st.event = null; return; }
    const pool = list.filter((e) => e && e.id !== st.lastEventId);
    const pick = S.pick(pool.length ? pool : list);
    let matId = null;
    if (pick.pickDiscountMat) {
      const mats = unlockedMats().filter((m) => (m.cost || 0) > 0);
      const nonIron = mats.filter((m) => m.id !== 'iron');
      const m = S.pick(nonIron.length ? nonIron : (mats.length ? mats : [{ id: 'iron' }]));
      matId = m ? m.id : 'iron';
    }
    st.event = { day: st.day, id: pick.id, matId, seen: false };
    st.lastEventId = pick.id;
  }

  function eventPriceMult(o, matId) {
    const ev = activeEvent();
    if (!ev || !o || o.king || o.special) return 1;
    let m = ev.priceMult || 1;
    const it = itemObj(o.item);
    if (ev.groupBonus && it && it.group && ev.groupBonus[it.group]) m *= ev.groupBonus[it.group];
    if (o.repair && ev.repairBonus) m *= ev.repairBonus;
    if (!o.repair && ev.matBonus && matId && ev.matBonus[matId]) m *= ev.matBonus[matId];
    return m;
  }

  function eventOpen() {
    const ev = activeEvent();
    return !!(ev && (sh.eventModal || (S.state && S.state.event && !S.state.event.seen)));
  }

  // ------------------------------------------------------------------
  // Reseptit (S.data.knows / learn / stagesFor / recipeList; puolustavat fallbackit)
  // ------------------------------------------------------------------
  const DEFAULT_RECIPES = ['nails', 'horseshoe', 'axe', 'sword', 'iron', 'steel', 'bronze', 'silver'];
  const STAGE_NAMES = {
    material: 'Materiaali', heat: 'Ahjo', hammer: 'Vasarointi', shape: 'Muotoilu', quench: 'Karkaisu',
    grind: 'Hionta', weld: 'Takohitsaus', fold: 'Kerrostus', dish: 'Kupuntaonta', rivet: 'Niittaus',
    engrave: 'Kaiverrus', gemset: 'Jalokivet', hilt: 'Kahva', polish: 'Sinistys', cast: 'Valaminen',
  };
  const GROUPS = [
    { id: 'arki', label: 'Arki' }, { id: 'ase', label: 'Aseet' },
    { id: 'varuste', label: 'Varusteet' }, { id: 'koriste', label: 'Koriste' },
  ];
  const MAT_GROUP = { id: 'seos', label: 'Seokset' };
  function defaultRecipes() {
    const d = D().DEFAULT_RECIPES;
    return Array.isArray(d) && d.length ? d : DEFAULT_RECIPES;
  }
  function stageName(id) {
    const m = D().STAGE_NAMES;
    return (m && typeof m[id] === 'string' && m[id]) || STAGE_NAMES[id] || String(id);
  }

  function recipeObj(id) {
    return (D().ITEMS || {})[id] || (D().MATERIALS || {})[id] || null;
  }
  // tunnettu: S.data.knows, muuten S.state.recipes; recipe null/puuttuu = tunnettu alusta
  function knows(id) {
    if (!id) return false;
    const ob = recipeObj(id);
    if (ob && ob.specialOnly) return false;
    if (ob && !ob.recipe) return true;
    const f = D().knows;
    if (typeof f === 'function') {
      const v = safe(() => f(id), null);
      if (typeof v === 'boolean') return v;
    }
    const r = S.state && S.state.recipes;
    return Array.isArray(r) ? r.indexOf(id) >= 0 : defaultRecipes().indexOf(id) >= 0;
  }
  // palauttaa true jos resepti oli uusi
  function learn(id) {
    if (!id || !S.state) return false;
    const before = knows(id);
    const f = D().learn;
    let v = null;
    if (typeof f === 'function') v = safe(() => f(id), null);
    if (!Array.isArray(S.state.recipes)) S.state.recipes = defaultRecipes().slice();
    if (S.state.recipes.indexOf(id) < 0) S.state.recipes.push(id);   // varmistus (DATA tekee saman)
    return typeof v === 'boolean' ? (v || !before) : !before;
  }
  function stagesOf(itemId) {
    const f = D().stagesFor;
    if (typeof f === 'function') {
      const r = safe(() => f(itemId, null, false), null);
      if (Array.isArray(r) && r.length) return r;
    }
    const it = itemObj(itemId);
    if (Array.isArray(it.stages) && it.stages.length) return ['material'].concat(it.stages);
    const out = ['material', 'heat', 'hammer', 'shape', 'quench'];
    if (it.grind) out.push('grind');
    return out;
  }
  // lyhyt vaihelista näytettäväksi (materiaalivaihe on kaikilla, jätetään pois)
  function stagesText(itemId) {
    return stagesOf(itemId).filter((s) => s !== 'material').map(stageName).join(' · ');
  }
  function normRecipe(r) {
    const ITEMS = D().ITEMS || {}, MATS = D().MATERIALS || {};
    const kind = r.kind === 'material' || r.kind === 'item' ? r.kind : (ITEMS[r.id] ? 'item' : 'material');
    const ob = (kind === 'item' ? ITEMS[r.id] : MATS[r.id]) || {};
    const rc = ob.recipe || {};
    const num = (a, b, c) => (typeof a === 'number' && isFinite(a)) ? a : (typeof b === 'number' && isFinite(b)) ? b : c;
    return {
      id: r.id, kind,
      name: r.name || ob.name || String(r.id),
      price: Math.max(0, Math.round(num(r.price, rc.price, 50))),
      minRep: num(r.minRep, rc.minRep, ob.minRep || 0),
      source: r.source || rc.source || 'shop',
      desc: r.desc || rc.desc || ob.desc || '',
      group: kind === 'material' ? 'seos' : (r.group || ob.group || 'arki'),
    };
  }
  function recipeList() {
    let list = null;
    const f = D().recipeList;
    if (typeof f === 'function') list = safe(() => f(), null);
    const ITEMS = D().ITEMS || {};
    if (!Array.isArray(list)) {
      list = [];
      for (const [id, it] of Object.entries(ITEMS)) if (it && it.recipe && !it.specialOnly) list.push({ id, kind: 'item' });
      for (const [id, m] of Object.entries(D().MATERIALS || {})) if (m && m.recipe) list.push({ id, kind: 'material' });
    }
    return list.filter((r) => r && typeof r.id === 'string' && recipeObj(r.id) && !(ITEMS[r.id] && ITEMS[r.id].specialOnly)).map(normRecipe);
  }
  // ilmoitusteksti (LINES.learned on asiakkaan repliikki, ks. deliver)
  function learnedLine(name) { return 'Opit reseptin: ' + name + '!'; }

  // ------------------------------------------------------------------
  // Piirtoapurit
  // ------------------------------------------------------------------
  function drawBG(ctx, t) {
    if (hasSpr('drawShopBG')) S.spr.drawShopBG(ctx, t);
    else {
      S.rect(0, 0, S.W, S.H, '#2a2220');
      S.rect(0, 250, S.W, 110, '#4a2e18');
    }
  }
  function drawCounter(ctx, t) {
    if (hasSpr('drawCounter')) { S.spr.drawCounter(ctx, t); return; }
    S.rect(0, 255, S.W, 105, '#4a2e18');
    S.rect(0, 255, S.W, 3, '#8a5a32');
    S.rect(0, 258, S.W, 6, '#6b4426');
    S.rect(0, 264, S.W, 1, '#2a180c');
    for (let x = 30; x < S.W; x += 70) S.rect(x, 265, 1, 95, '#3a2312');
    for (let i = 0; i < 12; i++) S.rect((i * 97 + 11) % 620, 280 + (i * 23) % 70, 20 + (i * 7) % 26, 1, '#3e2614');
  }
  function drawCustomer(ctx, c, x, y, t) {
    if (hasSpr('drawCustomer') && c.look) { S.spr.drawCustomer(ctx, Math.round(x), Math.round(y), c.look, c.mood || 'neutral', t); return; }
    S.rect(x - 14, y - 80, 28, 80, '#6a4a30');
    S.rect(x - 10, y - 104, 20, 22, '#d8a878');
    S.rect(x - 6, y - 96, 2, 2, '#2b1a0e');
    S.rect(x + 4, y - 96, 2, 2, '#2b1a0e');
  }
  function drawItem(ctx, itemId, matId, x, y, opts) {
    if (hasSpr('drawItem')) { S.spr.drawItem(ctx, itemId, matId || 'iron', Math.round(x), Math.round(y), opts || {}); return; }
    const sc = (opts && opts.scale) || 1;
    S.rect(x - 12 * sc, y - 3 * sc, 24 * sc, 6 * sc, '#9a9ca6');
  }
  // esineen korkeus scale 1:llä (S.spr.ITEM_SIZE = [w, h] tai { w, h }); drawItem keskittää (x, y):hyn
  function itemH(itemId) {
    const sz = S.spr && S.spr.ITEM_SIZE && S.spr.ITEM_SIZE[itemId];
    return sz ? (Array.isArray(sz) ? sz[1] : (sz.h || 26)) : 26;
  }
  function itemW(itemId) {
    const sz = S.spr && S.spr.ITEM_SIZE && S.spr.ITEM_SIZE[itemId];
    return sz ? (Array.isArray(sz) ? sz[0] : (sz.w || 26)) : 26;
  }
  // asiakkaan paikka ja oviaukkorajaus kävellessä
  function walkPos() {
    const t = sh.walkT, FEET = feetY();
    if (sh.phase === 'enter') {
      if (t < ENTER_A) return { x: S.lerp(DOOR.x - 40, DOOR.cx, t / ENTER_A), y: DOOR.sill, clip: true };
      const p = easeOut(clamp((t - ENTER_A) / ENTER_B, 0, 1));
      return { x: S.lerp(DOOR.cx, CX, p), y: S.lerp(DOOR.sill, FEET, p), clip: false };
    }
    if (sh.phase === 'exit') {
      if (t < EXIT_B) {
        const p = easeIn(clamp(t / EXIT_B, 0, 1));
        return { x: S.lerp(CX, DOOR.cx, p), y: S.lerp(FEET, DOOR.sill, p), clip: false };
      }
      const p = clamp((t - EXIT_B) / EXIT_A, 0, 1);
      return { x: S.lerp(DOOR.cx, DOOR.x + DOOR.w + 40, p), y: DOOR.sill, clip: true };
    }
    return { x: CX, y: FEET, clip: false };
  }
  function icon(ctx, name, x, y) {
    if (hasSpr('drawIcon')) { S.spr.drawIcon(ctx, name, Math.round(x), Math.round(y)); return; }
    const c = {
      coin: '#e8c040', star: '#ffd36a', starEmpty: '#5a4a30', clock: '#c9cbd2',
      heart: '#d04a3a', scroll: '#e8d6ae', book: '#7a2633', pouch: '#8a5a32',
      crown: '#ffd36a', gem: '#e03048',
    }[name] || '#888';
    S.rect(x + 1, y + 1, 7, 7, c);
  }
  function iconBig(ctx, name, x, y) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.scale(2, 2);
    icon(ctx, name, 0, 0);
    ctx.restore();
  }
  function qualityColor(q) {
    return q >= 85 ? COL.green : q >= 60 ? COL.yellow : q >= 40 ? '#e8a040' : '#e05a40';
  }
  function dim(alpha) { S.rect(0, 0, S.W, S.H, 'rgba(8,4,2,' + alpha + ')'); }
  function row(label, value, x, y, w, vcol) {
    S.text(label, x, y, { color: COL.muted });
    S.text(value, x + w, y, { color: vcol || COL.light, align: 'right' });
  }
  function drawDot(x, y, filled) {
    S.rect(x + 1, y, 5, 7, filled ? '#2a1a0c' : '#1a100a');
    S.rect(x, y + 1, 7, 5, filled ? '#2a1a0c' : '#1a100a');
    if (filled) {
      S.rect(x + 2, y + 1, 3, 5, '#ffcf5a');
      S.rect(x + 1, y + 2, 5, 3, '#ffcf5a');
      S.rect(x + 2, y + 2, 1, 1, '#fff2b0');
    } else {
      S.rect(x + 2, y + 2, 3, 3, '#3e2c1c');
    }
  }

  // ------------------------------------------------------------------
  // Leijuvat tekstit jonossa (ettei pinoudu päällekkäin)
  // ------------------------------------------------------------------
  const floatQ = [];
  let floatT = 0;
  function queueFloat(s, x, y, c) { floatQ.push({ s, x, y, c }); }

  // ------------------------------------------------------------------
  // Kaupan tila (säilyy forgeen ja takaisin)
  // ------------------------------------------------------------------
  const sh = {
    phase: 'gap', t: 0, gapT: 1.5, walkT: 0, cx: DOOR_X,
    order: null, speech: null, orderReady: false, skipFrame: false,
    hag: null, paid: null, farewellT: 0, itemT: 0, landed: false,
    banner: 0, bannerLine: '', menu: false, moneyAtAccept: 0, lastName: '', seq: 0, sparkT: 0,
    learnT: 0, learnLine: '', mSel: 0,
    kingDeclineConfirm: false, kingJudge: null, specialJudge: null,
  };
  S.shop = { current: null };
  const LEARN_SHOW = 4.5;    // "Opit reseptin" -ilmoituksen kesto (s)

  function resetShop() {
    sh.phase = 'gap'; sh.order = null; sh.speech = null; sh.hag = null; sh.paid = null;
    sh.menu = false; sh.eventModal = false; sh.cx = DOOR_X; sh.gapT = 1.5; sh.learnT = 0; sh.mSel = 0;
    sh.kingDeclineConfirm = false; sh.kingJudge = null; sh.specialJudge = null;
    S.shop.current = null;
  }

  function say(paras, append) {
    if (!Array.isArray(paras)) paras = [paras];
    paras = paras.filter((p) => p != null && String(p).trim() !== '').map(String);
    if (append && sh.speech) sh.speech.paras.push(...paras);
    else sh.speech = { paras: paras.slice(), n: 0, lines: [], total: 0 };
    const sp = sh.speech;
    let lines = [];
    for (const p of sp.paras) lines = lines.concat(wrapText(p, BUBBLE_W - 16));
    if (lines.length > MAX_LINES) {
      const cut = lines.slice(0, lines.length - MAX_LINES);
      let removed = 0;
      for (const l of cut) removed += l.length;
      sp.n = Math.max(0, sp.n - removed);
      lines = lines.slice(lines.length - MAX_LINES);
    }
    sp.lines = lines;
    sp.total = lines.reduce((a, l) => a + l.length, 0);
  }
  function speechDone() { return !sh.speech || sh.speech.n >= sh.speech.total; }

  function orderVars(o, extra) {
    const it = itemObj(o.item);
    const m = matObj(o.material);
    return Object.assign({ item: itemPart(it), material: m ? (m.elat || lower(m.name)) : '', name: o.customer.name, price: '' }, extra || {});
  }

  // ------------------------------------------------------------------
  // Asiakkaan generointi
  // ------------------------------------------------------------------
  function genOrder() {
    const rep = S.state.rep || 0;
    const ev = activeEvent();
    const all = customerTypes();
    let types = all.filter((t) => (t.minRep || 0) <= rep);
    if (!types.length) types = [all[0]];
    const type = weightedPick(types, types.map((t, i) => {
      let w = 1 + i * 1.2;
      if (ev && Array.isArray(ev.customerBoost) && ev.customerBoost.indexOf(t.id) >= 0) w *= 2.2;
      return w;
    }));

    const ITEMS = D().ITEMS || {};
    const okItem = (id) => ITEMS[id] && !ITEMS[id].royalOnly && !ITEMS[id].specialOnly && (ITEMS[id].minRep || 0) <= rep && knows(id);
    let items = (type.items || []).filter(okItem);
    if (!items.length) items = Object.keys(ITEMS).filter(okItem);
    if (!items.length) items = Object.keys(ITEMS).filter((id) => ITEMS[id] && !ITEMS[id].royalOnly && !ITEMS[id].specialOnly && knows(id));
    if (!items.length) {
      const fbId = ITEMS.nails ? 'nails' : (Object.keys(ITEMS).find((id) => ITEMS[id] && !ITEMS[id].royalOnly && !ITEMS[id].specialOnly) || 'nails');
      items = [fbId];
    }
    let itemId = S.pick(items);
    if (ev && ev.groupBonus && Math.random() < 0.6) {
      const boosted = items.filter((id) => ITEMS[id] && ITEMS[id].group && ev.groupBonus[ITEMS[id].group]);
      if (boosted.length) itemId = S.pick(boosted);
    }

    const mats = unlockedMats();
    // Piirustustilaus: asiakas tuo piirustuksen esineestä, jota ei vielä osata
    let blueprint = false;
    const bpChance = typeof type.blueprintChance === 'number' ? type.blueprintChance : 0;
    if (bpChance > 0 && Math.random() < bpChance) {
      const bp = pickBlueprint(type, rep);
      // rahalukko: jos materiaaleihin ei ole varaa, tavallinen tilaus/korjaus voittaa
      if (bp && (S.state.money || 0) >= minJobCost({ item: bp, material: null })) { itemId = bp; blueprint = true; }
    }
    const item = itemObj(itemId);
    const repCh = clamp((type.repairChance || 0) + (ev && ev.repairChanceAdd ? ev.repairChanceAdd : 0), 0, 0.8);
    const repair = !blueprint && Math.random() < repCh;
    let material = null;
    if (repair) material = mats.length ? S.pick(mats).id : 'iron';
    else if (mats.length && Math.random() < (type.matChance || 0)) {
      const fav = Array.isArray(type.mats) ? mats.filter((m) => type.mats.indexOf(m.id) >= 0) : [];
      material = S.pick(fav.length ? fav : mats).id;
    }

    let wish = null;
    const W = D().WISHES || {};
    const ws = (item.wishes || []).filter((w) => W[w]);
    if (ws.length && Math.random() < (type.wishChance || 0)) {
      const fw = Array.isArray(type.favWishes) ? ws.filter((w) => type.favWishes.indexOf(w) >= 0) : [];
      wish = S.pick(fw.length && Math.random() < 0.7 ? fw : ws);
    }

    const names = Array.isArray(type.names) && type.names.length ? type.names : [type.name || 'Asiakas'];
    let name = S.pick(names);
    if (name === sh.lastName && names.length > 1) name = S.pick(names.filter((n) => n !== sh.lastName));
    sh.lastName = name;

    const FEMALE_NAMES = new Set([
      'Liisa', 'Kaisa', 'Anni', 'Elina', 'Marketta', 'Aino',
      'Riitta', 'Maija', 'Kerttu', 'Helka', 'Saara',
      'Margareta', 'Agneta', 'Brita', 'Ulrika', 'Gertrud',
      'Rouva Kristina', 'Rouva Ingeborg', 'Kreivitär Elin', 'Herttuatar Sofia',
    ]);
    const gender = (FEMALE_NAMES.has(name) || /^(Rouva|Kreivitär|Herttuatar)\b/.test(name)) ? 'f' : 'm';
    const look = hasSpr('makeLook') ? safe(() => S.spr.makeLook(type.style || 'peasant', { gender }), null) : null;
    const customer = { typeId: type.id, type, name, look, patience: 1, mood: 'neutral', warned: false };
    const o = { id: ++sh.seq, customer, item: itemId, material, wish, repair, budget: type.budget || 1 };
    if (blueprint) {
      o.blueprint = true;
      // kallis materiaalivaatimus ei saa kääntää piirustusta korjaukseksi: luovutaan vaatimuksesta
      if (o.material && (S.state.money || 0) < minJobCost(o)) o.material = null;
      // varmistus: jos rahat eivät silti riitä, tavallinen tilaus ja normaali korjauslogiikka
      if ((S.state.money || 0) < minJobCost(o)) { o.blueprint = false; o.item = S.pick(items); o.wish = null; }
    }
    // Rahalukko: jos uuden työn materiaaleihin ei ole varaa, tilauksesta tulee korjaus (ei kuluja)
    if (!o.repair && !o.blueprint && (S.state.money || 0) < minJobCost(o)) {
      o.repair = true;
      if (!o.material) o.material = mats.length ? S.pick(mats).id : 'iron';
    }
    o.secretWish = null;
    o.secretRevealed = false;
    o.asked = { purpose: false, budget: false, rumor: false };
    o.budgetHint = null;
    if (!o.repair) {
      const finalItem = itemObj(o.item);
      const swPool = (finalItem.wishes || []).filter((w) => W[w] && w !== o.wish);
      if (swPool.length && Math.random() < 0.65) o.secretWish = S.pick(swPool);
    }
    return o;
  }

  // Halvin mahdollinen materiaalikulu uudelle työlle (vaadittu tai halvin avattu materiaali × units.min)
  function minJobCost(o) {
    const it = itemObj(o.item);
    const umin = Math.max(1, (it.units && it.units.min) || 1);
    let c = 0;
    if (o.material) {
      c = S.matCost(o.material);
    } else {
      const costs = unlockedMats().map((m) => S.matCost(m.id));
      c = costs.length ? Math.min(...costs) : 0;
    }
    return c * umin;
  }

  // Piirustustilauksen esine: tuntematon esine, jonka resepti on lähes maineen ulottuvilla.
  // Painotus: source 'blueprint' ×4, asiakastyypin oma esine ×2.
  // Ensisijaisesti asiakastyypin omat esineet; muut vain jos omia ei ole, ja silloin vain tyypille sopivista ryhmistä.
  const BP_GROUPS = { villager: ['arki', 'koriste'], farmer: ['arki', 'koriste'], merchant: ['arki', 'koriste', 'ase'] };
  function pickBlueprint(type, rep) {
    const ITEMS = D().ITEMS || {};
    const own = Array.isArray(type.items) ? type.items : [];
    const cands = recipeList().filter((r) => r.kind === 'item' && ITEMS[r.id] && !ITEMS[r.id].royalOnly && !ITEMS[r.id].specialOnly && r.source !== 'king' && !knows(r.id) && r.minRep <= rep + 10);
    let pool = cands.filter((r) => own.indexOf(r.id) >= 0);
    if (!pool.length) {
      const groups = BP_GROUPS[type.id];   // vartija, ritari, aatelinen (ja tuntemattomat): kaikki ryhmät
      pool = groups ? cands.filter((r) => groups.indexOf(r.group) >= 0) : cands;
    }
    if (!pool.length) return null;
    return weightedPick(pool, pool.map((r) => (r.source === 'blueprint' ? 4 : 1))).id;
  }

  function orderSpeech(o) {
    const it = itemObj(o.item);
    const vars = orderVars(o);
    const parts = [];
    const LN = D().LINES || {};
    const gb = LN.greetBy && Array.isArray(LN.greetBy[o.customer.typeId]) ? LN.greetBy[o.customer.typeId].filter((s) => typeof s === 'string' && s) : [];
    let greet;
    if (Array.isArray(LN.greetName) && LN.greetName.length && Math.random() < 0.3) greet = L('greetName', ['Päivää, olen {name}.']);
    else if (gb.length && Math.random() < 0.7) greet = S.pick(gb);
    else greet = L('greet', ['Päivää, seppä!', 'Hyvää päivää!']);
    parts.push(fmt(greet, vars));
    if (o.repair) {
      parts.push(fmt(L('repair', ['Tämä {item} korjaus kävisi tarpeeseen.']), Object.assign({}, vars, { item: itemGen(it) })));
    } else {
      const ob = D().LINES && D().LINES.orderBy;
      const byType = ob && Array.isArray(ob[o.customer.typeId]) ? ob[o.customer.typeId].filter((s) => typeof s === 'string' && s) : [];
      let s = byType.length ? S.pick(byType) : L('order', ['Tarvitsisin {item}.']);
      if (o.blueprint) s = L('blueprint', ['Toin mukanani piirustuksen. Osaisitteko takoa {item}?', 'Katsokaa tätä piirustusta: tarvitsisin {item}.']);
      parts.push(fmt(s, vars));
      if (o.material) parts.push(fmt(L('orderMat', ['Sen pitää olla {material}.']), vars));
    }
    if (o.wish) {
      const fbw = {
        light: 'Kevyt sen pitäisi olla.', sharp: 'Ja terävä, kiitos.', durable: 'Sen pitää kestää.',
        beautiful: 'Kaunis sen pitäisi olla.', fast: 'Ja kiire minulla on.',
      };
      parts.push(fmt(L('wish.' + o.wish, [fbw[o.wish] || 'Toivoisin jotain erityistä.']), vars));
    }
    return [parts.join(' ')];
  }

  // ------------------------------------------------------------------
  // Hinnoittelu
  // ------------------------------------------------------------------
  function estimate(o, q, mv, wk) {
    const it = itemObj(o.item);
    let v = (it.basePrice || 5) * mv * (0.35 + q / 100 * 0.9) * wk * (o.customer.type.budget || 1);
    if (o.repair) v *= 0.4;
    v *= eventPriceMult(o, o.material);
    return Math.max(1, Math.round(v));
  }
  function estimateRange(o) {
    const req = matObj(o.material);
    const vals = unlockedMats().map((m) => m.value || 1);
    const ironV = matObj('iron') ? (matObj('iron').value || 1) : 1;
    const lowMv = req ? (req.value || 1) : (vals.length ? Math.min(...vals) : ironV);
    const highMv = req ? (req.value || 1) : (vals.length ? Math.max(...vals) : ironV);
    const lo = estimate(o, 50, lowMv, o.wish ? 0.95 : 1);
    const hi = estimate(o, 95, highMv, o.wish ? 1.2 : 1);
    return [lo, Math.max(lo, hi)];
  }
  function fairValue(o, res, q, wsc, wrongMat, patience) {
    const it = itemObj(o.item);
    const m = matObj(res.material) || matObj(o.material) || { value: 1 };
    const qk = 0.35 + q / 100 * 0.9;
    const wk = o.wish ? 0.8 + 0.45 * (wsc == null ? 0.5 : wsc) : 1;
    const mk = wrongMat ? 0.6 : 1;
    const pk = 0.85 + 0.25 * clamp(patience, 0, 1);
    let v = (it.basePrice || 5) * (m.value || 1) * qk * wk * mk * pk * (o.customer.type.budget || 1);
    if (o.repair) v *= 0.4;
    v *= eventPriceMult(o, res.material || o.material);
    return Math.max(1, v);
  }

  // ------------------------------------------------------------------
  // Maine
  // ------------------------------------------------------------------
  function addRep(d, why) {
    if (!d || !S.state) return;
    const st = S.state;
    const before = st.rep;
    const tb = tierOf(before);
    st.rep = clamp(before + d, 0, 100);
    queueFloat((d > 0 ? '+' : '') + d + ' maine' + (why ? ' (' + why + ')' : ''), CX + 20, 150, d > 0 ? COL.green : COL.red);
    const ta = tierOf(st.rep);
    if (ta && tb && (ta.min || 0) > (tb.min || 0)) {
      queueFloat('Uusi arvonimi: ' + ta.name + '!', 320, 110, COL.gold);
      sfx('upgrade');
      if (S.fx) S.fx.burst(320, 110, 30, { color: COL.gold, life: 1, gravity: 60 });
    }
  }

  function logEntry(o, quality, paid, note) {
    const it = itemObj(o.item);
    S.state.today.log.push({
      name: o.customer.name, item: it.name + (o.repair ? ' korj.' : ''),
      quality: quality == null ? null : Math.round(quality), paid: Math.round(paid || 0), note: note || '',
    });
  }

  // ------------------------------------------------------------------
  // Kaupan kulku
  // ------------------------------------------------------------------
  function spawnCustomer() {
    const st = S.state;
    if (st.day >= 10 && !st.kingChallenge) { spawnKing(); return; }
    const spec = pendingSpecial();
    if (spec) { spawnSpecial(spec); return; }
    if (st.merchant && st.merchant.due === st.day && st.merchant.day !== st.day && spawnMerchant()) return;
    const o = genOrder();
    sh.order = o;
    S.shop.current = o;
    sh.phase = 'enter';
    sh.walkT = 0;
    sh.cx = DOOR_X;
    sh.speech = null;
    sh.hag = null;
    sh.paid = null;
    sh.orderReady = false;
    S.state.today.visitors++;
    sfx('bell');
    sfx('door');
  }

  function acceptOrder() {
    const o = sh.order;
    if (!o || sh.phase !== 'order') return;
    if (o.secretRevealed && o.secretWish) {
      const ws = [];
      if (o.wish) ws.push(o.wish);
      if (ws.indexOf(o.secretWish) < 0) ws.push(o.secretWish);
      o.wishes = ws;
    }
    sfx('whoosh');
    sh.phase = 'forging';
    sh.moneyAtAccept = S.state.money;
    let called = false;
    S.setScene('forge', {
      order: o,
      onDone: (res) => {
        if (called) return;
        called = true;
        S.setScene('shop', { fromForge: true, result: res || null });
      },
    });
  }

  function declineOrder() {
    const o = sh.order;
    if (!o || sh.phase !== 'order') return;
    o.customer.mood = 'neutral';
    say(fmt(L('decline', ['No, harmi. Kysyn sitten muualta.']), orderVars(o)));
    addRep(-1, 'kieltäytyminen');
    logEntry(o, null, 0, 'Kieltäydyit');
    toFarewell(null);
  }

  function customerStorms() {
    const o = sh.order;
    const c = o.customer;
    c.mood = 'angry';
    say(fmt(L('leaveAngry', ['Tämä on naurettavaa! Minä lähden!']), orderVars(o)));
    addRep(-2, 'odotus');
    S.state.stats.angry++;
    logEntry(o, null, 0, 'Lähti');
    sfx('angry');
    S.shake(2);
    toFarewell(null);
  }

  function toFarewell(paid) {
    sh.phase = 'farewell';
    sh.paid = paid;
    sh.farewellT = 0;
  }

  function handleForgeReturn(res) {
    const o = sh.order;
    if (!o) { resetShop(); return; }
    if (o.king) { onKingDone(res); return; }
    if (o.special) { onSpecialDone(res); return; }
    const st = S.state;
    st.today.spent += Math.max(0, Math.round((sh.moneyAtAccept || 0) - st.money));
    sh.cx = CX;
    if (!res) {
      const c = o.customer;
      c.mood = 'angry';
      say('Vai ettei siitä tullut mitään? No, haen sitten toiselta sepältä.');
      addRep(-1, 'työ jäi kesken');
      logEntry(o, null, 0, 'Luovuttu');
      sfx('angry');
      sh.hag = null;
      toFarewell(null);
      return;
    }
    deliver(res);
  }

  function deliver(res) {
    const o = sh.order;
    const c = o.customer;
    const it = itemObj(o.item);
    const q = clamp(Number(res.quality) || 0, 0, 100);
    const wsc = o.wish ? wishScoreOf(o.wish, res, it) : null;
    const wrongMat = !!(o.material && !o.repair && res.material && res.material !== o.material);
    const late = c.patience <= 0;
    const fair = fairValue(o, res, q, wsc, wrongMat, c.patience);
    const tough = clamp(c.type.toughness != null ? c.type.toughness : 0.4, 0, 1);
    let sat = 0.1 + q / 100 * 0.75 + (o.wish ? (wsc - 0.5) * 0.4 : 0.05) + (wrongMat ? -0.25 : 0) + (late ? -0.3 : 0);
    sat = clamp(sat, 0, 1);
    let offer = Math.max(1, Math.round(fair * S.rand(0.85, 0.95)));
    let ceiling = Math.max(offer, fair * (0.98 + 0.4 * sat - 0.3 * tough) * S.rand(0.97, 1.03));
    const swsc = (o.secretRevealed && o.secretWish) ? wishScoreOf(o.secretWish, res, it) : null;
    let secretBonus = false;
    if (swsc != null && swsc >= 0.7) {
      secretBonus = true;
      offer = Math.max(1, Math.round(offer * 1.18));
      ceiling *= 1.18;
    }
    const ev = activeEvent();
    const evMood = (ev && ev.haggleMood) || 0;
    const mood = clamp(0.68 + 0.32 * sat - 0.16 * tough - (late ? 0.18 : 0) - (wrongMat ? 0.18 : 0) + evMood, 0.25, 1.0);
    const minPrice = Math.max(1, Math.round(offer * 0.72));
    const maxPrice = Math.max(offer + 4, Math.round(Math.max(fair * 1.55, ceiling * 1.38)));
    sh.hag = {
      res, q, wsc, swsc, secretBonus, wrongMat, late, fair, sat, tough, offer, initialOffer: offer, ceiling,
      mood, minPrice, maxPrice, ask: offer, drag: false,
      round: 0, anger: 0, greedy: false, done: false, final: false,
      pitchUsed: false, pitchLabel: '',
      mat: res.material || o.material || 'iron',
    };

    // Reaktio
    const vars = Object.assign(orderVars(o), { item: lower(it.name) });
    const lvl = q >= 85 ? 'great' : q >= 70 ? 'good' : q >= 50 ? 'ok' : q >= 30 ? 'bad' : 'awful';
    const fbReact = {
      great: 'Upeaa työtä! Tämä on mestarin käsialaa.', good: 'Hyvää työtä, kiitos.',
      ok: 'No, kelpaa kai.', bad: 'Hmm. Ei tämä kovin hyvä ole.', awful: 'Mitä tämä on? Tämähän on surkea!',
    };
    const parts = [fmt(L('react.' + lvl, [fbReact[lvl]]), vars)];
    const flaws = Array.isArray(res.flaws) ? res.flaws.filter((f) => typeof f === 'string' && f) : [];
    if (flaws.length) {
      const f = S.pick(flaws);
      parts.push(S.pick([
        'Ja mikäs tämä on? ' + f + '...',
        'Huomaan tässä vian: ' + lower(f) + '.',
        'Hmm. ' + f + '. Ei hyvä.',
      ]));
    }
    if (o.wish) {
      const W = (D().WISHES || {})[o.wish] || {};
      const adj = lower(wishLabel(o.wish));
      if (W.want === 'time') {
        if (wsc >= 0.6) parts.push('Ja nopeasti tehty, kiitos!');
        else if (wsc <= 0.3) parts.push('Kylläpä siinä kesti.');
      } else if (wsc >= 0.6) parts.push('Ja tosiaan ' + adj + ', kuten pyysin!');
      else if (wsc <= 0.3) parts.push('Pyysin, että se olisi ' + adj + '. Ei ihan sitä.');
    }
    if (secretBonus) {
      const swW = (D().WISHES || {})[o.secretWish] || {};
      const swAdj = lower(wishLabel(o.secretWish));
      if (swW.want === 'time') parts.push('Ja muistit vielä kiireenikin! Maksan tästä mielelläni lisää.');
      else parts.push('Ja huomasit vielä salaisen toiveeni: ' + swAdj + '! Maksan tästä mielelläni lisää.');
    }
    if (wrongMat) {
      const m = matObj(o.material);
      parts.push(fmt(L('wrongMaterial', ['Pyysin sen {material}!']), Object.assign({}, vars, { material: m ? (m.elat || lower(m.name)) : '' })));
    }
    if (late) parts.push('Ja kylläpä sain odottaa!');
    say([parts.join(' ')]);

    // Mieliala
    if (late || wrongMat || q < 40) { c.mood = 'angry'; sfx('angry'); }
    else if (q >= 70) { c.mood = 'happy'; sfx('happy'); }
    else c.mood = 'neutral';

    // Maine laadusta
    const idx = typeIndex(c.type);
    let d = 0;
    if (q >= 85) d = 2 + (idx >= 2 ? 1 : 0);
    else if (q >= 60) d = idx >= 3 ? 2 : 1;
    else if (q < 40) d = -(1 + (idx >= 2 ? 1 : 0) + (idx >= 4 ? 1 : 0));
    let repWhy = 'laatu';
    if (ev && ev.repHigh && q >= 80 && d > 0) { d *= ev.repHigh; repWhy = 'tarkastus'; }
    else if (ev && ev.repLowPenalty && q < 50) { d += ev.repLowPenalty; repWhy = 'tarkastus'; }
    if (d) addRep(d, repWhy);
    if (o.wish && wsc >= 0.6) addRep(1, 'toive');

    // Piirustus: onnistunut työ opettaa reseptin
    if (o.blueprint) {
      sh.hag.bpLearned = false;
      if (q >= 60 && learn(o.item)) {
        sh.hag.bpLearned = true;
        say(fmt(L('learned', ['Pidä piirustus, en tarvitse sitä enää. Nyt osaat takoa: {item}.']), Object.assign({}, vars, { item: it.name })), true);
        sh.learnLine = learnedLine(it.name);
        sh.learnT = LEARN_SHOW;
        sfx('upgrade');
        S.shake(2);
        if (S.fx) {
          S.fx.burst(S.W / 2, 312, 30, { color: COL.gold, life: 1.1, gravity: 90 });
          S.fx.burst(S.W / 2, 312, 14, { color: '#fff2b0', life: 0.7, gravity: 60 });
        }
        safeSave();
      }
    }

    sh.phase = 'deliver';
    sh.itemT = 0;
    sh.landed = false;
    sh.paid = null;
  }

  function startHaggle() {
    const h = sh.hag;
    if (!h) return;
    sh.phase = 'haggle';
    say(fmt(L('haggle.offer', ['Maksan tästä {price}.']), orderVars(sh.order, { price: money(h.offer) })));
    if (S.tut && S.tut.trigger) S.tut.trigger('shop_haggle');
  }

  function submitHaggle(asked) {
    const h = sh.hag;
    const o = sh.order;
    const c = o.customer;
    if (!h || h.done) return;
    asked = Math.max(1, Math.round(asked));

    // Alennus: asiakas ilahtuu ja antaa lisämainetta reiluudesta
    if (asked < h.offer) {
      h.discountRep = asked <= Math.round(h.offer * 0.82) ? 2 : 1;
      settle(asked, 'discount');
      return;
    }
    // Asiakkaan nykyisen tarjouksen hyväksyminen sellaisenaan
    if (asked === h.offer) {
      settle(h.offer, 'accept');
      return;
    }

    // Vastatarjous yli asiakkaan hinnan
    h.round++;
    if (h.final) {
      h.mood = 0;
      h.greedy = true;
      const pay = h.q >= 45 ? Math.min(h.initialOffer, h.offer) : 0;
      settle(pay, 'leave');
      return;
    }

    // Mahtuu asiakkaan kipukynnyksen sisään -> kaupat heti!
    if (asked <= Math.round(h.ceiling)) {
      settle(asked, 'raise');
      return;
    }

    // Yli kipukynnyksen -> kuluttaa pinnaa sen mukaan, kuinka ahne pyyntö oli
    const over = (asked - h.ceiling) / Math.max(1, h.ceiling);
    const drain = (0.18 + over * (0.95 + 0.55 * h.tough)) * (1.15 - 0.3 * h.sat);
    h.mood = clamp(h.mood - drain, 0, 1);

    // Pinna paloi loppuun -> vihainen lähtö
    if (h.mood <= 0.02) {
      h.mood = 0;
      h.greedy = true;
      const pay = h.q >= 45 ? Math.min(h.initialOffer, h.offer) : 0;
      settle(pay, 'leave');
      return;
    }

    // Vastatarjous: asiakas tulee vastaan ja hintahaarukka kapenee (KCD2-tyyliin)
    const harsh = over > 0.35;
    const step = harsh ? S.rand(0.18, 0.36) : S.rand(0.42, 0.68);
    let nv = Math.round(h.offer + (h.ceiling - h.offer) * step);
    if (nv <= h.offer && h.offer + 1 <= Math.floor(h.ceiling)) nv = h.offer + 1;
    if (nv > h.offer) h.offer = nv;
    h.maxPrice = Math.max(h.offer + 1, asked - 1);
    h.ceiling *= harsh ? 0.94 : 0.98;
    h.minPrice = Math.min(h.minPrice, Math.max(1, Math.round(h.offer * 0.72)));

    if (harsh) {
      h.anger++;
      h.greedy = true;
      c.patience *= 0.45;
      c.mood = 'angry';
      sfx('angry');
      S.shake(2);
    } else {
      if (c.mood === 'angry') c.mood = 'neutral';
      sfx('click');
    }

    const pstr = money(h.offer);
    if (h.mood < 0.24 || h.offer >= Math.floor(h.ceiling) || h.maxPrice <= h.offer + 1) {
      h.final = true;
      h.maxPrice = Math.max(h.offer, h.maxPrice);
      h.ask = h.offer;
      say(S.pick([
        'Tämä on viimeinen tarjoukseni: ' + pstr + '. Ota tai jätä!',
        'Enempää en maksa. ' + pstr + ' – lopullinen sana.',
        pstr + ', eikä markkaakaan yli. Sovitaanko?',
      ]));
    } else {
      h.ask = clamp(Math.round((h.offer + h.maxPrice) / 2), h.offer, h.maxPrice);
      if (harsh) {
        let line = fmt(L('haggle.counterAngry', ['Älä viitsi! Tuo on röyhkeää.']), orderVars(o, { price: pstr }));
        if (line.indexOf(pstr) < 0) line += ' Voin tulla vastaan summaan ' + pstr + '.';
        say(line);
      } else {
        say(fmt(L('haggle.counterOk', ['Entä {price}? Tule vähän vastaan.']), orderVars(o, { price: pstr })));
      }
    }
  }

  function settle(price, kind) {
    const st = S.state;
    const o = sh.order;
    const c = o.customer;
    const h = sh.hag;
    if (!h || h.done) return;
    h.done = true;
    price = Math.max(0, Math.round(price));

    st.money += price;
    st.today.earned += price;
    st.stats.earned += price;
    st.today.served++;
    st.stats.served++;
    st.stats.best = Math.max(st.stats.best || 0, Math.round(h.q));
    logEntry(o, h.q, price, kind === 'leave' ? 'Lähti' : '');

    const vars = orderVars(o, { price: money(price) });
    if (kind === 'leave') {
      c.mood = 'angry';
      const line = price > 0
        ? S.pick(['Riittää! Tässä ' + money(price) + ', ja siihen loppuu kauppamme.', 'Ahne seppä! Otan tämän, tässä ' + money(price) + '. En tule toiste.'])
        : fmt(L('haggle.leave', ['Riittää! Minä lähden.']), vars);
      say(line);
      addRep(-3, 'vihainen lähtö');
      st.stats.angry++;
      sfx('angry');
      S.shake(4);
    } else {
      if (kind === 'raise' && price > h.fair * 1.25) h.greedy = true;
      if (h.greedy) addRep(-1, 'ahneus');
      if (kind === 'discount') addRep(h.discountRep || 1, 'reiluus');
      c.mood = (kind === 'discount' || h.sat >= 0.45) ? 'happy' : 'neutral';
      let line;
      if (kind === 'raise') line = fmt(L('haggle.accept', ['Hyvä on, sovittu.']), vars);
      else if (kind === 'discount') line = S.pick(['Alennus? Kiitos, olette reilu mies!', 'Kas, sepällä on sydän. Kiitos!']);
      else line = S.pick(['Hyvä. Kiitos, seppä!', 'Sovittu. Hyvää päivänjatkoa!', 'Kiitos, tulen toistekin.']);
      say(line);
      if (c.mood === 'happy') sfx('happy');
    }
    if (price > 0) {
      sfx('coin');
      if (S.fx) {
        S.fx.burst(ITEM_X, ITEM_Y - 10, 18, { color: '#ffd84a', life: 0.8, gravity: 200 });
        S.fx.burst(ITEM_X, ITEM_Y - 10, 8, { color: '#fff2b0', life: 0.5, gravity: 120 });
      }
      S.floatText('+' + money(price), ITEM_X, ITEM_Y - 30, COL.gold);
    }
    toFarewell(price);
    safeSave();
  }

  function startExit() {
    sh.phase = 'exit';
    sh.walkT = 0;
  }

  // ------------------------------------------------------------------
  // Kiertelevä kauppias (päivän ensimmäinen vierailija satunnaisina päivinä)
  // ------------------------------------------------------------------
  const MERCHANT_FROM_DAY = 2, MERCHANT_CHANCE = 0.75, MERCHANT_DISCOUNT = 0.25, MERCHANT_MAX = 4;
  const MERCHANT_CLOCK = 0.15;   // pelikello etenee vierailun aikana vain murto-osalla
  const MERCHANT_NAMES = ['Ambrosius', 'Kaspar', 'Benedikt', 'Lauri Kulkuri', 'Jaakko Matkamies', 'Hannu Laukku', 'Fredrik'];
  const MERCHANT_TYPE = {
    id: 'traveler', name: 'Kiertelevä kauppias', minRep: 0, items: [], budget: 1, patience: 1,
    toughness: 0.5, wishChance: 0, matChance: 0, repairChance: 0, names: MERCHANT_NAMES, style: 'traveler',
  };

  function shuffled(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }
  function isMerchantScheduledDay(day) {
    return day === 3 || day === 5 || day === 7 || day === 9;
  }
  // Satunnainen valikoima (3-4 tuntematonta reseptiä) ja satunnaiset alennukset
  function merchantOffers(allowLockedOnly) {
    const rep = (S.state && S.state.rep) || 0;
    const unknown = recipeList().filter((r) => !knows(r.id) && r.source !== 'king');
    const merch = unknown.filter((r) => r.source === 'merchant');
    const shopAll = unknown.filter((r) => r.source === 'shop');
    const mk = (r, pct) => {
      const d = pct > 0 ? pct : 0;
      return Object.assign({}, r, {
        cost: d ? Math.max(1, Math.round(r.price * (1 - d / 100))) : r.price,
        discount: d > 0,
        discountPct: d,
        bought: false,
      });
    };
    const count = S.randi(3, MERCHANT_MAX);
    const offers = [];
    const used = new Set();
    const take = (r, pct) => {
      if (!r || used.has(r.id) || offers.length >= count) return;
      used.add(r.id);
      offers.push(mk(r, pct));
    };
    // 1) ostettavat reseptit (sekä merchant että shop) satunnaisessa järjestyksessä ja satunnaisilla alennuksilla
    const buyPool = shuffled(merch.filter((r) => r.minRep <= rep).concat(shopAll.filter((r) => r.minRep <= rep)));
    const wantBuy = Math.min(buyPool.length, S.randi(2, count));
    for (let i = 0; i < wantBuy; i++) {
      const r = buyPool[i];
      const pct = r.source === 'shop'
        ? S.pick([15, 20, 25, 30, 35, 40, 45])
        : (Math.random() < 0.45 ? S.pick([10, 15, 20, 25, 30, 35]) : 0);
      take(r, pct);
    }
    // ei mitään ostettavaa -> kauppias ei tule, ellei allowLockedOnly (päivät 3/5/7/9)
    if (!offers.length && !allowLockedOnly) return [];
    // 2) täydennä satunnaisilla lukituilla houkuttimilla (mieluiten merchant, myös satunnainen alennus joskus)
    const locked = shuffled(merch.filter((r) => r.minRep > rep)).concat(shuffled(shopAll.filter((r) => r.minRep > rep)));
    for (const r of locked) {
      if (offers.length >= count) break;
      const pct = Math.random() < 0.3 ? S.pick([10, 15, 20, 25]) : 0;
      take(r, pct);
    }
    return shuffled(offers).slice(0, MERCHANT_MAX);
  }
  // arvonta kerran päivässä, päivän alussa ennen ensimmäistä asiakasta
  function rollMerchant() {
    const st = S.state;
    const m = st && st.merchant;
    if (!m || m.checked === st.day) return;
    m.checked = st.day;
    if (st.day <= 1) return;
    if ((st.today.visitors || 0) > 0 || st.clock >= CLOSE_NEW) return;
    if (m.day === st.day) return;
    // päivät 3, 5, 7, 9: varma vierailu
    if (isMerchantScheduledDay(st.day)) {
      if (!merchantOffers(true).length) return;
      m.due = st.day;
      return;
    }
    // päivät 2, 4, 6, 8, 10: erikoishahmojen päivät, ei kauppiasta
    if (st.day <= 10) return;
    // päivä 11+: ~kerran 2 päivässä (ei peräkkäisinä päivinä, 75 % 2 pv jälkeen, 100 % 3 pv jälkeen)
    if (m.day === st.day - 1) return;
    const overdue = m.day > 0 ? (st.day - m.day >= 3) : true;
    if (!overdue && Math.random() >= MERCHANT_CHANCE) return;
    if (!merchantOffers(false).length) return;
    m.due = st.day;
  }
  function spawnMerchant() {
    const st = S.state;
    st.merchant.due = 0;
    const offers = merchantOffers(isMerchantScheduledDay(st.day));
    if (!offers.length) return false;
    st.merchant.day = st.day;
    let look = null;
    if (hasSpr('makeLook')) {
      look = safe(() => S.spr.makeLook('traveler', { gender: 'm' }), null);
      if (!look || look.style !== 'traveler') look = safe(() => S.spr.makeLook('merchant', { gender: 'm' }), null);
    }
    const customer = { typeId: 'traveler', type: MERCHANT_TYPE, name: S.pick(MERCHANT_NAMES), look, patience: 1, mood: 'happy', warned: false };
    sh.order = { id: ++sh.seq, merchant: true, customer, offers, item: null, material: null, wish: null, repair: false };
    S.shop.current = sh.order;   // audio valitsee 'merchant'-kappaleen tästä (S.shop.current.merchant)
    sh.phase = 'enter';
    sh.walkT = 0;
    sh.cx = DOOR_X;
    sh.speech = null;
    sh.hag = null;
    sh.paid = null;
    sh.orderReady = false;
    sh.mSel = 0;
    sfx('bell');
    sfx('door');
    safeSave();
    return true;
  }
  function merchantSpeech(o) {
    const v = { name: o.customer.name };
    const g = fmt(L('merchantGreet', ['Tervehdys, seppä! Olen kulkenut halki valtakunnan, ja tieni toi pajallenne.']), v);
    const p = fmt(L('merchantPitch', ['Repussani on harvinaisia reseptejä, joita ei kylän markkinoilta löydä. Katsokaa vain!']), v);
    return [g + ' ' + p];
  }
  function buyFromMerchant(of, bx, by) {
    const st = S.state;
    const o = sh.order;
    if (!o || !o.merchant || !of || of.bought || knows(of.id)) return;
    if ((st.rep || 0) < of.minRep) { sfx('error'); return; }
    if ((st.money || 0) < of.cost) {
      sfx('error');
      o.customer.mood = 'neutral';
      say(fmt(L('merchantNoMoney', ['Kukkaronne taitaa olla tänään liian kevyt. Ehkä ensi kerralla.']), { name: o.customer.name, price: money(of.cost), item: of.name }));
      return;
    }
    st.money -= of.cost;
    st.today.recipes = (st.today.recipes || 0) + of.cost;
    learn(of.id);
    of.bought = true;
    o.customer.mood = 'happy';
    say(S.pick(['Viisas valinta, mestari!', 'Hyvä kauppa! Tästä on teille iloa pitkään.', 'Kas niin. Pitäkää se hyvässä tallessa.']));
    sfx('buy');
    sfx('coin');
    sfx('upgrade');
    S.shake(2);
    if (S.fx) {
      S.fx.burst(bx, by, 24, { color: COL.gold, life: 0.9, gravity: 120 });
      S.fx.burst(bx, by, 10, { color: '#fff2b0', life: 0.5, gravity: 80 });
    }
    S.floatText('-' + money(of.cost), bx, by - 12, COL.red);
    sh.learnLine = learnedLine(of.name);
    sh.learnT = LEARN_SHOW;
    safeSave();
  }
  function merchantBye() {
    const o = sh.order;
    if (!o || !o.merchant || sh.phase !== 'mshop') return;
    o.customer.mood = 'happy';
    say(fmt(L('merchantBye', ['Hyvästi, seppä! Tiet kutsuvat taas. Ehkä kohtaamme vielä.']), { name: o.customer.name }));
    toFarewell(null);
  }

  // ------------------------------------------------------------------
  // Päivän 10 kuninkaan kruunuhaaste
  // ------------------------------------------------------------------
  const KING_TYPE = {
    id: 'king', name: 'Kuningas', minRep: 0, items: ['crown'], budget: 1, patience: 10,
    toughness: 1, wishChance: 1, matChance: 1, repairChance: 0, names: ['Kuningas'], style: 'king',
  };

  function makeGuardLook(side) {
    const base = hasSpr('makeLook') ? safe(() => S.spr.makeLook('royalGuard'), null) : null;
    if (base && typeof base === 'object') return Object.assign({}, base, { side });
    return { style: 'royalGuard', side };
  }

  function spawnKing() {
    const kingLook = hasSpr('makeLook') ? safe(() => S.spr.makeLook('king'), null) : null;
    const leftGuard = { name: 'Kuninkaallinen vartija', look: makeGuardLook('left'), mood: 'neutral', side: 'left' };
    const rightGuard = { name: 'Kuninkaallinen vartija', look: makeGuardLook('right'), mood: 'neutral', side: 'right' };
    const kingCustomer = {
      typeId: 'king', type: KING_TYPE, name: 'Kuningas', look: kingLook, mood: 'neutral',
      maxPatience: 900, patience: 900, warned: false,
    };
    const kingOrder = {
      id: ++sh.seq, king: true, item: 'crown', material: 'gold',
      suppliedMaterial: true, royal: true, repair: false,
      wishes: ['beautiful', 'durable'], wish: 'beautiful',
      customer: kingCustomer, guards: [leftGuard, rightGuard],
    };
    sh.order = kingOrder;
    S.shop.current = kingOrder;   // audio valitsee 'king'-kappaleen tästä (S.shop.current.king)
    sh.phase = 'enter';
    sh.walkT = 0;
    sh.cx = DOOR_X;
    sh.speech = null;
    sh.hag = null;
    sh.paid = null;
    sh.orderReady = false;
    sh.kingDeclineConfirm = false;
    sh.kingJudge = null;
    S.state.today.visitors++;
    sfx('door');
    sfx('bell');
    sfx('fanfare');
  }

  function kingOrderSpeech() {
    const arrive = L('king.arrive', ['Seppä! Olemme kuulleet taidoistasi koko valtakunnassa.']);
    const order = L('king.order', [
      'Tarvitsemme uuden kruunun kuninkaallisesta kullasta ja jalokivistä. Toimme kullan ja jalokivet mukanamme. Vain täydellinen työ kelpaa kruunuksemme!',
    ]);
    return [arrive + ' ' + order];
  }

  function acceptKingOrder() {
    const o = sh.order;
    if (!o || !o.king || sh.phase !== 'order') return;
    sfx('whoosh');
    sh.kingDeclineConfirm = false;
    sh.phase = 'forging';
    sh.moneyAtAccept = S.state.money;
    let called = false;
    S.setScene('forge', {
      order: o,
      onDone: (res) => {
        if (called) return;
        called = true;
        S.setScene('shop', { fromForge: true, result: res || null });
      },
    });
  }

  function confirmKingDecline() {
    const o = sh.order;
    if (!o || !o.king) return;
    const st = S.state;
    const repDelta = -10;
    st.kingChallenge = 'failed';
    st.rep = clamp((st.rep || 0) + repDelta, 0, 100);
    logEntry(o, null, 0, 'Kieltäydyit');
    sfx('crownFail');
    if (S.save && typeof S.save.clear === 'function') safe(() => S.save.clear());
    S.setScene(S.scenes && S.scenes.kingPrison ? 'kingPrison' : 'kingEnd', {
      outcome: 'failed',
      imprisoned: true,
      result: null,
      q: 0,
      reward: 0,
      repDelta,
      unlockedGold: false,
      declined: true,
      kingLook: o.customer ? o.customer.look : null,
      guardLook: o.guards && o.guards[1] ? o.guards[1].look : null,
    });
  }

  function onKingDone(result) {
    const o = sh.order;
    const st = S.state;
    sh.cx = CX;
    sh.hag = null;
    sh.paid = null;
    sh.itemT = 0;
    sh.landed = false;
    sh.kingDeclineConfirm = false;

    let outcome = 'failed';
    let reward = 0;
    let repDelta = -15;
    let q = 0;
    let unlockedGold = false;
    let imprisoned = false;

    if (!result) {
      outcome = 'failed';
      imprisoned = true;
      reward = 0;
      repDelta = -15;
      unlockedGold = false;
      o.customer.mood = 'angry';
      sfx('crownFail');
      S.shake(3);
      say('Jätit kuninkaan kruunun kesken! Vartijat, heittäkää tämä kelvoton seppä tyrmään!');
    } else {
      q = clamp(Number(result.quality) || 0, 0, 100);
      const flaws = Array.isArray(result.flaws) ? result.flaws.filter((f) => typeof f === 'string' && f) : [];
      const gemBad = flaws.some((f) => f.toLowerCase().indexOf('jalokivi') >= 0);

      if (q >= 85 && !gemBad) {
        outcome = 'master';
        reward = 800;
        repDelta = 25;
        unlockedGold = learn('gold');
        st.royalTitle = 'Kuninkaan kruunuseppä';
        o.customer.mood = 'happy';
        sfx('fanfare');
        S.shake(3);
        if (S.fx) {
          S.fx.burst(ITEM_X, ITEM_Y - 12, 34, { color: COL.gold, life: 1.2, gravity: 110 });
          S.fx.burst(ITEM_X, ITEM_Y - 12, 18, { color: '#fff2b0', life: 0.8, gravity: 70 });
          S.fx.burst(CX, 150, 22, { color: COL.gold, life: 1.0, gravity: 80 });
        }
        say(L('king.master', ['Uskomaton mestariteos! Tällaista kruunua ei ole nähty sukupolviin. Nimittämme sinut Kuninkaan kruunusepäksi!']));
      } else if (q >= 80) {
        outcome = 'passed';
        reward = 450;
        repDelta = 12;
        unlockedGold = learn('gold');
        o.customer.mood = 'happy';
        sfx('happy');
        sfx('coin');
        if (S.fx) {
          S.fx.burst(ITEM_X, ITEM_Y - 10, 20, { color: COL.gold, life: 0.9, gravity: 140 });
        }
        say(L('king.passed', ['Arvokas ja kaunis kruunu, seppä. Se kelpaa hovillemme mainiosti. Ota palkkiosi!']));
      } else {
        outcome = 'failed';
        imprisoned = true;
        reward = 0;
        repDelta = -15;
        unlockedGold = false;
        o.customer.mood = 'angry';
        sfx('crownFail');
        S.shake(3);
        say('Alle 80 pistettä! Tämä räpellys on loukkaus kruunuani kohtaan. Vartijat, viekää hänet tyrmään!');
      }
    }

    st.kingChallenge = outcome;
    st.money = Math.max(0, (st.money || 0) + reward);
    st.rep = clamp((st.rep || 0) + repDelta, 0, 100);
    st.today.earned += reward;
    st.stats.earned += reward;
    if (result) {
      st.today.served++;
      st.stats.served++;
      st.stats.best = Math.max(st.stats.best || 0, Math.round(q));
    }
    const note = outcome === 'master' ? 'Mestariteos' : outcome === 'passed' ? 'Hyväksytty' : (result ? 'Hylätty' : 'Luovuttu');
    logEntry(o, result ? q : null, reward, note);

    if (reward > 0) S.floatText('+' + money(reward), ITEM_X, ITEM_Y - 30, COL.gold);
    if (repDelta) queueFloat((repDelta > 0 ? '+' : '') + repDelta + ' maine', CX + 20, 150, repDelta > 0 ? COL.green : COL.red);
    if (outcome === 'master') queueFloat('Kuninkaan kruunuseppä!', 320, 110, COL.gold);
    if (imprisoned) {
      if (S.save && typeof S.save.clear === 'function') safe(() => S.save.clear());
    } else {
      safeSave();
    }

    sh.kingJudge = {
      outcome,
      result,
      q,
      reward,
      repDelta,
      unlockedGold,
      declined: false,
      imprisoned,
      kingLook: o.customer ? o.customer.look : null,
      guardLook: o.guards && o.guards[1] ? o.guards[1].look : null,
    };
    sh.phase = 'kingJudge';
  }

  // ------------------------------------------------------------------
  // Päivien 2, 4, 6, 8 erikoishahmot ja haasteet
  // ------------------------------------------------------------------
  function fmtSec(s) {
    s = Math.max(0, Math.round(s || 0));
    return Math.floor(s / 60) + ':' + pad2(s % 60);
  }

  function pendingSpecial() {
    const st = S.state;
    const sp = D().SPECIALS;
    if (!st || !sp || !sp[st.day]) return null;
    if (st.specialsDone && st.specialsDone[st.day]) return null;
    if ((st.today && st.today.visitors || 0) > 0) return null;
    return sp[st.day];
  }

  function spawnSpecial(spec) {
    const ITEMS = D().ITEMS || {};
    const it = ITEMS[spec.item] || itemObj(spec.item);
    const look = hasSpr('makeLook') ? safe(() => S.spr.makeLook(spec.style || 'noble'), null) : null;
    const specType = {
      id: spec.id || 'special',
      name: spec.title || spec.name || 'Erikoisvieras',
      minRep: 0, items: [spec.item], budget: 1, patience: 10,
      toughness: 1, wishChance: 1, matChance: 1, repairChance: 0,
      names: [spec.name || 'Vieras'], style: spec.style || 'noble',
    };
    const customer = {
      typeId: specType.id, type: specType, name: spec.name || 'Vieras', look,
      mood: 'neutral', maxPatience: 900, patience: 900, warned: false,
    };
    const wishes = (it && Array.isArray(it.wishes)) ? it.wishes.slice() : [];
    const specialOrder = {
      id: ++sh.seq,
      item: spec.item,
      material: spec.material,
      suppliedMaterial: true,
      special: true,
      specialDef: spec,
      timeLimit: spec.timeLimit || null,
      challengeDiff: spec.challengeDiff || 0,
      repair: false,
      wishes,
      wish: wishes[0] || null,
      customer,
    };
    sh.order = specialOrder;
    S.shop.current = specialOrder;
    sh.phase = 'enter';
    sh.walkT = 0;
    sh.cx = DOOR_X;
    sh.speech = null;
    sh.hag = null;
    sh.paid = null;
    sh.orderReady = false;
    sh.specialJudge = null;
    S.state.today.visitors++;
    sfx('bell');
    sfx('door');
  }

  function specialOrderSpeech(spec) {
    const lines = (spec && spec.lines) || {};
    const parts = [];
    if (lines.arrive) parts.push(lines.arrive);
    if (lines.order) parts.push(lines.order);
    if (!parts.length) parts.push('Minulla on teille erikoishaaste, seppä.');
    return [parts.join(' ')];
  }

  function acceptSpecialOrder() {
    const o = sh.order;
    if (!o || !o.special || sh.phase !== 'order') return;
    sfx('whoosh');
    sh.phase = 'forging';
    sh.moneyAtAccept = S.state.money;
    let called = false;
    S.setScene('forge', {
      order: o,
      onDone: (res) => {
        if (called) return;
        called = true;
        S.setScene('shop', { fromForge: true, result: res || null });
      },
    });
  }

  function declineSpecialOrder() {
    const o = sh.order;
    if (!o || !o.special || sh.phase !== 'order') return;
    const st = S.state;
    const spec = o.specialDef || {};
    st.specialsDone[st.day] = 'decline';
    o.customer.mood = 'neutral';
    const line = (spec.lines && spec.lines.decline) || 'Harmi. Etsin sitten toisen sepän.';
    say(line);
    logEntry(o, null, 0, 'Kieltäydyit');
    safeSave();
    toFarewell(null);
  }

  function onSpecialDone(result) {
    const o = sh.order;
    const st = S.state;
    const spec = (o && o.specialDef) || {};
    sh.cx = CX;
    sh.hag = null;
    sh.paid = null;
    sh.itemT = 0;
    sh.landed = false;

    const reasons = [];
    let q = 0;
    if (!result) {
      reasons.push('Työ jäi kesken');
    } else {
      q = clamp(Number(result.quality) || 0, 0, 100);
      if (spec.minQuality != null && q < spec.minQuality) {
        reasons.push('Laatu jäi alle ' + spec.minQuality + ' (' + Math.round(q) + ')');
      }
      if (spec.timeLimit != null && (result.timeSpent || 0) > spec.timeLimit) {
        reasons.push('Aika ylittyi (' + fmtSec(result.timeSpent) + ' / ' + fmtSec(spec.timeLimit) + ')');
      }
      const flaws = Array.isArray(result.flaws) ? result.flaws.filter((f) => typeof f === 'string' && f) : [];
      if (spec.maxFlaws != null && flaws.length > spec.maxFlaws) {
        reasons.push(spec.maxFlaws === 0 ? 'Työssä oli puutteita' : 'Liikaa puutteita (' + flaws.length + '/' + spec.maxFlaws + ')');
      }
      const sharp = (result.attrs && result.attrs.sharpness) || 0;
      if (spec.minSharp != null && sharp < spec.minSharp) {
        reasons.push('Terävyys jäi alle ' + spec.minSharp);
      }
      const beauty = (result.attrs && result.attrs.beauty) || 0;
      if (spec.minBeauty != null && beauty < spec.minBeauty) {
        reasons.push('Kauneus jäi alle ' + spec.minBeauty);
      }
    }

    const passed = reasons.length === 0;
    let reward = 0;
    let repDelta = 0;

    if (passed) {
      st.specialsDone[st.day] = 'pass';
      reward = Math.max(0, Math.round(spec.reward || 0));
      repDelta = spec.repPass || 0;
      st.money = Math.max(0, (st.money || 0) + reward);
      st.today.earned += reward;
      st.stats.earned += reward;
      st.today.served++;
      st.stats.served++;
      st.stats.best = Math.max(st.stats.best || 0, Math.round(q));
      if (repDelta) addRep(repDelta, 'erikoishaaste');
      o.customer.mood = 'happy';
      sfx('happy');
      sfx('coin');
      if (S.fx) {
        S.fx.burst(ITEM_X, ITEM_Y - 12, 28, { color: COL.gold, life: 1.0, gravity: 130 });
        S.fx.burst(ITEM_X, ITEM_Y - 12, 14, { color: '#fff2b0', life: 0.7, gravity: 80 });
      }
      if (reward > 0) S.floatText('+' + money(reward), ITEM_X, ITEM_Y - 30, COL.gold);
      say((spec.lines && spec.lines.pass) || 'Upeaa työtä, seppä! Tässä palkkionne.');
      logEntry(o, q, reward, 'Haaste ok');
    } else {
      st.specialsDone[st.day] = 'fail';
      reward = 0;
      repDelta = spec.repFail || 0;
      if (result) {
        st.today.served++;
        st.stats.served++;
        st.stats.best = Math.max(st.stats.best || 0, Math.round(q));
      }
      if (repDelta) addRep(repDelta, 'erikoishaaste');
      o.customer.mood = 'angry';
      sfx('angry');
      S.shake(3);
      say((spec.lines && spec.lines.fail) || 'Valitettavasti tämä ei täytä vaatimuksiani.');
      logEntry(o, result ? q : null, 0, result ? 'Hylätty' : 'Luovuttu');
    }
    safeSave();

    sh.specialJudge = { passed, result, q, reward, repDelta, reasons, spec };
    sh.phase = 'specialJudge';
  }

  // ------------------------------------------------------------------
  // Ticker: kello ja kärsivällisyys
  // ------------------------------------------------------------------
  // Takomisen aikainen kulumisnopeus (patience / s). Aika hyväksymisestä nollaan:
  //   item.time * 1.6 * (0.6 + 0.4 * type.patience) * (0.5 + 0.5 * p0)
  // p0 = kärsivällisyys hyväksyessä: puolet tilausvaiheen viemästä osuudesta lyhentää
  // takomisaikaa. Keskitasoinen pelaaja (~item.time) ehtii, hidas (~1.3-1.5x) myöhästyy.
  function forgeDrainRate(o) {
    const c = o.customer;
    const it = itemObj(o.item);
    let base = Math.max(20, it.time || 60) * 1.6;
    if (o.repair) base *= 0.7;            // korjauksessa ei materiaali- eikä hiontavaihetta
    const tp = clamp((c.type && c.type.patience) || 1, 0.3, 1.5);
    const p0 = clamp(c.patience, 0, 1);
    if (p0 <= 0) return 1;
    const windowS = base * (0.6 + 0.4 * tp) * (0.5 + 0.5 * p0);
    return p0 / Math.max(5, windowS);
  }

  function tick(dt) {
    if (floatQ.length) {
      floatT -= dt;
      if (floatT <= 0) {
        const f = floatQ.shift();
        if (typeof S.floatText === 'function') S.floatText(f.s, f.x, f.y, f.c);
        floatT = 0.45;
      }
    } else floatT = 0;

    const st = S.state;
    if (!st) return;
    const sc = S.scene;
    if (sc !== 'shop' && sc !== 'forge') return;
    if (sc === 'shop' && (sh.menu || cfg.open || eventOpen())) return;   // tauko / asetukset / uutiset: aika seisoo

    let mult = 1;
    if (sc === 'shop' && sh.phase === 'gap' && st.clock >= CLOSE_NEW) mult = 8;
    if (sc === 'shop' && sh.order && (sh.order.merchant || sh.order.king || sh.order.special)) mult = MERCHANT_CLOCK;
    // Takoessa 1 pelimin / 2 s: päivään mahtuu n. 5-8 asiakasta (naulat ~66, miekka ~120 pelimin/asiakas).
    const rate = sc === 'forge' ? FORGE_CLOCK_RATE : 1 / 0.7;
    st.clock = Math.min(1439, st.clock + dt * rate * mult);

    const o = sh.order;
    if (!o) return;
    const c = o.customer;
    const inv = 1 / clamp(c.type.patience || 1, 0.3, 3);
    let drain = 0;
    if (o.king) {
      if ((sc === 'forge' && sh.phase === 'forging') || (sc === 'shop' && sh.phase === 'order')) drain = dt;
    } else if (o.special) {
      drain = 0;
    } else if (sc === 'forge' && sh.phase === 'forging') {
      if (c.forgeRate == null) c.forgeRate = forgeDrainRate(o);
      const evP = (activeEvent() && activeEvent().patienceMult) || 1;
      drain = dt * c.forgeRate * evP;
    } else if (sc === 'shop' && sh.phase === 'order') {
      const evP = (activeEvent() && activeEvent().patienceMult) || 1;
      drain = dt / 90 * inv * evP;
    }
    if (drain > 0) {
      c.patience = Math.max(0, c.patience - drain);
      const pRatio = c.maxPatience ? c.patience / c.maxPatience : c.patience;
      if (pRatio < 0.3 && !c.warned) {
        c.warned = true;
        c.mood = 'impatient';
        if (o.king) {
          const warn = L('king.guardWarn', ['Kuningasta ei pidä odotuttaa, seppä.']);
          if (sc === 'shop') say(warn, true);
          else queueFloat(warn, 500, 30, COL.yellow);
        } else if (sc === 'shop') say(fmt(L('impatient', ['No, joko se tulee?']), orderVars(o)), true);
        else queueFloat(c.name + ' hermostuu...', 560, 30, COL.yellow);
      }
    }
  }
  if (!Array.isArray(S.tickers)) S.tickers = [];
  S.tickers.push(tick);

  // ------------------------------------------------------------------
  // HUD
  // ------------------------------------------------------------------
  let hudMoney = null;
  let hudFlash = 0;
  S.hud = function (ctx) {
    const st = S.state;
    if (!st) return;
    const dt = (S.time && S.time.dt) || 0.016;
    const t = (S.time && S.time.t) || 0;

    S.rect(0, 0, S.W, 20, '#3b2414');
    S.rect(0, 0, S.W, 1, '#6a4428');
    for (let i = 0; i < 16; i++) S.rect((i * 83 + 17) % 620, 4 + (i * 7) % 12, 18 + (i * 13) % 30, 1, '#331f11');
    S.rect(0, 18, S.W, 1, '#22140a');
    S.rect(0, 19, S.W, 1, '#0e0805');

    S.text('Päivä ' + st.day, 6, 7, { color: COL.light });

    icon(ctx, 'clock', 64, 5);
    const late = st.clock >= CLOSE_NEW;
    S.text(clockStr(st.clock), 76, 7, { color: late ? '#ffb070' : COL.light });

    // rullaava rahalaskuri
    const target = st.money;
    if (hudMoney === null || Math.abs(target - hudMoney) > 100000) hudMoney = target;
    const diff = target - hudMoney;
    if (Math.abs(diff) > 0.01) {
      const step = Math.max(Math.abs(diff) * dt * 5, dt * 14);
      hudMoney += Math.sign(diff) * Math.min(step, Math.abs(diff));
      hudFlash = diff > 0 ? 1 : -1;
    } else if (hudFlash) hudFlash = 0;
    icon(ctx, 'coin', 118, 5);
    S.text(money(Math.round(hudMoney)), 130, 7, { color: hudFlash > 0 ? COL.green : hudFlash < 0 ? COL.red : COL.gold });

    // tähdet
    const rep = st.rep || 0;
    for (let i = 0; i < 5; i++) {
      const x = 200 + i * 10;
      const v = clamp(rep / 20 - i, 0, 1);
      icon(ctx, 'starEmpty', x, 5);
      if (v > 0) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, 5, Math.max(1, Math.round(9 * v)), 9);
        ctx.clip();
        icon(ctx, 'star', x, 5);
        ctx.restore();
      }
    }
    const tier = tierOf(rep);
    if (st.royalTitle) S.text(st.royalTitle, 254, 7, { color: COL.gold });
    else S.text(tier ? tier.name : '', 254, 7, { color: rep >= 100 ? COL.gold : COL.muted });

    // asiakas
    const o = sh.order;
    if (o && ['order', 'forging', 'deliver', 'haggle', 'kingJudge', 'specialJudge'].indexOf(sh.phase) >= 0) {
      const c = o.customer;
      S.text(c.name, 542, 7, { color: (o.king || o.special) ? COL.gold : COL.light, align: 'right' });
      icon(ctx, o.king ? 'crown' : o.special ? 'star' : 'heart', 546, 5);
      const p = clamp(c.maxPatience ? c.patience / c.maxPatience : c.patience, 0, 1);
      let col = p > 0.6 ? '#5fb04a' : p > 0.3 ? '#e0c040' : '#d04a3a';
      if (p <= 0.3 && Math.floor(t * 4) % 2 === 0) col = '#ff7050';
      S.bar(558, 7, 76, 6, p, col);
    }
  };

  // ------------------------------------------------------------------
  // Asetukset-dialogi (alkuvalikosta ja kaupan Esc-valikosta)
  // ------------------------------------------------------------------
  const cfg = { open: false, openF: -1, drag: null, testT: -1 };
  const volLocal = { music: 0.5, sfx: 0.8 };   // näytetään, jos S.audio.getVol puuttuu

  function openSettings() {
    cfg.open = true;
    cfg.openF = (S.time && S.time.frame) || 0;
    cfg.drag = null;
  }
  function closeSettings() { cfg.open = false; cfg.drag = null; }

  function getVol(kind) {
    const a = S.audio;
    if (a && typeof a.getVol === 'function') {
      const v = Number(safe(() => a.getVol(kind), NaN));
      if (isFinite(v)) return clamp(v, 0, 1);
    }
    return volLocal[kind];
  }
  function setVol(kind, v) {
    v = clamp(Math.round(v * 100) / 100, 0, 1);
    volLocal[kind] = v;
    const a = S.audio;
    if (a && typeof a.setVol === 'function') safe(() => a.setVol(kind, v));
  }
  function isMuted() { return !!(S.audio && S.audio.muted); }
  function setMuted(m) {
    const a = S.audio;
    if (!a) return;
    if (typeof a.setMuted === 'function') safe(() => a.setMuted(!!m));
    else if (typeof a.toggleMute === 'function' && !!a.muted !== !!m) safe(() => a.toggleMute());
  }
  // efektiliu'un testiääni korkeintaan 5 krt/s
  function testSfx() {
    const t = (S.time && S.time.t) || 0;
    if (cfg.testT >= 0 && t >= cfg.testT && t - cfg.testT < 0.2) return;
    cfg.testT = t;
    sfx('hammer');
  }

  // yksi säädinrivi: nimi, [-], palkki, [+], prosentti
  function volRow(kind, label, x, y, w, live) {
    const inp = S.input;
    const rh = 18;
    const bx = x + 64, bw = 18;           // miinus-nappi
    const tx = bx + bw + 8;               // palkin alku
    const pw = 58;                        // plus-napille ja prosentille varattu tila
    const tw2 = w - (tx - x) - pw - 8;    // palkin leveys
    const px = tx + tw2 + 8;              // plus-nappi
    S.text(label, x, y + 6, { color: COL.light });

    let v = getVol(kind);
    const step = (d) => {
      const nv = clamp(Math.round((v + d) * 10) / 10, 0, 1);
      if (nv !== v) { setVol(kind, nv); v = nv; if (kind === 'sfx') testSfx(); }
    };
    if (S.button('set_' + kind + '_dn', bx, y, bw, rh, '-', { small: true, enabled: v > 0 }) && live) step(-0.1);
    if (S.button('set_' + kind + '_up', px, y, bw, rh, '+', { small: true, enabled: v < 1 }) && live) step(0.1);

    // vetäminen: koko palkin alue (myös hieman sen ympäriltä)
    const hit = S.hover(tx - 4, y - 2, tw2 + 8, rh + 4);
    if (live && inp.pressed && hit) cfg.drag = kind;
    if (cfg.drag === kind) {
      if (!inp.down && !inp.pressed) cfg.drag = null;
      else {
        const nv = clamp(Math.round((inp.x - tx) / tw2 * 100) / 100, 0, 1);
        if (nv !== v || inp.pressed) {
          if (nv !== v) setVol(kind, nv);
          v = nv;
          if (kind === 'sfx') testSfx();
        }
      }
    }

    // ura
    const ty = y + 6, th = 6;
    S.rect(tx - 1, ty - 1, tw2 + 2, th + 2, '#140a05');
    S.rect(tx, ty, tw2, th, '#2a1a0e');
    S.rect(tx, ty, tw2, 1, '#1a0f07');
    const fw = Math.round(tw2 * v);
    if (fw > 0) {
      const muted = isMuted();
      S.rect(tx, ty, fw, th, muted ? '#6a5a48' : '#d08a34');
      S.rect(tx, ty, fw, 1, muted ? '#8a7860' : '#ffc060');
      S.rect(tx, ty + th - 1, fw, 1, muted ? '#4a3e32' : '#8a4e1c');
    }
    // asteikkoviivat 10 %:n välein
    for (let i = 1; i < 10; i++) S.rect(tx + Math.round(tw2 * i / 10), ty + th + 2, 1, i === 5 ? 3 : 2, '#5a4028');
    // nuppi (pieni rautalaatta)
    const kx = Math.round(tx + tw2 * v) - 3, ky = y + 1;
    const hot = cfg.drag === kind || (live && hit);
    S.rect(kx, ky, 7, 16, '#140a05');
    S.rect(kx + 1, ky + 1, 5, 14, hot ? '#d8cfc4' : '#a89c90');
    S.rect(kx + 1, ky + 1, 5, 1, '#f4ece0');
    S.rect(kx + 1, ky + 14, 5, 1, '#5a524a');
    S.rect(kx + 3, ky + 4, 1, 8, '#6a6058');

    S.text(Math.round(v * 100) + ' %', x + w, y + 6, { align: 'right', color: isMuted() ? COL.dim : COL.gold });
  }

  // pikselityylinen valintaruutu
  function checkbox(label, x, y, on, live) {
    const inp = S.input;
    const lw = tw(label);
    const hit = S.hover(x - 2, y - 2, 12 + 8 + lw + 4, 16);
    const hot = live && hit;
    S.rect(x, y, 12, 12, hot ? '#f0c050' : '#140a05');
    S.rect(x + 1, y + 1, 10, 10, '#2a1a0e');
    S.rect(x + 1, y + 1, 10, 1, '#1a0f07');
    S.rect(x + 1, y + 1, 1, 10, '#1a0f07');
    S.rect(x + 1, y + 10, 10, 1, '#5a4028');
    S.rect(x + 10, y + 1, 1, 10, '#5a4028');
    if (on) {
      // väkänen 2 px paksuna
      const pts = [[2, 5], [3, 6], [4, 7], [5, 6], [6, 5], [7, 4], [8, 3]];
      for (const [px, py] of pts) {
        S.rect(x + px + 1, y + py + 1, 2, 2, '#140a05');
        S.rect(x + px, y + py, 2, 2, COL.gold);
      }
    }
    S.text(label, x + 20, y + 3, { color: hot ? '#fff8e6' : COL.light });
    if (live && inp.pressed && hit) { sfx('click'); return true; }
    return false;
  }

  // piirtää dialogin ja käsittelee sen syötteen; kutsu näkymän draw'n lopussa
  function drawSettings(ctx) {
    if (!cfg.open) return;
    const live = ((S.time && S.time.frame) || 0) !== cfg.openF;   // avausframella ei syötettä
    dim(0.6);
    const w = 320, h = 232, x = (S.W - w) / 2, y = 64;
    S.panel(x, y, w, h, 'stone');
    S.text('Asetukset', S.W / 2, y + 12, { align: 'center', scale: 2, color: COL.gold });
    S.rect(x + 20, y + 34, w - 40, 1, 'rgba(0,0,0,0.45)');
    S.rect(x + 20, y + 35, w - 40, 1, 'rgba(255,235,210,0.10)');

    volRow('music', 'Musiikki', x + 20, y + 46, w - 40, live);
    volRow('sfx', 'Efektit', x + 20, y + 74, w - 40, live);

    // Kappalevalitsin / soittolista
    const list = S.audio && typeof S.audio.list === 'function' ? S.audio.list() : [];
    const curInfo = S.audio && typeof S.audio.trackInfo === 'function' ? S.audio.trackInfo() : null;
    const autoOn = S.audio && typeof S.audio.isAuto === 'function' ? S.audio.isAuto() : true;
    const curIdx = curInfo && list.length ? list.findIndex((t) => t.id === curInfo.id) : -1;
    S.text('Kappale', x + 20, y + 102, { color: COL.light });
    const countTxt = curIdx >= 0 ? (curIdx + 1) + '/' + list.length : '';
    S.text((autoOn ? 'Auto ' : 'Valittu ') + countTxt, x + w - 20, y + 102, { align: 'right', color: autoOn ? COL.dim : COL.gold });

    const ry = y + 114;
    if (S.button('set_tr_prev', x + 20, ry, 22, 18, '<', { small: true, enabled: live && list.length > 1 })) {
      if (S.audio.unlock) S.audio.unlock();
      if (S.audio.prevTrack) S.audio.prevTrack();
    }
    S.rect(x + 46, ry, 174, 18, '#140a05');
    S.rect(x + 47, ry + 1, 172, 16, '#2a1a0e');
    S.rect(x + 47, ry + 1, 172, 1, '#1a0f07');
    S.rect(x + 47, ry + 16, 172, 1, '#5a4028');
    S.text((curInfo && curInfo.title) || '-', x + 133, ry + 5, { align: 'center', color: COL.gold });
    if (S.button('set_tr_next', x + 224, ry, 22, 18, '>', { small: true, enabled: live && list.length > 1 })) {
      if (S.audio.unlock) S.audio.unlock();
      if (S.audio.nextTrack) S.audio.nextTrack();
    }
    if (S.button('set_tr_auto', x + 250, ry, 50, 18, 'Auto', { small: true, active: autoOn, enabled: live && list.length > 0 })) {
      if (S.audio.unlock) S.audio.unlock();
      if (S.audio.setAuto) S.audio.setAuto(true);
    }

    const m = isMuted();
    if (checkbox('Mykistä kaikki', x + 20, y + 144, m, live)) setMuted(!m);
    S.text('(M)', x + w - 20, y + 147, { align: 'right', color: COL.dim });
    const tutOn = S.tut && S.tut.isEnabled ? S.tut.isEnabled() : true;
    if (checkbox('Näytä tutoriaali', x + 20, y + 168, tutOn, live)) {
      if (S.tut && S.tut.setEnabled) S.tut.setEnabled(!tutOn);
    }

    if (S.button('set_close', S.W / 2 - 60, y + h - 34, 120, 22, 'Sulje (Esc)', { hotkey: 'Escape' }) && live) {
      closeSettings();
    }
  }

  // ------------------------------------------------------------------
  // Tallennukset-dialogi (alkuvalikko, kaupan taukovalikko, päivän loppu)
  // ------------------------------------------------------------------
  const sav = { open: false, mode: 'load', slots: [], confirm: null, lock: 0 };

  function saveSlotCount() {
    const n = S.save && typeof S.save.SLOTS === 'number' ? S.save.SLOTS : 5;
    return n > 0 ? n : 5;
  }
  function saveHasAny() {
    if (!S.save) return false;
    if (typeof S.save.hasAny === 'function') return !!safe(() => S.save.hasAny(), false);
    if (typeof S.save.list === 'function') {
      const a = safe(() => S.save.list(), null);
      if (Array.isArray(a)) return a.some(Boolean);
    }
    return typeof S.save.has === 'function' ? !!safe(() => S.save.has(), false) : false;
  }
  function saveList() {
    const n = saveSlotCount();
    if (S.save && typeof S.save.list === 'function') {
      const a = safe(() => S.save.list(), null);
      if (Array.isArray(a)) {
        const out = [];
        for (let i = 0; i < n; i++) out.push(a[i] || null);
        return out;
      }
    }
    const out = new Array(n).fill(null);
    if (S.save && typeof S.save.has === 'function' && safe(() => S.save.has(), false)) {
      const s = safe(() => S.save.load(), null);
      if (s) {
        out[0] = {
          slot: 0, day: s.day || 1, clock: s.clock != null ? s.clock : DAY_START,
          money: s.money || 0, rep: s.rep || 0, royalTitle: s.royalTitle || null,
          kingChallenge: s.kingChallenge || null, savedAt: 0, label: '',
        };
      }
    }
    return out;
  }
  function fmtSavedAt(ts) {
    if (!(ts > 0)) return '';
    try {
      const d = new Date(ts);
      if (!isFinite(d.getTime())) return '';
      return pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '. ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    } catch (e) {
      return '';
    }
  }
  function openSaves(mode) {
    sav.open = true;
    sav.mode = mode === 'both' ? 'both' : 'load';
    sav.confirm = null;
    sav.lock = (S.time && S.time.frame) || 0;
    sav.slots = saveList();
  }
  function closeSaves() {
    sav.open = false;
    sav.confirm = null;
  }
  function refreshSaves() {
    sav.slots = saveList();
    if (S.scene === 'title') refreshTitleInfo();
  }
  function saveToSlot(i) {
    if (!S.state) return;
    const label = 'Päivä ' + (S.state.day || 1) + (S.scene === 'dayEnd' ? ' ilta' : ' ' + clockStr(S.state.clock));
    let ok = false;
    if (S.save && typeof S.save.saveSlot === 'function') ok = !!safe(() => S.save.saveSlot(i, label), false);
    if (ok) {
      sfx('scroll');
      S.floatText('Tallennettu paikkaan ' + i + '!', S.W / 2, 60, COL.gold);
      sav.confirm = null;
      refreshSaves();
    } else {
      sfx('error');
      S.floatText('Tallennus epäonnistui', S.W / 2, 60, COL.red);
    }
  }
  function loadFromSlot(i) {
    let s = null;
    if (S.save && typeof S.save.loadSlot === 'function') s = safe(() => S.save.loadSlot(i), null);
    else if (i === 0 && S.save && typeof S.save.load === 'function') s = safe(() => S.save.load(), null);
    if (!s) {
      sfx('error');
      S.floatText('Lataus epäonnistui', S.W / 2, 60, COL.red);
      refreshSaves();
      return;
    }
    S.state = s;
    ensureState();
    hudMoney = null;
    resetShop();
    closeSaves();
    closeSettings();
    sh.menu = false;
    sfx('click');
    S.setScene('shop', { start: true });
  }
  function deleteFromSlot(i) {
    if (S.save && typeof S.save.deleteSlot === 'function') safe(() => S.save.deleteSlot(i));
    else if (i === 0 && S.save && typeof S.save.clear === 'function') safe(() => S.save.clear());
    sfx('click');
    sav.confirm = null;
    refreshSaves();
  }

  function drawSaves(ctx) {
    if (!sav.open) return;
    const live = ((S.time && S.time.frame) || 0) !== sav.lock;
    dim(0.65);
    const w = 500, h = 270, x = (S.W - w) / 2, y = (S.H - h) / 2;
    S.panel(x, y, w, h, 'stone');
    S.text('Tallennukset', S.W / 2, y + 10, { align: 'center', scale: 2, color: COL.gold });
    S.rect(x + 14, y + 30, w - 28, 1, 'rgba(0,0,0,0.45)');
    S.rect(x + 14, y + 31, w - 28, 1, 'rgba(255,235,210,0.10)');

    const rx = x + 14, rw = w - 28;
    const delW = 52, loadW = 48, saveW = 64, bgap = 4;
    const delX = rx + rw - 6 - delW;
    const loadX = delX - bgap - loadW;
    const saveX = loadX - bgap - saveW;
    const n = saveSlotCount();
    const ry0 = y + 36, rowStep = 38, rh = 34;

    for (let i = 0; i < n; i++) {
      const m = sav.slots[i] || null;
      const ry = ry0 + i * rowStep;
      const by = ry + 7;
      S.rect(rx, ry, rw, rh, i === 0 ? 'rgba(34,24,14,0.68)' : 'rgba(20,12,6,0.55)');
      S.rect(rx, ry, rw, 1, 'rgba(255,235,210,0.08)');
      S.rect(rx, ry + rh - 1, rw, 1, 'rgba(0,0,0,0.45)');

      const slotName = i === 0 ? 'Automaattinen' : 'Paikka ' + i;
      S.text(slotName, rx + 8, ry + 6, { color: m ? COL.gold : COL.muted });

      const rightLim = (sav.mode === 'both' && i > 0) ? saveX - 6 : loadX - 6;
      const infoX = rx + 96;
      const infoW = Math.max(40, rightLim - infoX);

      if (m) {
        const topLine = 'Pv ' + (m.day || 1) + ' · ' + money(m.money || 0);
        S.text(clipText(topLine, infoW), infoX, ry + 6, { color: COL.light });
        const title = m.royalTitle || ((tierOf(m.rep || 0) || {}).name) || '';
        const when = fmtSavedAt(m.savedAt) || (m.label ? String(m.label) : '');
        const sub = title && when ? title + ' · ' + when : (title || when);
        if (sub) S.text(clipText(sub, rightLim - (rx + 8)), rx + 8, ry + 19, { color: m.royalTitle ? COL.gold : COL.muted });
      } else {
        S.text('(Tyhjä)', infoX, ry + 6, { color: COL.dim });
      }

      if (sav.mode === 'both' && i > 0 && S.state) {
        const cfSave = !!(sav.confirm && sav.confirm.type === 'save' && sav.confirm.slot === i);
        if (cfSave) S.rect(saveX - 1, by - 1, saveW + 2, 22, COL.gold);
        if (S.button('sav_s' + i, saveX, by, saveW, 20, cfSave ? 'Korvaa?' : 'Tallenna', { small: true }) && live) {
          if (m && !cfSave) sav.confirm = { type: 'save', slot: i };
          else saveToSlot(i);
        }
      }
      if (m) {
        if (S.button('sav_l' + i, loadX, by, loadW, 20, 'Lataa', { small: true }) && live) {
          loadFromSlot(i);
          return;
        }
        const cfDel = !!(sav.confirm && sav.confirm.type === 'del' && sav.confirm.slot === i);
        if (cfDel) S.rect(delX - 1, by - 1, delW + 2, 22, COL.red);
        if (S.button('sav_d' + i, delX, by, delW, 20, cfDel ? 'Varma?' : 'Poista', { small: true }) && live) {
          if (!cfDel) sav.confirm = { type: 'del', slot: i };
          else deleteFromSlot(i);
        }
      }
    }

    if (S.button('sav_close', S.W / 2 - 60, y + h - 32, 120, 22, 'Sulje (Esc)', { hotkey: 'Escape' }) && live) {
      closeSaves();
    }
  }

  // ------------------------------------------------------------------
  // SCENE: title
  // ------------------------------------------------------------------
  const ti = { t: 0, confirm: false, info: null, royal: false, hasAny: false, ember: 0, vig: null };

  function refreshTitleInfo() {
    ti.info = null;
    ti.royal = false;
    ti.hasAny = saveHasAny();
    const has = safe(() => S.save.has(), false);
    if (has) {
      const s = safe(() => S.save.load(), null);
      if (s) {
        ti.royal = !!s.royalTitle;
        ti.info = 'Päivä ' + (s.day || 1) + ' · ' + money(s.money || 0) + ' · ' + (s.royalTitle || (tierOf(s.rep || 0) || {}).name);
      }
    }
  }

  function startNewGame() {
    safe(() => S.save.clear());
    S.state = S.newState();
    ensureState();
    S.state.tut = { done: false, seen: {} };
    S.state.today.repStart = S.state.rep;
    hudMoney = null;
    resetShop();
    safeSave();
    S.setScene('shop', { start: true });
  }
  function continueGame() {
    const s = safe(() => S.save.load(), null);
    S.state = s || S.newState();
    ensureState();
    hudMoney = null;
    resetShop();
    S.setScene('shop', { start: true });
  }

  // Kertaluonteinen vinjetti + tunnelmavarjostus alkuvalikolle
  function buildTitleVignette() {
    const cv = document.createElement('canvas');
    cv.width = S.W; cv.height = S.H;
    const c = cv.getContext('2d');
    // Pehmeä tummennus, joka jättää oikean puolen ahjon kajastamaan
    const g = c.createRadialGradient(430, 195, 50, 320, 180, 380);
    g.addColorStop(0, 'rgba(10,5,3,0.34)');
    g.addColorStop(0.55, 'rgba(10,5,3,0.62)');
    g.addColorStop(1, 'rgba(6,3,2,0.88)');
    c.fillStyle = g;
    c.fillRect(0, 0, S.W, S.H);
    // Hienovarainen tummennus ylä- ja alareunaan tekstin luettavuudeksi
    const tb = c.createLinearGradient(0, 0, 0, S.H);
    tb.addColorStop(0, 'rgba(6,3,2,0.52)');
    tb.addColorStop(0.28, 'rgba(6,3,2,0)');
    tb.addColorStop(0.76, 'rgba(6,3,2,0)');
    tb.addColorStop(1, 'rgba(6,3,2,0.68)');
    c.fillStyle = tb;
    c.fillRect(0, 0, S.W, S.H);
    return cv;
  }

  S.scenes.title = {
    enter() {
      ti.t = 0;
      ti.confirm = false;
      closeSaves();
      refreshTitleInfo();
    },
    exit() { ti.confirm = false; closeSettings(); closeSaves(); },
    update(dt) {
      ti.t += dt;
      ti.ember -= dt;
      if (ti.ember <= 0 && S.fx) {
        ti.ember = S.rand(0.08, 0.19);
        const fromForge = Math.random() < 0.65;
        S.fx.spawn({
          x: fromForge ? S.rand(360, 610) : S.rand(20, S.W - 20),
          y: S.H + 2,
          vx: S.rand(-10, 8), vy: S.rand(-55, -24),
          life: S.rand(1.8, 3.4),
          color: S.pick(['#ffd27a', '#ffb040', '#ff7a20', '#ff5a10']),
          size: 1,
        });
      }
      if (S.cat) {
        const titleInteractive = !ti.confirm && !cfg.open && !sav.open;
        const info = {
          scene: 'title',
          interactive: titleInteractive,
          rightCardOpen: false,
          bottomPanelOpen: false,
          hasCustomer: false,
          weather: 'clear',
        };
        S.cat.update(dt, info);
        if (titleInteractive && S.input.pressed && S.cat.handleClick(info)) {
          S.input.pressed = false;
        }
      }
    },
    draw(ctx) {
      const t = ti.t;
      drawBG(ctx, t);
      if (!ti.vig) ti.vig = buildTitleVignette();
      ctx.drawImage(ti.vig, 0, 0);
      if (S.cat) {
        S.cat.drawBehind(ctx);
        S.cat.drawFront(ctx);
      }

      // Hienovarainen ahjon lämpöhehku alareunassa
      const fl = 0.78 + 0.22 * Math.sin(t * 3.1);
      const hg = ctx.createRadialGradient(470, S.H + 10, 20, 470, S.H, 260);
      hg.addColorStop(0, 'rgba(255,125,35,' + (0.20 * fl).toFixed(3) + ')');
      hg.addColorStop(1, 'rgba(255,90,15,0)');
      ctx.fillStyle = hg;
      ctx.fillRect(180, 120, 460, 240);

      // Valinnainen pieni kruunu jos Kuninkaan kruunuseppä
      if (ti.royal && hasSpr('drawIcon')) {
        safe(() => S.spr.drawIcon(ctx, 'crown', S.W / 2 - 4, 13, 1));
      }

      // Näyttävä keskiaikainen taottu otsikko ("TAO & TINGI")
      const tx = S.W / 2;
      if (typeof S.drawMedievalTitle === 'function') {
        S.drawMedievalTitle(ctx, tx, 26, t);
      } else {
        const ty = 48;
        S.text('TAO & TINGI', tx + 2, ty + 3, { scale: 3, align: 'center', color: '#0d0502', shadow: false });
        S.text('TAO & TINGI', tx, ty, { scale: 3, align: 'center', color: '#ffd166', shadow: false });
      }

      // Alaotsikko ja hillitty miekkaerotin
      S.text('Tao, tingi ja nosta mainettasi keskiaikaisessa kylässä', tx, 82, {
        align: 'center', color: '#d8c29d',
      });
      S.rect(206, 108, 60, 1, 'rgba(220,178,108,0.32)');
      S.rect(374, 108, 60, 1, 'rgba(220,178,108,0.32)');
      drawItem(ctx, 'sword', 'steel', tx, 108, { scale: 1.6, quality: 100 });

      // Valikko: siisti, hillitty tumma kehys nappien ympärillä
      const has = !!ti.info;
      const hasAny = !!ti.hasAny || has;
      const interactive = !ti.confirm && !cfg.open && !sav.open;
      const bw = 160, bh = 22, gap = 5;
      const bx = Math.round(S.W / 2 - bw / 2);
      const topY = 136;

      let ny = topY;
      const yCont = has ? ny : -1;
      if (has) ny += bh + 15;
      const yNew = ny; ny += bh + gap;
      const ySav = hasAny ? ny : -1;
      if (hasAny) ny += bh + gap;
      const ySet = ny; ny += bh;

      const px = bx - 14, py = topY - 10, pw = bw + 28, ph = (ny - topY) + 20;
      S.rect(px + 2, py + 2, pw, ph, 'rgba(0,0,0,0.38)');
      S.rect(px, py, pw, ph, 'rgba(14,9,7,0.72)');
      S.rect(px, py, pw, 1, 'rgba(210,168,106,0.28)');
      S.rect(px, py + ph - 1, pw, 1, 'rgba(210,168,106,0.16)');
      S.rect(px, py, 1, ph, 'rgba(210,168,106,0.20)');
      S.rect(px + pw - 1, py, 1, ph, 'rgba(210,168,106,0.20)');

      if (interactive) {
        if (has && S.button('title_cont', bx, yCont, bw, bh, 'Jatka', { hotkey: 'Enter', active: true })) continueGame();
        if (S.button('title_new', bx, yNew, bw, bh, 'Uusi peli', { hotkey: has ? undefined : 'Enter', active: !has })) {
          if (has) ti.confirm = true;
          else startNewGame();
        }
        if (hasAny && S.button('title_saves', bx, ySav, bw, bh, 'Tallennukset')) openSaves('load');
        if (S.button('title_set', bx, ySet, bw, bh, 'Asetukset')) openSettings();
      } else {
        if (has) S.panel(bx, yCont, bw, bh, 'dark');
        S.panel(bx, yNew, bw, bh, 'dark');
        if (hasAny) S.panel(bx, ySav, bw, bh, 'dark');
        S.panel(bx, ySet, bw, bh, 'dark');
      }
      if (has) {
        S.text(clipText(ti.info, bw + 12), tx, yCont + bh + 3, {
          align: 'center', color: ti.royal ? COL.gold : COL.muted,
        });
      }

      // Alareunan rauhallinen ohjerivi
      S.text('Hiiri: kaikki toiminnot   ·   Välilyönti: palkeet/vasara   ·   M: äänet', tx, 338, {
        align: 'center', color: '#9c876c',
      });

      if (t < 0.35) dim((1 - t / 0.35) * 0.7);

      if (ti.confirm) {
        dim(0.55);
        const w = 320, h = 100, x = (S.W - w) / 2, y = 130;
        S.panel(x, y, w, h, 'stone');
        S.text('Aloitetaanko uusi peli?', S.W / 2, y + 14, { align: 'center', color: COL.gold, scale: 1 });
        S.text('Nykyinen tallennus korvataan.', S.W / 2, y + 32, { align: 'center', color: COL.light });
        if (S.button('title_yes', x + 20, y + 62, 130, 24, 'Kyllä, uusi peli')) startNewGame();
        if (S.button('title_no', x + w - 150, y + 62, 130, 24, 'Peruuta', { hotkey: 'Escape' })) ti.confirm = false;
      }
      drawSettings(ctx);
      drawSaves(ctx);
    },
  };

  function catInfo(interactive) {
    const ph = sh.phase;
    const o = sh.order;
    const rightCardOpen = ph === 'mshop' || ph === 'order' || ph === 'deliver' || ph === 'haggle'
      || ph === 'kingJudge' || ph === 'specialJudge' || ph === 'farewell';
    const bottomPanelOpen = ph === 'mshop' || ph === 'order' || ph === 'deliver' || ph === 'haggle';
    const hasCustomer = !!(o && ph !== 'gap' && ph !== 'forging' && ph !== 'enter' && ph !== 'exit');
    return {
      scene: S.scene,
      interactive: !!interactive,
      hasCustomer,
      customerX: sh.cx,
      rightCardOpen,
      bottomPanelOpen,
      weather: (S.weather && S.weather.current) ? S.weather.current().type : 'clear',
      onCharmCustomer() {
        const cur = sh.order;
        const c = cur && cur.customer;
        if (!c) return;
        const maxP = c.maxPatience || 1;
        const boost = c.maxPatience ? Math.max(8, maxP * 0.12) : maxP * 0.12;
        c.patience = Math.min(maxP, (c.patience || 0) + boost);
        if (c.mood === 'impatient') c.mood = 'neutral';
        else if (c.mood === 'neutral') c.mood = 'happy';
      },
      onGiftCoin(amt) {
        if (S.state) {
          S.state.money = (S.state.money || 0) + amt;
          if (S.state.today) S.state.today.earned = (S.state.today.earned || 0) + amt;
        }
        sfx('coin');
      },
    };
  }

  // ------------------------------------------------------------------
  // SCENE: shop
  // ------------------------------------------------------------------
  S.scenes.shop = {
    enter(p) {
      p = p || {};
      ensureState();
      sh.menu = false;
      closeSettings();
      closeSaves();
      sh.skipFrame = false;
      if (p.fromForge) {
        handleForgeReturn(p.result);
      } else {
        const kingDue = S.state.day >= 10 && !S.state.kingChallenge;
        const specDue = !kingDue ? pendingSpecial() : null;
        if (p.start || !sh.phase || sh.phase === 'forging' || (kingDue && !(sh.order && sh.order.king)) || (specDue && !(sh.order && sh.order.special))) {
          resetShop();
          sh.gapT = kingDue ? 1.2 : specDue ? 1.4 : 1.8;
          if (S.state.clock < CLOSE_NEW) {
            sh.banner = 3.2;
            sh.bannerLine = kingDue
              ? 'Torvet soivat kylän portilla. Itse kuningas saapuu!'
              : specDue
                ? (specDue.title ? specDue.title + ' saapuu pajaan!' : 'Erityinen vieras saapuu pajaan!')
                : L('dayStart', ['Ahjo on sytytetty. Uusi päivä alkaa.']);
          }
          if (!kingDue && !specDue) safe(() => rollMerchant());
          safe(() => rollDailyEvent());
        }
      }
    },
    exit() { sh.menu = false; sh.eventModal = false; closeSettings(); closeSaves(); },
    update(dt) {
      sh.t += dt;
      const evOpen = eventOpen();
      if (!cfg.open && !sav.open && !evOpen && S.keyPressed('Escape')) { sh.menu = !sh.menu; sfx('click'); }
      const interactive = !sh.menu && !cfg.open && !sav.open && !evOpen;
      if (S.cat) {
        S.cat.update(dt, catInfo(interactive));
        if (interactive && S.input.pressed && S.cat.handleClick(catInfo(true))) {
          S.input.pressed = false;
        }
      }
      if (cfg.open || sav.open) return;   // overlay-dialogit käsittelevät syötteen (myös Escin) draw'ssa
      if (evOpen) return;                 // aamun kylän uutiset pysäyttävät pelin kuittaukseen asti
      if (sh.menu) return;
      if (sh.banner > 0) sh.banner -= dt;
      if (sh.learnT > 0) sh.learnT -= dt;

      const sp = sh.speech;
      if (sp && sp.n < sp.total) {
        sp.n = Math.min(sp.total, sp.n + dt * CPS);
        if (S.input.pressed || S.keyPressed('Enter') || S.keyPressed('Space')) { sp.n = sp.total; sh.skipFrame = true; }
      }

      const st = S.state;
      switch (sh.phase) {
        case 'gap': {
          if (st.clock >= DAY_END) { S.setScene('dayEnd', {}); return; }
          if (st.clock >= CLOSE_NEW) break;
          sh.gapT -= dt;
          if (sh.gapT <= 0) spawnCustomer();
          break;
        }
        case 'enter': {
          sh.walkT += dt;
          sh.cx = walkPos().x;
          if (sh.walkT >= ENTER_A + ENTER_B) {
            sh.cx = CX;
            sh.orderReady = false;
            if (sh.order && sh.order.merchant) {
              sh.phase = 'mshop';
              say(merchantSpeech(sh.order));
            } else if (sh.order && sh.order.king) {
              sh.phase = 'order';
              say(kingOrderSpeech());
            } else if (sh.order && sh.order.special) {
              sh.phase = 'order';
              say(specialOrderSpeech(sh.order.specialDef));
            } else {
              sh.phase = 'order';
              say(orderSpeech(sh.order));
              if ((st.day || 1) === 1 && S.tut && S.tut.trigger) S.tut.trigger('shop_welcome');
            }
          }
          break;
        }
        case 'mshop': break;
        case 'order': {
          if (speechDone() && !sh.skipFrame) sh.orderReady = true;
          if (sh.order && sh.order.customer.patience <= 0) {
            if (sh.order.king) onKingDone(null);
            else customerStorms();
          }
          break;
        }
        case 'kingJudge': {
          sh.itemT += dt;
          if (!sh.landed && sh.itemT >= 0.3) {
            sh.landed = true;
            if (sh.kingJudge && sh.kingJudge.result) { sfx('clang', { vol: 0.5 }); S.shake(1); }
          }
          const kj = sh.kingJudge;
          if (kj && kj.outcome === 'master' && S.fx) {
            sh.sparkT -= dt;
            if (sh.sparkT <= 0) {
              sh.sparkT = S.rand(0.12, 0.3);
              const iy = COUNTER_REST - itemH('crown');
              S.fx.spawn({ x: ITEM_X + S.rand(-34, 34), y: iy + S.rand(-12, 6), vy: -10, life: 0.55, color: S.pick([COL.gold, '#fff6d0']), size: 1 });
            }
          }
          break;
        }
        case 'specialJudge': {
          sh.itemT += dt;
          if (!sh.landed && sh.itemT >= 0.3) {
            sh.landed = true;
            if (sh.specialJudge && sh.specialJudge.result) { sfx('clang', { vol: 0.5 }); S.shake(1); }
          }
          const sj = sh.specialJudge;
          if (sj && sj.passed && S.fx) {
            sh.sparkT -= dt;
            if (sh.sparkT <= 0) {
              sh.sparkT = S.rand(0.15, 0.35);
              const iy = sh.order ? COUNTER_REST - itemH(sh.order.item) : ITEM_Y;
              S.fx.spawn({ x: ITEM_X + S.rand(-30, 30), y: iy + S.rand(-10, 6), vy: -10, life: 0.5, color: S.pick([COL.gold, '#fff6d0']), size: 1 });
            }
          }
          break;
        }
        case 'deliver':
        case 'haggle': {
          sh.itemT += dt;
          if (!sh.landed && sh.itemT >= 0.3) { sh.landed = true; sfx('clang', { vol: 0.5 }); S.shake(1); }
          const h = sh.hag;
          if (h && h.q >= 85 && S.fx) {
            sh.sparkT -= dt;
            if (sh.sparkT <= 0) {
              sh.sparkT = S.rand(0.15, 0.4);
              const iy = sh.order ? COUNTER_REST - itemH(sh.order.item) : ITEM_Y;
              S.fx.spawn({ x: ITEM_X + S.rand(-30, 30), y: iy + S.rand(-10, 6), vy: -8, life: 0.5, color: '#fff6d0', size: 1 });
            }
          }
          break;
        }
        case 'farewell': {
          if (speechDone()) {
            sh.farewellT += dt;
            if (sh.farewellT > 1.8 || (sh.farewellT > 0.25 && S.input.pressed && !sh.skipFrame)) startExit();
          }
          break;
        }
        case 'exit': {
          sh.walkT += dt;
          sh.cx = walkPos().x;
          if (sh.walkT >= EXIT_B + EXIT_A) {
            sh.order = null;
            sh.speech = null;
            sh.hag = null;
            sh.paid = null;
            sh.specialJudge = null;
            S.shop.current = null;
            sh.phase = 'gap';
            sh.gapT = S.rand(2, 4) * ((activeEvent() && activeEvent().gapMult) || 1);
          }
          break;
        }
        default: break;
      }
    },
    draw(ctx) {
      const t = (S.time && S.time.t) || sh.t;
      const evOpen = eventOpen();
      const interactive = !sh.menu && !cfg.open && !sav.open && !evOpen;
      drawBG(ctx, t);
      if (S.cat) S.cat.drawBehind(ctx);

      const o = sh.order;
      const c = o && o.customer;
      // piirtojärjestys: tausta -> kissa (taka-ala) -> asiakas (ja vartijat) -> tiski -> kissa (tiski) -> esine -> UI
      if (c && sh.phase !== 'gap' && sh.phase !== 'forging') {
        const walking = sh.phase === 'enter' || sh.phase === 'exit';
        const bob = walking ? -Math.abs(Math.sin(sh.walkT * 9)) * 3 : 0;
        const bobG = walking ? -Math.abs(Math.sin(sh.walkT * 9 + 1.2)) * 2.5 : 0;
        const wp = walking ? walkPos() : { x: CX, y: feetY(), clip: false };
        const drawParty = () => {
          if (o && o.king && Array.isArray(o.guards) && o.guards.length >= 2) {
            let spread = 1;
            if (sh.phase === 'enter') {
              spread = wp.clip ? 0.28 : (0.28 + 0.72 * easeOut(clamp((sh.walkT - ENTER_A) / ENTER_B, 0, 1)));
            } else if (sh.phase === 'exit') {
              spread = wp.clip ? 0.28 : (1 - 0.72 * easeIn(clamp(sh.walkT / EXIT_B, 0, 1)));
            }
            const gx = Math.round(86 * spread);
            drawCustomer(ctx, o.guards[0], wp.x - gx, wp.y + bobG, t);
            drawCustomer(ctx, o.guards[1], wp.x + gx, wp.y + bobG, t);
          }
          drawCustomer(ctx, c, wp.x, wp.y + bob, t);
        };
        if (wp.clip) {
          // kadulla oviaukon takana: näkyy vain oviaukon läpi
          ctx.save();
          ctx.beginPath();
          ctx.rect(DOOR.x, DOOR.y, DOOR.w, DOOR.h);
          ctx.clip();
          drawParty();
          ctx.restore();
        } else {
          drawParty();
        }
      }
      drawCounter(ctx, t);
      if (S.cat) S.cat.drawFront(ctx);

      // esine tiskillä: alareuna pöytälevyllä, putoaa paikalleen
      const h = sh.hag;
      const kj = sh.kingJudge;
      const sj = sh.specialJudge;
      if (h && o && (sh.phase === 'deliver' || sh.phase === 'haggle' || sh.phase === 'farewell')) {
        const p = clamp(sh.itemT / 0.3, 0, 1);
        const dy = sh.phase === 'farewell' ? 0 : -(1 - easeIn(p)) * 34;
        const wob = sh.phase === 'deliver' && p >= 1 ? Math.round(Math.sin(sh.t * 3) * 1) : 0;
        const iy = COUNTER_REST - itemH(o.item);   // scale 2: puolikorkeus = itemH
        drawItem(ctx, o.item, h.mat, ITEM_X, iy + dy + wob, { scale: 2, quality: h.q, damaged: false });
      } else if (sh.phase === 'kingJudge' && kj && kj.result) {
        const p = clamp(sh.itemT / 0.3, 0, 1);
        const dy = -(1 - easeIn(p)) * 34;
        const wob = p >= 1 ? Math.round(Math.sin(sh.t * 3) * 1) : 0;
        const iy = COUNTER_REST - itemH('crown');
        drawItem(ctx, 'crown', 'gold', ITEM_X, iy + dy + wob, { scale: 2, quality: kj.q, damaged: kj.q < 45 });
      } else if (sh.phase === 'specialJudge' && sj && sj.result && o) {
        const p = clamp(sh.itemT / 0.3, 0, 1);
        const dy = -(1 - easeIn(p)) * 34;
        const wob = p >= 1 ? Math.round(Math.sin(sh.t * 3) * 1) : 0;
        const iy = COUNTER_REST - itemH(o.item);
        drawItem(ctx, o.item, o.material || 'iron', ITEM_X, iy + dy + wob, { scale: 2, quality: sj.q, damaged: sj.q < 45 });
      }

      if (c && ['order', 'deliver', 'haggle', 'farewell', 'mshop', 'kingJudge', 'specialJudge'].indexOf(sh.phase) >= 0) drawBubble(ctx);

      if (sh.phase === 'mshop' && o && o.merchant) drawMerchant(ctx, o, interactive);

      if (sh.phase === 'order' && o) {
        if (o.king) drawKingOrderCard(ctx, o, interactive);
        else if (o.special) drawSpecialOrderCard(ctx, o, interactive);
        else {
          drawOrderCard(ctx, o, interactive);
          if (!o.merchant) drawTalkPanel(ctx, o, interactive);
        }
      } else if (sh.phase === 'kingJudge' && o && kj) {
        drawKingJudgePanel(ctx, o, kj, interactive);
      } else if (sh.phase === 'specialJudge' && o && sj) {
        drawSpecialJudgePanel(ctx, o, sj, interactive);
      } else if ((sh.phase === 'deliver' || sh.phase === 'haggle') && o && h) {
        drawDealPanel(ctx, o, h, interactive);
        if (sh.phase === 'haggle' && !o.king && !o.special) drawPitchPanel(ctx, o, h, interactive);
      } else if (sh.phase === 'farewell' && h && sh.paid != null) drawPaidPanel(ctx, sh.paid);

      if (!(sh.phase === 'mshop' && o && o.merchant) && sh.learnT > 0) drawLearnToast(ctx, S.W / 2 - 160, 290, 320, 44);

      if (sh.phase === 'gap' && S.state.clock >= CLOSE_NEW) {
        S.panel(S.W / 2 - 150, 120, 300, 34, 'dark');
        S.text('Ilta hämärtää. Asiakkaita ei enää tule.', S.W / 2, 133, { align: 'center', color: COL.muted });
      }

      if (sh.banner > 0) drawBanner(ctx);

      drawEventBadge(ctx, interactive);
      S.hud(ctx);

      if (evOpen && !sh.menu && !cfg.open && !sav.open) drawEventBulletin(ctx);
      if (sh.menu && !cfg.open && !sav.open) drawMenu(ctx);
      drawSettings(ctx);
      drawSaves(ctx);
      sh.skipFrame = false;
    },
  };

  function drawBubble(ctx) {
    const sp = sh.speech;
    if (!sp || !sp.lines.length) return;
    const LH = lineH();
    const h = sp.lines.length * LH + 12;
    const x = BUBBLE_X, w = BUBBLE_W;
    const y = Math.max(24, BUBBLE_BOTTOM - h);
    S.panel(x, y, w, BUBBLE_BOTTOM - y, 'paper');
    // häntä (värit = 'paper'-paneelin sisus ja ääriviiva, peittää paneelin alareunan kohdalta)
    const tipX = Math.round(clamp(sh.cx, x + 20, x + w - 30)) + 4;
    for (let r = 0; r < 11; r++) {
      const ww = Math.max(1, 12 - r);
      const yy = BUBBLE_BOTTOM - 3 + r;
      S.rect(tipX - 1, yy, ww + 2, 1, PAPER_EDGE);
      S.rect(tipX, yy, ww, 1, PAPER_FILL);
    }
    S.rect(tipX - 1, BUBBLE_BOTTOM + 8, 3, 1, PAPER_EDGE);

    let left = Math.floor(sp.n);
    for (let i = 0; i < sp.lines.length; i++) {
      const l = sp.lines[i];
      const s = left >= l.length ? l : l.slice(0, Math.max(0, left));
      left -= l.length;
      if (s) S.text(s, x + 8, y + 7 + i * LH, { color: COL.ink, shadow: false });
    }
    if (speechDone() && Math.floor(sh.t * 2.5) % 2 === 0) {
      const ax = x + w - 12, ay = BUBBLE_BOTTOM - 9;
      S.rect(ax, ay, 5, 1, COL.inkSoft);
      S.rect(ax + 1, ay + 1, 3, 1, COL.inkSoft);
      S.rect(ax + 2, ay + 2, 1, 1, COL.inkSoft);
    }
  }

  function drawOrderCard(ctx, o, interactive) {
    const hasSecret = !!(o.secretRevealed && o.secretWish);
    const x = CARD_X, y = CARD_Y, w = CARD_W, hgt = hasSecret ? CARD_H + 13 : CARD_H;
    const it = itemObj(o.item);
    const m = matObj(o.material);
    S.panel(x, y, w, hgt, 'wood');
    S.text(o.repair ? 'KORJAUS' : o.blueprint ? 'PIIRUSTUSTILAUS' : 'TILAUS', x + w / 2, y + 8, { align: 'center', color: COL.gold });
    // kuvalaatikko 76 px: korkein esine (kirves 36 px) mahtuu scale 2:lla eikä peitä otsikkoa
    S.rect(x + 10, y + 20, w - 20, 76, '#1e130b');
    S.rect(x + 10, y + 20, w - 20, 1, '#120a05');
    const isc = itemH(o.item) * 2 <= 72 && itemW(o.item) * 2 <= w - 24 ? 2 : 1;
    drawItem(ctx, o.item, o.material || 'iron', x + w / 2, y + 58, { scale: isc, quality: o.repair ? 45 : 90, damaged: !!o.repair });
    if (o.blueprint) {
      icon(ctx, 'scroll', x + 14, y + 24);
      // oikea reuna kuvalaatikon reunaan: leveinkin 2x-kuva (rengaspanssari 80 px, x + 66..145) jää vasemmalle
      S.text('Piirustus', x + w - 11, y + 24, { align: 'right', color: COL.gold });
    }
    S.text(it.name, x + w / 2, y + 102, { align: 'center', color: COL.light, scale: 2 });

    const rx = x + 10, rw = w - 20;
    let ry = y + 124;
    const step = 13;
    row('Asiakas:', o.customer.type.name || '', rx, ry, rw); ry += step;
    row('Metalli:', m ? m.name : 'Sepän valinta', rx, ry, rw, m ? COL.gold : COL.light); ry += step;
    row('Toive:', o.wish ? wishLabel(o.wish) : 'Ei erityistä', rx, ry, rw, o.wish ? COL.gold : COL.muted); ry += step;
    if (hasSecret) {
      S.text('Salainen: ' + wishLabel(o.secretWish), rx, ry, { color: COL.gold });
      ry += step;
    }
    if (o.blueprint) row('Työ:', 'Piirustus (laatu 60+)', rx, ry, rw, COL.gold);
    else row('Työ:', o.repair ? 'Korjaus' : 'Uusi esine', rx, ry, rw);
    ry += step;
    const r = estimateRange(o);
    row('Hinta-arvio:', r[0] + '-' + money(r[1]), rx, ry, rw, COL.gold);

    const by = y + hgt - 32;
    if (interactive) {
      const en = sh.orderReady && !sh.skipFrame;
      if (S.button('shop_take', x + 8, by, 98, 24, 'Otan työn', { enabled: en, hotkey: 'Enter' }) && en) acceptOrder();
      if (S.button('shop_decline', x + 110, by, 94, 24, 'Kieltäydy', { enabled: en }) && en) declineOrder();
    }
  }

  // Tilauskeskustelu tiskillä vasemmalla (order-vaihe normaaleille asiakkaille)
  function drawTalkPanel(ctx, o, interactive) {
    const x = 18, y = 268, w = 388, h = 68;
    S.panel(x, y, w, h, 'dark');
    S.text('Keskustele asiakkaan kanssa', x + 10, y + 8, { color: COL.gold });
    if (o.budgetHint) {
      const bCol = o.budgetHint === 'Avokätinen' ? COL.gold : o.budgetHint === 'Kohtuullinen' ? COL.light : COL.red;
      S.text('Budjetti: ' + o.budgetHint, x + w - 10, y + 8, { align: 'right', color: bCol });
    }
    S.rect(x + 10, y + 20, w - 20, 1, 'rgba(255,235,210,0.12)');

    o.asked = o.asked || { purpose: false, budget: false, rumor: false };
    const en = interactive && sh.orderReady && !sh.skipFrame;
    const bw = 118, bh = 28, gap = 8, bx0 = x + 9, by = y + 27;

    if (S.button('talk_purpose', bx0, by, bw, bh, 'Mihin käyttöön?', { enabled: en && !o.asked.purpose, small: true }) && en && !o.asked.purpose) {
      o.asked.purpose = true;
      if (o.secretWish) {
        o.secretRevealed = true;
        sfx('pickup');
        S.floatText('Salainen toive!', CX, 156, COL.gold);
        const fbP = {
          light: 'Kannan tätä mukanani pitkät päivät, kevyt olisi kullanarvoinen.',
          sharp: 'Lähden susimetsään - terän on leikattava kerralla!',
          durable: 'Tämä joutuu kovaan käyttöön, kestävyys on kaikkein tärkeintä.',
          beautiful: 'Tulee juhlapöytään ja vieraiden nähtäväksi - kauneus ratkaisee.',
          fast: 'Kärryt odottavat jo portilla, kiire on kova!',
        };
        say(L('talk.purpose.' + o.secretWish, [fbP[o.secretWish] || 'Toivoisin tästä jotain erityistä.']));
      } else {
        sfx('click');
        say(L('talk.purpose.none', ['Ihan arkikäyttöön vain, peruslaatu riittää.']));
      }
    }

    if (S.button('talk_budget', bx0 + bw + gap, by, bw, bh, 'Budjetti?', { enabled: en && !o.asked.budget, small: true }) && en && !o.asked.budget) {
      o.asked.budget = true;
      const b = o.budget != null ? o.budget : (o.customer && o.customer.type && o.customer.type.budget) || 1;
      const tier = b >= 1.25 ? 'high' : b >= 0.95 ? 'mid' : 'low';
      o.budgetHint = tier === 'high' ? 'Avokätinen' : tier === 'mid' ? 'Kohtuullinen' : 'Tiukka';
      sfx('click');
      const fbB = {
        high: 'Rahasta ei ole pulaa, jos työ on mestarillista.',
        mid: 'Maksan reilun hinnan kunnon työstä.',
        low: 'Pussi on ohut, joten pidä kulut kurissa.',
      };
      say(L('talk.budget.' + tier, [fbB[tier]]));
    }

    if (S.button('talk_rumor', bx0 + (bw + gap) * 2, by, bw, bh, 'Kylän uutiset?', { enabled: en && !o.asked.rumor, small: true }) && en && !o.asked.rumor) {
      o.asked.rumor = true;
      const day = (S.state && S.state.day) || 1;
      const kind = day === 9 ? 'king'
        : (day === 2 || day === 4 || day === 6 || day === 8) ? 'merchant'
          : (day === 1 || day === 3 || day === 5 || day === 7) ? 'special'
            : 'general';
      const fbR = {
        king: 'Huomenna itse kuningas saapuu kylään! Koko pitäjä kohisee.',
        merchant: 'Kiertelevän kauppiaan vaunut nähtiin jo sillan luona.',
        special: 'Kylällä puhutaan, että huomenna pajaan saapuu merkkivieras.',
        general: 'Kylällä riittää puhetta ja vilskettä kuten aina.',
      };
      say(L('talk.rumor.' + kind, [fbR[kind]]));
      const c = o.customer;
      const maxP = c.maxPatience || 1;
      c.patience = Math.min(maxP, c.patience + maxP * 0.08);
      sfx('click');
      S.floatText('+8% kärsivällisyys', CX, 156, COL.green);
    }
  }

  function jobStages(o, matId) {
    const f = D().stagesFor;
    if (typeof f === 'function') {
      const r = safe(() => f(o.item, matId, !!o.repair), null);
      if (Array.isArray(r) && r.length) return r;
    }
    return stagesOf(o.item);
  }

  function syncHaggleBounds(h, raiseAsk) {
    h.minPrice = Math.min(h.minPrice, Math.max(1, Math.round(h.offer * 0.72)));
    h.maxPrice = Math.max(h.maxPrice, h.offer + 4, Math.round(h.ceiling * 1.35));
    if (raiseAsk && h.ask < h.offer) h.ask = h.offer;
    h.ask = clamp(Math.round(h.ask), h.minPrice, h.maxPrice);
  }

  // Taktinen myyntipuhe tiskillä vasemmalla (haggle-vaihe normaaleille asiakkaille)
  function drawPitchPanel(ctx, o, h, interactive) {
    const x = 18, y = 268, w = 388, hgt = 68;
    const c = o.customer;
    S.panel(x, y, w, hgt, 'dark');
    const title = h.pitchUsed ? ('Myyntipuhe: ' + (h.pitchLabel || '')) : 'Myyntipuhe (1 valtti / kauppa)';
    S.text(title, x + 10, y + 8, { color: h.pitchUsed ? COL.muted : COL.gold });
    S.rect(x + 10, y + 20, w - 20, 1, 'rgba(255,235,210,0.12)');

    const en = interactive && speechDone() && !sh.skipFrame && !h.pitchUsed && !h.done;
    const bw = 88, bh = 28, gap = 6, bx0 = x + 9, by = y + 27;

    if (S.button('pitch_craft', bx0, by, bw, bh, 'Työnjälki', { enabled: en, small: true }) && en) {
      h.pitchUsed = true;
      h.pitchLabel = 'Työnjälki';
      if (h.q >= 78) {
        h.offer = Math.max(1, Math.round(h.offer * 1.12));
        h.ceiling *= 1.12;
        syncHaggleBounds(h, true);
        c.mood = 'happy';
        sfx('happy');
        S.floatText('+12% tarjous!', ITEM_X, ITEM_Y - 26, COL.gold);
        say(L('talk.pitch.craftOk', ['Olet oikeassa, työnjälki on huippuluokkaa! Nostan tarjoustani.']));
      } else {
        h.sat = Math.max(0, h.sat - 0.05);
        sfx('click');
        say(L('talk.pitch.craftFail', ['Hmm, en nyt sanoisi tätä mestariteokseksi.']));
      }
    }

    if (S.button('pitch_mat', bx0 + bw + gap, by, bw, bh, 'Metalli', { enabled: en, small: true }) && en) {
      h.pitchUsed = true;
      h.pitchLabel = 'Metalli';
      const matId = (h.res && h.res.material) || h.mat;
      const mat = matObj(matId);
      if ((mat && (mat.cost || 0) >= 6) || jobStages(o, matId).length >= 5) {
        h.ceiling *= 1.10;
        h.tough = Math.max(0.05, h.tough - 0.12);
        syncHaggleBounds(h, false);
        sfx('click');
        S.floatText('Ymmärtää hinnan!', CX, 156, COL.gold);
        say(L('talk.pitch.matOk', ['Totta, arvokas metalli ja kova työ maksavat.']));
      } else {
        sfx('click');
        say(L('talk.pitch.matFail', ['Tavallista rautaahan tämä vain on, älä liioittele.']));
      }
    }

    if (S.button('pitch_bluff', bx0 + (bw + gap) * 2, by, bw, bh, 'Bluffi', { enabled: en, small: true }) && en) {
      h.pitchUsed = true;
      h.pitchLabel = 'Bluffi';
      const chance = clamp(0.85 - h.tough * 0.75, 0.2, 0.8);
      if (Math.random() < chance) {
        h.offer = Math.max(1, Math.round(h.offer * 1.18));
        h.ceiling *= 1.18;
        syncHaggleBounds(h, true);
        sfx('happy');
        S.floatText('Bluffi meni läpi!', ITEM_X, ITEM_Y - 26, COL.gold);
        say(L('talk.pitch.bluffOk', ['Vai niin harvinainen työ... no, maksan sitten enemmän!']));
      } else {
        h.anger++;
        h.offer = Math.max(1, Math.round(h.offer * 0.88));
        syncHaggleBounds(h, false);
        c.mood = 'angry';
        sfx('angry');
        S.shake(3);
        S.floatText('Jäit kiinni!', CX, 156, COL.red);
        say(L('talk.pitch.bluffFail', ['Älä yritä huijata minua! Nyt tarjoukseni laski.']));
      }
    }

    if (S.button('pitch_calm', bx0 + (bw + gap) * 3, by, bw, bh, 'Lepytele', { enabled: en, small: true }) && en) {
      h.pitchUsed = true;
      h.pitchLabel = 'Lepytele';
      c.mood = 'neutral';
      h.anger = Math.max(0, h.anger - 1);
      const maxP = c.maxPatience || 1;
      c.patience = Math.min(maxP, c.patience + maxP * 0.35);
      h.offer = Math.max(1, Math.round(h.offer * 0.95));
      syncHaggleBounds(h, false);
      addRep(1, 'kohteliaisuus');
      sfx('happy');
      S.floatText('Asiakas leppyi!', CX, 156, COL.green);
      say(L('talk.pitch.calmOk', ['No hyvä on, arvostan kohteliaisuuttanne.']));
    }
  }

  function drawGoldFrame(x, y, w, h, col) {
    const c = col || COL.gold;
    S.rect(x, y, w, 1, c);
    S.rect(x, y + h - 1, w, 1, c);
    S.rect(x, y, 1, h, c);
    S.rect(x + w - 1, y, 1, h, c);
  }

  function drawKingOrderCard(ctx, o, interactive) {
    const x = CARD_X, y = CARD_Y, w = CARD_W, hgt = CARD_H;
    S.panel(x, y, w, hgt, 'wood');
    drawGoldFrame(x + 1, y + 1, w - 2, hgt - 2, COL.gold);
    S.text('KUNINKAALLINEN KÄSKY', x + w / 2, y + 8, { align: 'center', color: COL.gold });

    S.rect(x + 10, y + 20, w - 20, 68, '#1e130b');
    S.rect(x + 10, y + 20, w - 20, 1, '#120a05');
    drawGoldFrame(x + 10, y + 20, w - 20, 68, '#8a6420');
    const isc = itemH('crown') * 2 <= 64 && itemW('crown') * 2 <= w - 28 ? 2 : 1;
    drawItem(ctx, 'crown', 'gold', x + w / 2, y + 54, { scale: isc, quality: 100 });
    icon(ctx, 'crown', x + 14, y + 24);
    icon(ctx, 'gem', x + w - 23, y + 24);

    const it = itemObj('crown');
    const titleScale = tw(it.name, 2) <= w - 16 ? 2 : 1;
    S.text(it.name, x + w / 2, y + (titleScale === 2 ? 93 : 96), { align: 'center', color: COL.gold, scale: titleScale });

    const rx = x + 10, rw = w - 20;
    let ry = y + 114;
    S.text('Kulta ja jalokivet kuninkaalta', x + w / 2, ry, { align: 'center', color: COL.light }); ry += 13;
    row('Toiveet:', 'Kaunis, Kestävä', rx, ry, rw, COL.gold); ry += 13;
    row('Vaatimus:', 'Väh. 80/100 (tai tyrmä!)', rx, ry, rw, COL.red);

    if (!interactive) return;
    const en = sh.orderReady && !sh.skipFrame;
    if (!sh.kingDeclineConfirm) {
      if (S.button('king_accept', x + 8, y + hgt - 52, w - 16, 22, 'Otan haasteen vastaan', { enabled: en, hotkey: 'Enter' }) && en) {
        acceptKingOrder();
      }
      if (S.button('king_decline', x + 8, y + hgt - 26, w - 16, 18, 'Kieltäydy', { enabled: en, small: true }) && en) {
        sh.kingDeclineConfirm = true;
        sfx('click');
      }
    } else {
      S.text('Oletko varma?', x + w / 2, y + hgt - 54, { align: 'center', color: COL.red });
      S.text('Kuningas heittää sinut tyrmään!', x + w / 2, y + hgt - 43, { align: 'center', color: COL.red });
      if (S.button('king_dec_yes', x + 8, y + hgt - 30, 114, 22, 'Kyllä, kieltäydyn', { enabled: en, small: true }) && en) {
        confirmKingDecline();
      }
      if (S.button('king_dec_no', x + 126, y + hgt - 30, 78, 22, 'Peruuta', { enabled: en, small: true }) && en) {
        sh.kingDeclineConfirm = false;
        sfx('click');
      }
    }
  }

  function drawKingJudgePanel(ctx, o, kj, interactive) {
    const x = CARD_X, y = CARD_Y, w = CARD_W, hgt = CARD_H;
    S.panel(x, y, w, hgt, 'wood');
    const borderCol = kj.outcome === 'master' ? COL.gold : kj.outcome === 'passed' ? COL.green : COL.red;
    drawGoldFrame(x + 1, y + 1, w - 2, hgt - 2, borderCol);
    S.text('KUNINKAAN TUOMIO', x + w / 2, y + 8, { align: 'center', color: COL.gold });

    const rx = x + 10, rw = w - 20;
    let ry = y + 24;
    if (kj.result) {
      S.text('Laatu', rx, ry, { color: COL.muted });
      S.text(Math.round(kj.q) + '/100', rx + rw, ry, { color: qualityColor(kj.q), align: 'right' });
      S.bar(rx, ry + 10, rw, 5, kj.q / 100, qualityColor(kj.q));
      ry += 22;
      const flaws = Array.isArray(kj.result.flaws) ? kj.result.flaws.filter((f) => typeof f === 'string' && f) : [];
      if (flaws.length) {
        S.text('Puutteet:', rx, ry, { color: COL.muted }); ry += 11;
        for (let i = 0; i < Math.min(3, flaws.length); i++) {
          S.text('- ' + clipText(flaws[i], rw - 10), rx + 4, ry, { color: COL.red });
          ry += 11;
        }
        if (flaws.length > 3) { S.text('...ja ' + (flaws.length - 3) + ' muuta', rx + 4, ry, { color: COL.dim }); ry += 11; }
      } else {
        S.text('Ei näkyviä puutteita!', rx, ry, { color: COL.green });
        ry += 14;
      }
    } else {
      S.text('Kruunu jäi kesken.', rx, ry, { color: COL.red });
      ry += 18;
    }

    ry = Math.max(ry + 6, y + 124);
    const isImprisoned = !!(kj.imprisoned || kj.outcome === 'failed');
    const outLabel = kj.outcome === 'master' ? 'Mestariteos!' : kj.outcome === 'passed' ? 'Hyväksytty' : 'Tyrmään!';
    const outCol = kj.outcome === 'master' ? COL.gold : kj.outcome === 'passed' ? COL.green : COL.red;
    row('Tuomio:', outLabel, rx, ry, rw, outCol); ry += 13;
    row('Palkkio:', kj.reward > 0 ? '+' + money(kj.reward) : '0 mk', rx, ry, rw, kj.reward > 0 ? COL.gold : COL.dim); ry += 13;
    row('Maine:', (kj.repDelta >= 0 ? '+' : '') + kj.repDelta, rx, ry, rw, kj.repDelta >= 0 ? COL.green : COL.red); ry += 13;
    if (kj.outcome === 'master') {
      S.text('Kuninkaan kruunuseppä!', x + w / 2, ry + 2, { align: 'center', color: COL.gold });
    } else if (kj.unlockedGold && !isImprisoned) {
      S.text('Kulta avattu materiaaliksi!', x + w / 2, ry + 2, { align: 'center', color: COL.gold });
    }

    if (interactive) {
      const en = speechDone() && !sh.skipFrame;
      const btnLabel = isImprisoned ? 'Vartijat saapuvat...' : 'Kuninkaan tuomio';
      if (S.button('king_to_end', x + 8, y + hgt - 32, w - 16, 24, btnLabel, { enabled: en, hotkey: 'Enter' }) && en) {
        S.setScene(isImprisoned && S.scenes && S.scenes.kingPrison ? 'kingPrison' : 'kingEnd', kj);
      }
    }
  }

  function drawSpecialOrderCard(ctx, o, interactive) {
    const spec = o.specialDef || {};
    const it = itemObj(o.item);
    const m = matObj(o.material);
    const matName = m ? lower(m.name) : lower(o.material || 'rauta');
    const x = CARD_X, y = CARD_Y, w = CARD_W, hgt = 244;
    const isSilver = o.material === 'silver' || o.material === 'steel';
    const outerCol = isSilver ? '#d8e0ec' : COL.gold;
    const innerCol = isSilver ? '#7a889a' : '#8a6420';

    S.panel(x, y, w, hgt, 'wood');
    drawGoldFrame(x + 1, y + 1, w - 2, hgt - 2, outerCol);
    drawGoldFrame(x + 3, y + 3, w - 6, hgt - 6, innerCol);
    S.text(clipText(spec.badge || 'ERIKOISHAASTE', w - 16), x + w / 2, y + 8, { align: 'center', color: outerCol });

    S.rect(x + 10, y + 20, w - 20, 64, '#1e130b');
    S.rect(x + 10, y + 20, w - 20, 1, '#120a05');
    drawGoldFrame(x + 10, y + 20, w - 20, 64, innerCol);
    const isc = itemH(o.item) * 2 <= 60 && itemW(o.item) * 2 <= w - 28 ? 2 : 1;
    drawItem(ctx, o.item, o.material || 'iron', x + w / 2, y + 52, { scale: isc, quality: 100 });
    icon(ctx, 'star', x + 14, y + 24);
    icon(ctx, 'star', x + w - 23, y + 24);

    const titleScale = tw(it.name, 2) <= w - 16 ? 2 : 1;
    S.text(it.name, x + w / 2, y + (titleScale === 2 ? 89 : 93), { align: 'center', color: COL.light, scale: titleScale });

    const rx = x + 10, rw = w - 20;
    let ry = y + 110;
    const matLines = wrapText('Materiaali tilaajalta (' + matName + ')', rw).slice(0, 2);
    for (let i = 0; i < matLines.length; i++) {
      S.text(matLines[i], x + w / 2, ry, { align: 'center', color: COL.muted });
      ry += 10;
    }
    ry += 3;
    const ruleLines = wrapText(spec.ruleText || '', rw).slice(0, 2);
    for (let i = 0; i < ruleLines.length; i++) {
      S.text(ruleLines[i], x + w / 2, ry, { align: 'center', color: outerCol });
      ry += 10;
    }
    ry += 5;
    row('Palkkio:', money(spec.reward || 0), rx, ry, rw, COL.gold);

    if (!interactive) return;
    const en = sh.orderReady && !sh.skipFrame;
    if (S.button('spec_accept', x + 8, y + hgt - 52, w - 16, 22, 'Otan haasteen vastaan', { enabled: en, hotkey: 'Enter' }) && en) {
      acceptSpecialOrder();
    }
    if (S.button('spec_decline', x + 8, y + hgt - 26, w - 16, 18, 'Kieltäydy', { enabled: en, small: true }) && en) {
      declineSpecialOrder();
    }
  }

  function drawSpecialJudgePanel(ctx, o, sj, interactive) {
    const spec = sj.spec || (o && o.specialDef) || {};
    const x = CARD_X, y = CARD_Y, w = CARD_W, hgt = 240;
    const borderCol = sj.passed ? COL.gold : COL.red;
    S.panel(x, y, w, hgt, 'wood');
    drawGoldFrame(x + 1, y + 1, w - 2, hgt - 2, borderCol);
    S.text(sj.passed ? 'HAASTE ONNISTUI!' : 'HAASTE EPÄONNISTUI', x + w / 2, y + 8, { align: 'center', color: sj.passed ? COL.gold : COL.red });

    const rx = x + 10, rw = w - 20;
    let ry = y + 24;
    if (sj.result) {
      S.text('Laatu', rx, ry, { color: COL.muted });
      S.text(Math.round(sj.q) + '/100', rx + rw, ry, { color: qualityColor(sj.q), align: 'right' });
      S.bar(rx, ry + 10, rw, 5, sj.q / 100, qualityColor(sj.q));
      ry += 22;

      if (sj.passed) {
        S.text('Kaikki ehdot täyttyivät!', rx, ry, { color: COL.green });
        ry += 14;
        if (spec.timeLimit != null) {
          row('Aika:', fmtSec(sj.result.timeSpent) + ' / ' + fmtSec(spec.timeLimit), rx, ry, rw, COL.green);
          ry += 12;
        }
        if (spec.minSharp != null) {
          row('Terävyys:', Math.round((sj.result.attrs && sj.result.attrs.sharpness) || 0) + '/' + spec.minSharp, rx, ry, rw, COL.green);
          ry += 12;
        }
        if (spec.minBeauty != null) {
          row('Kauneus:', Math.round((sj.result.attrs && sj.result.attrs.beauty) || 0) + '/' + spec.minBeauty, rx, ry, rw, COL.green);
          ry += 12;
        }
      } else {
        S.text('Puuttuvat ehdot:', rx, ry, { color: COL.muted });
        ry += 12;
        const reasons = Array.isArray(sj.reasons) ? sj.reasons : [];
        for (let i = 0; i < Math.min(4, reasons.length); i++) {
          S.text('- ' + clipText(reasons[i], rw - 10), rx + 4, ry, { color: COL.red });
          ry += 11;
        }
      }
    } else {
      S.text('Työ jäi kesken.', rx, ry, { color: COL.red });
      ry += 18;
    }

    ry = Math.max(ry + 6, y + 148);
    row('Tulos:', sj.passed ? 'Hyväksytty' : 'Hylätty', rx, ry, rw, sj.passed ? COL.green : COL.red); ry += 13;
    row('Palkkio:', sj.reward > 0 ? '+' + money(sj.reward) : '0 mk', rx, ry, rw, sj.reward > 0 ? COL.gold : COL.dim); ry += 13;
    row('Maine:', (sj.repDelta >= 0 ? '+' : '') + sj.repDelta, rx, ry, rw, sj.repDelta >= 0 ? COL.green : COL.red);

    if (interactive) {
      const en = speechDone() && !sh.skipFrame;
      if (S.button('spec_cont', x + 8, y + hgt - 32, w - 16, 24, 'Jatka päivää', { enabled: en, hotkey: 'Enter' }) && en) {
        sh.specialJudge = null;
        startExit();
      }
    }
  }

  function drawResultSummary(o, h, x, y, w) {
    const rx = x + 10, rw = w - 20;
    S.text('Laatu', rx, y, { color: COL.muted });
    S.text(Math.round(h.q) + '/100', rx + rw, y, { color: qualityColor(h.q), align: 'right' });
    S.bar(rx, y + 10, rw, 5, h.q / 100, qualityColor(h.q));
    let ry = y + 20;
    if (o.wish) {
      const ok = h.wsc >= 0.6, bad = h.wsc <= 0.3;
      row('Toive: ' + wishLabel(o.wish), ok ? 'täyttyi' : bad ? 'ei täyttynyt' : 'osittain', rx, ry, rw, ok ? COL.green : bad ? COL.red : COL.yellow);
    } else row('Toive:', 'ei toivetta', rx, ry, rw, COL.dim);
    ry += 12;
    if (o.repair) row('Työ:', 'korjaus', rx, ry, rw);
    else if (o.material) row('Metalli:', h.wrongMat ? 'väärä!' : 'oikea', rx, ry, rw, h.wrongMat ? COL.red : COL.green);
    else { const m = matObj(h.mat); row('Metalli:', m ? m.name : '-', rx, ry, rw); }
    if (o.blueprint) {
      ry += 12;
      row('Piirustus:', h.bpLearned ? 'resepti opittu!' : h.q >= 60 ? 'jo osattu' : 'ei opittu (alle 60)', rx, ry, rw, h.bpLearned ? COL.green : h.q >= 60 ? COL.muted : COL.red);
    }
    if (h.secretBonus && o.secretWish) {
      ry += 12;
      row('Salainen:', wishLabel(o.secretWish) + ' +18 %', rx, ry, rw, COL.gold);
    }
    return ry + 12;
  }

  function drawDealPanel(ctx, o, h, interactive) {
    const x = CARD_X, y = CARD_Y, w = CARD_W;
    const hgt = (o.blueprint && h.secretBonus) ? CARD_H + 12 : CARD_H;
    S.panel(x, y, w, hgt, 'wood');
    const head = sh.phase === 'deliver' ? 'LUOVUTUS' : 'TINKIMINEN';
    S.text(head, x + w / 2, y + 8, { align: 'center', color: COL.gold });
    let ry = drawResultSummary(o, h, x, y + 22, w);
    const rx = x + 10, rw = w - 20;

    if (sh.phase === 'deliver') {
      const flaws = Array.isArray(h.res.flaws) ? h.res.flaws.filter((f) => typeof f === 'string') : [];
      ry += 4;
      if (flaws.length) {
        S.text('Puutteet:', rx, ry, { color: COL.muted }); ry += 12;
        for (let i = 0; i < Math.min(4, flaws.length); i++) { S.text('- ' + flaws[i], rx + 4, ry, { color: COL.red }); ry += 11; }
        if (flaws.length > 4) S.text('...ja ' + (flaws.length - 4) + ' muuta', rx + 4, ry, { color: COL.dim });
      } else S.text('Ei näkyviä puutteita.', rx, ry, { color: COL.green });
      if (interactive) {
        const en = speechDone() && !sh.skipFrame;
        if (S.button('shop_tohaggle', x + 8, y + hgt - 32, w - 16, 24, 'Kysy hintaa', { enabled: en, hotkey: 'Enter' }) && en) startHaggle();
      }
      return;
    }

    // KCD2-tyylinen tinkiminen: kärsivällisyysmittari + liukusäädin
    const mood = h.mood != null ? h.mood : h.sat;
    const moodCol = mood >= 0.6 ? '#5fb04a' : mood >= 0.3 ? '#e0b840' : '#d84838';
    const moodTxt = mood >= 0.6 ? 'rauhallinen' : mood >= 0.3 ? 'kireä' : 'lopussa!';
    S.text('Pinna', rx, ry, { color: COL.muted });
    S.text(moodTxt, rx + rw, ry, { align: 'right', color: mood >= 0.6 ? COL.green : mood >= 0.3 ? COL.yellow : COL.red });
    S.bar(rx, ry + 10, rw, 5, mood, moodCol);
    ry += 19;

    // Asiakkaan nykyinen tarjous
    S.text(h.final ? 'Viimeinen tarjous:' : 'Asiakkaan tarjous:', rx, ry, { color: h.final ? COL.red : COL.muted });
    S.text(money(h.offer), rx + rw, ry, { align: 'right', color: COL.gold });
    ry += 14;

    // Pelaajan valitsema pyyntö
    const minP = h.minPrice || Math.max(1, Math.round(h.offer * 0.72));
    const maxP = Math.max(minP + 1, h.maxPrice || h.offer + 4);
    h.ask = clamp(Math.round(h.ask == null ? h.offer : h.ask), minP, maxP);

    const ox = x + w / 2;
    const askStr = money(h.ask);
    const askCol = h.ask < h.offer ? COL.green : h.ask === h.offer ? COL.gold : (h.final ? COL.red : '#ffb854');
    const tw2 = tw(askStr, 2);
    const sx = Math.round(ox - (12 + tw2) / 2);
    icon(ctx, 'coin', sx, ry + 2);
    S.text(askStr, sx + 12, ry, { scale: 2, color: askCol });

    let subTxt, subCol;
    if (h.ask < h.offer) {
      const repB = h.ask <= Math.round(h.offer * 0.82) ? 2 : 1;
      subTxt = (repB > 1 ? 'Reilu alennus' : 'Alennus') + ' (+' + repB + ' maine)';
      subCol = COL.green;
    } else if (h.ask === h.offer) {
      subTxt = 'Hyväksy asiakkaan tarjous';
      subCol = COL.muted;
    } else {
      const diff = h.ask - h.offer;
      const pct = Math.round(diff / Math.max(1, h.offer) * 100);
      subTxt = h.final ? 'Riski! Asiakas voi suuttua' : '+' + money(diff) + ' (+' + pct + ' %)';
      subCol = h.final ? COL.red : '#e8a850';
    }
    S.text(subTxt, ox, ry + 17, { align: 'center', color: subCol });
    ry += 30;

    // Interaktiivinen hintaliukusäädin (- [===|===] +)
    const en = interactive && speechDone() && !sh.skipFrame && !h.done;
    const btnW = 18, btnH = 16;
    const tx = rx + btnW + 5;
    const trW = rw - (btnW + 5) * 2;
    const ty = ry + 5, th = 6;
    const span = Math.max(1, maxP - minP);
    const norm = (v) => clamp((v - minP) / span, 0, 1);

    if (en) {
      if (S.keyPressed('ArrowLeft') || S.keyPressed('KeyA')) {
        h.ask = clamp(h.ask - 1, minP, maxP);
      }
      if (S.keyPressed('ArrowRight') || S.keyPressed('KeyD')) {
        h.ask = clamp(h.ask + 1, minP, maxP);
      }
      if (S.button('hag_dn', rx, ry, btnW, btnH, '-', { small: true, enabled: h.ask > minP })) {
        h.ask = clamp(h.ask - 1, minP, maxP);
      }
      if (S.button('hag_up', rx + rw - btnW, ry, btnW, btnH, '+', { small: true, enabled: h.ask < maxP })) {
        h.ask = clamp(h.ask + 1, minP, maxP);
      }
      const inp = S.input;
      const hit = S.hover(tx - 4, ry - 2, trW + 8, btnH + 4);
      if (inp.pressed && hit) h.drag = true;
      if (h.drag) {
        if (!inp.down && !inp.pressed) h.drag = false;
        else {
          const p = clamp((inp.x - tx) / trW, 0, 1);
          h.ask = clamp(Math.round(minP + p * span), minP, maxP);
        }
      }
    } else {
      h.drag = false;
    }

    // Ura: vihreä alennusalue vasemmalla, keltainen-punainen korotusalue oikealla
    const offerX = tx + Math.round(trW * norm(h.offer));
    const askX = tx + Math.round(trW * norm(h.ask));
    S.rect(tx - 1, ty - 1, trW + 2, th + 2, '#140a05');
    S.rect(tx, ty, trW, th, '#26180d');
    if (offerX > tx) S.rect(tx, ty, offerX - tx, th, '#2e4d26');
    if (offerX < tx + trW) {
      const rw2 = tx + trW - offerX;
      S.rect(offerX, ty, rw2, th, '#5c3818');
      if (rw2 > 8) S.rect(offerX + Math.round(rw2 * 0.6), ty, rw2 - Math.round(rw2 * 0.6), th, '#6e2418');
    }
    // Täyttö nykyisestä tarjouksesta valittuun hintaan
    if (askX !== offerX) {
      const fx = Math.min(offerX, askX), fw = Math.abs(askX - offerX);
      S.rect(fx, ty + 1, fw, th - 2, h.ask < h.offer ? '#6cc452' : '#e8a23c');
    }
    // Asiakkaan tarjouksen pystymerkki
    S.rect(offerX, ty - 2, 1, th + 4, '#f4e9d8');
    // Kultainen liukukahva
    S.rect(askX - 3, ty - 3, 7, th + 6, '#140a05');
    S.rect(askX - 2, ty - 2, 5, th + 4, h.ask < h.offer ? '#8be068' : '#ffd260');
    S.rect(askX - 1, ty - 1, 3, th + 2, h.ask < h.offer ? '#c8f8a8' : '#fff0b0');

    // Ääriarvot uran alla
    S.text(money(minP), tx, ry + 16, { color: COL.dim });
    S.text(money(maxP), tx + trW, ry + 16, { align: 'right', color: COL.dim });

    if (!interactive) return;
    const bw = w - 16, bx = x + 8;
    const mainLbl = h.ask < h.offer
      ? 'Anna alennus (' + askStr + ')'
      : h.ask === h.offer
        ? 'Hyväksy tarjous (' + askStr + ')'
        : 'Tarjoa ' + askStr;
    const yBtn1 = y + hgt - 46;
    const yBtn2 = y + hgt - 23;
    if (S.button('hag_submit', bx, yBtn1, bw, 20, mainLbl, { enabled: en, hotkey: 'Enter', active: true }) && en) {
      submitHaggle(h.ask);
    }
    if (S.button('hag_accept', bx, yBtn2, bw, 18, 'Hyväksy ' + money(h.offer) + ' (Välilyönti)', { enabled: en, hotkey: 'Space', small: true }) && en) {
      settle(h.offer, 'accept');
    }
  }

  function drawPaidPanel(ctx, paid) {
    const x = CARD_X, y = CARD_Y + 60, w = CARD_W, hgt = 80;
    S.panel(x, y, w, hgt, 'wood');
    S.text(paid > 0 ? 'Kauppa tehty' : 'Ei maksua', x + w / 2, y + 10, { align: 'center', color: paid > 0 ? COL.gold : COL.red });
    const pstr = money(paid);
    const total = 18 + 6 + tw(pstr, 3);
    const sx = Math.round(x + w / 2 - total / 2);
    iconBig(ctx, 'coin', sx, y + 34);
    S.text(pstr, sx + 24, y + 32, { scale: 3, color: paid > 0 ? COL.gold : COL.dim });
  }

  // ------------------------------------------------------------------
  // Reseptien piirtoapurit (kauppias + reseptikauppa)
  // ------------------------------------------------------------------
  function clipText(str, maxW) {
    str = String(str || '');
    if (tw(str) <= maxW) return str;
    while (str.length > 1 && tw(str + '…') > maxW) str = str.slice(0, -1);
    return str.trimEnd() + '…';
  }
  const THUMB_MAT = { ase: 'steel', varuste: 'steel', koriste: 'bronze' };
  function drawRecipeThumb(ctx, r, x, y, w, h) {
    S.rect(x, y, w, h, '#1e130b');
    S.rect(x, y, w, 1, '#120a05');
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    if (r.kind === 'material') {
      const m = matObj(r.id) || {};
      // 3 harkkoa = 51 px (ei mahdu 44 px kuvaan), 2 harkkoa = 34 px
      if (hasSpr('drawIngot')) safe(() => S.spr.drawIngot(ctx, r.id, x + w / 2, y + h / 2 + 8, 0, w >= 56 ? 3 : 2));
      else S.rect(x + w / 2 - 10, y + h / 2 - 4, 20, 8, (Array.isArray(m.colors) && m.colors[2]) || '#9a9ca6');
    } else {
      const iw = itemW(r.id), ih = itemH(r.id);
      let sc = 1;
      if (iw * 2 <= w - 4 && ih * 2 <= h - 4) sc = 2;
      else if (iw > w - 4 || ih > h - 4) sc = Math.min((w - 4) / iw, (h - 4) / ih);
      const mat = (matObj(THUMB_MAT[r.group]) && knows(THUMB_MAT[r.group])) ? THUMB_MAT[r.group] : 'iron';
      safe(() => drawItem(ctx, r.id, mat, x + w / 2, y + h / 2, { scale: sc, quality: 95 }));
    }
    ctx.restore();
  }
  function recipeTag(r) {
    if (r.kind === 'material') return 'Seosresepti';
    const it = (D().ITEMS || {})[r.id];
    if (it && it.masterOf) return 'Mestariversio (' + lower(itemObj(it.masterOf).name) + ')';
    return 'Uusi esine';
  }
  // vaiheet / seoksen lisätiedot yhdelle riville
  function recipeInfo(r) {
    if (r.kind === 'material') {
      const m = matObj(r.id) || {};
      const ex = Array.isArray(m.extraStages) && m.extraStages.length
        ? 'Lisävaihe: ' + m.extraStages.map(stageName).join(' · ')
        : 'Uusi metalli takomiseen';
      return ex + (typeof m.cost === 'number' ? '. Harkko ' + money(m.cost) : '');
    }
    return stagesText(r.id);
  }
  function drawLearnToast(ctx, x, y, w, h) {
    const a = clamp(Math.min(sh.learnT / 0.5, (LEARN_SHOW - sh.learnT) / 0.25), 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    S.panel(x, y, w, h, 'dark');
    icon(ctx, 'scroll', x + 10, y + h / 2 - 5);
    const c = Math.floor(((S.time && S.time.t) || 0) * 4) % 2 === 0 ? COL.gold : '#fff2b0';
    S.text(clipText(sh.learnLine, w - 40), x + w / 2 + 6, y + h / 2 - 9, { align: 'center', color: c });
    S.text('Uusi työ voi tulla jo seuraavalta asiakkaalta.', x + w / 2 + 6, y + h / 2 + 3, { align: 'center', color: COL.muted });
    ctx.restore();
  }
  function drawRecipeDetail(ctx, r, x, y, w, h) {
    S.panel(x, y, w, h, 'dark');
    if (!r) return;
    S.text(r.name, x + 10, y + 8, { color: COL.gold });
    S.text(recipeTag(r), x + w - 10, y + 8, { align: 'right', color: COL.muted });
    const lines = wrapText(r.desc || '', w - 20).slice(0, 2);
    for (let i = 0; i < lines.length; i++) S.text(lines[i], x + 10, y + 22 + i * 10, { color: COL.light });
    S.text(clipText(recipeInfo(r), w - 20), x + 10, y + h - 16, { color: COL.dim });
  }

  function drawMerchant(ctx, o, interactive) {
    const x = CARD_X, y = CARD_Y, w = CARD_W, hgt = 324;
    const st = S.state;
    S.panel(x, y, w, hgt, 'wood');
    S.text('KAUPPIAAN TAVARAT', x + w / 2, y + 8, { align: 'center', color: COL.gold });
    const en = interactive && speechDone() && !sh.skipFrame;
    const offers = (o.offers || []).slice(0, MERCHANT_MAX);
    const RH = 62;
    if (sh.mSel >= offers.length) sh.mSel = 0;
    for (let i = 0; i < offers.length; i++) {
      const of = offers[i];
      const ry = y + 22 + i * RH;
      const known = of.bought || knows(of.id);
      const locked = !known && (st.rep || 0) < of.minRep;
      if (interactive && S.hover(x + 6, ry, w - 12, RH - 4)) sh.mSel = i;
      S.rect(x + 6, ry, w - 12, RH - 4, sh.mSel === i ? 'rgba(255,200,120,0.14)' : 'rgba(20,10,4,0.45)');
      drawRecipeThumb(ctx, of, x + 10, ry + 5, 44, 44);
      const tx = x + 60;
      S.text(clipText(of.name, w - 70), tx, ry + 4, { color: known ? COL.muted : COL.gold });
      S.text(clipText(of.discount ? ('Alennus -' + (of.discountPct || 25) + ' %') : recipeTag(of), w - 70), tx, ry + 15, { color: of.discount ? COL.green : COL.muted });
      if (known) {
        S.text(of.bought ? 'Ostettu' : 'Osattu', tx, ry + 34, { color: COL.green });
        continue;
      }
      S.text(money(of.cost), tx, ry + 29, { color: st.money >= of.cost ? COL.gold : COL.red });
      if (of.discount) {
        const ox = tx + tw(money(of.cost)) + 6, os = money(of.price);
        S.text(os, ox, ry + 29, { color: COL.dim });
        S.rect(ox - 1, ry + 32, tw(os) + 1, 1, COL.dim);
      }
      if (locked) S.text('Maine ' + of.minRep, tx, ry + 41, { color: COL.red });
      const bx = x + w - 62, by = ry + 34;
      const can = en && !locked;
      if (S.button('mer_buy' + i, bx, by, 52, 18, 'Osta', { enabled: can, small: true, hotkey: 'Digit' + (i + 1) }) && can) buyFromMerchant(of, bx + 26, by);
    }
    if (!offers.length) S.text('Kaikki myyty!', x + w / 2, y + 40, { align: 'center', color: COL.muted });
    if (interactive && S.button('mer_bye', x + 8, y + hgt - 30, w - 16, 22, 'Hyvästi', { enabled: en, hotkey: 'Enter' }) && en) merchantBye();

    // valitun tarjouksen tiedot tiskillä (tai "Opit reseptin" -ilmoitus)
    const dx = BUBBLE_X, dy = 272, dw = BUBBLE_W, dh = 70;
    if (sh.learnT > 0) drawLearnToast(ctx, dx, dy + 13, dw, 44);
    else if (offers[sh.mSel]) drawRecipeDetail(ctx, offers[sh.mSel], dx, dy, dw, dh);
  }

  function drawBanner(ctx) {
    const a = clamp(Math.min(sh.banner / 0.5, (3.2 - sh.banner) / 0.3), 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    const w = 340, x = (S.W - w) / 2, y = 70;
    const lines = wrapText(sh.bannerLine || '', w - 24).slice(0, 2);
    const h = 40 + lines.length * lineH();
    S.panel(x, y, w, h, 'dark');
    S.text('Päivä ' + S.state.day, S.W / 2, y + 10, { align: 'center', scale: 2, color: COL.gold });
    for (let i = 0; i < lines.length; i++) S.text(lines[i], S.W / 2, y + 34 + i * lineH(), { align: 'center', color: COL.muted });
    ctx.restore();
  }

  function drawEventBadge(ctx, interactive) {
    const ev = activeEvent();
    if (!ev) return;
    const label = ev.short + ' · ' + ev.effect;
    const x = 10, y = 339, h = 16;
    const w = Math.min(310, Math.max(120, tw(label) + 26));
    const over = interactive && S.hover(x, y, w, h);
    S.rect(x, y, w, h, over ? 'rgba(44,28,16,0.92)' : 'rgba(20,13,9,0.82)');
    S.rect(x, y, w, 1, over ? COL.gold : 'rgba(210,168,106,0.38)');
    S.rect(x, y + h - 1, w, 1, 'rgba(0,0,0,0.6)');
    S.rect(x, y, 1, h, 'rgba(210,168,106,0.28)');
    S.rect(x + w - 1, y, 1, h, 'rgba(210,168,106,0.28)');
    icon(ctx, ev.icon || 'star', x + 5, y + 3);
    S.text(clipText(label, w - 22), x + 18, y + 4, { color: over ? '#fff0c4' : '#e6cfa6' });
    if (over && S.input.pressed) {
      sh.eventModal = true;
      sfx('click');
    }
  }

  function drawEventBulletin(ctx) {
    const ev = activeEvent();
    if (!ev) return;
    dim(0.55);
    const w = 344, x = Math.round((S.W - w) / 2);
    const lines = wrapText(ev.desc || '', w - 34);
    const h = Math.max(134, 96 + lines.length * lineH());
    const y = Math.round((S.H - h) / 2);
    S.panel(x, y, w, h, 'paper');
    S.text('KYLÄN UUTISET · PÄIVÄ ' + S.state.day, S.W / 2, y + 10, { align: 'center', color: COL.inkSoft, shadow: false });
    S.rect(x + 18, y + 21, w - 36, 1, 'rgba(90,64,40,0.35)');
    // Ikonin + otsikon keskitys
    const titleW = tw(ev.name, 2);
    const tx = Math.round(S.W / 2 - (titleW + 14) / 2);
    icon(ctx, ev.icon || 'star', tx, y + 29);
    S.text(ev.name, tx + 14, y + 27, { scale: 2, color: COL.ink, shadow: false });
    let ly = y + 48;
    for (let i = 0; i < lines.length; i++) {
      S.text(lines[i], S.W / 2, ly + i * lineH(), { align: 'center', color: COL.ink, shadow: false });
    }
    const ey = ly + lines.length * lineH() + 6;
    S.rect(x + 28, ey, w - 56, 16, 'rgba(58,36,20,0.12)');
    S.text('Vaikutus: ' + ev.effect, S.W / 2, ey + 4, { align: 'center', color: '#7a2c0c', shadow: false });
    const close = () => {
      if (S.state && S.state.event) S.state.event.seen = true;
      sh.eventModal = false;
      safeSave();
    };
    const alreadySeen = !!(S.state && S.state.event && S.state.event.seen);
    if (S.button('ev_ok', S.W / 2 - 72, y + h - 30, 144, 22, alreadySeen ? 'Sulje' : 'Aloita päivä', { hotkey: ['Enter', 'Space', 'Escape'], active: true })) {
      close();
    }
  }

  function drawMenu(ctx) {
    dim(0.6);
    const w = 240, h = 196, x = (S.W - w) / 2, y = 82;
    S.panel(x, y, w, h, 'stone');
    S.text('Tauko', S.W / 2, y + 12, { align: 'center', scale: 2, color: COL.gold });
    if (S.button('menu_cont', x + 30, y + 40, w - 60, 24, 'Jatka')) { sh.menu = false; }
    if (S.button('menu_saves', x + 30, y + 72, w - 60, 24, 'Tallenna / Lataa')) openSaves('both');
    if (S.button('menu_set', x + 30, y + 104, w - 60, 24, 'Asetukset')) openSettings();
    if (S.button('menu_quit', x + 30, y + 136, w - 60, 24, 'Tallenna ja lopeta')) {
      sh.menu = false;
      resetShop();
      safeSave();
      S.setScene('title');
      return;
    }
    const risky = ['deliver', 'haggle'].indexOf(sh.phase) >= 0;
    S.text(risky ? 'Kesken oleva kauppa menetetään.' : 'Esc: jatka', S.W / 2, y + 170, { align: 'center', color: risky ? COL.red : COL.dim });
  }

  // ------------------------------------------------------------------
  // SCENE: dayEnd
  // ------------------------------------------------------------------
  const de = { t: 0, snap: null, tierUp: null, celebrated: false, fxT: 0 };

  function celebrate() {
    sfx('happy');
    S.shake(3);
    if (S.fx) for (let i = 0; i < 4; i++) S.fx.burst(S.rand(160, 480), S.rand(60, 160), 24, { color: S.pick(['#ffd36a', '#fff2b0', '#ff9a40']), life: 1.1, gravity: 90 });
  }

  S.scenes.dayEnd = {
    enter(p) {
      p = p || {};
      ensureState();
      closeSaves();
      const st = S.state;
      if (!p.back || !de.snap) {
        const td = st.today;
        de.snap = {
          day: st.day, visitors: td.visitors || 0, served: td.served || 0,
          earned: td.earned || 0, spent: td.spent || 0, recipes: td.recipes || 0, repStart: td.repStart || 0, rep: st.rep,
          log: td.log.slice(), line: L('dayEnd', ['Ahjo hiipuu ja paja hiljenee illaksi.']),
        };
        const t0 = tierOf(de.snap.repStart), t1 = tierOf(de.snap.rep);
        de.tierUp = (t0 && t1 && (t1.min || 0) > (t0.min || 0)) ? t1 : null;
        de.celebrated = false;
        de.t = 0;
        sfx('dayEnd');
        resetShop();
        safeSave();
        if (!p.back && st.day === 1 && S.tut && S.tut.trigger) S.tut.trigger('dayEnd_first');
      } else {
        de.t = 10;
        de.celebrated = true;
      }
    },
    exit() { closeSaves(); },
    update(dt) {
      de.t += dt;
      if (de.tierUp && !de.celebrated && de.t > 1.6) { de.celebrated = true; celebrate(); }
      if (de.tierUp && de.t > 1.6 && de.t < 4 && S.fx) {
        de.fxT -= dt;
        if (de.fxT <= 0) {
          de.fxT = 0.25;
          S.fx.burst(S.rand(200, 440), S.rand(130, 160), 8, { color: '#ffd36a', life: 0.8, gravity: 80 });
        }
      }
    },
    draw(ctx) {
      const t = (S.time && S.time.t) || de.t;
      drawBG(ctx, t);
      S.rect(0, 0, S.W, S.H, 'rgba(90,36,6,0.45)');
      S.rect(0, 0, S.W, S.H, 'rgba(12,5,0,0.35)');
      const s = de.snap;
      if (!s) { S.hud(ctx); return; }
      const k = (d) => clamp((de.t - d) / 0.8, 0, 1);

      const px = 110, py = 26, pw = 420, ph = 310;
      S.panel(px, py, pw, ph, 'wood');
      S.text('Päivä ' + s.day + ' päättyi', S.W / 2, py + 10, { align: 'center', scale: 2, color: COL.gold });
      const ll = wrapText(s.line || '', pw - 40).slice(0, 1);
      if (ll.length) S.text(ll[0], S.W / 2, py + 32, { align: 'center', color: COL.muted });

      const rx = px + 30, rw = pw - 60;
      let ry = py + 50;
      const net = s.earned - s.spent - (s.recipes || 0);
      const repD = s.rep - s.repStart;
      row('Asiakkaita', s.visitors + ' (palveltu ' + s.served + ')', rx, ry, rw); ry += 13;
      row('Tulot', '+' + money(Math.round(s.earned * k(0.2))), rx, ry, rw, COL.green); ry += 13;
      row('Materiaalikulut', '-' + money(Math.round(s.spent * k(0.5))), rx, ry, rw, COL.red); ry += 13;
      if (s.recipes > 0) { row('Reseptit', '-' + money(Math.round(s.recipes * k(0.6))), rx, ry, rw, COL.red); ry += 13; }
      row('Tulos', (net >= 0 ? '+' : '-') + money(Math.abs(Math.round(net * k(0.8)))), rx, ry, rw, net >= 0 ? COL.gold : COL.red); ry += 13;
      const repShown = Math.round(s.repStart + repD * k(1.0));
      row('Maine', s.repStart + ' -> ' + repShown + '  (' + (repD >= 0 ? '+' : '') + repD + ')', rx, ry, rw, repD > 0 ? COL.green : repD < 0 ? COL.red : COL.light);
      ry += 16;

      if (de.tierUp && de.t > 1.6) {
        const c = Math.floor(de.t * 4) % 2 === 0 ? COL.gold : '#fff2b0';
        S.text('Uusi arvonimi: ' + de.tierUp.name + '!', S.W / 2, ry, { align: 'center', color: c });
      } else if (S.state.royalTitle) {
        S.text('Arvonimi: ' + S.state.royalTitle, S.W / 2, ry, { align: 'center', color: COL.gold });
      } else {
        const tr = tierOf(s.rep);
        S.text('Arvonimi: ' + (tr ? tr.name : ''), S.W / 2, ry, { align: 'center', color: s.rep >= 100 ? COL.gold : COL.muted });
      }
      ry += 18;

      const showKingHint = s.day === 9 && !S.state.kingChallenge;
      const maxLog = showKingHint ? 4 : 6;
      S.text('Päivän työt', rx, ry, { color: COL.gold });
      S.rect(rx, ry + 10, rw, 1, '#2a180c');
      ry += 15;
      const log = s.log.slice(-maxLog);
      if (!log.length) S.text('Ei töitä tänään.', rx, ry, { color: COL.dim });
      for (let i = 0; i < log.length; i++) {
        const e = log[i] || {};
        const yy = ry + i * 12;
        S.text(String(e.name || ''), rx, yy, { color: COL.light });
        S.text(String(e.item || ''), rx + 110, yy, { color: COL.muted });
        if (e.quality != null) S.text('Laatu ' + e.quality, rx + 232, yy, { color: qualityColor(e.quality) });
        else S.text(e.note || '-', rx + 232, yy, { color: COL.red });
        S.text(e.paid > 0 ? money(e.paid) : '-', rx + rw, yy, { align: 'right', color: e.paid > 0 ? COL.gold : COL.dim });
      }
      if (s.log.length > maxLog) S.text('...ja ' + (s.log.length - maxLog) + ' aiempaa', rx, ry + maxLog * 12, { color: COL.dim });

      const by = py + ph - 34;
      if (showKingHint) {
        const hx = px + 20, hw = pw - 40, hh = 30, hy = by - hh - 6;
        S.rect(hx, hy, hw, hh, '#241508');
        drawGoldFrame(hx, hy, hw, hh, COL.gold);
        drawGoldFrame(hx + 2, hy + 2, hw - 4, hh - 4, '#8a6420');
        icon(ctx, 'crown', hx + 9, hy + 10);
        const hint = L('king.day9Hint', ['Huhu kiertää kylällä: huomenna pajaan saapuu itse kuningas...']);
        const hLines = wrapText(hint, hw - 32).slice(0, 2);
        const hStart = hy + (hLines.length === 1 ? 11 : 6);
        for (let i = 0; i < hLines.length; i++) {
          S.text(hLines[i], hx + 24, hStart + i * 10, { color: COL.gold });
        }
      }
      const interactive = !sav.open;
      if (interactive) {
        if (S.button('de_tools', px + 14, by, 84, 24, 'Työkalut')) {
          S.setScene('upgrades', { from: 'dayEnd' });
          return;
        }
        if (S.button('de_recipes', px + 104, by, 84, 24, 'Reseptit')) {
          S.setScene('recipes', { from: 'dayEnd' });
          return;
        }
        if (S.button('de_saves', px + 194, by, 96, 24, 'Tallennukset')) {
          openSaves('both');
        }
        if (S.button('de_next', px + 296, by, 110, 24, 'Seuraava päivä', { hotkey: 'Enter' })) {
          nextDay();
          return;
        }
      } else {
        S.panel(px + 14, by, 84, 24, 'dark');
        S.panel(px + 104, by, 84, 24, 'dark');
        S.panel(px + 194, by, 96, 24, 'dark');
        S.panel(px + 296, by, 110, 24, 'dark');
      }
      S.hud(ctx);
      drawSaves(ctx);
    },
  };

  function nextDay() {
    const st = S.state;
    st.day = (st.day || 1) + 1;
    st.clock = DAY_START;
    st.event = null;
    st.today = { earned: 0, served: 0, repStart: st.rep, log: [], spent: 0, visitors: 0, recipes: 0 };
    de.snap = null;
    resetShop();
    safeSave();
    S.setScene('shop', { start: true });
  }

  // ------------------------------------------------------------------
  // SCENE: upgrades
  // ------------------------------------------------------------------
  const up = { from: 'dayEnd', t: 0, tab: 0 };
  const TOOL_OF = {
    hammer: 'hammer', bellows: 'bellows', anvil: 'anvil', quench: 'bucket', grind: 'grindstone',
    tongs: 'tongs', coal: 'coal', oil: 'oil', molds: 'molds',
  };
  // välilehdet: Takominen (kädessä olevat työkalut) / Paja (ahjo ja altaat)
  const UP_TABS = [
    { label: 'Takominen', keys: ['hammer', 'anvil', 'tongs', 'molds', 'grind'] },
    { label: 'Paja', keys: ['bellows', 'coal', 'quench', 'oil'] },
  ];
  const UP_PER_TAB = 5;
  function upgradeTabKeys() {
    const all = Object.keys(D().UPGRADES || {});
    const tabs = UP_TABS.map((t) => t.keys.filter((k) => all.indexOf(k) >= 0));
    // tuntemattomat avaimet lyhimpään välilehteen
    for (const k of all) {
      if (tabs.some((tk) => tk.indexOf(k) >= 0)) continue;
      let best = 0;
      for (let i = 1; i < tabs.length; i++) if (tabs[i].length < tabs[best].length) best = i;
      tabs[best].push(k);
    }
    return tabs;
  }
  // tehon kuvaus nykyiselle ja seuraavalle tasolle
  function upgradeEffect(key, cur, next) {
    const pc = (v) => Math.round((typeof v === 'number' ? v : 1) * 100) + ' %';
    const cv = cur ? cur.val : 1, nv = next ? next.val : null;
    if (key === 'oil') {
      const os = (v, lvl) => (!v || lvl === 0) ? 'Ei vielä' : 'Öljyikkuna ' + pc(v);
      const curLvl = S.state.upgrades.oil || 0;
      if (curLvl === 0) return next ? 'Ei vielä -> Öljy karkaisuun' : 'Ei vielä';
      return next ? os(cv, curLvl) + ' -> ' + pc(nv) : os(cv, curLvl);
    }
    const label = key === 'coal' ? 'Hiipuminen ' : key === 'molds' ? 'Aloitusaukot ' : 'Teho ';
    return next ? label + pc(cv) + ' -> ' + pc(nv) : label + pc(cv);
  }

  function buyUpgrade(key, bx, by) {
    const st = S.state;
    const U = (D().UPGRADES || {})[key];
    if (!U || !Array.isArray(U.levels)) return;
    const lvl = st.upgrades[key] || 0;
    const next = U.levels[lvl + 1];
    if (!next) return;
    if (st.money < next.cost) { sfx('error'); return; }
    st.money -= next.cost;
    st.upgrades[key] = lvl + 1;
    sfx('upgrade');
    S.shake(2);
    if (S.fx) {
      S.fx.burst(bx, by, 26, { color: '#ffb040', life: 0.7, gravity: 160 });
      S.fx.burst(bx, by, 10, { color: '#fff2b0', life: 0.4, gravity: 100 });
    }
    S.floatText('-' + money(next.cost), bx, by - 14, COL.red);
    safeSave();
  }

  S.scenes.upgrades = {
    enter(p) {
      p = p || {};
      ensureState();
      up.from = p.from || 'dayEnd';
      up.t = 0;
    },
    exit() {},
    update(dt) { up.t += dt; },
    draw(ctx) {
      const t = (S.time && S.time.t) || up.t;
      if (hasSpr('drawWorkshopBG')) S.spr.drawWorkshopBG(ctx, t, 'bench');
      else drawBG(ctx, t);
      dim(0.5);
      const st = S.state;
      const px = 30, py = 26, pw = 580, ph = 310;
      S.panel(px, py, pw, ph, 'wood');
      S.text('Työkalut', S.W / 2, py + 9, { align: 'center', scale: 2, color: COL.gold });

      const U = D().UPGRADES || {};
      const tabs = upgradeTabKeys();
      if (up.tab >= tabs.length) up.tab = 0;
      // välilehdet (Digit1 / Digit2); merkki jos välilehdellä on varaa johonkin
      const tabW = 130;
      for (let ti2 = 0; ti2 < tabs.length; ti2++) {
        const affordable = tabs[ti2].some((k) => {
          const lv = U[k] && Array.isArray(U[k].levels) ? U[k].levels[(st.upgrades[k] || 0) + 1] : null;
          return lv && st.money >= lv.cost;
        });
        const tx = S.W / 2 - (tabs.length * (tabW + 8) - 8) / 2 + ti2 * (tabW + 8);
        const lab = (UP_TABS[ti2] ? UP_TABS[ti2].label : 'Muut') + (affordable ? ' *' : '');
        if (S.button('up_tab' + ti2, tx, py + 28, tabW, 18, lab, { small: true, active: up.tab === ti2, hotkey: 'Digit' + (ti2 + 1) })) up.tab = ti2;
      }
      const keys = tabs[up.tab] || [];
      const rowH = 44;
      for (let i = 0; i < keys.length && i < UP_PER_TAB; i++) {
        const key = keys[i];
        const u = U[key] || {};
        const levels = Array.isArray(u.levels) && u.levels.length ? u.levels : [{ cost: 0, val: 1 }];
        const lvl = clamp(st.upgrades[key] || 0, 0, levels.length - 1);
        const maxL = levels.length - 1;
        const next = levels[lvl + 1];
        const ry = py + 52 + i * rowH;
        const rx = px + 10;
        S.rect(rx, ry, pw - 20, rowH - 4, 'rgba(20,10,4,0.45)');
        S.rect(rx, ry + rowH - 5, pw - 20, 1, 'rgba(0,0,0,0.5)');

        // kuvake
        S.rect(rx + 6, ry + 2, 44, 36, '#1e130b');
        ctx.save();
        ctx.beginPath();
        ctx.rect(rx + 6, ry + 2, 44, 36);
        ctx.clip();
        if (hasSpr('drawTool')) safe(() => S.spr.drawTool(ctx, TOOL_OF[key] || key, rx + 28, ry + 20, { scale: 1, level: lvl }));
        else iconBig(ctx, 'hammer', rx + 19, ry + 11);
        ctx.restore();

        // rivi 1: nimi (tason nimi) ... Taso; rivi 2: kuvaus koko leveydeltä;
        // rivi 3: tasopallot + teho ... Hinta
        const bx = px + pw - 96, by = ry + 6;
        const cx2 = bx - 100;
        const uname = u.name || key;
        S.text(uname, rx + 60, ry + 4, { color: COL.gold });
        if (levels[lvl] && levels[lvl].name) {
          S.text(clipText('(' + levels[lvl].name + ')', cx2 - (rx + 66 + tw(uname)) - 8), rx + 66 + tw(uname), ry + 4, { color: COL.muted });
        }
        S.text(clipText(u.desc || '', bx - (rx + 60) - 8), rx + 60, ry + 16, { color: COL.muted });
        for (let d = 0; d < maxL; d++) drawDot(rx + 60 + d * 10, ry + 28, d < lvl);
        const ex = rx + 60 + maxL * 10 + 6;
        S.text(clipText(upgradeEffect(key, levels[lvl], next), cx2 - ex - 8), ex, ry + 28, { color: COL.light });

        S.text('Taso ' + lvl + '/' + maxL, cx2, ry + 4, { color: COL.light });
        if (next) S.text('Hinta: ' + money(next.cost), cx2, ry + 28, { color: st.money >= next.cost ? COL.gold : COL.red });
        else S.text('Täysi', cx2, ry + 28, { color: COL.green });

        const can = !!next && st.money >= next.cost;
        if (can && st.money - next.cost < LOW_MONEY) {
          S.text('Jää vain ' + money(st.money - next.cost), bx + 40, by + 23, { align: 'center', color: COL.yellow });
        }
        if (S.button('up_' + key, bx, by, 80, 20, next ? 'Osta' : 'Täysi', { enabled: can }) && can) buyUpgrade(key, bx + 40, by);
      }

      if (S.button('up_back', S.W / 2 - 70, py + ph - 30, 140, 22, 'Takaisin', { hotkey: 'Escape' })) {
        S.setScene(up.from === 'dayEnd' ? 'dayEnd' : up.from, { back: true });
        return;
      }
      S.hud(ctx);
    },
  };

  // ------------------------------------------------------------------
  // SCENE: recipes (Reseptikauppa, dayEnd-ruudusta)
  // ------------------------------------------------------------------
  const rc = { from: 'dayEnd', t: 0, tab: 0, page: 0, wheelT: -1 };
  const RC_PER = 4, RC_RH = 54;

  function recipeTabs() {
    const shopR = recipeList().filter((r) => r.source === 'shop');
    const tabs = GROUPS.map((g) => ({ id: g.id, label: g.label, list: [] }));
    const mat = { id: MAT_GROUP.id, label: MAT_GROUP.label, list: [] };
    for (const r of shopR) {
      if (r.kind === 'material') { mat.list.push(r); continue; }
      const t = tabs.find((x) => x.id === r.group) || tabs[0];
      t.list.push(r);
    }
    if (mat.list.length) tabs.push(mat);
    for (const t of tabs) t.list.sort((a, b) => (a.minRep - b.minRep) || (a.price - b.price));
    return tabs;
  }

  function buyRecipe(r, bx, by) {
    const st = S.state;
    if (!r || knows(r.id)) return;
    if ((st.rep || 0) < r.minRep || (st.money || 0) < r.price) { sfx('error'); return; }
    st.money -= r.price;
    st.today.recipes = (st.today.recipes || 0) + r.price;
    if (de.snap) de.snap.recipes = (de.snap.recipes || 0) + r.price;   // dayEnd-yhteenveto ajan tasalle
    learn(r.id);
    sfx('buy');
    sfx('coin');
    sfx('upgrade');
    S.shake(2);
    if (S.fx) {
      S.fx.burst(bx, by, 26, { color: COL.gold, life: 0.9, gravity: 140 });
      S.fx.burst(bx, by, 10, { color: '#fff2b0', life: 0.5, gravity: 90 });
    }
    S.floatText('-' + money(r.price), bx, by - 14, COL.red);
    queueFloat(learnedLine(r.name), S.W / 2, 60, COL.gold);
    safeSave();
  }

  S.scenes.recipes = {
    enter(p) {
      p = p || {};
      ensureState();
      rc.from = p.from || 'dayEnd';
      rc.t = 0;
      rc.wheelT = -1;
      rc.page = 0;
    },
    exit() {},
    update(dt) { rc.t += dt; },
    draw(ctx) {
      const t = (S.time && S.time.t) || rc.t;
      if (hasSpr('drawWorkshopBG')) S.spr.drawWorkshopBG(ctx, t, 'bench');
      else drawBG(ctx, t);
      dim(0.5);
      const st = S.state;
      const px = 30, py = 26, pw = 580, ph = 310;
      S.panel(px, py, pw, ph, 'wood');
      S.text('Reseptikauppa', S.W / 2, py + 9, { align: 'center', scale: 2, color: COL.gold });

      const tabs = recipeTabs();
      if (rc.tab >= tabs.length) rc.tab = 0;
      const tabW = 96, gap = 6;
      const tx0 = S.W / 2 - (tabs.length * (tabW + gap) - gap) / 2;
      for (let i = 0; i < tabs.length; i++) {
        const fresh = tabs[i].list.some((r) => !knows(r.id) && (st.rep || 0) >= r.minRep);
        const lab = tabs[i].label + (fresh ? ' *' : '');
        if (S.button('rc_tab' + i, tx0 + i * (tabW + gap), py + 28, tabW, 18, lab, { small: true, active: rc.tab === i, hotkey: 'Digit' + (i + 1) })) {
          if (rc.tab !== i) { rc.page = 0; sfx('scroll'); }
          rc.tab = i;
        }
      }

      const list = tabs[rc.tab] ? tabs[rc.tab].list : [];
      const pages = Math.max(1, Math.ceil(list.length / RC_PER));
      const wh = (S.input && S.input.wheel) || 0;
      if (wh && rc.t - rc.wheelT > 0.25) {
        rc.wheelT = rc.t;
        const np = clamp(clamp(rc.page, 0, pages - 1) + (wh > 0 ? 1 : -1), 0, pages - 1);
        if (np !== rc.page) sfx('scroll');
        rc.page = np;
      }
      rc.page = clamp(rc.page, 0, pages - 1);

      const rx = px + 10, rw = pw - 20;
      if (!list.length) S.text('Ei reseptejä tässä ryhmässä.', S.W / 2, py + 120, { align: 'center', color: COL.dim });
      for (let i = 0; i < RC_PER; i++) {
        const r = list[rc.page * RC_PER + i];
        if (!r) break;
        const ry = py + 52 + i * RC_RH;
        const known = knows(r.id);
        const locked = !known && (st.rep || 0) < r.minRep;
        S.rect(rx, ry, rw, RC_RH - 4, known ? 'rgba(20,30,10,0.35)' : 'rgba(20,10,4,0.45)');
        S.rect(rx, ry + RC_RH - 5, rw, 1, 'rgba(0,0,0,0.5)');
        drawRecipeThumb(ctx, r, rx + 6, ry + 3, 64, 44);

        const tx = rx + 78, bx = px + pw - 110;
        const textW = bx - tx - 10;
        S.text(clipText(r.name, textW - 120), tx, ry + 4, { color: known ? COL.muted : COL.gold });
        S.text(recipeTag(r), tx + textW, ry + 4, { align: 'right', color: COL.dim });
        const dl = wrapText(r.desc || '', textW).slice(0, 2);
        for (let k = 0; k < dl.length; k++) S.text(dl[k], tx, ry + 15 + k * 10, { color: COL.light });
        S.text(clipText(recipeInfo(r), textW), tx, ry + 37, { color: COL.muted });

        if (known) {
          S.text('Resepti osattu', bx + 45, ry + 8, { align: 'center', color: COL.green });
          S.button('rc_buy' + i, bx, ry + 24, 90, 20, 'Osattu', { enabled: false });
          continue;
        }
        S.text(money(r.price), bx, ry + 4, { color: st.money >= r.price ? COL.gold : COL.red });
        S.text('Maine ' + r.minRep, bx + 90, ry + 4, { align: 'right', color: locked ? COL.red : COL.dim });
        if (locked) S.text('Lukittu', bx + 45, ry + 14, { align: 'center', color: COL.red });
        const can = !locked && st.money >= r.price;
        if (S.button('rc_buy' + i, bx, ry + 24, 90, 20, 'Osta', { enabled: can }) && can) buyRecipe(r, bx + 45, ry + 24);
      }

      const fy = py + ph - 30;
      if (pages > 1) {
        if (S.button('rc_prev', px + 20, fy, 30, 22, '<', { enabled: rc.page > 0, hotkey: 'ArrowLeft' }) && rc.page > 0) { rc.page--; sfx('scroll'); }
        S.text('Sivu ' + (rc.page + 1) + '/' + pages, px + 92, fy + 7, { align: 'center', color: COL.muted });
        if (S.button('rc_next', px + 134, fy, 30, 22, '>', { enabled: rc.page < pages - 1, hotkey: 'ArrowRight' }) && rc.page < pages - 1) { rc.page++; sfx('scroll'); }
      }
      if (S.button('rc_back', S.W / 2 - 70, fy, 140, 22, 'Takaisin', { hotkey: 'Escape' })) {
        S.setScene(rc.from === 'dayEnd' ? 'dayEnd' : rc.from, { back: true });
        return;
      }
      S.hud(ctx);
    },
  };

  // ------------------------------------------------------------------
  // SCENE: kingEnd (Päivän 10 kuninkaan kruunuhaasteen lopetusruutu)
  // ------------------------------------------------------------------
  const ke = { t: 0, data: null, sparkT: 0 };

  S.scenes.kingEnd = {
    enter(p) {
      ensureState();
      ke.t = 0;
      ke.sparkT = 0;
      ke.data = Object.assign({
        outcome: S.state.kingChallenge || 'failed',
        result: null, reward: 0, repDelta: 0, unlockedGold: false, declined: false,
      }, p || {});
      resetShop();
      if (ke.data.outcome === 'master' && S.fx) {
        for (let i = 0; i < 4; i++) {
          S.fx.burst(S.rand(120, 520), S.rand(50, 140), 22, { color: S.pick([COL.gold, '#fff2b0', '#ffaa30']), life: 1.2, gravity: 75 });
        }
      }
      safeSave();
    },
    exit() {},
    update(dt) {
      ke.t += dt;
      if (ke.data && ke.data.outcome === 'master' && S.fx) {
        ke.sparkT -= dt;
        if (ke.sparkT <= 0) {
          ke.sparkT = S.rand(0.18, 0.38);
          S.fx.burst(S.rand(70, 570), S.rand(42, 96), 6, { color: S.pick([COL.gold, '#fff2b0']), life: 0.9, gravity: 60 });
        }
      }
    },
    draw(ctx) {
      const t = (S.time && S.time.t) || ke.t;
      const st = S.state;
      const d = ke.data || { outcome: 'failed', result: null, reward: 0, repDelta: 0, unlockedGold: false, declined: false };
      drawBG(ctx, t);
      dim(0.64);

      const px = 34, py = 26, pw = 572, ph = 314;
      S.panel(px, py, pw, ph, 'stone');
      const isMaster = d.outcome === 'master';
      const isPassed = d.outcome === 'passed';
      const frameCol = isMaster ? COL.gold : isPassed ? '#c8d868' : '#8a2c24';
      drawGoldFrame(px + 2, py + 2, pw - 4, ph - 4, frameCol);
      drawGoldFrame(px + 4, py + 4, pw - 8, ph - 8, isMaster ? '#8a6420' : isPassed ? '#5a6e30' : '#4a1814');

      const title = isMaster ? 'KUNINKAAN KRUUNUSEPPÄ!' : isPassed ? 'KRUUNU HYVÄKSYTTY' : 'KUNINKAAN PETTYMYS';
      const titleCol = isMaster ? (Math.floor(ke.t * 4) % 2 === 0 ? COL.gold : '#fff4b8') : isPassed ? '#d8e878' : COL.red;
      S.text(title, S.W / 2, py + 14, { align: 'center', scale: 2, color: titleCol });
      S.rect(px + 24, py + 38, pw - 48, 1, 'rgba(0,0,0,0.45)');
      S.rect(px + 24, py + 39, pw - 48, 1, isMaster ? 'rgba(255,211,106,0.35)' : 'rgba(255,235,210,0.12)');

      // Vasen sarake: valmis kruunu + laatu & virheet
      const lx = px + 18, ly = py + 48, lw = 228;
      const boxH = 104;
      S.rect(lx, ly, lw, boxH, '#1a110a');
      drawGoldFrame(lx, ly, lw, boxH, isMaster ? COL.gold : '#5a4028');
      if (d.result) {
        const q = clamp(Number(d.result.quality) || 0, 0, 100);
        const wob = Math.round(Math.sin(ke.t * 2.5) * 1.5);
        drawItem(ctx, 'crown', 'gold', lx + lw / 2, ly + boxH / 2 + wob, { scale: 2, quality: q, damaged: q < 45 });
        icon(ctx, 'crown', lx + 8, ly + 8);
        icon(ctx, 'gem', lx + lw - 17, ly + 8);

        let cy = ly + boxH + 10;
        S.text('Kruunun laatu', lx, cy, { color: COL.muted });
        S.text(Math.round(q) + '/100', lx + lw, cy, { align: 'right', color: qualityColor(q) });
        S.bar(lx, cy + 11, lw, 6, q / 100, qualityColor(q));
        cy += 24;

        const flaws = Array.isArray(d.result.flaws) ? d.result.flaws.filter((f) => typeof f === 'string' && f) : [];
        if (flaws.length) {
          S.text('Puutteet:', lx, cy, { color: COL.muted }); cy += 12;
          for (let i = 0; i < Math.min(4, flaws.length); i++) {
            S.text('- ' + clipText(flaws[i], lw - 12), lx + 4, cy, { color: COL.red });
            cy += 11;
          }
          if (flaws.length > 4) S.text('...ja ' + (flaws.length - 4) + ' muuta', lx + 4, cy, { color: COL.dim });
        } else {
          S.text('Virheetön mestariteos!', lx, cy, { color: COL.green });
        }
      } else {
        drawItem(ctx, 'crown', 'gold', lx + lw / 2, ly + boxH / 2 - 4, { scale: 2, quality: 20, damaged: true });
        S.text(d.declined ? 'Kieltäydyit haasteesta.' : 'Kruunu jäi kesken.', lx + lw / 2, ly + boxH + 16, { align: 'center', color: COL.red });
        S.text('Kuningas poistui pajasta tyhjin käsin.', lx + lw / 2, ly + boxH + 30, { align: 'center', color: COL.muted });
      }

      // Oikea sarake: tuomio, palkkiot ja 10 päivän tilastot
      const rx = lx + lw + 20, rw = pw - lw - 56;
      let ry = ly;
      const verdictText = isMaster
        ? 'Kuningas nosti kruunun korkealle koko hovin nähden. Nimesi jää valtakunnan historiaan!'
        : isPassed
          ? 'Kuningas nyökkäsi tyytyväisenä ja maksoi sovitun palkkion. Pajaasi arvostetaan hovissa.'
          : d.declined
            ? L('king.decline', ['Kieltäydyit kuninkaan käskystä. Hovi ei unohda tätä helposti, mutta paja jatkaa yhä.'])
            : 'Kuningas ei voinut hyväksyä kruunua. Oppi kullantaonnasta jäi silti käsiisi.';
      const vLines = wrapText(verdictText, rw).slice(0, 3);
      for (let i = 0; i < vLines.length; i++) {
        S.text(vLines[i], rx, ry + i * 11, { color: COL.light });
      }
      ry += vLines.length * 11 + 8;

      S.text('Palkkiot', rx, ry, { color: COL.gold });
      S.rect(rx, ry + 10, rw, 1, '#2a180c');
      ry += 14;
      row('Palkkio:', d.reward > 0 ? '+' + money(d.reward) : '0 mk', rx, ry, rw, d.reward > 0 ? COL.gold : COL.dim); ry += 12;
      row('Maine:', (d.repDelta >= 0 ? '+' : '') + d.repDelta, rx, ry, rw, d.repDelta >= 0 ? COL.green : COL.red); ry += 12;
      if (isMaster || st.royalTitle) {
        row('Arvonimi:', st.royalTitle || 'Kuninkaan kruunuseppä', rx, ry, rw, COL.gold); ry += 12;
      }
      if (d.unlockedGold) {
        S.text('Kulta avattu materiaaliksi!', rx, ry + 1, { color: COL.gold }); ry += 13;
      }
      ry += 8;

      S.text('Seppäuran tilastot (10 päivää)', rx, ry, { color: COL.gold });
      S.rect(rx, ry + 10, rw, 1, '#2a180c');
      ry += 14;
      row('Palvellut asiakkaat:', String((st.stats && st.stats.served) || 0), rx, ry, rw); ry += 12;
      row('Tienatut markat:', money((st.stats && st.stats.earned) || 0), rx, ry, rw, COL.gold); ry += 12;
      row('Paras työ:', ((st.stats && st.stats.best) || 0) + '/100', rx, ry, rw, qualityColor((st.stats && st.stats.best) || 0)); ry += 12;
      row('Nykyinen maine:', (st.rep || 0) + '/100', rx, ry, rw, COL.light);

      // Napit alhaalla
      const by = py + ph - 32;
      const nextDayNum = Math.max((st.day || 10) + 1, 11);
      if (S.button('ke_cont', px + 84, by, 244, 24, 'Jatka vapaata peliä (Päivä ' + nextDayNum + ')', { hotkey: 'Enter' })) {
        st.day = nextDayNum;
        st.clock = DAY_START;
        st.today = { earned: 0, served: 0, repStart: st.rep, log: [], spent: 0, visitors: 0, recipes: 0 };
        de.snap = null;
        resetShop();
        safeSave();
        S.setScene('shop', { start: true });
        return;
      }
      if (S.button('ke_title', px + pw - 220, by, 136, 24, 'Alkuvalikko', { hotkey: 'Escape' })) {
        resetShop();
        safeSave();
        S.setScene('title');
        return;
      }
      S.hud(ctx);
    },
  };
})();
