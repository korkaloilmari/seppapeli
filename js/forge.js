// Sepän paja - takominen (scene 'forge').
// Vaiheet: materiaali -> ahjo -> vasarointi -> muotoilu -> karkaisu -> (hionta).
// Korjaus: ahjo -> vasarointi (puolet lyönneistä) -> muotoilu (lommoinen kuvio) -> karkaisu.
// Metallin lämpö F.h on jatkuva tila koko ketjun ajan; R vie takaisin ahjoon.
(() => {
  'use strict';
  const S = (window.S = window.S || {});
  S.scenes = S.scenes || {};

  // =====================================================================
  // Pienet apurit
  // =====================================================================
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const DIR_NAMES = ['oikealle', 'alas', 'vasemmalle', 'ylös'];
  const SPARKS = ['#fff6c8', '#ffd860', '#ffb030', '#ff7a1a'];

  const MATS = () => (S.data && S.data.MATERIALS) || {};
  const ITEMS = () => (S.data && S.data.ITEMS) || {};
  const WISHES = () => (S.data && S.data.WISHES) || {};
  const FALLBACK_STATE = { money: 999, rep: 100, upgrades: {} };
  const st = () => S.state || FALLBACK_STATE;

  function sfx(name, opts) { try { if (S.audio && S.audio.sfx) S.audio.sfx(name, opts); } catch (e) { /* hiljaa */ } }
  function loop(name, on) { try { if (S.audio && S.audio.loop) S.audio.loop(name, on); } catch (e) { /* hiljaa */ } }
  function stopLoops() { loop('fire', false); loop('grind', false); loop('bellows', false); }
  function uv(key) {
    try { if (S.data && S.data.upgradeVal) return num(S.data.upgradeVal(key), 1) || 1; } catch (e) { /* oletus */ }
    return 1;
  }
  // Öljyallas: taso luetaan suoraan (uv() palauttaa 1 myös tasolle 0, jonka val on 0).
  function oilLevel() {
    const u = st().upgrades;
    const v = u && u.oil;
    return typeof v === 'number' && isFinite(v) ? v : 0;
  }
  function oilWin() { return oilLevel() >= 1 ? Math.max(1, uv('oil')) : 1; }
  const WARNED = {};
  function warnOnce(k, msg) {
    if (WARNED[k]) return;
    WARNED[k] = 1;
    try { if (typeof console !== 'undefined' && console.warn) console.warn(msg); } catch (e) { /* hiljaa */ }
  }
  function burst(x, y, n, o) { try { if (S.fx && S.fx.burst) S.fx.burst(x, y, n, o || {}); } catch (e) { /* ei efektejä */ } }
  function spawn(o) { try { if (S.fx && S.fx.spawn) S.fx.spawn(o); } catch (e) { /* ei efektejä */ } }
  function shake(a) { if (S.shake) S.shake(a); }
  function floatT(s, x, y, c) { if (S.floatText) S.floatText(s, x, y, c); }
  function fm(n) { return S.fmtMoney ? S.fmtMoney(n) : Math.round(n) + ' mk'; }
  function txt(s, x, y, o) { return S.text(s, x, y, o); }
  function hasSpr(n) { return !!(S.spr && typeof S.spr[n] === 'function'); }
  // Taustan (S.spr.drawWorkshopBG) esineiden koordinaatit: minipelit käyttävät taustan
  // ahjoa, palkeita, alasinta, allasta ja hiomakiveä, eivät piirrä omia päälle.
  const DEF_STATION = {
    forge: { coals: { x: 250, y: 160, w: 160, h: 20 }, fire: { x: 330, y: 168 }, bellows: { x: 40, y: 222, w: 132, h: 64 } },
    anvil: { face: { x: 220, y: 200, w: 200, h: 10 } },
    quench: { water: { x: 180, y: 226, w: 280, h: 70 } },
    grind: { wheel: { cx: 320, cy: 216, r: 72 }, contact: { x: 320, y: 144 } },
  };
  function stn(k) {
    const s = S.spr && S.spr.STATION && S.spr.STATION[k];
    return Object.assign({}, DEF_STATION[k], s || {});
  }
  function fmtTime(sec) {
    sec = Math.max(0, Math.floor(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function pct(v) { return Math.round(clamp(v, 0, 1) * 100) + '%'; }

  // ---- värit ----
  const HEAT_STOPS = [
    [0, [42, 36, 34]], [0.25, [74, 22, 16]], [0.42, [140, 26, 20]], [0.55, [200, 52, 24]],
    [0.68, [240, 112, 30]], [0.8, [255, 172, 52]], [0.9, [255, 226, 112]], [1, [255, 250, 232]],
  ];
  function fallbackHeat(h) {
    for (let i = 1; i < HEAT_STOPS.length; i++) {
      const a = HEAT_STOPS[i - 1], b = HEAT_STOPS[i];
      if (h <= b[0]) {
        const t = (h - a[0]) / (b[0] - a[0] || 1);
        return 'rgb(' + Math.round(lerp(a[1][0], b[1][0], t)) + ',' + Math.round(lerp(a[1][1], b[1][1], t)) + ',' + Math.round(lerp(a[1][2], b[1][2], t)) + ')';
      }
    }
    return 'rgb(255,250,232)';
  }
  function heatCol(h) {
    h = clamp(h, 0, 1);
    try { if (hasSpr('heatColor')) return S.spr.heatColor(h); } catch (e) { /* varalla */ }
    return fallbackHeat(h);
  }
  function metalColFor(id, h, shade) {
    h = clamp(h, 0, 1);
    shade = clamp(shade == null ? 1 : shade, 0.4, 1.2);
    try { if (hasSpr('metalColor')) return S.spr.metalColor(id, h, shade); } catch (e) { /* varalla */ }
    if (h > 0.42) return heatCol(h * clamp(shade, 0.8, 1.1));
    const m = MATS()[id];
    const c = (m && m.colors) || ['#2b2b31', '#5d5e66', '#9a9ca6', '#c9cbd2'];
    return c[clamp(Math.round(shade * 2.4) - 1, 0, c.length - 1)];
  }
  // välimuisti: sama lämpö + sävy -> sama väri (satoja soluja per frame)
  const mcCache = { h: -1, id: '', map: {} };
  function MC(shade) {
    const h = Math.round(clamp(F.h, 0, 1) * 200) / 200;
    if (h !== mcCache.h || F.matId !== mcCache.id) { mcCache.h = h; mcCache.id = F.matId; mcCache.map = {}; }
    const k = Math.round(shade * 100);
    let c = mcCache.map[k];
    if (!c) c = mcCache.map[k] = metalColFor(F.matId, h, k / 100);
    return c;
  }

  // ---- piirtoapurit ----
  function outline(x, y, w, h, c) {
    S.rect(x, y, w, 1, c); S.rect(x, y + h - 1, w, 1, c);
    S.rect(x, y, 1, h, c); S.rect(x + w - 1, y, 1, h, c);
  }
  function ringPx(cx, cy, r, color, th) {
    th = th || 2;
    const n = Math.max(12, Math.round(r * 6.3));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      S.rect(cx + Math.cos(a) * r - th / 2, cy + Math.sin(a) * r - th / 2, th, th, color);
    }
  }
  function dotLine(x0, y0, x1, y1, color, step) {
    step = step || 3;
    const d = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.floor(d / step));
    for (let i = 0; i <= n; i++) S.rect(lerp(x0, x1, i / n), lerp(y0, y1, i / n), 1, 1, color);
  }
  function arrow(cx, cy, dir, size, color) {
    const [dx, dy] = DIRS[dir];
    // varsi
    for (let i = -size; i < 0; i++) S.rect(cx + dx * i, cy + dy * i, 1, 1, color);
    for (let i = 0; i < size; i++) {
      const half = size - 1 - i;
      const bx = cx + dx * i, by = cy + dy * i;
      if (dx !== 0) S.rect(bx, by - half, 1, 2 * half + 1, color);
      else S.rect(bx - half, by, 2 * half + 1, 1, color);
    }
  }
  function disc(cx, cy, r, color) {
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
      S.rect(cx - half, cy + dy, half * 2 + 1, 1, color);
    }
  }
  // oma harkko (ankkuri: keskikohta x, pohja y)
  function drawIngotBlock(cx, by, w, h, matId, heat) {
    const x0 = Math.round(cx - w / 2), y0 = Math.round(by - h);
    S.rect(x0 + 2, y0, w - 4, 2, metalColFor(matId, heat, 1.15));
    S.rect(x0 + 1, y0 + 2, w - 2, h - 3, metalColFor(matId, heat, 0.95));
    S.rect(x0, y0 + 3, w, h - 4, metalColFor(matId, heat, 0.9));
    S.rect(x0 + 1, y0 + h - 1, w - 2, 1, metalColFor(matId, heat, 0.55));
    S.rect(x0 + 3, y0 + 1, Math.max(1, w - 10), 1, metalColFor(matId, heat, 1.2));
  }
  // sprites.js:n harkot (x = keskikohta, by = alareuna) ja työkappaletanko (vasen yläkulma)
  function sprIngot(cx, by, matId, heat, units) {
    try { if (hasSpr('drawIngot')) { S.spr.drawIngot(S.ctx, matId, Math.round(cx), Math.round(by), heat, units); return true; } } catch (e) { /* varalla */ }
    return false;
  }
  function sprBar(x, y, w, h, matId, heat) {
    try { if (hasSpr('drawBar')) { S.spr.drawBar(S.ctx, matId, Math.round(x), Math.round(y), w, h, heat); return true; } } catch (e) { /* varalla */ }
    return false;
  }
  function drawItemSafe(ctx, x, y, opts) {
    try {
      if (hasSpr('drawItem')) { S.spr.drawItem(ctx || S.ctx, F.itemId, F.matId, Math.round(x), Math.round(y), opts || {}); return true; }
    } catch (e) { /* varalla */ }
    return false;
  }
  function verdict(s) { return s >= 90 ? 'Mestarillista!' : s >= 75 ? 'Hyvä!' : s >= 55 ? 'Kelvollinen' : s >= 35 ? 'Heikko' : 'Kehno'; }
  function scoreCol(s) { return s >= 75 ? '#9fe07a' : s >= 55 ? '#ffd27a' : s >= 35 ? '#ff9a4a' : '#ff5a4a'; }

  // =====================================================================
  // Tila
  // =====================================================================
  const F = { mode: 'off', h: 0, matId: 'iron' };
  const PH = {};

  function clicked() { return F.lock <= 0 && !!S.input.pressed; }
  function held() { return F.lock <= 0 && !!S.input.down; }
  function key(c) { return F.lock <= 0 && !!(S.keyPressed && S.keyPressed(c)); }
  function keyHeld(c) { return F.lock <= 0 && !!(S.input.keys && S.input.keys.has(c)); }
  function mouseIn(x, y, w, h) { return S.hover(x, y, w, h); }

  function normMat(m) {
    m = m || {};
    const heat = m.heat || {}, q = m.quench || {}, p = m.props || {};
    return {
      id: m.id || 'iron', name: m.name || 'Rauta', elat: m.elat || 'raudasta',
      cost: num(m.cost, 0), minRep: num(m.minRep, 0),
      heat: { lo: num(heat.lo, 0.55), hi: num(heat.hi, 0.78) },
      burn: num(m.burn, 0.93), cool: num(m.cool, 0.045),
      quench: { temp: num(q.temp, 0.62), time: num(q.time, 2.2) },
      props: { weight: num(p.weight, 1), hardness: num(p.hardness, 0.5), toughness: num(p.toughness, 0.6), beauty: num(p.beauty, 0.3) },
      value: num(m.value, 1), heatRate: num(m.heatRate, 1), hardenable: clamp(num(m.hardenable, 0.5), 0, 1),
    };
  }
  function resolveItemId(order) {
    const it = order.item != null ? order.item : order.itemId;
    if (typeof it === 'string') return it;
    if (it && typeof it === 'object' && it.id) return it.id;
    return 'nails';
  }
  function resolveMatId(v) {
    if (typeof v === 'string') return v;
    if (v && typeof v === 'object' && v.id) return v.id;
    return null;
  }
  function resolveWishes(order) {
    const out = [];
    const add = (w) => { const id = typeof w === 'string' ? w : (w && w.id); if (id && out.indexOf(id) < 0) out.push(id); };
    if (Array.isArray(order.wishes)) order.wishes.forEach(add);
    if (Array.isArray(order.wish)) order.wish.forEach(add); else if (order.wish) add(order.wish);
    return out;
  }
  const FALLBACK_ITEM = {
    id: 'nails', name: 'Naulat', units: { min: 1, max: 2, ideal: 1 }, hits: 6, grind: false, time: 60,
    shape: ['#####..#####', '.###....###.', '.###....###.', '.###....###.', '..#......#..'], edge: null,
  };

  function addFlaw(name, x, y) {
    if (F.flaws.indexOf(name) >= 0) return false;
    F.flaws.push(name);
    floatT(name + '!', x || 260, y || 120, '#ff6a5a');
    return true;
  }
  function hasFlaw(name) { return F.flaws.indexOf(name) >= 0; }
  function crackCheck(x, y) {
    if (F.crack >= 1 && !hasFlaw('Hiushalkeama')) {
      addFlaw('Hiushalkeama', x, y);
      sfx('crack'); shake(5);
      burst(x || 260, y || 150, 14, { colors: ['#d8d8d8', '#888'], speed: 90, life: 0.5 });
    }
  }

  // =====================================================================
  // Pohjakuvio, terä, työkappaleen ruudukko
  // =====================================================================
  function buildTarget() {
    let shape = F.item.shape;
    if (!Array.isArray(shape) || !shape.length) shape = FALLBACK_ITEM.shape;
    const W = Math.max(...shape.map((r) => String(r).length)), H = shape.length;
    const M = 2;
    F.shape = shape; F.SW = W; F.SH = H; F.gm = M;
    F.GW = W + 2 * M; F.GH = H + 2 * M;
    F.T = [];
    let count = 0;
    for (let y = 0; y < F.GH; y++) {
      const row = [];
      for (let x = 0; x < F.GW; x++) {
        const sx = x - M, sy = y - M;
        const v = sy >= 0 && sy < H && sx >= 0 && sx < W && String(shape[sy])[sx] === '#';
        if (v) count++;
        row.push(v);
      }
      F.T.push(row);
    }
    F.tCount = Math.max(1, count);
    F.edge = F.blade ? computeEdge(shape, W, H) : [];
  }
  function Tat(x, y) { return y >= 0 && y < F.GH && x >= 0 && x < F.GW && F.T[y][x]; }
  function inb(x, y) { return y >= 0 && y < F.GH && x >= 0 && x < F.GW; }

  function computeEdge(shape, W, H) {
    const has = (x, y) => y >= 0 && y < H && x >= 0 && x < W && String(shape[y])[x] === '#';
    const isBoundary = (x, y) => !has(x + 1, y) || !has(x - 1, y) || !has(x, y + 1) || !has(x, y - 1);
    let pts = [];
    const e = F.item.edge;
    try {
      if (Array.isArray(e) && e.length) {
        if (typeof e[0] === 'string') {
          const special = e.some((row) => /[^.# ]/.test(row));
          e.forEach((row, y) => {
            for (let x = 0; x < row.length; x++) {
              const c = row[x];
              if (special ? /[^.# ]/.test(c) : c === '#') pts.push({ x, y });
            }
          });
        } else {
          e.forEach((p) => {
            if (Array.isArray(p) && p.length >= 2) pts.push({ x: p[0], y: p[1] });
            else if (p && typeof p.x === 'number') pts.push({ x: p.x, y: p.y });
          });
        }
      } else if (e && typeof e === 'object') {
        const x0 = num(e.x, num(e.x0, 0)), y0 = num(e.y, num(e.y0, 0));
        const x1 = e.x1 != null ? e.x1 : x0 + num(e.w, num(e.width, 1)) - 1;
        const y1 = e.y1 != null ? e.y1 : y0 + num(e.h, num(e.height, 1)) - 1;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (has(x, y) && isBoundary(x, y)) pts.push({ x, y });
      }
    } catch (err) { pts = []; }
    pts = pts.filter((p) => has(p.x, p.y));
    if (pts.length < 2) pts = deriveEdge(has, isBoundary, W, H);
    // poista tuplat
    const seen = {};
    const out = [];
    for (const p of pts) {
      const k = p.x + ',' + p.y;
      if (seen[k]) continue;
      seen[k] = 1;
      out.push({ x: p.x + F.gm, y: p.y + F.gm });
    }
    return out;
  }
  function deriveEdge(has, isBoundary, W, H) {
    const cols = [];
    let minX = -1, maxX = -1;
    for (let x = 0; x < W; x++) {
      let c = 0;
      for (let y = 0; y < H; y++) if (has(x, y)) c++;
      cols.push(c);
      if (c) { if (minX < 0) minX = x; maxX = x; }
    }
    const pts = [];
    if (minX < 0) return pts;
    let gx = minX;
    for (let x = minX; x <= maxX; x++) if (cols[x] > cols[gx]) gx = x;
    if (F.itemId === 'axe' || F.item.masterOf === 'axe') {
      const side = (maxX - gx) <= (gx - minX) ? 1 : -1;
      for (let y = 0; y < H; y++) {
        if (!has(gx, y)) continue;
        let x = gx;
        while (has(x + side, y)) x += side;
        pts.push({ x, y });
      }
    } else {
      let left = 0, right = 0;
      for (let x = minX; x < gx; x++) if (cols[x]) left++;
      for (let x = gx + 1; x <= maxX; x++) if (cols[x]) right++;
      const side = right >= left ? 1 : -1;
      for (let x = gx + 2 * side; x >= minX && x <= maxX; x += side) {
        if (!cols[x]) continue;
        let top = -1, bot = -1;
        for (let y = 0; y < H; y++) if (has(x, y)) { if (top < 0) top = y; bot = y; }
        pts.push({ x, y: top });
        if (bot !== top) pts.push({ x, y: bot });
      }
    }
    if (pts.length < 2) {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (has(x, y) && isBoundary(x, y)) pts.push({ x, y });
    }
    return pts;
  }

  function components() {
    const seen = F.T.map((r) => r.map(() => false));
    const comps = [];
    for (let y = 0; y < F.GH; y++) for (let x = 0; x < F.GW; x++) {
      if (!F.T[y][x] || seen[y][x]) continue;
      const cells = [];
      const stack = [[x, y]];
      seen[y][x] = true;
      while (stack.length) {
        const [cx, cy] = stack.pop();
        cells.push([cx, cy]);
        for (const [dx, dy] of DIRS) {
          const a = cx + dx, b = cy + dy;
          if (Tat(a, b) && !seen[b][a]) { seen[b][a] = true; stack.push([a, b]); }
        }
      }
      comps.push(cells);
    }
    return comps;
  }

  function emptyGrid() { return F.T.map((r) => r.map(() => 0)); }

  // Möhkäle vasaroinnin tuloksen mukaan: kuvion keskiosa on valmiiksi metallia, ääripäät
  // (kärki, sakarat, varret) puuttuvat ja niiden massa on paksuina kohtina aukkojen vieressä,
  // josta sen voi levittää tasavasaralla / penalla. Hyvä venytys -> vähemmän aukkoja ja
  // purseita; huono -> lyhyt ja paksu möykky. Massa harkkojen mukaan.
  // (Vanha ellipsimöhkäle vaati satoja lyöntejä miekalle; tämä n. 20-45.)
  function makeBlob() {
    const s = clamp(F.stretch, 0, 1);
    const ideal = F.uIdeal;
    const mass = Math.max(3, Math.round(F.tCount * Math.pow(F.units / ideal, 0.6)));
    // taontamuotit: pienempi kerroin = vähemmän aukkoja (valmiimpi alku)
    const missF = lerp(0.40, 0.14, s) * clamp(uv('molds'), 0.1, 1), extraF = lerp(0.08, 0.02, s);
    const G = emptyGrid();
    const comps = components();
    const total = comps.reduce((a, c) => a + c.length, 0) || 1;
    let left = mass;
    comps.sort((a, b) => b.length - a.length);
    comps.forEach((cells, ci) => {
      if (left <= 0) return;
      let mc = ci === comps.length - 1 ? left : Math.round(mass * cells.length / total);
      mc = Math.max(1, Math.min(mc, left));
      left -= mc;
      let minx = 1e9, maxx = -1, miny = 1e9, maxy = -1, sx = 0, sy = 0;
      for (const [x, y] of cells) {
        minx = Math.min(minx, x); maxx = Math.max(maxx, x); miny = Math.min(miny, y); maxy = Math.max(maxy, y);
        sx += x; sy += y;
      }
      const mx = sx / cells.length, my = sy / cells.length;
      const hw = Math.max(1, (maxx - minx + 1) / 2), hh = Math.max(1, (maxy - miny + 1) / 2);
      const dist2 = (x, y) => { const ex = (x - mx) / hw, ey = (y - my) / hh; return ex * ex + ey * ey; };
      // solut keskeltä ulospäin; uloimmat jäävät aukoiksi
      const ranked = cells.map(([x, y]) => [dist2(x, y) + Math.random() * 0.25, x, y]).sort((a, b) => a[0] - b[0]);
      const nExtra = Math.max(0, Math.min(Math.round(cells.length * extraF), Math.floor(mc * 0.08)));
      let nFill = clamp(Math.round(cells.length * (1 - missF)), 1, cells.length);
      nFill = Math.max(1, Math.min(nFill, mc - nExtra));
      const filled = ranked.slice(0, nFill);
      for (const c of filled) G[c[2]][c[1]] = 1;
      let rem = mc - nFill;
      // purseet: kuvion ulkopuolisia ruutuja täytettyjen vieressä, keskiosan sivuilla
      if (nExtra > 0) {
        const cand = [], seen = {};
        for (const c of filled) {
          for (const [dx, dy] of DIRS) {
            const a = c[1] + dx, b = c[2] + dy, k = a + ',' + b;
            if (!inb(a, b) || F.T[b][a] || G[b][a] || seen[k]) continue;
            seen[k] = 1;
            cand.push([dist2(a, b) + Math.random() * 0.4, a, b]);
          }
        }
        cand.sort((p, q) => p[0] - q[0]);
        for (const c of cand.slice(0, nExtra)) { G[c[2]][c[1]] = 1; rem--; }
      }
      // etäisyys lähimpään aukkoon (kuvion sisällä)
      const dist = {}, queue = [];
      for (const c of ranked.slice(nFill)) { dist[c[1] + ',' + c[2]] = 0; queue.push([c[1], c[2]]); }
      for (let qi = 0; qi < queue.length; qi++) {
        const [x, y] = queue[qi], d0 = dist[x + ',' + y];
        for (const [dx, dy] of DIRS) {
          const a = x + dx, b = y + dy, k = a + ',' + b;
          if (Tat(a, b) && dist[k] == null) { dist[k] = d0 + 1; queue.push([a, b]); }
        }
      }
      const dOf = (c) => { const d = dist[c[1] + ',' + c[2]]; return d == null ? 1e6 : d; };
      const order = filled.map((c) => [dOf(c) + Math.random() * 0.5, c[1], c[2], dOf(c)]).sort((a, b) => a[0] - b[0]);
      let guard = 0;
      while (rem > 0 && guard < 12) {
        let added = false;
        for (const c of order) {
          if (rem <= 0) break;
          const k = Math.min(rem, c[3] <= 1 ? 2 : 1, 4 - G[c[2]][c[1]]);
          if (k > 0) { G[c[2]][c[1]] += k; rem -= k; added = true; }
        }
        if (!added) break;
        guard++;
      }
    });
    return G;
  }

  // Korjattava esine: kuvio valmiina mutta lommoja (metalli työntynyt sivuun).
  function makeRepairGrid() {
    const G = F.T.map((r) => r.map((v) => (v ? 1 : 0)));
    const cells = [];
    for (let y = 0; y < F.GH; y++) for (let x = 0; x < F.GW; x++) if (F.T[y][x]) cells.push([x, y]);
    const k = Math.max(3, Math.round(F.tCount * 0.10));
    for (let i = 0; i < k && cells.length; i++) {
      const idx = Math.floor(Math.random() * cells.length);
      const [x, y] = cells.splice(idx, 1)[0];
      if (G[y][x] <= 0) continue;
      const nb = DIRS.map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => inb(a, b) && G[b][a] < 3);
      if (!nb.length) continue;
      const [a, b] = nb[Math.floor(Math.random() * nb.length)];
      G[y][x]--; G[b][a]++;
    }
    return G;
  }

  function evalShape() {
    const G = F.grid, T = F.T;
    let match = 0, extra = 0, missing = 0, thick = 0, mass = 0;
    for (let y = 0; y < F.GH; y++) for (let x = 0; x < F.GW; x++) {
      const m = G[y][x];
      mass += m;
      if (T[y][x]) { if (m > 0) { match++; thick += m - 1; } else missing++; }
      else if (m > 0) extra++;
    }
    const acc = (match / (F.tCount + extra)) * (1 - 0.3 * Math.min(1, thick / F.tCount));
    return { acc, match, extra, missing, thick, mass };
  }
  // Tarkkuus -> pisteet. Möhkäle alkaa n. 0.6-0.8 tarkkuudesta, joten muotoilu ratkaisee.
  function shapeScore(acc) {
    const diff = clamp(num(F.order && F.order.challengeDiff, 0), 0, 1);
    const mult = F.order && F.order.royal ? 1.15 : (diff ? 1 + 0.10 * diff : 1);
    const a = mult === 1 ? acc : 1 - (1 - acc) * mult;
    return 100 * clamp((a - 0.45) / 0.5, 0, 1);
  }

  // ---- ruudukon piirto ----
  function drawCell(px, py, cs, m) {
    const shade = m >= 4 ? 0.7 : m === 3 ? 0.8 : m === 2 ? 0.9 : 1;
    S.rect(px, py, cs, cs, MC(shade));
    if (cs >= 6) {
      S.rect(px, py, cs, 1, MC(Math.min(1.15, shade + 0.18)));
      S.rect(px, py + cs - 1, cs, 1, MC(shade * 0.62));
    }
    if (m >= 2) {
      const d = Math.max(1, Math.floor(cs / 5));
      const yy = py + Math.floor(cs / 2) - Math.floor(d / 2);
      for (let k = 0; k < m - 1; k++) S.rect(px + 1 + k * (d + 1), yy, d, d, 'rgba(255,255,255,0.6)');
    }
  }
  function drawTargetOutline(gx, gy, cs, color) {
    for (let y = 0; y < F.GH; y++) for (let x = 0; x < F.GW; x++) {
      if (!F.T[y][x]) continue;
      const px = gx + x * cs, py = gy + y * cs;
      if (!Tat(x, y - 1)) S.rect(px, py, cs, 1, color);
      if (!Tat(x, y + 1)) S.rect(px, py + cs - 1, cs, 1, color);
      if (!Tat(x - 1, y)) S.rect(px, py, 1, cs, color);
      if (!Tat(x + 1, y)) S.rect(px + cs - 1, py, 1, cs, color);
    }
  }
  function drawMetalGrid(gx, gy, cs, opts) {
    opts = opts || {};
    const G = F.grid, T = F.T;
    for (let y = 0; y < F.GH; y++) for (let x = 0; x < F.GW; x++) {
      const px = gx + x * cs, py = gy + y * cs, m = G[y][x];
      if (opts.ghost) {
        S.rect(px, py, cs, cs, T[y][x] ? '#3d2e23' : '#17110e');
        if (!T[y][x] && cs >= 8) S.rect(px, py, 1, 1, '#2a201a');
      }
      if (m > 0) {
        drawCell(px, py, cs, m);
        if (opts.extraMark && !T[y][x]) outline(px, py, cs, cs, 'rgba(255,80,50,0.9)');
      } else if (opts.ghost && T[y][x]) {
        const a = 0.25 + 0.15 * Math.sin(F.t * 4 + x * 0.7 + y);
        S.rect(px + Math.floor(cs / 2) - 1, py + Math.floor(cs / 2) - 1, 2, 2, 'rgba(255,200,120,' + a.toFixed(2) + ')');
      }
    }
    if (opts.outline) drawTargetOutline(gx, gy, cs, 'rgba(255,214,150,0.55)');
  }

  // =====================================================================
  // Yhteiset näkymäosat: lämpömittari, oikea paneeli, ohjeet, vaihepalkki
  // =====================================================================
  const GAUGE = { x: 8, y: 40, w: 40, h: 260, sx: 20, sy: 58, sw: 12, sh: 220 };
  function gy(v) { return GAUGE.sy + GAUGE.sh * (1 - clamp(v, 0, 1)); }
  function heatState(h) {
    const m = F.mat;
    if (h > m.burn) return { t: 'Palaa!', s: 'PALAA', c: '#ff4a3a' };
    if (h > m.heat.hi) return { t: 'Liian kuuma', s: 'KUUMA', c: '#ff9a3a' };
    if (h >= m.heat.lo) return { t: 'Takomislämpö', s: 'HYVÄ', c: '#9fe07a' };
    if (h >= m.heat.lo - 0.08) return { t: 'Hieman kylmä', s: 'VIILEÄ', c: '#ffd27a' };
    return { t: 'Liian kylmä', s: 'KYLMÄ', c: '#8ab4ff' };
  }
  function heatSweet(m) {
    const mid = (m.heat.lo + m.heat.hi) * 0.5;
    const half = Math.max(0.011, (m.heat.hi - m.heat.lo) * 0.10);
    return { lo: mid - half, hi: mid + half };
  }
  function drawGauge(opts) {
    opts = opts || {};
    const G = GAUGE, m = F.mat;
    S.panel(G.x, G.y, G.w, G.h, 'dark');
    txt('Lämpö', G.x + G.w / 2, G.y + 6, { align: 'center', color: '#c8b08a' });
    const n = 55, sl = G.sh / n;
    for (let i = 0; i < n; i++) S.rect(G.sx, G.sy + i * sl, G.sw, Math.ceil(sl), heatCol(1 - (i + 0.5) / n));
    outline(G.sx - 1, G.sy - 1, G.sw + 2, G.sh + 2, '#0c0806');
    // takomisikkuna
    const y1 = gy(m.heat.hi), y0 = gy(m.heat.lo);
    S.rect(G.sx - 5, y1, 3, 1, '#ffffff'); S.rect(G.sx - 5, y0, 3, 1, '#ffffff'); S.rect(G.sx - 5, y1, 1, y0 - y1, '#ffffff');
    S.rect(G.sx + G.sw + 2, y1, 3, 1, '#ffffff'); S.rect(G.sx + G.sw + 2, y0, 3, 1, '#ffffff'); S.rect(G.sx + G.sw + 4, y1, 1, y0 - y1, '#ffffff');
    // pieni vihreä huippualue takomisikkunan sisällä (ahjovaihe, 100 pisteen tavoite)
    if (opts.sweet) {
      const sw = heatSweet(m);
      const sa = gy(sw.hi), sb = gy(sw.lo);
      const sh = Math.max(2, sb - sa);
      S.rect(G.sx, sa, G.sw, sh, 'rgba(95,240,120,0.48)');
      S.rect(G.sx - 3, sa, G.sw + 6, 1, '#5ff078');
      S.rect(G.sx - 3, sa + sh - 1, G.sw + 6, 1, '#5ff078');
    }
    // palamisraja
    S.rect(G.sx - 3, gy(m.burn), G.sw + 6, 1, '#ff3a2a');
    // sammutuslämpö
    // vaiheen oma merkki (esim. hitsauslämpö): opts.mark = luku tai {v, color}
    const mk = opts.mark;
    const mv = typeof mk === 'number' ? mk : mk && typeof mk.v === 'number' ? mk.v : null;
    if (mv != null && isFinite(mv)) {
      const mc = (mk && mk.color) || '#ffe08a';
      S.rect(G.sx - 3, gy(mv), G.sw + 6, 1, mc);
      S.rect(G.sx - 5, gy(mv) - 1, 2, 3, mc);
    }
    if (opts.quench) {
      const tol = PH.quench && PH.quench.tols ? PH.quench.tols().tol : 0.032 * uv('quench');
      const qa = gy(m.quench.temp + tol), qb = gy(m.quench.temp - tol);
      S.rect(G.sx, qa, G.sw, Math.max(1, qb - qa), 'rgba(110,170,255,0.45)');
      S.rect(G.sx - 3, gy(m.quench.temp), G.sw + 6, 1, '#6eaaff');
    }
    // hiilten lämpö
    if (opts.coal) {
      const cy = gy(F.coal);
      S.rect(G.sx - 8, cy - 1, 4, 3, '#ff7a2a'); S.rect(G.sx - 9, cy, 1, 1, '#ff7a2a');
    }
    // metalli
    const hy = gy(F.h);
    S.rect(G.sx - 1, hy, G.sw + 2, 1, '#ffffff');
    for (let i = 0; i < 4; i++) S.rect(G.sx + G.sw + 6 + i, hy - (3 - i), 1, (3 - i) * 2 + 1, '#ffffff');
    const hs = heatState(F.h);
    const blink = hs.s === 'PALAA' || hs.s === 'KYLMÄ' ? (Math.sin(F.t * 10) > -0.3) : true;
    if (blink) txt(hs.s, G.x + G.w / 2, G.sy + G.sh + 7, { align: 'center', color: hs.c });
  }
  function rightPanel(title) {
    S.panel(470, 40, 162, 260, 'dark');
    txt(title, 551, 47, { align: 'center', color: '#ffd27a' });
    S.rect(478, 58, 146, 1, '#3a2a20');
  }
  function label(s, y, c) { txt(s, 480, y, { color: c || '#c8b08a' }); }
  function crackBar(y) {
    label('Halkeamariski', y);
    const c = F.crack >= 1 ? '#ff4a3a' : F.crack > 0.6 ? '#ff9a3a' : '#c8a060';
    S.bar(480, y + 10, 142, 5, F.crack, c);
  }
  function drawHelp(lines) {
    S.panel(4, 304, 632, 52, 'dark');
    if (!lines) return;
    const body = S.wrap(lines[0] || '', 616).slice(0, 2);
    body.forEach((l, i) => txt(l, 12, 311 + i * 10, { color: '#e8dcc8' }));
    txt(lines[1] || '', 12, 337, { color: '#c8a060' });
  }

  // =====================================================================
  // AHJO (käytetään ahjovaiheessa ja jokaisessa uudelleenkuumennuksessa)
  // =====================================================================
  const Forge = {
    compressing: false, blocked: false, fl: 0,
    reset() { this.compressing = false; this.blocked = false; this.fl = 0; },
    update(dt) {
      const overPanel = S.input.x >= 466;
      const holding = (held() && !overPanel) || keyHeld('Space');
      const compressing = holding && F.bpos < 1;
      if (compressing && !this.compressing) sfx('bellows', { vol: 0.8, pitch: rnd(0.9, 1.1) });
      this.compressing = compressing;
      let out = 0;
      if (compressing) { F.bpos = Math.min(1, F.bpos + dt / 0.55); out = 1; }
      else if (!holding) F.bpos = Math.max(0, F.bpos - dt / 0.45);
      this.blocked = holding && F.bpos >= 1;
      F.air += (out - F.air) * Math.min(1, dt * 6);
      const bv = uv('bellows');
      F.coal = clamp(F.coal + (F.air * 0.62 * bv - (0.07 * F.coal + 0.012) * uv('coal')) * dt, 0.08, 1);
      const p = F.mat.props;
      const kh = (0.42 / clamp(p.weight, 0.6, 1.6)) * Math.pow(1 / Math.max(1, F.units), 0.25) * F.mat.heatRate;
      const dh = (F.coal * 1.08 - F.h) * kh;
      F.heatVel = dh > 0 ? dh : 0;
      F.h = clamp(F.h + dh * dt, 0, 1);
      // liekit (taustan hiilien päältä; tausta piirtää itse hiilet, liekit ja palkeet)
      const FC = stn('forge'), C = FC.coals, B = FC.bellows;
      this.fl += dt * (8 + 46 * F.coal * F.coal);
      while (this.fl > 1) {
        this.fl -= 1;
        spawn({ x: rnd(C.x + 14, C.x + C.w - 14), y: rnd(C.y - 6, C.y), vx: rnd(-6, 6), vy: rnd(-55, -20), life: rnd(0.3, 0.7),
          color: heatCol(clamp(F.coal * rnd(0.8, 1.08), 0, 1)), size: Math.random() < 0.3 ? 2 : 1, drag: 0.5 });
      }
      if (out && Math.random() < dt * 30) spawn({ x: B.x + B.w + 2, y: B.y + B.h - 20 + rnd(-1, 1), vx: rnd(40, 80), vy: rnd(-10, 4), life: 0.3, color: 'rgba(220,220,220,0.5)', size: 1 });
      if (F.h > F.mat.burn && Math.random() < dt * 25) {
        burst(C.x + C.w / 2, C.y - 10, 3, { colors: ['#ffffff', '#fff6c8'], speed: 70, life: 0.4, gravity: 40 });
      }
    },
    draw(mode, ph) {
      drawGauge({ coal: true, quench: F.ph && F.ph.key === 'quench', sweet: mode === 'heat', mark: phaseMark() });
      // Tausta (drawWorkshopBG 'forge', opts glow/bellows) piirtää ahjon, hiilet ja palkeet.
      const FC = stn('forge'), C = FC.coals, B = FC.bellows;
      const cx = C.x + C.w / 2, base = C.y + 5;
      // työkappale hiilillä
      const iw = mode === 'heat' ? Math.min(3, F.units) * 17 : 90;
      if (mode === 'heat') { if (!sprIngot(cx, base, F.matId, F.h, F.units)) drawIngotBlock(cx, base, 26 + F.units * 7, 11, F.matId, F.h); }
      else if (!sprBar(cx - 45, base - 8, 90, 8, F.matId, F.h)) drawIngotBlock(cx, base, iw, 8, F.matId, F.h);
      // hiiliä kappaleen etupuolella: näyttää upotetulta hiillokseen
      const n = Math.ceil((iw + 12) / 4), x0 = Math.round(cx - (n * 4) / 2);
      for (let i = 0; i < n; i++) {
        const v = clamp(F.coal * (0.7 + 0.25 * Math.sin(i * 2.7 + F.t * 3)) + 0.12, 0, 0.97);
        S.rect(x0 + i * 4, base - 3 + ((i * 7) % 3 === 0 ? 1 : 0), 4, 3, heatCol(v));
        S.rect(x0 + i * 4, base - 1 + ((i * 7) % 3 === 0 ? 1 : 0), 4, 1, heatCol(v * 0.6));
      }
      if (this.blocked) txt('Päästä irti!', B.x + B.w / 2, B.y - 16, { align: 'center', color: '#ffd27a' });

      // oikea paneeli
      rightPanel(mode === 'heat' ? 'Ahjo' : 'Takaisin ahjossa');
      label('Hiilet', 64);
      S.bar(480, 74, 142, 6, F.coal, heatCol(F.coal));
      label('Metalli', 86);
      const hs = heatState(F.h);
      txt(hs.t, 480, 96, { color: hs.c, scale: 1 });
      if (mode === 'heat') {
        label('Läpikuumennus', 112);
        S.bar(480, 122, 142, 8, ph.soak, ph.soak >= 1 ? '#9fe07a' : '#ffb347');
        txt(pct(ph.soak), 622, 112, { align: 'right', color: '#e8dcc8' });
        label('Ikkunassa ' + ph.tIn.toFixed(1) + ' s', 138, '#9a8a70');
        label('Vihreällä ' + (ph.tSweet || 0).toFixed(1) + ' s', 149, '#7fe07a');
        if (ph.tBurn > 0) label('Palanut ' + ph.tBurn.toFixed(1) + ' s', 160, '#ff6a5a');
        const tip = ph.soak >= 1 ? 'Valmis alasimelle!' : !ph.started ? 'Kuumenna vihreälle alueelle.' : F.h < F.mat.heat.lo ? 'Pumppaa palkeita.' : F.h > F.mat.heat.hi ? 'Anna jäähtyä hieman.' : 'Pidä vihreällä alueella.';
        S.wrap(tip, 142).forEach((l, i) => txt(l, 480, 174 + i * 10, { color: '#e8dcc8' }));
        txt('Hiilet hiipuvat,', 480, 200, { color: '#8a7a60' });
        txt('metalli seuraa viiveellä.', 480, 210, { color: '#8a7a60' });
        if (btn('f_out', 480, 270, 142, 22, 'Alasimelle (Enter)', { enabled: ph.soak >= 1 })) ph.finish();
      } else {
        label('Kuumennuksia: ' + F.reheats, 112, '#9a8a70');
        const q = F.ph && F.ph.key === 'quench';
        const own = F.ph && typeof F.ph.reheatTip === 'string' ? F.ph.reheatTip : '';
        const tip = own || (q ? 'Kuumenna hieman sinisen merkin yli ja palaa.' : 'Kuumenna takomisikkunaan ja palaa alasimelle.');
        S.wrap(tip, 142).forEach((l, i) => txt(l, 480, 130 + i * 10, { color: '#e8dcc8' }));
        if (btn('f_back', 480, 270, 142, 22, q ? 'Takaisin (R)' : 'Alasimelle (R)')) exitReheat();
      }
    },
  };

  function enterReheat(auto) {
    if (F.reheat || F.mode !== 'phase' || F.finished) return;
    F.reheat = true;
    if (!auto) F.reheats++;
    Forge.reset();
    sfx('whoosh');
    loop('fire', true);
    F.lock = 0.15;
    if (F.ph && F.ph.onReheat) runPh(F.ph, 'onReheat');
  }
  // Vaiheen oma lämpömerkki mittariin: def.reheatMark = luku | {v,color} | funktio -> jompikumpi
  function phaseMark() {
    const d = F.ph;
    if (!d || d.reheatMark == null) return null;
    try { return typeof d.reheatMark === 'function' ? d.reheatMark() : d.reheatMark; } catch (e) { return null; }
  }
  function exitReheat() {
    if (!F.reheat) return;
    F.reheat = false;
    loop('fire', false);
    sfx('whoosh');
    F.lock = 0.2;
  }

  // =====================================================================
  // 1. MATERIAALI
  // =====================================================================
  const STAT_ROWS = [
    ['Paino', 'weight', '#a0a4b4', 1.4],
    ['Kovuus', 'hardness', '#8ab4ff', 1],
    ['Sitkeys', 'toughness', '#9fe07a', 1],
    ['Kauneus', 'beauty', '#ffd27a', 1],
  ];
  const MAT_HELP = ['Valitse metalli ja harkkojen määrä. Enemmän harkkoja = painavampi ja kestävämpi esine, mutta enemmän ylimääräistä massaa muotoiltavaksi.',
    ': metalli | Nuolet tai -/+: harkot | Enter: aloita | Esc: luovu työstä'];
  PH.material = {
    key: 'material', label: 'Materiaali', station: 'bench',
    help: [MAT_HELP[0], '1-4' + MAT_HELP[1]],
    enter() {
      const mats = MATS();
      // seokset (recipe != null) vain jos resepti on opittu; tilattu metalli näytetään aina
      const known = (m, k) => {
        if (F.order && F.order.devTest) return true;
        if (k === F.reqMat) return true;
        try { if (S.data && typeof S.data.knows === 'function') return !!S.data.knows(k); } catch (e) { /* oletus */ }
        return !m.recipe;
      };
      this.list = Object.keys(mats).filter((k) => mats[k] && known(mats[k], k)).map((k) => (mats[k].id ? mats[k] : Object.assign({ id: k }, mats[k])));
      if (!this.list.length) this.list = [normMat({})];
      const nk = Math.min(9, this.list.length);
      this.help = [MAT_HELP[0], (nk > 1 ? '1-' + nk : '1') + MAT_HELP[1]];
      let idx = this.list.findIndex((m) => m.id === F.reqMat && !this.locked(m));
      if (idx < 0) idx = this.list.findIndex((m) => !this.locked(m));
      if (idx < 0) idx = 0;
      this.sel = idx;
      F.units = clamp(F.uIdeal, F.uMin, F.uMax);
      this.applySel();
    },
    locked(m) { return !(F.order && F.order.devTest) && num(m.minRep, 0) > (st().rep || 0); },
    applySel() { const m = this.list[this.sel]; if (m) { F.matId = m.id; F.mat = normMat(m); } },
    cardRect(i) {
      const n = this.list.length, rows = Math.max(1, Math.ceil(n / 2));
      const ch = Math.min(126, Math.floor(258 / rows) - 4);
      return { x: 10 + (i % 2) * 202, y: 40 + Math.floor(i / 2) * (ch + 4), w: 198, h: ch };
    },
    select(i) {
      const m = this.list[i];
      if (!m) return;
      if (this.locked(m)) { sfx('error'); floatT('Vaatii mainetta ' + m.minRep, this.cardRect(i).x + 99, this.cardRect(i).y + 60, '#ff9a6a'); return; }
      if (this.sel !== i) sfx('pickup');
      this.sel = i;
      this.applySel();
    },
    setUnits(u) {
      const v = clamp(u, F.uMin, F.uMax);
      if (v !== F.units) { F.units = v; sfx('click'); }
    },
    unitCost(m) {
      if (!m || (F.order && F.order.devTest)) return 0;
      if (typeof S.matCost === 'function' && m.id) return S.matCost(m.id);
      return num(m.cost, 0);
    },
    cost() { const m = this.list[this.sel]; return m ? this.unitCost(m) * F.units : 0; },
    canAfford() { return (st().money || 0) >= this.cost(); },
    confirm() {
      const m = this.list[this.sel];
      if (!m || this.locked(m)) { sfx('error'); return; }
      const cost = this.cost();
      const s = st();
      if ((s.money || 0) < cost) { sfx('error'); floatT('Rahat eivät riitä', 526, 262, '#ff6a5a'); return; }
      s.money -= cost;
      F.cost = cost;
      sfx('coin');
      this.applySel();
      rechain();
      nextPhase();
    },
    update() {
      for (let i = 0; i < this.list.length && i < 9; i++) if (key('Digit' + (i + 1))) this.select(i);
      if (clicked()) {
        for (let i = 0; i < this.list.length; i++) {
          const r = this.cardRect(i);
          if (mouseIn(r.x, r.y, r.w, r.h)) this.select(i);
        }
      }
      if (key('ArrowLeft') || key('ArrowDown') || key('Minus') || key('NumpadSubtract')) this.setUnits(F.units - 1);
      if (key('ArrowRight') || key('ArrowUp') || key('Equal') || key('NumpadAdd')) this.setUnits(F.units + 1);
      if (key('Enter') || key('NumpadEnter')) this.confirm();
    },
    draw(ctx) {
      for (let i = 0; i < this.list.length; i++) {
        const m = this.list[i], nm = normMat(m), r = this.cardRect(i);
        const lock = this.locked(m), sel = i === this.sel;
        // 5-7 metallia (opitut seokset / reseptitesti) -> 3-4 riviä tiiviimpiä kortteja
        const tiny = r.h < 78;
        const cp = r.h < 100;
        const L = tiny
          ? { name: 4, ingot: 16, cost: 14, st0: 24, sdy: 8, win: -1 }
          : cp
            ? { name: 5, ingot: 20, cost: 22, st0: 32, sdy: 9, win: 70 }
            : { name: 8, ingot: 24, cost: 28, st0: 41, sdy: 11, win: 86 };
        S.panel(r.x, r.y, r.w, r.h, sel ? 'paper' : 'wood');
        const tc = sel ? '#2a1a10' : '#f4e9d8', sh = !sel, sub = sel ? '#6a4424' : '#e8c890';
        txt((i + 1) + '. ' + nm.name, r.x + 9, r.y + L.name, { color: tc, scale: tiny ? 1 : 2, shadow: sh });
        if (!sprIngot(r.x + r.w - 30, r.y + L.ingot, nm.id, 0, 1)) drawIngotBlock(r.x + r.w - 30, r.y + L.ingot, 30, 10, nm.id, 0);
        const curCost = this.unitCost(m);
        const baseCost = num(nm.cost, 0);
        const costCol = curCost < baseCost ? (sel ? '#2c6e1e' : '#8be068') : curCost > baseCost ? (sel ? '#9e2618' : '#ff8a68') : sub;
        const costTag = (F.order && F.order.devTest) ? ' (ilmainen)' : curCost < baseCost ? ' (-50 %)' : curCost > baseCost ? ' (+40 %)' : '';
        txt(fm(curCost) + ' / harkko' + costTag, r.x + 9, r.y + L.cost, { color: costCol, shadow: sh });
        STAT_ROWS.forEach((row, k) => {
          const yy = r.y + L.st0 + k * L.sdy;
          txt(row[0], r.x + 9, yy, { color: tc, shadow: sh });
          S.bar(r.x + 62, yy + 1, r.w - 74, 5, nm.props[row[1]] / row[3], row[2], sel ? '#c8b496' : '#1a1110');
        });
        // takomisikkuna lämpöasteikolla
        if (L.win >= 0) {
          const yy = r.y + L.win, bx = r.x + 62, bw = r.w - 74;
          txt('Ikkuna', r.x + 9, yy, { color: tc, shadow: sh });
          for (let k = 0; k < bw; k += 2) S.rect(bx + k, yy + 1, 2, 5, heatCol(k / bw));
          const wx0 = bx + nm.heat.lo * bw, wx1 = bx + nm.heat.hi * bw;
          outline(wx0, yy - 1, Math.max(2, wx1 - wx0), 9, sel ? '#2a1a10' : '#ffffff');
          S.rect(bx + nm.burn * bw, yy - 1, 1, 9, '#ff3a2a');
        }
        if (r.h >= 110) {
          const dsc = m.desc ? S.wrap(m.desc, r.w - 18)[0] : '';
          txt(dsc, r.x + 9, r.y + 100, { color: sel ? '#6a4424' : '#b8a080', shadow: sh });
        }
        if (F.reqMat && m.id === F.reqMat) {
          if (cp) txt('TILATTU', r.x + r.w - 50, r.y + L.cost, { align: 'right', color: sel ? '#2a7a2a' : '#9fe07a', shadow: sh });
          else txt('TILATTU', r.x + r.w - 9, r.y + r.h - 14, { align: 'right', color: sel ? '#2a7a2a' : '#9fe07a', shadow: sh });
        }
        if (lock) {
          S.rect(r.x + 3, r.y + 3, r.w - 6, r.h - 6, 'rgba(10,6,4,0.74)');
          txt('Lukittu', r.x + r.w / 2, r.y + r.h / 2 - 14, { align: 'center', scale: 2, color: '#c8b08a' });
          txt('Vaatii mainetta ' + nm.minRep, r.x + r.w / 2, r.y + r.h / 2 + 8, { align: 'center', color: '#ff9a6a' });
        }
        if (sel) { outline(r.x - 1, r.y - 1, r.w + 2, r.h + 2, '#ffd27a'); outline(r.x - 2, r.y - 2, r.w + 4, r.h + 4, 'rgba(255,210,122,0.4)'); }
      }
      // tilauskortti
      const ox = 420, oy = 40;
      S.panel(ox, oy, 212, 120, 'paper');
      const dk = { color: '#2a1a10', shadow: false };
      txt(F.repair ? 'KORJAUS' : 'TILAUS', ox + 10, oy + 9, { color: '#7a4a24', shadow: false });
      const cn = F.order.customer && F.order.customer.name;
      if (cn) txt(cn, ox + 202, oy + 9, { align: 'right', color: '#7a4a24', shadow: false });
      txt(F.item.name || F.itemId, ox + 10, oy + 21, Object.assign({ scale: 2 }, dk));
      drawItemSafe(null, ox + 172, oy + 42, { scale: 1 });
      const req = F.reqMat ? normMat(MATS()[F.reqMat]).name : 'vapaa valinta';
      txt('Metalli: ' + req, ox + 10, oy + 46, dk);
      if (F.reqMat && F.reqMat !== F.matId) {
        const a = Math.sin(F.t * 6) > 0 ? '#b02010' : '#d04020';
        txt('Poikkeat tilauksesta!', ox + 10, oy + 57, { color: a, shadow: false });
      }
      let wy = oy + 70;
      if (F.wishes.length) {
        F.wishes.forEach((w) => {
          const W = WISHES()[w];
          if (!W) return;
          txt('Toive: ' + W.label, ox + 10, wy, { color: '#1a5a8a', shadow: false });
          wy += 10;
          const d = W.desc || '';
          S.wrap(d, 192).slice(0, 2).forEach((l) => { txt(l, ox + 10, wy, { color: '#6a4a30', shadow: false }); wy += 10; });
        });
      } else txt('Ei erityistoiveita.', ox + 10, wy, { color: '#6a4a30', shadow: false });

      // harkot
      const ux = 420, uy = 164;
      S.panel(ux, uy, 212, 72, 'wood');
      txt('Harkot', ux + 10, uy + 9, { color: '#ffd27a' });
      txt('ihanne ' + F.uIdeal + ' (' + F.uMin + '-' + F.uMax + ')', ux + 202, uy + 9, { align: 'right', color: '#c8b08a' });
      if (btn('m_minus', ux + 10, uy + 22, 22, 18, '-', { enabled: F.units > F.uMin })) this.setUnits(F.units - 1);
      txt(String(F.units), ux + 46, uy + 24, { align: 'center', scale: 2 });
      if (btn('m_plus', ux + 60, uy + 22, 22, 18, '+', { enabled: F.units < F.uMax })) this.setUnits(F.units + 1);
      if (!sprIngot(ux + 150, uy + 40, F.matId, 0, F.units)) {
        for (let k = 0; k < F.units; k++) drawIngotBlock(ux + 112 + (k % 3) * 30, uy + 32 + Math.floor(k / 3) * -9, 26, 8, F.matId, 0);
      }
      const eff = F.units < F.uIdeal ? 'Kevyempi, mutta metalli ei riitä koko kuvioon.'
        : F.units > F.uIdeal ? 'Painavampi ja kestävämpi. Ylimääräinen massa pitää levittää tai leikata.'
          : 'Sopiva määrä metallia.';
      S.wrap(eff, 192).slice(0, 2).forEach((l, i) => txt(l, ux + 10, uy + 46 + i * 10, { color: '#e8dcc8' }));

      // hinta
      const cx = 420, cy = 240;
      S.panel(cx, cy, 212, 60, 'wood');
      const cost = this.cost(), ok = this.canAfford();
      const m = this.list[this.sel];
      const lock = !m || this.locked(m);
      txt('Hinta: ' + fm(cost), cx + 10, cy + 9, { color: ok ? '#ffd27a' : '#ff6a5a' });
      txt('Rahat: ' + fm(st().money || 0), cx + 202, cy + 9, { align: 'right', color: '#c8b08a' });
      if (!ok) txt('Rahat eivät riitä tähän!', cx + 10, cy + 20, { color: '#ff6a5a' });
      if (btn('m_go', cx + 10, cy + 32, 192, 20, 'Aloita takominen (Enter)', { enabled: ok && !lock })) this.confirm();
    },
  };

  // =====================================================================
  // 2. AHJO
  // =====================================================================
  PH.heat = {
    key: 'heat', label: 'Ahjo', station: 'forge',
    help: ['Pumppaa palkeita: läpikuumennus alkaa vasta kun lämpö osuu vihreälle alueelle. Pidä se koko ajan vihreällä 100 pisteeseen! Punainen viiva = palaa!',
      'Välilyönti tai hiiri pohjassa: palkeet (päästä välillä irti) | Enter: alasimelle | Esc: luovu'],
    enter() {
      this.soak = 0;
      this.need = (F.repair ? 3.5 : 4.5) + F.units * 1.1;
      this.tIn = 0; this.tSweet = 0; this.tOver = 0; this.tUnder = 0; this.tBurn = 0;
      this.leftWhite = 0; this.outWhiteT = 0; this.wasInWhite = false;
      this.started = false; this.full = false;
      Forge.reset();
      loop('fire', true);
    },
    update(dt) {
      Forge.update(dt);
      const m = F.mat, h = F.h, sw = heatSweet(m);
      const inWhite = h >= m.heat.lo && h <= m.heat.hi;
      const inSweet = h >= sw.lo && h <= sw.hi;
      if (!this.started) {
        if (inSweet) { this.started = true; this.wasInWhite = true; }
        else if (h > m.heat.hi) {
          this.outWhiteT += dt;
          if (h > m.burn) this.tBurn += dt; else this.tOver += dt;
        }
      }
      if (this.started) {
        if (inWhite) {
          this.tIn += dt; this.wasInWhite = true; this.soak += dt / this.need;
          if (inSweet) this.tSweet += dt;
        } else {
          if (this.wasInWhite) { this.leftWhite++; this.wasInWhite = false; }
          this.outWhiteT += dt;
          if (h > m.heat.hi) {
            if (h > m.burn) this.tBurn += dt; else this.tOver += dt;
            this.soak += (dt / this.need) * 0.6;
          } else this.tUnder += dt;
        }
      }
      this.soak = Math.min(1, this.soak);
      if (this.soak >= 1 && !this.full) {
        this.full = true;
        sfx('pickup');
        floatT('Läpikuumennettu!', 330, 124, '#9fe07a');
      }
      if (this.soak >= 1 && (key('Enter') || key('NumpadEnter'))) this.finish();
    },
    finish() {
      if (F.mode !== 'phase') return;
      const ratio = this.tIn / (this.tIn + 0.6 * this.tOver + 0.4 * this.tUnder + 0.0001);
      const sweetFrac = this.tIn > 0 ? clamp(this.tSweet / this.tIn, 0, 1) : 0;
      const outPen = (this.leftWhite > 0 || this.outWhiteT > 0) ? Math.min(40, this.leftWhite * 5 + this.outWhiteT * 10) : 0;
      const raw = clamp(35 + 51 * ratio + 14 * sweetFrac - outPen - Math.min(45, this.tBurn * 25), 0, 100);
      // 100 pistettä vain jos lämpö pysyi koko läpikuumennuksen ajan vihreällä alueella
      const allSweet = this.tIn > 0 && sweetFrac >= 0.999 && this.leftWhite === 0 && this.outWhiteT === 0 && this.tBurn === 0;
      const score = allSweet ? 100 : Math.min(99, raw);
      const notes = ['Vihreällä ' + this.tSweet.toFixed(1) + ' / ' + this.tIn.toFixed(1) + ' s'];
      if (this.leftWhite > 0) notes.push('Poistui ikkunasta ' + this.leftWhite + ' krt (-' + Math.round(outPen) + ' p)');
      else if (this.tOver > 0.2) notes.push('Liian kuuma ' + this.tOver.toFixed(1) + ' s (-' + Math.round(outPen) + ' p)');
      else if (this.tUnder > 0.5) notes.push('Jäähtyi välillä ' + this.tUnder.toFixed(1) + ' s');
      sfx('whoosh');
      endPhase('heat', score, notes);
    },
    draw() { Forge.draw('heat', this); },
  };

  // =====================================================================
  // 3. VASAROINTI
  // =====================================================================
  const HAREA = { x: 52, y: 40, w: 412, h: 260 };
  const R0 = 34, RIN = 7;
  const DEFAULT_STRETCH = 0.6; // venytys jos ketjussa ei ole vasarointia
  PH.hammer = {
    key: 'hammer', label: 'Vasarointi', station: 'anvil',
    help: ['Lyö kohdemerkkiä kun kutistuva rengas osuu sisäympyrään. Hyvät lyönnit tiivistävät ja venyttävät. Kylmä metalli ei veny ja halkeilee: vie se ajoissa ahjoon (R).',
      'Hiiri tai välilyönti: lyö | R: ahjoon | Esc: luovu'],
    enter() {
      const hits = Math.max(3, Math.round(num(F.item.hits, 8)));
      this.total = F.repair ? Math.max(3, Math.ceil(hits / 2)) : hits;
      this.done = 0; this.combo = 0; this.maxCombo = 0;
      this.points = []; this.densSum = 0;
      this.target = null; this.gap = 0.6; this.endT = -1;
      this.dents = []; this.last = null; this.lastT = 0;
      this.counts = { perfect: 0, good: 0, bad: 0 };
      this.vis = F.stretch;
      this.noise = [];
      for (let i = 0; i < 97; i++) this.noise.push(Math.random());
      // kappaleen mitat
      const u = F.units, sw = F.SW;
      this.w0 = 6 + u * 2; this.h0 = 4 + u;
      this.w1 = clamp(Math.round(sw * 0.95), this.w0 + 4, 46);
      this.h1 = clamp(Math.round((F.tCount / Math.max(1, sw)) * 1.4) + 1, 2, this.h0);
      this.cs = clamp(Math.floor(Math.min(360 / this.w1, 120 / this.h0)), 5, 12);
      this.rcs = clamp(Math.floor(Math.min(380 / F.GW, 150 / F.GH)), 4, 12);
    },
    // kappale makaa taustan alasimen työpinnalla (S.spr.STATION.anvil.face)
    geom() {
      const A = stn('anvil').face;
      let pw, ph, cs;
      if (F.repair) { cs = this.rcs; pw = F.GW; ph = F.GH; }
      else {
        const s = clamp(this.vis, 0, 1);
        cs = this.cs;
        pw = Math.round(lerp(this.w0, this.w1, s)); ph = Math.max(2, Math.round(lerp(this.h0, this.h1, s)));
      }
      const W = pw * cs;
      const x0 = Math.round(Math.max(HAREA.x + 4, Math.min(A.x + A.w / 2 - 10 - W / 2, HAREA.x + HAREA.w - 4 - W)));
      // korjauksessa ruudukon alareunassa on tyhjä marginaali: lasketaan se alasimen tasolle
      return { pw, ph, cs, x0, y0: A.y - (F.repair ? ph - F.gm : ph) * cs };
    },
    tPos(tg) {
      const g = this.geom();
      return { x: g.x0 + tg.fx * g.pw * g.cs, y: g.y0 + tg.fy * g.ph * g.cs };
    },
    ringTime() {
      const diff = clamp(num(F.order && F.order.challengeDiff, 0), 0, 1);
      const mult = F.order && F.order.royal ? 0.80 : (diff ? lerp(1, 0.85, diff) : 1);
      return clamp(1.15 - this.combo * 0.04, 0.72, 1.15) * mult;
    },
    winScale() {
      const diff = clamp(num(F.order && F.order.challengeDiff, 0), 0, 1);
      const mult = F.order && F.order.royal ? 0.82 : (diff ? lerp(1, 0.88, diff) : 1);
      return uv('hammer') * mult;
    },
    spawnTarget() {
      let fx, fy;
      if (F.repair) {
        const cells = [];
        for (let y = 0; y < F.GH; y++) for (let x = 0; x < F.GW; x++) if (F.grid[y][x] > 0) cells.push([x, y]);
        const c = cells.length ? cells[Math.floor(Math.random() * cells.length)] : [F.GW / 2, F.GH / 2];
        fx = (c[0] + 0.5) / F.GW; fy = (c[1] + 0.5) / F.GH;
      } else {
        let tries = 0;
        do {
          fx = rnd(0.12, 0.88); fy = rnd(0.28, 0.72); tries++;
        } while (this.lastFx != null && Math.abs(fx - this.lastFx) < 0.22 && tries < 8);
      }
      this.lastFx = fx;
      this.target = { fx, fy, t: 0, T: this.ringTime() };
    },
    onReheat() { this.target = null; this.gap = 0.7; },
    update(dt) {
      F.h = Math.max(0, F.h - F.mat.cool * 0.5 * dt / uv('tongs'));
      this.vis +=(F.stretch - this.vis) * Math.min(1, dt * 8);
      for (const d of this.dents) d.t += dt;
      this.dents = this.dents.filter((d) => d.t < 0.6);
      this.lastT += dt;
      if (this.endT >= 0) {
        this.endT -= dt;
        if (this.endT < 0) this.finish();
        return;
      }
      if (key('KeyR')) { enterReheat(); return; }
      if (!this.target) {
        this.gap -= dt;
        if (this.gap <= 0 && this.done < this.total) this.spawnTarget();
        return;
      }
      const tg = this.target;
      tg.t += dt;
      const inArea = mouseIn(HAREA.x, HAREA.y, HAREA.w, HAREA.h);
      const strike = (clicked() && inArea) || key('Space');
      const lateWin = 0.115 * this.winScale() + 0.09;
      if (strike) this.resolve({ x: S.input.x, y: S.input.y });
      else if (tg.t > tg.T + lateWin) this.resolve(null);
    },
    resolve(mp) {
      const tg = this.target;
      const hv = this.winScale();
      const e = tg.t - tg.T;
      const pw = 0.045 * hv, gw = 0.115 * hv;
      const p = this.tPos(tg);
      let grade;
      if (!mp) grade = 'late';
      else {
        const d = Math.hypot(mp.x - p.x, mp.y - p.y);
        if (d > 20) grade = 'wrong';
        else {
          let g = Math.abs(e) <= pw ? 2 : Math.abs(e) <= gw ? 1 : 0;
          if (d > 10) g = Math.max(0, g - 1);
          grade = ['off', 'good', 'perfect'][g];
        }
      }
      const m = F.mat, lo = m.heat.lo, hi = m.heat.hi, h = F.h;
      const hf = h > m.burn ? 0.45 : h > hi ? 0.75 : h >= lo ? 1 : h >= lo - 0.08 ? 0.6 : 0.25;
      const pm = h > m.burn ? 0.55 : h > hi ? 0.78 : h >= lo ? 1 : h >= lo - 0.08 ? 0.85 : 0.65;
      const PTS = { perfect: 100, good: 80, off: 35, wrong: 15, late: 0 };
      const Q = { perfect: 1, good: 0.75, off: 0.3, wrong: 0.1, late: 0 };
      const q = Q[grade];
      if (grade === 'perfect' || grade === 'good') { this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo); }
      else this.combo = 0;
      if (grade === 'perfect') this.counts.perfect++; else if (grade === 'good') this.counts.good++; else this.counts.bad++;
      F.stretch += (q * hf * (1 + Math.min(this.combo, 10) * 0.02) / this.total) * 1.15;
      this.densSum += q * hf;
      this.points.push(PTS[grade] * pm);
      const hp = mp || p;
      if (mp) {
        if (h < lo) {
          F.crack += (lo - h) * 3.2 * (1.25 - m.props.toughness) * (grade === 'wrong' ? 0.6 : 1);
          if (h < lo - 0.08) floatT('Liian kylmä!', hp.x, hp.y - 26, '#8ab4ff');
          crackCheck(hp.x, hp.y);
        } else if (h > hi) {
          floatT(h > m.burn ? 'Palaa!' : 'Liian kuuma!', hp.x, hp.y - 26, h > m.burn ? '#ff4a3a' : '#ff9a3a');
        }
        F.h = Math.max(0, F.h - 0.006);
        const gg = this.geom();
        this.dents.push({ fx: (hp.x - gg.x0) / (gg.pw * gg.cs), fy: (hp.y - gg.y0) / (gg.ph * gg.cs), t: 0 });
      }
      const hot = h >= Math.min(0.4, lo);
      const LBL = { perfect: ['Täydellinen!', '#ffe08a'], good: ['Hyvä', '#9fe07a'], off: ['Ohi', '#ff9a4a'], wrong: ['Väärä kohta', '#ff6a5a'], late: ['Myöhässä', '#ff6a5a'] };
      if (grade === 'perfect') {
        sfx('hammerPerfect'); shake(3);
        if (hot) burst(hp.x, hp.y, 22, { colors: SPARKS, speed: 170, life: 0.6 });
      } else if (grade === 'good') {
        sfx('hammer'); shake(2);
        if (hot) burst(hp.x, hp.y, 12, { colors: SPARKS, speed: 130, life: 0.5 });
      } else if (grade === 'off' || grade === 'wrong') {
        sfx('hammerMiss'); shake(1);
        if (hot) burst(hp.x, hp.y, 4, { colors: SPARKS, speed: 80, life: 0.35 });
      } else sfx('whoosh', { vol: 0.5 });
      if (!hot && mp) sfx('clang', { vol: 0.7 });
      floatT(LBL[grade][0] + (this.combo >= 3 ? ' x' + this.combo : ''), hp.x, hp.y - 14, LBL[grade][1]);
      this.last = { grade, txt: LBL[grade][0], col: LBL[grade][1] };
      this.lastT = 0;
      this.done++;
      this.target = null;
      this.gap = 0.28;
      if (this.done >= this.total) this.endT = 0.7;
    },
    finish() {
      if (F.mode !== 'phase') return;
      const avg = this.points.length ? this.points.reduce((a, b) => a + b, 0) / this.points.length : 0;
      const comboFrac = this.total > 0 ? clamp(this.maxCombo / this.total, 0, 1) : 0;
      const score = avg * 0.96 + 4 * comboFrac;
      F.density = this.densSum / this.total;
      const notes = ['Täydellisiä ' + this.counts.perfect + ', hyviä ' + this.counts.good + ', huonoja ' + this.counts.bad,
        'Paras kombo x' + this.maxCombo];
      endPhase('hammer', score, notes);
    },
    drawPiece(g) {
      if (F.repair) { drawMetalGrid(g.x0, g.y0, g.cs, {}); return; }
      const { pw, ph, x0, y0, cs } = g;
      for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) {
        if ((i === 0 || i === pw - 1) && (j === 0 || j === ph - 1)) continue;
        const n = this.noise[(j * 53 + i * 7) % this.noise.length];
        const shade = j === 0 ? 1.12 : j === ph - 1 ? 0.62 : 0.95 - 0.12 * n;
        S.rect(x0 + i * cs, y0 + j * cs, cs, cs, MC(shade));
      }
    },
    draw() {
      drawGauge();
      // alasin on taustassa (drawWorkshopBG 'anvil'); varjo ja hehku kappaleen alle
      const g = this.geom();
      const A = stn('anvil').face;
      S.rect(g.x0 + 2, A.y, g.pw * g.cs - 4, 2, 'rgba(0,0,0,0.35)');
      const glowLo = Math.min(0.45, F.mat.heat.lo);
      if (F.h > glowLo) S.rect(g.x0 + 2, A.y, g.pw * g.cs - 4, 1, 'rgba(255,120,40,' + clamp((F.h - glowLo) * 0.8, 0, 0.35).toFixed(2) + ')');
      this.drawPiece(g);
      for (const d of this.dents) {
        const px = g.x0 + d.fx * g.pw * g.cs, py = g.y0 + d.fy * g.ph * g.cs;
        if (d.t < 0.08) S.rect(px - g.cs, py - g.cs / 2, g.cs * 2, g.cs, '#fff4c8');
        else S.rect(px - g.cs / 2, py - g.cs / 2, g.cs, g.cs, MC(0.7));
      }
      const tg = this.target;
      if (tg) {
        const p = this.tPos(tg);
        const hv = this.winScale();
        const e = tg.t - tg.T;
        const r = e <= 0 ? RIN + (R0 - RIN) * clamp(-e / tg.T, 0, 1) : Math.max(1, RIN * (1 - e / 0.3));
        const ae = Math.abs(e);
        const rc = ae <= 0.045 * hv ? '#ffe08a' : ae <= 0.115 * hv ? '#9fe07a' : '#e8e0d0';
        ringPx(p.x, p.y, RIN, 'rgba(255,255,255,0.55)', 1);
        ringPx(p.x, p.y, r, rc, 2);
        S.rect(p.x - 1, p.y - 5, 2, 3, '#ffffff'); S.rect(p.x - 1, p.y + 3, 2, 3, '#ffffff');
        S.rect(p.x - 5, p.y - 1, 3, 2, '#ffffff'); S.rect(p.x + 3, p.y - 1, 3, 2, '#ffffff');
      }
      // kursori
      if (mouseIn(HAREA.x, HAREA.y, HAREA.w, HAREA.h)) {
        const mx = S.input.x, my = S.input.y;
        S.rect(mx - 4, my, 3, 1, '#ffd27a'); S.rect(mx + 2, my, 3, 1, '#ffd27a');
        S.rect(mx, my - 4, 1, 3, '#ffd27a'); S.rect(mx, my + 2, 1, 3, '#ffd27a');
      }
      // varoitus
      if (F.h < F.mat.heat.lo - 0.08 && Math.sin(F.t * 8) > -0.2) txt('Liian kylmä! Paina R', 258, 50, { align: 'center', color: '#8ab4ff', scale: 2 });
      else if (F.h < F.mat.heat.lo) txt('Metalli jäähtyy...', 258, 50, { align: 'center', color: '#ffd27a' });

      rightPanel('Vasarointi');
      label('Lyönnit', 64); txt(this.done + ' / ' + this.total, 622, 64, { align: 'right' });
      S.bar(480, 74, 142, 5, this.done / this.total, '#c8a060');
      label('Kombo', 86);
      txt('x' + this.combo, 622, 84, { align: 'right', scale: 2, color: this.combo >= 5 ? '#ffe08a' : '#f4e9d8' });
      label('Paras x' + this.maxCombo, 98, '#8a7a60');
      const hs = heatState(F.h);
      label('Metalli', 112); txt(hs.t, 622, 112, { align: 'right', color: hs.c });
      if (!F.repair) {
        label('Venytys', 126);
        S.bar(480, 136, 142, 5, clamp(F.stretch, 0, 1), '#ffb347');
      }
      label('Tiiviys', 146);
      S.bar(480, 156, 142, 5, this.done ? this.densSum / this.done : 0, '#9fe07a');
      crackBar(166);
      if (this.last && this.lastT < 1.2) txt(this.last.txt, 551, 200, { align: 'center', scale: 2, color: this.last.col });
      txt('Kuumennuksia: ' + F.reheats, 480, 254, { color: '#8a7a60' });
      if (btn('h_reheat', 480, 270, 142, 22, 'Ahjoon (R)')) enterReheat();
    },
  };

  // =====================================================================
  // 4. MUOTOILU
  // =====================================================================
  const TOOLS = {
    flat: { name: 'Tasavasara', desc: 'Ainoa tasoitustyökalu: levittää paksun kohdan naapureihin.' },
    peen: { name: 'Pena', desc: 'Siirtää ohuen palan suuntaan kiinni muuhun metalliin.' },
    horn: { name: 'Sarvi', desc: 'Taivuttaa ohuen palan lähimpään kuvion aukkoon.' },
    cut: { name: 'Leikkuri', desc: 'Leikkaa metallia pois (paksusta 2). Massa menetetään.' },
  };
  function touchesMetalAfter(G, a, b, fx, fy) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const rx = a + dx, ry = b + dy;
      if (!inb(rx, ry)) continue;
      if (rx === fx && ry === fy) continue;
      if (G[ry][rx] > 0) return true;
    }
    return false;
  }
  function planStrike(tool, x, y, dir) {
    const G = F.grid, T = F.T;
    const m = G[y][x];
    if (m <= 0) return { ok: false, reason: 'Ei metallia' };
    const av = uv('anvil');
    if (tool === 'flat') {
      if (m < 2) return { ok: false, breaks: true, reason: 'Ohut - lyönti murtaa palan!' };
      const n = Math.min(m - 1, av >= 1.3 ? 3 : 2);
      const nb = DIRS.map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => inb(a, b) && G[b][a] <= m - 2);
      nb.sort((p, q) => ((T[p[1]][p[0]] ? 0 : 10) + G[p[1]][p[0]]) - ((T[q[1]][q[0]] ? 0 : 10) + G[q[1]][q[0]]));
      const moves = nb.slice(0, n).map(([a, b]) => [x, y, a, b]);
      if (!moves.length) return { ok: false, breaks: true, reason: 'Ei tilaa - lyönti murtaa palan!' };
      return { ok: true, moves, removes: [], hole: false };
    }
    if (tool === 'peen') {
      if (m >= 2) return { ok: false, reason: 'Tasoita ensin tasavasaralla' };
      const [dx, dy] = DIRS[dir];
      const range = Math.round(4 + 2 * av);
      for (let k = 1; k <= range; k++) {
        const a = x + dx * k, b = y + dy * k;
        if (!inb(a, b)) return { ok: false, reason: 'Reuna tulee vastaan' };
        if (G[b][a] === 0) {
          if (!touchesMetalAfter(G, a, b, x, y)) return { ok: false, reason: 'Palan on kosketettava metallia' };
          return { ok: true, moves: [[x, y, a, b]], removes: [], hole: T[y][x] };
        }
      }
      return { ok: false, reason: 'Liian pitkä matka' };
    }
    if (tool === 'horn') {
      if (m >= 2) return { ok: false, reason: 'Tasoita ensin tasavasaralla' };
      let best = null, bd = 1e9;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        if (!dx && !dy) continue;
        const a = x + dx, b = y + dy;
        if (!inb(a, b) || !T[b][a] || G[b][a] !== 0) continue;
        if (!touchesMetalAfter(G, a, b, x, y)) continue;
        const d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = [a, b]; }
      }
      if (!best) return { ok: false, reason: 'Ei aukkoa lähellä' };
      return { ok: true, moves: [[x, y, best[0], best[1]]], removes: [], hole: T[y][x] };
    }
    if (tool === 'cut') return { ok: true, moves: [], removes: m >= 3 ? [[x, y], [x, y]] : [[x, y]], hole: m === 1 && T[y][x] };
    return { ok: false, reason: '' };
  }

  PH.shape = {
    key: 'shape', label: 'Muotoilu', station: 'anvil',
    help: ['Siirrä metalli pohjakuvion (vaalea ääriviiva) päälle. Pisteet = paksu kohta. Esikatselu näyttää mihin metalli liikkuu: vihreä kuvioon, oranssi ohi, punainen aukko.',
      '1-4: työkalu | Rulla, oikea nappi tai Q/E: penan suunta | R: ahjoon | Enter: valmis | Esc: luovu'],
    enter() {
      if (!F.grid) {
        // ilman vasarointivaihetta (esim. sormus) möhkäle tehdään oletusvenytyksellä
        if (!F.repair && F.phases.indexOf('hammer') < 0) F.stretch = Math.max(F.stretch, DEFAULT_STRETCH);
        F.grid = F.repair ? makeRepairGrid() : makeBlob();
      }
      this.tools = ['flat', 'peen'];
      if (F.itemId === 'horseshoe') this.tools.push('horn');
      this.tools.push('cut');
      this.tool = 'flat'; this.dir = 0; this.strikes = 0; this.badHeat = 0;
      this.hover = null; this.preview = null; this.flash = [];
      const cs = clamp(Math.floor(Math.min(400 / F.GW, 228 / F.GH)), 5, 16);
      this.L = { cs, gx: Math.round(258 - (F.GW * cs) / 2), gy: Math.round(170 - (F.GH * cs) / 2) };
      this.stats = evalShape();
      this.startAcc = this.stats.acc;
      F.mass0 = F.mass0 || this.stats.mass;
    },
    onReheat() { this.hover = null; this.preview = null; },
    update(dt) {
      F.h = Math.max(0, F.h - F.mat.cool * 0.45 * dt / uv('tongs'));
      for (const f of this.flash) f.t += dt;
      this.flash = this.flash.filter((f) => f.t < 0.35);
      if (key('KeyR')) { enterReheat(); return; }
      this.tools.forEach((t, i) => { if (key('Digit' + (i + 1))) { this.tool = t; sfx('click'); } });
      let rot = 0;
      this.wacc = (this.wacc || 0) * Math.max(0, 1 - dt * 3) + (num(S.input.wheel, 0));
      if (this.wacc >= 40) { rot = 1; this.wacc = 0; } else if (this.wacc <= -40) { rot = -1; this.wacc = 0; }
      if (S.input.rpressed || key('KeyE')) rot = 1;
      if (key('KeyQ')) rot = -1;
      if (rot && F.lock <= 0) {
        this.dir = (this.dir + rot + 4) % 4;
        if (this.tool !== 'peen') this.tool = 'peen';
        sfx('click', { vol: 0.5 });
      }
      const L = this.L;
      const cx = Math.floor((S.input.x - L.gx) / L.cs), cy = Math.floor((S.input.y - L.gy) / L.cs);
      if (inb(cx, cy) && S.input.x >= L.gx && S.input.y >= L.gy) {
        this.hover = { x: cx, y: cy };
        this.preview = planStrike(this.tool, cx, cy, this.dir);
        if (clicked()) this.strike(cx, cy);
      } else { this.hover = null; this.preview = null; }
      if (key('Enter') || key('NumpadEnter')) this.finish();
    },
    pruneIsolated(px, py) {
      const L = this.L;
      let dropped = 0;
      for (let iy = 0; iy < F.GH; iy++) for (let ix = 0; ix < F.GW; ix++) {
        if (F.grid[iy][ix] > 0 && !touchesMetalAfter(F.grid, ix, iy, ix, iy)) {
          F.cutMass = (F.cutMass || 0) + F.grid[iy][ix];
          F.grid[iy][ix] = 0;
          dropped++;
          const dxp = L.gx + (ix + 0.5) * L.cs, dyp = L.gy + (iy + 0.5) * L.cs;
          burst(dxp, dyp, 6, { colors: [metalColFor(F.matId, F.h, 0.9)], speed: 55, life: 0.4 });
        }
      }
      if (dropped) floatT('Irrallinen pala irtosi', px, py - 22, '#ff9a4a');
      return dropped;
    },
    strike(x, y) {
      const pl = planStrike(this.tool, x, y, this.dir);
      const L = this.L;
      const px = L.gx + (x + 0.5) * L.cs, py = L.gy + (y + 0.5) * L.cs;
      if (!pl.ok) {
        // Tasavasaralla turha lyönti palaan jota ei voi tasoittaa murtaa palan rikki
        if (this.tool === 'flat' && pl.breaks && F.grid[y][x] > 0) {
          F.cutMass = (F.cutMass || 0) + F.grid[y][x];
          F.grid[y][x] = 0;
          this.strikes++;
          sfx('crack'); shake(3);
          burst(px, py, 12, { colors: [metalColFor(F.matId, F.h, 0.9), '#ffd860'], speed: 85, life: 0.45 });
          floatT('Pala murtui!', px, py - 8, '#ff5a4a');
          this.pruneIsolated(px, py);
          this.stats = evalShape();
          return;
        }
        sfx('error', { vol: 0.5 }); floatT(pl.reason, px, py - 8, '#ffb0a0'); return;
      }
      const m = F.mat, lo = m.heat.lo, tough = m.props.toughness;
      if (F.h < lo - 0.08) {
        sfx('clang'); shake(1);
        floatT('Liian kylmä!', px, py - 8, '#8ab4ff');
        F.crack += 0.06 * (1.25 - tough);
        F.h = Math.max(0, F.h - 0.002);
        crackCheck(px, py);
        return;
      }
      for (const [fx, fy, tx, ty] of pl.moves) {
        F.grid[fy][fx]--;
        F.grid[ty][tx] = Math.min(4, F.grid[ty][tx] + 1);
        this.flash.push({ x: tx, y: ty, t: 0 });
      }
      for (const [rx, ry] of pl.removes) {
        F.grid[ry][rx]--;
        F.cutMass = (F.cutMass || 0) + 1;
        burst(px, py, 6, { colors: [metalColFor(F.matId, F.h, 0.9)], speed: 60, life: 0.4 });
      }
      // Poista automaattisesti yksin (ilman 8-suuntaisia naapureita) jääneet palat
      this.pruneIsolated(px, py);
      if (F.h < lo) {
        this.badHeat += 1;
        F.crack += 0.025 * (1.25 - tough);
        crackCheck(px, py);
      } else if (F.h > m.heat.hi) {
        this.badHeat += F.h > m.burn ? 1.5 : 1;
        floatT(F.h > m.burn ? 'Palaa!' : 'Liian kuuma!', px, py - 20, F.h > m.burn ? '#ff4a3a' : '#ff9a3a');
      }
      const av = uv('anvil');
      F.h = Math.max(0, F.h - (this.tool === 'horn' ? 0.008 : 0.004) / av);
      this.strikes++;
      sfx(this.tool === 'cut' ? 'clang' : 'hammer', { vol: 0.7, pitch: rnd(0.9, 1.12) });
      shake(1);
      if (F.h >= Math.min(0.42, lo)) burst(px, py, 5, { colors: SPARKS, speed: 90, life: 0.35 });
      const before = this.stats.acc;
      this.stats = evalShape();
      const d = this.stats.acc - before;
      if (Math.abs(d) >= 0.005) floatT((d > 0 ? '+' : '') + (d * 100).toFixed(1) + '%', px, py - 10, d > 0 ? '#9fe07a' : '#ff9a4a');
    },
    finish() {
      if (F.mode !== 'phase') return;
      const s = evalShape();
      this.stats = s;
      F.shapeAcc = s.acc;
      F.finalMass = s.mass;
      if (s.missing / F.tCount > 0.12) addFlaw('Vajaa muoto');
      if (s.extra / F.tCount > 0.12) addFlaw('Purseita');
      const heatPen = this.badHeat > 0 ? Math.min(25, Math.round(this.badHeat * 3)) : 0;
      const score = clamp(shapeScore(s.acc) - heatPen, 0, 100);
      const notes = ['Tarkkuus ' + pct(s.acc) + ' (alussa ' + pct(this.startAcc) + ')',
        heatPen > 0 ? ('Väärä lämpö: -' + heatPen + ' p') : ('Lyöntejä ' + this.strikes)];
      sfx('whoosh');
      endPhase('shape', score, notes);
    },
    draw() {
      drawGauge();
      const L = this.L, cs = L.cs;
      S.panel(L.gx - 8, L.gy - 8, F.GW * cs + 16, F.GH * cs + 16, 'dark');
      drawMetalGrid(L.gx, L.gy, cs, { ghost: true, outline: true, extraMark: true });
      for (const f of this.flash) {
        const a = (1 - f.t / 0.35) * 0.7;
        S.rect(L.gx + f.x * cs, L.gy + f.y * cs, cs, cs, 'rgba(255,240,190,' + a.toFixed(2) + ')');
      }
      const hv = this.hover, pv = this.preview;
      if (hv && !F.reheat) {
        const px = L.gx + hv.x * cs, py = L.gy + hv.y * cs;
        const c = (x) => x * cs + cs / 2;
        if (pv && pv.ok) {
          outline(px - 1, py - 1, cs + 2, cs + 2, '#ffe08a');
          for (const [fx, fy, tx, ty] of pv.moves) {
            const good = F.T[ty][tx];
            const col = good ? '#7fe07a' : '#ff9a3a';
            S.rect(L.gx + tx * cs + 1, L.gy + ty * cs + 1, cs - 2, cs - 2, good ? 'rgba(127,224,122,0.35)' : 'rgba(255,154,58,0.35)');
            outline(L.gx + tx * cs, L.gy + ty * cs, cs, cs, col);
            dotLine(L.gx + c(fx), L.gy + c(fy), L.gx + c(tx), L.gy + c(ty), col, 2);
          }
          for (const [rx, ry] of pv.removes) {
            for (let i = 1; i < cs - 1; i++) {
              S.rect(L.gx + rx * cs + i, L.gy + ry * cs + i, 1, 1, '#ff4a3a');
              S.rect(L.gx + rx * cs + cs - 1 - i, L.gy + ry * cs + i, 1, 1, '#ff4a3a');
            }
          }
          if (pv.hole) outline(px + 1, py + 1, cs - 2, cs - 2, '#ff4a3a');
        } else {
          outline(px, py, cs, cs, '#8a8078');
        }
        if (this.tool === 'peen') arrow(px + cs / 2 + DIRS[this.dir][0] * (cs + 3), py + cs / 2 + DIRS[this.dir][1] * (cs + 3), this.dir, 4, '#ffe08a');
        let note = '';
        let nc = '#ffb0a0';
        if (pv && !pv.ok) note = pv.reason;
        else if (F.h < F.mat.heat.lo - 0.08) { note = 'Liian kylmä'; nc = '#8ab4ff'; }
        if (note) {
          const w = S.textWidth(note);
          txt(note, clamp(S.input.x + 8, 56, 460 - w), clamp(S.input.y + 10, 44, 290), { color: nc });
        }
      }
      if (F.h < F.mat.heat.lo - 0.08 && Math.sin(F.t * 8) > -0.2) txt('Liian kylmä! Paina R', 258, 44, { align: 'center', color: '#8ab4ff' });

      // oikea paneeli
      rightPanel('Muotoilu');
      this.tools.forEach((t, i) => {
        if (btn('s_tool' + i, 478, 62 + i * 17, 146, 15, (i + 1) + ' ' + TOOLS[t].name, { small: true, active: this.tool === t })) this.tool = t;
      });
      let y = 64 + this.tools.length * 17;
      S.wrap(TOOLS[this.tool].desc, 144).slice(0, 2).forEach((l) => { txt(l, 480, y, { color: '#e8dcc8' }); y += 10; });
      if (this.tool === 'peen') {
        txt('Suunta: ' + DIR_NAMES[this.dir], 480, y, { color: '#ffe08a' });
        arrow(612, y + 3, this.dir, 4, '#ffe08a');
      }
      y = 172;
      const s = this.stats;
      label('Tarkkuus', y);
      txt(pct(s.acc), 622, y - 3, { align: 'right', scale: 2, color: scoreCol(shapeScore(s.acc)) });
      S.bar(480, y + 14, 142, 6, s.acc, '#9fe07a');
      txt('Massa ' + s.mass + ' / ' + F.tCount, 480, y + 24, { color: s.mass > F.tCount ? '#ffd27a' : '#e8dcc8' });
      txt('Aukot ' + s.missing + '  Ohi ' + s.extra + '  Paksu ' + s.thick, 480, y + 34, { color: '#c8b08a' });
      crackBar(y + 46);
      if (btn('s_reheat', 480, 248, 142, 20, 'Ahjoon (R)')) enterReheat();
      if (btn('s_done', 480, 272, 142, 22, 'Valmis (Enter)')) this.finish();
    },
  };

  // =====================================================================
  // 5. KARKAISU
  // =====================================================================
  let lastMedium = 'water'; // muistetaan edellinen valinta (vesi/öljy)
  const QUENCH_HELP = ['Odota kunnes hehku vastaa tavoitesävyä (sininen merkki mittarissa), upota pitämällä pohjassa ja nosta kun aika on vihreällä alueella.',
    'Pidä hiiri tai välilyönti: upota | Päästä irti: nosta | R: kuumenna | Esc: luovu'];
  const QUENCH_HELP_OIL = ['Valitse vesi tai öljy ennen upotusta. Öljy antaa leveämmän ikkunan ja vähemmän halkeamia, mutta kovuus jää pienemmäksi.',
    '1/2: vesi/öljy | Pidä hiiri tai välilyönti: upota | Päästä irti: nosta | R: kuumenna | Esc: luovu'];
  PH.quench = {
    key: 'quench', label: 'Karkaisu', station: 'quench',
    help: QUENCH_HELP,
    enter() {
      this.state = 'wait'; this.tDip = 0; this.hPl = 0; this.dy = 0;
      this.sizT = 0; this.endT = -1; this.score = 0; this.notes = [];
      this.oilLv = oilLevel();
      this.medium = this.oilLv >= 1 && lastMedium === 'oil' ? 'oil' : 'water';
      this.help = this.oilLv >= 1 ? QUENCH_HELP_OIL : QUENCH_HELP;
      if (F.h < F.mat.quench.temp + 0.03) {
        enterReheat(true);
        floatT('Kuumenna ensin', 330, 124, '#ffd27a');
      }
    },
    tols() {
      const qv = uv('quench'), m = F.mat;
      const ov = this.medium === 'oil' ? oilWin() : 1;
      return { tol: 0.032 * qv * ov, tolT: (0.20 * qv + 0.07 * m.quench.time) * ov };
    },
    setMedium(md) {
      if (this.state !== 'wait' || this.oilLv < 1 || this.medium === md) return;
      this.medium = md; lastMedium = md;
      sfx('click');
    },
    update(dt) {
      const m = F.mat;
      const oil = this.medium === 'oil';
      if (this.state === 'wait') {
        F.h = Math.max(0.02, F.h - m.cool * 1.3 * dt / uv('tongs'));
        this.dy = Math.max(0, this.dy - dt * 4);
        if (key('KeyR')) { enterReheat(); return; }
        if (this.oilLv >= 1) {
          if (key('Digit1')) this.setMedium('water');
          if (key('Digit2')) this.setMedium('oil');
        }
        const inPlay = mouseIn(52, 40, 412, 260);
        if ((clicked() && inPlay) || key('Space')) {
          this.state = 'dip';
          F.heatVel = 0;
          this.hPl = F.h; this.tDip = 0; this.sizT = 0.6;
          sfx('sizzle', oil ? { vol: 0.6, pitch: 0.7 } : undefined); shake(2);
          const Wq = stn('quench').water;
          if (oil) {
            burst(Wq.x + Wq.w / 2, Wq.y - 2, 26, { colors: ['#3a3430', '#4e4640', '#2a2420'], speed: 60, angle: -Math.PI / 2, spread: 1.4, life: 1.1, gravity: -25, size: 2 });
            if (F.h > 0.5) burst(Wq.x + Wq.w / 2, Wq.y - 2, 10, { colors: ['#ffb030', '#ff7a1a', '#ffd860'], speed: 70, angle: -Math.PI / 2, spread: 1.0, life: 0.4, gravity: -40, size: 2 });
          } else burst(Wq.x + Wq.w / 2, Wq.y - 2, 30, { colors: ['#e8eef2', '#c8d2da', '#ffffff'], speed: 90, angle: -Math.PI / 2, spread: 1.6, life: 0.9, gravity: -30, size: 2 });
        }
      } else if (this.state === 'dip') {
        this.tDip += dt;
        F.h = Math.max(0, F.h - F.h * (oil ? 1.5 : 2.2) * dt);
        this.dy = Math.min(1, this.dy + dt * 6);
        this.sizT -= dt;
        if (this.sizT <= 0 && F.h > 0.08) { this.sizT = 0.6; sfx('sizzle', { vol: clamp(F.h * (oil ? 0.9 : 1.5), 0.2, 1), pitch: oil ? 0.7 : 1 }); }
        const Wq = stn('quench').water, qx = Wq.x + Wq.w / 2;
        if (oil) {
          // öljy savuaa höyryn sijaan; kuumana pintaan lehahtaa liekkejä
          if (Math.random() < dt * (8 + 45 * F.h)) {
            spawn({ x: rnd(qx - 55, qx + 55), y: rnd(Wq.y - 8, Wq.y - 2), vx: rnd(-8, 8), vy: rnd(-30, -12), life: rnd(1.0, 1.8), color: Math.random() < 0.5 ? '#3a3430' : '#57504a', size: Math.random() < 0.5 ? 2 : 3, drag: 0.4 });
          }
          if (F.h > 0.35 && Math.random() < dt * 30 * F.h) spawn({ x: rnd(qx - 40, qx + 40), y: Wq.y - 1, vx: rnd(-6, 6), vy: rnd(-40, -20), life: rnd(0.15, 0.35), color: SPARKS[Math.floor(Math.random() * SPARKS.length)], size: 2 });
          if (Math.random() < dt * 8) spawn({ x: rnd(qx - 45, qx + 45), y: rnd(Wq.y + 4, Wq.y + 44), vx: 0, vy: rnd(-14, -6), life: 0.7, color: '#c8a050', size: 1 });
        } else {
          if (Math.random() < dt * (10 + 60 * F.h)) {
            spawn({ x: rnd(qx - 55, qx + 55), y: rnd(Wq.y - 10, Wq.y - 2), vx: rnd(-12, 12), vy: rnd(-45, -20), life: rnd(0.6, 1.2), color: Math.random() < 0.5 ? '#e8eef2' : '#c0ccd6', size: Math.random() < 0.5 ? 2 : 3, drag: 0.6 });
          }
          if (Math.random() < dt * 20) spawn({ x: rnd(qx - 45, qx + 45), y: rnd(Wq.y + 4, Wq.y + 44), vx: 0, vy: rnd(-30, -15), life: 0.4, color: '#9ac8e8', size: 1 });
        }
        const holding = !!S.input.down || !!(S.input.keys && S.input.keys.has('Space'));
        if (!holding || this.tDip > m.quench.time * 2.6 + 1) {
          this.state = 'out';
          this.evaluate();
          this.endT = 0.8;
          sfx('whoosh');
        }
      } else if (this.state === 'out') {
        this.dy = Math.max(0, this.dy - dt * 4);
        F.h = Math.max(0, F.h - m.cool * dt / uv('tongs'));
        this.endT -= dt;
        if (this.endT <= 0) this.finish();
      }
    },
    evaluate() {
      const m = F.mat, { tol, tolT } = this.tols();
      const qt = m.quench.temp, qtime = m.quench.time;
      const dev = this.hPl - qt, devT = this.tDip - qtime;
      const ad = Math.abs(dev), at = Math.abs(devT);
      // 100 vaatii kymmenesosasekunnin tarkkuuden (+-0.05 s = 0.1 s ikkuna) sekä lämmössä että upotusajassa;
      // vihreän ikkunan reuna antaa ~82 pistettä.
      const coolRate = Math.max(0.01, m.cool * 1.3 / uv('tongs'));
      const bullH = coolRate * 0.05, bullT = 0.05;
      const tempS = ad <= tol
        ? 1 - 0.18 * Math.pow(clamp((ad - bullH) / Math.max(0.004, tol - bullH), 0, 1), 1.1)
        : 0.82 * (1 - clamp((ad - tol) / 0.14, 0, 1));
      const timeS = at <= tolT
        ? 1 - 0.18 * Math.pow(clamp((at - bullT) / Math.max(0.04, tolT - bullT), 0, 1), 1.1)
        : 0.82 * (1 - clamp((at - tolT) / (0.65 + 0.25 * qtime), 0, 1));
      const notes = [];
      const oil = this.medium === 'oil';
      let brittle = 0, soft = 0;
      if (dev > tol + 0.035) { brittle += (dev - tol) * 6; notes.push('Liian kuuma upotus'); }
      else if (dev < -(tol + 0.05)) { soft += (-dev - tol) * 5; notes.push('Liian kylmä upotus'); }
      if (devT > tolT + 0.25) { brittle += (devT - tolT) * 0.5; notes.push('Liian pitkä upotus'); }
      else if (devT < -(tolT + 0.2)) { soft += (-devT - tolT) * 0.6; notes.push('Liian lyhyt upotus'); }
      if (oil) brittle *= 0.5; // öljy sammuttaa pehmeämmin: halkeamariski puolet
      const hard = m.hardenable;
      if (hard >= 0.3) {
        if (brittle > 0.15) addFlaw('Hauras karkaisu', 310, 130);
        else if (soft > 0.15) addFlaw('Pehmeä karkaisu', 310, 130);
      }
      const crackQ = oil ? (dev > tol + 0.22 && (F.crack > 0.7 || dev > 0.32)) : (dev > tol + 0.12 && (F.crack > 0.35 || dev > 0.2));
      if (crackQ) { addFlaw('Sammutushalkeama', 310, 145); sfx('crack'); shake(4); }
      const score = 100 * (0.5 * tempS + 0.5 * timeS);
      F.hardMod = clamp(1 + hard * (0.12 * (score / 100) - soft * 0.6 + brittle * 0.3), 0.6, 1.25);
      if (oil) F.hardMod *= 0.85; // öljyssä saavutettava kovuus jää pienemmäksi
      F.brittle = brittle; F.soft = soft;
      F.quenchMedium = this.medium;
      if (!notes.length) notes.push('Täsmälleen oikein!');
      notes.unshift((oil ? 'Öljyssä ' : 'Upotus ') + this.tDip.toFixed(2) + ' s (tavoite ' + qtime.toFixed(1) + ' s)');
      this.score = score; this.notes = notes;
      floatT(notes[1], 310, 140, score >= 70 ? '#9fe07a' : '#ffb347');
    },
    finish() {
      if (F.mode !== 'phase') return;
      endPhase('quench', this.score, this.notes);
    },
    draw(ctx) {
      drawGauge({ quench: true });
      const m = F.mat;
      // Allas on taustassa (drawWorkshopBG 'quench'); kappale lasketaan sen veteen ja
      // drawQuenchFront piirtää veden pinnan kappaleen päälle.
      const Wq = stn('quench').water, qx = Wq.x + Wq.w / 2;
      const oil = this.medium === 'oil';
      // öljy: tumma kellertävä neste saman altaan päälle (taustan vesi peittyy)
      if (oil) {
        S.rect(Wq.x, Wq.y, Wq.w, Wq.h, 'rgba(58,40,12,0.92)');
        S.rect(Wq.x, Wq.y, Wq.w, 1, '#8a6a24');
      }
      const iy = lerp(Wq.y - 58, Wq.y + 32, this.dy);
      const drawn = drawItemSafe(ctx, qx, iy, { scale: 2, heat: F.h });
      if (!drawn) drawIngotBlock(qx, iy + 6, 80, 10, F.matId, F.h);
      // pihdit esineen oikeasta reunasta yläviistoon
      const isz = S.spr && S.spr.ITEM_SIZE && S.spr.ITEM_SIZE[F.itemId];
      const tx = Math.round(qx + (isz ? isz[0] : 40) - 8);
      for (let i = 0; i < 60; i++) {
        S.rect(tx + i, iy - 8 - i * 0.9, 3, 2, '#2a2420');
        S.rect(tx + 6 + i, iy - 4 - i * 0.9, 3, 2, '#3a3330');
      }
      if (oil) {
        // öljyn pinta kappaleen päälle: läpikuultamaton, hitaasti aaltoileva
        S.rect(Wq.x, Wq.y + 2, Wq.w, Wq.h - 2, 'rgba(70,48,14,0.72)');
        for (let i = 0; i < Wq.w; i += 3) {
          const o = Math.round(Math.sin(F.t * 1.2 + i * 0.07) * 0.7);
          S.rect(Wq.x + i, Wq.y + o, 3, 1, o < 0 ? '#5a4216' : '#b08a34');
        }
        if (this.state === 'dip') for (let i = 0; i < 5; i++) S.rect(rnd(qx - 110, qx + 110), rnd(Wq.y + 4, Wq.y + 50), 2, 2, 'rgba(220,180,90,0.45)');
      } else {
        try { if (hasSpr('drawQuenchFront')) S.spr.drawQuenchFront(ctx || S.ctx, F.t); } catch (e) { /* ei etuvettä */ }
        if (this.state === 'dip') for (let i = 0; i < 8; i++) S.rect(rnd(qx - 120, qx + 120), rnd(Wq.y + 4, Wq.y + 50), 2, 2, 'rgba(200,230,255,0.5)');
      }

      rightPanel('Karkaisu');
      label('Tavoite', 64); txt('Nyt', 556, 64, { color: '#c8b08a' });
      S.rect(480, 75, 64, 26, '#0c0806'); S.rect(482, 77, 60, 22, heatCol(m.quench.temp));
      S.rect(556, 75, 64, 26, '#0c0806'); S.rect(558, 77, 60, 22, heatCol(F.h));
      const { tol, tolT } = this.tols();
      const dev = F.h - m.quench.temp;
      let st2, sc;
      if (this.state !== 'wait') { st2 = this.state === 'dip' ? 'Sihisee...' : 'Nostettu'; sc = '#c8d8e8'; }
      else if (dev > tol) { st2 = 'Liian kuuma - odota'; sc = '#ff9a3a'; }
      else if (dev >= -tol) { st2 = 'Nyt! Upota'; sc = '#9fe07a'; }
      else if (dev >= -tol - 0.08) { st2 = 'Hieman kylmä'; sc = '#ffd27a'; }
      else { st2 = 'Liian kylmä (R)'; sc = '#8ab4ff'; }
      txt(st2, 480, 108, { color: sc });
      // upotusajan mittari
      const qtime = m.quench.time, max = qtime * 2;
      label('Upotusaika', 126);
      const bx = 480, bw = 142;
      S.rect(bx, 137, bw, 10, '#1a1110');
      const a = clamp((qtime - tolT) / max, 0, 1), b = clamp((qtime + tolT) / max, 0, 1);
      S.rect(bx + a * bw, 137, (b - a) * bw, 10, 'rgba(127,224,122,0.45)');
      S.rect(bx + (qtime / max) * bw, 135, 1, 14, '#9fe07a');
      S.rect(bx, 139, clamp(this.tDip / max, 0, 1) * bw, 6, '#6eaaff');
      txt(this.tDip.toFixed(1) + ' s', 622, 126, { align: 'right', color: '#e8dcc8' });
      const hint = m.hardenable >= 0.7 ? 'Teräs: karkaisu ratkaisee kovuuden.' : m.hardenable >= 0.3 ? 'Karkaisu vaikuttaa kovuuteen.' : 'Tämä metalli ei juuri karkene.';
      S.wrap(hint, 142).forEach((l, i) => txt(l, 480, 160 + i * 10, { color: '#8a7a60' }));
      crackBar(196);
      if (this.oilLv >= 1) {
        label(oil ? 'Neste: öljy (pehmeämpi)' : 'Neste: vesi', 222, oil ? '#e0b060' : '#9ac8e8');
        const en = this.state === 'wait';
        if (btn('q_water', 480, 234, 70, 16, '1 Vesi', { small: true, active: !oil, enabled: en })) this.setMedium('water');
        if (btn('q_oil', 552, 234, 70, 16, '2 Öljy', { small: true, active: oil, enabled: en })) this.setMedium('oil');
      }
      if (this.state === 'wait' && btn('q_reheat', 480, 270, 142, 22, 'Kuumenna (R)')) enterReheat();
    },
  };

  // =====================================================================
  // 6. HIONTA
  // =====================================================================
  const SLOW_V = 40, FAST_V = 280;
  PH.grind = {
    key: 'grind', label: 'Hionta', station: 'grind',
    help: ['Vedä terää kiveä vasten tasaisella vauhdilla. Älä hio yli 100-viivan tai terä menee rikki! Älä myöskään viivy yhdessä kohdassa.',
      'Hiiri pohjassa + liike terän päällä: hio | Enter: valmis | Esc: luovu'],
    enter() {
      // uudet hiottavat esineet: terä esineen edge-pisteistä tai johdettuna kuviosta
      if (!Array.isArray(F.edge) || !F.edge.length) {
        try { F.edge = computeEdge(F.shape, F.SW, F.SH); } catch (err) { F.edge = []; }
      }
      if (!F.grid) F.grid = F.T.map((r) => r.map((v) => (v ? 1 : 0))); // ketjussa ei muotoilua
      const e = F.edge.length ? F.edge : [{ x: F.gm, y: F.gm }];
      let minx = 1e9, maxx = -1, miny = 1e9, maxy = -1;
      for (const p of e) { minx = Math.min(minx, p.x); maxx = Math.max(maxx, p.x); miny = Math.min(miny, p.y); maxy = Math.max(maxy, p.y); }
      this.axis = maxx - minx >= maxy - miny ? 'x' : 'y';
      const groups = {};
      for (const p of e) { const k = this.axis === 'x' ? p.x : p.y; (groups[k] = groups[k] || []).push(p); }
      const keys = Object.keys(groups).map(Number).sort((a, b) => a - b);
      this.segs = keys.map((k) => ({ u: k, cells: groups[k], sharp: 0.08, heat: 0, burnt: false, broken: false }));
      this.cells = [];
      this.segs.forEach((s, i) => s.cells.forEach((c) => this.cells.push({ x: c.x, y: c.y, seg: i })));
      // Hiomakivi on taustassa (drawWorkshopBG 'grind'). Kappale joko kiven yläpuolelle
      // (pitkä miekka) tai sen vasemmalle puolelle (kirves), kumpi antaa isommat ruudut.
      const G = stn('grind'), wl = G.wheel.cx - G.wheel.r;
      const top = 48, bottom = G.contact.y - 12;
      const csA = Math.floor(Math.min(392 / F.GW, (bottom - top) / F.GH));
      const csL = Math.floor(Math.min((wl - 76) / F.GW, 236 / F.GH));
      if (csA >= csL) {
        const cs = clamp(csA, 3, 12);
        this.L = { cs, gx: Math.round(258 - (F.GW * cs) / 2), gy: Math.round(bottom - F.GH * cs) };
      } else {
        const cs = clamp(csL, 3, 12);
        this.L = { cs, gx: Math.round((60 + wl - 8) / 2 - (F.GW * cs) / 2), gy: Math.round(170 - (F.GH * cs) / 2) };
      }
      this.speed = 0; this.lastM = null; this.contact = -1; this.zone = '';
      this.good = 0; this.fast = 0; this.slow = 0; this.rough = 0; this.wheelA = 0;
      this.loopOn = false; this.shattered = false; this.endT = -1;
      F.h = Math.min(F.h, 0.1);
    },
    update(dt) {
      this.wheelA += dt * 7;
      if (this.endT >= 0) {
        this.endT -= dt;
        if (this.endT <= 0) this.finish();
        return;
      }
      const mx = S.input.x, my = S.input.y;
      if (this.lastM && dt > 0) {
        const v = Math.hypot(mx - this.lastM.x, my - this.lastM.y) / dt;
        this.speed += (v - this.speed) * Math.min(1, dt * 10);
      }
      this.lastM = { x: mx, y: my };
      this.contact = -1;
      const L = this.L;
      if (held() && mx < 466) {
        let best = -1, bd = 1e9;
        for (const c of this.cells) {
          const cx = L.gx + (c.x + 0.5) * L.cs, cy = L.gy + (c.y + 0.5) * L.cs;
          const d = Math.hypot(mx - cx, my - cy);
          if (d < bd) { bd = d; best = c.seg; }
        }
        if (best >= 0 && bd <= L.cs * 2.5 + 6) this.contact = best;
      }
      const gv = uv('grind');
      const hm = clamp(1.25 - 0.5 * F.mat.props.hardness, 0.7, 1.2);
      if (this.contact >= 0) {
        const v = this.speed;
        const zone = v < SLOW_V ? 'slow' : v > FAST_V ? 'fast' : 'good';
        this.zone = zone;
        const rate = gv * hm * 1.7 * (zone === 'good' ? 1 : zone === 'slow' ? 0.45 : 0.4);
        for (let k = -1; k <= 1; k++) {
          const s = this.segs[this.contact + k];
          if (!s) continue;
          const w = k ? 0.45 : 1;
          if (s.burnt) {
            s.sharp = Math.min(0.55, s.sharp + rate * w * dt * 0.45 * Math.max(0, 0.55 - s.sharp));
            continue;
          }
          const step = rate * w * dt * (s.sharp < 0.80 ? 0.46 : 0.22);
          if (k !== 0) {
            // Naapurisegmentit pysähtyvät 0.98:aan; vain suoraan hiottu kohta voi ylittää 100-viivan
            s.sharp = Math.min(Math.max(s.sharp, 0.98), s.sharp + step);
          } else {
            s.sharp = Math.min(1.22, s.sharp + step);
            if (s.sharp > 1.005 && !s.broken) {
              s.broken = true;
              const c0 = s.cells[0];
              const bx = L.gx + (c0.x + 0.5) * L.cs, by = L.gy + (c0.y + 0.5) * L.cs;
              addFlaw('Rikkinäinen terä', bx, by - 10);
              floatT('Terä rikki!', bx, by - 22, '#ff4a3a');
              sfx('crack'); shake(4);
              burst(bx, by, 14, { colors: ['#d8dce8', '#686e7a', '#ff5a4a'], speed: 120, life: 0.45, gravity: 240 });
            }
          }
        }
        const seg = this.segs[this.contact];
        seg.heat += dt * (zone === 'slow' ? 1.25 : zone === 'good' ? 0.3 : 0.12);
        this[zone] += dt;
        if (zone === 'fast') this.rough += dt;
        const c0 = seg.cells[0];
        const px = L.gx + (c0.x + 0.5) * L.cs, py = L.gy + (c0.y + 0.5) * L.cs;
        const n = zone === 'good' ? 3 : 1;
        for (let i = 0; i < n; i++) {
          spawn({ x: px + rnd(-2, 2), y: py + rnd(-2, 2), vx: rnd(60, 190) * (Math.random() < 0.8 ? 1 : -0.4), vy: rnd(-110, -20), life: rnd(0.25, 0.5), color: SPARKS[Math.floor(Math.random() * SPARKS.length)], size: 1, gravity: 260, drag: 0.8 });
        }
        if (seg.heat >= 1 && !seg.burnt && !seg.broken) {
          seg.burnt = true;
          seg.sharp = Math.min(seg.sharp, 0.55);
          addFlaw('Ylikuumentunut terä', px, py - 12);
          floatT('Sininen läikkä!', px, py - 24, '#6eaaff');
          sfx('sizzle'); shake(2);
        }
        const brokenN = this.segs.filter((s) => s.broken).length;
        if (brokenN >= Math.max(3, Math.ceil(this.segs.length * 0.35)) && !this.shattered) {
          this.shattered = true;
          this.endT = 0.9;
          loop('grind', false); this.loopOn = false;
          floatT('Terä hajosi!', 258, 90, '#ff4a3a');
          sfx('crack'); shake(6);
          return;
        }
        if (zone !== 'slow' && Math.random() < dt * 40) {
          const CP = stn('grind').contact;
          spawn({ x: CP.x + rnd(-6, 6), y: CP.y + 1, vx: rnd(-160, -40), vy: rnd(-90, -10), life: rnd(0.2, 0.45), color: SPARKS[Math.floor(Math.random() * SPARKS.length)], size: 1, gravity: 300, drag: 0.6 });
        }
        if (!this.loopOn) { loop('grind', true); this.loopOn = true; }
      } else {
        this.zone = '';
        if (this.loopOn) { loop('grind', false); this.loopOn = false; }
      }
      for (let i = 0; i < this.segs.length; i++) if (i !== this.contact) this.segs[i].heat = Math.max(0, this.segs[i].heat - dt * 0.45);
      if (key('Enter') || key('NumpadEnter')) this.finish();
    },
    effSharp(s) { return s.broken ? 0 : Math.min(1, s.sharp); },
    mean() { return this.segs.reduce((a, s) => a + this.effSharp(s), 0) / Math.max(1, this.segs.length); },
    finish() {
      if (F.mode !== 'phase') return;
      loop('grind', false); this.loopOn = false;
      const mean = this.mean();
      const sd = Math.sqrt(this.segs.reduce((a, s) => { const d = this.effSharp(s) - mean; return a + d * d; }, 0) / Math.max(1, this.segs.length));
      const contactT = this.good + this.fast + this.slow;
      const even = clamp(1 - sd * 2.2, 0, 1) * (1 - Math.min(0.35, (this.rough / (contactT + 1)) * 0.5));
      const polish = contactT > 0 ? (this.good / contactT) * mean : 0;
      const burnt = this.segs.filter((s) => s.burnt).length;
      const broken = this.segs.filter((s) => s.broken).length;
      const brokenPen = this.shattered ? 65 : Math.min(55, broken * 16);
      const score = clamp(100 * (0.62 * mean + 0.23 * even + 0.15 * polish) + 6 - Math.min(30, burnt * 5) - brokenPen, 0, 100);
      F.sharpMean = mean; F.polish = polish; F.even = even;
      if (even < 0.55) addFlaw('Epätasainen terä');
      const notes = ['Terävyys ' + pct(mean) + ', tasaisuus ' + pct(even)];
      if (broken) notes.push('Rikkinäisiä kohtia ' + broken + ' (yli 100-viivan!)');
      else notes.push('Kiilto ' + pct(polish) + (burnt ? ', ylikuumentuneita ' + burnt : ''));
      endPhase('grind', score, notes);
    },
    draw() {
      const L = this.L, cs = L.cs;
      const CP = stn('grind').contact;
      // hiomakivi on taustassa; kappale
      S.panel(L.gx - 8, L.gy - 8, F.GW * cs + 16, F.GH * cs + 16, 'dark');
      drawMetalGrid(L.gx, L.gy, cs, {});
      for (const c of this.cells) {
        const s = this.segs[c.seg];
        const px = L.gx + c.x * cs, py = L.gy + c.y * cs;
        if (s.broken) {
          S.rect(px, py, cs, cs, 'rgba(210,40,32,0.78)');
          if (cs >= 4) S.rect(px + 1, py + 1, cs - 2, cs - 2, '#1a0c0a');
          outline(px, py, cs, cs, '#ff5a4a');
        } else if (s.burnt) S.rect(px, py, cs, cs, 'rgba(70,110,255,0.65)');
        else {
          S.rect(px, py, cs, cs, 'rgba(255,255,255,' + (0.08 + 0.6 * Math.min(1, s.sharp)).toFixed(2) + ')');
          if (s.heat > 0.05) S.rect(px, py, cs, cs, 'rgba(255,110,40,' + Math.min(0.7, s.heat * 0.7).toFixed(2) + ')');
          if (s.sharp >= 0.94 && Math.sin(F.t * 10 + c.seg) > 0) outline(px, py, cs, cs, '#ffe070');
        }
        if (!s.broken && s.sharp < 0.5 && Math.sin(F.t * 5 + c.seg * 0.4) > 0.6) outline(px, py, cs, cs, 'rgba(255,214,120,0.6)');
      }
      if (this.contact >= 0 && !this.shattered) {
        const s = this.segs[this.contact];
        for (const c of s.cells) outline(L.gx + c.x * cs - 1, L.gy + c.y * cs - 1, cs + 2, cs + 2, s.broken ? '#ff5a4a' : '#fff6c8');
        // kosketusviiva kiveen
        dotLine(S.input.x, S.input.y, CP.x, CP.y, 'rgba(255,216,96,0.5)', 4);
      }
      rightPanel('Hionta');
      const mean = this.mean();
      const burnt = this.segs.filter((s) => s.burnt).length;
      const broken = this.segs.filter((s) => s.broken).length;
      label('Terävyys', 64);
      txt(this.shattered ? 'RIKKI!' : pct(mean), 622, 61, {
        align: 'right', scale: 2,
        color: this.shattered || broken > 0 ? '#ff5a4a' : mean >= 0.85 ? '#9fe07a' : '#ffd27a',
      });
      // osittainen terävyys (asteikko 0..1.22, 100-viiva punaisen vaara-alueen rajalla)
      const n = this.segs.length, bw = 142 / Math.max(1, n);
      const maxS = 1.22, gTop = 78, gH = 34, gBot = gTop + gH - 1;
      const y100 = gBot - Math.round((gH - 2) * (1.0 / maxS));
      const y85 = gBot - Math.round((gH - 2) * (0.85 / maxS));
      S.rect(480, gTop, 142, gH, '#1a1110');
      S.rect(480, gTop, 142, Math.max(1, y100 - gTop), 'rgba(215,42,32,0.28)');
      S.rect(480, y85, 142, 1, 'rgba(159,224,122,0.32)');
      this.segs.forEach((s, i) => {
        const hgt = Math.round((gH - 2) * clamp(s.sharp / maxS, 0, 1));
        const col = s.broken ? '#ff4236' : s.burnt ? '#6e8aff' : s.heat > 0.6 ? '#ff7a3a' : s.sharp >= 0.94 ? '#ffe070' : s.sharp >= 0.85 ? '#9fe07a' : '#d8c8a8';
        S.rect(480 + i * bw, gBot - hgt, Math.max(1, bw - 1), hgt, col);
      });
      // 100-viiva (ylitys rikkoo terän)
      S.rect(480, y100, 142, 1, '#ff6e5a');
      txt('100', 621, gTop, { align: 'right', color: '#ff9a8a' });

      label('Vauhti', 118);
      S.rect(480, 129, 142, 8, '#1a1110');
      const vmax = 400;
      S.rect(480 + (SLOW_V / vmax) * 142, 129, ((FAST_V - SLOW_V) / vmax) * 142, 8, 'rgba(127,224,122,0.35)');
      S.rect(480 + clamp(this.speed / vmax, 0, 1) * 141, 127, 2, 12, this.contact >= 0 ? '#ffe08a' : '#8a7a60');
      const zt = this.shattered ? ['Terä hajosi!', '#ff4a3a'] : this.zone === 'good' ? ['Hyvä tahti', '#9fe07a'] : this.zone === 'slow' ? ['Liian hidas - kuumenee!', '#ff7a3a'] : this.zone === 'fast' ? ['Liian nopea - epätasainen', '#ffd27a'] : ['Paina ja vedä terää', '#8a7a60'];
      txt(zt[0], 480, 144, { color: zt[1] });
      const ct = this.good + this.fast + this.slow;
      label('Kiilto', 160);
      S.bar(480, 170, 142, 5, ct > 0 ? (this.good / ct) * mean : 0, '#c8d8f0');
      let wy = 182;
      if (broken) { txt('Rikki (yli 100): ' + broken, 480, wy, { color: '#ff5a4a' }); wy += 11; }
      if (burnt) { txt('Siniset läikät: ' + burnt, 480, wy, { color: '#6e8aff' }); wy += 11; }
      if (!broken) txt('Yli 100-viivan = rikki!', 480, wy + 2, { color: '#c89a78' });
      if (btn('g_done', 480, 270, 142, 22, 'Valmis (Enter)', { enabled: !this.shattered })) this.finish();
    },
  };

  // =====================================================================
  // Vaiheiden kulku
  // =====================================================================
  // ---- ketju: S.data.stagesFor (fallback: sama logiikka paikallisesti) ----
  const OLD_CHAIN = ['material', 'heat', 'hammer', 'shape', 'quench'];
  const REPAIR_BASE = ['heat', 'hammer', 'shape', 'quench'];
  function localStages(matId, repair) {
    const it = F.item || FALLBACK_ITEM;
    let base;
    if (Array.isArray(it.stages) && it.stages.length) base = ['material'].concat(it.stages.filter((k) => k !== 'material'));
    else { base = OLD_CHAIN.slice(); if (it.grind) base.push('grind'); }
    if (repair) return REPAIR_BASE.filter((k) => base.indexOf(k) >= 0);
    const m = matId ? MATS()[matId] : null;
    const ex = m && Array.isArray(m.extraStages) ? m.extraStages : [];
    if (ex.length) {
      const hi = base.indexOf('heat');
      base.splice(hi >= 0 ? hi + 1 : Math.min(1, base.length), 0, ...ex);
    }
    return base;
  }
  function chainFor(matId, repair) {
    let ch = null;
    try {
      if (S.data && typeof S.data.stagesFor === 'function') ch = S.data.stagesFor(F.itemId, matId || null, !!repair);
    } catch (e) { warnOnce('stagesFor', 'forge: stagesFor kaatui, käytetään oletusketjua'); ch = null; }
    if (!Array.isArray(ch) || !ch.length) ch = localStages(matId, repair);
    const out = [];
    for (const k of ch) {
      if (typeof k !== 'string' || out.indexOf(k) >= 0) continue;
      if (k === 'material' && repair) continue;
      if (!PH[k]) { warnOnce('ph:' + k, 'forge: tuntematon vaihe "' + k + '" ohitetaan'); continue; }
      out.push(k);
    }
    if (!repair && out.indexOf('material') < 0) out.unshift('material');
    if (repair && !out.length) out.push('heat');
    return out;
  }
  // kaikki ketjun pisteavaimet mukaan (null = ei vielä tehty); vanhat viisi aina
  function ensureScoreKeys() {
    for (const k of ['heat', 'hammer', 'shape', 'quench', 'grind']) if (!(k in F.scores)) F.scores[k] = null;
    for (const k of F.phases) if (k !== 'material' && !(k in F.scores)) F.scores[k] = null;
  }
  // Materiaalivaiheen jälkeen: ketju valitulla materiaalilla (seosten extraStages) ja
  // jatko oikeasta kohdasta.
  function rechain() {
    const cur = F.phases[F.phaseIdx] || 'material';
    const ch = chainFor(F.matId, F.repair);
    F.phases = ch;
    F.phaseIdx = ch.indexOf(cur); // -1 -> seuraava alkaa alusta
    ensureScoreKeys();
  }

  // Ulkoisten (rekisteröityjen) vaiheiden kutsut try/catchin sisällä: virhe ei kaada peliä,
  // enter/update-virhe päättää vaiheen keskiarvopisteillä.
  let BUILTIN = null;
  function runPh(def, fn, a) {
    if (!def || typeof def[fn] !== 'function') return undefined;
    if (BUILTIN && BUILTIN.has(def)) return def[fn](a);
    try { return def[fn](a); } catch (e) {
      warnOnce('err:' + def.key + ':' + fn, 'forge: vaihe "' + def.key + '" ' + fn + '() kaatui: ' + (e && e.message));
      if ((fn === 'enter' || fn === 'update') && F.mode === 'phase' && F.ph === def && !F.finished) {
        endPhase(def.key, 50, ['Vaihe keskeytyi']);
      }
    }
    return undefined;
  }

  function startPhase(i) {
    while (i < F.phases.length && !PH[F.phases[i]]) { warnOnce('ph:' + F.phases[i], 'forge: tuntematon vaihe "' + F.phases[i] + '" ohitetaan'); i++; }
    if (i >= F.phases.length) { F.phaseIdx = F.phases.length - 1; toSummary(); return; }
    F.phaseIdx = i;
    F.ph = PH[F.phases[i]];
    F.mode = 'phase';
    F.reheat = false;
    F.lock = 0.3;
    F.flawMark = F.flaws.length;
    F.uiOn = !F.confirm;
    stopLoops();
    runPh(F.ph, 'enter');
    // needsHeat: liian kylmä metalli -> automaattinen pikakuumennus ahjossa
    if (F.mode === 'phase' && F.ph.needsHeat && !F.reheat && F.ph.key !== 'material' && F.h < F.mat.heat.lo) {
      enterReheat(true);
      F.lock = 0.3;
      floatT('Kuumenna ensin', 330, 124, '#ffd27a');
    }
    if (F.mode === 'phase' && F.ph && F.ph.key && S.tut && S.tut.trigger) {
      S.tut.trigger('forge_' + F.ph.key);
    }
  }
  function nextPhase() {
    const i = F.phaseIdx + 1;
    if (i >= F.phases.length) { toSummary(); return; }
    startPhase(i);
  }
  function endPhase(k, score, notes) {
    score = clamp(Math.round(num(score, 0)), 0, 100);
    F.scores[k] = score;
    stopLoops();
    F.reheat = false;
    F.mode = 'interlude';
    F.uiOn = false;
    const lb = (PH[k] && PH[k].label) || (F.ph && F.ph.label) || String(k);
    const nt = Array.isArray(notes) ? notes.map(String) : notes ? [String(notes)] : [];
    F.inter = { key: k, score, notes: nt, t: 0, label: lb, newFlaws: F.flaws.slice(F.flawMark) };
    F.flawMark = F.flaws.length;
    sfx(score >= 90 ? 'happy' : score >= 40 ? 'pickup' : 'hammerMiss');
  }
  function toSummary() {
    stopLoops();
    F.mode = 'summary';
    F.result = buildResult();
    F.sumT = 0;
    F.lock = 0.4;
    sfx('happy');
    burst(150, 120, 30, { colors: ['#ffe08a', '#fff6c8'], speed: 120, life: 0.8, gravity: 80 });
  }

  const FLAW_PEN = {
    'Palanut kohta': 10, 'Hiushalkeama': 12, 'Karkea raerakenne': 5, 'Hauras karkaisu': 8, 'Pehmeä karkaisu': 6,
    'Sammutushalkeama': 15, 'Ylikuumentunut terä': 7, 'Epätasainen terä': 4, 'Rikkinäinen terä': 14, 'Vajaa muoto': 6, 'Purseita': 4,
  };
  // Kestävyyssakot (vanhat) + flawPenalty-rekisteröidyt
  const DUR_PEN = { 'Hiushalkeama': 20, 'Sammutushalkeama': 25, 'Palanut kohta': 12, 'Hauras karkaisu': 10, 'Karkea raerakenne': 6, 'Rikkinäinen terä': 18, 'Vajaa muoto': 5 };
  // scoreWeight-rekisteri tuntemattomille pisteavaimille: key -> { w, affects }
  const SCORE_W = {};
  const AFF_KEYS = ['durability', 'beauty', 'sharpness'];
  function extraKeys() {
    const out = [];
    const add = (k) => { if (k && k !== 'material' && !BASE_W_KEYS[k] && out.indexOf(k) < 0) out.push(k); };
    (F.phases || []).forEach(add);
    Object.keys(F.scores || {}).forEach(add);
    return out;
  }
  const BASE_W_KEYS = { heat: 1, hammer: 1, shape: 1, quench: 1, grind: 1 };
  function buildResult() {
    const sc = F.scores, m = F.mat, p = m.props;
    const hardW = 0.4 + 0.6 * m.hardenable;
    const W = { heat: 0.15, hammer: 0.25, shape: 0.30, quench: 0.15 * hardW, grind: 0.15 };
    const XK = extraKeys();
    let sum = 0, ws = 0;
    for (const k in W) if (sc[k] != null) { sum += sc[k] * W[k]; ws += W[k]; }
    for (const k of XK) {
      if (sc[k] == null || !isFinite(sc[k])) continue;
      const w = SCORE_W[k] ? SCORE_W[k].w : 0.2;
      sum += sc[k] * w; ws += w;
    }
    let q = ws > 0 ? sum / ws : 50;
    for (const f of F.flaws) q -= FLAW_PEN[f] != null ? FLAW_PEN[f] : 5;
    // Jatkuva sakko hyvän lämpöalueen ylityksestä tai palamisesta missä tahansa vaiheessa / uudelleenkuumennuksessa
    const overPen = F.overTime > 0.15 ? Math.min(18, F.overTime * 2.5) : 0;
    const burnPen = F.burnTime > 0 ? Math.min(25, F.burnTime * 15) : 0;
    const heatPen = overPen + burnPen;
    q -= heatPen;
    q = clamp(q, 0, 100);
    // Huippulaadun tiukka mestaruuskäyrä: 75:n jälkeen jokainen piste vaatii yhä enemmän,
    // ja tasan 100 vaatii virheettömän työn sekä täydet 100 pistettä jokaisesta vaiheesta.
    if (q > 75) {
      const t = (q - 75) / 25;
      q = 75 + 25 * Math.pow(t, 1.45);
    }
    let allPerfect = F.flaws.length === 0 && heatPen <= 0 && ws > 0;
    for (const k in W) if (sc[k] != null && sc[k] < 100) allPerfect = false;
    for (const k of XK) if (sc[k] != null && isFinite(sc[k]) && sc[k] < 100) allPerfect = false;
    const quality = allPerfect && q >= 99.95 ? 100 : clamp(Math.min(99, Math.floor(q + 0.35)), 0, 99);

    const v = (k, d) => (sc[k] != null ? sc[k] / 100 : d);
    const massRatio = (F.units / F.uIdeal) * (F.mass0 > 0 && F.finalMass != null ? F.finalMass / F.mass0 : 1);
    const wv = massRatio * p.weight;
    const weight = clamp(Math.round(50 + 80 * (wv - 1)), 0, 100);
    const hardEff = clamp(p.hardness * F.hardMod, 0, 1.2);
    let sharpness;
    // F.blade = esine on hiottava (item.grind tai 'grind' uuden työn ketjussa); korjauksessa
    // hionta puuttuu ketjusta mutta terä lasketaan kuten ennenkin.
    if (F.blade) {
      const g = sc.grind != null ? F.sharpMean : 0.35;
      sharpness = 100 * (0.6 * g + 0.4 * Math.min(1, hardEff)) - (hasFlaw('Ylikuumentunut terä') ? 8 : 0);
    } else sharpness = 10 + 25 * Math.min(1, hardEff);
    let durability = 100 * (0.32 * v('hammer', 0.5) + 0.25 * p.toughness + 0.18 * v('quench', 0.5) + 0.15 * v('heat', 0.5) + 0.10 * clamp(F.density, 0, 1))
      + 12 * (massRatio - 1);
    for (const f of F.flaws) durability -= DUR_PEN[f] || 0;
    durability -= Math.round(overPen * 0.6 + burnPen);
    const finish = F.blade && sc.grind != null ? F.polish : v('quench', 0.5);
    let beauty = 100 * (0.38 * v('shape', 0.5) + 0.32 * p.beauty + 0.15 * finish + 0.15 * v('heat', 0.5)) - 6 * F.flaws.length;
    let weightA = weight;
    // tuntemattomien vaiheiden affects-osuudet: attr sekoitetaan vaiheen pisteisiin
    // (osuuksien summa rajattu 0.85:een); weight -1..1 siirtää painoa +-20 pistettä.
    const acc = { durability: [0, 0], beauty: [0, 0], sharpness: [0, 0] };
    for (const k of XK) {
      const s = sc[k];
      if (s == null || !isFinite(s)) continue;
      const af = (SCORE_W[k] && SCORE_W[k].affects) || {};
      for (const a of AFF_KEYS) {
        const f = clamp(num(af[a], 0), 0, 1);
        if (f > 0) { acc[a][0] += f; acc[a][1] += f * s; }
      }
      const fw = clamp(num(af.weight, 0), -1, 1);
      if (fw) weightA += fw * ((s - 50) / 50) * 20;
    }
    const mix = (base, a) => {
      const [fs, ss] = acc[a];
      if (fs <= 0) return base;
      const f = Math.min(0.85, fs);
      return base * (1 - f) + (ss / fs) * f;
    };
    durability = mix(durability, 'durability');
    beauty = mix(beauty, 'beauty');
    sharpness = mix(sharpness, 'sharpness');
    const scores = { heat: sc.heat, hammer: sc.hammer, shape: sc.shape, quench: sc.quench, grind: F.blade && !F.repair ? sc.grind : null };
    for (const k of XK) scores[k] = sc[k] != null ? sc[k] : null;
    return {
      item: F.itemId, material: F.matId, units: F.units, repair: F.repair,
      quality,
      scores,
      attrs: {
        weight: clamp(Math.round(weightA), 0, 100), sharpness: clamp(Math.round(sharpness), 0, 100),
        durability: clamp(Math.round(durability), 0, 100), beauty: clamp(Math.round(beauty), 0, 100),
      },
      flaws: F.flaws.slice(),
      heatPen: Math.round(heatPen),
      hiltMat: F.hiltMat,
      polishTint: F.polishTint,
      timeSpent: Math.round(F.time),
      cost: F.cost,
    };
  }
  function finish(res) {
    if (F.finished) return;
    F.finished = true;
    F.mode = 'done';
    stopLoops();
    const cb = F.onDone;
    if (cb) cb(res);
  }
  function deliver() {
    if (!F.result) F.result = buildResult();
    F.result.timeSpent = Math.round(F.time);
    sfx('pickup');
    finish(F.result);
  }

  // Napit: estetty kun vaihe ei ole aktiivinen (välipaneeli/dialogi päällä)
  function btn(id, x, y, w, h, lbl, opts) {
    const o = Object.assign({}, opts || {});
    if (!F.uiOn) o.enabled = false;
    return S.button(id, x, y, w, h, lbl, o) && F.uiOn;
  }

  // ---- vaihepalkki ----
  // Pitkillä ketjuilla (jopa 8 vaihetta) nimi lyhennetään: täysi nimi + pisteet ->
  // lyhyt nimi + pisteet -> lyhyt nimi -> katkaistu.
  const SHORT = {
    material: 'Metalli', heat: 'Ahjo', hammer: 'Vasara', shape: 'Muoto', quench: 'Kark.', grind: 'Hionta',
    weld: 'Hitsaus', fold: 'Taitto', dish: 'Kupu', rivet: 'Niitit', engrave: 'Kaiv.', gemset: 'Jalokivet',
    hilt: 'Kahva', polish: 'Sinistys', cast: 'Valu',
  };
  function stageLabel(ph, s, maxW) {
    const full = String(ph.label || ph.key || '?');
    const short = String(ph.short || SHORT[ph.key] || full);
    const sfx2 = s != null ? ' ' + s : '';
    const tw = (t) => (S.textWidth ? S.textWidth(t) : t.length * 6);
    for (const c of [full + sfx2, short + sfx2, short]) if (tw(c) <= maxW) return c;
    let t = short;
    while (t.length > 2 && tw(t + '.') > maxW) t = t.slice(0, -1);
    return t + '.';
  }
  function drawStageBar() {
    S.rect(0, 20, S.W, 17, 'rgba(12,8,6,0.88)');
    const timeLimit = F.order && F.order.timeLimit > 0 ? F.order.timeLimit : 0;
    const showCountdown = timeLimit > 0 && (F.mode === 'phase' || F.mode === 'interlude');
    const n = Math.max(1, F.phases.length), w = (showCountdown ? 482 : 540) / n;
    for (let i = 0; i < F.phases.length; i++) {
      const k = F.phases[i], ph = PH[k] || { key: k, label: k };
      const x = 6 + i * w;
      const done = F.mode === 'summary' || i < F.phaseIdx || (i === F.phaseIdx && F.mode === 'interlude');
      const cur = i === F.phaseIdx && F.mode === 'phase';
      S.rect(x + 1, 22, w - 3, 13, cur ? '#6a4420' : done ? '#2a3a1e' : '#221a14');
      if (cur) outline(x + 1, 22, w - 3, 13, '#ffd27a');
      const s = F.scores[k];
      txt(stageLabel(ph, done && s != null ? s : null, w - 6), x + w / 2, 25, { align: 'center', color: cur ? '#ffe8b0' : done ? '#9fe07a' : '#7a6a5a' });
    }
    if (showCountdown) {
      const over = F.time > timeLimit;
      const left = Math.max(0, timeLimit - F.time);
      const urgent = !over && left < 15;
      const blink = Math.sin(F.t * 10) > 0;
      const bg = over ? '#3a1210' : urgent ? (blink ? '#3a1410' : '#241410') : '#1c1812';
      const bd = over || urgent ? '#ff4a3a' : left <= 30 ? '#c8a040' : '#5a8a44';
      const tc = over ? (blink ? '#ff4a3a' : '#ffb0a0') : urgent ? (blink ? '#ff4a3a' : '#ffd27a') : left <= 30 ? '#ffd27a' : '#9fe07a';
      const lbl = over ? 'AIKA LOPPUI!' : 'Aika ' + fmtTime(Math.ceil(left));
      S.rect(492, 21, 100, 15, bg);
      outline(492, 21, 100, 15, bd);
      txt(lbl, 542, 25, { align: 'center', color: tc });
    } else {
      const over = timeLimit > 0 && F.time > timeLimit;
      txt(fmtTime(F.time), 574, 25, { align: 'center', color: over ? '#ff6a5a' : '#c8b08a' });
    }
    if (F.mode !== 'summary') {
      if (S.button('f_quit', 596, 22, 40, 13, 'Luovu', { small: true, enabled: !F.confirm }) && !F.confirm) openConfirm();
    }
  }

  function drawInterlude() {
    const I = F.inter;
    S.rect(0, 37, S.W, 267, 'rgba(8,5,4,0.5)');
    const pw = 300, ph = 130, x = (S.W - pw) / 2, y = 90;
    S.panel(x, y, pw, ph, 'wood');
    const shown = Math.round(I.score * clamp(I.t / 0.5, 0, 1));
    txt(I.label, S.W / 2, y + 10, { align: 'center', color: '#e8c890' });
    txt(verdict(I.score), S.W / 2, y + 24, { align: 'center', scale: 2, color: scoreCol(I.score) });
    txt(String(shown), S.W / 2, y + 46, { align: 'center', scale: 3, color: scoreCol(I.score) });
    let ly = y + 78;
    for (const nt of I.notes.slice(0, 2)) { txt(nt, S.W / 2, ly, { align: 'center', color: '#e8dcc8' }); ly += 10; }
    if (I.newFlaws.length) { txt('Virhe: ' + I.newFlaws.join(', '), S.W / 2, ly, { align: 'center', color: '#ff6a5a' }); ly += 10; }
    if (I.t > 0.35) txt('Klikkaa jatkaaksesi', S.W / 2, y + ph - 14, { align: 'center', color: '#8a7a60' });
  }

  function drawSummary(ctx) {
    const r = F.result;
    if (!r) return;
    S.panel(14, 40, 612, 262, 'wood');
    // vasen: esine
    S.panel(26, 52, 270, 120, 'dark');
    if (!drawItemSafe(ctx, 161, 110, { scale: 3, heat: 0, quality: r.quality })) drawIngotBlock(161, 116, 120, 14, F.matId, 0);
    const name = (F.item.name || F.itemId) + ' ' + F.mat.elat + (F.repair ? ' (korjattu)' : '');
    txt(name, 161, 178, { align: 'center', color: '#ffe8b0' });
    txt('Laatu', 40, 194, { color: '#e8c890' });
    txt(String(r.quality), 40, 206, { scale: 3, color: scoreCol(r.quality) });
    txt(verdict(r.quality), 110, 212, { color: scoreCol(r.quality), scale: 2 });
    const stars = Math.round(r.quality / 20);
    for (let i = 0; i < 5; i++) {
      if (hasSpr('drawIcon')) { try { S.spr.drawIcon(ctx, i < stars ? 'star' : 'starEmpty', 40 + i * 12, 236); } catch (e) { /* ohita */ } }
      else S.rect(40 + i * 12, 236, 9, 9, i < stars ? '#ffd27a' : '#3a2a20');
    }
    let sy = 252;
    // kaikki ketjun vaiheet ketjun järjestyksessä (vanhoilla esineillä sama kuin ennen)
    const order = F.phases.filter((k) => k !== 'material');
    for (const k of ['heat', 'hammer', 'shape', 'quench', 'grind']) if (order.indexOf(k) < 0 && r.scores[k] != null) order.push(k);
    const parts = [];
    for (const k of order) if (r.scores[k] != null) parts.push(((PH[k] && PH[k].label) || k) + ' ' + r.scores[k]);
    const lines = S.wrap(parts.join(', '), 260);
    for (const l of lines.slice(0, 4)) { txt(l, 40, sy, { color: '#c8b08a' }); sy += 10; }

    // oikea: ominaisuudet
    const x = 314;
    txt('Ominaisuudet', x, 54, { color: '#ffd27a' });
    const AT = [['Paino', 'weight', '#a0a4b4'], ['Terävyys', 'sharpness', '#8ab4ff'], ['Kestävyys', 'durability', '#9fe07a'], ['Kauneus', 'beauty', '#ffd27a']];
    AT.forEach((a, i) => {
      const yy = 68 + i * 14;
      txt(a[0], x, yy, { color: '#e8dcc8' });
      S.bar(x + 64, yy + 1, 180, 6, r.attrs[a[1]] / 100, a[2]);
      txt(String(r.attrs[a[1]]), x + 300, yy, { align: 'right' });
    });
    txt('Puutteet', x, 128, { color: '#ffd27a' });
    if (!r.flaws.length) txt('Ei puutteita', x, 140, { color: '#9fe07a' });
    r.flaws.slice(0, 5).forEach((f, i) => txt('- ' + f, x, 140 + i * 10, { color: '#ff7a6a' }));
    let yy = 196;
    F.wishes.forEach((w) => {
      const W = WISHES()[w];
      if (!W) return;
      let ws = null;
      try { if (S.data && S.data.wishScore) ws = S.data.wishScore(w, Object.assign({}, r, { timeSpent: Math.round(F.time) }), F.item); } catch (e) { ws = null; }
      const t2 = ws == null ? '' : ws >= 0.8 ? 'täyttyy hyvin' : ws >= 0.45 ? 'täyttyy osittain' : 'ei täyty';
      txt('Toive ' + W.label + ': ' + t2, x, yy, { color: ws == null ? '#e8dcc8' : ws >= 0.8 ? '#9fe07a' : ws >= 0.45 ? '#ffd27a' : '#ff7a6a' });
      yy += 10;
    });
    if (F.reqMat && F.reqMat !== F.matId) { txt('Eri metalli kuin tilattiin!', x, yy, { color: '#ff7a6a' }); yy += 10; }
    const royal = !!(F.order && F.order.royal);
    const special = !!(F.order && F.order.special);
    const devTest = !!(F.order && F.order.devTest);
    const supplied = !!(F.order && F.order.suppliedMaterial);
    const costTxt = devTest
      ? '   Reseptitesti (ilmainen)'
      : supplied
        ? (royal ? '   Kuninkaan kulta ja jalokivet' : '   Tilaajan materiaali')
        : (F.cost ? '   Materiaalit ' + fm(F.cost) : '');
    txt('Aika ' + fmtTime(F.time) + costTxt, x, 236, { color: (supplied || devTest) ? '#e8c890' : '#c8b08a' });
    if (F.reheats) txt('Uudelleenkuumennuksia ' + F.reheats, x, 248, { color: '#8a7a60' });
    if (r.heatPen > 0) txt('Lämpöalueen ylitys -' + r.heatPen + ' p', x, F.reheats ? 258 : 248, { color: '#ff9a3a' });
    const btnX = devTest || royal || special ? 420 : 440, btnW = devTest || royal || special ? 196 : 176;
    const btnLbl = devTest ? 'Takaisin testiin (Enter)' : royal ? 'Esittele kuninkaalle (Enter)' : special ? 'Esittele tilaajalle (Enter)' : 'Vie asiakkaalle (Enter)';
    if (S.button('f_deliver', btnX, 268, btnW, 24, btnLbl, { enabled: F.sumT > 0.4 }) && F.sumT > 0.4) deliver();
  }

  function openConfirm() {
    F.confirm = true;
    F.uiOn = false;
    stopLoops();
    PH.grind.loopOn = false;
    sfx('click');
  }
  function closeConfirm() {
    F.confirm = false;
    F.lock = 0.2;
    if (F.mode === 'phase' && (F.reheat || (F.ph && F.ph.key === 'heat'))) loop('fire', true);
  }
  function drawConfirm() {
    S.rect(0, 20, S.W, S.H - 20, 'rgba(6,4,3,0.62)');
    const royal = !!(F.order && F.order.royal);
    const special = !!(F.order && F.order.special);
    const devTest = !!(F.order && F.order.devTest);
    const w = royal || special ? 304 : 280, h = royal || special ? 116 : 104, x = (S.W - w) / 2, y = royal || special ? 112 : 118;
    S.panel(x, y, w, h, 'stone');
    txt(devTest ? 'Lopeta testi?' : 'Luovu työstä?', S.W / 2, y + 12, { align: 'center', scale: 2, color: '#ffe8b0' });
    const msg = devTest ? 'Palataan Dev Moden reseptitestiin.'
      : royal ? 'Kuningas ei suvaitse luovuttamista! Haaste päättyy tappioon.'
        : special ? 'Erikoishaaste epäonnistuu, jos luovut työstä.'
          : (F.cost > 0 ? 'Materiaalit (' + fm(F.cost) + ') menetetään.' : 'Asiakas jää ilman tilaustaan.');
    const lines = S.wrap(msg, w - 24).slice(0, 2);
    lines.forEach((l, i) => txt(l, S.W / 2, y + 35 + i * 10, { align: 'center', color: royal || special ? '#ff9a7a' : '#e8dcc8' }));
    txt('Esc: jatka takomista', S.W / 2, y + 38 + lines.length * 10, { align: 'center', color: '#8a7a60' });
    if (S.button('f_conf_yes', x + 16, y + h - 38, 116, 24, 'Luovu')) { sfx('error'); finish(null); return; }
    if (S.button('f_conf_no', x + w - 132, y + h - 38, 116, 24, 'Jatka')) closeConfirm();
  }

  // =====================================================================
  // Scene
  // =====================================================================
  S.scenes.forge = {
    enter(params) {
      params = params || {};
      const order = params.order || {};
      F.order = order;
      F.onDone = typeof params.onDone === 'function' ? params.onDone : null;
      F.finished = false;
      F.t = 0; F.time = 0; F.lock = 0.4;
      F.itemId = resolveItemId(order);
      F.item = ITEMS()[F.itemId] || FALLBACK_ITEM;
      const u = F.item.units || {};
      F.uMin = Math.max(1, num(u.min, 1));
      F.uMax = Math.max(F.uMin, num(u.max, F.uMin));
      F.uIdeal = clamp(num(u.ideal, F.uMin), F.uMin, F.uMax);
      F.repair = !!order.repair;
      const supplied = !!order.suppliedMaterial;
      F.wishes = resolveWishes(order);
      F.reqMat = resolveMatId(order.material);
      if (F.reqMat && !MATS()[F.reqMat]) F.reqMat = null;
      F.matId = F.reqMat || 'iron';
      if (!MATS()[F.matId]) F.matId = Object.keys(MATS())[0] || 'iron';
      F.mat = normMat(MATS()[F.matId]);
      F.units = supplied ? F.uIdeal : (F.repair ? clamp(num(order.units, F.uIdeal), F.uMin, F.uMax) : F.uIdeal);
      F.cost = 0;
      F.scores = { heat: null, hammer: null, shape: null, quench: null, grind: null };
      F.flaws = []; F.flawMark = 0;
      F.h = 0.08; F.coal = 0.35; F.air = 0; F.bpos = 0; F.heatVel = 0;
      F.burnTime = 0; F.overTime = 0; F.crack = 0; F.reheats = 0; F.reheat = false;
      F.stretch = 0; F.density = 0.5; F.hardMod = 1; F.brittle = 0; F.soft = 0;
      F.sharpMean = 0.35; F.polish = 0; F.even = 1;
      F.grid = null; F.mass0 = 0; F.finalMass = null; F.cutMass = 0; F.shapeAcc = null;
      F.confirm = false; F.result = null; F.inter = null; F.sumT = 0; F.uiOn = false;
      F.quenchMedium = null; F.hiltMat = null; F.polishTint = null; F.ph = null;
      // hiottava esine: item.grind (vanhat) tai 'grind' uuden työn ketjussa (uudet)
      F.blade = !!F.item.grind || chainFor(null, false).indexOf('grind') >= 0;
      buildTarget();
      if (F.repair) F.grid = makeRepairGrid();
      // ketju: materiaalia ei vielä tiedetä -> uudelleen materiaalivaiheen jälkeen (rechain)
      // kuninkaan toimittama materiaali (suppliedMaterial) ohittaa materiaalivaiheen kokonaan
      F.phases = chainFor(F.repair || supplied ? F.matId : null, F.repair);
      if (supplied) {
        F.phases = F.phases.filter((k) => k !== 'material');
        if (!F.phases.length) F.phases = ['heat'];
      }
      ensureScoreKeys();
      F.phaseIdx = -1;
      F.ph = null;
      F.mode = 'phase';
      Forge.reset();
      nextPhase();
    },
    exit() {
      stopLoops();
      F.mode = 'off';
    },
    update(dt) {
      if (F.finished || F.mode === 'off' || F.mode === 'done') return;
      dt = Math.min(num(dt, 0.016), 0.05);
      if (F.mode !== 'summary' && !F.confirm) F.time += dt;
      F.t += dt;
      if (F.lock > 0) F.lock -= dt;
      F.uiOn = F.mode === 'phase' && !F.confirm && !F.finished;
      if (F.confirm) {
        if (S.keyPressed && S.keyPressed('Escape')) closeConfirm();
        return;
      }
      if (F.mode !== 'summary' && S.keyPressed && S.keyPressed('Escape')) { openConfirm(); return; }
      if (F.mode === 'interlude') {
        const I = F.inter;
        I.t += dt;
        const skip = I.t > 0.35 && (S.input.pressed || (S.keyPressed && (S.keyPressed('Enter') || S.keyPressed('Space') || S.keyPressed('NumpadEnter'))));
        if (I.t > 2.4 || skip) nextPhase();
        return;
      }
      if (F.mode === 'summary') {
        F.sumT += dt;
        if (F.sumT > 0.4 && S.keyPressed && (S.keyPressed('Enter') || S.keyPressed('NumpadEnter'))) deliver();
        return;
      }
      // vaihe
      const inForge = F.reheat || (F.ph && F.ph.key === 'heat');
      if (F.reheat) {
        Forge.update(dt);
        if (key('KeyR') || key('Enter') || key('NumpadEnter')) exitReheat();
      } else if (F.ph) {
        // rekisteröidyt needsHeat-vaiheet: scene hoitaa R-näppäimen (vanhat vaiheet hoitavat itse)
        const ext = !(BUILTIN && BUILTIN.has(F.ph));
        const canR = typeof F.ph.canReheat !== 'function' || runPh(F.ph, 'canReheat') !== false;
        if (ext && F.ph.needsHeat && canR && key('KeyR')) enterReheat();
        else runPh(F.ph, 'update', dt);
      }
      if (F.finished || F.mode !== 'phase') return;
      if (!inForge) {
        F.coal = Math.max(0.08, F.coal - (0.07 * F.coal + 0.012) * uv('coal') * dt);
        F.air = 0;
        F.bpos = Math.max(0, F.bpos - dt / 0.45);
        // Jälkilämpö: ahjosta R:llä poistuttaessa lämpö jatkaa hetken nousuaan ennen jäähtymistä
        const coldWork = F.ph && (F.ph.key === 'engrave' || F.ph.key === 'gemset' || F.ph.key === 'rivet' || F.ph.key === 'grind' || F.ph.key === 'hilt' || F.ph.key === 'polish' || F.ph.key === 'cast');
        if (coldWork) F.heatVel = 0;
        else if (F.heatVel > 0.001) {
          F.h = clamp(F.h + F.heatVel * dt, 0, 1);
          F.heatVel *= Math.exp(-dt * 2.2);
          if (F.heatVel <= 0.001) F.heatVel = 0;
        }
      }
      // jatkuvat lämpövaikutukset
      const m = F.mat;
      if (F.ph && F.ph.key !== 'material') {
        if (F.h > m.burn) {
          F.burnTime += dt;
          if (F.burnTime > 0.4 && addFlaw('Palanut kohta', 295, 120)) { sfx('error'); shake(3); }
        }
        // hitsausvaiheet (def.allowHot; oletuksena weld/fold) työskentelevät tarkoituksella
        // takomisikkunan yläpuolella: ei raerakennevirhettä niistä
        const hotOk = F.ph.allowHot != null ? !!F.ph.allowHot : (F.ph.key === 'weld' || F.ph.key === 'fold');
        if (F.h > m.heat.hi && !hotOk) {
          F.overTime += dt;
          if (F.overTime > 3.5) addFlaw('Karkea raerakenne', 295, 132);
        }
      }
    },
    draw(ctx) {
      if (F.mode === 'off') return;
      F.uiOn = F.mode === 'phase' && !F.confirm && !F.finished;
      let station = 'bench';
      if (F.mode === 'phase' || F.mode === 'interlude') station = F.reheat ? 'forge' : (F.ph ? F.ph.station || 'anvil' : 'bench');
      // Tausta piirtää aseman esineet (ahjo+palkeet, alasin, allas, hiomakivi); minipelit
      // käyttävät niitä suoraan, joten taustaa himmennetään vain kevyesti.
      const bgOpts = station === 'forge' ? { glow: clamp(F.coal, 0, 1), bellows: clamp(F.bpos, 0, 1) } : {};
      try {
        if (hasSpr('drawWorkshopBG')) S.spr.drawWorkshopBG(ctx, F.t, station, bgOpts);
        else S.rect(0, 0, S.W, S.H, '#1a1412');
      } catch (e) { S.rect(0, 0, S.W, S.H, '#1a1412'); }
      S.rect(0, 20, S.W, S.H - 20, station === 'bench' ? 'rgba(10,6,4,0.45)' : 'rgba(10,6,4,0.18)');

      if ((F.mode === 'phase' || F.mode === 'interlude') && F.ph) {
        if (F.reheat) {
          Forge.draw('reheat', null);
          const q = F.ph.key === 'quench';
          const own = typeof F.ph.reheatTip === 'string' && F.ph.reheatTip;
          drawHelp([own || (q ? 'Kuumenna metalli hieman tavoitesävyn (sininen merkki) yli palkeilla ja palaa sammutusaltaalle.'
            : 'Kuumenna metalli takaisin takomisikkunaan palkeilla. Varo ylikuumennusta: hiilten lämpö näkyy oranssina merkkinä.'),
          'Välilyönti tai hiiri pohjassa: palkeet | R tai Enter: takaisin | Esc: luovu']);
        } else {
          runPh(F.ph, 'draw', ctx);
          drawHelp(Array.isArray(F.ph.help) ? F.ph.help : [String(F.ph.help || ''), '']);
        }
        if (F.finished) return;
      }
      if (F.mode === 'interlude' && F.inter) drawInterlude();
      if (F.mode === 'summary') {
        drawSummary(ctx);
        const royal = !!(F.order && F.order.royal);
        const special = !!(F.order && F.order.special);
        const devTest = !!(F.order && F.order.devTest);
        drawHelp(devTest
          ? ['Reseptitesti valmis! Tarkista laatu ja palaa kokeilemaan seuraavaa reseptiä.', 'Enter: takaisin reseptitestiin']
          : royal
            ? ['Kruunu on valmis! Esittele työsi kuninkaalle ja ota vastaan hänen tuomionsa.', 'Enter: esittele kuninkaalle']
            : special
              ? ['Erikoistyö on valmis! Esittele työsi tilaajalle arvioitavaksi.', 'Enter: esittele tilaajalle']
              : ['Valmis! Tarkista esine ja vie se asiakkaalle. Hinnasta tingitään vasta kun asiakas on nähnyt työn.', 'Enter: vie asiakkaalle']);
      }
      if (F.finished) return;
      drawStageBar();
      if (F.confirm) drawConfirm();
      if (F.finished) return;
      if (typeof S.hud === 'function') { try { S.hud(ctx); } catch (e) { /* HUD ei kaada takomista */ } }
    },
  };

  // =====================================================================
  // S.forgeKit: julkinen rajapinta techniques.js:lle (SPEC2 2.4). Määritellään
  // latausvaiheessa; techniques.js rekisteröi vaiheensa heti forge.js:n jälkeen.
  // =====================================================================
  BUILTIN = new Set(Object.keys(PH).map((k) => PH[k]));
  const noop = () => {};
  S.forgeKit = {
    F, PH,
    // PH[key] = def; def.key = key. Puuttuvat kentät täydennetään turvallisiksi oletuksiksi.
    register(key, def) {
      if (typeof key !== 'string' || !key || !def || typeof def !== 'object') { warnOnce('reg:' + key, 'forge: virheellinen register(' + key + ')'); return null; }
      def.key = key;
      if (!def.label) def.label = key;
      if (!def.station) def.station = 'anvil';
      // help voi olla getter (vaihekohtainen ohje): ei kirjoiteta getterin päälle
      const hd = Object.getOwnPropertyDescriptor(def, 'help');
      if (!(hd && (hd.get || hd.set)) && !Array.isArray(def.help)) def.help = [String(def.help || ''), ''];
      if (typeof def.enter !== 'function') def.enter = noop;
      if (typeof def.update !== 'function') def.update = noop;
      if (typeof def.draw !== 'function') def.draw = noop;
      PH[key] = def;
      return def;
    },
    // Päättää vaiheen (pisteet 0..100, notes = enintään 2 riviä välipaneeliin), näyttää
    // välipaneelin ja jatkaa ketjua. Palauttaa false jos vaihe ei ollut aktiivinen.
    endPhase(key, score, notes) {
      if (F.mode !== 'phase' || F.finished) return false;
      endPhase(key || (F.ph && F.ph.key), score, notes);
      return true;
    },
    addFlaw, hasFlaw,
    // Uuden virheen sakot: laatu -qualityPen, kestävyys -durabilityPen
    flawPenalty(name, qualityPen, durabilityPen) {
      if (!name) return;
      FLAW_PEN[name] = num(qualityPen, 5);
      DUR_PEN[name] = num(durabilityPen, 0);
    },
    // Tuntemattoman pisteavaimen paino laatuun (oletus 0.2) ja osuudet ominaisuuksiin
    scoreWeight(key, weight, affects) {
      if (!key) return;
      SCORE_W[key] = { w: Math.max(0, num(weight, 0.2)), affects: affects && typeof affects === 'object' ? affects : {} };
    },
    cool(dt, mult) {
      if (!F.mat) return;
      const m = mult == null ? 1 : num(mult, 1);
      F.h = clamp(F.h - F.mat.cool * m * num(dt, 0) / uv('tongs'), 0, 1);
    },
    enterReheat() { enterReheat(false); },
    exitReheat() { exitReheat(); },
    clicked, held, key, keyHeld, mouseIn,
    btn, txt, label, rightPanel,
    drawGauge, heatCol,
    metalCol(shade) { return MC(shade == null ? 1 : shade); },
    metalColFor,
    sfx, burst, spawn, shake, floatT,
    uv, stn, clamp, lerp, rnd,
    AREA: { x: 52, y: 40, w: 412, h: 260 },
    PANEL: { x: 472, y: 40, w: 160, h: 260 },
  };
})();
