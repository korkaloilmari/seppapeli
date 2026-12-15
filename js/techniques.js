// Sepän paja - uudet takomistavat (laajennus 2, 4, 6 & 8).
// Rekisteröi yhdeksän takomisvaihetta S.forgeKit.register():lla latausvaiheessa:
//   weld    Takohitsaus            juoksute saumaan, hitsauslämpö (ahjo + reheatMark), nopeat tarkat lyönnit
//   fold    Kerrostus              taivutus kaaressa, hitsausrytmi, venytys; 2-4 kierrosta, kerrokset tuplaantuvat
//   dish    Kupuntaonta            pyöreä levy ylhäältä, syvyyskartta, spiraali ulkoa sisään, sivuprofiili
//   rivet   Niittaus               niittireiät + ajoitetut lyönnit; rengaspanssarille (mail) oma pujotustila
//   engrave Kaiverrus              katkoviivan seuraaminen hiiri pohjassa tasaisella vauhdilla
//   gemset  Jalokivien istutus     5 jalokiveä kruunuun: asettelu tärinässä + 4 kultakynnen taivutus paineella
//   hilt    Kahvan kiinnitys       materiaalivalinta, kahvan suoristus keskilinjaan, 3 ajoitettua kiilalyöntiä
//   polish  Lämpösinistys          10 vyöhykkeen kiillotus kiillotusnahalla + teräksen lämpösinistys hiilipannulla
//   cast    Valaminen              upokkaan kallistus + kaatovirtaus savimuottiin + savimuotin murtaminen
// F:stä luetaan vain item, itemId, mat, matId, h, t, units, repair, flaws, scores, reheat, uiOn,
// order; kirjoitetaan vain F.h, F.hiltMat ja F.polishTint. Kaikki muu kulkee S.forgeKitin kautta.
(() => {
  'use strict';
  const S = (window.S = window.S || {});
  const K = S.forgeKit;
  if (!K || typeof K.register !== 'function') {
    try { console.warn('techniques.js: S.forgeKit puuttuu - uusia takomistapoja ei rekisteröity.'); } catch (e) { /* ei konsolia */ }
    return;
  }
  const F = K.F || {};

  // =====================================================================
  // Apurit
  // =====================================================================
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const avg = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
  const pct = (v) => Math.round(clamp(v, 0, 1) * 100) + '%';
  const TAU = Math.PI * 2;
  const AREA = K.AREA || { x: 52, y: 40, w: 412, h: 260 };
  const SPARKS = ['#fff6c8', '#ffd860', '#ffb030', '#ff7a1a'];
  const WSPARKS = ['#ffffff', '#fffbe6', '#fff6c8', '#ffe08a'];

  const warned = {};
  function warnOnce(tag, e) {
    if (warned[tag]) return;
    warned[tag] = 1;
    try { console.warn('techniques.js: ' + tag, e); } catch (err) { /* ei konsolia */ }
  }
  function call(fn, args, d) {
    if (typeof fn !== 'function') return d;
    try { return fn.apply(K, args); } catch (e) { warnOnce('kit', e); return d; }
  }
  function hash2(x, y) {
    let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  // ---- kit-kääreet ----
  function sfx(n, o) { call(K.sfx, [n, o]); }
  function burst(x, y, n, o) { call(K.burst, [x, y, n, o || {}]); }
  function spawn(o) { call(K.spawn, [o]); }
  function shake(a) { call(K.shake, [a]); }
  function floatT(s, x, y, c) { call(K.floatT, [s, x, y, c]); }
  function uv(k) { return num(call(K.uv, [k], 1), 1) || 1; }
  function addFlaw(n, x, y) { return !!call(K.addFlaw, [n, x, y], false); }
  function clicked() { return !!call(K.clicked, [], false); }
  function held() { return !!call(K.held, [], false); }
  function key(c) { return !!call(K.key, [c], false); }
  function keyHeld(c) { return !!call(K.keyHeld, [c], false); }
  function enterKey() { return key('Enter') || key('NumpadEnter'); }
  function inArea() { return !!S.hover && S.hover(AREA.x, AREA.y, AREA.w, AREA.h); }
  function reheat() { call(K.enterReheat, []); }
  function txt(s, x, y, o) { return typeof K.txt === 'function' ? K.txt(s, x, y, o) : S.text(s, x, y, o); }
  function label(s, y, c) {
    if (typeof K.label === 'function') call(K.label, [s, y, c]);
    else txt(s, 480, y, { color: c || '#c8b08a' });
  }
  function rightPanel(t) {
    if (typeof K.rightPanel === 'function') call(K.rightPanel, [t]);
    else { S.panel(470, 40, 162, 260, 'dark'); txt(t, 551, 47, { align: 'center', color: '#ffd27a' }); }
  }
  function btn(id, x, y, w, h, l, o) {
    if (typeof K.btn === 'function') return !!call(K.btn, [id, x, y, w, h, l, o], false);
    return !!(F.uiOn && S.button && S.button(id, x, y, w, h, l, o));
  }
  function gauge(o) { call(K.drawGauge, [o || {}]); }
  function cool(dt, mult) {
    if (typeof K.cool === 'function') { call(K.cool, [dt, mult]); return; }
    F.h = clamp(num(F.h, 0) - matInfo().cool * mult * dt / uv('tongs'), 0, 1);
  }
  // Päättää vaiheen tasan kerran.
  function endPh(def, score, notes) {
    if (def.ended) return;
    def.ended = true;
    call(K.endPhase, [def.key, clamp(Math.round(num(score, 0)), 0, 100), notes || []]);
  }
  function setLast(def, t, c) { def.last = { t, c }; def.lastT = 0; }
  function scoreCol(s) { return s >= 75 ? '#9fe07a' : s >= 55 ? '#ffd27a' : s >= 35 ? '#ff9a4a' : '#ff5a4a'; }

  // ---- materiaali ----
  function matInfo() {
    const m = F.mat || {};
    const ht = m.heat || {}, p = m.props || {};
    const raw = (S.data && S.data.MATERIALS && S.data.MATERIALS[F.matId]) || {};
    const lo = num(ht.lo, 0.55), hi = num(ht.hi, 0.78), burn = num(m.burn, 0.93);
    let weld = num(m.weld, num(raw.weld, burn - 0.08));
    weld = clamp(weld, Math.min(hi + 0.02, burn - 0.02), burn - 0.015);
    return { lo, hi, burn, weld, cool: num(m.cool, 0.045), tough: num(p.toughness, 0.6) };
  }
  function heatFactor(h, M) { return h >= M.lo ? 1 : h >= M.lo - 0.08 ? 0.55 : 0.2; }
  function heatTxt(h, M) {
    if (h > M.burn) return ['Palaa!', '#ff4a3a'];
    if (h > M.hi) return ['Liian kuuma', '#ff9a3a'];
    if (h >= M.lo) return ['Takomislämpö', '#9fe07a'];
    if (h >= M.lo - 0.08) return ['Hieman kylmä', '#ffd27a'];
    return ['Liian kylmä (R)', '#8ab4ff'];
  }
  function heatWarn(M, y) {
    if (F.h < M.lo - 0.08) { if (Math.sin(num(F.t, 0) * 8) > -0.2) txt('Liian kylmä! Paina R', 258, y, { align: 'center', color: '#8ab4ff', scale: 2 }); }
    else if (F.h < M.lo) txt('Metalli jäähtyy...', 258, y, { align: 'center', color: '#ffd27a' });
  }

  // ---- värit ----
  function heatCol(h) {
    const c = call(K.heatCol, [clamp(h, 0, 1)], null);
    if (c) return c;
    const v = Math.round(40 + 215 * clamp(h, 0, 1));
    return 'rgb(' + v + ',' + Math.round(v * 0.45) + ',30)';
  }
  const mcCache = { id: null, map: new Map() };
  // metallin väri annetulla lämmöllä ja sävyllä (välimuistissa)
  function mcol(h, shade) {
    if (F.matId !== mcCache.id) { mcCache.id = F.matId; mcCache.map.clear(); }
    const hk = Math.round(clamp(num(h, 0), 0, 1) * 100), sk = Math.round(clamp(num(shade, 1), 0.3, 1.5) * 40);
    const k = hk * 100 + sk;
    let c = mcCache.map.get(k);
    if (!c) {
      c = call(K.metalColFor, [F.matId, hk / 100, sk / 40], null);
      if (!c) {
        if (hk > 42) c = heatCol(hk / 100);
        else { const v = Math.round(clamp(120 * (sk / 40), 30, 230)); c = 'rgb(' + v + ',' + v + ',' + Math.min(255, v + 8) + ')'; }
      }
      if (mcCache.map.size > 3000) mcCache.map.clear();
      mcCache.map.set(k, c);
    }
    return c;
  }

  // ---- piirto ----
  const R = (x, y, w, h, c) => S.rect(x, y, w, h, c);
  function outline(x, y, w, h, c) { R(x, y, w, 1, c); R(x, y + h - 1, w, 1, c); R(x, y, 1, h, c); R(x + w - 1, y, 1, h, c); }
  function ringPx(cx, cy, r, color, th, dens) {
    th = th || 2;
    const n = Math.max(10, Math.round(r * (dens || 6.3)));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      R(cx + Math.cos(a) * r - th / 2, cy + Math.sin(a) * r - th / 2, th, th, color);
    }
  }
  function disc(cx, cy, r, color) {
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
      R(cx - half, cy + dy, half * 2 + 1, 1, color);
    }
  }
  function lineDraw(x0, y0, x1, y1, color, size) {
    size = size || 1;
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) R(lerp(x0, x1, i / n), lerp(y0, y1, i / n), size, size, color);
  }
  function crosshair(mx, my, c) {
    R(mx - 4, my, 3, 1, c); R(mx + 2, my, 3, 1, c);
    R(mx, my - 4, 1, 3, c); R(mx, my + 2, 1, 3, c);
  }
  // lämpömittarin (kit.drawGauge) geometria: hitsauskaistan korostus
  const GA = { sx: 20, sy: 58, sw: 12, sh: 220 };
  const gyv = (v) => GA.sy + GA.sh * (1 - clamp(v, 0, 1));
  function drawItemAt(ctx, x, y, o) {
    try {
      if (S.spr && typeof S.spr.drawItem === 'function') { S.spr.drawItem(ctx || S.ctx, F.itemId, F.matId, Math.round(x), Math.round(y), o || {}); return true; }
    } catch (e) { /* ei kuvaa */ }
    return false;
  }
  function station(k) {
    const s = call(K.stn, [k], null);
    return s || (S.spr && S.spr.STATION && S.spr.STATION[k]) || {};
  }
  function anvilFace() { const s = station('anvil'); return (s && s.face) || { x: 220, y: 200, w: 200, h: 10 }; }

  // ---- esineen muotokuvio ----
  const FALLBACK_SHAPE = ['..##########..', '.############.', '##############', '.############.', '..##########..'];
  function shapeInfo() {
    let rows = F.item && F.item.shape;
    if (!Array.isArray(rows) || !rows.length) rows = FALLBACK_SHAPE;
    rows = rows.map((r) => String(r));
    let count = 0;
    for (const r of rows) for (let i = 0; i < r.length; i++) if (r[i] === '#') count++;
    if (!count) { rows = FALLBACK_SHAPE; count = 60; }
    const H = rows.length, W = Math.max(1, ...rows.map((r) => r.length));
    const has = (x, y) => y >= 0 && y < H && x >= 0 && x < W && rows[y][x] === '#';
    return { rows, W, H, has, count };
  }

  // =====================================================================
  // 1. TAKOHITSAUS
  // =====================================================================
  // Hitsausikkuna (wT..wMin) / jäähtyminen: rauta ~4,9 s, teräs ~3,2 s, hopea ~4 s (ilman pihtipäivitystä).
  const WELD_COOL = 0.45;
  const WELD = {
    key: 'weld', label: 'Takohitsaus', short: 'Hitsaus', station: 'anvil', needsHeat: true, allowHot: true,
    help: ['Juoksuta sauma hiiri pohjassa vetäen, kuumenna hitsauslämpöön (R) ja lyö kohdat kiinni ennen kuin lämpö putoaa hitsausrajan alle. Ilman juoksutetta jää kuonaa.',
      '1/2/Q: juoksute/vasara | Klikkaus/välilyönti: lyö | R: ahjoon | Enter: valmis | Esc: luovu'],
    reheatTip: 'Kuumenna vaaleaan hitsausmerkkiin. Metalli lämpenee viiveellä: lopeta pumppaus hieman ennen. Punainen viiva = palaa! Valkoiset kipinät = valmis.',
    reheatMark() { return { v: matInfo().weld, color: '#fff6c8' }; },
    enter() {
      this.ended = false; this.endT = -1;
      this.M = matInfo();
      this.heats = 0; this.strikes = 0; this.miss = 0; this.wasted = 0; this.coldHits = 0;
      this.combo = 0; this.best = 0; this.fluxSfx = 0; this.inForge = false; this.wasAbove = false;
      this.last = null; this.lastT = 9; this.sparkT = 0;
      this.buildSeam();
      this.fluxDone = this.allFluxed();
      this.tool = this.fluxDone ? 'hammer' : 'flux';
    },
    wT() { return this.M.weld; },
    // hitsausraja enintään 0.07 takomisikkunan ylärajan alla
    wMin() { const t = this.M.weld; return Math.max(t - clamp((t - this.M.lo) * 0.6, 0.06, 0.1), this.M.hi - 0.07); },
    coolRate() { return (this.M.cool * WELD_COOL) / uv('tongs'); },
    done() { let n = 0; for (const s of this.spots) if (s.bond >= 1) n++; return n; },
    allFluxed() { return this.spots.every((s) => s.flux >= 1 || s.bond >= 1); },
    fluxFrac() { return avg(this.spots.map((s) => (s.bond >= 1 ? 1 : s.flux))); },
    // Sauma: muotokuvion keskiosan "vahvin" sarake (tai kaksi jos kapea); jokainen
    // metallisolu siinä on hitsattava kohta.
    buildSeam() {
      const si = shapeInfo();
      const cs = clamp(Math.floor(Math.min(340 / si.W, 132 / si.H)), 4, 14);
      const A = anvilFace();
      const pw = si.W * cs, ph = si.H * cs;
      const gx = Math.round(clamp(A.x + A.w / 2 - 10 - pw / 2, AREA.x + 6, AREA.x + AREA.w - 6 - pw));
      const gy = Math.round(A.y - ph);
      this.L = { si, cs, gx, gy, pw, ph };
      const colCount = (x) => { let c = 0; for (let y = 0; y < si.H; y++) if (si.has(x, y)) c++; return c; };
      const xa = Math.floor(si.W * 0.3), xb = Math.max(xa, Math.ceil(si.W * 0.7) - 1);
      let bc = -1, best = -1e9;
      for (let x = xa; x <= xb; x++) {
        const c = colCount(x);
        if (!c) continue;
        const s = c - Math.abs(x + 0.5 - si.W / 2) * 0.08;
        if (s > best) { best = s; bc = x; }
      }
      if (bc < 0) for (let x = 0; x < si.W; x++) if (colCount(x) > 0) { bc = x; break; }
      if (bc < 0) bc = 0;
      const cols = [bc];
      if (colCount(bc) < 4) {
        if (bc + 1 < si.W && colCount(bc + 1)) cols.push(bc + 1);
        else if (bc > 0 && colCount(bc - 1)) cols.unshift(bc - 1);
      }
      this.isSeam = {};
      this.spots = [];
      for (let y = 0; y < si.H; y++) for (const x of cols) {
        if (!si.has(x, y)) continue;
        this.isSeam[x + ',' + y] = 1;
        this.spots.push({ x, y, px: gx + (x + 0.5) * cs, py: gy + (y + 0.5) * cs, flux: 0, bond: 0, slag: false, cold: false, q: [], fl: 0 });
      }
      if (!this.spots.length) this.spots.push({ x: bc, y: 0, px: gx + (bc + 0.5) * cs, py: gy + 0.5 * cs, flux: 0, bond: 0, slag: false, cold: false, q: [], fl: 0 });
      if (F.repair) this.spots.forEach((s, i) => { if (i % 2 === 0) { s.bond = 1; s.flux = 1; s.q.push(0.85); } });
    },
    nearest(x, y, r) {
      let best = null, bd = r;
      for (const s of this.spots) { const d = Math.hypot(x - s.px, y - s.py); if (d <= bd) { bd = d; best = s; } }
      return best ? { s: best, d: bd } : null;
    },
    setTool(t) { if (this.tool !== t) { this.tool = t; sfx('click', { vol: 0.5 }); } },
    onReheat() { this.heats++; this.inForge = true; this.combo = 0; },
    // takaisin alasimella: arvio hitsauslämmöstä
    pulled() {
      const h = F.h, wt = this.wT(), wm = this.wMin();
      const x = 300, y = 96;
      if (h > this.M.burn) floatT('Ylikuumennettu!', x, y, '#ff6a4a');
      else if (h >= wt - 0.025) { floatT('Hitsauslämpö!', x, y, '#fff6c8'); burst(x, y + 60, 16, { colors: WSPARKS, speed: 110, life: 0.5 }); }
      else if (h >= wm) floatT('Hitsattavissa - nopeasti!', x, y, '#9fe07a');
      else floatT('Liian kylmä hitsaukseen', x, y, '#8ab4ff');
    },
    update(dt) {
      if (this.ended) return;
      this.lastT += dt;
      for (const s of this.spots) if (s.fl > 0) s.fl = Math.max(0, s.fl - dt);
      if (this.inForge) { this.inForge = false; this.pulled(); }
      cool(dt, WELD_COOL);
      if (this.endT >= 0) { this.endT -= dt; if (this.endT < 0) this.finish(); return; }
      if (enterKey()) { this.finish(); return; }
      if (key('Digit1')) this.setTool('flux');
      if (key('Digit2')) this.setTool('hammer');
      if (key('KeyQ')) this.setTool(this.tool === 'flux' ? 'hammer' : 'flux');
      const mx = S.input.x, my = S.input.y;
      if (this.tool === 'flux' && held() && inArea()) this.fluxAt(mx, my, dt);
      if ((this.tool === 'hammer' && clicked() && inArea()) || key('Space')) this.strike(mx, my);
      // hitsauslämmössä metalli kipinöi
      const wm = this.wMin();
      if (F.h >= this.wT() - 0.03 && Math.random() < dt * 10) {
        const s = pick(this.spots);
        burst(s.px + rnd(-6, 6), s.py, 2, { colors: WSPARKS, speed: 70, life: 0.4, gravity: 90 });
      }
      if (this.wasAbove && F.h < wm && this.done() < this.spots.length) { floatT('Alle hitsausrajan!', 300, 70, '#8ab4ff'); sfx('hammerMiss', { vol: 0.4 }); }
      this.wasAbove = F.h >= wm;
    },
    fluxAt(x, y, dt) {
      const r = this.L.cs * 0.9 + 5;
      let any = false;
      for (const s of this.spots) {
        if (s.flux >= 1 || s.bond >= 1) continue;
        if (Math.hypot(x - s.px, y - s.py) <= r) { s.flux = Math.min(1, s.flux + dt * 7); any = true; }
      }
      if (Math.random() < dt * 45) spawn({ x: x + rnd(-3, 3), y: y - 5, vx: rnd(-8, 8), vy: rnd(10, 40), life: rnd(0.25, 0.45), color: pick(['#f4f0e0', '#e8e0c0', '#ffffff']), size: 1, gravity: 180 });
      if (any && F.h > Math.min(0.45, this.M.lo)) {
        if (Math.random() < dt * 25) spawn({ x: x + rnd(-4, 4), y: y + rnd(-2, 2), vx: rnd(-6, 6), vy: rnd(-30, -10), life: 0.4, color: pick(['#fff6c8', '#ffe08a']), size: 1, gravity: -20 });
        this.fluxSfx -= dt;
        if (this.fluxSfx <= 0) { sfx('sizzle', { vol: 0.3 }); this.fluxSfx = 0.4; }
      }
      if (!this.fluxDone && this.allFluxed()) {
        this.fluxDone = true;
        floatT('Sauma juoksutettu!', x, y - 16, '#fff6c8');
        sfx('pickup');
        this.setTool('hammer');
      }
    },
    strike(x, y) {
      const h = F.h, wm = this.wMin(), wt = this.wT();
      const cs = this.L.cs, hot = h > Math.min(0.45, this.M.lo);
      this.strikes++;
      F.h = Math.max(0, F.h - 0.002);
      const n = this.nearest(x, y, cs * 1.1 + 5);
      if (!n) {
        this.miss++; this.combo = 0;
        sfx('hammerMiss'); shake(1);
        if (hot) burst(x, y, 4, { colors: SPARKS, speed: 70, life: 0.3 });
        floatT('Ohi sauman', x, y - 12, '#ff9a4a');
        setLast(this, 'Ohi', '#ff9a4a');
        return;
      }
      const s = n.s, d = n.d;
      if (s.bond >= 1) {
        this.wasted++;
        sfx('hammer', { vol: 0.5 }); shake(1);
        floatT('Jo hitsattu', s.px, s.py - 12, '#c8b08a');
        return;
      }
      const acc = d <= Math.max(4, cs * 0.5) ? 1 : d <= cs + 2 ? 0.75 : 0.45;
      if (h < wm) {
        // liian kylmä: ei tartu, ja osittain hitsattu kohta jää kylmäksi saumaksi
        this.coldHits++; this.combo = 0;
        if (s.bond > 0) s.cold = true;
        s.bond = Math.min(0.95, s.bond + 0.06 * acc);
        sfx('clang'); shake(1);
        if (hot) burst(s.px, s.py, 3, { colors: SPARKS, speed: 60, life: 0.3 });
        floatT(h < wm - 0.08 ? 'Liian kylmä - ei tartu!' : 'Ei tartu!', s.px, s.py - 14, '#8ab4ff');
        setLast(this, 'Ei tartu', '#8ab4ff');
        return;
      }
      const hq = clamp(0.78 + (0.22 * (h - wm)) / Math.max(0.01, wt - wm), 0.78, 1);
      const fluxed = s.flux >= 0.5;
      if (!fluxed && !s.slag) { s.slag = true; floatT('Kuonaa saumaan!', s.px, s.py - 26, '#c89a6a'); }
      s.bond = Math.min(1, s.bond + acc * (fluxed ? 1 : 0.75));
      s.q.push(acc * hq);
      s.fl = 0.35;
      if (s.bond >= 1) {
        this.combo++; this.best = Math.max(this.best, this.combo);
        sfx('hammerPerfect'); shake(3);
        burst(s.px, s.py, 26, { colors: WSPARKS.concat(SPARKS), speed: 190, life: 0.6 });
        burst(s.px, s.py, 8, { colors: ['#fff6c8'], speed: 60, life: 0.3, gravity: 0 });
        floatT((acc >= 1 ? 'Kiinni!' : 'Kiinni') + (this.combo >= 3 ? ' x' + this.combo : ''), s.px, s.py - 14, '#ffe08a');
        setLast(this, acc >= 1 ? 'Täydellinen!' : 'Hitsautui', acc >= 1 ? '#ffe08a' : '#9fe07a');
        if (this.done() >= this.spots.length) { this.endT = 0.9; floatT('Sauma valmis!', 300, 80, '#9fe07a'); }
      } else {
        sfx('hammer'); shake(2);
        burst(s.px, s.py, 12, { colors: WSPARKS.concat(SPARKS), speed: 140, life: 0.45 });
        floatT('Lyö uudelleen', s.px, s.py - 14, '#ffd27a');
        setLast(this, 'Puoliksi', '#ffd27a');
      }
    },
    finish() {
      if (this.ended) return;
      const n = Math.max(1, this.spots.length);
      let sum = 0, done = 0, slag = 0, cold = 0;
      for (const s of this.spots) {
        let q = s.bond >= 1 ? (s.q.length ? avg(s.q) : 0.85) : s.bond * 0.35;
        if (s.bond >= 1) done++;
        if (s.slag) { slag++; q *= 0.55; }
        if (s.cold) { cold++; q *= 0.7; }
        sum += q;
      }
      const missPen = Math.min(12, this.miss * 1.2 + this.wasted * 0.4);
      const heatPen = Math.max(0, this.heats - 3) * 4;
      const score = 100 * (sum / n) + 6 - missPen - heatPen;
      if (done < this.spots.length || cold >= 2) addFlaw('Kylmä sauma', 300, 110);
      if (slag >= Math.max(1, Math.round(n * 0.15))) addFlaw('Kuonasulkeuma', 300, 124);
      const notes = ['Hitsattu ' + done + ' / ' + this.spots.length + ', kuumennuksia ' + this.heats,
        slag || cold ? 'Kuonaa ' + slag + ', kylmiä kohtia ' + cold : 'Puhdas sauma' + (this.best >= 3 ? ', paras sarja x' + this.best : '')];
      sfx('whoosh');
      endPh(this, score, notes);
    },
    drawSpot(s) {
      const L = this.L, cs = L.cs, px = L.gx + s.x * cs, py = L.gy + s.y * cs;
      if (s.bond >= 1) {
        R(px, py, cs, cs, mcol(F.h, 0.96));
        R(px + (cs >> 1), py, 1, cs, s.cold ? 'rgba(110,150,255,0.75)' : mcol(F.h, 0.76));
        if (s.slag) R(px + (cs >> 1) - 1, py + (cs >> 1) - 1, 2, 2, '#2a221c');
      } else {
        R(px, py, cs, cs, mcol(F.h, 0.84));
        const gap = Math.max(1, Math.round(cs * 0.45 * (1 - s.bond)));
        const gx = px + ((cs - gap) >> 1);
        R(gx, py, gap, cs, '#140c08');
        if (s.flux > 0) {
          if (F.h > Math.min(0.5, this.wMin())) {
            const hh = Math.max(1, Math.round(cs * s.flux));
            R(gx, py + cs - hh, gap, hh, 'rgba(255,236,170,' + (0.5 + 0.3 * Math.sin(num(F.t, 0) * 9 + s.y)).toFixed(2) + ')');
          } else {
            for (let k = 0; k < Math.ceil(cs * s.flux); k += 2) R(gx, py + cs - 1 - k, gap, 1, '#efe8d4');
          }
        }
        if (s.slag) R(gx, py + (cs >> 1), gap, 1, '#3a2c20');
        if (s.cold) R(px, py, cs, 1, 'rgba(110,150,255,0.8)');
        if (Math.sin(num(F.t, 0) * 6 + s.y * 0.8) > 0.1) outline(px - 1, py - 1, cs + 2, cs + 2, s.flux >= 1 ? 'rgba(255,214,120,0.75)' : 'rgba(255,110,70,0.8)');
      }
      if (s.fl > 0) R(px - 1, py - 1, cs + 2, cs + 2, 'rgba(255,250,225,' + ((s.fl / 0.35) * 0.85).toFixed(2) + ')');
    },
    draw() {
      if (!this.L) return;
      const M = this.M, wt = this.wT(), wm = this.wMin();
      gauge({ mark: { v: wt, color: '#fff6c8' } });
      // hitsauskaista mittariin
      R(GA.sx, gyv(M.burn), GA.sw, Math.max(1, gyv(wm) - gyv(M.burn)), 'rgba(255,255,230,0.22)');
      R(GA.sx - 4, gyv(wm), GA.sw + 8, 1, '#ffe08a');
      const L = this.L, cs = L.cs, si = L.si, A = anvilFace();
      R(L.gx + 2, A.y, L.pw - 4, 2, 'rgba(0,0,0,0.35)');
      const glowLo = Math.min(0.45, M.lo);
      if (F.h > glowLo) R(L.gx + 2, A.y, L.pw - 4, 1, 'rgba(255,120,40,' + clamp((F.h - glowLo) * 0.8, 0, 0.35).toFixed(2) + ')');
      for (let y = 0; y < si.H; y++) for (let x = 0; x < si.W; x++) {
        if (!si.has(x, y) || this.isSeam[x + ',' + y]) continue;
        const shade = !si.has(x, y - 1) ? 1.12 : !si.has(x, y + 1) ? 0.66 : 0.92 - 0.1 * hash2(x, y);
        R(L.gx + x * cs, L.gy + y * cs, cs, cs, mcol(F.h, shade));
      }
      for (const s of this.spots) this.drawSpot(s);
      // kursori
      const mx = S.input.x, my = S.input.y;
      if (F.uiOn && inArea()) {
        const n = this.nearest(mx, my, cs * 1.1 + 5);
        if (n) outline(L.gx + n.s.x * cs - 2, L.gy + n.s.y * cs - 2, cs + 4, cs + 4, '#fff6c8');
        if (this.tool === 'flux') {
          R(mx - 3, my - 10, 7, 3, '#8a6a40'); R(mx - 2, my - 9, 5, 1, '#f4f0e0'); R(mx + 4, my - 12, 6, 1, '#6a4a2a');
          R(mx, my - 5, 1, 1, '#ffffff'); R(mx - 1, my - 2, 1, 1, '#e8e0c0');
        } else crosshair(mx, my, '#ffd27a');
      }
      // ylärivin viesti
      const t = num(F.t, 0);
      if (this.endT >= 0) txt('Sauma valmis!', 258, 48, { align: 'center', scale: 2, color: '#9fe07a' });
      else if (F.h >= wm) {
        const left = (F.h - wm) / Math.max(1e-4, this.coolRate());
        const c = left < 1.2 ? (Math.sin(t * 14) > 0 ? '#ff6a4a' : '#ffd27a') : '#fff6c8';
        txt('Hitsausaikaa ' + left.toFixed(1) + ' s', 258, 48, { align: 'center', scale: 2, color: c });
      } else if (this.heats === 0) txt(this.fluxDone ? 'Kuumenna hitsauslämpöön (R)' : 'Juoksuta sauma, sitten ahjoon (R)', 258, 52, { align: 'center', color: '#ffd27a' });
      else if (Math.sin(t * 8) > -0.2) txt('Alle hitsausrajan! Ahjoon (R)', 258, 48, { align: 'center', scale: 2, color: '#8ab4ff' });

      rightPanel('Takohitsaus');
      const n = this.spots.length, d = this.done();
      label('Sauma', 64); txt(d + ' / ' + n, 622, 64, { align: 'right' });
      S.bar(480, 74, 142, 5, n ? d / n : 0, '#9fe07a');
      const ff = this.fluxFrac();
      label('Juoksute', 86); txt(pct(ff), 622, 86, { align: 'right', color: '#efe8d4' });
      S.bar(480, 96, 142, 5, ff, '#efe8d4');
      label('Hitsausaika', 108);
      const fr = clamp((F.h - wm) / Math.max(0.01, wt + 0.02 - wm), 0, 1);
      S.bar(480, 118, 142, 6, fr, fr > 0.35 ? '#fff6c8' : '#ff9a3a');
      const st = F.h > M.burn ? ['Palaa!', '#ff4a3a'] : F.h >= wt - 0.025 ? ['Hitsauslämpö!', '#fff6c8'] : F.h >= wm ? ['Hitsattavissa', '#9fe07a'] : ['Alle hitsausrajan', '#8ab4ff'];
      txt(st[0], 480, 128, { color: st[1] });
      let slag = 0, cold = 0;
      for (const s of this.spots) { if (s.slag) slag++; if (s.cold) cold++; }
      txt('Kuonaa ' + slag + '  Kylmiä ' + cold, 480, 142, { color: slag || cold ? '#ff9a6a' : '#8a7a60' });
      if (this.last && this.lastT < 1.2) txt(this.last.t, 551, 158, { align: 'center', scale: 2, color: this.last.c });
      if (btn('w_flux', 478, 184, 146, 15, '1 Juoksute', { small: true, active: this.tool === 'flux' })) this.setTool('flux');
      if (btn('w_ham', 478, 201, 146, 15, '2 Vasara', { small: true, active: this.tool === 'hammer' })) this.setTool('hammer');
      txt('Kuumennuksia: ' + this.heats + (this.best >= 2 ? '  Sarja x' + this.best : ''), 480, 226, { color: '#8a7a60' });
      if (btn('w_heat', 480, 248, 142, 20, 'Ahjoon (R)', { enabled: this.endT < 0 })) reheat();
      if (btn('w_done', 480, 272, 142, 22, 'Valmis (Enter)', { enabled: this.endT < 0 })) this.finish();
    },
  };

  // =====================================================================
  // 2. TAIVUTUS JA KERROSTUS
  // =====================================================================
  const FOLD_L = 196, FOLD_T = 14;
  const FOLD_HELP = {
    bend: ['Taivuta tanko kaksinkerroin: vedä oikeasta päästä hiiri pohjassa katkoviivan kaarta pitkin vasemmalle, tasaisesti. Kylmänä taivutettu kerros ei pidä.',
      'Hiiri pohjassa: taivuta | R: ahjoon | Esc: luovu'],
    weld: ['Hitsaa kerrokset: lyö kun merkki osuu lyöntikohtaan. Vain kuuma metalli hitsautuu; liian monta kylmää kierrosta ja kerrokset irtoavat.',
      'Klikkaus/välilyönti: lyö tahdissa | R: ahjoon | Esc: luovu'],
    draw: ['Venytä nippu tangoksi: lyö paksuja kohtia vihreän katkoviivan korkeudelle. Lyönti ohentaa myös naapureita, älä ohenna liikaa.',
      'Klikkaus/välilyönti: lyö kohtaa | R: ahjoon | Enter: venytys valmis | Esc: luovu'],
    choose: ['Jokainen kierros tuplaa kerrokset ja kaunistaa kuviota, mutta vie aikaa ja lämpöä. Lopettaa voi 2 kierroksen jälkeen, enintään 4.',
      'Välilyönti: uusi kierros | Enter: valmis | R: ahjoon | Esc: luovu'],
  };
  // Kerrostettu tanko aaltoilevin raidoin (damaskokuvio). x,y = vasen yläkulma.
  function drawLayers(x, y, w, h, layers, seed, heat, amp) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    if (w <= 0 || h <= 0) return;
    const Ln = Math.max(1, layers | 0);
    const light = mcol(heat, 1.08), dark = mcol(heat, 0.7);
    if (Ln <= 1) R(x, y, w, h, light);
    else {
      const band = h / Ln;
      for (let i = 0; i < w; i += 2) {
        const u = x + i, cw = Math.min(2, x + w - u);
        const sh = (Math.sin(u * 0.075 + seed) * 0.6 + Math.sin(u * 0.031 + seed * 1.7) * 0.4) * amp;
        let start = 0, col = -1;
        for (let r = 0; r <= h; r++) {
          let c = -1;
          if (r < h) { const k = Math.floor((r + 0.5 - sh) / band); c = ((k % 2) + 2) % 2; }
          if (c !== col) {
            if (col >= 0 && r > start) R(u, y + start, cw, r - start, col ? dark : light);
            start = r; col = c;
          }
        }
      }
    }
    R(x, y, w, 1, mcol(heat, 1.25));
    R(x, y + h - 1, w, 1, mcol(heat, 0.5));
  }
  const FOLD = {
    key: 'fold', label: 'Kerrostus', short: 'Taitto', station: 'anvil', needsHeat: true, allowHot: true,
    get help() { return FOLD_HELP[this.step] || FOLD_HELP.bend; },
    reheatTip: 'Kuumenna takomisikkunaan (valkoiset merkit) ja jatka kerrostusta alasimella.',
    enter() {
      this.ended = false; this.endT = -1;
      this.M = matInfo();
      const A = anvilFace();
      this.cx = Math.round(clamp(A.x + A.w / 2 - 4, AREA.x + 104, AREA.x + AREA.w - 104));
      this.base = A.y;
      this.layers = 1; this.cycles = []; this.minC = 2; this.maxC = 4;
      this.seed = rnd(0, TAU);
      this.last = null; this.lastT = 9;
      this.startBend();
    },
    amp() { return 1.2 + Math.log2(Math.max(1, this.layers)) * 0.5; },
    startBend() {
      this.step = 'bend';
      this.ang = 0; this.grab = false; this.devSum = 0; this.devW = 0; this.fastW = 0; this.coldW = 0; this.slips = 0;
      this.cur = { bend: 0, weld: 0, draw: 0, heat: 1, coldB: 0 };
    },
    onReheat() {
      this.grab = false;
      if (this.step === 'weld' && this.beats) {
        // jäljellä olevat iskut alkavat alusta kun palataan
        let k = 0;
        for (const b of this.beats) if (!b.done) { b.t = this.rT + 1.1 + k * 0.45; k++; }
      }
    },
    update(dt) {
      if (this.ended) return;
      this.lastT += dt;
      cool(dt, 0.5);
      if (this.endT >= 0) { this.endT -= dt; if (this.endT < 0) this.finish(); return; }
      if (this.step === 'bend') this.updBend(dt);
      else if (this.step === 'weld') this.updWeld(dt);
      else if (this.step === 'draw') this.updDraw(dt);
      else if (this.step === 'choose') {
        if (key('Space')) this.startBend();
        else if (enterKey()) this.finish();
      }
    },
    pivot() { return { x: this.cx, y: this.base - FOLD_T }; },
    updBend(dt) {
      const R0 = FOLD_L / 2, P = this.pivot();
      const mx = S.input.x, my = S.input.y;
      const tip = { x: P.x + Math.cos(this.ang) * R0, y: P.y - Math.sin(this.ang) * R0 };
      if (!this.grab) {
        if (clicked() && inArea()) {
          if (Math.hypot(mx - tip.x, my - tip.y) <= 24) { this.grab = true; sfx('pickup', { vol: 0.6 }); }
          else floatT('Tartu tangon päähän', mx, my - 12, '#ffd27a');
        }
        return;
      }
      if (!held()) { this.grab = false; return; }
      const dx = mx - P.x, dy = P.y - my;
      let a = Math.atan2(dy, dx);
      if (a < 0) a = dx < 0 ? Math.PI : 0;
      const dev = Math.abs(Math.hypot(dx, dy) - R0) / R0;
      if (dev > 0.5) {
        this.grab = false; this.slips++;
        floatT('Ote lipsui!', mx, my - 12, '#ff9a4a'); sfx('hammerMiss');
        return;
      }
      if (a > this.ang) {
        const da = Math.min(Math.PI, a) - this.ang;
        this.devSum += dev * da; this.devW += da;
        if (dt > 0 && da / dt > 6) this.fastW += da;
        if (F.h < this.M.lo) this.coldW += da * (F.h < this.M.lo - 0.08 ? 1 : 0.5);
        this.ang = Math.min(Math.PI, a);
        if (F.h > 0.45 && Math.random() < da * 8) spawn({ x: P.x + rnd(-2, 2), y: P.y + rnd(0, 4), vx: rnd(-30, 30), vy: rnd(-50, -10), life: 0.3, color: pick(SPARKS), size: 1, gravity: 200 });
      }
      if (this.ang >= Math.PI * 0.94) this.bendDone();
    },
    bendDone() {
      this.ang = Math.PI; this.grab = false;
      const acc = this.devW > 0 ? clamp(1 - this.devSum / this.devW / 0.28, 0, 1) : 0.5;
      const smooth = clamp(1 - (this.fastW / Math.PI) * 0.6 - this.slips * 0.1, 0, 1);
      const coldF = clamp(this.coldW / Math.PI, 0, 1);
      this.cur.bend = clamp((0.7 * acc + 0.3 * smooth) * (1 - 0.4 * coldF), 0, 1);
      this.cur.coldB = coldF;
      sfx('clang'); shake(3);
      burst(this.cx, this.base - FOLD_T * 2, F.h > 0.45 ? 16 : 6, { colors: SPARKS, speed: 120, life: 0.45 });
      const good = this.cur.bend >= 0.8;
      floatT(good ? 'Siisti taitos!' : 'Taitettu', this.cx - FOLD_L / 4, this.base - 50, good ? '#ffe08a' : '#ffd27a');
      setLast(this, good ? 'Siisti!' : 'Taitettu', good ? '#ffe08a' : '#ffd27a');
      this.startWeld();
    },
    startWeld() {
      this.step = 'weld';
      const nb = this.cycles.length < 2 ? 4 : 5;
      this.beats = [];
      for (let i = 0; i < nb; i++) this.beats.push({ t: 1.1 + i * 0.45, done: false, q: 0, g: '', ft: 0 });
      this.rT = 0; this.wq = []; this.wh = []; this.offBeat = 0; this.squash = 0;
    },
    stackX() { const R0 = FOLD_L / 2; return lerp(this.cx - R0, this.cx - R0 / 2, clamp(this.rT / 0.4, 0, 1)); },
    stackT() { return lerp(2 * FOLD_T, 1.7 * FOLD_T, this.squash); },
    updWeld(dt) {
      this.rT += dt;
      for (const b of this.beats) if (b.done) b.ft += dt;
      const hvv = uv('hammer'), pw = 0.04 * hvv, gw = 0.09 * hvv;
      const sx = this.stackX() + FOLD_L / 4, sy = this.base - this.stackT();
      if ((clicked() && inArea()) || key('Space')) {
        let b = null, be = 1e9;
        for (const x of this.beats) if (!x.done) { const e = Math.abs(this.rT - x.t); if (e < be) { be = e; b = x; } }
        if (b && be <= 0.24) {
          b.done = true;
          const hf = heatFactor(F.h, this.M);
          const q = be <= pw ? 1 : be <= gw ? 0.75 : 0.3;
          b.q = q * hf; b.g = q >= 1 ? 'p' : q >= 0.75 ? 'g' : 'o';
          this.wq.push(b.q); this.wh.push(hf);
          this.squash = Math.min(1, this.squash + 1 / this.beats.length);
          F.h = Math.max(0, F.h - 0.004);
          const hot = F.h > 0.45;
          if (q >= 1) { sfx('hammerPerfect'); shake(3); if (hot) burst(sx, sy, 20, { colors: SPARKS, speed: 160, life: 0.55 }); }
          else if (q >= 0.75) { sfx('hammer'); shake(2); if (hot) burst(sx, sy, 10, { colors: SPARKS, speed: 120, life: 0.45 }); }
          else { sfx('hammerMiss'); shake(1); }
          if (hf < 1) floatT(hf < 0.5 ? 'Kylmä - ei hitsaudu!' : 'Viileä', sx, sy - 24, '#8ab4ff');
          else floatT(q >= 1 ? 'Täydellinen!' : q >= 0.75 ? 'Hyvä' : 'Epätahdissa', sx, sy - 14, q >= 1 ? '#ffe08a' : q >= 0.75 ? '#9fe07a' : '#ff9a4a');
        } else {
          this.offBeat++;
          sfx('hammerMiss', { vol: 0.6 });
          floatT('Ei tahdissa', sx, sy - 14, '#ff9a4a');
        }
      }
      for (const x of this.beats) {
        if (!x.done && this.rT - x.t > 0.24) {
          x.done = true; x.q = 0; x.g = 'm';
          this.wq.push(0); this.wh.push(heatFactor(F.h, this.M));
          floatT('Ohi!', sx, sy - 14, '#ff6a5a');
        }
      }
      if (this.beats.every((x) => x.done)) this.weldDone();
    },
    weldDone() {
      this.cur.weld = clamp(avg(this.wq) - Math.min(0.3, this.offBeat * 0.06), 0, 1);
      this.cur.heat = this.wh.length ? avg(this.wh) : 1;
      const good = this.cur.weld >= 0.75 && this.cur.heat >= 0.9;
      floatT(good ? 'Kerrokset hitsautuivat!' : this.cur.heat < 0.75 ? 'Kylmä hitsaus...' : 'Hitsattu', this.cx, this.base - 56, good ? '#9fe07a' : '#ffd27a');
      setLast(this, good ? 'Hitsattu!' : 'Heikko', good ? '#9fe07a' : '#ffd27a');
      this.startDraw();
    },
    startDraw() {
      this.step = 'draw';
      const n = 6, t0 = this.stackT();
      this.segs = [];
      for (let i = 0; i < n; i++) this.segs.push({ t: t0 + rnd(-1.5, 1.5), fl: 0 });
      this.segArea = (FOLD_L * FOLD_T) / n;
      this.dHits = 0; this.dOver = 0; this.drawEnd = -1;
    },
    segGeo() {
      const lens = this.segs.map((s) => this.segArea / Math.max(4, s.t));
      const total = lens.reduce((a, b) => a + b, 0);
      let x = this.cx - total / 2;
      return this.segs.map((s, i) => { const g = { x, w: lens[i], t: s.t, i }; x += lens[i]; return g; });
    },
    updDraw(dt) {
      for (const s of this.segs) s.fl = Math.max(0, s.fl - dt);
      if (this.drawEnd >= 0) { this.drawEnd -= dt; if (this.drawEnd < 0) this.drawDone(); return; }
      if (enterKey()) { this.drawDone(); return; }
      if (!((clicked() && inArea()) || key('Space'))) return;
      const mx = S.input.x, my = S.input.y;
      const G = this.segGeo();
      let g = null, bd = 10;
      for (const q of G) {
        const d = mx < q.x ? q.x - mx : mx > q.x + q.w ? mx - q.x - q.w : 0;
        if (d < bd || (d === 0 && bd > 0)) { bd = d; g = q; }
      }
      if (!g || my < this.base - g.t - 16 || my > this.base + 8) {
        sfx('hammerMiss', { vol: 0.5 }); floatT('Ohi', mx, my - 10, '#ff9a4a');
        return;
      }
      this.hitSeg(g.i, mx);
    },
    hitSeg(i, x) {
      const hf = heatFactor(F.h, this.M);
      const s = this.segs[i], before = s.t, minT = FOLD_T - 6;
      s.t = Math.max(minT, s.t - 4.4 * hf);
      for (const j of [i - 1, i + 1]) if (this.segs[j]) this.segs[j].t = Math.max(minT, this.segs[j].t - 1.3 * hf);
      s.fl = 0.25;
      this.dHits++;
      F.h = Math.max(0, F.h - 0.003);
      const y = this.base - s.t;
      if (s.t < FOLD_T - 2.5 && before >= FOLD_T - 2.5) { this.dOver++; floatT('Liian ohut!', x, y - 18, '#ff6a4a'); }
      else if (hf < 1) floatT('Kylmä - ei veny', x, y - 18, '#8ab4ff');
      sfx('hammer', { pitch: rnd(0.9, 1.1) }); shake(hf >= 1 ? 2 : 1);
      if (F.h > 0.45) burst(x, y, 8, { colors: SPARKS, speed: 110, life: 0.4 });
      if (this.segs.every((q) => Math.abs(q.t - FOLD_T) <= 2.2)) {
        this.drawEnd = 0.45;
        floatT('Tasainen tanko!', this.cx, this.base - 40, '#9fe07a');
        sfx('pickup');
      }
    },
    drawDone() {
      const dev = avg(this.segs.map((s) => Math.abs(s.t - FOLD_T)));
      this.cur.draw = clamp(1 - dev / 6 - Math.min(0.3, this.dOver * 0.06), 0, 1);
      this.cycleDone();
    },
    cycleDone() {
      this.layers *= 2;
      const c = this.cur;
      c.cold = c.heat < 0.75 || c.coldB > 0.6;
      c.q = 0.3 * c.bend + 0.4 * c.weld + 0.3 * c.draw;
      this.cycles.push(c);
      floatT(this.layers + ' kerrosta!', this.cx, this.base - 60, '#ffe08a');
      sfx('pickup');
      for (let i = 0; i < 12; i++) spawn({ x: this.cx + rnd(-FOLD_L / 2, FOLD_L / 2), y: this.base - rnd(2, FOLD_T), vx: 0, vy: rnd(-25, -8), life: 0.6, color: pick(['#fff6c8', '#ffffff']), size: 1 });
      if (c.cold) floatT('Kylmä kierros - kerrokset heikkoja', this.cx, this.base - 74, '#8ab4ff');
      if (this.cycles.length >= this.maxC) { this.step = 'choose'; this.endT = 0.8; }
      else if (this.cycles.length >= this.minC) this.step = 'choose';
      else this.startBend();
    },
    finish() {
      if (this.ended) return;
      const n = this.cycles.length;
      if (!n) { endPh(this, 20, ['Kerrostus jäi kesken']); return; }
      const mean = avg(this.cycles.map((c) => c.q));
      const bonus = n >= 4 ? 13 : n >= 3 ? 8 : 0;
      const coldN = this.cycles.filter((c) => c.cold).length;
      const veryCold = this.cycles.some((c) => c.heat < 0.45);
      let score = mean * 90 + bonus;
      if (coldN >= 2 || veryCold) { addFlaw('Kerrokset irtoavat', 300, 110); score -= 10; }
      const notes = ['Kerroksia ' + this.layers + ' (' + n + ' kierrosta)',
        'Taivutus ' + pct(avg(this.cycles.map((c) => c.bend))) + ', hitsaus ' + pct(avg(this.cycles.map((c) => c.weld))) + ', venytys ' + pct(avg(this.cycles.map((c) => c.draw)))];
      sfx('whoosh');
      endPh(this, score, notes);
    },
    drawBend() {
      const R0 = FOLD_L / 2, T = FOLD_T, P = this.pivot(), hh = F.h, Ln = this.layers;
      R(P.x - R0 + 2, this.base, FOLD_L - 4, 2, 'rgba(0,0,0,0.35)');
      drawLayers(P.x - R0, P.y, R0, T, Ln, this.seed, hh, this.amp());
      const a = this.ang, dx = Math.cos(a), dy = -Math.sin(a), nx = Math.sin(a), ny = Math.cos(a);
      const light = mcol(hh, 1.05), dark = mcol(hh, 0.7);
      for (let t = 0; t < R0; t += 1.5) {
        for (let s = 0; s < T; s += 1.5) {
          const k = Math.floor((s * Ln) / T) % 2;
          R(P.x + dx * t + nx * s, P.y + dy * t + ny * s, 2, 2, k ? dark : light);
        }
      }
      // ohjauskaari
      for (let g = this.ang + 0.04; g <= Math.PI; g += 0.05) R(P.x + Math.cos(g) * R0, P.y - Math.sin(g) * R0, 1, 1, 'rgba(255,214,122,0.85)');
      const tip = { x: P.x + dx * R0, y: P.y + dy * R0 };
      if (!this.grab && F.uiOn) {
        ringPx(tip.x, tip.y, 8 + Math.sin(num(F.t, 0) * 6) * 1.5, '#ffe08a', 1);
        if (this.ang < 0.1) txt('Tartu tästä', tip.x, tip.y + 12, { align: 'center', color: '#ffe08a' });
      } else if (this.grab) ringPx(tip.x, tip.y, 6, '#9fe07a', 1);
      // taivutuksen eteneminen
      txt(Math.round((this.ang / Math.PI) * 100) + '%', P.x, P.y - R0 - 14, { align: 'center', color: '#c8b08a' });
    },
    drawWeldStep() {
      const x = this.stackX(), t = this.stackT(), w = FOLD_L / 2;
      R(x + 2, this.base, w - 4, 2, 'rgba(0,0,0,0.35)');
      drawLayers(x, this.base - t, w, t, this.layers * 2, this.seed, F.h, this.amp());
      const seamA = 1 - this.squash;
      if (seamA > 0.05) R(x + 1, this.base - Math.round(t / 2), w - 2, 1, 'rgba(20,10,6,' + (0.8 * seamA).toFixed(2) + ')');
      // rytmirata
      const TX = 96, TW = 330, TY = 74, HX = TX + 30;
      S.panel(TX - 6, TY - 10, TW + 12, 32, 'dark');
      R(TX, TY + 6, TW, 1, '#3a2a20');
      R(HX - 1, TY - 5, 3, 22, '#ffd27a');
      ringPx(HX, TY + 6, 7, 'rgba(255,214,122,0.6)', 1);
      const COL = { '': '#e8dcc8', p: '#ffe08a', g: '#9fe07a', o: '#ff9a4a', m: '#ff5a4a' };
      for (const b of this.beats) {
        const bx = HX + (b.t - this.rT) * 200;
        if (!b.done) {
          if (bx < TX - 2 || bx > TX + TW) continue;
          const c = COL[''];
          R(bx - 1, TY + 1, 3, 11, c); R(bx - 3, TY + 4, 7, 5, c); R(bx - 2, TY + 3, 5, 7, c);
        } else if (b.ft < 0.4) {
          ringPx(HX, TY + 6, 7 + b.ft * 30, COL[b.g] || '#ffffff', 1);
        }
      }
      txt('Lyö', HX, TY + 14, { align: 'center', color: '#ffd27a' });
    },
    drawSegs() {
      if (this.step === 'draw') {
        const G = this.segGeo(), mx = S.input.x;
        const total = G.reduce((a, g) => a + g.w, 0);
        R(G[0].x + 2, this.base, total - 4, 2, 'rgba(0,0,0,0.35)');
        for (const g of G) {
          drawLayers(g.x, this.base - g.t, g.w + 1, g.t, this.layers * 2, this.seed, F.h, this.amp());
          const s = this.segs[g.i];
          if (s.fl > 0) R(g.x, this.base - g.t, g.w, g.t, 'rgba(255,240,200,' + (s.fl * 2.4).toFixed(2) + ')');
          const ok = Math.abs(s.t - FOLD_T) <= 2.2;
          for (let k = 0; k < g.w; k += 3) R(g.x + k, this.base - FOLD_T, 1, 1, ok ? 'rgba(159,224,122,0.95)' : 'rgba(159,224,122,0.6)');
          if (s.t < FOLD_T - 2.5) R(g.x, this.base + 3, g.w, 1, '#ff5a4a');
          else if (!ok) R(g.x + 2, this.base - g.t - 4, Math.max(1, g.w - 4), 1, 'rgba(255,214,122,0.7)');
          if (F.uiOn && mx >= g.x && mx < g.x + g.w && inArea()) outline(g.x, this.base - g.t - 1, g.w, g.t + 2, '#fff6c8');
        }
      } else {
        R(this.cx - FOLD_L / 2 + 2, this.base, FOLD_L - 4, 2, 'rgba(0,0,0,0.35)');
        drawLayers(this.cx - FOLD_L / 2, this.base - FOLD_T, FOLD_L, FOLD_T, this.layers, this.seed, F.h, this.amp());
      }
    },
    draw() {
      if (!this.M) return;
      gauge({});
      if (this.step === 'bend') this.drawBend();
      else if (this.step === 'weld') this.drawWeldStep();
      else this.drawSegs();
      if (this.step === 'draw' && F.uiOn && inArea()) crosshair(S.input.x, S.input.y, '#ffd27a');
      if (this.step === 'choose' && this.endT < 0) txt('Uusi kierros (välilyönti) vai valmis (Enter)?', 258, 120, { align: 'center', color: '#ffe8b0' });
      heatWarn(this.M, this.step === 'weld' ? 106 : 48);

      rightPanel('Kerrostus');
      const inCycle = !(this.step === 'choose');
      label('Kierros', 64);
      txt(Math.min(this.maxC, this.cycles.length + (inCycle ? 1 : 0)) + ' (' + this.minC + '-' + this.maxC + ')', 622, 64, { align: 'right' });
      const order = ['bend', 'weld', 'draw'], names = ['1 Taivuta', '2 Hitsaa', '3 Venytä'];
      const idx = order.indexOf(this.step);
      names.forEach((nm, i) => {
        const done = !inCycle || idx > i, curr = idx === i;
        txt((done ? '+ ' : curr ? '> ' : '  ') + nm, 480, 76 + i * 10, { color: curr ? '#ffe08a' : done ? '#9fe07a' : '#7a6a5a' });
      });
      const shown = this.layers * (inCycle && this.step !== 'bend' ? 2 : 1);
      label('Kerroksia', 112);
      txt(String(shown), 622, 108, { align: 'right', scale: 2, color: '#ffe08a' });
      R(479, 125, 144, 30, '#0c0806');
      drawLayers(480, 126, 142, 28, shown, this.seed, 0, this.amp() * 2);
      const hs = heatTxt(F.h, this.M);
      label('Metalli', 162); txt(hs[0], 622, 162, { align: 'right', color: hs[1] });
      if (this.cycles.length) txt('Kierrosten laatu ' + pct(avg(this.cycles.map((c) => c.q))), 480, 174, { color: '#c8b08a' });
      if (this.last && this.lastT < 1.2) txt(this.last.t, 551, 190, { align: 'center', scale: 2, color: this.last.c });
      if (this.step === 'choose' && this.endT < 0) {
        if (btn('fo_more', 480, 224, 142, 20, 'Uusi kierros', { enabled: this.cycles.length < this.maxC })) this.startBend();
        if (btn('fo_done', 480, 272, 142, 22, 'Valmis (Enter)')) this.finish();
      }
      if (this.step === 'draw' && btn('fo_drawn', 480, 272, 142, 22, 'Venytetty (Enter)', { enabled: this.drawEnd < 0 })) this.drawDone();
      if (btn('fo_heat', 480, 248, 142, 20, 'Ahjoon (R)', { enabled: this.endT < 0 })) reheat();
    },
  };

  // =====================================================================
  // 3. KUPUNTAONTA
  // =====================================================================
  const DISH_R = 100, DISH_C = 4, THIN = 3.4, TEAR = 5.2;
  function devColor(dev) {
    if (dev > 0.06) {
      const a = clamp((dev - 0.06) / 0.25, 0, 1);
      return 'rgb(' + Math.round(150 + 100 * a) + ',' + Math.round(90 - 50 * a) + ',' + Math.round(70 - 40 * a) + ')';
    }
    if (dev < -0.06) {
      const a = clamp((-dev - 0.06) / 0.35, 0, 1);
      return 'rgb(' + Math.round(80 - 40 * a) + ',' + Math.round(110 - 30 * a) + ',' + Math.round(150 + 90 * a) + ')';
    }
    return 'rgb(104,146,96)';
  }
  const DISH = {
    key: 'dish', label: 'Kupuntaonta', short: 'Kupu', station: 'anvil', needsHeat: true,
    help: ['Lyö levyä spiraalina reunalta keskelle (seuraa merkkiä). Lyönti syventää kohtaa ja sen sisäpuolta. Vertaa profiilia tavoitteeseen. Samaan kohtaan lyöminen ohentaa.',
      'Klikkaus/välilyönti: lyö | V: poikkeamakartta | R: ahjoon | Enter: valmis | Esc: luovu'],
    reheatTip: 'Kuumenna levy takomisikkunaan ja jatka kupuntaontaa.',
    enter() {
      this.ended = false;
      this.M = matInfo();
      this.cx = 258; this.cy = 168;
      const N = Math.ceil((2 * DISH_R) / DISH_C);
      this.N = N;
      this.D = new Float32Array(N * N); this.Th = new Float32Array(N * N);
      this.rr = new Float32Array(N * N); this.PX = new Float32Array(N * N); this.PY = new Float32Array(N * N);
      this.inside = new Uint8Array(N * N); this.idx = [];
      for (let j = 0; j < N; j++) {
        for (let i = 0; i < N; i++) {
          const k = j * N + i;
          const px = this.cx - DISH_R + (i + 0.5) * DISH_C, py = this.cy - DISH_R + (j + 0.5) * DISH_C;
          this.PX[k] = px; this.PY[k] = py;
          const r = Math.hypot(px - this.cx, py - this.cy);
          this.rr[k] = r;
          if (r <= DISH_R) { this.inside[k] = 1; this.idx.push(k); }
        }
      }
      if (F.repair) {
        for (const k of this.idx) { const rn = this.rr[k] / DISH_R; this.D[k] = Math.max(0, 0.85 * (1 - rn * rn) + rnd(-0.1, 0.1)); }
      }
      this.pass = 1; this.newGuide();
      this.B = 0.85 / Math.max(10, this.guide.length);
      this.hits = 0; this.onG = 0; this.combo = 0; this.best = 0; this.dents = [];
      this.view = 0; this.cv = null; this.g2 = null; this.dirty = true; this.cvH = -99; this.cvView = -1;
      this.last = null; this.lastT = 9;
      this.st = this.evaluate();
    },
    // Arkhimedeen spiraali ulkoreunalta sisään tasaisin välein: tasainen lyöntitiheys
    // pinta-alaa kohti tuottaa paraboloidin (tasainen kupu), koska jokainen lyönti painaa
    // myös koko sisäpuolta.
    newGuide() {
      const R0 = 0.9 * DISH_R, rMin = 0.1 * DISH_R, pitch = 26, step = 26;
      let th = rnd(0, TAU), r = R0;
      const pts = [];
      while (r > rMin && pts.length < 80) {
        pts.push({ x: this.cx + Math.cos(th) * r, y: this.cy + Math.sin(th) * r });
        const dth = step / Math.max(r, 14);
        th += dth; r -= (pitch * dth) / TAU;
      }
      pts.push({ x: this.cx, y: this.cy });
      this.guide = pts; this.gi = 0;
    },
    toggleView() { this.view = this.view ? 0 : 1; this.dirty = true; sfx('click', { vol: 0.5 }); },
    onReheat() { this.combo = 0; },
    update(dt) {
      if (this.ended) return;
      this.lastT += dt;
      cool(dt, 0.45);
      for (const d of this.dents) d.t += dt;
      this.dents = this.dents.filter((d) => d.t < 0.35);
      if (key('KeyV')) this.toggleView();
      if (enterKey()) { this.finish(); return; }
      if ((clicked() && inArea()) || key('Space')) this.strike(S.input.x, S.input.y);
    },
    strike(x, y) {
      const rs = Math.hypot(x - this.cx, y - this.cy);
      if (rs > DISH_R - 2) { sfx('hammerMiss', { vol: 0.6 }); floatT('Levyn ulkopuolella', x, y - 10, '#ff9a4a'); return; }
      const hf = heatFactor(F.h, this.M);
      const A = 0.15, sig2 = 16 * 16, ts2 = 7 * 7, B = this.B;
      const thinMul = (hf < 1 ? 1.5 : 1) / Math.sqrt(uv('anvil'));
      const D = this.D, Th = this.Th;
      let thinNew = false, tearNew = false;
      for (const k of this.idx) {
        const ddx = this.PX[k] - x, ddy = this.PY[k] - y, d2 = ddx * ddx + ddy * ddy;
        let add = B * clamp((rs - this.rr[k]) / 10 + 0.5, 0, 1);
        if (d2 < 9 * sig2) add += A * Math.exp(-d2 / sig2);
        D[k] += hf * add;
        if (d2 < 9 * ts2) {
          const before = Th[k];
          Th[k] += thinMul * Math.exp(-d2 / ts2);
          if (before < THIN && Th[k] >= THIN) thinNew = true;
          if (before < TEAR && Th[k] >= TEAR) tearNew = true;
        }
      }
      this.hits++;
      F.h = Math.max(0, F.h - 0.003);
      this.dirty = true;
      // spiraalin seuraaminen
      let hitG = -1;
      for (let g = this.gi; g < Math.min(this.guide.length, this.gi + 3); g++) {
        if (Math.hypot(x - this.guide[g].x, y - this.guide[g].y) <= 13) { hitG = g; break; }
      }
      if (hitG >= 0) {
        this.gi = hitG + 1; this.onG++; this.combo++; this.best = Math.max(this.best, this.combo);
        if (this.gi >= this.guide.length) {
          // yksi täysi kierros tuottaa tavoitesyvyyden; lisäkierros vain jos kupu jäi matalaksi
          const deep = this.evaluate().depth >= 0.9;
          floatT(deep ? 'Kupu valmis! Enter' : 'Kierros ' + this.pass + ' valmis - vielä matala', this.cx, this.cy - DISH_R - 2, '#9fe07a');
          sfx('pickup');
          this.pass++; this.newGuide();
        }
      } else this.combo = 0;
      this.st = this.evaluate();
      this.dents.push({ x, y, t: 0 });
      const hot = F.h > 0.45;
      if (tearNew) {
        floatT('Repeämä!', x, y - 16, '#ff4a3a'); sfx('crack'); shake(5);
        burst(x, y, 12, { colors: ['#d8d8d8', '#888888'], speed: 90, life: 0.5 });
        setLast(this, 'Repeämä!', '#ff4a3a');
      } else if (thinNew) {
        floatT('Ohut kohta!', x, y - 16, '#ff6a4a'); sfx('error'); shake(2);
        setLast(this, 'Ohenee!', '#ff6a4a');
      } else if (hf < 1) {
        sfx('clang'); shake(1);
        floatT('Liian kylmä', x, y - 14, '#8ab4ff');
        setLast(this, 'Kylmä', '#8ab4ff');
      } else {
        sfx('hammer', { pitch: rnd(0.9, 1.1) }); shake(2);
        if (hitG >= 0 && this.combo >= 3) floatT('Spiraali x' + this.combo, x, y - 14, '#ffe08a');
        setLast(this, hitG >= 0 ? 'Hyvä' : 'Lyönti', hitG >= 0 ? '#9fe07a' : '#e8dcc8');
      }
      if (hot) burst(x, y, hitG >= 0 ? 12 : 6, { colors: SPARKS, speed: 120, life: 0.45 });
    },
    profAt(rn) {
      const P = this.st.prof, NB = P.length;
      const f = clamp(rn, 0, 1) * NB - 0.5;
      const b0 = clamp(Math.floor(f), 0, NB - 1), b1 = Math.min(NB - 1, b0 + 1);
      return lerp(P[b0], P[b1], clamp(f - b0, 0, 1));
    },
    evaluate() {
      const NB = 12, sum = new Float32Array(NB), cnt = new Float32Array(NB);
      const D = this.D;
      for (const k of this.idx) { const b = Math.min(NB - 1, Math.floor((this.rr[k] / DISH_R) * NB)); sum[b] += D[k]; cnt[b]++; }
      const prof = [];
      let err = 0;
      for (let b = 0; b < NB; b++) {
        const v = cnt[b] ? sum[b] / cnt[b] : 0;
        prof.push(v);
        const rn = (b + 0.5) / NB;
        err += Math.abs(v - (1 - rn * rn));
      }
      err /= NB;
      this.st = { prof };
      let lump = 0, thin = 0, tear = 0;
      for (const k of this.idx) {
        lump += Math.abs(D[k] - this.profAt(this.rr[k] / DISH_R));
        if (this.Th[k] >= THIN) thin++;
        if (this.Th[k] >= TEAR) tear++;
      }
      lump /= Math.max(1, this.idx.length);
      const profS = clamp(1 - (err - 0.03) / 0.32, 0, 1);
      const lumpS = clamp(1 - (lump - 0.015) / 0.1, 0, 1);
      const pen = Math.min(30, thin * 0.8 + tear * 2);
      const score = clamp(100 * (0.62 * profS + 0.38 * lumpS) + 4 - pen, 0, 100);
      return { prof, err, lump, profS, lumpS, thin, tear, depth: prof[0], score };
    },
    finish() {
      if (this.ended) return;
      const st = (this.st = this.evaluate());
      if (st.thin > 0) addFlaw('Ohut kohta', this.cx, this.cy - 20);
      if (st.lump > 0.07) addFlaw('Kuhmurainen kupu', this.cx, this.cy - 6);
      const notes = ['Muoto ' + pct(st.profS) + ', tasaisuus ' + pct(st.lumpS),
        'Syvyys ' + Math.round(st.depth * 100) + '%, lyöntejä ' + this.hits + (st.thin ? ', ohuita ' + st.thin : '')];
      sfx('whoosh');
      endPh(this, st.score, notes);
    },
    cellColor(k) {
      const D = this.D, N = this.N, dC = D[k];
      if (this.view === 1) { const rn = this.rr[k] / DISH_R; return devColor(dC - (1 - rn * rn)); }
      const i = k % N, j = (k - i) / N;
      const l = i > 0 && this.inside[k - 1] ? D[k - 1] : dC, r = i < N - 1 && this.inside[k + 1] ? D[k + 1] : dC;
      const u = j > 0 && this.inside[k - N] ? D[k - N] : dC, d = j < N - 1 && this.inside[k + N] ? D[k + N] : dC;
      // valo ylävasemmalta: kuopan oikea/alareuna kirkas
      const light = (l - r + (u - d)) * 2;
      let shade = 1.02 - 0.28 * Math.min(1.3, dC) + light;
      const c5 = Math.floor(dC * 5);
      if (c5 !== Math.floor(r * 5) || c5 !== Math.floor(d * 5)) shade -= 0.1;
      return mcol(F.h, clamp(shade, 0.4, 1.3));
    },
    thinColor(k) {
      const t = this.Th[k];
      if (t >= TEAR) return 'rgba(20,8,4,0.85)';
      if (t >= THIN) return 'rgba(255,90,60,0.5)';
      if (t >= THIN * 0.7) return 'rgba(255,214,120,0.28)';
      return null;
    },
    render() {
      const N = this.N, size = N * DISH_C;
      if (!this.cv) {
        try {
          this.cv = document.createElement('canvas');
          this.cv.width = size; this.cv.height = size;
          this.g2 = this.cv.getContext('2d');
        } catch (e) { this.cv = null; this.g2 = null; }
        if (!this.g2) { this.cv = null; return false; }
      }
      const g = this.g2;
      g.clearRect(0, 0, size, size);
      const N2 = this.N;
      for (const k of this.idx) {
        const i = k % N2, j = (k - i) / N2;
        g.fillStyle = this.cellColor(k);
        g.fillRect(i * DISH_C, j * DISH_C, DISH_C, DISH_C);
        const tc = this.thinColor(k);
        if (tc) { g.fillStyle = tc; g.fillRect(i * DISH_C, j * DISH_C, DISH_C, DISH_C); }
      }
      this.dirty = false; this.cvH = Math.round(F.h * 100); this.cvView = this.view;
      return true;
    },
    draw(ctx) {
      if (!this.idx) return;
      const c = ctx || S.ctx;
      gauge({});
      const x0 = this.cx - DISH_R, y0 = this.cy - DISH_R;
      disc(this.cx + 3, this.cy + 5, DISH_R, 'rgba(0,0,0,0.35)');
      const hk = Math.round(F.h * 100);
      let ok = !!this.cv && !this.dirty && Math.abs(hk - this.cvH) < 2 && this.cvView === this.view;
      if (!ok) ok = this.render();
      if (ok && this.cv && c) c.drawImage(this.cv, x0, y0);
      else {
        // varapiirto ilman offscreen-kangasta
        const N = this.N;
        for (const k of this.idx) {
          const i = k % N, j = (k - i) / N;
          R(x0 + i * DISH_C, y0 + j * DISH_C, DISH_C, DISH_C, this.cellColor(k));
          const tc = this.thinColor(k);
          if (tc) R(x0 + i * DISH_C, y0 + j * DISH_C, DISH_C, DISH_C, tc);
        }
      }
      ringPx(this.cx, this.cy, DISH_R, mcol(F.h, 1.25), 1);
      ringPx(this.cx, this.cy, DISH_R + 1, mcol(F.h, 0.5), 1);
      for (const d of this.dents) {
        const a = 1 - d.t / 0.35;
        disc(d.x, d.y, 5, 'rgba(255,244,200,' + (0.7 * a).toFixed(2) + ')');
      }
      // spiraaliohje
      const g = this.guide[this.gi];
      // kupu jo tavoitesyvyydessä: ei houkutella uuteen kierrokseen (ylisyvä keskusta)
      const deepNow = this.st && this.st.depth >= 0.95;
      if (deepNow && F.uiOn) txt('Kupu on syvä - valmis? (Enter)', 258, 58, { align: 'center', color: '#9fe07a' });
      if (g && F.uiOn && !deepNow) {
        for (let k = this.gi + 1; k < Math.min(this.guide.length, this.gi + 6); k++) {
          const p = this.guide[k];
          R(p.x - 1, p.y - 1, 2, 2, 'rgba(255,214,122,' + (0.55 - (k - this.gi) * 0.08).toFixed(2) + ')');
        }
        ringPx(g.x, g.y, 7 + Math.sin(num(F.t, 0) * 6) * 1.5, '#ffe08a', 1);
        R(g.x - 1, g.y - 1, 2, 2, '#ffffff');
      }
      if (F.uiOn && inArea()) crosshair(S.input.x, S.input.y, '#ffd27a');
      heatWarn(this.M, 46);
      if (this.view === 1) {
        txt('Sininen = liian matala', 58, 274, { color: '#8ab4ff' });
        txt('Punainen = liian syvä', 58, 284, { color: '#ff8a6a' });
      }

      rightPanel('Kupuntaonta');
      const st = this.st;
      label('Lyönnit', 64); txt(String(this.hits), 622, 64, { align: 'right' });
      txt('Spiraali ' + this.gi + '/' + this.guide.length + (this.pass > 1 ? '  krs ' + this.pass : ''), 480, 75, { color: '#8a7a60' });
      label('Profiili sivulta', 88);
      const bx = 480, by = 99, bw = 142, bh = 46;
      R(bx - 1, by - 1, bw + 2, bh + 2, '#0c0806'); R(bx, by, bw, bh, '#1a1110');
      const ym = (d) => by + 4 + (clamp(d, 0, 1.4) * (bh - 8)) / 1.4;
      R(bx, ym(0), bw, 1, '#3a2a20');
      for (let px = 0; px < bw; px++) {
        const rn = Math.abs(((px + 0.5) / bw) * 2 - 1);
        const tgt = 1 - rn * rn, cur = this.profAt(rn);
        R(bx + px, ym(tgt), 1, 1, px % 3 === 0 ? '#e8dcc8' : 'rgba(232,220,200,0.3)');
        R(bx + px, ym(cur), 1, 2, '#ff9a3a');
      }
      txt('tavoite', 482, by + bh + 3, { color: '#c8b8a0' });
      txt('nyt', 622, by + bh + 3, { align: 'right', color: '#ff9a3a' });
      label('Syvyys', 162); txt(Math.round(st.depth * 100) + '%', 622, 162, { align: 'right', color: st.depth > 1.12 ? '#ff9a3a' : '#e8dcc8' });
      label('Muoto', 174); S.bar(540, 176, 82, 5, st.profS, '#9fe07a');
      label('Tasaisuus', 186); S.bar(540, 188, 82, 5, st.lumpS, '#8ab4ff');
      label('Arvio', 200); txt(String(Math.round(st.score)), 622, 197, { align: 'right', scale: 2, color: scoreCol(st.score) });
      if (st.thin) txt('Ohuita kohtia ' + st.thin, 480, 214, { color: '#ff6a4a' });
      else if (this.last && this.lastT < 1) txt(this.last.t, 480, 214, { color: this.last.c });
      if (btn('d_view', 480, 226, 142, 18, this.view ? 'Näytä syvyys (V)' : 'Näytä poikkeama (V)', { small: true })) this.toggleView();
      if (btn('d_heat', 480, 248, 142, 20, 'Ahjoon (R)')) reheat();
      if (btn('d_done', 480, 272, 142, 22, 'Valmis (Enter)')) this.finish();
    },
  };

  // =====================================================================
  // 4. NIITTAUS (+ rengaspanssari)
  // =====================================================================
  const RIVET_HELP = {
    plate: ['Klikkaa niittireikää: kuuma niitti asettuu. Lyö kanta kun rengas osuu sisäympyrään: liian aikaisin = vino, liian myöhään = löysä. Niitti jäähtyy nopeasti!',
      'Klikkaus: aseta/lyö | Välilyönti: seuraava niitti/lyö | Enter: valmis | Esc: luovu'],
    mail: ['Pujota rengas neljään naapuriin: klikkaa korostetuista ne neljä, joihin katkoviivarengas osuu. Niittaa kiinni kun rengas osuu sisäympyrään. Pidä tahti!',
      'Klikkaus: valitse rengas/lyö | Välilyönti: lyö | Enter: valmis | Esc: luovu'],
  };
  const RIN = 7, RR0 = 30;
  function timingRing(x, y, rg) {
    const hvv = uv('hammer'), e = rg.t - rg.T;
    const r = e <= 0 ? RIN + (RR0 - RIN) * clamp(-e / rg.T, 0, 1) : Math.max(1, RIN * (1 - e / 0.3));
    const ae = Math.abs(e);
    const rc = ae <= 0.04 * hvv ? '#ffe08a' : ae <= 0.095 * hvv ? '#9fe07a' : '#e8e0d0';
    ringPx(x, y, RIN, 'rgba(255,255,255,0.55)', 1);
    ringPx(x, y, r, rc, 2);
  }
  // ajoitus: e = lyöntihetki - tavoite; null = ei lyöty
  function grade(e) {
    const hvv = uv('hammer'), pw = 0.04 * hvv, gw = 0.095 * hvv;
    if (e == null) return { q: 0, g: 'miss', t: 'Löysä!', c: '#ff5a4a' };
    if (Math.abs(e) <= pw) return { q: 1, g: 'perfect', t: 'Täydellinen!', c: '#ffe08a' };
    if (Math.abs(e) <= gw) return { q: 0.75, g: 'good', t: 'Hyvä', c: '#9fe07a' };
    if (e < 0) return { q: 0.3, g: 'early', t: 'Liian aikaisin', c: '#ff9a4a' };
    return { q: 0.3, g: 'late', t: 'Liian myöhään', c: '#ff9a4a' };
  }
  const RIVET = {
    key: 'rivet', label: 'Niittaus', short: 'Niitit', station: 'anvil', needsHeat: false,
    get help() { return F.itemId === 'mail' ? RIVET_HELP.mail : RIVET_HELP.plate; },
    enter() {
      this.ended = false; this.endT = -1;
      this.M = matInfo();
      this.mail = F.itemId === 'mail';
      this.last = null; this.lastT = 9; this.ring = null; this.gap = 0;
      if (this.mail) this.enterMail(); else this.enterPlate();
    },
    update(dt) {
      if (this.ended) return;
      this.lastT += dt;
      cool(dt, 0.8);
      if (this.endT >= 0) { this.endT -= dt; if (this.endT < 0) this.finish(); return; }
      if (this.mail) this.updMail(dt); else this.updPlate(dt);
    },
    finish() { if (!this.ended) { if (this.mail) this.finishMail(); else this.finishPlate(); } },
    draw(ctx) {
      if (!this.M) return;
      if (this.mail) this.drawMail(ctx); else this.drawPlate(ctx);
    },

    // ---- levyjen niittaus ----
    enterPlate() {
      const base = { helmet: 6, tourneyhelm: 8, hinge: 4 }[F.itemId] || 5;
      const n = F.repair ? Math.max(2, Math.ceil(base / 2)) : base;
      this.nStr = F.itemId === 'hinge' ? 2 : 3;
      const x0 = 96, x1 = 420, y = 168;
      this.holes = [];
      for (let i = 0; i < n; i++) this.holes.push({ x: Math.round(x0 + ((i + 0.5) * (x1 - x0)) / n), y, st: 'empty', heat: 0, q: [], tilt: 0, loose: 0, head: 0, fl: 0, res: 0, isTilt: false, isLoose: false });
      this.cur = -1;
    },
    place(h) {
      h.st = 'placed'; h.heat = 0.88; h.q = []; h.tilt = 0; h.loose = 0; h.head = 0;
      this.cur = this.holes.indexOf(h); this.ring = null; this.gap = 0.35;
      sfx('pickup');
      burst(h.x, h.y, 6, { colors: SPARKS, speed: 50, life: 0.3 });
    },
    updPlate(dt) {
      for (const h of this.holes) {
        if (h.fl > 0) h.fl -= dt;
        // asetettu niitti: 3 hyvin ajoitettua lyöntiä (~3 s) ehtii ennen 0.35-rajaa, viivyttely ei
        if (h.st !== 'empty') h.heat = Math.max(0, h.heat - dt * (h.st === 'placed' ? 0.14 : 0.12));
      }
      const hc = this.cur >= 0 ? this.holes[this.cur] : null;
      if (!hc) {
        if (enterKey()) { this.finish(); return; }
        let target = null;
        if (clicked() && inArea()) {
          const mx = S.input.x, my = S.input.y;
          for (const h of this.holes) {
            if (Math.hypot(mx - h.x, my - h.y) > 12) continue;
            if (h.st === 'empty') target = h;
            else floatT('Jo niitattu', h.x, h.y - 16, '#c8b08a');
            break;
          }
        }
        if (!target && key('Space')) target = this.holes.find((h) => h.st === 'empty') || null;
        if (target) this.place(target);
        return;
      }
      if (hc.heat > 0.4 && Math.random() < dt * 6) spawn({ x: hc.x + rnd(-2, 2), y: hc.y - 3, vx: rnd(-4, 4), vy: rnd(-20, -8), life: 0.5, color: 'rgba(200,200,200,0.4)', size: 1 });
      if (!this.ring) { this.gap -= dt; if (this.gap <= 0) this.ring = { t: 0, T: 0.72 }; return; }
      const rg = this.ring;
      rg.t += dt;
      const gw = 0.095 * uv('hammer');
      if ((clicked() && inArea()) || key('Space')) this.peen(hc, rg.t - rg.T);
      else if (rg.t > rg.T + gw + 0.09) this.peen(hc, null);
    },
    peen(h, e) {
      const G = grade(e);
      let q = G.q;
      if (G.g === 'miss') h.loose += 0.6;
      else if (G.g === 'early') h.tilt += 0.35;
      else if (G.g === 'late') h.loose += 0.35;
      if (e != null && h.heat < 0.35) { h.loose += 0.3; q *= 0.6; floatT('Niitti jäähtyi!', h.x, h.y - 32, '#8ab4ff'); }
      h.q.push(q);
      h.head = Math.min(1, h.head + 1 / this.nStr);
      h.fl = 0.15;
      const hot = h.heat > 0.4;
      if (G.g === 'perfect') { sfx('hammerPerfect'); shake(2); burst(h.x, h.y, hot ? 14 : 5, { colors: hot ? SPARKS : ['#d8d8d8'], speed: 110, life: 0.4 }); }
      else if (G.g === 'good') { sfx('hammer'); shake(2); burst(h.x, h.y, hot ? 8 : 3, { colors: hot ? SPARKS : ['#d8d8d8'], speed: 90, life: 0.35 }); }
      else if (G.g === 'miss') sfx('whoosh', { vol: 0.5 });
      else { sfx('hammerMiss'); shake(1); }
      floatT(G.t, h.x, h.y - 20, G.c);
      setLast(this, G.g === 'early' ? 'Vino!' : G.g === 'late' || G.g === 'miss' ? 'Löysä!' : G.t, G.c);
      this.ring = null; this.gap = 0.22;
      if (h.q.length >= this.nStr) this.rivetDone(h);
    },
    rivetDone(h) {
      h.st = 'done';
      h.isTilt = h.tilt >= 0.6; h.isLoose = h.loose >= 0.6;
      h.res = avg(h.q) * (h.isTilt ? 0.6 : 1) * (h.isLoose ? 0.6 : 1);
      this.cur = -1;
      const bad = h.isTilt || h.isLoose;
      floatT(h.isTilt ? 'Vino niitti' : h.isLoose ? 'Löysä niitti' : h.res >= 0.9 ? 'Kaunis kanta!' : 'Niitattu', h.x, h.y - 30, bad ? '#ff6a4a' : '#9fe07a');
      if (!bad && h.res >= 0.9) burst(h.x, h.y, 10, { colors: ['#fff6c8', '#ffffff'], speed: 70, life: 0.4, gravity: 0 });
      if (this.holes.every((q) => q.st === 'done')) { this.endT = 0.8; floatT('Kaikki niitattu!', 258, 90, '#9fe07a'); }
    },
    finishPlate() {
      const n = Math.max(1, this.holes.length);
      let sum = 0, tilt = 0, loose = 0, done = 0;
      for (const h of this.holes) {
        if (h.st === 'done') { done++; sum += h.res; if (h.isTilt) tilt++; if (h.isLoose) loose++; }
        else loose++;
      }
      const score = (sum / n) * 100 + 5;
      if (loose >= 1) addFlaw('Löysä niitti', 258, 110);
      if (tilt >= 1) addFlaw('Vino niitti', 258, 124);
      sfx('whoosh');
      endPh(this, score, ['Niittejä ' + done + ' / ' + this.holes.length, 'Vinoja ' + tilt + ', löysiä ' + loose]);
    },
    plate(x, y, w, h, shade, heat) {
      R(x, y, w, h, mcol(heat, 0.92 * shade));
      R(x, y, w, 1, mcol(heat, 1.2 * shade));
      R(x, y + 1, w, 1, mcol(heat, 1.05 * shade));
      R(x, y + h - 1, w, 1, mcol(heat, 0.5 * shade));
      for (let i = 0; i < 18; i++) {
        const hx = x + 6 + Math.floor(hash2(i, Math.round(y)) * (w - 14)), hy = y + 4 + Math.floor(hash2(i + 50, Math.round(y)) * (h - 10));
        R(hx, hy, 3, 1, mcol(heat, 0.8 * shade));
      }
    },
    drawRivet(h) {
      const x = h.x, y = h.y;
      if (h.st === 'empty') {
        disc(x, y, 4, '#0e0806');
        R(x - 3, y + 4, 6, 1, mcol(F.h, 1.2));
        if (F.uiOn && this.cur < 0) ringPx(x, y, 8 + Math.sin(num(F.t, 0) * 6 + x) * 1, 'rgba(255,214,122,0.7)', 1);
        return;
      }
      if (h.heat > 0.35) disc(x, y, 9, 'rgba(255,140,50,' + (clamp((h.heat - 0.35) * 0.9, 0, 0.5) * 0.5).toFixed(2) + ')');
      const r = 3 + Math.round(h.head * 3);
      const ox = Math.round(clamp(h.tilt, 0, 1) * 2);
      if (h.loose >= 0.35) ringPx(x, y, r + 1.5, '#0a0604', 1);
      disc(x + ox, y, r, mcol(h.heat, 0.85));
      disc(x + ox - 1, y - 1, Math.max(1, r - 2), mcol(h.heat, 1.1));
      R(x + ox - Math.floor(r / 2), y - Math.floor(r / 2), 2, 1, mcol(h.heat, 1.35));
      if (h.fl > 0) disc(x, y, r + 2, 'rgba(255,250,220,0.7)');
    },
    drawPlate(ctx) {
      const hh = F.h;
      this.plate(70, 112, 376, 74, 0.86, hh);
      this.plate(78, 150, 360, 74, 1, hh);
      R(78, 149, 360, 1, 'rgba(0,0,0,0.45)');
      R(78, 224, 360, 2, 'rgba(0,0,0,0.35)');
      drawItemAt(ctx, 96, 72, { scale: 1, heat: hh });
      for (const h of this.holes) this.drawRivet(h);
      const hc = this.cur >= 0 ? this.holes[this.cur] : null;
      if (hc && this.ring) timingRing(hc.x, hc.y, this.ring);
      if (hc) {
        for (let k = 0; k < this.nStr; k++) {
          const q = hc.q[k];
          R(hc.x - this.nStr * 4 + k * 8 + 1, hc.y + 20, 6, 3, q == null ? '#3a2a20' : q >= 1 ? '#ffe08a' : q >= 0.75 ? '#9fe07a' : '#ff9a4a');
        }
      }
      if (F.uiOn && inArea()) crosshair(S.input.x, S.input.y, '#ffd27a');

      rightPanel(F.itemId === 'hinge' ? 'Saranan niittaus' : 'Niittaus');
      const n = this.holes.length, done = this.holes.filter((h) => h.st === 'done').length;
      label('Niitit', 64); txt(done + ' / ' + n, 622, 64, { align: 'right' });
      S.bar(480, 74, 142, 5, n ? done / n : 0, '#c8a060');
      label('Niitin hehku', 86);
      S.bar(480, 96, 142, 6, hc ? hc.heat : 0, hc ? heatCol(hc.heat) : '#3a2a20');
      R(480 + Math.round(0.35 * 142), 94, 1, 10, '#8ab4ff');
      txt(hc ? (hc.heat >= 0.35 ? 'Kuuma - lyö!' : 'Jäähtynyt!') : 'Klikkaa reikää', 480, 106, { color: hc ? (hc.heat >= 0.35 ? '#ffd27a' : '#8ab4ff') : '#c8b08a' });
      label('Kanta', 120);
      for (let k = 0; k < this.nStr; k++) {
        const q = hc ? hc.q[k] : null;
        R(480 + k * 18, 131, 14, 8, q == null ? '#3a2a20' : q >= 1 ? '#ffe08a' : q >= 0.75 ? '#9fe07a' : '#ff9a4a');
      }
      if (this.last && this.lastT < 1.2) txt(this.last.t, 551, 152, { align: 'center', scale: 2, color: this.last.c });
      let tilt = 0, loose = 0;
      for (const h of this.holes) { if (h.isTilt) tilt++; if (h.isLoose) loose++; }
      txt('Vinoja ' + tilt + '  Löysiä ' + loose, 480, 180, { color: tilt || loose ? '#ff9a6a' : '#8a7a60' });
      txt('Aikaisin = vino', 480, 200, { color: '#8a7a60' });
      txt('Myöhään = löysä', 480, 210, { color: '#8a7a60' });
      if (btn('r_done', 480, 272, 142, 22, 'Valmis (Enter)', { enabled: this.cur < 0 && this.endT < 0 })) this.finish();
    },

    // ---- rengaspanssari: 4-in-1 -punos ----
    enterMail() {
      const n = F.repair ? 5 : 10;
      this.nR = n;
      this.dx = 32; this.dy = 20; this.rad = 14;
      this.mx0 = Math.round(258 - ((n + 1) * this.dx) / 2);
      this.my0 = 170 - 2 * this.dy;
      this.rings = {};
      for (let j = 0; j < 5; j++) {
        if (j === 2) continue;
        const cnt = j % 2 ? n + 1 : n + 2;
        for (let i = 0; i < cnt; i++) this.addRing(i, j, 'old');
      }
      this.addRing(0, 2, 'old');
      this.slot = 1; this.rq = []; this.wrongTotal = 0; this.rivHeat = 0;
      this.startSlot();
    },
    ringPos(i, j) { return { x: this.mx0 + i * this.dx + (j % 2 ? this.dx / 2 : 0), y: this.my0 + j * this.dy }; },
    addRing(i, j, st) { const p = this.ringPos(i, j); this.rings[i + ',' + j] = { i, j, x: p.x, y: p.y, st, fl: 0, bad: 0 }; },
    startSlot() {
      const i = this.slot;
      // uusi rengas rivillä 2 lenkittyy vinonaapureihin riveillä 1 ja 3
      this.need = [[i - 1, 1], [i, 1], [i - 1, 3], [i, 3]].map(([a, b]) => a + ',' + b);
      const dis = [[i, 0], [i, 4], [i - 1, 2], Math.random() < 0.5 ? [i + 1, 1] : [i + 1, 3]];
      if (Math.random() < 0.5) dis.push([i - 2, Math.random() < 0.5 ? 1 : 3]);
      this.cand = this.need.concat(dis.map(([a, b]) => a + ',' + b)).filter((k) => this.rings[k]);
      this.linked = []; this.wrong = 0; this.ring = null; this.gap = 0; this.slotT = 0;
      this.mstate = 'link';
    },
    updMail(dt) {
      this.slotT += dt;
      this.rivHeat = Math.max(0, this.rivHeat - dt * 0.25);
      for (const k in this.rings) { const r = this.rings[k]; if (r.fl > 0) r.fl -= dt; if (r.bad > 0) r.bad -= dt; }
      if (this.mstate === 'link') {
        if (enterKey() && !this.linked.length) { this.finish(); return; }
        if (!(clicked() && inArea())) return;
        const mx = S.input.x, my = S.input.y;
        let hit = null, bd = this.rad + 2;
        for (const k in this.rings) {
          if (k === this.slot + ',2') continue;
          const r = this.rings[k], d = Math.hypot(mx - r.x, my - r.y);
          if (d <= bd) { bd = d; hit = k; }
        }
        if (!hit || this.linked.indexOf(hit) >= 0) return;
        const r = this.rings[hit];
        if (this.need.indexOf(hit) >= 0) {
          this.linked.push(hit);
          r.fl = 0.3;
          sfx('pickup', { pitch: 1 + this.linked.length * 0.08 });
          burst(r.x, r.y - this.rad, 4, { colors: ['#ffffff', '#e8e8f0'], speed: 40, life: 0.25, gravity: 0 });
          if (this.linked.length >= 4) this.closeRing();
        } else {
          this.wrong++; this.wrongTotal++;
          r.bad = 0.4;
          sfx('error'); shake(1);
          floatT('Väärä rengas!', r.x, r.y - 20, '#ff6a5a');
          setLast(this, 'Väärä!', '#ff6a5a');
        }
        return;
      }
      if (this.mstate !== 'close') return;
      if (!this.ring) { this.gap -= dt; if (this.gap <= 0) this.ring = { t: 0, T: 0.55 }; return; }
      const rg = this.ring;
      rg.t += dt;
      const gw = 0.095 * uv('hammer');
      if ((clicked() && inArea()) || key('Space')) this.mailPeen(rg.t - rg.T);
      else if (rg.t > rg.T + gw + 0.09) this.mailPeen(null);
    },
    closeRing() {
      this.mstate = 'close';
      this.addRing(this.slot, 2, 'new');
      this.rivHeat = 0.85; this.gap = 0.18; this.ring = null;
      sfx('clang', { vol: 0.6 });
    },
    rivPos() { const r = this.rings[this.slot + ',2']; return { x: r.x + this.rad * 0.7, y: r.y - this.rad * 0.7 }; },
    mailPeen(e) {
      const G = grade(e);
      const tilt = G.g === 'early', loose = G.g === 'late' || G.g === 'miss';
      const linkQ = Math.max(0, 1 - 0.3 * this.wrong);
      this.rq.push({ q: 0.45 * linkQ + 0.55 * G.q, tilt, loose, t: this.slotT });
      const r = this.rings[this.slot + ',2'];
      r.st = tilt || loose ? 'bad' : 'done'; r.fl = 0.3;
      const p = this.rivPos();
      if (G.g === 'perfect') { sfx('hammerPerfect'); shake(2); burst(p.x, p.y, 10, { colors: SPARKS, speed: 90, life: 0.35 }); }
      else if (G.g === 'good') { sfx('hammer'); shake(1); burst(p.x, p.y, 5, { colors: SPARKS, speed: 70, life: 0.3 }); }
      else if (G.g === 'miss') sfx('whoosh', { vol: 0.5 });
      else { sfx('hammerMiss'); shake(1); }
      floatT(tilt ? 'Vino!' : loose ? 'Löysä!' : G.t, p.x, p.y - 12, G.c);
      setLast(this, tilt ? 'Vino!' : loose ? 'Löysä!' : G.t, G.c);
      this.slot++;
      if (this.slot > this.nR) { this.endT = 0.8; this.mstate = 'done'; floatT('Rivi valmis!', 258, 100, '#9fe07a'); }
      else this.startSlot();
    },
    finishMail() {
      const n = Math.max(1, this.nR);
      const sum = this.rq.reduce((a, r) => a + r.q, 0);
      const avgT = this.rq.length ? avg(this.rq.map((r) => r.t)) : 99;
      const speed = avgT <= 2.6 ? 6 : avgT <= 3.6 ? 3 : 0;
      const missing = Math.max(0, this.nR - this.rq.length);
      const tilt = this.rq.filter((r) => r.tilt).length, loose = this.rq.filter((r) => r.loose).length + missing;
      const lim = Math.max(2, Math.round(n * 0.2));
      if (loose >= lim) addFlaw('Löysä niitti', 258, 110);
      if (tilt >= lim) addFlaw('Vino niitti', 258, 124);
      sfx('whoosh');
      endPh(this, (sum / n) * 100 + speed, ['Renkaita ' + this.rq.length + ' / ' + this.nR + ', vääriä valintoja ' + this.wrongTotal,
        this.rq.length ? 'Keskimäärin ' + avgT.toFixed(1) + ' s / rengas, vinoja ' + tilt + ', löysiä ' + loose : 'Ei yhtään rengasta']);
    },
    drawLink(r, heat) {
      const placed = r.st !== 'old';
      const base = placed ? 1.1 : r.j % 2 ? 0.82 : 0.95;
      ringPx(r.x, r.y, this.rad, mcol(heat, base * 0.75), 3, 4);
      for (let a = -2.5; a <= -0.9; a += 0.2) R(r.x + Math.cos(a) * this.rad - 1, r.y + Math.sin(a) * this.rad - 1, 2, 1, mcol(heat, Math.min(1.4, base * 1.3)));
      if (r.st === 'done' || r.st === 'bad') {
        const rx = r.x + this.rad * 0.7, ry = r.y - this.rad * 0.7;
        R(rx - 1, ry - 1, 3, 3, r.st === 'bad' ? '#8a5a40' : mcol(heat, 1.3));
      }
      if (r.fl > 0) ringPx(r.x, r.y, this.rad + 2, 'rgba(255,250,220,' + clamp(r.fl * 2.5, 0, 0.9).toFixed(2) + ')', 1);
      if (r.bad > 0) ringPx(r.x, r.y, this.rad + 2, 'rgba(255,80,60,' + clamp(r.bad * 2.2, 0, 0.9).toFixed(2) + ')', 2);
    },
    drawMail(ctx) {
      const heat = clamp(F.h * 0.5, 0, 0.4), t = num(F.t, 0);
      const padX = this.mx0 - 22, padW = (this.nR + 1) * this.dx + 44;
      S.panel(padX, this.my0 - 28, padW, 4 * this.dy + 56, 'dark');
      drawItemAt(ctx, 96, 62, { scale: 1, heat: 0 });
      for (let j = 0; j < 5; j++) for (const k in this.rings) { const r = this.rings[k]; if (r.j === j) this.drawLink(r, heat); }
      if (this.mstate === 'link') {
        const p = this.ringPos(this.slot, 2);
        for (let k = 0; k < 28; k += 2) {
          const a = (k / 28) * TAU + t;
          R(p.x + Math.cos(a) * this.rad - 1, p.y + Math.sin(a) * this.rad - 1, 2, 2, 'rgba(255,255,255,0.8)');
        }
        for (const k of this.cand) {
          const r = this.rings[k];
          if (this.linked.indexOf(k) >= 0) ringPx(r.x, r.y, this.rad + 3, '#9fe07a', 1);
          else ringPx(r.x, r.y, this.rad + 3, 'rgba(255,214,122,' + (0.45 + 0.35 * Math.sin(t * 6)).toFixed(2) + ')', 1);
        }
      } else if (this.mstate === 'close') {
        const p = this.rivPos();
        if (this.rivHeat > 0.3) disc(p.x, p.y, 5, 'rgba(255,140,50,' + (this.rivHeat * 0.35).toFixed(2) + ')');
        R(p.x - 1, p.y - 1, 3, 3, heatCol(this.rivHeat));
        if (this.ring) timingRing(p.x, p.y, this.ring);
      }
      if (F.uiOn && inArea()) {
        const mx = S.input.x, my = S.input.y;
        if (this.mstate === 'link') {
          for (const k in this.rings) {
            const r = this.rings[k];
            if (Math.hypot(mx - r.x, my - r.y) <= this.rad + 2) { ringPx(r.x, r.y, this.rad + 1, 'rgba(255,255,255,0.7)', 1); break; }
          }
        }
        crosshair(mx, my, '#ffd27a');
      }

      rightPanel('Rengaspanssari');
      const doneN = this.rq.length;
      label('Renkaat', 64); txt(doneN + ' / ' + this.nR, 622, 64, { align: 'right' });
      S.bar(480, 74, 142, 5, doneN / Math.max(1, this.nR), '#c8a060');
      label('Pujotus', 86);
      for (let k = 0; k < 4; k++) R(480 + k * 20, 97, 16, 8, this.linked && k < this.linked.length ? '#9fe07a' : '#3a2a20');
      txt(this.mstate === 'link' ? 'Valitse 4 rengasta' : this.mstate === 'close' ? 'Niittaa!' : 'Valmis', 480, 110, { color: this.mstate === 'close' ? '#ffd27a' : '#e8dcc8' });
      label('Tahti', 126);
      S.bar(480, 136, 142, 5, this.mstate === 'done' ? 1 : clamp(1 - this.slotT / 5, 0, 1), this.slotT < 2.6 ? '#9fe07a' : '#ffd27a');
      if (this.last && this.lastT < 1.2) txt(this.last.t, 551, 156, { align: 'center', scale: 2, color: this.last.c });
      txt('Vääriä valintoja ' + this.wrongTotal, 480, 184, { color: this.wrongTotal ? '#ff9a6a' : '#8a7a60' });
      txt('Niitti: aikaisin = vino,', 480, 204, { color: '#8a7a60' });
      txt('myöhään = löysä', 480, 214, { color: '#8a7a60' });
      if (btn('m_done', 480, 272, 142, 22, 'Valmis (Enter)', { enabled: this.mstate === 'link' && !this.linked.length && this.endT < 0 })) this.finish();
    },
  };

  // =====================================================================
  // 5. KAIVERRUS
  // =====================================================================
  const ENG_SLOW = 30, ENG_FAST = 170, ENG_SLIP = 300, ENG_ON = 6, ENG_MARK = 5;
  const ENG_NAMES = { koynnos: 'Köynnös', viiva: 'Viivakuvio', vaakuna: 'Vaakuna', kaari: 'Kehäkuvio', filigraani: 'Filigraani' };
  const ENG_KINDS = {
    key: ['viiva', 'koynnos'], candle: ['koynnos', 'viiva'], hinge: ['koynnos', 'viiva'], spurs: ['viiva', 'koynnos'],
    ring: ['kaari'], knightsword: ['koynnos', 'viiva'], sword: ['koynnos', 'viiva'],
    tourneyhelm: ['vaakuna', 'koynnos'], helmet: ['vaakuna', 'viiva'], crown: ['filigraani'],
  };
  function resample(pts, step) {
    if (pts.length < 2) return pts.slice();
    const out = [{ x: pts[0].x, y: pts[0].y }];
    let acc = 0;
    for (let i = 1; i < pts.length; i++) {
      let ax = pts[i - 1].x, ay = pts[i - 1].y;
      const bx = pts[i].x, by = pts[i].y;
      let seg = Math.hypot(bx - ax, by - ay);
      while (seg > 0 && acc + seg >= step) {
        const t = (step - acc) / seg;
        ax += (bx - ax) * t; ay += (by - ay) * t;
        out.push({ x: ax, y: ay });
        seg = Math.hypot(bx - ax, by - ay); acc = 0;
      }
      acc += seg;
    }
    return out;
  }
  // Muotokuvion "selkäranka": pääakselin suuntaiset keskikohdat ja puolileveydet (soluina).
  function spineOf(si, L) {
    const horiz = si.W >= si.H * 0.8;
    const n = horiz ? si.W : si.H, m = horiz ? si.H : si.W;
    const raw = [];
    for (let u = 0; u < n; u++) {
      let best = null, cur = null;
      for (let v = 0; v <= m; v++) {
        const on = v < m && (horiz ? si.has(u, v) : si.has(v, u));
        if (on) { if (!cur) cur = { a: v, b: v }; else cur.b = v; }
        else if (cur) { if (!best || cur.b - cur.a > best.b - best.a) best = cur; cur = null; }
      }
      raw.push(best ? { u, c: (best.a + best.b + 1) / 2, h: (best.b - best.a + 1) / 2 } : null);
    }
    const pts = raw.map((p, i) => {
      if (!p) return null;
      let sc = 0, sh = 0, k = 0;
      for (let d = -2; d <= 2; d++) { const q = raw[i + d]; if (q) { sc += q.c; sh += q.h; k++; } }
      const c = sc / k, h = Math.min(p.h, sh / k);
      // pysy oman sarakkeen sisällä
      return { u: p.u, c: clamp(c, p.c - p.h + h, p.c + p.h - h), h };
    });
    const toPx = (u, v) => (horiz ? { x: L.gx + u * L.cs, y: L.gy + v * L.cs } : { x: L.gx + v * L.cs, y: L.gy + u * L.cs });
    return { horiz, pts, toPx, cs: L.cs };
  }
  function spineRuns(sp) {
    const runs = [];
    let cur = null;
    for (const p of sp.pts) { if (p) { if (!cur) { cur = []; runs.push(cur); } cur.push(p); } else cur = null; }
    return runs;
  }
  function spAt(run, u) {
    const f = u - 0.5 - run[0].u;
    const i = clamp(Math.floor(f), 0, run.length - 1), j = Math.min(run.length - 1, i + 1);
    const t = clamp(f - i, 0, 1);
    return { c: lerp(run[i].c, run[j].c, t), h: lerp(run[i].h, run[j].h, t) };
  }
  function isRingShape(si) {
    if (si.count < 12) return false;
    const asp = si.W / si.H;
    return asp > 0.7 && asp < 1.4 && !si.has(Math.floor(si.W / 2), Math.floor(si.H / 2));
  }
  const ENGRAVE = {
    key: 'engrave', label: 'Kaiverrus', short: 'Kaiv.', station: 'bench', needsHeat: false,
    help: ['Seuraa katkoviivaa hiiri pohjassa tasaisella vauhdilla, nosta kaiverrin viivojen välillä. Tarkkuus, tasaisuus ja kattavuus ratkaisevat. Liian nopea veto naarmuttaa.',
      'Hiiri pohjassa: kaiverra | Päästä irti: nosta | Enter: valmis | Esc: luovu'],
    enter() {
      this.ended = false; this.endT = -1;
      this.M = matInfo();
      this.royal = F.itemId === 'crown' || !!(F.order && F.order.royal);
      // Kuninkaallisessa työssä tarkkuus- ja lipsahdusrajat ~15% tiukemmat
      this.engOn = this.royal ? ENG_ON * 0.85 : ENG_ON;
      this.engMark = this.royal ? ENG_MARK * 0.85 : ENG_MARK;
      this.engFast = this.royal ? Math.round(ENG_FAST * 0.85) : ENG_FAST;
      this.engSlip = this.royal ? Math.round(ENG_SLIP * 0.85) : ENG_SLIP;
      F.h = Math.min(num(F.h, 0), 0.12); // kylmätyö
      const si = shapeInfo();
      const cs = clamp(Math.floor(Math.min(392 / si.W, 190 / si.H)), 4, 16);
      const pw = si.W * cs, ph = si.H * cs;
      this.L = { si, cs, gx: Math.round(258 - pw / 2), gy: Math.round(162 - ph / 2), pw, ph };
      this.buildPattern();
      this.speed = 0; this.lastM = null; this.needRelease = false; this.pressIn = false; this.holdT = 0;
      this.scratches = []; this.slips = 0; this.offLen = 0; this.accSum = 0; this.accW = 0;
      this.goodT = 0; this.slowT = 0; this.fastT = 0; this.zone = ''; this.warnT = 0; this.cutN = 0;
      this.last = null; this.lastT = 9;
    },
    onMetal(x, y) {
      const L = this.L;
      return L.si.has(Math.floor((x - L.gx) / L.cs), Math.floor((y - L.gy) / L.cs));
    },
    buildPattern() {
      const L = this.L, si = L.si;
      const ringLike = isRingShape(si);
      let kinds = (ENG_KINDS[F.itemId] || ['koynnos', 'viiva', 'vaakuna']).slice();
      if (!ringLike) kinds = kinds.filter((k) => k !== 'kaari');
      else if (kinds.indexOf('kaari') < 0) kinds.push('kaari');
      if (!kinds.length) kinds = ['viiva', 'koynnos'];
      let kind = this.royal ? 'filigraani' : pick(kinds);
      const sp = spineOf(si, L);
      let strokes = [];
      if (kind === 'filigraani') { strokes = this.patRoyal(sp); if (!strokes.length) kind = 'koynnos'; }
      if (kind === 'kaari') strokes = this.patRing();
      if (kind === 'vaakuna') { strokes = this.patCrest(sp); if (!strokes.length) kind = 'koynnos'; }
      if (kind === 'koynnos') strokes = this.patVine(sp);
      else if (kind === 'viiva') strokes = this.patLines(sp);
      strokes = this.clip(strokes);
      if (!strokes.length) {
        kind = 'viiva';
        strokes = this.clip(spineRuns(sp).map((run) => run.map((p) => sp.toPx(p.u + 0.5, p.c))));
      }
      this.kind = kind; this.name = ENG_NAMES[kind] || 'Kuvio';
      this.pts = []; this.strokes = [];
      strokes.forEach((st, k) => {
        const rs = resample(st, 3), a = this.pts.length;
        for (const p of rs) this.pts.push({ x: p.x, y: p.y, s: k, cut: false, z: '' });
        this.strokes.push({ a, b: this.pts.length });
      });
      this.total = this.pts.length;
    },
    clip(strokes) {
      const out = [];
      for (const st of strokes) {
        let cur = [];
        for (const p of resample(st, 1.5)) {
          if (this.onMetal(p.x, p.y)) cur.push(p);
          else { if (cur.length) out.push(cur); cur = []; }
        }
        if (cur.length) out.push(cur);
      }
      return out.filter((s) => s.length >= 8);
    },
    patVine(sp) {
      const strokes = [];
      for (const run of spineRuns(sp)) {
        if (run.length < 4) continue;
        const avgH = avg(run.map((p) => p.h));
        const wl = Math.max(4, avgH * 3.2), ph0 = rnd(0, TAU);
        const u0 = run[0].u + 0.6, u1 = run[run.length - 1].u + 0.4;
        const main = [];
        for (let u = u0; u <= u1; u += 0.2) {
          const p = spAt(run, u);
          main.push(sp.toPx(u, p.c + Math.sin((TAU * (u - u0)) / wl + ph0) * p.h * 0.5));
        }
        strokes.push(main);
        // kiemurat nollakohtiin, harjan vastakkaiselle puolelle
        for (let m = 0; m < 60; m++) {
          const k = Math.PI * (m + 1);
          const uz = u0 + ((k - ph0) / TAU) * wl;
          if (uz < u0 + 0.8) continue;
          if (uz > u1 - 0.8) break;
          const p = spAt(run, uz);
          if (p.h * sp.cs < 10) continue;
          const sgn = Math.cos(k) > 0 ? 1 : -1; // käyrä nousee tai laskee nollakohdassa
          const rr = Math.min(p.h * 0.4, wl * 0.14);
          const cc = { u: uz, v: p.c - sgn * rr };
          const th0 = (sgn * Math.PI) / 2, dir = sgn;
          const curl = [];
          for (let t = 0; t <= 1.001; t += 0.04) {
            const th = th0 + dir * t * 1.4 * TAU, r = rr * (1 - 0.72 * t);
            curl.push(sp.toPx(cc.u + Math.cos(th) * r, cc.v + Math.sin(th) * r));
          }
          strokes.push(curl);
        }
      }
      return strokes;
    },
    patLines(sp) {
      const strokes = [];
      const tri = (x) => 2 * Math.abs(2 * (x - Math.floor(x + 0.5))) - 1;
      for (const run of spineRuns(sp)) {
        if (run.length < 3) continue;
        const avgH = avg(run.map((p) => p.h));
        const wl = Math.max(3, avgH * 2.2), ph0 = Math.random();
        const u0 = run[0].u + 0.5, u1 = run[run.length - 1].u + 0.5;
        const zz = [];
        for (let u = u0; u <= u1; u += 0.2) { const p = spAt(run, u); zz.push(sp.toPx(u, p.c + tri((u - u0) / wl + ph0) * p.h * 0.55)); }
        strokes.push(zz);
        if (avgH * sp.cs >= 10) {
          for (const s of [-1, 1]) {
            const bl = [];
            for (let u = u0; u <= u1; u += 0.25) { const p = spAt(run, u); bl.push(sp.toPx(u, p.c + s * p.h * 0.8)); }
            strokes.push(bl);
          }
        }
      }
      return strokes;
    },
    patCrest(sp) {
      const pts = sp.pts, cs = sp.cs;
      let bi = -1, bh = 0;
      for (let i = 0; i < pts.length; i++) if (pts[i] && pts[i].h > bh) { bh = pts[i].h; bi = i; }
      if (bi < 0 || bh * cs < 14) return [];
      let a = bi, b = bi;
      while (pts[a - 1] && pts[a - 1].h >= bh * 0.75) a--;
      while (pts[b + 1] && pts[b + 1].h >= bh * 0.75) b++;
      const C = sp.toPx((a + b + 1) / 2, pts[bi].c);
      let hgt, wid;
      if (sp.horiz) { hgt = 2 * bh * 0.8 * cs; wid = Math.min((b - a + 1) * 0.85 * cs, hgt * 0.85); }
      else { wid = 2 * bh * 0.8 * cs; hgt = Math.min((b - a + 1) * 0.85 * cs, wid * 1.2); }
      if (wid < 14 || hgt < 16) return [];
      const top = C.y - hgt / 2, ys = C.y + hgt * 0.05, bot = C.y + hgt / 2;
      const out = [{ x: C.x - wid / 2, y: top }, { x: C.x + wid / 2, y: top }, { x: C.x + wid / 2, y: ys }];
      for (let t = 0.1; t <= 1.001; t += 0.1) out.push({ x: C.x + (wid / 2) * Math.cos((t * Math.PI) / 2), y: ys + (bot - ys) * Math.sin((t * Math.PI) / 2) });
      for (let t = 0.9; t >= -0.001; t -= 0.1) out.push({ x: C.x - (wid / 2) * Math.cos((t * Math.PI) / 2), y: ys + (bot - ys) * Math.sin((t * Math.PI) / 2) });
      out.push({ x: C.x - wid / 2, y: top + 1 });
      const strokes = [out];
      const ch = pick(['risti', 'kulma', 'vino']);
      if (ch === 'risti') {
        strokes.push([{ x: C.x, y: top + hgt * 0.15 }, { x: C.x, y: bot - hgt * 0.2 }]);
        strokes.push([{ x: C.x - wid * 0.35, y: C.y - hgt * 0.12 }, { x: C.x + wid * 0.35, y: C.y - hgt * 0.12 }]);
      } else if (ch === 'kulma') {
        strokes.push([{ x: C.x - wid * 0.36, y: C.y + hgt * 0.12 }, { x: C.x, y: C.y - hgt * 0.22 }, { x: C.x + wid * 0.36, y: C.y + hgt * 0.12 }]);
        strokes.push([{ x: C.x - wid * 0.36, y: C.y + hgt * 0.27 }, { x: C.x, y: C.y - hgt * 0.07 }, { x: C.x + wid * 0.36, y: C.y + hgt * 0.27 }]);
      } else {
        strokes.push([{ x: C.x - wid * 0.38, y: top + hgt * 0.1 }, { x: C.x + wid * 0.38, y: C.y + hgt * 0.3 }]);
        strokes.push([{ x: C.x - wid * 0.2, y: top + hgt * 0.1 }, { x: C.x + wid * 0.38, y: C.y + hgt * 0.1 }]);
      }
      return strokes;
    },
    patRoyal(sp) {
      const L = this.L, si = L.si, cs = L.cs;
      // Etsi kruunun alareunan kiinteä kehä (rivit joissa vähintään 65% metallia)
      let bandTop = -1, bandBot = -1;
      for (let y = 0; y < si.H; y++) {
        let c = 0;
        for (let x = 0; x < si.W; x++) if (si.has(x, y)) c++;
        if (c >= si.W * 0.65) {
          if (bandTop < 0) bandTop = y;
          bandBot = y;
        }
      }
      if (bandTop < 0 || bandBot - bandTop < 2) {
        return this.patVine(sp).concat(this.patCrest(sp));
      }
      const strokes = [];
      const xL = L.gx + 1.2 * cs, xR = L.gx + (si.W - 1.2) * cs;
      const span = Math.max(cs * 4, xR - xL);
      const yTopPx = L.gy + (bandTop + 0.35) * cs;
      const yBotPx = L.gy + (bandBot + 0.65) * cs;
      const yMidPx = (yTopPx + yBotPx) / 2;
      const bandH = Math.max(cs * 1.6, yBotPx - yTopPx);

      // 1. Neljän kuninkaallisen kaaren filigraaniaalto kehän poikki
      const arch = [];
      for (let i = 0; i <= 80; i++) {
        const u = i / 80;
        const x = lerp(xL, xR, u);
        const y = yMidPx - Math.abs(Math.sin(u * Math.PI * 4)) * bandH * 0.36 + bandH * 0.14;
        arch.push({ x, y });
      }
      strokes.push(arch);

      // 2. Kuninkaallinen alareunan koristelinja
      const rim = [];
      for (let i = 0; i <= 40; i++) {
        rim.push({ x: lerp(xL + cs * 0.4, xR - cs * 0.4, i / 40), y: yBotPx - cs * 0.25 });
      }
      strokes.push(rim);

      // 3. Keskimmäinen lilja- / kruunuaihe (fleur-de-lis) keskikohdassa
      const cx = L.gx + (si.W / 2) * cs;
      let topCell = bandTop;
      const midCol = Math.floor(si.W / 2);
      for (let y = 0; y < bandTop; y++) {
        if (si.has(midCol, y) || si.has(midCol - 1, y)) { topCell = y; break; }
      }
      const peakY = L.gy + (topCell + 1.2) * cs;
      const baseY = yMidPx + bandH * 0.15;
      // Keskilehti (pysty kaariylöspäin)
      const centerPetal = [];
      for (let i = 0; i <= 20; i++) {
        const t = i / 20;
        const a = t * Math.PI;
        const px = cx + Math.sin(a) * cs * 0.55;
        const py = lerp(baseY, peakY, t);
        centerPetal.push({ x: px, y: py });
      }
      strokes.push(centerPetal);
      // Vasen ja oikea liljan terälehti (symmetriset kaaret)
      for (const sgn of [-1, 1]) {
        const wing = [];
        for (let i = 0; i <= 24; i++) {
          const t = i / 24;
          const x = cx + sgn * (cs * 0.25 + Math.sin(t * Math.PI * 0.85) * cs * 2.1);
          const y = baseY - Math.sin(t * Math.PI) * cs * 2.1 + t * cs * 0.4;
          wing.push({ x, y });
        }
        strokes.push(wing);
      }

      // 4. Kaksi sivuspiraalia kehän vasemmalla ja oikealla puolella
      for (const frac of [0.22, 0.78]) {
        const sx = lerp(xL, xR, frac), sy = yMidPx;
        const dir = frac < 0.5 ? -1 : 1;
        const rMax = Math.min(bandH * 0.38, cs * 1.45);
        const curl = [];
        for (let i = 0; i <= 28; i++) {
          const t = i / 28;
          const th = (dir > 0 ? 0 : Math.PI) + dir * t * 1.35 * TAU;
          const rr = rMax * (1 - 0.68 * t);
          curl.push({ x: sx + Math.cos(th) * rr, y: sy + Math.sin(th) * rr });
        }
        strokes.push(curl);
      }
      return strokes;
    },
    patRing() {
      const L = this.L, si = L.si, cs = L.cs;
      const cells = [];
      for (let y = 0; y < si.H; y++) for (let x = 0; x < si.W; x++) if (si.has(x, y)) cells.push({ x: L.gx + (x + 0.5) * cs, y: L.gy + (y + 0.5) * cs });
      if (!cells.length) return [];
      const cx = avg(cells.map((c) => c.x)), cy = avg(cells.map((c) => c.y));
      const ds = cells.map((c) => Math.hypot(c.x - cx, c.y - cy));
      const rm = avg(ds), bw = Math.max(cs * 0.5, (Math.max(...ds) - Math.min(...ds)) / 2);
      const k = pick([6, 8, 10]), ph0 = rnd(0, TAU);
      const wave = [];
      for (let t = 0; t <= TAU + 0.001; t += 0.03) { const r = rm + bw * 0.45 * Math.sin(k * t + ph0); wave.push({ x: cx + Math.cos(t) * r, y: cy + Math.sin(t) * r }); }
      const strokes = [wave];
      if (bw * 2 >= 12) {
        for (const s of [-1, 1]) {
          const c = [];
          for (let t = 0; t <= TAU + 0.001; t += 0.03) { const r = rm + s * bw * 0.8; c.push({ x: cx + Math.cos(t) * r, y: cy + Math.sin(t) * r }); }
          strokes.push(c);
        }
      }
      return strokes;
    },
    nearestD(x, y) {
      let bd = 1e9;
      for (const p of this.pts) { const dx = p.x - x, dy = p.y - y, d = dx * dx + dy * dy; if (d < bd) bd = d; }
      return Math.sqrt(bd);
    },
    markCut(x, y, zone) {
      const m = this.engMark || ENG_MARK, r2 = m * m;
      for (const p of this.pts) {
        if (p.cut) continue;
        const dx = p.x - x, dy = p.y - y;
        if (dx * dx + dy * dy <= r2) { p.cut = true; p.z = zone; this.cutN++; }
      }
    },
    slip(prev, mx, my) {
      const dx = mx - prev.x, dy = my - prev.y, l = Math.hypot(dx, dy) || 1, ext = rnd(14, 24);
      this.scratches.push({ x0: prev.x, y0: prev.y, x1: mx + (dx / l) * ext, y1: my + (dy / l) * ext, slip: true });
      this.slips++; this.needRelease = true; this.zone = '';
      addFlaw('Lipsahtanut kaiverrus', mx, my - 10);
      floatT('Lipsahti!', mx, my - 22, '#ff6a4a');
      sfx('clang'); shake(2);
      burst(mx, my, 6, { colors: ['#e8e8f0', '#a0a0b0'], speed: 80, life: 0.3, gravity: 200 });
      setLast(this, 'Lipsahti!', '#ff6a4a');
    },
    update(dt) {
      if (this.ended) return;
      this.lastT += dt;
      this.warnT = Math.max(0, this.warnT - dt);
      const mx = S.input.x, my = S.input.y;
      const prev = this.lastM;
      let moved = 0;
      if (prev && dt > 0) {
        moved = Math.hypot(mx - prev.x, my - prev.y);
        this.speed += (moved / dt - this.speed) * Math.min(1, dt * 12);
      }
      this.lastM = { x: mx, y: my };
      if (this.endT >= 0) { this.endT -= dt; if (this.endT < 0) this.finish(); return; }
      if (enterKey()) { this.finish(); return; }
      if (clicked()) { this.pressIn = inArea(); this.speed = 0; this.holdT = 0; }
      if (!held()) { this.needRelease = false; this.zone = ''; this.pressIn = false; return; }
      this.holdT += dt;
      if (!this.pressIn || this.needRelease || !prev) return;
      if (!this.onMetal(mx, my) && !this.onMetal(prev.x, prev.y)) { this.zone = ''; return; }
      const v = this.speed;
      const limSlip = this.engSlip || ENG_SLIP, limFast = this.engFast || ENG_FAST, limOn = this.engOn || ENG_ON;
      if (v > limSlip && moved > 2 && this.holdT > 0.1) { this.slip(prev, mx, my); return; }
      const zone = v < ENG_SLOW ? 'slow' : v > limFast ? 'fast' : 'good';
      this.zone = zone;
      const steps = moved < 0.5 ? 0 : Math.max(1, Math.ceil(moved / 2));
      const samples = [];
      if (!steps) samples.push([mx, my]);
      else for (let k = 1; k <= steps; k++) samples.push([lerp(prev.x, mx, k / steps), lerp(prev.y, my, k / steps)]);
      let dsum = 0, dcnt = 0, off = 0;
      for (const [x, y] of samples) {
        const d = this.nearestD(x, y);
        if (d <= limOn) { this.markCut(x, y, zone); dsum += d; dcnt++; }
        else if (this.onMetal(x, y)) off++;
      }
      if (dcnt && moved >= 0.5) {
        const w = moved * (dcnt / samples.length);
        const accOff = this.royal ? 1.6 : 2, accDiv = this.royal ? 4.25 : 5;
        this.accSum += clamp(1 - (dsum / dcnt - accOff) / accDiv, 0, 1) * w;
        this.accW += w;
        this[zone + 'T'] += dt;
        if (Math.random() < dt * 30) spawn({ x: mx + rnd(-1, 1), y: my, vx: rnd(-30, 30), vy: rnd(-40, -10), life: 0.35, color: mcol(0, 1.3), size: 1, gravity: 220 });
      }
      if (off && moved >= 1) {
        const len = (moved * off) / samples.length;
        this.offLen += len; this.accW += len;
        this.scratches.push({ x0: prev.x, y0: prev.y, x1: mx, y1: my, slip: false });
        if (this.scratches.length > 400) this.scratches.shift();
        if (this.warnT <= 0) { floatT('Ohi viivasta!', mx, my - 14, '#ff9a4a'); this.warnT = 0.8; }
      }
      if (this.total && this.cutN / this.total >= 0.985 && this.endT < 0) {
        this.endT = 0.6;
        floatT('Kuvio valmis!', 258, 60, '#9fe07a');
        sfx('pickup');
        burst(258, 160, 18, { colors: ['#fff6c8', '#ffffff'], speed: 120, life: 0.6, gravity: 40 });
      }
    },
    stats() {
      const cov = this.total ? this.cutN / this.total : 1;
      const acc = this.accW > 0 ? this.accSum / this.accW : 0;
      const tt = this.goodT + this.slowT + this.fastT;
      const even = tt > 0 ? (this.goodT + 0.4 * this.fastT + 0.3 * this.slowT) / tt : 0;
      return { cov, acc, even };
    },
    finish() {
      if (this.ended) return;
      const s = this.stats();
      const score = 100 * (0.45 * s.cov + 0.32 * s.acc + 0.23 * s.even) + 3 - this.slips * 7 - Math.min(10, this.offLen / 25);
      sfx('whoosh');
      endPh(this, score, ['Kattavuus ' + pct(s.cov) + ', tarkkuus ' + pct(s.acc),
        'Tasaisuus ' + pct(s.even) + (this.slips ? ', lipsahduksia ' + this.slips : '')]);
    },
    draw() {
      if (!this.L) return;
      const L = this.L, cs = L.cs, si = L.si, t = num(F.t, 0);
      S.panel(L.gx - 8, L.gy - 8, L.pw + 16, L.ph + 16, 'dark');
      for (let y = 0; y < si.H; y++) for (let x = 0; x < si.W; x++) {
        if (!si.has(x, y)) continue;
        const shade = !si.has(x, y - 1) ? 1.15 : !si.has(x, y + 1) ? 0.7 : 0.98 - 0.06 * hash2(x, y);
        R(L.gx + x * cs, L.gy + y * cs, cs, cs, mcol(F.h, shade));
      }
      for (const s of this.scratches) {
        lineDraw(s.x0, s.y0 + 1, s.x1, s.y1 + 1, 'rgba(30,30,36,0.6)');
        lineDraw(s.x0, s.y0, s.x1, s.y1, s.slip ? '#eef0f6' : 'rgba(214,218,228,0.75)');
      }
      const deep = mcol(F.h, 0.42), mid = mcol(F.h, 0.62), hl = mcol(F.h, 1.4);
      const off = Math.floor(t * 6);
      // 1. Tumma taustakehys kaikille kaivertamattomille ohjeviivoille (erottuu myös kullalla ja hopealla)
      for (const st of this.strokes) {
        for (let i = st.a; i < st.b; i++) {
          const p = this.pts[i], q = i + 1 < st.b ? this.pts[i + 1] : null;
          if (p.cut) continue;
          if (q && !q.cut) lineDraw(p.x - 1, p.y - 1, q.x - 1, q.y - 1, 'rgba(14,10,8,0.88)', 4);
          else R(p.x - 1, p.y - 1, 4, 4, 'rgba(14,10,8,0.88)');
        }
      }
      // 2. Jatkuva sinertävä pohjaviiva + kirkas liikkuva korostusviiva (kaivertamattomat kohdat)
      const guideBright = Math.sin(t * 5) > 0 ? '#9efaff' : '#64e8ff';
      for (const st of this.strokes) {
        for (let i = st.a; i < st.b; i++) {
          const p = this.pts[i], q = i + 1 < st.b ? this.pts[i + 1] : null;
          if (p.cut) continue;
          if (q && !q.cut) {
            lineDraw(p.x, p.y, q.x, q.y, '#2098b8', 2);
            if ((i + off) % 4 !== 0) lineDraw(p.x, p.y, q.x, q.y, guideBright, 2);
          } else {
            R(p.x, p.y, 2, 2, guideBright);
          }
        }
      }
      // 3. Valmiiksi kaiverrettu ura päälle
      for (const st of this.strokes) {
        for (let i = st.a; i < st.b; i++) {
          const p = this.pts[i], q = i + 1 < st.b ? this.pts[i + 1] : null;
          if (!p.cut) continue;
          const z = p.z, col = z === 'fast' ? mid : deep, sz = z === 'slow' ? 2 : 1;
          if (q && q.cut) { if (z !== 'fast') lineDraw(p.x + 1, p.y + 1, q.x + 1, q.y + 1, hl); lineDraw(p.x, p.y, q.x, q.y, col, sz); }
          else R(p.x, p.y, sz, sz, col);
        }
      }
      // aloituskohdat: kunkin viivan ensimmäinen kaivertamaton piste
      if (F.uiOn && !held()) {
        for (const st of this.strokes) {
          for (let i = st.a; i < st.b; i++) {
            if (!this.pts[i].cut) {
              const px = this.pts[i].x, py = this.pts[i].y;
              const rr = 5 + Math.sin(t * 6) * 1.1;
              ringPx(px, py, rr + 1, 'rgba(14,10,8,0.85)', 2, 5);
              ringPx(px, py, rr, '#8cf8ff', 2, 5);
              R(px - 1, py - 1, 2, 2, '#ffffff');
              break;
            }
          }
        }
      }
      // kaiverrin
      if (F.uiOn && inArea()) {
        const mx = S.input.x, my = S.input.y;
        for (let k = 1; k <= 7; k++) {
          R(mx + k + 1, my - k + 1, 1, 1, '#140c08');
          R(mx + k, my - k, 1, 1, '#d8dce8');
        }
        for (let k = 8; k <= 13; k++) R(mx + k - 1, my - k - 1, 3, 3, '#8a5a30');
        R(mx - 1, my - 1, 4, 4, '#140c08');
        R(mx, my, 2, 2, this.zone === 'fast' ? '#ff7a4a' : this.zone === 'good' ? '#9fe07a' : '#ffffff');
      }
      if (this.zone === 'fast') txt('Liian nopea!', 258, 48, { align: 'center', color: '#ffd27a' });
      else if (this.needRelease) txt('Päästä irti ja aloita uudelleen', 258, 48, { align: 'center', color: '#ff9a6a' });

      rightPanel('Kaiverrus');
      const s = this.stats();
      label('Kuvio', 64); txt(this.name, 622, 64, { align: 'right', color: '#ffe08a' });
      label('Kattavuus', 78); txt(pct(s.cov), 622, 78, { align: 'right' }); S.bar(480, 88, 142, 5, s.cov, '#ffd27a');
      label('Tarkkuus', 98); txt(pct(s.acc), 622, 98, { align: 'right' }); S.bar(480, 108, 142, 5, s.acc, '#9fe07a');
      label('Tasaisuus', 118); txt(pct(s.even), 622, 118, { align: 'right' }); S.bar(480, 128, 142, 5, s.even, '#8ab4ff');
      label('Vauhti', 142);
      const vmax = 400, X = (v) => 480 + (clamp(v, 0, vmax) / vmax) * 142;
      const limFast = this.engFast || ENG_FAST, limSlip = this.engSlip || ENG_SLIP;
      R(480, 153, 142, 8, '#1a1110');
      R(X(ENG_SLOW), 153, X(limFast) - X(ENG_SLOW), 8, 'rgba(127,224,122,0.4)');
      R(X(limFast), 153, X(limSlip) - X(limFast), 8, 'rgba(255,214,122,0.3)');
      R(X(limSlip), 153, X(vmax) - X(limSlip), 8, 'rgba(255,80,60,0.35)');
      R(X(this.speed) - 1, 151, 2, 12, held() && this.pressIn ? '#ffe08a' : '#8a7a60');
      const zt = this.needRelease ? ['Päästä irti ensin', '#ff9a6a'] : this.zone === 'good' ? ['Hyvä tahti', '#9fe07a']
        : this.zone === 'slow' ? ['Hidas - jälki syvenee', '#ffd27a'] : this.zone === 'fast' ? ['Liian nopea!', '#ff9a4a'] : ['Paina ja seuraa viivaa', '#8a7a60'];
      txt(zt[0], 480, 166, { color: zt[1] });
      label('Lipsahduksia ' + this.slips, 184, this.slips ? '#ff6a4a' : '#8a7a60');
      txt('Nosta kaiverrin', 480, 204, { color: '#8a7a60' });
      txt('viivojen välillä.', 480, 214, { color: '#8a7a60' });
      if (this.last && this.lastT < 1.2) txt(this.last.t, 551, 232, { align: 'center', scale: 2, color: this.last.c });
      if (btn('e_done', 480, 272, 142, 22, 'Valmis (Enter)', { enabled: this.endT < 0 })) this.finish();
    },
  };

  // =====================================================================
  // 6. JALOKIVIEN ISTUTUS (Kuninkaan kruunu)
  // =====================================================================
  const GEM_DEFS = [
    { name: 'Smaragdi',          col: '#22a055', hi: '#78eca6', lo: '#0f5a2c', r: 16, sway: 5.5, f1: 2.3, f2: 3.7, rate: 1.15, winLo: 0.64, winW: 0.13, cut: 'oct',  w: 1.0 },
    { name: 'Safiiri',           col: '#2862d8', hi: '#80b8ff', lo: '#122f78', r: 18, sway: 6.8, f1: 2.7, f2: 4.3, rate: 1.30, winLo: 0.68, winW: 0.11, cut: 'oval', w: 1.0 },
    { name: 'Kuninkaan rubiini', col: '#e0283c', hi: '#ff8e9a', lo: '#780e1a', r: 22, sway: 9.5, f1: 3.4, f2: 5.5, rate: 1.55, winLo: 0.74, winW: 0.09, cut: 'hex',  w: 1.4 },
    { name: 'Safiiri',           col: '#2862d8', hi: '#80b8ff', lo: '#122f78', r: 18, sway: 6.8, f1: 2.9, f2: 4.5, rate: 1.32, winLo: 0.68, winW: 0.11, cut: 'oval', w: 1.0 },
    { name: 'Smaragdi',          col: '#22a055', hi: '#78eca6', lo: '#0f5a2c', r: 16, sway: 5.5, f1: 2.4, f2: 3.9, rate: 1.18, winLo: 0.64, winW: 0.13, cut: 'oct',  w: 1.0 },
  ];
  const PRONG_DIRS = [
    { name: 'Ylä',   dx: 0,  dy: -1 },
    { name: 'Oikea', dx: 1,  dy: 0  },
    { name: 'Ala',   dx: 0,  dy: 1  },
    { name: 'Vasen', dx: -1, dy: 0  },
  ];
  const GEM_HELP = {
    place: ['Aseta jalokivi kultapesään: kohdista kivi keskelle kun rengas hohtaa vihreänä ja laske klikkaamalla tai välilyönnillä. Varo käden tärinää!',
      'Hiiri: kohdista | Klikkaus / Välilyönti: laske kivi | Esc: luovu'],
    prong: ['Taivuta 4 kultakynttä vuorotellen: pidä hiiri tai välilyönti pohjassa ja päästä irti vihreällä alueella. Punaisella jalokivi halkeaa!',
      'Pidä hiiri / Välilyönti pohjassa -> päästä irti vihreällä | Esc: luovu'],
  };

  function drawFacetGem(cx, cy, r, g, cracked, t, seed) {
    cx = Math.round(cx); cy = Math.round(cy); r = Math.max(3, Math.round(r));
    const col = cracked ? g.lo : g.col;
    const hi = cracked ? g.col : g.hi;
    const lo = g.lo;
    // Ulkoreuna ja perusmuoto leikkauksen mukaan
    for (let dy = -r; dy <= r; dy++) {
      let half;
      if (g.cut === 'oct') {
        const ay = Math.abs(dy), cut = Math.round(r * 0.42);
        half = ay <= r - cut ? r : Math.max(0, r - (ay - (r - cut)));
      } else if (g.cut === 'hex') {
        const ay = Math.abs(dy);
        half = ay <= r * 0.45 ? r : Math.max(0, Math.round(r * (1 - (ay - r * 0.45) / (r * 0.62))));
      } else {
        half = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)) * 0.92);
      }
      if (half <= 0) continue;
      R(cx - half, cy + dy, half * 2 + 1, 1, lo);
      if (half > 1 && Math.abs(dy) < r - 1) {
        const inner = Math.max(1, half - 2);
        R(cx - inner, cy + dy, inner * 2 + 1, 1, col);
      }
    }
    // Ylävasemman fasetin korostus ja pöytäfasetti
    const tr = Math.max(2, Math.round(r * 0.52));
    if (r >= 6) {
      for (let dy = -tr; dy <= tr; dy++) {
        const hw = Math.max(0, Math.round(tr - Math.abs(dy) * 0.45));
        if (hw <= 0) continue;
        R(cx - hw, cy + dy, hw * 2 + 1, 1, dy < 0 ? hi : col);
      }
      // Keskitaulu hieman tummempi syvyyden luomiseksi
      const cr = Math.max(1, Math.round(r * 0.34));
      R(cx - cr, cy - cr, cr * 2 + 1, cr * 2 + 1, col);
      // Kirkas kiilto ylävasemmalla
      R(cx - Math.round(r * 0.42), cy - Math.round(r * 0.42), Math.max(2, Math.round(r * 0.24)), Math.max(1, Math.round(r * 0.16)), '#ffffff');
    } else {
      R(cx - 1, cy - 1, 2, 1, '#ffffff');
    }
    if (cracked) {
      // Halkeamaviivat kiven yli
      lineDraw(cx - Math.round(r * 0.65), cy - Math.round(r * 0.5), cx + Math.round(r * 0.15), cy + Math.round(r * 0.05), '#180c0c', 1);
      lineDraw(cx + Math.round(r * 0.15), cy + Math.round(r * 0.05), cx + Math.round(r * 0.6), cy + Math.round(r * 0.55), '#180c0c', 1);
      lineDraw(cx + Math.round(r * 0.15), cy + Math.round(r * 0.05), cx - Math.round(r * 0.25), cy + Math.round(r * 0.55), '#2a1414', 1);
      lineDraw(cx - Math.round(r * 0.6), cy - Math.round(r * 0.45), cx + Math.round(r * 0.1), cy + Math.round(r * 0.08), 'rgba(255,255,255,0.45)', 1);
    } else if (t != null && Math.sin(t * 5.2 + (seed || 0) * 1.9) > 0.62) {
      const sx = cx + Math.round(r * 0.3), sy = cy - Math.round(r * 0.35);
      R(sx - 2, sy, 5, 1, '#ffffff');
      R(sx, sy - 2, 1, 5, '#ffffff');
    }
  }

  const GEMSET = {
    key: 'gemset', label: 'Jalokivien istutus', short: 'Jalokivet', station: 'bench', needsHeat: false,
    get help() { return GEM_HELP[this.sub] || GEM_HELP.place; },
    enter() {
      this.ended = false; this.endT = -1;
      F.h = Math.min(num(F.h, 0), 0.1);
      this.zcx = 258; this.zcy = 186;
      this.spares = 2;
      this.crackedTotal = 0;
      this.idx = 0;
      this.pauseT = 0;
      this.last = null; this.lastT = 9;
      this.sockets = GEM_DEFS.map((g, i) => ({
        i, g, st: 'pending', score: 0, offX: 0, offY: 0, crooked: false, scratches: [],
      }));
      this.startSocket(0);
    },
    startSocket(i) {
      this.idx = i;
      if (i >= this.sockets.length) {
        this.endT = 0.75;
        return;
      }
      this.sub = 'place';
      this.ph = rnd(0, TAU);
      this.waitRelease = held() || keyHeld('Space');
      this.pressing = false;
      this.press = 0;
      this.pressSrc = null;
      this.prongIdx = 0;
      this.prongs = [false, false, false, false];
      this.curPlaceScore = 100;
      this.curProngScores = [];
      this.curLoosePen = 0;
      this.curScratchPen = 0;
      this.flashT = 0;
    },
    gemPos() {
      const sock = this.sockets[this.idx];
      if (!sock) return { x: this.zcx, y: this.zcy };
      const g = sock.g, t = num(F.t, 0);
      const bx = clamp(S.input.x, 90, 426);
      const by = clamp(S.input.y, 132, 268);
      const tx = Math.sin(t * g.f1 + this.ph) * g.sway + Math.cos(t * g.f2 + this.ph * 1.7) * (g.sway * 0.55);
      const ty = Math.cos(t * (g.f1 * 1.13) + this.ph * 0.6) * (g.sway * 0.85) + Math.sin(t * (g.f2 * 0.91) + this.ph * 2.1) * (g.sway * 0.5);
      return { x: bx + tx, y: by + ty };
    },
    update(dt) {
      if (this.ended) return;
      this.lastT += dt;
      if (this.flashT > 0) this.flashT = Math.max(0, this.flashT - dt);
      if (this.endT >= 0) {
        this.endT -= dt;
        if (this.endT < 0) this.finish();
        return;
      }
      if (this.pauseT > 0) {
        this.pauseT -= dt;
        if (this.pauseT <= 0) this.startSocket(this.idx + 1);
        return;
      }
      const sock = this.sockets[this.idx];
      if (!sock) { this.finish(); return; }
      if (this.waitRelease) {
        if (!held() && !keyHeld('Space')) this.waitRelease = false;
        else return;
      }
      if (this.sub === 'place') this.updPlace(sock);
      else if (this.sub === 'prong') this.updProng(sock, dt);
    },
    updPlace(sock) {
      if (!((clicked() && inArea()) || key('Space'))) return;
      const g = sock.g;
      const p = this.gemPos();
      const dx = p.x - this.zcx, dy = p.y - this.zcy;
      const d = Math.hypot(dx, dy);
      if (d <= 5) {
        this.curPlaceScore = 100;
        sock.offX = dx; sock.offY = dy;
        this.sub = 'prong';
        this.waitRelease = true;
        this.flashT = 0.25;
        sfx('gemSet');
        burst(this.zcx, this.zcy, 18, { colors: ['#fff6c8', '#ffd860', '#ffffff'], speed: 120, life: 0.5 });
        floatT('Täydellinen asettelu!', this.zcx, this.zcy - 36, '#9fe07a');
        setLast(this, 'Täydellinen!', '#ffe08a');
      } else if (d <= 12) {
        this.curPlaceScore = Math.round(lerp(82, 54, (d - 5) / 7));
        sock.offX = dx; sock.offY = dy;
        if (d > 9) {
          sock.crooked = true;
          addFlaw('Vino jalokivi', this.zcx, this.zcy - 18);
        }
        this.sub = 'prong';
        this.waitRelease = true;
        this.flashT = 0.2;
        sfx('gemSet', { pitch: 0.88, vol: 0.85 });
        burst(this.zcx, this.zcy, 8, { colors: SPARKS, speed: 80, life: 0.35 });
        floatT(d > 9 ? 'Vino jalokivi!' : 'Hieman vino', this.zcx, this.zcy - 36, d > 9 ? '#ff9a4a' : '#ffd27a');
        setLast(this, d > 9 ? 'Vino!' : 'Hieman vino', d > 9 ? '#ff9a4a' : '#ffd27a');
      } else if (d <= 20) {
        sfx('clang'); shake(2);
        addFlaw('Naarmu istutuksessa', p.x, p.y - 10);
        this.curScratchPen += 8;
        sock.scratches.push({ x: clamp(dx, -26, 26), y: clamp(dy, -26, 26) });
        burst(p.x, p.y, 10, { colors: ['#ffd860', '#ffffff'], speed: 95, life: 0.35 });
        floatT('Lipesi! Naarmu istutuksessa', this.zcx, this.zcy - 36, '#ff9a4a');
        setLast(this, 'Lipesi!', '#ff9a4a');
      } else {
        // Yli 20 px: kivi putoaa ja halkeaa
        this.crackedTotal++;
        sfx('gemCrack'); shake(5);
        burst(p.x, p.y, 26, { colors: [g.col, g.hi, g.lo, '#ffffff'], speed: 160, life: 0.65, gravity: 240 });
        if (this.spares > 0) {
          this.spares--;
          floatT('Kivi putosi ja halkesi! Varakivi käytetty!', this.zcx, this.zcy - 36, '#ff6a4a');
          setLast(this, 'Varakivi!', '#ff6a4a');
          this.waitRelease = true;
        } else {
          addFlaw('Haljennut jalokivi', this.zcx, this.zcy - 20);
          addFlaw('Puuttuva jalokivi', this.zcx, this.zcy - 6);
          sock.st = 'missing';
          sock.score = 0;
          floatT('Kivi halkesi! Pesä jäi tyhjäksi!', this.zcx, this.zcy - 36, '#ff4a3a');
          setLast(this, 'Puuttuu!', '#ff4a3a');
          this.pauseT = 0.75;
        }
      }
    },
    updProng(sock, dt) {
      const g = sock.g;
      const winLo = g.winLo, winHi = g.winLo + g.winW;
      if (!this.pressing) {
        const sp = key('Space'), ms = clicked() && inArea();
        if (sp || ms) {
          this.pressing = true;
          this.press = 0;
          this.pressSrc = sp ? 'key' : 'mouse';
        }
        return;
      }
      const stillDown = this.pressSrc === 'key' ? keyHeld('Space') : held();
      if (stillDown) {
        this.press += g.rate * dt;
        if (this.press >= 1.0) {
          this.crackProng(sock);
        }
        return;
      }
      // Päästettiin irti: arvioi paine
      const v = this.press;
      this.pressing = false;
      this.press = 0;
      if (v > winHi) {
        this.crackProng(sock);
      } else if (v >= winLo) {
        const center = (winLo + winHi) / 2;
        const dist = Math.abs(v - center) / Math.max(0.01, g.winW / 2);
        const pq = lerp(100, 84, dist);
        this.prongs[this.prongIdx] = true;
        this.curProngScores.push(pq);
        const dir = PRONG_DIRS[this.prongIdx];
        const px = this.zcx + sock.offX + dir.dx * (g.r + 2);
        const py = this.zcy + sock.offY + dir.dy * (g.r + 2);
        sfx('gemSet', { pitch: 1 + this.prongIdx * 0.06 });
        burst(px, py, 14, { colors: ['#fff6c8', '#ffd860', '#ffffff'], speed: 105, life: 0.45 });
        floatT(dist < 0.45 ? 'Täydellinen kynsi!' : 'Kynsi kiinni!', px, py - 14, dist < 0.45 ? '#ffe08a' : '#9fe07a');
        setLast(this, dist < 0.45 ? 'Täydellinen!' : 'Hyvä!', dist < 0.45 ? '#ffe08a' : '#9fe07a');
        this.prongIdx++;
        if (this.prongIdx >= 4) {
          const score = clamp(0.42 * this.curPlaceScore + 0.58 * avg(this.curProngScores) - this.curLoosePen - this.curScratchPen, 0, 100);
          sock.st = 'set';
          sock.score = score;
          this.flashT = 0.35;
          burst(this.zcx, this.zcy, 22, { colors: [g.hi, '#fff6c8', '#ffd860', '#ffffff'], speed: 140, life: 0.6 });
          floatT(g.name + ' istutettu!', this.zcx, this.zcy - 40, '#9fe07a');
          setLast(this, 'Istutettu!', '#9fe07a');
          this.pauseT = 0.6;
        }
      } else {
        // Liian aikaisin -> löysä kynsi (-6 p), yritä uudelleen
        this.curLoosePen += 6;
        sfx('click', { pitch: 0.72 });
        floatT('Löysä kynsi! (-6 p)', this.zcx, this.zcy - 36, '#ffd27a');
        setLast(this, 'Löysä!', '#ffd27a');
      }
    },
    crackProng(sock) {
      const g = sock.g;
      this.pressing = false;
      this.press = 0;
      this.crackedTotal++;
      sfx('gemCrack'); shake(5);
      burst(this.zcx, this.zcy, 28, { colors: [g.col, g.hi, g.lo, '#ffffff'], speed: 175, life: 0.7, gravity: 220 });
      if (this.spares > 0) {
        this.spares--;
        floatT('Jalokivi halkesi! Varakivi käytetty!', this.zcx, this.zcy - 36, '#ff6a4a');
        setLast(this, 'Varakivi!', '#ff6a4a');
        this.sub = 'place';
        this.waitRelease = true;
        this.prongIdx = 0;
        this.prongs = [false, false, false, false];
        this.curPlaceScore = 100;
        this.curProngScores = [];
        this.curLoosePen = 0;
        sock.offX = 0;
        sock.offY = 0;
        sock.crooked = false;
      } else {
        addFlaw('Haljennut jalokivi', this.zcx, this.zcy - 18);
        sock.st = 'cracked';
        sock.score = 15;
        floatT('Jalokivi halkesi! Varakivet loppu!', this.zcx, this.zcy - 36, '#ff4a3a');
        setLast(this, 'Haljennut!', '#ff4a3a');
        this.pauseT = 0.8;
      }
    },
    finish() {
      if (this.ended) return;
      let wSum = 0, sSum = 0, setN = 0, missN = 0;
      for (const s of this.sockets) {
        wSum += s.g.w;
        sSum += s.score * s.g.w;
        if (s.st === 'set') setN++;
        if (s.st === 'missing') missN++;
      }
      const sparesUsed = 2 - this.spares;
      const score = clamp((wSum > 0 ? sSum / wSum : 0) - sparesUsed * 3, 0, 100);
      const notes = [
        'Istutettu ' + setN + ' / 5 jalokiveä' + (this.crackedTotal ? ', halkeamia ' + this.crackedTotal : ', ei halkeamia'),
        'Varakiviä jäljellä ' + this.spares + ' / 2' + (missN ? ', puuttuvia ' + missN : ''),
      ];
      sfx('whoosh');
      endPh(this, score, notes);
    },
    drawCrownStrip(t) {
      S.panel(58, 44, 400, 62, 'dark');
      // Kultaisen kruunun etukaari
      const xs = [114, 186, 258, 330, 402];
      const ys = [86, 82, 79, 82, 86];
      const spireH = [14, 18, 24, 18, 14];
      for (let x = 82; x <= 434; x++) {
        const u = (x - 258) / 176;
        const archY = Math.round(78 + u * u * 10);
        R(x, archY - 8, 1, 18, '#b88218');
        R(x, archY - 8, 1, 2, '#ffe888');
        R(x, archY - 6, 1, 2, '#e8b62c');
        R(x, archY + 8, 1, 2, '#6a460a');
      }
      // 5 sakaraa pesien yllä
      for (let i = 0; i < 5; i++) {
        const sx = xs[i], sy = ys[i], h = spireH[i];
        for (let dy = 0; dy < h; dy++) {
          const hw = Math.max(1, Math.round((1 - dy / h) * (i === 2 ? 12 : 9)));
          R(sx - hw, sy - 8 - dy, hw * 2 + 1, 1, dy > h - 4 ? '#ffe888' : '#d8a424');
        }
        // Kärkihelmi
        disc(sx, sy - 9 - h, i === 2 ? 3 : 2, '#fff098');
      }
      // 5 jalokivipesää
      for (let i = 0; i < 5; i++) {
        const sock = this.sockets[i], sx = xs[i], sy = ys[i];
        const r = i === 2 ? 9 : 7;
        disc(sx, sy, r + 2, '#5a3a08');
        disc(sx, sy, r, '#1a100c');
        if (sock.st === 'set') {
          drawFacetGem(sx, sy, r, sock.g, false, t, i);
        } else if (sock.st === 'cracked') {
          drawFacetGem(sx, sy, r, sock.g, true, null, i);
        } else if (sock.st === 'missing') {
          lineDraw(sx - 4, sy - 4, sx + 4, sy + 4, '#ff5a4a', 1);
          lineDraw(sx + 4, sy - 4, sx - 4, sy + 4, '#ff5a4a', 1);
        }
        if (i === this.idx && this.pauseT <= 0 && this.endT < 0) {
          ringPx(sx, sy, r + 4 + Math.sin(t * 7) * 1.2, '#fff098', 1);
        }
      }
    },
    drawProng(cx, cy, r, k, bent, active, pressFrac) {
      const d = PRONG_DIRS[k];
      // Pituus ja sisäänkääntyminen
      const bend = bent ? 1 : active ? clamp(pressFrac, 0, 1.15) : 0;
      const outer = r + 13 - bend * 10;
      const inner = r + 3 - bend * 7;
      const x0 = cx + d.dx * outer, y0 = cy + d.dy * outer;
      const x1 = cx + d.dx * inner, y1 = cy + d.dy * inner;
      const w = d.dx === 0 ? 7 : Math.max(4, Math.abs(Math.round(x1 - x0)) + 4);
      const h = d.dy === 0 ? 7 : Math.max(4, Math.abs(Math.round(y1 - y0)) + 4);
      const rx = Math.round(Math.min(x0, x1) - (d.dx === 0 ? 3 : 2));
      const ry = Math.round(Math.min(y0, y1) - (d.dy === 0 ? 3 : 2));
      R(rx, ry, w, h, bent ? '#e8b62c' : '#c8921c');
      R(rx + 1, ry + 1, Math.max(1, w - 2), Math.max(1, h - 2), bent ? '#fff098' : '#e8b62c');
      if (active) outline(rx - 1, ry - 1, w + 2, h + 2, '#ffffff');
    },
    draw() {
      if (!this.sockets) return;
      const t = num(F.t, 0);
      this.drawCrownStrip(t);

      // Zoomattu istutusalue keskellä
      S.panel(58, 112, 400, 182, 'dark');
      R(64, 118, 388, 170, '#1c1116');
      outline(64, 118, 388, 170, '#3a222a');

      const sock = this.sockets[this.idx];
      const cx = this.zcx, cy = this.zcy;

      if (sock) {
        const g = sock.g;
        const bezR = g.r + 7;
        // Kultainen pesä
        disc(cx + 2, cy + 3, bezR + 3, 'rgba(0,0,0,0.45)');
        disc(cx, cy, bezR + 2, '#6a460a');
        disc(cx, cy, bezR, '#d8a424');
        ringPx(cx, cy, bezR - 1, '#fff098', 1);
        disc(cx, cy, g.r + 1, '#120a08');
        ringPx(cx, cy, g.r + 1, '#5a3a08', 1);

        // Mahdolliset naarmut pesässä
        for (const sc of sock.scratches) {
          lineDraw(cx + sc.x - 4, cy + sc.y - 2, cx + sc.x + 5, cy + sc.y + 3, '#fff0b8', 1);
          lineDraw(cx + sc.x - 4, cy + sc.y - 1, cx + sc.x + 5, cy + sc.y + 4, '#4a3008', 1);
        }

        // 4 kultakynttä (jos place-vaiheessa, kaikki auki; prong-vaiheessa piirretään kiven päälle taivutetut)
        if (this.sub === 'place') {
          for (let k = 0; k < 4; k++) this.drawProng(cx, cy, g.r, k, false, false, 0);
          // Kohderengas
          const gp = this.gemPos();
          const dist = Math.hypot(gp.x - cx, gp.y - cy);
          const ringC = dist <= 5 ? '#7fe07a' : dist <= 12 ? '#ffd27a' : 'rgba(255,240,200,0.5)';
          ringPx(cx, cy, 5, ringC, dist <= 5 ? 2 : 1);
          R(cx - 2, cy, 5, 1, ringC); R(cx, cy - 2, 1, 5, ringC);
          if (this.pauseT <= 0) {
            // Jalokivi seuraa hiirtä + tärinä
            drawFacetGem(gp.x, gp.y, g.r, g, false, t, this.idx);
            // Pieni kohdistuspiste kiven keskellä
            R(Math.round(gp.x), Math.round(gp.y), 1, 1, dist <= 5 ? '#7fe07a' : '#ffffff');
          }
          txt(this.pauseT > 0 ? 'Pesä jäi tyhjäksi!' : (dist <= 5 ? 'Täydellinen kohta - laske nyt!' : 'Kohdista ' + g.name.toLowerCase() + ' pesään'), cx, 124, { align: 'center', color: this.pauseT > 0 ? '#ff5a4a' : (dist <= 5 ? '#9fe07a' : '#ffe08a') });
        } else {
          // Prong-vaihe: kivi istuu pesässä, taivutetaan 4 kynttä
          const gx = cx + sock.offX, gy = cy + sock.offY;
          const cracked = sock.st === 'cracked';
          if (sock.st !== 'missing') drawFacetGem(gx, gy, g.r, g, cracked, t, this.idx);
          const winHi = g.winLo + g.winW;
          const pFrac = winHi > 0 ? this.press / winHi : 0;
          for (let k = 0; k < 4; k++) {
            const active = this.pauseT <= 0 && k === this.prongIdx;
            this.drawProng(cx, cy, g.r, k, this.prongs[k], active, pFrac);
          }
          const pn = PRONG_DIRS[Math.min(3, this.prongIdx)].name;
          txt(this.pauseT > 0 ? (sock.st === 'set' ? 'Jalokivi istutettu!' : 'Jalokivi haljennut!') : 'Taivuta kynsi: ' + pn + ' (' + (this.prongIdx + 1) + '/4)', cx, 124, { align: 'center', color: '#ffe08a' });

          // Painemittari pesän alla
          const bx = 118, by = 252, bw = 280, bh = 14;
          R(bx - 2, by - 2, bw + 4, bh + 4, '#0c0806');
          R(bx, by, bw, bh, '#241818');
          const xLo = bx + Math.round(g.winLo * bw);
          const xHi = bx + Math.round((g.winLo + g.winW) * bw);
          // Keltainen alku (liian löysä), vihreä ikkuna, punainen vaara-alue
          R(bx, by, xLo - bx, bh, 'rgba(210,170,80,0.22)');
          R(xLo, by, Math.max(2, xHi - xLo), bh, 'rgba(110,224,110,0.58)');
          R(xHi, by, Math.max(2, bx + bw - xHi), bh, 'rgba(235,64,54,0.55)');
          R(xLo, by - 2, 1, bh + 4, '#9fe07a');
          R(xHi, by - 2, 1, bh + 4, '#ff5a4a');
          // Nykyinen paine
          const fillW = Math.round(clamp(this.press, 0, 1) * bw);
          const pCol = this.press > winHi ? '#ff4a3a' : this.press >= g.winLo ? '#9fe07a' : '#ffd27a';
          if (fillW > 0) R(bx, by + 2, fillW, bh - 4, pCol);
          R(bx + fillW - 1, by - 2, 2, bh + 4, '#ffffff');
          txt('Löysä', bx + 2, by + 17, { color: '#c8b08a' });
          txt('Täydellinen', Math.round((xLo + xHi) / 2), by + 17, { align: 'center', color: '#9fe07a' });
          txt('Halkeaa!', bx + bw, by + 17, { align: 'right', color: '#ff6a5a' });
        }

        if (this.flashT > 0) {
          ringPx(cx, cy, bezR + 5 + (0.35 - this.flashT) * 24, 'rgba(255,246,200,' + clamp(this.flashT * 3, 0, 0.9).toFixed(2) + ')', 2);
        }
      } else {
        txt('Kaikki jalokivet käsitelty!', cx, cy - 6, { align: 'center', scale: 2, color: '#9fe07a' });
      }

      // Oikea paneeli
      rightPanel('Jalokivien istutus');
      const curNum = Math.min(5, this.idx + 1);
      const doneN = this.sockets.filter((s) => s.st !== 'pending').length;
      label('Kivi', 64); txt(curNum + ' / 5', 622, 64, { align: 'right' });
      S.bar(480, 74, 142, 5, doneN / 5, '#ffd27a');
      if (sock) {
        txt(sock.g.name, 480, 86, { color: sock.g.hi });
        if (this.idx === 2) txt('Suurin ja herkin!', 480, 96, { color: '#ff9a8a' });
      }
      label('Varakivet', 112); txt(this.spares + ' / 2', 622, 112, { align: 'right', color: this.spares > 0 ? '#9fe07a' : '#ff5a4a' });
      for (let k = 0; k < 2; k++) {
        const sx = 490 + k * 20, sy = 128;
        if (k < this.spares) drawFacetGem(sx, sy, 5, sock ? sock.g : GEM_DEFS[2], false, t, k + 10);
        else { ringPx(sx, sy, 5, '#4a3830', 1); lineDraw(sx - 3, sy - 3, sx + 3, sy + 3, '#6a4040', 1); }
      }
      label('Vaihe', 146);
      if (this.sub === 'place') {
        txt('1. Asettelu', 480, 158, { color: '#ffe08a' });
        txt('Keskitä kivi pesään', 480, 170, { color: '#c8b08a' });
        txt('ja klikkaa / Välilyönti.', 480, 180, { color: '#c8b08a' });
        if (sock) {
          const gp = this.gemPos();
          const d = Math.round(Math.hypot(gp.x - cx, gp.y - cy));
          txt('Etäisyys: ' + d + ' px', 480, 196, { color: d <= 5 ? '#9fe07a' : d <= 12 ? '#ffd27a' : '#ff8a6a' });
        }
      } else {
        txt('2. Kynsien taivutus', 480, 158, { color: '#ffe08a' });
        for (let k = 0; k < 4; k++) {
          R(480 + k * 22, 170, 18, 7, this.prongs[k] ? '#9fe07a' : k === this.prongIdx ? '#ffd27a' : '#3a2a20');
        }
        txt('Pidä pohjassa ja', 480, 184, { color: '#c8b08a' });
        txt('vapauta vihreällä!', 480, 194, { color: '#9fe07a' });
        txt('Punainen = halkeaa!', 480, 206, { color: '#ff6a5a' });
      }
      if (this.last && this.lastT < 1.3) txt(this.last.t, 551, 228, { align: 'center', scale: 2, color: this.last.c });
      txt('Halkeamia: ' + this.crackedTotal, 480, 258, { color: this.crackedTotal ? '#ff6a5a' : '#8a7a60' });
    },
  };

  // =====================================================================
  // 7. KAHVAN KIINNITYS
  // =====================================================================
  const HILT_MATS_FALLBACK = [
    { id: 'oak',     name: 'Tammi',          cost: 0,  colors: ['#4a2e14', '#7a4e26', '#a8723c'], beauty: 0.45, durability: 0.85, desc: 'Vahva ja luotettava tammivarsi (ilmainen).' },
    { id: 'leather', name: 'Nahkakääre',     cost: 6,  colors: ['#3a1d14', '#6b3622', '#9a5436'], beauty: 0.72, durability: 0.78, desc: 'Pitävä ja tyylikäs nahkakääre (+kauneus).' },
    { id: 'bone',    name: 'Luu & messinki', cost: 14, colors: ['#8a806e', '#cfc4aa', '#f2ead8'], beauty: 0.96, durability: 0.70, desc: 'Hienostunut luukahva messinkirenkain (huippukauneus).' },
  ];
  function hiltMats() {
    const src = S.data && Array.isArray(S.data.HILT_MATERIALS) && S.data.HILT_MATERIALS.length ? S.data.HILT_MATERIALS : HILT_MATS_FALLBACK;
    return src;
  }
  function playerMoney() {
    return S.state && typeof S.state.money === 'number' && isFinite(S.state.money) ? S.state.money : 0;
  }
  const HILT_HELP = {
    pick: ['Valitse kahvan materiaali: ilmainen Tammi on aina käytettävissä, kalliimmat vaihtoehdot nostavat esineen kauneutta.',
      '1/2/3 tai klikkaus: valitse materiaali | Enter: kiinnitä | Esc: luovu'],
    align: ['Kohdista kahva metalliruodon jatkoksi vihreälle keskilinjalle. Varo käden sivuttaisheiluntaa ja kiinnitä klikkaamalla tai välilyönnillä.',
      'Hiiri: kohdista | Klikkaus / Välilyönti: kiinnitä kahva | Esc: luovu'],
    wedge: ['Lyö kiila pohjaan 3 ajoitetulla lyönnillä, kun kutistuva rengas osuu sisäympyrään. Liian aikainen voi halkaista kahvan, myöhäinen jättää sen löysäksi.',
      'Klikkaus / Välilyönti: lyö kiilaa | Esc: luovu'],
  };

  function drawHiltHandle(cx, y, w, h, mat) {
    const cols = (mat && mat.colors) || ['#4a2e14', '#7a4e26', '#a8723c'];
    const c0 = cols[0], c1 = cols[1], c2 = cols[2];
    const x = Math.round(cx - w / 2), yy = Math.round(y);
    R(x + 2, yy + 2, w, h, 'rgba(0,0,0,0.35)');
    R(x, yy, w, h, c0);
    R(x + 2, yy + 1, Math.max(2, w - 4), Math.max(2, h - 2), c1);
    R(x + 3, yy + 2, Math.max(1, Math.floor(w * 0.28)), Math.max(2, h - 4), c2);
    if (mat && mat.id === 'leather') {
      // Nahkakääreen vinot nauhat
      for (let ry = yy + 6; ry < yy + h - 5; ry += 7) {
        R(x + 1, ry, w - 2, 2, c0);
        R(x + 2, ry + 2, w - 4, 1, c2);
      }
    } else if (mat && mat.id === 'bone') {
      // Messinkirenkaat ylä-, keski- ja alapäässä
      for (const ry of [yy + 3, yy + Math.floor(h / 2) - 2, yy + h - 7]) {
        R(x - 1, ry, w + 2, 4, '#b8861e');
        R(x, ry + 1, w, 1, '#ffe08a');
      }
    } else {
      // Tammen puunsyyt
      for (let gx = x + 4; gx < x + w - 3; gx += 4) {
        R(gx, yy + 4, 1, h - 8, c0);
      }
    }
    // Pieni metalliholkki yläpäässä
    R(x - 2, yy - 2, w + 4, 4, '#6e6a64');
    R(x - 1, yy - 1, w + 2, 1, '#b8b4ac');
  }

  function drawHiltBlade(cx, yBot) {
    const id = F.itemId || '';
    const mHi = mcol(0, 1.2), mMid = mcol(0, 0.95), mLo = mcol(0, 0.62);
    if (id === 'axe' || id === 'waraxe') {
      // Kirveen terä päässä
      R(cx - 8, yBot - 44, 16, 44, mMid);
      R(cx - 6, yBot - 42, 4, 40, mHi);
      for (let dy = 0; dy < 38; dy++) {
        const w = Math.round(14 + Math.sin((dy / 38) * Math.PI) * 28);
        R(cx + 8, yBot - 42 + dy, w, 1, dy < 6 || dy > 32 ? mLo : mMid);
        R(cx + 8 + w - 2, yBot - 42 + dy, 2, 1, mHi);
        if (id === 'waraxe') {
          R(cx - 8 - w, yBot - 42 + dy, w, 1, dy < 6 || dy > 32 ? mLo : mMid);
          R(cx - 8 - w, yBot - 42 + dy, 2, 1, mHi);
        }
      }
    } else if (id === 'mace') {
      // Nuijan pää
      disc(cx, yBot - 28, 20, mLo);
      disc(cx, yBot - 28, 17, mMid);
      disc(cx - 4, yBot - 32, 7, mHi);
      for (let a = 0; a < TAU; a += TAU / 6) {
        R(Math.round(cx + Math.cos(a) * 20) - 2, Math.round(yBot - 28 + Math.sin(a) * 20) - 2, 5, 5, mHi);
      }
    } else if (id === 'shovel') {
      // Lapion terä
      R(cx - 26, yBot - 52, 52, 44, mMid);
      R(cx - 24, yBot - 50, 10, 40, mHi);
      R(cx - 26, yBot - 52, 52, 2, mLo);
      R(cx - 10, yBot - 8, 20, 8, mLo);
    } else {
      // Miekan / tikarin / sirpin terä ja väistin
      const bw = id === 'dagger' ? 14 : 20;
      R(cx - bw / 2, yBot - 64, bw, 56, mMid);
      R(cx - bw / 2 + 2, yBot - 62, Math.max(2, bw / 4), 52, mHi);
      R(cx - 1, yBot - 60, 2, 50, mLo);
      // Väistin
      R(cx - 32, yBot - 8, 64, 8, mLo);
      R(cx - 30, yBot - 7, 60, 3, mHi);
    }
    // Ruoto (tang) alaspäin
    R(cx - 5, yBot, 10, 44, mLo);
    R(cx - 3, yBot, 4, 42, mMid);
    R(cx - 2, yBot + 2, 1, 38, mHi);
  }

  const HILT = {
    key: 'hilt', label: 'Kahvan kiinnitys', short: 'Kahva', station: 'bench', needsHeat: false,
    get help() { return HILT_HELP[this.sub] || HILT_HELP.pick; },
    enter() {
      this.ended = false; this.endT = -1;
      F.h = Math.min(num(F.h, 0), 0.1);
      this.mats = hiltMats();
      this.selIdx = 0;
      this.mat = this.mats[0];
      this.sub = 'pick';
      this.cx = 258;
      this.swayPh = rnd(0, TAU);
      this.alignOff = 0;
      this.alignScore = 100;
      this.crooked = false;
      this.waitRelease = false;
      this.wedgeIdx = 0;
      this.wedgeTotal = 3;
      this.wedgeQ = [];
      this.wedgeDepth = 0;
      this.ring = null;
      this.gap = 0;
      this.earlyN = 0;
      this.looseN = 0;
      this.cracked = false;
      this.loose = false;
      this.hitFlash = 0;
      this.last = null; this.lastT = 9;
    },
    canAfford(mat) {
      const c = num(mat && mat.cost, 0);
      return c <= 0 || playerMoney() >= c;
    },
    selectMat(i) {
      if (i < 0 || i >= this.mats.length) return;
      this.selIdx = i;
      sfx('click', { vol: 0.55 });
    },
    confirmMat() {
      const mat = this.mats[this.selIdx];
      if (!mat) return;
      if (!this.canAfford(mat)) {
        sfx('error');
        floatT('Ei tarpeeksi rahaa!', 258, 92, '#ff6a4a');
        setLast(this, 'Ei rahaa!', '#ff6a4a');
        return;
      }
      const c = num(mat.cost, 0);
      if (c > 0 && S.state && typeof S.state.money === 'number') {
        S.state.money = Math.max(0, S.state.money - c);
      }
      this.mat = mat;
      F.hiltMat = mat.id;
      sfx('pickup');
      floatT(mat.name + ' valittu', 258, 92, '#ffe08a');
      this.sub = 'align';
      this.waitRelease = held() || keyHeld('Space');
    },
    handleX() {
      const t = num(F.t, 0);
      const bx = clamp(S.input.x, 124, 392);
      const sway = Math.sin(t * 2.7 + this.swayPh) * 9.5 + Math.cos(t * 4.4 + this.swayPh * 1.6) * 4.5;
      return bx + sway;
    },
    update(dt) {
      if (this.ended) return;
      this.lastT += dt;
      if (this.hitFlash > 0) this.hitFlash = Math.max(0, this.hitFlash - dt);
      if (this.endT >= 0) {
        this.endT -= dt;
        if (this.endT < 0) this.finish();
        return;
      }
      if (this.waitRelease) {
        if (!held() && !keyHeld('Space')) this.waitRelease = false;
        else return;
      }
      if (this.sub === 'pick') this.updPick();
      else if (this.sub === 'align') this.updAlign();
      else if (this.sub === 'wedge') this.updWedge(dt);
    },
    updPick() {
      if (key('Digit1')) this.selectMat(0);
      if (key('Digit2') && this.mats.length > 1) this.selectMat(1);
      if (key('Digit3') && this.mats.length > 2) this.selectMat(2);
      if (enterKey()) { this.confirmMat(); return; }
      if (clicked() && inArea()) {
        const mx = S.input.x, my = S.input.y;
        const cw = 122, ch = 166, gap = 10;
        const x0 = Math.round(258 - (this.mats.length * cw + (this.mats.length - 1) * gap) / 2);
        const y0 = 96;
        for (let i = 0; i < this.mats.length; i++) {
          const cx0 = x0 + i * (cw + gap);
          if (mx >= cx0 && mx <= cx0 + cw && my >= y0 && my <= y0 + ch) {
            if (this.selIdx === i) this.confirmMat();
            else this.selectMat(i);
            break;
          }
        }
      }
    },
    updAlign() {
      if (!((clicked() && inArea()) || key('Space'))) return;
      const hx = this.handleX();
      const dx = hx - this.cx;
      const adx = Math.abs(dx);
      this.alignOff = dx;
      if (adx <= 4) {
        this.alignScore = 100;
        sfx('woodHit');
        burst(this.cx, 184, 14, { colors: ['#ffe08a', '#9fe07a', '#ffffff'], speed: 100, life: 0.45 });
        floatT('Täydellinen suoristus!', this.cx, 136, '#9fe07a');
        setLast(this, 'Suorassa!', '#9fe07a');
      } else if (adx <= 10) {
        this.alignScore = 75;
        sfx('woodHit', { pitch: 0.92 });
        burst(this.cx + dx, 184, 8, { colors: ['#ffd27a', '#c8a060'], speed: 75, life: 0.35 });
        floatT('Hyvä kohdistus', this.cx, 136, '#ffd27a');
        setLast(this, 'Hyvä', '#ffd27a');
      } else {
        this.alignScore = 45;
        this.crooked = true;
        addFlaw('Vino varsi', this.cx, 166);
        sfx('hammerMiss'); shake(2);
        floatT('Vino varsi!', this.cx, 136, '#ff6a4a');
        setLast(this, 'Vino!', '#ff6a4a');
      }
      this.sub = 'wedge';
      this.waitRelease = true;
      this.gap = 0.45;
      this.ring = null;
    },
    updWedge(dt) {
      if (this.wedgeIdx >= this.wedgeTotal) return;
      if (!this.ring) {
        this.gap -= dt;
        if (this.gap <= 0) {
          this.ring = { t: 0, T: 0.68 - this.wedgeIdx * 0.05 };
        }
        return;
      }
      const rg = this.ring;
      rg.t += dt;
      const gw = 0.095 * uv('hammer');
      if ((clicked() && inArea()) || key('Space')) this.hitWedge(rg.t - rg.T);
      else if (rg.t > rg.T + gw + 0.09) this.hitWedge(null);
    },
    hitWedge(e) {
      const G = grade(e);
      const gw = 0.095 * uv('hammer');
      this.ring = null;
      this.gap = 0.42;
      this.hitFlash = 0.28;
      const wx = this.cx + clamp(this.alignOff, -16, 16);
      const wy = 244 - Math.round(this.wedgeDepth * 16);
      const cols = (this.mat && this.mat.colors) || ['#4a2e14', '#7a4e26', '#a8723c'];
      if (G.g === 'perfect') {
        this.wedgeQ.push(100);
        this.wedgeDepth = Math.min(1, this.wedgeDepth + 1 / 3);
        sfx('hammerPerfect');
        sfx('woodHit', { vol: 0.7 });
        shake(3);
        burst(wx, wy, 16, { colors: ['#ffe08a', '#fff6c8', cols[2]], speed: 120, life: 0.45 });
        floatT('Täydellinen kiilalyönti!', wx, wy - 18, '#ffe08a');
        setLast(this, 'Täydellinen!', '#ffe08a');
      } else if (G.g === 'good') {
        this.wedgeQ.push(78);
        this.wedgeDepth = Math.min(1, this.wedgeDepth + 0.28);
        sfx('woodHit');
        shake(2);
        burst(wx, wy, 9, { colors: ['#ffd27a', cols[2]], speed: 85, life: 0.35 });
        floatT('Hyvä lyönti', wx, wy - 18, '#9fe07a');
        setLast(this, 'Hyvä', '#9fe07a');
      } else if (G.g === 'early') {
        this.wedgeQ.push(35);
        this.wedgeDepth = Math.min(1, this.wedgeDepth + 0.18);
        this.earlyN++;
        sfx('hammerMiss');
        shake(3);
        burst(wx, wy, 10, { colors: [cols[1], cols[0], '#ff9a4a'], speed: 100, life: 0.4 });
        if (!this.cracked && (e < -gw * 1.35 || this.earlyN >= 2)) {
          this.cracked = true;
          addFlaw('Haljennut kahva', wx, wy - 8);
          floatT('Haljennut kahva!', wx, wy - 18, '#ff5a4a');
          setLast(this, 'Halkesi!', '#ff5a4a');
        } else {
          floatT('Liian aikaisin!', wx, wy - 18, '#ff9a4a');
          setLast(this, 'Aikaisin!', '#ff9a4a');
        }
      } else {
        this.wedgeQ.push(G.g === 'miss' ? 0 : 35);
        this.wedgeDepth = Math.min(1, this.wedgeDepth + (G.g === 'miss' ? 0.05 : 0.16));
        this.looseN++;
        if (!this.loose) {
          this.loose = true;
          addFlaw('Löysä kahva', wx, wy - 8);
        }
        sfx(G.g === 'miss' ? 'whoosh' : 'hammerMiss');
        shake(1);
        floatT(G.g === 'miss' ? 'Ohi - löysä kahva!' : 'Myöhässä - löysä!', wx, wy - 18, '#ff6a4a');
        setLast(this, 'Löysä!', '#ff6a4a');
      }
      this.wedgeIdx++;
      if (this.wedgeIdx >= this.wedgeTotal) {
        this.endT = 0.75;
      }
    },
    finish() {
      if (this.ended) return;
      const mat = this.mat || this.mats[0];
      if (!F.hiltMat && mat) F.hiltMat = mat.id;
      const wedgeAvg = this.wedgeQ.length ? avg(this.wedgeQ) : 0;
      const score = clamp(0.30 * this.alignScore + 0.62 * wedgeAvg + 8 * num(mat && mat.beauty, 0.45), 0, 100);
      const notes = [
        'Kahva: ' + (mat ? mat.name : 'Tammi') + ', suoristus ' + Math.round(this.alignScore) + '%',
        'Kiilaus ' + Math.round(wedgeAvg) + '%' + (this.cracked ? ', haljennut' : this.loose ? ', löysä' : ', tukeva kiinnitys'),
      ];
      sfx('whoosh');
      endPh(this, score, notes);
    },
    drawPick() {
      S.panel(58, 46, 400, 246, 'dark');
      txt('Valitse kahvan materiaali', 258, 56, { align: 'center', scale: 2, color: '#ffe08a' });
      txt('Rahat: ' + playerMoney() + ' mk', 258, 78, { align: 'center', color: '#c8b08a' });
      const cw = 122, ch = 166, gap = 10;
      const x0 = Math.round(258 - (this.mats.length * cw + (this.mats.length - 1) * gap) / 2);
      const y0 = 96;
      const mx = S.input.x, my = S.input.y;
      for (let i = 0; i < this.mats.length; i++) {
        const m = this.mats[i];
        const cx0 = x0 + i * (cw + gap);
        const sel = i === this.selIdx;
        const afford = this.canAfford(m);
        const hov = mx >= cx0 && mx <= cx0 + cw && my >= y0 && my <= y0 + ch;
        R(cx0, y0, cw, ch, sel ? '#2a2018' : hov ? '#221a14' : '#18120e');
        outline(cx0, y0, cw, ch, sel ? '#ffd27a' : afford ? '#4a3828' : '#5a2824');
        txt((i + 1) + '. ' + m.name, cx0 + cw / 2, y0 + 8, { align: 'center', color: sel ? '#ffe08a' : '#e8dcc8' });
        drawHiltHandle(cx0 + cw / 2, y0 + 28, 22, 58, m);
        const costStr = num(m.cost, 0) <= 0 ? 'Ilmainen' : m.cost + ' mk';
        txt(costStr, cx0 + cw / 2, y0 + 94, { align: 'center', color: !afford ? '#ff5a4a' : num(m.cost, 0) <= 0 ? '#9fe07a' : '#ffd27a' });
        txt('Kauneus', cx0 + 8, y0 + 110, { color: '#c8b08a' });
        S.bar(cx0 + 8, y0 + 120, cw - 16, 4, num(m.beauty, 0.5), '#ffd27a');
        txt('Kestävyys', cx0 + 8, y0 + 130, { color: '#c8b08a' });
        S.bar(cx0 + 8, y0 + 140, cw - 16, 4, num(m.durability, 0.7), '#9fe07a');
        if (!afford) txt('Ei varaa', cx0 + cw / 2, y0 + 151, { align: 'center', color: '#ff5a4a' });
        else if (sel) txt('Valittu', cx0 + cw / 2, y0 + 151, { align: 'center', color: '#9fe07a' });
      }
      const cur = this.mats[this.selIdx];
      if (cur && cur.desc) txt(cur.desc, 258, 272, { align: 'center', color: '#c8b08a' });
    },
    drawAlign() {
      S.panel(58, 46, 400, 246, 'dark');
      R(64, 52, 388, 234, '#201610');
      outline(64, 52, 388, 234, '#3e2c1e');
      const cx = this.cx;
      // Vihreä keskilinja
      for (let yy = 66; yy < 276; yy += 6) R(cx, yy, 1, 3, 'rgba(127,224,122,0.75)');
      R(cx - 4, 186, 9, 1, 'rgba(127,224,122,0.55)');
      // Metalliterä ja ruoto
      drawHiltBlade(cx, 146);
      // Hiirtä seuraava kahva + sivuttaisheilunta
      const hx = this.handleX();
      const adx = Math.abs(hx - cx);
      drawHiltHandle(hx, 184, 24, 78, this.mat);
      // Kohdistusnuoli
      const col = adx <= 4 ? '#9fe07a' : adx <= 10 ? '#ffd27a' : '#ff6a4a';
      R(Math.round(hx), 174, 1, 8, col);
      R(Math.round(hx) - 2, 178, 5, 1, col);
      txt(adx <= 4 ? 'Täydellinen linja - kiinnitä!' : 'Kohdista kahva keskilinjalle', cx, 58, { align: 'center', color: col });
      txt('Poikkeama: ' + Math.round(adx) + ' px', cx, 270, { align: 'center', color: col });
    },
    drawWedge() {
      S.panel(58, 46, 400, 246, 'dark');
      R(64, 52, 388, 234, '#201610');
      outline(64, 52, 388, 234, '#3e2c1e');
      const cx = this.cx;
      const off = clamp(Math.round(this.alignOff), -16, 16);
      const hx = cx + off;
      drawHiltBlade(cx, 146);
      // Kiinnitetty kahva
      drawHiltHandle(hx, 146, 24, 78, this.mat);
      if (this.cracked) {
        lineDraw(hx - 4, 222, hx + 2, 200, '#180c08', 1);
        lineDraw(hx + 2, 200, hx - 2, 182, '#180c08', 1);
      }
      // Kiila kahvan päässä: uppoaa lyöntien myötä
      const protrude = Math.max(2, Math.round(22 * (1 - this.wedgeDepth)));
      const wyTop = 224;
      for (let dy = 0; dy < protrude; dy++) {
        const half = Math.max(2, Math.round(3 + (dy / Math.max(1, protrude)) * 5));
        R(hx - half, wyTop + dy, half * 2 + 1, 1, dy < 3 ? '#6a4620' : '#c89a5a');
      }
      R(hx - 7, wyTop + protrude - 2, 15, 2, '#ffe08a');
      const hitY = wyTop + protrude;
      if (this.hitFlash > 0) {
        ringPx(hx, hitY, 8 + (0.28 - this.hitFlash) * 32, 'rgba(255,236,160,' + clamp(this.hitFlash * 3, 0, 0.9).toFixed(2) + ')', 2);
      }
      if (this.ring) timingRing(hx, hitY, this.ring);
      const title = this.wedgeIdx >= this.wedgeTotal ? 'Kahva kiinnitetty!' : 'Lyö kiila pohjaan (' + (this.wedgeIdx + 1) + '/' + this.wedgeTotal + ')';
      txt(title, cx, 58, { align: 'center', color: this.wedgeIdx >= this.wedgeTotal ? '#9fe07a' : '#ffe08a' });
    },
    draw() {
      if (!this.mats) return;
      if (this.sub === 'pick') this.drawPick();
      else if (this.sub === 'align') this.drawAlign();
      else this.drawWedge();

      rightPanel('Kahvan kiinnitys');
      const cur = this.mats[this.selIdx] || this.mat;
      label('Vaihe', 64);
      const stepStr = this.sub === 'pick' ? '1/3 Materiaali' : this.sub === 'align' ? '2/3 Suoristus' : '3/3 Kiilaus';
      txt(stepStr, 622, 64, { align: 'right', color: '#ffe08a' });
      S.bar(480, 74, 142, 5, this.sub === 'pick' ? 0.15 : this.sub === 'align' ? 0.5 : (0.5 + 0.5 * (this.wedgeIdx / this.wedgeTotal)), '#ffd27a');

      if (this.sub === 'pick') {
        label('Materiaali', 90);
        for (let i = 0; i < this.mats.length; i++) {
          const m = this.mats[i];
          const lbl = (i + 1) + ' ' + m.name + (m.cost > 0 ? ' (' + m.cost + ')' : '');
          if (btn('h_m' + i, 478, 102 + i * 20, 146, 17, lbl, { small: true, active: this.selIdx === i })) this.selectMat(i);
        }
        txt('Rahat: ' + playerMoney() + ' mk', 480, 168, { color: '#c8b08a' });
        if (this.last && this.lastT < 1.2) txt(this.last.t, 551, 200, { align: 'center', scale: 2, color: this.last.c });
        if (btn('h_ok', 480, 272, 142, 22, 'Kiinnitä (Enter)', { enabled: this.canAfford(cur) })) this.confirmMat();
      } else if (this.sub === 'align') {
        label('Materiaali', 90); txt(this.mat.name, 622, 90, { align: 'right', color: '#ffe08a' });
        txt('Kohdista kahva', 480, 114, { color: '#c8b08a' });
        txt('vihreälle linjalle.', 480, 124, { color: '#c8b08a' });
        txt('<= 4 px = täydellinen', 480, 142, { color: '#9fe07a' });
        txt('4-10 px = hyvä', 480, 152, { color: '#ffd27a' });
        txt('> 10 px = vino varsi', 480, 162, { color: '#ff6a4a' });
      } else {
        label('Materiaali', 90); txt(this.mat.name, 622, 90, { align: 'right', color: '#ffe08a' });
        label('Suoristus', 106); txt(Math.round(this.alignScore) + '%', 622, 106, { align: 'right', color: scoreCol(this.alignScore) });
        label('Kiilalyönnit', 124); txt(this.wedgeIdx + ' / ' + this.wedgeTotal, 622, 124, { align: 'right' });
        for (let k = 0; k < this.wedgeTotal; k++) {
          const q = this.wedgeQ[k];
          const c = q == null ? '#3a2a20' : q >= 95 ? '#ffe08a' : q >= 70 ? '#9fe07a' : '#ff6a4a';
          R(480 + k * 48, 136, 44, 7, c);
        }
        txt('Aikaisin = halkeaa', 480, 154, { color: '#8a7a60' });
        txt('Myöhään = löysä', 480, 164, { color: '#8a7a60' });
        if (this.last && this.lastT < 1.3) txt(this.last.t, 551, 198, { align: 'center', scale: 2, color: this.last.c });
      }
    },
  };

  // =====================================================================
  // 8. LÄMPÖSINISTYS & KIILLOTUS
  // =====================================================================
  const TEMPER_TARGETS = [
    { id: 'straw',  name: 'Oljenkulta',      v: 0.38, col: '#e6c86e', desc: 'Vaalea oljenkulta (kova terä).' },
    { id: 'violet', name: 'Violetti',        v: 0.64, col: '#8a52c8', desc: 'Syvä violetti päästösävy.' },
    { id: 'blue',   name: 'Kuninkaansininen', v: 0.80, col: '#3a6ee0', desc: 'Loistava kuninkaansininen.' },
  ];
  const TEMPER_STOPS = [
    [0.00, 212, 220, 232],
    [0.24, 228, 214, 156],
    [0.38, 232, 196, 92],
    [0.50, 198, 122, 68],
    [0.64, 138, 76, 198],
    [0.80, 54, 108, 226],
    [0.91, 118, 146, 182],
    [1.00, 104, 102, 100],
  ];
  function temperCol(v, shade) {
    v = clamp(v, 0, 1);
    shade = num(shade, 1);
    let a = TEMPER_STOPS[0], b = TEMPER_STOPS[TEMPER_STOPS.length - 1];
    for (let i = 0; i < TEMPER_STOPS.length - 1; i++) {
      if (v >= TEMPER_STOPS[i][0] && v <= TEMPER_STOPS[i + 1][0]) {
        a = TEMPER_STOPS[i]; b = TEMPER_STOPS[i + 1]; break;
      }
    }
    const span = Math.max(1e-4, b[0] - a[0]);
    const f = clamp((v - a[0]) / span, 0, 1);
    const r = Math.round(clamp(lerp(a[1], b[1], f) * shade, 0, 255));
    const g = Math.round(clamp(lerp(a[2], b[2], f) * shade, 0, 255));
    const bl = Math.round(clamp(lerp(a[3], b[3], f) * shade, 0, 255));
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }
  const POLISH_HELP = {
    buff: ['Vedä kiillotusnahkaa hiiri pohjassa esineen pinnan yli, kunnes kaikki 10 vyöhykettä kiiltävät tasaisesti. 95% siirtää automaattisesti sinistykseen.',
      'Hiiri pohjassa: kiillota | Enter: jatka (>= 50%) | Esc: luovu'],
    temper: ['Valitse tavoitesävy (1/2/3), pidä hiiri tai välilyönti pohjassa kuumentaaksesi terästä hiilipannun yllä ja päästä irti tarkasti vihreässä ikkunassa.',
      '1/2/3: sävy | Pidä hiiri / Välilyönti pohjassa -> päästä irti tavoitteessa | Esc: luovu'],
  };

  const POLISH = {
    key: 'polish', label: 'Lämpösinistys', short: 'Sinistys', station: 'bench', needsHeat: false,
    get help() { return POLISH_HELP[this.sub] || POLISH_HELP.buff; },
    enter() {
      this.ended = false; this.endT = -1;
      F.h = Math.min(num(F.h, 0), 0.1);
      this.sub = 'buff';
      const si = shapeInfo();
      const cs = clamp(Math.floor(Math.min(320 / si.W, 124 / si.H)), 5, 14);
      const pw = si.W * cs, ph = si.H * cs;
      const gx = Math.round(258 - pw / 2), gy = Math.round(156 - ph / 2);
      this.L = { si, cs, gx, gy, pw, ph };
      this.zones = new Array(10).fill(0);
      this.lastM = null;
      this.rubSfx = 0;
      this.buffScore = 0;
      this.dull = false;
      // Temper-alivaihe
      this.targetIdx = 2; // Kuninkaansininen oletuksena
      this.temp = 0;
      this.heatStarted = false;
      this.heating = false;
      this.heatSrc = null;
      this.temperDone = false;
      this.temperScore = 0;
      this.burnt = false;
      this.uneven = false;
      this.waitRelease = false;
      this.last = null; this.lastT = 9;
    },
    zoneAvg() { return avg(this.zones); },
    update(dt) {
      if (this.ended) return;
      this.lastT += dt;
      if (this.endT >= 0) {
        this.endT -= dt;
        if (this.endT < 0) this.finish();
        return;
      }
      if (this.waitRelease) {
        if (!held() && !keyHeld('Space')) this.waitRelease = false;
        else return;
      }
      if (this.sub === 'buff') this.updBuff(dt);
      else this.updTemper(dt);
    },
    updBuff(dt) {
      const mx = S.input.x, my = S.input.y;
      const prev = this.lastM;
      this.lastM = { x: mx, y: my };
      this.rubSfx = Math.max(0, this.rubSfx - dt);
      const a = this.zoneAvg();
      if (enterKey() && a >= 0.50) { this.finishBuff(); return; }
      if (!held() || !inArea() || !prev) return;
      const moved = Math.hypot(mx - prev.x, my - prev.y);
      if (moved < 0.8) return;
      const L = this.L;
      const pad = 16;
      const inBox = mx >= L.gx - pad && mx <= L.gx + L.pw + pad && my >= L.gy - pad && my <= L.gy + L.ph + pad;
      if (!inBox) return;
      const steps = Math.max(1, Math.ceil(moved / 6));
      const gain = (moved / steps) * 0.0085;
      let any = false;
      for (let k = 1; k <= steps; k++) {
        const sx = lerp(prev.x, mx, k / steps);
        const zi = clamp(Math.floor(((sx - L.gx) / Math.max(1, L.pw)) * 10), 0, 9);
        if (this.zones[zi] < 1) { this.zones[zi] = Math.min(1, this.zones[zi] + gain); any = true; }
        if (zi > 0 && this.zones[zi - 1] < 1) this.zones[zi - 1] = Math.min(1, this.zones[zi - 1] + gain * 0.3);
        if (zi < 9 && this.zones[zi + 1] < 1) this.zones[zi + 1] = Math.min(1, this.zones[zi + 1] + gain * 0.3);
      }
      if (any && Math.random() < dt * 28) {
        spawn({ x: mx + rnd(-8, 8), y: my + rnd(-6, 6), vx: rnd(-20, 20), vy: rnd(-30, -8), life: rnd(0.25, 0.45), color: pick(['#ffffff', '#e8f4ff', '#fff6c8']), size: 1, gravity: 20 });
      }
      if (any && this.rubSfx <= 0) {
        sfx('whoosh', { vol: 0.16, pitch: rnd(1.3, 1.6) });
        this.rubSfx = 0.22;
      }
      if (this.zoneAvg() >= 0.95) this.finishBuff();
    },
    finishBuff() {
      const a = this.zoneAvg();
      const spread = Math.max(...this.zones) - Math.min(...this.zones);
      this.buffScore = clamp(a * 100 - Math.max(0, spread - 0.25) * 40, 0, 100);
      if (a < 0.80 || spread > 0.35) {
        this.dull = true;
        addFlaw('Samea pinta', 258, 156);
        floatT('Samea pinta!', 258, 118, '#ff9a4a');
        setLast(this, 'Samea!', '#ff9a4a');
      } else {
        sfx('polishSpark');
        burst(258, 156, 22, { colors: ['#ffffff', '#e8f4ff', '#fff6c8'], speed: 120, life: 0.55, gravity: 20 });
        floatT('Peilikiilto!', 258, 118, '#ffffff');
        setLast(this, 'Kiiltävä!', '#9fe07a');
      }
      this.sub = 'temper';
      this.waitRelease = true;
    },
    selectTarget(i) {
      if (this.heatStarted || i < 0 || i >= TEMPER_TARGETS.length) return;
      this.targetIdx = i;
      sfx('click', { vol: 0.55 });
    },
    updTemper(dt) {
      if (this.temperDone) return;
      if (!this.heatStarted) {
        if (key('Digit1')) this.selectTarget(0);
        if (key('Digit2')) this.selectTarget(1);
        if (key('Digit3')) this.selectTarget(2);
      }
      if (!this.heating) {
        const sp = key('Space'), ms = clicked() && inArea();
        if (sp || ms) {
          this.heating = true;
          this.heatStarted = true;
          this.heatSrc = sp ? 'key' : 'mouse';
        }
        return;
      }
      const stillDown = this.heatSrc === 'key' ? keyHeld('Space') : held();
      if (stillDown) {
        this.temp = Math.min(1, this.temp + 0.20 * dt);
        if (Math.random() < dt * 26) {
          spawn({ x: 258 + rnd(-54, 54), y: 248 + rnd(-4, 4), vx: rnd(-12, 12), vy: rnd(-50, -18), life: rnd(0.35, 0.7), color: pick(SPARKS), size: 1, gravity: -12 });
        }
        if (this.temp >= 0.98) this.evalTemper();
        return;
      }
      this.evalTemper();
    },
    evalTemper() {
      if (this.temperDone) return;
      this.heating = false;
      this.temperDone = true;
      const tgt = TEMPER_TARGETS[this.targetIdx];
      F.polishTint = tgt.id;
      const err = Math.abs(this.temp - tgt.v);
      if (this.temp > 0.92) {
        this.temperScore = 20;
        this.burnt = true;
        addFlaw('Palanut sinistys', 258, 150);
        sfx('sizzle'); shake(2);
        floatT('Palanut sinistys!', 258, 114, '#ff5a4a');
        setLast(this, 'Palanut!', '#ff5a4a');
      } else if (err <= 0.015) {
        this.temperScore = 100;
        sfx('polishSpark');
        burst(258, 152, 26, { colors: ['#ffffff', tgt.col, '#fff6c8'], speed: 130, life: 0.65, gravity: 15 });
        floatT('Täydellinen ' + tgt.name.toLowerCase() + '!', 258, 114, '#ffe08a');
        setLast(this, 'Täydellinen!', '#ffe08a');
      } else if (err <= 0.055) {
        this.temperScore = Math.round(lerp(94, 74, (err - 0.015) / 0.04));
        sfx('polishSpark', { vol: 0.75, pitch: 0.92 });
        burst(258, 152, 14, { colors: ['#ffffff', tgt.col], speed: 95, life: 0.45, gravity: 20 });
        floatT('Hyvä sävy!', 258, 114, '#9fe07a');
        setLast(this, 'Hyvä sävy', '#9fe07a');
      } else {
        this.temperScore = Math.round(clamp(68 - (err - 0.055) * 260, 25, 65));
        this.uneven = true;
        addFlaw('Epätasainen sävy', 258, 150);
        sfx('hammerMiss', { vol: 0.7 });
        floatT(this.temp < tgt.v ? 'Liian vaalea sävy!' : 'Liian tumma sävy!', 258, 114, '#ff9a4a');
        setLast(this, 'Epätasainen', '#ff9a4a');
      }
      this.endT = 0.85;
    },
    finish() {
      if (this.ended) return;
      const tgt = TEMPER_TARGETS[this.targetIdx] || TEMPER_TARGETS[2];
      if (!F.polishTint) F.polishTint = tgt.id;
      const score = clamp(0.42 * this.buffScore + 0.58 * this.temperScore, 0, 100);
      const notes = [
        'Kiilto ' + Math.round(this.buffScore) + '%',
        'Sävy: ' + tgt.name + ' (' + Math.round(this.temperScore) + '%)' + (this.burnt ? ', palanut' : this.uneven ? ', epätasainen' : ''),
      ];
      sfx('whoosh');
      endPh(this, score, notes);
    },
    drawSurface(mode) {
      const L = this.L, si = L.si, cs = L.cs, t = num(F.t, 0);
      const yOff = mode === 'temper' ? -14 : 0;
      for (let y = 0; y < si.H; y++) {
        for (let x = 0; x < si.W; x++) {
          if (!si.has(x, y)) continue;
          const zi = clamp(Math.floor(((x + 0.5) / si.W) * 10), 0, 9);
          const shine = this.zones[zi];
          const bevel = !si.has(x, y - 1) ? 1.16 : !si.has(x, y + 1) ? 0.68 : 0.96 - 0.05 * hash2(x, y);
          let col;
          if (mode === 'buff') {
            const s = lerp(0.58, 1.24, shine) * bevel;
            col = mcol(0, clamp(s, 0.35, 1.48));
          } else {
            const tv = clamp(this.temp + (hash2(x, y) - 0.5) * 0.025, 0, 1);
            col = temperCol(tv, bevel * lerp(0.82, 1.06, shine));
          }
          const px = L.gx + x * cs, py = L.gy + y * cs + yOff;
          R(px, py, cs, cs, col);
          if (shine > 0.82 && !si.has(x, y - 1) && ((x + Math.floor(t * 6)) % 5 === 0)) {
            R(px + 1, py + 1, Math.max(1, cs - 2), 1, 'rgba(255,255,255,0.75)');
          }
        }
      }
    },
    drawBuff() {
      S.panel(58, 46, 400, 246, 'dark');
      R(64, 52, 388, 234, '#1b1412');
      outline(64, 52, 388, 234, '#3a2b24');
      this.drawSurface('buff');
      // 10 vyöhykkeen kiiltomittari pinnan alla
      const L = this.L, by = 248, zw = Math.floor(340 / 10), x0 = 258 - 5 * zw;
      for (let i = 0; i < 10; i++) {
        const z = this.zones[i];
        const zx = x0 + i * zw;
        R(zx + 1, by, zw - 2, 12, '#140e0c');
        const fh = Math.round(z * 10);
        if (fh > 0) R(zx + 2, by + 11 - fh, zw - 4, fh, z >= 0.95 ? '#ffffff' : z >= 0.7 ? '#9fe07a' : '#c8b08a');
        outline(zx + 1, by, zw - 2, 12, '#4a382c');
      }
      txt('Kiillota kaikki 10 vyöhykettä kiillotusnahalla', 258, 60, { align: 'center', color: '#ffe08a' });
      txt('Kiilto: ' + pct(this.zoneAvg()), 258, 266, { align: 'center', color: this.zoneAvg() >= 0.95 ? '#9fe07a' : '#e8dcc8' });
      // Kiillotusnahka-kursori
      if (F.uiOn && inArea()) {
        const mx = S.input.x, my = S.input.y;
        R(mx - 10, my - 6, 20, 12, held() ? '#c88a4a' : '#8a5c34');
        R(mx - 8, my - 4, 16, 8, held() ? '#e6ad68' : '#a87444');
        outline(mx - 10, my - 6, 20, 12, '#4a2c16');
      }
    },
    drawTemper() {
      const t = num(F.t, 0);
      const tgt = TEMPER_TARGETS[this.targetIdx];
      S.panel(58, 46, 400, 246, 'dark');
      R(64, 52, 388, 234, '#181010');
      outline(64, 52, 388, 234, '#3a2620');
      // Pieni hiilipannu alhaalla
      const bx = 186, by = 236, bw = 144, bh = 22;
      R(bx - 6, by + 16, bw + 12, 8, '#2a2220');
      R(bx, by, bw, bh, '#3c2e28');
      outline(bx, by, bw, bh, '#5a4840');
      const glow = this.heating ? 0.85 + 0.15 * Math.sin(t * 14) : 0.35 + 0.08 * Math.sin(t * 5);
      for (let i = 0; i < 12; i++) {
        const cx = bx + 8 + i * 11;
        const c = (i + Math.floor(t * 4)) % 3 === 0 ? '#ff6a24' : '#ffaa38';
        R(cx, by + 4, 9, 10, this.heating ? c : '#7a2814');
      }
      if (this.heating) {
        R(bx + 4, by - 14, bw - 8, 16, 'rgba(255,140,40,' + (0.18 * glow).toFixed(2) + ')');
      }
      this.drawSurface('temper');

      // Päästövärimittari
      const mx0 = 98, my0 = 266, mw = 320, mh = 12;
      R(mx0 - 2, my0 - 2, mw + 4, mh + 4, '#0c0806');
      for (let px = 0; px < mw; px += 2) {
        const v = px / mw;
        R(mx0 + px, my0, 2, mh, temperCol(v, 1));
      }
      // Palaneen alueen korostus (> 0.92)
      const burnX = mx0 + Math.round(0.92 * mw);
      R(burnX, my0, mx0 + mw - burnX, 2, '#ff4a3a');
      // Tavoiteikkuna (vihreä kehys)
      const tLo = mx0 + Math.round(clamp(tgt.v - 0.015, 0, 1) * mw);
      const tHi = mx0 + Math.round(clamp(tgt.v + 0.015, 0, 1) * mw);
      const gLo = mx0 + Math.round(clamp(tgt.v - 0.055, 0, 1) * mw);
      const gHi = mx0 + Math.round(clamp(tgt.v + 0.055, 0, 1) * mw);
      outline(gLo, my0 - 2, Math.max(4, gHi - gLo), mh + 4, '#ffd27a');
      outline(tLo, my0 - 3, Math.max(4, tHi - tLo), mh + 6, '#9fe07a');
      // Nykyinen lämpöosoitin
      const curX = mx0 + Math.round(clamp(this.temp, 0, 1) * mw);
      R(curX - 1, my0 - 4, 3, mh + 8, '#ffffff');
      const header = this.temperDone ? 'Lämpösinistys valmis!' : this.heating ? 'Kuumenee... päästä irti vihreässä!' : 'Pidä pohjassa -> ' + tgt.name;
      txt(header, 258, 58, { align: 'center', color: this.heating ? '#ffd27a' : '#ffe08a' });
    },
    draw() {
      if (!this.L) return;
      if (this.sub === 'buff') this.drawBuff();
      else this.drawTemper();

      rightPanel('Lämpösinistys');
      label('Vaihe', 64);
      txt(this.sub === 'buff' ? '1/2 Kiillotus' : '2/2 Sinistys', 622, 64, { align: 'right', color: '#ffe08a' });
      S.bar(480, 74, 142, 5, this.sub === 'buff' ? this.zoneAvg() * 0.5 : 0.5 + this.temp * 0.5, '#ffd27a');

      if (this.sub === 'buff') {
        const a = this.zoneAvg();
        label('Kiilto', 92); txt(pct(a), 622, 92, { align: 'right', color: a >= 0.95 ? '#9fe07a' : '#e8dcc8' });
        S.bar(480, 102, 142, 6, a, a >= 0.95 ? '#ffffff' : '#9fe07a');
        txt('Vedä hiiri pohjassa', 480, 122, { color: '#c8b08a' });
        txt('pinnan yli tasaisesti.', 480, 132, { color: '#c8b08a' });
        txt('95% jatkaa autom.', 480, 148, { color: '#9fe07a' });
        if (btn('p_next', 480, 272, 142, 22, 'Jatka (Enter)', { enabled: a >= 0.50 })) this.finishBuff();
      } else {
        label('Tavoitesävy', 90);
        for (let i = 0; i < TEMPER_TARGETS.length; i++) {
          const tg = TEMPER_TARGETS[i];
          if (btn('p_t' + i, 478, 102 + i * 20, 146, 17, (i + 1) + ' ' + tg.name, { small: true, active: this.targetIdx === i, enabled: !this.heatStarted })) this.selectTarget(i);
        }
        const tgt = TEMPER_TARGETS[this.targetIdx];
        R(480, 168, 16, 10, tgt.col);
        outline(480, 168, 16, 10, '#ffffff');
        txt(tgt.name, 502, 169, { color: '#ffe08a' });
        label('Kiilto', 186); txt(Math.round(this.buffScore) + '%', 622, 186, { align: 'right', color: scoreCol(this.buffScore) });
        txt('Pidä hiiri/Välilyönti', 480, 204, { color: '#c8b08a' });
        txt('pohjassa ja päästä', 480, 214, { color: '#c8b08a' });
        txt('irti vihreässä!', 480, 224, { color: '#9fe07a' });
        if (this.last && this.lastT < 1.3) txt(this.last.t, 551, 246, { align: 'center', scale: 2, color: this.last.c });
      }
    },
  };

  // =====================================================================
  // 9. VALAMINEN
  // =====================================================================
  const CAST_HELP = {
    pour: ['Pidä hiiri pelialueella tai Välilyönti pohjassa kallistaaksesi hehkuvaa upokasta. Pidä virtausnopeus vihreällä alueella (42-64%) ja täytä muotti tasan 100% viivaan.',
      'Hiiri / Välilyönti pohjassa: kaada | Päästä irti: vähennä | Enter: lopeta (>= 50%) | Esc: luovu'],
    break: ['Murra savimuotti ympäriltä kahdella klikkauksella tai Välilyönnillä paljastaaksesi hehkuvan valetun esineen.',
      'Klikkaus / Välilyönti: murra savimuotti | Esc: luovu'],
  };
  const CLAY_COLS = ['#8f5b42', '#7a4c36', '#633b28', '#b07a5a', '#4a2a1c'];
  const CAST = {
    key: 'cast', label: 'Valaminen', short: 'Valu', station: 'forge', needsHeat: false,
    get help() { return CAST_HELP[this.sub] || CAST_HELP.pour; },
    enter() {
      this.ended = false; this.endT = -1;
      this.sub = 'pour';
      const si = shapeInfo();
      const cs = clamp(Math.floor(Math.min(248 / si.W, 86 / si.H)), 4, 10);
      const pw = si.W * cs, ph = si.H * cs;
      const gx = Math.round(258 - pw / 2), gy = Math.round(220 - ph / 2);
      const mx = Math.max(76, gx - 22);
      const mw = Math.min(440 - mx, pw + (gx - mx) * 2);
      const my = Math.min(156, gy - 18);
      const mh = (gy + ph + 14) - my;
      // Etsi ylin ontelosolu keskikohdan läheltä suppilokanavan kytkemiseksi
      let topRow = 0;
      const midCol = Math.floor(si.W / 2);
      outer: for (let r = 0; r < si.H; r++) {
        for (let dx = 0; dx <= Math.max(2, Math.floor(si.W / 4)); dx++) {
          if (si.has(midCol + dx, r) || si.has(midCol - dx, r)) { topRow = r; break outer; }
        }
      }
      this.L = { si, cs, gx, gy, pw, ph, mx, my, mw, mh, sprueEndY: gy + topRow * cs + Math.ceil(cs / 2) };
      this.tilt = 0;
      this.flow = 0;
      this.fill = 0;
      this.fillRate = 0.315; // ~6.0 s täyttö vihreällä keskinopeudella (0.53)
      this.started = false;
      this.reachedGreen = false;
      this.startRampT = 0;
      this.pourT = 0;
      this.greenT = 0;
      this.bubbleT = 0;
      this.coldT = 0;
      this.flawBubble = false;
      this.flawCold = false;
      this.flawOver = false;
      this.flawShort = false;
      this.pourSfx = 0;
      this.breakHits = 0;
      this.breakDone = false;
      this.revealT = 0;
      this.finalScore = 0;
      this.finalNotes = [];
      this.waitRelease = held() || keyHeld('Space');
      this.last = null; this.lastT = 9;
    },
    spoutPos() {
      const pivX = 196, pivY = 98;
      const ang = this.tilt * 1.15;
      const c = Math.cos(ang), s = Math.sin(ang);
      return { x: pivX + 23 * c + 17 * s, y: pivY + 23 * s - 17 * c, pivX, pivY, ang, c, s };
    },
    update(dt) {
      if (this.ended) return;
      this.lastT += dt;
      if (this.endT >= 0) {
        this.revealT += dt;
        this.endT -= dt;
        if (this.endT < 0) this.finish();
        return;
      }
      if (this.waitRelease) {
        if (!held() && !keyHeld('Space')) this.waitRelease = false;
        else {
          if (this.sub === 'break') this.tilt = Math.max(0, this.tilt - 1.4 * dt);
          return;
        }
      }
      if (this.sub === 'pour') this.updPour(dt);
      else this.updBreak(dt);
    },
    updPour(dt) {
      const pouring = (held() && inArea()) || keyHeld('Space');
      this.tilt = clamp(this.tilt + (pouring ? 0.85 : -1.05) * dt, 0, 1);
      const flow = clamp((this.tilt - 0.12) / 0.88, 0, 1);
      this.flow = flow;
      this.pourSfx = Math.max(0, this.pourSfx - dt);

      if (flow > 0.02) {
        this.started = true;
        if (flow >= 0.42 && flow <= 0.64) this.reachedGreen = true;
        if (!this.reachedGreen && pouring) this.startRampT += dt;

        const rampingUp = !this.reachedGreen && pouring && flow < 0.42 && this.startRampT <= 0.55;
        const rampingDown = this.fill >= 0.92 && !pouring && flow < 0.42;
        if (!rampingUp && !rampingDown) {
          this.pourT += dt;
          if (flow >= 0.42 && flow <= 0.64) this.greenT += dt;
          else if (flow >= 0.36 && flow <= 0.68) this.greenT += dt * 0.45;
        }

        // Virtaustarkistus
        if (flow > 0.68) {
          this.bubbleT += dt;
          if (Math.random() < dt * 28) {
            const surfY = this.L.gy + this.L.ph - clamp(this.fill, 0, 1) * this.L.ph;
            spawn({ x: 258 + rnd(-10, 10), y: surfY + rnd(-3, 2), vx: rnd(-48, 48), vy: rnd(-65, -20), life: rnd(0.22, 0.48), color: pick(WSPARKS.concat(SPARKS)), size: 1, gravity: 180 });
          }
          if (this.bubbleT > 0.7 && !this.flawBubble) {
            this.flawBubble = true;
            addFlaw('Ilmakuplia valussa', 258, 178);
            floatT('Ilmakuplia valussa!', 258, 126, '#ff7a4a');
            setLast(this, 'Ilmakuplia!', '#ff7a4a');
            shake(1.5);
          }
        } else if (flow < 0.36) {
          this.coldT += dt;
          if (this.coldT > 0.9 && !this.flawCold) {
            this.flawCold = true;
            addFlaw('Kylmäsauma valussa', 258, 194);
            floatT('Kylmäsauma valussa!', 258, 126, '#8ab4ff');
            setLast(this, 'Kylmäsauma!', '#8ab4ff');
          }
        }

        // Täyttö
        this.fill = clamp(this.fill + flow * this.fillRate * dt, 0, 1.18);

        // Ylivuoto
        if (this.fill >= 1.07 && !this.flawOver) {
          this.flawOver = true;
          addFlaw('Ylivuoto valussa', 258, 150);
          floatT('Ylivuoto valussa!', 258, 118, '#ff5a4a');
          setLast(this, 'Ylivuoto!', '#ff5a4a');
          sfx('sizzle', { vol: 0.5 });
          shake(2);
        }
        if (this.fill >= 1.07 && Math.random() < dt * 36) {
          const side = Math.random() < 0.5 ? -1 : 1;
          spawn({ x: 258 + side * rnd(10, 22), y: this.L.my + rnd(-2, 4), vx: side * rnd(24, 65), vy: rnd(-40, 10), life: rnd(0.3, 0.55), color: pick(SPARKS), size: 2, gravity: 220 });
        }

        // Kipinöitä ja roiskeita kaadon aikana
        if (Math.random() < dt * (10 + flow * 22)) {
          spawn({ x: 258 + rnd(-5, 5), y: this.L.my + rnd(-2, 4), vx: rnd(-28, 28), vy: rnd(-45, -10), life: rnd(0.22, 0.45), color: pick(SPARKS), size: 1, gravity: 170 });
        }
        if (flow > 0.05 && this.pourSfx <= 0) {
          sfx('pour', { vol: clamp(0.18 + flow * 0.30, 0.18, 0.48), pitch: clamp(0.84 + flow * 0.34, 0.82, 1.22) });
          this.pourSfx = 0.34;
        }
      }

      // Kaadon päättyminen
      if ((this.fill >= 0.95 && this.tilt < 0.08) || this.fill >= 1.15) {
        this.toBreak(false);
        return;
      }
      if (enterKey() && this.fill >= 0.5) {
        this.toBreak(true);
      }
    },
    toBreak(manual) {
      if (this.sub !== 'pour') return;
      if (this.fill < 0.92 && !this.flawShort) {
        this.flawShort = true;
        addFlaw('Vajaa valu', 258, 178);
        floatT('Vajaa valu!', 258, 126, '#ff9a4a');
        setLast(this, 'Vajaa valu!', '#ff9a4a');
      } else if (!manual && Math.abs(this.fill - 1.0) <= 0.02) {
        floatT('Tarkka täyttö!', 258, 124, '#9fe07a');
        setLast(this, 'Tarkka!', '#9fe07a');
      }
      this.sub = 'break';
      this.flow = 0;
      this.waitRelease = true;
    },
    updBreak(dt) {
      this.tilt = Math.max(0, this.tilt - 1.6 * dt);
      if (this.breakDone) return;
      if ((clicked() && inArea()) || key('Space')) {
        this.breakHits++;
        sfx('moldBreak');
        shake(2);
        const L = this.L;
        const cy = L.my + L.mh * 0.5;
        burst(258, cy, this.breakHits === 1 ? 18 : 34, { colors: CLAY_COLS, speed: this.breakHits === 1 ? 115 : 170, life: 0.65, gravity: 240 });
        if (this.breakHits === 1) {
          floatT('Muotti halkeaa!', 258, 132, '#ffd27a');
          setLast(this, 'Halkeaa!', '#ffd27a');
        } else {
          this.breakDone = true;
          this.revealT = 0;
          burst(258, cy, 18, { colors: SPARKS, speed: 120, life: 0.55, gravity: 90 });
          this.computeScore();
          const s = this.finalScore;
          const msg = s >= 98 ? 'Täydellinen valu!' : s >= 80 ? 'Hieno valu!' : s >= 55 ? 'Kelpo valu' : 'Rosoinen valu';
          floatT(msg, 258, 118, s >= 98 ? '#ffe08a' : s >= 80 ? '#9fe07a' : '#ffd27a');
          setLast(this, s + ' p.', scoreCol(s));
          this.endT = 1.05;
        }
      }
    },
    computeScore() {
      const greenRatio = this.pourT > 0.01 ? clamp(this.greenT / this.pourT, 0, 1) : 0;
      const err = Math.abs(this.fill - 1.0);
      const fillAcc = err <= 0.02 ? 1 : clamp(1 - (err - 0.02) / 0.25, 0, 1);
      const anyFlaw = this.flawBubble || this.flawCold || this.flawOver || this.flawShort;
      let score = greenRatio * 60 + fillAcc * 40;
      if (anyFlaw) score = Math.min(score, 96);
      this.finalScore = clamp(Math.round(score), 0, 100);
      const fl = [];
      if (this.flawBubble) fl.push('ilmakuplia');
      if (this.flawCold) fl.push('kylmäsauma');
      if (this.flawOver) fl.push('ylivuoto');
      if (this.flawShort) fl.push('vajaa valu');
      this.finalNotes = [
        'Vihreä virtaus ' + pct(greenRatio) + ', täyttö ' + Math.round(this.fill * 100) + '%',
        fl.length ? 'Virheitä: ' + fl.join(', ') : 'Puhdas ja tasainen valu',
      ];
    },
    finish() {
      if (this.ended) return;
      if (!this.breakDone) this.computeScore();
      sfx('whoosh');
      endPh(this, this.finalScore, this.finalNotes);
    },
    drawCrucible() {
      const sp = this.spoutPos();
      const { pivX, pivY, c, s } = sp;
      const t = num(F.t, 0);
      const meltLevel = -15 + Math.round(clamp(this.fill, 0, 1) * 13);
      // Piirrä kallistuva upokas ja pihdit pikseligridinä
      const plot = (lx, ly, col) => {
        const wx = Math.round(pivX + lx * c - ly * s);
        const wy = Math.round(pivY + lx * s + ly * c);
        R(wx, wy, 2, 2, col);
      };
      // Pihdit vasemmalla
      for (let lx = -38; lx <= -14; lx += 2) {
        plot(lx, -3, '#585862');
        plot(lx, -1, '#3a3a42');
      }
      // Upokkaan runko ja sula metalli sisällä
      for (let ly = -20; ly <= 14; ly += 2) {
        const f = (ly + 20) / 34;
        const hw = Math.round(lerp(15, 10, f));
        for (let lx = -hw; lx <= hw; lx += 2) {
          const edge = Math.abs(lx) >= hw - 2 || ly >= 11;
          let col;
          if (edge) {
            col = lx < -hw + 4 ? '#5a4a44' : lx > hw - 4 ? '#2b221e' : '#3e322e';
          } else if (ly >= meltLevel) {
            const top = ly <= meltLevel + 2;
            const sh = Math.sin(t * 9 + lx * 0.4) > 0;
            col = top ? (sh ? '#fff8c8' : '#ffe070') : ly < 4 ? '#ffae2e' : '#e86a1a';
          } else {
            col = '#1e1410';
          }
          plot(lx, ly, col);
        }
      }
      // Kaatonokka oikealla ylhäällä
      for (let lx = 14; lx <= 23; lx += 2) {
        plot(lx, -14, '#4a3c36');
        plot(lx, -16, this.flow > 0.02 ? '#ffd858' : '#2e2420');
        if (this.flow > 0.02) plot(lx, -18, '#fff6c0');
      }
      // Hehku upokkaan suulla
      if (this.sub === 'pour') {
        R(Math.round(sp.x) - 4, Math.round(sp.y) - 4, 8, 8, 'rgba(255,170,50,0.22)');
      }
    },
    drawStream() {
      if (this.sub !== 'pour' || this.flow <= 0.01) return;
      const sp = this.spoutPos();
      const L = this.L, t = num(F.t, 0);
      const sx = sp.x, sy = sp.y;
      const fx = 258, fy = L.my + 4;
      const w = clamp(Math.round(1 + this.flow * 5), 1, 6);
      const steps = 28;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const px = lerp(sx, fx, u);
        const py = lerp(sy, fy, u * u);
        const wob = Math.sin(u * 14 - t * 26) * (this.flow > 0.68 ? 1.4 : 0.4);
        R(Math.round(px - w / 2 - 1 + wob), Math.round(py), w + 2, 3, 'rgba(255,140,30,0.45)');
        R(Math.round(px - w / 2 + wob), Math.round(py), w, 2, this.flow > 0.68 ? '#fff8d4' : '#ffcf48');
        if (w >= 3) R(Math.round(px - Math.floor(w / 4) + wob), Math.round(py), Math.max(1, w - 2), 2, '#fff8c8');
      }
      // Suppilon sisällä alas putoava virta sulan pintaan asti
      const surfY = Math.min(L.gy + L.ph, L.gy + L.ph - clamp(this.fill, 0, 1) * L.ph);
      if (surfY > fy) {
        const sw = Math.max(2, w);
        R(fx - Math.floor(sw / 2) - 1, fy, sw + 2, Math.round(surfY - fy), 'rgba(255,140,30,0.4)');
        R(fx - Math.floor(sw / 2), fy, sw, Math.round(surfY - fy), '#ffd858');
        if (sw >= 3) R(fx, fy, 1, Math.round(surfY - fy), '#fff8d0');
      }
    },
    drawMold() {
      const L = this.L, si = L.si, cs = L.cs, t = num(F.t, 0);
      const broken = this.sub === 'break' && this.breakHits >= 2;
      const fillTop = L.gy + L.ph - clamp(this.fill, 0, 1) * L.ph;

      if (!broken) {
        // Savimuotin runko (halkaistu poikkileikkaus)
        R(L.mx - 2, L.my + L.mh - 2, L.mw + 4, 5, 'rgba(0,0,0,0.45)');
        R(L.mx, L.my, L.mw, L.mh, '#7a4c36');
        R(L.mx, L.my, L.mw, 3, '#9a664a');
        R(L.mx, L.my + L.mh - 3, L.mw, 3, '#4a2a1c');
        // Savipinnan hienovarainen tekstuuri
        for (let ty = L.my + 4; ty < L.my + L.mh - 4; ty += 6) {
          for (let tx = L.mx + 4; tx < L.mx + L.mw - 4; tx += 8) {
            const h = hash2(tx, ty);
            if (h > 0.65) R(tx, ty, 3, 2, '#8b5940');
            else if (h < 0.25) R(tx, ty, 3, 2, '#623a27');
          }
        }
        outline(L.mx, L.my, L.mw, L.mh, '#3b2116');

        // Kaatosuppilo ja kanava ylhäällä keskellä
        for (let r = 0; r < 10; r++) {
          const hw = Math.round(lerp(13, 4, r / 9));
          R(258 - hw, L.my + r, hw * 2, 1, '#1a100c');
        }
        const spH = Math.max(4, L.sprueEndY - (L.my + 10));
        R(254, L.my + 10, 8, spH, '#1a100c');

        // Jos täyttö yli 100%, täytä myös suppilokanavaa ja ylivuotoa
        if (this.fill > 1.0) {
          const ov = clamp((this.fill - 1.0) / 0.12, 0, 1);
          const ovH = Math.round((L.gy - L.my) * ov);
          if (ovH > 0) {
            R(254, L.gy - ovH, 8, ovH, '#ffbe38');
            R(256, L.gy - ovH, 4, ovH, '#fff4b8');
          }
          if (this.fill >= 1.07) {
            const spill = Math.round(clamp((this.fill - 1.07) / 0.08, 0.2, 1) * 28);
            R(258 - 12 - spill, L.my - 2, 24 + spill * 2, 4, '#ff9c28');
            R(258 - 8 - Math.floor(spill * 0.6), L.my - 2, 16 + Math.floor(spill * 1.2), 2, '#fff2a8');
          }
        }
      } else {
        // Murrettu savimuotti: savimurusia alareunassa + hehkuva aura esineen ympärillä
        R(L.gx - 8, L.gy - 8, L.pw + 16, L.ph + 16, 'rgba(255,140,40,' + (0.16 + 0.05 * Math.sin(t * 7)).toFixed(2) + ')');
        for (let i = 0; i < 18; i++) {
          const rx = L.mx + Math.round(hash2(i, 3) * (L.mw - 8));
          const ry = L.my + L.mh - 5 + Math.round(hash2(i, 7) * 5);
          R(rx, ry, 4 + (i % 4), 2 + (i % 2), CLAY_COLS[i % CLAY_COLS.length]);
        }
      }

      // Esineen ontelo ja täyttyvä sula metalli (tai paljastunut valettu esine)
      for (let y = 0; y < si.H; y++) {
        for (let x = 0; x < si.W; x++) {
          if (!si.has(x, y)) continue;
          const px = L.gx + x * cs, py = L.gy + y * cs;
          const bevel = !si.has(x, y - 1) ? 1.15 : !si.has(x, y + 1) ? 0.70 : 0.96 - 0.06 * hash2(x, y);
          if (broken) {
            if (py + cs > fillTop) {
              const fy = Math.max(py, Math.floor(fillTop));
              const fh = (py + cs) - fy;
              const coolH = clamp(0.84 - this.revealT * 0.12, 0.56, 0.88);
              R(px, fy, cs, fh, mcol(coolH, bevel));
              if (!si.has(x, y - 1) && fy === py) R(px, py, cs, 1, '#fff2b0');
            }
            continue;
          }
          // Tyhjä ontelo
          R(px, py, cs, cs, !si.has(x, y - 1) ? '#120a08' : '#1d120e');
          // Sula metalli täyttää alhaalta ylös
          if (py + cs > fillTop) {
            const fy = Math.max(py, Math.floor(fillTop));
            const fh = (py + cs) - fy;
            const distTop = fy - fillTop;
            const shimmer = Math.sin(t * 8 + x * 0.6 + y * 0.4) * 0.5 + 0.5;
            let col;
            if (distTop < 4) col = shimmer > 0.4 ? '#fff6be' : '#ffe066';
            else if (distTop < 16) col = shimmer > 0.5 ? '#ffc43d' : '#ffaa2b';
            else col = bevel > 1 ? '#ff9624' : '#de6218';
            R(px, fy, cs, fh, col);
          }
        }
      }

      // 1. murtamislyönnin halkeamat savimuotissa
      if (this.sub === 'break' && this.breakHits === 1) {
        lineDraw(L.mx + 8, L.my + 4, L.gx + Math.round(L.pw * 0.3), L.gy + 6, '#1a0e0a', 2);
        lineDraw(L.mx + L.mw - 10, L.my + 8, L.gx + Math.round(L.pw * 0.72), L.gy + Math.round(L.ph * 0.5), '#1a0e0a', 2);
        lineDraw(L.mx + 14, L.my + L.mh - 4, L.gx + Math.round(L.pw * 0.45), L.gy + L.ph - 4, '#1a0e0a', 2);
        lineDraw(L.mx + L.mw - 16, L.my + L.mh - 6, L.gx + Math.round(L.pw * 0.6), L.gy + L.ph - 6, '#1a0e0a', 2);
      }

      // Selkeä 100% täyttöviiva muotin yläosassa kaadon aikana
      if (this.sub === 'pour') {
        const err = Math.abs(this.fill - 1.0);
        const lineCol = this.fill >= 1.07 ? '#ff5a4a' : err <= 0.02 ? '#9fe07a' : this.fill >= 0.95 ? '#ffd27a' : '#f0e6d2';
        for (let lx = L.mx - 6; lx < L.mx + L.mw + 6; lx += 6) {
          R(lx, L.gy, 4, 1, lineCol);
        }
        R(L.mx - 8, L.gy - 2, 2, 5, lineCol);
        R(L.mx + L.mw + 6, L.gy - 2, 2, 5, lineCol);
        const lxTxt = Math.min(444, L.mx + L.mw + 10);
        txt('100%', lxTxt, L.gy - 3, { align: lxTxt > 426 ? 'right' : 'left', color: lineCol });
      }
    },
    draw() {
      if (!this.L) return;
      const t = num(F.t, 0);
      S.panel(58, 46, 400, 246, 'dark');
      R(64, 52, 388, 234, '#17100d');
      outline(64, 52, 388, 234, '#3a2920');

      this.drawMold();
      this.drawStream();
      if (this.sub === 'pour' || this.tilt > 0.02) this.drawCrucible();

      // Yläotsikko pelialueella
      let head = '', hCol = '#ffe08a';
      if (this.sub === 'pour') {
        if (!this.started) { head = 'Pidä hiiri / Välilyönti pohjassa kaataaksesi'; }
        else if (this.fill >= 1.07) { head = 'Ylivuoto! Päästä irti heti!'; hCol = '#ff5a4a'; }
        else if (this.flow > 0.68) { head = 'Liian nopea virtaus! Päästä hieman irti'; hCol = '#ff7a4a'; }
        else if (this.flow > 0.02 && this.flow < 0.36) { head = 'Liian hidas! Kallista lisää'; hCol = '#8ab4ff'; }
        else if (this.flow >= 0.42 && this.flow <= 0.64) { head = 'Hyvä tasainen virtaus!'; hCol = '#9fe07a'; }
        else if (this.fill >= 0.95) { head = 'Päästä irti päättääksesi kaadon'; hCol = '#ffe08a'; }
        else { head = 'Pidä virtaus vihreällä alueella'; hCol = '#ffd27a'; }
      } else if (this.breakDone) {
        head = 'Valettu esine paljastui!'; hCol = '#9fe07a';
      } else {
        head = this.breakHits === 0 ? 'Murra savimuotti (2 klikkausta / Välilyönti)' : 'Vielä yksi lyönti savimuottiin!';
        hCol = Math.sin(t * 7) > 0 ? '#ffe08a' : '#ffd27a';
      }
      txt(head, 258, 58, { align: 'center', color: hCol });

      // Oikea paneeli
      rightPanel('Valaminen');
      label('Vaihe', 64);
      txt(this.sub === 'pour' ? '1/2 Kaato' : '2/2 Muotti', 622, 64, { align: 'right', color: '#ffe08a' });
      S.bar(480, 74, 142, 5, this.sub === 'pour' ? clamp(this.fill, 0, 1) * 0.5 : 0.5 + (this.breakHits / 2) * 0.5, '#ffd27a');

      // Virtausnopeus-mittari vihreällä ihannealueella (0.42..0.64)
      label('Virtausnopeus', 88);
      txt(Math.round(this.flow * 100) + '%', 622, 88, { align: 'right', color: this.flow >= 0.42 && this.flow <= 0.64 ? '#9fe07a' : this.flow > 0.68 ? '#ff5a4a' : '#e8dcc8' });
      const fx0 = 480, fy0 = 98, fw = 142, fh = 12;
      R(fx0, fy0, fw, fh, '#140e0c');
      // Hidas alue (0.02..0.36)
      R(fx0 + Math.round(0.02 * fw), fy0 + 1, Math.round(0.34 * fw), fh - 2, '#1e283a');
      // Vihreä ihannealue (0.42..0.64)
      const gX = fx0 + Math.round(0.42 * fw);
      const gW = Math.max(2, Math.round((0.64 - 0.42) * fw));
      R(gX, fy0 + 1, gW, fh - 2, '#2d6e36');
      // Liian nopea alue (0.68..1.0)
      const bX = fx0 + Math.round(0.68 * fw);
      R(bX, fy0 + 1, fx0 + fw - bX - 1, fh - 2, '#62221a');
      // Nykyinen virtauspalkki ja osoitin
      const curW = Math.round(clamp(this.flow, 0, 1) * (fw - 2));
      const fCol = this.flow >= 0.42 && this.flow <= 0.64 ? '#9fe07a' : this.flow > 0.68 ? '#ff6a4a' : this.flow > 0.02 && this.flow < 0.36 ? '#8ab4ff' : '#ffd27a';
      if (curW > 0) R(fx0 + 1, fy0 + 3, curW, fh - 6, fCol);
      outline(gX, fy0, gW, fh, '#9fe07a');
      outline(fx0, fy0, fw, fh, '#5a4638');
      const ndlX = fx0 + Math.round(clamp(this.flow, 0, 1) * (fw - 2));
      R(ndlX, fy0 - 2, 2, fh + 4, '#ffffff');
      const fTxt = this.flow <= 0.02 ? 'Ei virtausta' : this.flow >= 0.42 && this.flow <= 0.64 ? 'Ihannevirtaus' : this.flow > 0.68 ? 'Liian nopea!' : this.flow < 0.36 ? 'Liian hidas!' : 'Lähellä vihreää';
      txt(fTxt, 480, 114, { color: this.flow <= 0.02 ? '#8a7a60' : fCol });

      // Täyttöaste-mittari (0..100%, merkki 100% kohdalla)
      label('Täyttöaste', 132);
      const fillCol = this.fill >= 1.07 ? '#ff5a4a' : Math.abs(this.fill - 1.0) <= 0.02 ? '#9fe07a' : this.fill >= 0.95 ? '#ffd27a' : '#ffae30';
      txt(Math.round(this.fill * 100) + '%', 622, 132, { align: 'right', color: fillCol });
      const tx0 = 480, ty0 = 142, tw = 142, th = 12;
      R(tx0, ty0, tw, th, '#140e0c');
      const fillW = Math.round(clamp(this.fill / 1.15, 0, 1) * (tw - 2));
      if (fillW > 0) R(tx0 + 1, ty0 + 2, fillW, th - 4, fillCol);
      const mark100 = tx0 + Math.round((1.0 / 1.15) * tw);
      R(mark100, ty0 - 2, 2, th + 4, Math.abs(this.fill - 1.0) <= 0.02 ? '#9fe07a' : '#ffffff');
      outline(tx0, ty0, tw, th, '#5a4638');

      // Vihreän virtauksen osuus
      const gr = this.pourT > 0.01 ? clamp(this.greenT / this.pourT, 0, 1) : 1;
      label('Vihreä kaato', 162);
      txt(this.started ? pct(gr) : '-', 622, 162, { align: 'right', color: this.started ? scoreCol(gr * 100) : '#8a7a60' });

      // Virheindikaattorit
      let wy = 180;
      if (this.flawBubble) { txt('! Ilmakuplia', 480, wy, { color: '#ff7a4a' }); wy += 11; }
      if (this.flawCold) { txt('! Kylmäsauma', 480, wy, { color: '#8ab4ff' }); wy += 11; }
      if (this.flawOver) { txt('! Ylivuoto', 480, wy, { color: '#ff5a4a' }); wy += 11; }
      if (this.flawShort) { txt('! Vajaa valu', 480, wy, { color: '#ff9a4a' }); wy += 11; }

      if (this.last && this.lastT < 1.3) txt(this.last.t, 551, 226, { align: 'center', scale: 2, color: this.last.c });

      if (this.sub === 'pour') {
        txt('Pidä hiiri / Välilyönti', 480, 246, { color: '#c8b08a' });
        txt('pohjassa: kallista', 480, 256, { color: '#c8b08a' });
        if (btn('c_done', 480, 272, 142, 22, 'Lopeta (Enter)', { enabled: this.fill >= 0.5 })) this.toBreak(true);
      } else {
        label('Savimuotti', 246);
        txt(this.breakHits + ' / 2', 622, 246, { align: 'right', color: this.breakHits >= 2 ? '#9fe07a' : '#ffe08a' });
        txt('Klikkaa / Välilyönti', 480, 260, { color: '#c8b08a' });
        txt('murtaaksesi muotin.', 480, 270, { color: '#c8b08a' });
      }
    },
  };

  // =====================================================================
  // Rekisteröinti
  // =====================================================================
  const DEFS = { weld: WELD, fold: FOLD, dish: DISH, rivet: RIVET, engrave: ENGRAVE, gemset: GEMSET, hilt: HILT, polish: POLISH, cast: CAST };
  for (const k of Object.keys(DEFS)) {
    try { K.register(k, DEFS[k]); } catch (e) { warnOnce('register ' + k, e); }
  }
  const FLAWS = [
    ['Kylmä sauma', 10, 20], ['Kuonasulkeuma', 7, 12], ['Kerrokset irtoavat', 12, 18],
    ['Ohut kohta', 8, 14], ['Kuhmurainen kupu', 6, 4], ['Löysä niitti', 6, 12],
    ['Vino niitti', 5, 6], ['Lipsahtanut kaiverrus', 6, 0],
    ['Haljennut jalokivi', 14, 6], ['Vino jalokivi', 8, 4],
    ['Puuttuva jalokivi', 16, 5], ['Naarmu istutuksessa', 5, 2],
    ['Löysä kahva', 10, 8], ['Vino varsi', 8, 5], ['Haljennut kahva', 12, 7],
    ['Epätasainen sävy', 8, 2], ['Palanut sinistys', 12, 4], ['Samea pinta', 7, 0],
    ['Ilmakuplia valussa', 10, 7], ['Kylmäsauma valussa', 12, 8],
    ['Vajaa valu', 14, 6], ['Ylivuoto valussa', 7, 2],
  ];
  for (const f of FLAWS) call(K.flawPenalty, f);
  const WEIGHTS = [
    ['weld', 0.2, { durability: 0.6 }],
    ['fold', 0.15, { beauty: 0.35, durability: 0.3 }],
    ['dish', 0.3, { durability: 0.35, beauty: 0.3 }],
    ['rivet', 0.2, { durability: 0.45 }],
    ['engrave', 0.2, { beauty: 0.6 }],
    ['gemset', 0.30, { beauty: 1.0, durability: 0.35 }],
    ['hilt', 0.18, { durability: 0.45, beauty: 0.55 }],
    ['polish', 0.22, { beauty: 0.90, durability: 0.20 }],
    ['cast', 0.32, { beauty: 0.70, durability: 0.65 }],
  ];
  for (const w of WEIGHTS) call(K.scoreWeight, w);
})();
