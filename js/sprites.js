// Sepän paja – sprites.js (SPRITES): kaikki pikselitaide koodilla, fillRect + offscreen-välimuisti.
(() => {
  const S = window.S = window.S || {};

  // ---------------------------------------------------------------- paletti
  const P = {
    k0: '#0c090a', k1: '#18120f', k2: '#241b17',                 // hiilenmusta
    s0: '#2b2426', s1: '#3b3133', s2: '#4f4442', s3: '#675a55', s4: '#857670', s5: '#a39385', // kivi
    w0: '#26170f', w1: '#3d2516', w2: '#57351f', w3: '#764a2b', w4: '#98663c', w5: '#b8854f', // puu
    f0: '#5c130e', f1: '#9b2a12', f2: '#d6561a', f3: '#f29a2e', f4: '#ffd35c', f5: '#fff4c2', // ahjo
    m0: '#23262c', m1: '#4a4f58', m2: '#7c838e', m3: '#b4bac3', m4: '#e2e6ea',              // metalli
    ochre: '#a88236', ochreD: '#76591f', wine: '#7a2633', wineD: '#4f1620',
    forest: '#3c5a33', forestD: '#263b20', blue: '#3a4f7a', blueD: '#253353',
    sky: '#8ec3dc', skyL: '#cfe8f0', leaf: '#56763a', leafD: '#3a5228', grass: '#7a9a46',
    cream: '#f4e9d8', gold: '#e0b440', goldD: '#9a7420', rust: '#8a4320', rustD: '#5e2a14',
    water: '#2f5c73', waterD: '#1d3c4f', waterL: '#5f97ad', leather: '#6a3f26', leatherD: '#43261a',
  };

  // ---------------------------------------------------------------- apurit
  const R = (c, x, y, w, h, col) => {
    if (w <= 0 || h <= 0) return;
    c.fillStyle = col;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const mk = (w, h) => {
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    return [cv, c];
  };
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  // deterministinen hash -> 0..1
  const hash = (a, b = 0, c = 0) => {
    let x = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647)) | 0;
    x = Math.imul(x ^ (x >>> 13), 1274126177);
    x ^= x >>> 16;
    return (x >>> 0) / 4294967296;
  };
  const rng = (seed) => {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
  // rasteroitu täytetty ympyrä (ei arc-kutsuja)
  const disc = (c, cx, cy, r, col) => {
    c.fillStyle = col;
    for (let dy = -r; dy <= r; dy++) {
      const hw = Math.floor(Math.sqrt(r * r - dy * dy) + 0.35);
      c.fillRect(Math.round(cx - hw), Math.round(cy + dy), hw * 2 + 1, 1);
    }
  };
  // ditteröity täyttö (shakkiruutu), d = 0..1 tiheys (Bayer 4x4)
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const dither = (c, x, y, w, h, col, d) => {
    if (d <= 0) return;
    c.fillStyle = col;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const px = x + i, py = y + j;
      if (BAYER[(py & 3) * 4 + (px & 3)] < d * 16) c.fillRect(px, py, 1, 1);
    }
  };

  // värit
  const rgbCache = new Map();
  const toRgb = (col) => {
    let v = rgbCache.get(col);
    if (v) return v;
    let s = String(col).trim();
    if (s[0] === '#') {
      s = s.slice(1);
      if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
      const n = parseInt(s.slice(0, 6), 16);
      v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    } else {
      const m = s.match(/(\d+)\D+(\d+)\D+(\d+)/);
      v = m ? [+m[1], +m[2], +m[3]] : [128, 128, 128];
    }
    if (isNaN(v[0])) v = [128, 128, 128];
    rgbCache.set(col, v);
    return v;
  };
  const hex2 = (n) => { n = clamp(Math.round(n), 0, 255); return (n < 16 ? '0' : '') + n.toString(16); };
  const rgbStr = (r, g, b) => '#' + hex2(r) + hex2(g) + hex2(b);
  const mix = (a, b, t) => {
    const A = toRgb(a), B = toRgb(b);
    t = clamp(t, 0, 1);
    return rgbStr(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
  };
  const mul = (a, f) => { const A = toRgb(a); return rgbStr(A[0] * f, A[1] * f, A[2] * f); };
  const lum = (a) => { const A = toRgb(a); return (A[0] * 0.3 + A[1] * 0.55 + A[2] * 0.15) / 255; };

  // ---------------------------------------------------------------- hehku & metalli
  const HEAT_STOPS = [
    [0.00, '#1d1517'], [0.25, '#3a1412'], [0.40, '#6e1712'], [0.52, '#a8221a'],
    [0.62, '#d23c1c'], [0.72, '#f06d1f'], [0.82, '#ffa52e'], [0.91, '#ffdc6a'], [1.00, '#fffbe6'],
  ];
  const heatCache = new Map();
  function heatColor(h) {
    h = clamp(+h || 0, 0, 1);
    const key = Math.round(h * 200);
    let v = heatCache.get(key);
    if (v) return v;
    const q = key / 200;
    let i = 0;
    while (i < HEAT_STOPS.length - 2 && q > HEAT_STOPS[i + 1][0]) i++;
    const [a0, c0] = HEAT_STOPS[i], [a1, c1] = HEAT_STOPS[i + 1];
    v = mix(c0, c1, (q - a0) / (a1 - a0));
    heatCache.set(key, v);
    return v;
  }
  const FALLBACK_COLS = ['#2b2b31', '#5d5e66', '#9a9ca6', '#c9cbd2'];
  // seosmateriaalien varavärit, jos data.js ei (vielä) tunne niitä
  const MAT_FALLBACK = {
    damascus: ['#2a2c34', '#5c6070', '#9aa0b0', '#d0d4e0'],
    whitebronze: ['#5a4a2a', '#a08a58', '#d8c48a', '#f4e8c0'],
    gold: ['#5a3d0a', '#a87414', '#e8b62c', '#fff098'],
  };
  function matCols(id) {
    const D = S.data;
    const m = D && D.MATERIALS && D.MATERIALS[id];
    const c = m && m.colors;
    return (Array.isArray(c) && c.length >= 4) ? c : (MAT_FALLBACK[id] || FALLBACK_COLS);
  }
  // damaskon aaltoileva kerroskuvio: -1..1 (raidat ~7 px välein, kiemurtelevat)
  const damWave = (x, y) => Math.sin(x * 0.62 + Math.sin(y * 0.5 + x * 0.11) * 2.6 + y * 0.42);
  // kylmän värin sekoitus hehkuun
  function heatMix(col, h) {
    if (!(h > 0.22)) return col;
    const g = clamp((h - 0.22) / 0.4, 0, 1);
    const hc = heatColor(clamp(h * (0.86 + 0.22 * lum(col)), 0, 1));
    return mix(col, hc, g * (0.55 + 0.45 * g));
  }
  const metalCache = new Map();
  function metalColor(materialId, h = 0, shade = 1) {
    h = clamp(+h || 0, 0, 1);
    shade = clamp(shade == null ? 1 : +shade, 0, 1.5);
    const key = materialId + '|' + Math.round(h * 100) + '|' + Math.round(shade * 20);
    let v = metalCache.get(key);
    if (v) return v;
    const cols = matCols(materialId);
    const pos = clamp(shade * 2, 0, 3);
    const i = Math.min(2, Math.floor(pos));
    v = heatMix(mix(cols[i], cols[i + 1], pos - i), h);
    if (metalCache.size > 4000) metalCache.clear();
    metalCache.set(key, v);
    return v;
  }

  // ---------------------------------------------------------------- ympäristön rakennuspalat
  function stoneWall(c, x0, y0, w, h, seed, bh = 12) {
    R(c, x0, y0, w, h, P.s0);
    const r = rng(seed);
    for (let y = y0; y < y0 + h; y += bh) {
      let x = x0 - Math.floor(r() * 26);
      while (x < x0 + w) {
        const bw = 18 + Math.floor(r() * 20);
        const tone = r();
        const base = tone < 0.18 ? P.s1 : tone < 0.82 ? P.s2 : P.s3;
        const bx = Math.max(x + 1, x0), bx2 = Math.min(x + bw - 1, x0 + w);
        const by = y + 1, by2 = Math.min(y + bh - 1, y0 + h);
        if (bx2 > bx && by2 > by + 1) {
          R(c, bx, by, bx2 - bx, by2 - by, base);
          R(c, bx, by, bx2 - bx, 1, mix(base, P.s5, 0.35));
          R(c, bx, by, 1, by2 - by, mix(base, P.s5, 0.18));
          R(c, bx, by2 - 1, bx2 - bx, 1, mix(base, P.k0, 0.4));
          const n = Math.floor(r() * 5);
          for (let k = 0; k < n; k++) {
            R(c, bx + 1 + Math.floor(r() * Math.max(1, bx2 - bx - 2)), by + 1 + Math.floor(r() * Math.max(1, by2 - by - 3)),
              1 + Math.floor(r() * 2), 1, mix(base, r() < 0.5 ? P.k0 : P.s5, 0.3));
          }
        }
        x += bw;
      }
    }
  }
  // pystysuuntainen ditteröity varjostus (d0 ylhäällä → d1 alhaalla)
  function vshade(c, x, y, w, h, col, d0, d1) {
    for (let j = 0; j < h; j++) dither(c, x, y + j, w, 1, col, d0 + (d1 - d0) * (j / Math.max(1, h - 1)));
  }
  function plankFloor(c, x0, y0, w, h, seed) {
    const r = rng(seed);
    let i = 0;
    for (let y = y0; y < y0 + h; y += 7, i++) {
      const hh = Math.min(7, y0 + h - y);
      const base = (i % 3 === 0) ? P.w2 : (i % 3 === 1 ? P.w1 : mix(P.w1, P.w2, 0.5));
      R(c, x0, y, w, hh, base);
      R(c, x0, y, w, 1, P.w0);
      if (hh > 3) R(c, x0, y + 1, w, 1, mix(base, P.w4, 0.25));
      let x = x0 - Math.floor(r() * 60);
      while (x < x0 + w) {
        x += 40 + Math.floor(r() * 70);
        R(c, x, y, 1, hh, P.w0);
        if (r() < 0.5) R(c, x + 3, y + 3, 1, 1, P.k1); // naulan kanta
      }
      for (let k = 0; k < w / 30; k++) R(c, x0 + Math.floor(r() * w), y + 2 + Math.floor(r() * Math.max(1, hh - 3)), 4 + Math.floor(r() * 10), 1, mix(base, P.w0, 0.35));
    }
  }
  function beam(c, x, y, w, h) {
    R(c, x, y, w, h, P.w2);
    R(c, x, y, w, 1, P.w4);
    R(c, x, y + 1, w, 1, P.w3);
    R(c, x, y + h - 2, w, 2, P.w0);
    for (let i = 0; i < w; i += 23) R(c, x + i + ((i * 7) % 11), y + 3 + (i % 3), 6 + (i % 9), 1, P.w1);
  }
  function post(c, x, y, w, h) {
    R(c, x, y, w, h, P.w2);
    R(c, x, y, 1, h, P.w3);
    R(c, x + w - 2, y, 2, h, P.w0);
    for (let j = 6; j < h; j += 17) R(c, x + 2 + (j % 3), y + j, 1, 6 + (j % 7), P.w1);
  }
  // ulkonäkymä (ikkuna/ovi) – kukkulat absoluuttisessa x:ssä, jolloin näkymät jatkuvat
  function outside(c, x, y, w, h, horizon) {
    const bands = ['#7fb3d0', '#8ec3dc', '#a7d3e3', '#c3e3ec', '#d9eef2'];
    for (let j = 0; j < h; j++) {
      const k = clamp(Math.floor(((y + j) - 40) / ((horizon - 40) / bands.length)), 0, bands.length - 1);
      R(c, x, y + j, w, 1, bands[k]);
    }
    for (let i = 0; i < w; i++) {
      const ax = x + i;
      const hy1 = Math.round(horizon - 10 + Math.sin(ax * 0.045) * 5 + Math.sin(ax * 0.13) * 2);
      const hy2 = Math.round(horizon + 2 + Math.sin(ax * 0.07 + 2) * 3);
      if (hy1 < y + h) R(c, ax, Math.max(y, hy1), 1, y + h - Math.max(y, hy1), '#8fae8a');
      if (hy2 < y + h) R(c, ax, Math.max(y, hy2), 1, y + h - Math.max(y, hy2), P.leaf);
    }
    // pilvi
    const cx = x + Math.floor(w * 0.3);
    R(c, cx, y + 10, 18, 3, P.cream); R(c, cx + 4, y + 7, 9, 3, P.cream); R(c, cx + 2, y + 13, 14, 1, '#d6dde0');
  }
  // valmiiksi lasketut hehkukanvakset (porrastetut läpikuultavat renkaat)
  const glowCache = new Map();
  function glowCanvas(r, col, maxA, bands) {
    const key = r + col + maxA + '|' + bands;
    let g = glowCache.get(key);
    if (g) return g;
    const [cv, c] = mk(r * 2 + 1, r * 2 + 1);
    c.globalAlpha = maxA / bands;
    for (let k = bands; k >= 1; k--) disc(c, r, r, Math.round(r * k / bands), col);
    glowCache.set(key, cv);
    return cv;
  }
  const flick = (t, s = 0) => clamp(0.78 + 0.1 * Math.sin(t * 7.3 + s) + 0.07 * Math.sin(t * 12.7 + 1 + s) + 0.05 * Math.sin(t * 2.3 + s * 2), 0, 1);
  function drawGlow(ctx, cx, cy, r, col, a) {
    const g = glowCanvas(r, col, 1, 5);
    const old = ctx.globalAlpha;
    ctx.globalAlpha = clamp(a, 0, 1);
    ctx.drawImage(g, Math.round(cx - r), Math.round(cy - r));
    ctx.globalAlpha = old;
  }
  // hehkuvat hiilet: kumpu, keskellä kuumin
  function drawCoals(ctx, x, y, w, h, t, glow, seed = 1) {
    const cw = 4, chh = 3;
    const cols = Math.floor(w / cw), rows = Math.max(1, Math.floor(h / chh));
    for (let j = 0; j < rows; j++) {
      const inset = Math.round((rows - 1 - j) * cw * 0.9);
      for (let i = 0; i < cols; i++) {
        const px = x + i * cw + ((j & 1) ? 2 : 0);
        if (px < x + inset || px + cw > x + w - inset + 2) continue;
        const hs = hash(i, j, seed);
        const centre = 1 - Math.abs((i + 0.5) / cols - 0.5) * 1.6;
        const n = 0.5 + 0.5 * Math.sin(t * (1.1 + hs * 2.4) + hs * 6.283);
        const depth = (j + 1) / rows;
        let hv = glow * (0.35 + 0.45 * n) * (0.55 + 0.45 * centre) * (0.6 + 0.5 * depth);
        if (hs < 0.18) hv *= 0.35; // kuonaa / mustaa hiiltä
        const py = y + j * chh;
        R(ctx, px, py, cw, chh, heatColor(clamp(0.18 + hv, 0, 0.97)));
        R(ctx, px, py + chh - 1, cw, 1, heatColor(clamp(0.1 + hv * 0.6, 0, 0.9)));
        if (hs > 0.8 && hv > 0.4) R(ctx, px + 1, py, 2, 1, heatColor(clamp(hv + 0.2, 0, 1)));
      }
    }
  }
  function drawFlames(ctx, x, baseY, w, maxH, t, glow) {
    for (let i = 0; i < w; i += 2) {
      const env = Math.sin(Math.PI * (i + 1) / (w + 1));
      const n = 0.5 + 0.25 * Math.sin(t * 9 + i * 0.7) + 0.25 * Math.sin(t * 5.3 - i * 1.3);
      const fh = Math.round(maxH * glow * env * (0.25 + 0.75 * n));
      if (fh < 2) continue;
      R(ctx, x + i, baseY - fh, 2, fh, P.f1);
      const h2 = Math.round(fh * 0.7);
      R(ctx, x + i, baseY - h2, 2, h2, P.f2);
      const h3 = Math.round(fh * 0.42);
      R(ctx, x + i, baseY - h3, 2, h3, P.f3);
      const h4 = Math.round(fh * 0.18);
      if (glow > 0.5) R(ctx, x + i, baseY - h4, 2, h4, P.f4);
    }
  }
  function drawSparks(ctx, cx, baseY, w, t, n, rise) {
    for (let i = 0; i < n; i++) {
      const per = 0.9 + hash(i, 1) * 1.4;
      const ph = t / per + hash(i, 2);
      const cyc = Math.floor(ph), f = ph - cyc;
      if (hash(i, cyc, 3) < 0.45) continue;
      const sx = cx + (hash(i, cyc, 4) - 0.5) * w + Math.sin(f * 6 + i) * 3 + (hash(i, cyc, 5) - 0.5) * f * 30;
      const sy = baseY - f * rise * (0.6 + 0.4 * hash(i, cyc, 6));
      R(ctx, sx, sy, f < 0.3 ? 2 : 1, 1, f < 0.5 ? P.f4 : f < 0.8 ? P.f3 : P.f2);
    }
  }

  // ---------------------------------------------------------------- KAUPPA
  // Ahjon geometria kauppanäkymässä
  const SHOP_FORGE = { x: 472, y: 150, w: 150, fireX: 494, fireW: 108, fireY: 150, cx: 548, cy: 136 };
  let shopCache = null, shopKey = '', counterCache = null, counterKey = '';
  // laajennus 2 + mainetasot: pajan ja tiskin näkyvät työkalupäivitykset ja tähtitaso (0..5)
  function shopUpgrades() {
    const st = S.state;
    const u = st && st.upgrades;
    const lv = (k) => { const v = u ? Math.floor(+u[k] || 0) : 0; return clamp(v, 0, 3); };
    const rep = st ? clamp(Math.floor(+st.rep || 0), 0, 100) : 0;
    const stars = Math.floor(rep / 20);
    const royal = !!(st && st.royalTitle);
    return { tongs: lv('tongs'), coal: lv('coal'), oil: lv('oil'), molds: lv('molds'), stars, royal };
  }

  function buildShop(U) {
    U = U || {};
    const [cv, c] = mk(640, 360);
    stoneWall(c, 0, 0, 640, 228, 11);
    vshade(c, 0, 0, 640, 76, P.k1, 0.58, 0.0);           // savun tummentama yläosa
    // seinän alareunan tumma kivilista ja varjo
    R(c, 0, 218, 640, 8, P.s1); R(c, 0, 218, 640, 1, P.s3); R(c, 0, 225, 640, 1, P.k0);
    // lattia
    plankFloor(c, 0, 226, 640, 134, 12);
    R(c, 0, 226, 640, 2, P.k1);
    vshade(c, 0, 228, 640, 16, P.k0, 0.55, 0);
    // kattoparru, pylväät ja vinotuet (kulmatuet)
    beam(c, 0, 20, 640, 11);
    post(c, 0, 31, 12, 196);
    post(c, 230, 31, 10, 196);
    post(c, 628, 31, 12, 196);
    // vinotuet kattoparrun ja pylväiden kulmiin
    const brace = (x0, y0, dir) => {
      for (let i = 0; i < 16; i++) {
        const bx = dir > 0 ? x0 + i : x0 - i - 4;
        const by = y0 + 15 - i;
        R(c, bx, by, 5, 3, P.w2);
        R(c, bx, by, 5, 1, P.w4);
        R(c, bx, by + 2, 5, 1, P.w0);
      }
    };
    brace(12, 31, 1);
    brace(230, 31, -1);
    brace(240, 31, 1);
    brace(628, 31, -1);
    // rautakulmat ja niitit pylväiden yläosassa
    for (const px of [1, 231, 629]) {
      R(c, px, 29, 8, 6, P.m1); R(c, px, 29, 8, 1, P.m3); R(c, px, 34, 8, 1, P.m0);
      R(c, px + 2, 31, 2, 2, P.m4); R(c, px + 5, 31, 2, 2, P.m4);
    }

    // ikkuna (kivisyvennys + ristikkopuitteet + kylämaisema)
    const wx = 40, wy = 62, ww = 84, wh = 74;
    // kivikaaren ylitys ja syvennyksen varjo
    R(c, wx - 10, wy - 12, ww + 20, 6, P.s3); R(c, wx - 10, wy - 12, ww + 20, 1, P.s5); R(c, wx - 10, wy - 7, ww + 20, 1, P.s0);
    for (let i = 0; i < 5; i++) R(c, wx - 4 + i * 22, wy - 12, 1, 6, P.s0);
    R(c, wx - 6, wy - 6, ww + 12, wh + 12, P.w1);
    R(c, wx - 5, wy - 5, ww + 10, 1, P.w3);
    R(c, wx - 5, wy - 5, 1, wh + 10, P.w3);
    R(c, wx + ww + 5, wy - 5, 1, wh + 10, P.w0);
    outside(c, wx, wy, ww, wh, 128);
    // kaukainen kylätalo ja savupiippu ikkunasta
    R(c, wx + 8, wy + 46, 26, 22, '#9e8b70'); R(c, wx + 6, wy + 40, 30, 7, '#6b3a2a'); R(c, wx + 6, wy + 40, 30, 1, '#8c503a');
    R(c, wx + 26, wy + 34, 4, 7, '#5a4a40'); R(c, wx + 15, wy + 52, 6, 7, '#42362a');
    // puu ikkunan takana (kerrostettu lehvästö)
    R(c, wx + 61, wy + 42, 4, 32, P.w2); R(c, wx + 61, wy + 42, 1, 32, P.w3);
    disc(c, wx + 63, wy + 35, 13, P.leafD);
    disc(c, wx + 60, wy + 31, 11, P.leaf);
    disc(c, wx + 56, wy + 27, 5, P.grass);
    disc(c, wx + 67, wy + 29, 4, P.leaf);
    // ikkunapuitteet + lasin heijastusviivat
    for (let k = 0; k < 10; k++) {
      R(c, wx + 6 + k, wy + 14 - k, 1, 1, 'rgba(255,250,235,0.28)');
      R(c, wx + ww / 2 + 8 + k, wy + 16 - k, 1, 1, 'rgba(255,250,235,0.22)');
    }
    R(c, wx + ww / 2 - 2, wy, 4, wh, P.w2); R(c, wx, wy + wh / 2 - 2, ww, 4, P.w2);
    R(c, wx + ww / 2 - 2, wy, 1, wh, P.w4); R(c, wx, wy + wh / 2 - 2, ww, 1, P.w4);
    R(c, wx + ww / 2 + 1, wy, 1, wh, P.w0); R(c, wx, wy + wh / 2 + 1, ww, 1, P.w0);
    // tukeva ikkunalauta ja kannakkeet
    R(c, wx - 10, wy + wh + 4, ww + 20, 6, P.w3); R(c, wx - 10, wy + wh + 4, ww + 20, 1, P.w5); R(c, wx - 10, wy + wh + 9, ww + 20, 2, P.w0);
    R(c, wx - 4, wy + wh + 11, 5, 6, P.w1); R(c, wx + ww - 1, wy + wh + 11, 5, 6, P.w1);
    // ikkunan valo seinällä ja lattialla
    for (let j = 0; j < 72; j++) dither(c, wx + 4 + Math.floor(j * 0.65), wy + wh + 11 + j, ww - 6, 1, '#ebd6a8', 0.15 * (1 - j / 72));
    dither(c, 50, 230, 124, 22, '#e6c998', 0.24);
    // saviruukku ja yrttejä ikkunalaudalla
    R(c, wx + 6, wy + wh - 4, 11, 8, P.rust); R(c, wx + 5, wy + wh - 5, 13, 2, '#b8683e');
    R(c, wx + 6, wy + wh - 3, 2, 7, '#a85a32'); R(c, wx + 15, wy + wh - 3, 2, 7, '#5c2b16');
    R(c, wx + 8, wy + wh - 11, 2, 6, P.leaf); R(c, wx + 11, wy + wh - 13, 2, 8, P.grass); R(c, wx + 14, wy + wh - 9, 2, 4, P.leafD);
    // pieni kynttilänpätkä ikkunalaudan oikeassa reunassa
    R(c, wx + ww - 15, wy + wh - 2, 8, 6, P.m1); R(c, wx + ww - 13, wy + wh - 7, 4, 5, P.cream); R(c, wx + ww - 12, wy + wh - 9, 1, 2, P.k0);

    // avoin ovi (aukko x 150..216, y 92..227 pidetään tarkalleen samana)
    const dx = 150, dy = 92, dw = 66, dh = 135;
    // kivinen ylityskaari oven päällä + onnenhevosenkenkä
    R(c, dx - 10, dy - 16, dw + 20, 7, P.s3); R(c, dx - 10, dy - 16, dw + 20, 1, P.s5); R(c, dx - 10, dy - 10, dw + 20, 1, P.s0);
    for (let i = 0; i < 4; i++) R(c, dx - 2 + i * 22, dy - 16, 1, 7, P.s0);
    // pieni hevosenkenkä oven päällä onnea tuomassa (5 tähteä / kruunuseppä -> kultainen!)
    const goldShoe = (U.stars >= 5 || U.royal);
    R(c, dx + 29, dy - 14, 2, 5, goldShoe ? P.gold : P.m3);
    R(c, dx + 35, dy - 14, 2, 5, goldShoe ? P.gold : P.m3);
    R(c, dx + 30, dy - 10, 6, 2, goldShoe ? P.goldD : P.m2);
    if (goldShoe) { R(c, dx + 29, dy - 14, 1, 3, '#fff6b8'); R(c, dx + 35, dy - 14, 1, 3, '#fff6b8'); }
    R(c, dx - 7, dy - 9, dw + 14, dh + 9, P.w1);
    outside(c, dx, dy, dw, dh, 170);
    // kadun toisella puolella ristikkotalo (rikkaampi julkisivu)
    R(c, dx, dy + 40, dw, 70, '#cbb792');
    R(c, dx, dy + 32, dw, 9, '#6e3a28'); R(c, dx, dy + 32, dw, 1, '#94563a');
    for (let rx = dx + 2; rx < dx + dw; rx += 8) R(c, rx, dy + 35, 6, 1, '#542a1c');
    for (let i = 0; i < dw; i += 22) R(c, dx + i + 4, dy + 41, 3, 69, P.w1);
    R(c, dx, dy + 70, dw, 3, P.w1);
    // ikkuna kadun toisella puolella lämpimällä lasilla
    R(c, dx + 28, dy + 48, 12, 14, P.w0); R(c, dx + 29, dy + 49, 10, 12, '#4a3d34');
    R(c, dx + 30, dy + 50, 4, 4, '#6e5c4c'); R(c, dx + 34, dy + 49, 1, 12, P.w2); R(c, dx + 29, dy + 55, 10, 1, P.w2);
    // mukulakivikatu
    R(c, dx, dy + 110, dw, dh - 110, '#7c6b53');
    for (let k = 0; k < 46; k++) {
      const cx = dx + Math.floor(hash(k, 9) * (dw - 5));
      const cy = dy + 112 + Math.floor(hash(k, 10) * (dh - 115));
      R(c, cx, cy, 4, 2, k % 3 === 0 ? '#917f66' : '#5e4f3f');
    }
    // kivinen kynnys ja valokiila ovelta lattialle
    R(c, dx - 6, 224, dw + 12, 4, P.s3); R(c, dx - 6, 224, dw + 12, 1, P.s5); R(c, dx - 6, 227, dw + 12, 1, P.s0);
    dither(c, dx - 6, 228, dw + 30, 26, '#e6c896', 0.20);
    // karmit + kamana + kulkukello + auki kääntynyt ovilehti
    R(c, dx - 7, dy - 9, dw + 14, 9, P.w2); R(c, dx - 7, dy - 9, dw + 14, 1, P.w4); R(c, dx - 7, dy - 1, dw + 14, 1, P.w0);
    R(c, dx - 7, dy, 7, dh, P.w2); R(c, dx + dw, dy, 7, dh, P.w2); R(c, dx - 7, dy, 1, dh, P.w4); R(c, dx + dw + 6, dy, 1, dh, P.w0);
    // pieni ovikello oikeassa yläkulmassa
    R(c, dx + dw - 6, dy, 2, 4, P.m2); R(c, dx + dw - 8, dy + 4, 6, 4, P.gold); R(c, dx + dw - 7, dy + 4, 2, 3, '#fff0a4'); R(c, dx + dw - 9, dy + 8, 8, 1, P.goldD);
    // ovilehti seinää vasten (perspektiivissä kapea) + rautasaranat ja kahva
    for (let j = 0; j < dh; j++) R(c, dx + dw + 7, dy - 2 + j, 12, 1, (j % 22 === 0) ? P.w0 : P.w3);
    R(c, dx + dw + 7, dy - 2, 1, dh, P.w4); R(c, dx + dw + 18, dy - 2, 1, dh, P.w0);
    for (const hy of [dy + 22, dy + dh - 30]) {
      R(c, dx + dw + 7, hy, 12, 4, P.m1); R(c, dx + dw + 7, hy, 12, 1, P.m3); R(c, dx + dw + 10, hy + 1, 2, 2, P.m4);
    }
    R(c, dx + dw + 14, dy + 68, 3, 5, P.m2); R(c, dx + dw + 15, dy + 69, 1, 3, P.m4);

    // lyhdyn rautakannake keskipylväässä (x 235, y 56; liekki piirretään drawShopBG:ssä)
    R(c, 238, 52, 10, 2, P.m1); R(c, 238, 52, 10, 1, P.m3); R(c, 245, 54, 2, 4, P.m1);

    // työkaluteline
    R(c, 252, 70, 162, 10, P.w2); R(c, 252, 70, 162, 1, P.w4); R(c, 252, 79, 162, 2, P.w0);
    R(c, 252, 81, 162, 2, 'rgba(0,0,0,0.28)'); // varjo seinälle
    R(c, 256, 71, 4, 8, P.m1); R(c, 406, 71, 4, 8, P.m1); // rautakannakkeet
    for (let i = 0; i < 6; i++) { R(c, 266 + i * 27, 79, 3, 4, P.w4); R(c, 266 + i * 27, 82, 3, 1, P.w0); }
    drawTool(c, 'hammer', 268, 102, { hang: true });
    drawTool(c, 'tongs', 295, 108, { hang: true, level: U.tongs || 0 });
    drawItem(c, 'horseshoe', 'iron', 321, 96, {});
    drawItem(c, 'horseshoe', 'iron', 348, 99, { quality: 70 });
    drawItem(c, 'axe', 'iron', 378, 106, { quality: 90 });
    R(c, 398, 84, 6, 34, P.w4); R(c, 398, 84, 1, 34, P.w5); R(c, 396, 116, 10, 4, P.m2); // saha/viila
    // hylly
    R(c, 252, 156, 162, 6, P.w3); R(c, 252, 156, 162, 1, P.w5); R(c, 252, 161, 162, 2, P.w0);
    R(c, 252, 163, 162, 3, 'rgba(0,0,0,0.28)');
    R(c, 262, 162, 4, 14, P.w1); R(c, 266, 162, 4, 5, P.w2);
    R(c, 398, 162, 4, 14, P.w1); R(c, 394, 162, 4, 5, P.w2);
    drawIngot(c, 'iron', 278, 156, 0, 3);
    drawIngot(c, 'bronze', 322, 156, 0, 2);
    // savikannu kahvalla ja kiillolla
    R(c, 340, 140, 14, 16, '#8a4a2a'); R(c, 342, 136, 10, 4, '#8a4a2a'); R(c, 340, 140, 2, 16, '#b0663e');
    R(c, 342, 142, 1, 6, '#d48a5c'); R(c, 351, 140, 3, 16, '#5e2f1a'); R(c, 343, 134, 8, 2, '#5e2f1a');
    R(c, 354, 141, 3, 2, '#7a3e22'); R(c, 356, 143, 2, 6, '#7a3e22'); R(c, 354, 149, 3, 2, '#5e2f1a');
    drawTool(c, 'bucket', 380, 146, {});
    if (U.molds >= 1) {
      // tuurna (kartio) kannun ja ämpärin välissä, muottiharkko hyllyn oikeassa päässä
      for (let j = 0; j < 13; j++) { const hw = Math.floor(j / 4); R(c, 361 - hw, 143 + j, hw * 2 + 2, 1, P.m1); R(c, 361 - hw, 143 + j, 1, 1, P.m3); R(c, 362 + hw, 143 + j, 1, 1, P.m0); }
      R(c, 361, 142, 2, 1, P.m2);
      R(c, 391, 146, 21, 4, P.m2); R(c, 391, 146, 21, 1, P.m3);
      R(c, 393, 147, 2, 2, P.k0); R(c, 397, 147, 3, 2, P.k0); R(c, 402, 148, 4, 1, P.k0); R(c, 408, 147, 2, 2, P.k0);
      R(c, 391, 150, 21, 6, P.m1); R(c, 391, 150, 21, 1, P.m3); R(c, 409, 147, 3, 9, P.m0);
      for (const ux of [393, 398, 403]) { R(c, ux, 150, 3, 2, P.k1); R(c, ux, 150, 1, 2, P.m0); }
      if (U.molds >= 3) { R(c, 394, 142, 8, 4, P.m2); R(c, 394, 142, 8, 1, P.m3); R(c, 396, 143, 3, 2, P.k0); } // pieni lisämuotti
    }
    // tynnyri oven ja telineen välissä (laudat + niitatut vanteet + maakontakti)
    const bx = 244, by = 196;
    R(c, bx - 2, by + 28, 28, 4, 'rgba(0,0,0,0.35)');
    R(c, bx, by, 24, 30, P.w2); R(c, bx + 2, by - 2, 20, 2, P.w3); R(c, bx + 3, by - 2, 18, 1, P.w5);
    R(c, bx, by, 3, 30, P.w3); R(c, bx + 19, by, 5, 30, P.w1);
    for (let sx = bx + 5; sx < bx + 20; sx += 5) R(c, sx, by, 1, 30, P.w0);
    R(c, bx, by + 6, 24, 3, P.m1); R(c, bx, by + 6, 24, 1, P.m3);
    R(c, bx, by + 22, 24, 3, P.m1); R(c, bx, by + 22, 24, 1, P.m3);
    // alasin tammikannollaan ahjon vieressä (rautavanne + kaarna + varjo)
    R(c, 411, 224, 40, 4, 'rgba(0,0,0,0.35)');
    R(c, 414, 204, 34, 22, P.w2); R(c, 414, 204, 34, 2, P.w4); R(c, 444, 204, 4, 22, P.w0);
    for (let sx = 418; sx < 444; sx += 6) R(c, sx, 206, 1, 20, P.w1);
    R(c, 413, 213, 36, 3, P.m1); R(c, 413, 213, 36, 1, P.m3); R(c, 420, 214, 2, 1, P.m4); R(c, 438, 214, 2, 1, P.m4);
    drawTool(c, 'anvil', 431, 196, {});

    // ahjo
    const F = SHOP_FORGE;
    // huuva (kivinen + takorautapannat)
    for (let j = 0; j < 72; j++) {
      const wj = 60 + Math.floor(j * 1.25);
      const x = F.cx - Math.floor(wj / 2);
      R(c, x, 34 + j, wj, 1, j % 9 === 0 ? P.s1 : P.s2);
      R(c, x, 34 + j, 2, 1, P.s3); R(c, x + wj - 3, 34 + j, 3, 1, P.s0);
    }
    // takorautapanta huuvan keskellä niitteineen
    R(c, F.cx - 56, 74, 112, 4, P.m1); R(c, F.cx - 56, 74, 112, 1, P.m3); R(c, F.cx - 56, 77, 112, 1, P.m0);
    for (let rx = F.cx - 48; rx <= F.cx + 48; rx += 16) R(c, rx, 75, 2, 2, P.m4);
    R(c, F.cx - 30, 0, 60, 34, P.s1); R(c, F.cx - 30, 0, 2, 34, P.s3); R(c, F.cx + 28, 0, 2, 34, P.s0);
    vshade(c, F.cx - 30, 0, 60, 106, P.k1, 0.7, 0.25);
    R(c, F.cx - 76, 104, 152, 6, P.s3); R(c, F.cx - 76, 104, 152, 1, P.s4); R(c, F.cx - 76, 109, 152, 2, P.k1);
    // tulipesän takaseinä
    R(c, F.cx - 66, 111, 132, 40, P.k1);
    stoneWall(c, F.cx - 62, 113, 124, 36, 31, 8);
    vshade(c, F.cx - 62, 113, 124, 36, P.k0, 0.8, 0.3);
    // ahjon kivijalka
    stoneWall(c, F.x, F.y, F.w, 77, 32, 11);
    R(c, F.x - 4, F.y - 4, F.w + 8, 6, P.s4); R(c, F.x - 4, F.y - 4, F.w + 8, 1, P.s5); R(c, F.x - 4, F.y + 1, F.w + 8, 1, P.s1);
    R(c, F.x + F.w - 4, F.y, 4, 77, P.k2);
    // tuhka-aukko kaarella + hiilihiukkanen pohjalla
    R(c, F.cx - 18, F.y + 42, 36, 22, P.k0); R(c, F.cx - 20, F.y + 40, 40, 3, P.s4); R(c, F.cx - 20, F.y + 40, 40, 1, P.s5);
    R(c, F.cx - 14, F.y + 60, 28, 4, '#241410');
    // hiilikoukku nojaamassa ahjon vasempaan reunaan
    R(c, F.x - 6, F.y + 6, 2, 66, P.m1); R(c, F.x - 6, F.y + 6, 1, 66, P.m3); R(c, F.x - 8, F.y + 4, 5, 3, P.m2);
    // hiilisäkki alasimen ja ahjon välissä
    if (U.coal >= 1) {
      if (U.coal >= 2) { for (let i = 0; i < 7; i++) R(c, 438 + i * 3, 222 + (i % 2), 3, 4 - (i % 2), i % 3 ? P.k1 : P.k2); R(c, 443, 222, 1, 1, '#4a4448'); }
      drawTool(c, 'coal', 459, 213, {});
    }
    // öljyallas lattialla tynnyrin ja alasimen välissä
    if (U.oil >= 1) drawTool(c, 'oil', 300, 215, { level: U.oil });
    // hehku – staattinen pohjasävy
    c.globalAlpha = 1;
    c.drawImage(glowCanvas(190, P.f2, 0.16, 6), F.cx - 190, F.cy - 190);

    // --- Maineen mukainen pajan visuaalinen kehitys (2–5 tähteä) ---
    const stars = U.stars || 0;
    const royal = !!U.royal;
    // 2 tähteä: kudottu kynnysmatto ovella + seinäkynttelikkö vasemmalla
    if (stars >= 2) {
      // Kynnysmatto oviaukon edessä (x 148..220, y 234..248)
      R(c, 148, 234, 72, 14, '#5a2420');
      R(c, 150, 236, 68, 10, '#783228');
      R(c, 148, 234, 72, 1, '#9c5238');
      R(c, 148, 247, 72, 1, '#341210');
      for (let rx = 154; rx < 216; rx += 8) R(c, rx, 238, 4, 6, '#c89a48');
      // Pieni rautainen kynttelikkö vasemmassa pylväässä (x 14..28, y 52)
      R(c, 12, 54, 14, 2, P.m1); R(c, 12, 54, 14, 1, P.m3);
      R(c, 17, 48, 3, 6, P.cream); R(c, 22, 49, 3, 5, P.cream);
    }
    // 3 tähteä: mestarimiekka työkalutelineen yläpuolella + vaakunakilpi ikkunan alla
    if (stars >= 3) {
      // Miekka seinätelineessä (x 258..410, y 34..62)
      R(c, 286, 48, 4, 6, P.w2); R(c, 382, 48, 4, 6, P.w2);
      const swId = stars >= 4 ? 'knightsword' : 'sword';
      const swMat = (stars >= 5 || royal) ? 'gold' : stars >= 4 ? 'damascus' : 'steel';
      drawItem(c, swId, swMat, 334, 49, { scale: 1.2, quality: 100 });
      // Puinen rautavahvisteinen kilpi seinällä ikkunan alla (x 64..100, y 162..204)
      const sx = 68, sy = 162;
      R(c, sx, sy, 28, 26, '#281810');
      R(c, sx + 2, sy + 2, 24, 22, stars >= 4 ? '#6e1e2a' : '#2d4664');
      for (let r = 0; r < 10; r++) {
        R(c, sx + 2 + r, sy + 26 + r, 24 - r * 2, 1, '#281810');
        if (20 - r * 2 > 0) R(c, sx + 4 + r, sy + 26 + r, 20 - r * 2, 1, stars >= 4 ? '#6e1e2a' : '#2d4664');
      }
      // Risti / kultaraita kilvessä
      const sCol = stars >= 4 ? P.gold : P.m4;
      R(c, sx + 12, sy + 3, 4, 28, sCol);
      R(c, sx + 3, sy + 12, 22, 4, sCol);
      R(c, sx + 13, sy + 13, 2, 2, '#fff4b8');
    }
    // 4 tähteä: killan viiri oven päällä + kultaniitit ahjon huuvan pannassa
    if (stars >= 4) {
      // Purppuranpunainen & kultareunainen killan viiri oven päällä (x 162..204, y 32..68)
      const bx = 164, by = 32;
      R(c, bx - 4, by, 46, 3, P.goldD); R(c, bx - 4, by, 46, 1, '#fff0a4');
      R(c, bx, by + 3, 38, 28, '#6d1624');
      R(c, bx + 2, by + 5, 34, 24, '#861e2e');
      R(c, bx, by + 3, 2, 28, P.gold); R(c, bx + 36, by + 3, 2, 28, P.gold);
      // Viirin kolmiokärki
      for (let r = 0; r < 8; r++) {
        R(c, bx + r * 2, by + 31 + r, 38 - r * 4, 1, r === 7 ? P.gold : '#6d1624');
      }
      // Kultainen alasin- / kruunutunnus viirissä
      if (stars >= 5 || royal) {
        drawIcon(c, 'crown', bx + 14, by + 11, 1);
      } else {
        drawIcon(c, 'hammer', bx + 14, by + 11, 1);
      }
      // Kultaniitit ahjon huuvassa
      for (let rx = F.cx - 48; rx <= F.cx + 48; rx += 16) {
        R(c, rx, 75, 2, 2, P.gold);
        R(c, rx, 75, 1, 1, '#fff2b0');
      }
    }
    // 5 tähteä tai Kuninkaan kruunuseppä: kultainen kruunu ahjon huuvassa + kultaharkkoja hyllyllä
    if (stars >= 5 || royal) {
      drawIcon(c, 'crown', F.cx - 9, 46, 2);
      drawIngot(c, 'gold', 300, 156, 0, 2);
    }

    shopCache = cv;
  }

  function drawShopBG(ctx, t = 0) {
    const U = shopUpgrades();
    const key = '' + U.tongs + U.coal + U.oil + U.molds + '|' + U.stars + (U.royal ? 'R' : '');
    if (!shopCache || key !== shopKey) { buildShop(U); shopKey = key; }
    ctx.drawImage(shopCache, 0, 0);
    const F = SHOP_FORGE;
    const g = flick(t);
    drawGlow(ctx, F.cx, F.cy + 8, 128, P.f2, 0.10 + 0.08 * g);
    drawFlames(ctx, F.fireX + 6, F.fireY - 6, F.fireW - 12, 34, t, g);
    drawCoals(ctx, F.fireX, F.fireY - 10, F.fireW, 9, t, 0.55 + 0.4 * g, 7);
    drawSparks(ctx, F.cx, F.fireY - 14, 70, t, 10, 70);
    drawGlow(ctx, F.cx, F.fireY - 8, 48, P.f4, 0.06 + 0.06 * g);
    // tuhka-aukon hento hehku
    drawGlow(ctx, F.cx, F.y + 56, 20, P.f2, 0.05 + 0.05 * g);
    // pylväslyhty keskipylväässä (x 246, y 58)
    const lf = 0.78 + 0.22 * Math.sin(t * 7.1) * Math.cos(t * 3.9);
    drawGlow(ctx, 246, 63, 30, P.f3, 0.11 * lf);
    R(ctx, 242, 57, 8, 2, P.m1); R(ctx, 243, 59, 6, 8, P.k0);
    R(ctx, 244, 60, 4, 6, 'rgba(255,165,60,' + (0.45 * lf).toFixed(2) + ')');
    R(ctx, 245, 62, 2, 3, P.f4); R(ctx, 245, 61, 1, 2, '#fff7cc');
    R(ctx, 242, 67, 8, 2, P.m1);
    // 2+ tähteä: palavat kynttilät vasemmassa kynttelikössä ja ikkunalaudalla
    if (U.stars >= 2) {
      const cf2 = 0.78 + 0.22 * Math.sin(t * 8.3 + 1.1);
      drawGlow(ctx, 21, 46, 22, P.f3, 0.12 * cf2);
      R(ctx, 18, 45, 2, 3, P.f3); R(ctx, 18, 44, 1, 2, '#fff6c4');
      R(ctx, 23, 46, 2, 3, P.f3); R(ctx, 23, 45, 1, 2, '#fff6c4');
      // ikkunalaudan kynttilä syttyy
      drawGlow(ctx, 112, 126, 16, P.f3, 0.10 * cf2);
      R(ctx, 111, 125, 2, 3, P.f3); R(ctx, 111, 124, 1, 2, '#fff6c4');
    }
    // 5 tähteä / kruunuseppä: hieno kultainen kimallus oven päällä ja kruunussa
    if (U.stars >= 5 || U.royal) {
      const sp = Math.sin(t * 3.5);
      if (sp > 0.72) R(ctx, 182, 79, 2, 2, '#fff8c8');
      if (sp < -0.72) R(ctx, F.cx, 50, 2, 2, '#fff8c8');
    }
    // pölyhiukkasia ikkunan valossa
    for (let i = 0; i < 8; i++) {
      const ph = (t * 0.05 + hash(i, 77)) % 1;
      const px = 48 + hash(i, 78) * 106 + Math.sin(t * 0.7 + i) * 4;
      const py = 148 + ph * 72;
      R(ctx, px, py, 1, 1, '#f4e0b4');
    }
  }

  function buildCounter(U) {
    U = U || {};
    const stars = U.stars || 0;
    const royal = !!U.royal;
    const [cv, c] = mk(640, 105);
    // 1. Tukeva tamminen pöytälevy y 255..269 (paikallinen 0..14)
    R(c, 0, 0, 640, 12, P.w4);
    R(c, 0, 0, 640, 1, P.w5);
    R(c, 0, 1, 640, 1, mix(P.w4, P.w5, 0.55));
    // puunsyyt ja luonnollinen kuluma keskellä
    for (let i = 0; i < 90; i++) {
      R(c, Math.floor(hash(i, 40) * 630), 2 + Math.floor(hash(i, 41) * 9), 8 + Math.floor(hash(i, 42) * 22), 1, mix(P.w4, P.w2, 0.35 + hash(i, 43) * 0.3));
    }
    for (let x = 96; x < 640; x += 160) R(c, x, 0, 1, 12, P.w2);
    for (let i = 0; i < 6; i++) R(c, 34 + i * 107, 4 + (i % 3) * 2, 3, 1, P.w1);
    // viistetty etureuna ja syvä varjo pöytälevyn alla
    R(c, 0, 12, 640, 2, P.w2);
    R(c, 0, 12, 640, 1, P.w3);
    R(c, 0, 14, 640, 2, P.w0);
    R(c, 0, 16, 640, 2, P.k0);

    // Esittelyalusta keskellä (x 268..392, y 1..11): 0-2 tähteä nahka, 3-4 samettiliina, 5 kuninkaallinen kultareunainen sametti
    if (stars >= 3) {
      const clothD = (stars >= 5 || royal) ? '#4c1438' : '#5c1824';
      const clothL = (stars >= 5 || royal) ? '#6e1e50' : '#7e2434';
      const trim = (stars >= 5 || royal) ? '#ffd860' : P.gold;
      R(c, 266, 1, 128, 10, clothD);
      R(c, 268, 2, 124, 8, clothL);
      R(c, 266, 1, 128, 1, trim);
      R(c, 266, 10, 128, 1, trim);
      // tiskin etureunan yli roikkuva liinan helma + tupsut
      R(c, 272, 12, 116, 12, clothD);
      R(c, 274, 12, 112, 10, clothL);
      R(c, 272, 23, 116, 1, trim);
      for (let tx = 276; tx < 386; tx += 10) R(c, tx, 24, 2, 3, trim);
    } else {
      R(c, 268, 1, 124, 10, '#3a2216');
      R(c, 269, 2, 122, 8, '#4a2b1c');
      R(c, 268, 1, 124, 1, '#68402a');
      R(c, 268, 10, 124, 1, '#24130b');
      for (let sx = 272; sx < 389; sx += 4) {
        R(c, sx, 2, 2, 1, '#9c7848');
        R(c, sx, 9, 2, 1, '#7a5a34');
      }
    }

    // 2. Kehystetyt tammipeilit etupaneelissa (4 juhlavaa peilikenttää + pystypilarit)
    R(c, 0, 18, 640, 87, P.w2);
    for (let x = 0; x < 640; x += 32) {
      const tone = hash(x, 44);
      const base = tone < 0.3 ? P.w2 : tone < 0.8 ? mix(P.w2, P.w3, 0.45) : P.w3;
      R(c, x, 18, 32, 74, base);
      R(c, x, 18, 1, 74, P.w0);
      R(c, x + 1, 18, 1, 74, mix(base, P.w5, 0.25));
      for (let k = 0; k < 5; k++) R(c, x + 4 + Math.floor(hash(x, k, 45) * 24), 21 + Math.floor(hash(x, k, 46) * 68), 1, 6 + Math.floor(hash(x, k, 47) * 14), mix(base, P.w0, 0.32));
    }
    // 4 upotettua peilikenttää listoineen
    const panels = [[18, 144], [174, 140], [326, 140], [478, 144]];
    for (const [px, pw] of panels) {
      R(c, px, 26, pw, 58, P.w1);
      R(c, px + 2, 28, pw - 4, 54, mix(P.w2, P.w3, 0.3));
      // viistetty kehyslista (ylhäältä varjossa, alhaalta valossa)
      R(c, px, 26, pw, 2, P.w0); R(c, px, 26, 2, 58, P.w0);
      R(c, px, 82, pw, 2, P.w4); R(c, px + pw - 2, 26, 2, 58, P.w4);
      R(c, px + 3, 29, pw - 6, 1, P.w4); R(c, px + 3, 80, pw - 6, 1, P.w0);
      // kulman rautavahvikkeet & messinkiniitit
      for (const [cx, cy] of [[px + 2, 28], [px + pw - 8, 28], [px + 2, 76], [px + pw - 8, 76]]) {
        R(c, cx, cy, 6, 6, P.m1); R(c, cx, cy, 6, 1, P.m3);
        R(c, cx + 2, cy + 2, 2, 2, P.goldD); R(c, cx + 2, cy + 2, 1, 1, P.gold);
      }
      // 4+ tähteä: messinkinen koristemedaljonki jokaisen peilikentän keskellä
      if (stars >= 4) {
        const mx = px + Math.floor(pw / 2) - 5, my = 50;
        R(c, mx + 2, my, 6, 10, P.goldD); R(c, mx, my + 2, 10, 6, P.goldD);
        R(c, mx + 2, my + 2, 6, 6, P.gold); R(c, mx + 3, my + 3, 3, 3, '#fff0a4');
      }
    }
    // paksut pystypilarit peilien välissä
    for (const sx of [0, 162, 314, 466, 622]) {
      const sw = (sx === 0 || sx === 622) ? 18 : 12;
      R(c, sx, 18, sw, 76, P.w3);
      R(c, sx, 18, 1, 76, P.w5);
      R(c, sx + sw - 1, 18, 1, 76, P.w0);
    }
    // alalista / sokkeli (y 92..105)
    R(c, 0, 92, 640, 13, P.w1);
    R(c, 0, 92, 640, 2, P.w3);
    R(c, 0, 92, 640, 1, P.w4);
    vshade(c, 0, 18, 640, 26, P.k0, 0.50, 0);
    vshade(c, 0, 76, 640, 29, P.k0, 0, 0.45);

    // Takorautaiset vaakavanteet niitteineen (4+ tähteä: kultaniitit)
    for (const by of [20, 86]) {
      R(c, 0, by, 640, 4, P.m1); R(c, 0, by, 640, 1, P.m3); R(c, 0, by + 3, 640, 1, P.m0);
      for (let x = 8; x < 640; x += 32) {
        R(c, x, by + 1, 2, 2, stars >= 4 ? P.gold : P.m4);
        R(c, x + 1, by + 2, 1, 1, P.m0);
      }
    }
    // 3+ tähteä: samettiliinan helma piirretään vielä yläriman päälle siististi
    if (stars >= 3) {
      const clothD = (stars >= 5 || royal) ? '#4c1438' : '#5c1824';
      const clothL = (stars >= 5 || royal) ? '#6e1e50' : '#7e2434';
      const trim = (stars >= 5 || royal) ? '#ffd860' : P.gold;
      R(c, 272, 13, 116, 13, clothD);
      R(c, 274, 13, 112, 11, clothL);
      R(c, 272, 25, 116, 1, trim);
      for (let tx = 276; tx < 386; tx += 10) R(c, tx, 26, 2, 3, trim);
    }

    // Pieni taottu tunnus keskimmäisen pilarin yläosassa (5 tähteä / kruunuseppä -> kultainen kruunu & hevosenkenkä)
    if (stars >= 5 || royal) {
      drawIcon(c, 'crown', 316, 44, 1);
      R(c, 316, 56, 2, 7, P.gold); R(c, 322, 56, 2, 7, P.gold); R(c, 317, 62, 6, 2, P.goldD);
    } else {
      R(c, 316, 48, 2, 8, P.m3); R(c, 322, 48, 2, 8, P.m3); R(c, 317, 55, 6, 2, P.m2);
      R(c, 316, 48, 1, 7, P.m4); R(c, 322, 48, 1, 7, P.m4);
    }

    // 3. Tiskin esineet (vain laidoilla, keskiosa 100% vapaa asiakkaalle ja esineelle)
    // Vasen reuna: sorvattu kolikkokulho täynnä kulta- ja hopeakolikoita + irtokolikoita
    R(c, 22, 8, 28, 2, 'rgba(0,0,0,0.35)');
    R(c, 24, 4, 24, 6, P.w1); R(c, 26, 3, 20, 2, P.w3); R(c, 24, 4, 3, 5, P.w2);
    R(c, 28, 2, 5, 2, P.gold); R(c, 29, 2, 2, 1, '#fff0a4');
    R(c, 33, 1, 5, 2, P.gold); R(c, 34, 1, 2, 1, '#fff0a4');
    R(c, 38, 2, 5, 2, P.m4); R(c, 42, 3, 4, 2, P.goldD);
    // pari irtokolikkoa kulhon vieressä (2+ tähteä: enemmän kolikoita)
    R(c, 53, 8, 4, 2, P.gold); R(c, 54, 8, 2, 1, '#fff0a4');
    R(c, 59, 6, 4, 2, P.m4);
    if (stars >= 2) {
      R(c, 55, 5, 4, 2, P.gold); R(c, 56, 5, 2, 1, '#fff0a4');
      R(c, 16, 7, 4, 2, P.gold); R(c, 17, 7, 2, 1, '#fff0a4');
    }
    // 5 tähteä: kultainen pokaali / pikari vasemmalla
    if (stars >= 5 || royal) {
      R(c, 90, 8, 9, 2, P.goldD); R(c, 93, 4, 3, 4, P.gold);
      R(c, 90, 0, 9, 4, P.gold); R(c, 91, 0, 3, 3, '#fff6b8');
    }
    // Kynttilänjalka vasemmalla (x 72..82; liekki animoitu drawCounterissa)
    R(c, 71, 8, 11, 2, 'rgba(0,0,0,0.35)');
    R(c, 72, 6, 9, 3, P.goldD); R(c, 73, 6, 7, 1, P.gold);
    R(c, 75, 1, 3, 5, P.cream); R(c, 75, 1, 1, 5, '#ffffff');

    // Oikea reuna: avoin nahkakantinen tilikirja + kirjanmerkki + mustepullo & sulkakynä
    R(c, 546, 10, 56, 2, 'rgba(0,0,0,0.38)');
    R(c, 548, 2, 52, 9, P.wine); R(c, 548, 2, 52, 1, stars >= 4 ? P.gold : '#9c3a48'); R(c, 548, 10, 52, 1, P.wineD);
    // avoimet pergamenttisivut + tekstiviivat
    R(c, 551, 2, 22, 6, P.cream); R(c, 575, 2, 22, 6, '#e6d4ae');
    R(c, 573, 2, 2, 7, P.wineD); // selkämys
    for (let ly = 3; ly <= 6; ly += 2) {
      R(c, 553, ly, 16, 1, '#9c8668');
      R(c, 577, ly, 15, 1, '#9c8668');
    }
    // punainen kirjanmerkki roikkuu tiskin etureunan yli (4+ tähteä: kultanauha)
    R(c, 573, 9, 2, 9, stars >= 4 ? P.gold : '#b82834'); R(c, 573, 17, 1, 2, stars >= 4 ? P.gold : '#b82834');
    // pieni mustepullo & sulkakynä kirjan vieressä
    R(c, 608, 4, 8, 6, P.k1); R(c, 609, 3, 6, 1, P.m3); R(c, 609, 5, 2, 4, '#3a3440');
    R(c, 612, 0, 2, 4, '#e8dcc0'); R(c, 614, 0, 4, 2, '#f7f0de'); R(c, 617, 1, 3, 1, '#d4c4a4');
    counterCache = cv;
  }
  // Tiski piirretään ASIAKKAAN JÄLKEEN (peittää asiakkaan alaosan). Kattaa y 255..360.
  function drawCounter(ctx, t = 0) {
    const U = shopUpgrades();
    const cKey = '' + U.stars + (U.royal ? 'R' : '');
    if (!counterCache || cKey !== counterKey) { buildCounter(U); counterKey = cKey; }
    ctx.drawImage(counterCache, 0, 255);
    const g = flick(t);
    const old = ctx.globalAlpha;
    // tiskin vasemman reunan kynttilän liekki ja lämmin kajo (x 76, y 253)
    const cf = 0.78 + 0.22 * Math.sin(t * 9.4) * Math.cos(t * 5.2);
    drawGlow(ctx, 76, 253, 26, P.f3, 0.14 * cf);
    R(ctx, 75, 252, 3, 4, P.f3);
    R(ctx, 76, 251, 1, 3, '#fff6c4');
    // ahjon lämmin heijastus tiskin oikean reunan pöytälevyyn ja kehykseen
    ctx.globalAlpha = 0.07 + 0.06 * g;
    R(ctx, 450, 255, 190, 2, P.f3);
    ctx.globalAlpha = 0.04 + 0.04 * g;
    R(ctx, 478, 281, 144, 2, P.f3);
    ctx.globalAlpha = old;
  }

  // ---------------------------------------------------------------- PAJAN ASEMAT
  // Tärkeät koordinaatit (myös S.spr.STATION muille moduuleille)
  const STATION = {
    // palkeet: vipu (vasen reuna x-12 = 52) jää forge.js:n lämpömittaripaneelin (x 8..48) oikealle puolelle;
    // suutin (x+w-16..x+w+2 = 168..186) osuu henkireikään (x 168..200), kannet päättyvät x 174 < ahjon kivi x 180
    forge:  { coals: { x: 250, y: 160, w: 160, h: 20 }, fire: { x: 330, y: 168 }, bellows: { x: 64, y: 222, w: 120, h: 64 } },
    anvil:  { face: { x: 220, y: 200, w: 200, h: 10 }, horn: { x: 160, y: 200, w: 60, h: 10 } },
    quench: { water: { x: 180, y: 226, w: 280, h: 70 }, surfaceY: 226 },
    grind:  { wheel: { cx: 320, cy: 216, r: 72 }, contact: { x: 320, y: 144 } },
    bench:  { top: { x: 40, y: 250, w: 560, h: 12 }, shelves: [] },
  };
  const wsCache = {};

  function wsBase(c, seed, glowX, glowY) {
    stoneWall(c, 0, 0, 640, 292, seed, 14);
    vshade(c, 0, 0, 640, 90, P.k1, 0.6, 0.1);
    dither(c, 0, 20, 640, 272, P.k1, 0.25);   // rauhallisempi, hieman tummempi seinä
    plankFloor(c, 0, 292, 640, 68, seed + 1);
    R(c, 0, 292, 640, 2, P.k1);
    vshade(c, 0, 294, 640, 10, P.k0, 0.5, 0);
    beam(c, 0, 20, 640, 10);
    post(c, 0, 30, 14, 262); post(c, 626, 30, 14, 262);
    if (glowX != null) c.drawImage(glowCanvas(200, P.f2, 0.14, 6), glowX - 200, glowY - 200);
  }
  function wallRack(c, x, y, tools) {
    R(c, x, y, 30 * tools.length + 8, 8, P.w2); R(c, x, y, 30 * tools.length + 8, 1, P.w4); R(c, x, y + 7, 30 * tools.length + 8, 1, P.w0);
    tools.forEach((n, i) => {
      R(c, x + 14 + i * 30, y + 7, 3, 4, P.w4);
      drawTool(c, n, x + 15 + i * 30, y + 32, { hang: true });
    });
  }

  function buildForge() {
    const [cv, c] = mk(640, 360);
    wsBase(c, 101, 330, 170);
    const cx = 330;
    // savuhormi ja huuva
    R(c, cx - 40, 30, 80, 40, P.s1); R(c, cx - 40, 30, 2, 40, P.s3); R(c, cx + 38, 30, 2, 40, P.s0);
    for (let j = 0; j < 56; j++) {
      const wj = 90 + Math.floor(j * 3.6);
      const x = cx - Math.floor(wj / 2);
      R(c, x, 70 + j, wj, 1, j % 8 === 0 ? P.s1 : P.s2);
      R(c, x, 70 + j, 3, 1, P.s3); R(c, x + wj - 3, 70 + j, 3, 1, P.s0);
    }
    vshade(c, cx - 150, 30, 300, 96, P.k1, 0.7, 0.3);
    R(c, cx - 158, 124, 316, 7, P.s3); R(c, cx - 158, 124, 316, 1, P.s4); R(c, cx - 158, 130, 316, 2, P.k1);
    // tulipesän takaosa
    R(c, cx - 140, 132, 280, 46, P.k1);
    stoneWall(c, cx - 136, 134, 272, 42, 103, 9);
    vshade(c, cx - 136, 134, 272, 42, P.k0, 0.85, 0.35);
    // kivinen ahjo
    stoneWall(c, cx - 150, 182, 300, 110, 104, 13);
    R(c, cx - 156, 176, 312, 8, P.s4); R(c, cx - 156, 176, 312, 1, P.s5); R(c, cx - 156, 183, 312, 2, P.s1);
    R(c, cx + 144, 184, 6, 108, P.k2);
    // tuhka-aukko
    R(c, cx - 30, 240, 60, 40, P.k0); R(c, cx - 33, 236, 66, 4, P.s4); R(c, cx - 33, 236, 66, 1, P.s5);
    for (let i = 0; i < 10; i++) R(c, cx - 24 + i * 5, 272 + (i % 3), 4, 8 - (i % 3), mix(P.s3, P.k0, 0.4));
    // henkireikä (tuyere) palkeista
    R(c, 168, 263, 32, 8, P.m1); R(c, 168, 263, 32, 1, P.m2); R(c, 168, 270, 32, 1, P.m0);
    // vesisanko ja työkaluteline
    drawTool(c, 'bucket', 540, 283, {});
    wallRack(c, 488, 140, ['tongs', 'tongs', 'hammer']);
    // hiiliämpäri
    R(c, 470, 268, 44, 24, P.m1); R(c, 470, 268, 44, 2, P.m2); R(c, 508, 268, 6, 24, P.m0);
    for (let i = 0; i < 9; i++) R(c, 472 + i * 4, 264 + (i % 2) * 2, 5, 4, i % 3 ? P.k1 : P.k2);
    return cv;
  }

  function drawBellowsBig(ctx, x, y, w, h, squeeze) {
    // x,y = vasen yläkulma (lepoasento); squeeze 0..1 painaa yläkantta alas
    const lift = Math.round((1 - squeeze) * 18);
    const midY = y + h - 20;
    const topY = midY - 10 - lift;
    // nahkapalje kiilana: leveä vasemmalla, kapea oikealla
    for (let i = 0; i < w - 16; i++) {
      const f = 1 - i / (w - 16);
      const t0 = Math.round(midY - (midY - topY) * f) + 2;
      const b0 = Math.round(midY + 12 * f) + 2;
      const fold = ((i + lift) % 10) < 2;
      R(ctx, x + i, t0, 1, b0 - t0, fold ? P.leatherD : P.leather);
      R(ctx, x + i, t0, 1, 1, mix(P.leather, P.w5, 0.3));
    }
    // yläkansi (lauta), alakansi
    for (let i = 0; i < w - 10; i++) {
      const f = 1 - i / (w - 10);
      R(ctx, x + i, Math.round(midY - (midY - topY) * f), 1, 3, i % 30 === 0 ? P.w1 : P.w3);
      R(ctx, x + i, Math.round(midY + 12 * f) + 2, 1, 3, P.w2);
    }
    // suutin
    R(ctx, x + w - 16, midY - 2, 18, 6, P.m2); R(ctx, x + w - 16, midY - 2, 18, 1, P.m3); R(ctx, x + w - 16, midY + 3, 18, 1, P.m0);
    // kahva / vipu
    R(ctx, x - 6, topY - 2, 10, 3, P.w4);
    R(ctx, x - 8, topY - 22, 3, 22, P.w3); R(ctx, x - 12, topY - 25, 11, 4, P.w4);
    // jalusta
    R(ctx, x + 6, y + h - 4, 6, 10, P.w1); R(ctx, x + w - 40, y + h - 4, 6, 10, P.w1);
  }

  function buildAnvil() {
    const [cv, c] = mk(640, 360);
    wsBase(c, 201, -30, 190);
    wallRack(c, 470, 84, ['hammer', 'hammer', 'tongs', 'tongs']);
    wallRack(c, 40, 84, ['tongs', 'hammer']);
    // kanto
    const sx = 236, sy = 268;
    R(c, sx, sy, 168, 66, P.w2);
    R(c, sx, sy, 168, 6, P.w4); R(c, sx, sy, 168, 1, P.w5);
    for (let k = 0; k < 4; k++) R(c, sx + 20 + k * 36, sy + 2, 24 - k * 3, 1, P.w3); // vuosirenkaat
    R(c, sx, sy + 6, 4, 60, P.w3); R(c, sx + 160, sy + 6, 8, 60, P.w0);
    for (let i = 0; i < 12; i++) R(c, sx + 8 + i * 13, sy + 10 + (i * 7) % 20, 1, 20 + (i * 5) % 26, P.w1);
    R(c, sx - 4, 330, 176, 4, P.k1);
    // alasin: jalka
    const A = STATION.anvil.face;
    R(c, 246, 246, 148, 22, P.m1); R(c, 246, 246, 148, 2, P.m2); R(c, 380, 246, 14, 22, P.m0);
    R(c, 236, 260, 168, 8, P.m1); R(c, 236, 260, 168, 1, P.m2); R(c, 396, 260, 8, 8, P.m0);
    // vyötärö
    for (let j = 0; j < 36; j++) {
      const inset = Math.round(36 * Math.sin(Math.PI * (j + 1) / 38) * 0.75) + 14;
      R(c, A.x + inset, 210 + j, A.w - inset * 2, 1, P.m1);
      R(c, A.x + inset, 210 + j, 3, 1, P.m2);
      R(c, A.x + A.w - inset - 6, 210 + j, 6, 1, P.m0);
    }
    // sarvi
    for (let i = 0; i < 60; i++) {
      const f = i / 60;
      const th = Math.max(2, Math.round(2 + 14 * f));
      const top = 200 + Math.round((1 - f) * 2);
      R(c, A.x - 60 + i, top, 1, th, P.m1);
      R(c, A.x - 60 + i, top, 1, 1, P.m3);
      R(c, A.x - 60 + i, top + th - 2, 1, 2, P.m0);
    }
    // työpinta y 200..209
    R(c, A.x, A.y, A.w, A.h + 6, P.m1);
    R(c, A.x, A.y, A.w, 2, P.m3); R(c, A.x, A.y, A.w, 1, P.m4);
    R(c, A.x, A.y + 2, A.w, 6, P.m2);
    R(c, A.x, A.y + 8, A.w, 2, P.m1);
    R(c, A.x, A.y + 14, A.w, 2, P.m0);
    // kantapää + kovareikä
    R(c, A.x + A.w, A.y, 16, 14, P.m1); R(c, A.x + A.w, A.y, 16, 2, P.m3); R(c, A.x + A.w + 12, A.y + 2, 4, 12, P.m0);
    R(c, A.x + A.w - 14, A.y + 1, 5, 1, P.m0);
    for (let i = 0; i < 14; i++) R(c, A.x + 8 + Math.floor(hash(i, 202) * (A.w - 20)), A.y + 3 + Math.floor(hash(i, 203) * 4), 2 + Math.floor(hash(i, 204) * 6), 1, P.m3); // kulumajäljet
    return cv;
  }

  function buildQuench() {
    const [cv, c] = mk(640, 360);
    wsBase(c, 301, 700, 160);
    wallRack(c, 60, 84, ['tongs', 'bucket']);
    // kivinen allas: takareuna, sivut, pohja; vesi piirretään animoituna
    const W = STATION.quench.water;
    R(c, W.x - 14, W.y - 12, W.w + 28, 8, P.s3); R(c, W.x - 14, W.y - 12, W.w + 28, 1, P.s5); R(c, W.x - 14, W.y - 5, W.w + 28, 1, P.s1);
    stoneWall(c, W.x - 14, W.y - 4, 14, W.h + 14, 302, 10);
    stoneWall(c, W.x + W.w, W.y - 4, 14, W.h + 14, 303, 10);
    R(c, W.x - 14, W.y + W.h, W.w + 28, 10, P.s2); R(c, W.x - 14, W.y + W.h, W.w + 28, 1, P.s1);
    R(c, W.x - 16, W.y + W.h + 10, W.w + 32, 4, P.k1);
    // vesi (staattinen pohja, liukuvärjätty raidoin)
    const wc = [P.waterL, P.water, mix(P.water, P.waterD, 0.5), P.waterD];
    for (let j = 0; j < W.h; j++) R(c, W.x, W.y + j, W.w, 1, wc[Math.min(3, Math.floor(j / (W.h / 4)))]);
    for (let i = 0; i < 30; i++) R(c, W.x + 4 + Math.floor(hash(i, 304) * (W.w - 12)), W.y + W.h - 3 - Math.floor(hash(i, 305) * 4), 3 + Math.floor(hash(i, 306) * 5), 2, mix(P.s2, P.waterD, 0.5)); // pohjan kivet
    // kauha & pyyhe
    R(c, 520, 210, 60, 4, P.w3); R(c, 572, 206, 12, 12, P.w2);
    R(c, 600, 160, 14, 40, '#b9a888'); R(c, 600, 160, 14, 2, '#d8caa8'); R(c, 610, 160, 4, 40, '#8f8064');
    return cv;
  }

  function buildGrindFrame() {
    const [cv, c] = mk(640, 360);
    wsBase(c, 401, -40, 180);
    wallRack(c, 470, 84, ['hammer', 'tongs']);
    const G = STATION.grind.wheel;
    // A-runko jalkoineen (takaosa)
    for (let j = 0; j < 90; j++) {
      R(c, G.cx - 96 + Math.floor(j * 0.25), G.cy + j, 9, 1, P.w2);
      R(c, G.cx + 87 - Math.floor(j * 0.25), G.cy + j, 9, 1, P.w1);
    }
    R(c, G.cx - 100, G.cy - 4, 200, 8, P.w3); R(c, G.cx - 100, G.cy - 4, 200, 1, P.w5); R(c, G.cx - 100, G.cy + 3, 200, 1, P.w0);
    // vesikouru pyörän alla
    R(c, G.cx - 80, G.cy + 54, 160, 8, P.w1); R(c, G.cx - 80, G.cy + 54, 160, 1, P.w3);
    return cv;
  }
  let wheelCache = null;
  function wheelCanvas() {
    if (wheelCache) return wheelCache;
    const r = STATION.grind.wheel.r;
    const [cv, c] = mk(r * 2 + 1, r * 2 + 1);
    disc(c, r, r, r, '#4e4840');
    disc(c, r - 2, r - 2, r - 3, '#7a7064');
    disc(c, r - 1, r - 1, r - 6, '#8e8476');
    disc(c, r, r, r - 10, '#857b6d');
    // hiekkakiven rakeisuus
    for (let i = 0; i < 700; i++) {
      const a = hash(i, 410) * 6.2832, d = Math.sqrt(hash(i, 411)) * (r - 3);
      R(c, r + Math.round(Math.cos(a) * d), r + Math.round(Math.sin(a) * d), 1, 1, hash(i, 412) < 0.5 ? '#6d6458' : '#a39886');
    }
    wheelCache = cv;
    return cv;
  }
  function drawWheel(ctx, t, speed) {
    const G = STATION.grind.wheel;
    ctx.drawImage(wheelCanvas(), G.cx - G.r, G.cy - G.r);
    const ang = t * speed * 3.2;
    // pyörivät pilkut ja urat
    for (let i = 0; i < 26; i++) {
      const a = ang + hash(i, 420) * 6.2832;
      const d = 16 + hash(i, 421) * (G.r - 22);
      R(ctx, G.cx + Math.cos(a) * d, G.cy + Math.sin(a) * d, 2, 2, hash(i, 422) < 0.5 ? '#5c5448' : '#b5aa96');
    }
    for (let k = 0; k < 3; k++) {
      const a = ang + k * 2.094;
      for (let s = 0; s < 6; s++) R(ctx, G.cx + Math.cos(a + s * 0.03) * (G.r - 4), G.cy + Math.sin(a + s * 0.03) * (G.r - 4), 2, 2, '#5a5248');
    }
    // napa ja pultit
    disc(ctx, G.cx, G.cy, 11, P.m1); disc(ctx, G.cx - 1, G.cy - 1, 8, P.m2);
    for (let k = 0; k < 4; k++) {
      const a = ang + k * 1.5708;
      R(ctx, G.cx + Math.cos(a) * 6 - 1, G.cy + Math.sin(a) * 6 - 1, 2, 2, P.m0);
    }
    // akseli ja kampi
    R(ctx, G.cx + 10, G.cy - 2, 70, 4, P.m1); R(ctx, G.cx + 10, G.cy - 2, 70, 1, P.m3);
    const ca = ang * 0.999;
    const kx = G.cx + 80 + Math.cos(ca) * 14, ky = G.cy + Math.sin(ca) * 14;
    for (let s = 0; s <= 14; s += 2) R(ctx, G.cx + 80 + Math.cos(ca) * s - 1, G.cy + Math.sin(ca) * s - 1, 3, 3, P.m1);
    R(ctx, kx - 2, ky - 6, 5, 12, P.w4); R(ctx, kx - 2, ky - 6, 1, 12, P.w5);
    // kosketuskohdan kirkas kulumajälki
    R(ctx, G.cx - 12, G.cy - G.r, 24, 1, '#c8bca8');
    // vesikourun etuseinä pyörän alaosan edessä
    R(ctx, G.cx - 80, G.cy + 60, 160, 2, P.water); R(ctx, G.cx - 80 + ((t * 20) % 150), G.cy + 60, 8, 1, P.waterL);
    R(ctx, G.cx - 80, G.cy + 62, 160, 20, P.w2); R(ctx, G.cx - 80, G.cy + 62, 160, 1, P.w4);
    R(ctx, G.cx - 80, G.cy + 62, 3, 20, P.w3); R(ctx, G.cx + 77, G.cy + 62, 3, 20, P.w0);
    R(ctx, G.cx - 80, G.cy + 70, 160, 2, P.m1); R(ctx, G.cx - 80, G.cy + 80, 160, 2, P.w0);
  }

  function buildBench() {
    const [cv, c] = mk(640, 360);
    wsBase(c, 501, 760, 120);
    const mats = (S.data && S.data.MATERIALS) ? Object.keys(S.data.MATERIALS) : ['iron'];
    const slots = [[30, 84], [470, 84], [30, 144], [470, 144], [30, 204], [470, 204]];
    STATION.bench.shelves = [];
    slots.forEach(([sx, sy], i) => {
      R(c, sx, sy, 140, 6, P.w3); R(c, sx, sy, 140, 1, P.w5); R(c, sx, sy + 5, 140, 2, P.w0);
      R(c, sx + 8, sy + 6, 4, 10, P.w1); R(c, sx + 128, sy + 6, 4, 10, P.w1);
      if (i < mats.length) {
        drawIngot(c, mats[i], sx + 46, sy, 0, 6);
        drawIngot(c, mats[i], sx + 100, sy, 0, 3);
        STATION.bench.shelves.push({ material: mats[i], x: sx, y: sy, w: 140 });
      } else {
        R(c, sx + 30, sy - 12, 18, 12, P.w2); R(c, sx + 30, sy - 12, 18, 1, P.w4); // laatikko
        R(c, sx + 80, sy - 8, 30, 8, P.leather); R(c, sx + 80, sy - 8, 30, 1, '#8a5a3a');
      }
    });
    // työpöytä
    const B = STATION.bench.top;
    R(c, B.x + 16, B.y + B.h, 14, 292 - B.y - B.h + 40, P.w1); R(c, B.x + B.w - 30, B.y + B.h, 14, 292 - B.y - B.h + 40, P.w1);
    R(c, B.x + 30, 310, B.w - 60, 8, P.w1);
    R(c, B.x, B.y, B.w, B.h, P.w3); R(c, B.x, B.y, B.w, 1, P.w5); R(c, B.x, B.y + 1, B.w, 1, P.w4);
    R(c, B.x, B.y + B.h - 3, B.w, 3, P.w1);
    for (let i = 0; i < 40; i++) R(c, B.x + Math.floor(hash(i, 510) * (B.w - 20)), B.y + 3 + Math.floor(hash(i, 511) * 5), 6 + Math.floor(hash(i, 512) * 18), 1, P.w2);
    drawTool(c, 'hammer', B.x + 60, B.y - 6, {});
    drawTool(c, 'tongs', B.x + B.w - 70, B.y - 8, {});
    R(c, B.x + 110, B.y - 3, 26, 3, P.m2); R(c, B.x + 110, B.y - 3, 26, 1, P.m3); R(c, B.x + 136, B.y - 3, 8, 3, P.w3); // taltta
    return cv;
  }

  function drawWorkshopBG(ctx, t = 0, station = 'forge', opts = {}) {
    opts = opts || {};
    const builders = { forge: buildForge, anvil: buildAnvil, quench: buildQuench, grind: buildGrindFrame, bench: buildBench };
    if (!builders[station]) station = 'forge';
    if (!wsCache[station]) wsCache[station] = builders[station]();
    ctx.drawImage(wsCache[station], 0, 0);
    const g = flick(t);
    if (station === 'forge') {
      const F = STATION.forge;
      const glow = clamp(opts.glow == null ? 0.7 : +opts.glow, 0, 1);
      const gg = glow * (0.85 + 0.15 * g);
      drawGlow(ctx, F.fire.x, F.fire.y, 150, P.f2, 0.06 + 0.16 * gg);
      drawFlames(ctx, F.coals.x + 10, F.coals.y + 4, F.coals.w - 20, 40, t, gg);
      drawCoals(ctx, F.coals.x, F.coals.y, F.coals.w, F.coals.h, t, 0.3 + 0.7 * gg, 3);
      drawSparks(ctx, F.fire.x, F.coals.y, 120, t, 6 + Math.round(gg * 14), 90 + gg * 40);
      drawGlow(ctx, F.fire.x, F.coals.y + 6, 60, P.f4, 0.04 + 0.1 * gg);
      const B = F.bellows;
      drawBellowsBig(ctx, B.x, B.y, B.w, B.h, clamp(+opts.bellows || 0, 0, 1));
    } else if (station === 'anvil') {
      drawGlow(ctx, -30, 190, 200, P.f2, 0.05 + 0.05 * g);
    } else if (station === 'quench') {
      const W = STATION.quench.water;
      for (let i = 0; i < W.w; i += 3) {
        const o = Math.round(Math.sin(t * 2.2 + i * 0.09) * 0.8 + Math.sin(t * 1.3 - i * 0.05) * 0.6);
        R(ctx, W.x + i, W.y + o, 3, 1, o < 0 ? P.skyL : P.waterL);
      }
      for (let k = 0; k < 5; k++) {
        const px = W.x + 20 + ((hash(k, 330) * W.w + t * 6 * (k % 2 ? 1 : -1)) % (W.w - 40) + (W.w - 40)) % (W.w - 40);
        R(ctx, px, W.y + 6 + k * 9, 10 + k * 3, 1, mix(P.waterL, P.water, 0.4));
      }
    } else if (station === 'grind') {
      drawWheel(ctx, t, opts.speed == null ? 1 : +opts.speed);
      drawGlow(ctx, -40, 180, 200, P.f2, 0.04 + 0.04 * g);
    }
  }
  // Karkaisuaseman vesi työkappaleen PÄÄLLE: piirrä upotetun kappaleen jälkeen, jolloin se näyttää olevan veden alla.
  function drawQuenchFront(ctx, t = 0) {
    const W = STATION.quench.water;
    const old = ctx.globalAlpha;
    ctx.globalAlpha = 0.55;
    R(ctx, W.x, W.y + 2, W.w, W.h - 2, P.water);
    ctx.globalAlpha = old;
    for (let i = 0; i < W.w; i += 3) {
      const o = Math.round(Math.sin(t * 2.2 + i * 0.09) * 0.8 + Math.sin(t * 1.3 - i * 0.05) * 0.6);
      R(ctx, W.x + i, W.y + o, 3, 1, o < 0 ? P.skyL : P.waterL);
    }
  }

  // ---------------------------------------------------------------- ASIAKKAAT
  // Hahmokanvas 72×132, jalat paikallisessa pisteessä (36,128). Pää: x 20..51, y 30..63.
  const CW = 72, CH = 132, FX = 36, FY = 128;
  const HX = 20, HY = 30, HW = 32, HH = 34;
  const EYE_L = [HX + 7, HY + 16], EYE_R = [HX + 21, HY + 16];
  const STYLES = ['peasant', 'farmer', 'merchant', 'guard', 'knight', 'noble', 'traveler', 'king', 'royalGuard', 'courier', 'joustKnight', 'abbot', 'marshal'];
  const SKINS = [
    ['#a3684c', '#d29a76', '#ecc09c'], ['#966048', '#c68d6c', '#e2b08e'], ['#b47e68', '#e6b89c', '#fae0ca'],
    ['#a86a56', '#d89880', '#f0bea6'], ['#b07a62', '#e2ae90', '#f6d0b4'], ['#9a6a4a', '#c99a6c', '#e2b98a'],
  ];
  const HAIRS = ['#1c1614', '#3b2418', '#5e3a22', '#8a3c1e', '#b88a42', '#d6b468', '#8a8480', '#cdc6bc'];
  const EYES = ['#2a1a12', '#3b2a1a', '#2c4a6a', '#3a5a30', '#4a3a2a'];
  const STYLE_CFG = {
    peasant:  { cloth: ['#7d6a4a', '#5e6b48', '#7a5a3c', '#6b6f78', '#8a6a3a', '#6e4a40'], cloth2: ['#4a3a2a', '#3e4434', '#56483a'], hats: ['none', 'none', 'hood', 'coif'] },
    farmer:   { cloth: ['#5a4a32', '#3f5232', '#6a4a2a', '#4a4f5a'], cloth2: ['#d8c8a0', '#c7b48a', '#b8a27a'], hats: ['straw'] },
    merchant: { cloth: ['#7a2633', '#3a4f7a', '#3c5a33', '#6a3a5a', '#8a5a20'], cloth2: ['#8a6a48', '#b09070', '#5a4030', '#d8d0c0'], hats: ['beret', 'beret', 'chaperon'] },
    guard:    { cloth: ['#7a2633', '#3a4f7a', '#a88236', '#3c5a33'], cloth2: ['#b8a888', '#8f8670', '#a09070'], hats: ['kettle', 'nasal'] },
    knight:   { cloth: ['#7a2633', '#3a4f7a', '#3c5a33', '#e0d8c0', '#2b2b31'], cloth2: ['#e0b440', '#f4e9d8', '#b4bac3', '#7a2633'], hats: ['none', 'none', 'circlet'] },
    noble:    { cloth: ['#5a2a6a', '#7a2633', '#24456a', '#2f5a4a', '#1f1f2a'], cloth2: ['#e0b440', '#c9cbd2'], hats: ['plume', 'plume', 'circlet'] },
    // kiertelevä kauppias: cloth = matkaviitta, cloth2 = tunika
    traveler: { cloth: ['#5a4a32', '#3f4a3a', '#4a3f36', '#5e3a2a', '#3a3f4a', '#6a5a3a'], cloth2: ['#8a5a20', '#3a4f7a', '#7a2633', '#3c5a33', '#a88236', '#6a3a5a', '#b8a888'], hats: ['widebrim'] },
    // päivän 10 kuningas ja kuninkaalliset vartijat
    king:       { cloth: ['#6d142c'], cloth2: ['#e0b440'], hats: ['kingBand'] },
    royalGuard: { cloth: ['#a81828'], cloth2: ['#e8b62c'], hats: ['royalHelm'] },
    // laajennus 5: päivien 2, 4, 6 ja 8 erikoishahmot
    courier:     { cloth: ['#2f5e3a'], cloth2: ['#6b4226'], hats: ['courierHat'] },
    joustKnight: { cloth: ['#224488'], cloth2: ['#e8b62c'], hats: ['joustHelm'] },
    abbot:       { cloth: ['#462c1e'], cloth2: ['#64442e'], hats: ['none'] },
    marshal:     { cloth: ['#1d2b4f'], cloth2: ['#8e1b2c'], hats: ['marshalCap'] },
  };
  const SCARVES = ['#c0303a', '#e0b440', '#3a7ac0', '#40a060', '#d06a20', '#8a3aa0', '#d04880'];
  const sh3 = (col) => [mul(col, 0.62), col, mix(col, '#f4e9d8', 0.24)];

  function makeLook(style, opts) {
    if (!STYLE_CFG[style]) style = 'peasant';
    const seed = (Math.random() * 0x7fffffff) | 0;
    const r = rng(seed);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const cfg = STYLE_CFG[style];
    if (style === 'king') {
      return {
        style: 'king', seed,
        skin: 0,
        hair: 'long',
        hairColor: '#cdc6bc',
        beard: 'royal',
        nose: 'long',
        eye: '#2c4a6a',
        cloth: '#6d142c',
        cloth2: '#e0b440',
        hat: 'kingBand',
        charge: 'cross',
        jewel: '#d92638',
        plume: '#f4e9d8',
        wide: 2,
        cheeks: false,
      };
    }
    if (style === 'royalGuard') {
      return {
        style: 'royalGuard', seed,
        skin: Math.floor(r() * 2),
        hair: 'short',
        hairColor: HAIRS[1],
        beard: 'none',
        nose: 'long',
        eye: EYES[0],
        cloth: '#a81828',
        cloth2: '#e8b62c',
        hat: 'royalHelm',
        charge: 'cross',
        jewel: '#d92638',
        plume: '#c81c2e',
        wide: 1,
        cheeks: false,
        side: (opts && opts.side) || 'right',
      };
    }
    if (style === 'courier') {
      return {
        style: 'courier', seed,
        skin: 0,
        hair: 'short',
        hairColor: '#5e3a22',
        beard: 'none',
        nose: 'small',
        eye: '#2c4a6a',
        cloth: '#2f5e3a',
        cloth2: '#6b4226',
        hat: 'courierHat',
        charge: 'chevron',
        jewel: '#e0b440',
        plume: '#f4e9d8',
        wide: 0,
        cheeks: true,
      };
    }
    if (style === 'joustKnight') {
      return {
        style: 'joustKnight', seed,
        skin: 0,
        hair: 'short',
        hairColor: HAIRS[1],
        beard: 'none',
        nose: 'long',
        eye: '#2c4a6a',
        cloth: '#224488',
        cloth2: '#e8b62c',
        hat: 'joustHelm',
        charge: 'chevron',
        jewel: '#3a7ac0',
        plume: '#2b64b8',
        wide: 1,
        cheeks: false,
      };
    }
    if (style === 'abbot') {
      return {
        style: 'abbot', seed,
        skin: 4,
        hair: 'tonsure',
        hairColor: '#a6a098',
        beard: 'none',
        nose: 'long',
        eye: '#3b2a1a',
        cloth: '#462c1e',
        cloth2: '#64442e',
        hat: 'none',
        charge: 'cross',
        jewel: '#e0b440',
        plume: '#f4e9d8',
        wide: 1,
        cheeks: false,
      };
    }
    if (style === 'marshal') {
      return {
        style: 'marshal', seed,
        skin: 0,
        hair: 'short',
        hairColor: '#b8b4ae',
        beard: 'marshal',
        nose: 'long',
        eye: '#2c4a6a',
        cloth: '#1d2b4f',
        cloth2: '#8e1b2c',
        hat: 'marshalCap',
        charge: 'cross',
        jewel: '#d92638',
        plume: '#f4e9d8',
        wide: 1,
        cheeks: false,
      };
    }
    const isFemale = !!(opts && opts.gender === 'f');
    const isMale = !!(opts && opts.gender === 'm');
    const hairStyle = isFemale
      ? pick(['long', 'long', 'tied', 'curly'])
      : isMale
        ? pick(['short', 'short', 'bowl', 'curly', 'bald', 'tied'])
        : pick(['short', 'short', 'bowl', 'long', 'curly', 'bald', 'tied']);
    const beardRoll = r();
    let beard = 'none';
    if (!isFemale && (hairStyle !== 'long' || beardRoll < 0.15)) {
      beard = beardRoll < 0.35 ? 'none' : pick(['stubble', 'full', 'mustache', 'goatee', 'full']);
    }
    let cloth = pick(cfg.cloth), cloth2 = pick(cfg.cloth2);
    if (cloth2 === cloth) cloth2 = cfg.cloth2[0];
    const scarf = pick(SCARVES);
    let scarf2 = pick(['#f4e9d8', '#e0b440', '#2b2b31', '#3a7ac0', '#c0303a']);
    if (scarf2 === scarf) scarf2 = '#f4e9d8';
    const hatPool = isFemale && style === 'peasant' ? ['coif', 'coif', 'none']
      : isFemale && style === 'noble' ? ['circlet', 'circlet', 'plume']
      : cfg.hats;
    return {
      style, seed,
      gender: isFemale ? 'f' : 'm',
      skin: Math.floor(r() * SKINS.length),
      hair: hairStyle,
      hairColor: (style === 'noble' || style === 'knight') && r() < 0.2 ? HAIRS[7] : pick(HAIRS),
      beard,
      nose: isFemale ? pick(['small', 'round']) : pick(['small', 'long', 'round', 'hook']),
      eye: pick(EYES),
      cloth, cloth2,
      hat: pick(hatPool),
      charge: pick(['cross', 'chevron', 'pale', 'saltire', 'roundel']),
      jewel: pick(['#c0303a', '#3a7ac0', '#40a060']),
      plume: pick(['#f4e9d8', '#c0303a', '#e0b440', '#3a7ac0']),
      wide: isFemale ? 0 : (r() < 0.3 ? 2 : 0),   // tukevampi vartalo
      cheeks: isFemale ? (r() < 0.75) : (r() < 0.45),
      // kiertelevän kauppiaan lisät (muut tyylit eivät käytä)
      scarf, scarf2,
      pack: pick(['backpack', 'backpack', 'satchel']),
      staff: r() < 0.55,
      hatColor: pick(['#3a2e24', '#4a3a2a', '#2e3a2a', '#5a4a38', '#3a3436', '#5a3a28']),
      feather: r() < 0.5,
    };
  }

  // vartalo + vaatteet (ilman päätä) ylävartalokanvakselle
  function drawBody(c, L) {
    const sk = SKINS[L.skin % SKINS.length];
    const C1 = sh3(L.cloth), C2 = sh3(L.cloth2);
    const st = L.style, wd = L.wide;
    // selän takana: viitta (ritari), keihäs (vartija), pitkät hiukset
    if (st === 'guard') {
      R(c, 62, 14, 3, 114, P.w3); R(c, 62, 14, 1, 114, P.w5); R(c, 64, 14, 1, 114, P.w1);
      for (let j = 0; j < 14; j++) { const hw = j < 9 ? Math.round(j * 0.4) : Math.round((13 - j) * 0.8); R(c, 63 - hw, j, hw * 2 + 1, 1, j < 4 ? P.m3 : P.m2); R(c, 63 + hw, j, 1, 1, P.m1); }
      R(c, 61, 13, 5, 4, P.m1); R(c, 61, 13, 5, 1, P.m3);
    }
    if (st === 'royalGuard') {
      // pitkä pystyssä oleva kuninkaallinen hilpari ulommalla puolella (side: 'left' | 'right')
      const leftSide = L.side === 'left';
      const hx = leftSide ? 6 : 63;
      const dir = leftSide ? -1 : 1;
      // puuvarsi
      R(c, hx, 18, 3, 110, P.w2); R(c, hx, 18, 1, 110, P.w4); R(c, hx + 2, 18, 1, 110, P.w0);
      // korkea keihäskärki
      for (let j = 0; j < 18; j++) {
        const hw = j < 12 ? Math.floor(j * 0.25) : Math.max(0, Math.floor((17 - j) * 0.5));
        R(c, hx + 1 - hw, j, hw * 2 + 1, 1, j < 5 ? P.m4 : P.m3);
        if (hw > 0) R(c, hx + 1 + hw, j, 1, 1, P.m1);
      }
      // hilparin kaareva kirvesterä ulospäin + vastapiikki sisäänpäin
      for (let j = 0; j < 14; j++) {
        const f = Math.sin((j + 0.5) / 14 * Math.PI);
        const bw = Math.max(1, Math.round(1 + f * 4.2));
        const bx = leftSide ? (hx - bw) : (hx + 3);
        R(c, bx, 14 + j, bw, 1, P.m3);
        R(c, leftSide ? bx : (bx + bw - 1), 14 + j, 1, 1, P.m4); // kirkas teräreuna
        if (bw > 2) R(c, leftSide ? (bx + bw - 1) : bx, 14 + j, 1, 1, P.m1);
      }
      // vastapiikki
      const px = leftSide ? (hx + 3) : (hx - 4);
      R(c, px, 19, 4, 2, P.m2); R(c, px, 19, 4, 1, P.m4);
      R(c, leftSide ? (px + 2) : px, 21, 2, 1, P.m1);
      // kultainen kiinnitysrengas ja liehuva kultanauha
      R(c, hx - 1, 27, 5, 3, '#e8b62c'); R(c, hx - 1, 27, 5, 1, '#fff098'); R(c, hx - 1, 29, 5, 1, '#9a7420');
      for (let j = 0; j < 13; j++) {
        const sway = Math.round(Math.sin(j * 0.35) * 0.8);
        const rx = hx + (leftSide ? -2 : 4) + sway * dir;
        R(c, rx, 30 + j, 2, 1, j % 4 === 0 ? '#fff098' : '#e8b62c');
        if (j > 8) R(c, rx + dir, 30 + j, 1, 1, '#9a7420');
      }
    }
    if (st === 'king') {
      // majesteettinen karmiininpunainen/purppura kuninkaallinen viitta valkoisella kärpännahkareunuksella
      const K = sh3('#6d142c');
      for (let j = 0; j < 60; j++) {
        const w = Math.min(68, 50 + Math.floor(j * 0.32));
        const x0 = FX - Math.floor(w / 2);
        R(c, x0, 66 + j, w, 1, j % 9 === 0 ? K[0] : K[1]);
        // viitan syvät laskokset
        R(c, x0 + 5, 66 + j, 2, 1, K[0]); R(c, x0 + w - 7, 66 + j, 2, 1, K[0]);
        // valkoinen kärpännahkareunus reunoilla
        R(c, x0, 66 + j, 4, 1, '#f4ede0'); R(c, x0 + 3, 66 + j, 1, 1, '#cfc4b0');
        R(c, x0 + w - 4, 66 + j, 4, 1, '#f4ede0'); R(c, x0 + w - 4, 66 + j, 1, 1, '#cfc4b0');
        if (j % 7 === 2) { R(c, x0 + 1, 66 + j, 1, 2, P.k1); R(c, x0 + w - 2, 66 + j, 1, 2, P.k1); }
      }
    }
    if (st === 'knight') {
      const K = sh3(L.cloth);
      for (let j = 0; j < 58; j++) { const w = 46 + Math.floor(j * 0.35); R(c, FX - Math.floor(w / 2), 68 + j, w, 1, j % 11 === 0 ? K[0] : K[1]); }
      R(c, FX - 23, 68, 3, 58, K[0]);
    }
    if (st === 'joustKnight') {
      // sinikultainen turnajaisviitta selän takana
      const K = sh3('#224488');
      for (let j = 0; j < 60; j++) {
        const w = Math.min(68, 48 + Math.floor(j * 0.34));
        const x0 = FX - Math.floor(w / 2);
        R(c, x0, 66 + j, w, 1, j % 10 === 0 ? K[0] : K[1]);
        R(c, x0 + 5, 66 + j, 2, 1, K[0]); R(c, x0 + w - 7, 66 + j, 2, 1, K[2]);
        // kultareunukset viitan sivuilla
        R(c, x0, 66 + j, 3, 1, '#e8b62c'); R(c, x0, 66 + j, 1, 1, '#fff098');
        R(c, x0 + w - 3, 66 + j, 3, 1, '#e8b62c'); R(c, x0 + w - 1, 66 + j, 1, 1, '#9a7420');
      }
    }
    if (st === 'courier') {
      // kevyt vihreä matkaviitta / hartiakääre olkapäiden takana
      const K = sh3('#244a2e');
      for (let j = 0; j < 34; j++) {
        const w = 42 + Math.floor(j * 0.28);
        const x0 = FX - Math.floor(w / 2);
        R(c, x0, 68 + j, w, 1, j % 8 === 0 ? K[0] : K[1]);
        R(c, x0, 68 + j, 2, 1, K[0]);
      }
    }
    if (st === 'traveler') {
      if (L.staff) {
        // vaellussauva nuppineen ja huivinauhoineen
        R(c, 4, 22, 3, 106, P.w3); R(c, 4, 22, 1, 106, P.w5); R(c, 6, 22, 1, 106, P.w1);
        R(c, 3, 17, 5, 6, P.w2); R(c, 3, 17, 5, 1, P.w4); R(c, 7, 18, 1, 5, P.w0);
        R(c, 3, 30, 5, 3, L.scarf || P.wine); R(c, 2, 33, 2, 7, L.scarf || P.wine); R(c, 2, 39, 2, 1, mul(L.scarf || P.wine, 0.6));
      }
      // matkaviitta selän takana, helma levenee
      const K = sh3(L.cloth);
      for (let j = 0; j < 56; j++) { const w = 44 + wd * 2 + Math.floor(j * 0.3); R(c, FX - Math.floor(w / 2), 70 + j, w, 1, j % 13 === 0 ? K[0] : K[1]); }
      if (L.pack === 'backpack') {
        // reppu olkapäiden takana, makuurulla päällä, kattila kyljessä
        R(c, FX - 19, 58, 38, 14, P.leather); R(c, FX - 19, 58, 38, 1, '#8a5a3a'); R(c, FX - 19, 58, 2, 14, '#8a5a3a'); R(c, FX + 17, 58, 2, 14, P.leatherD);
        const BR = sh3('#8a7a5a');
        R(c, FX - 24, 51, 48, 8, BR[1]); R(c, FX - 24, 51, 48, 2, BR[2]); R(c, FX - 24, 57, 48, 2, BR[0]);
        R(c, FX - 25, 52, 2, 6, BR[0]); R(c, FX + 23, 52, 2, 6, BR[0]);
        R(c, FX - 16, 50, 3, 10, P.leatherD); R(c, FX + 13, 50, 3, 10, P.leatherD);
        R(c, FX + 21, 61, 8, 7, P.m1); R(c, FX + 21, 61, 8, 1, P.m2); R(c, FX + 22, 68, 6, 1, P.m0); R(c, FX + 24, 59, 2, 2, P.m2);
      }
    }
    if (L.hair === 'long' && L.hat !== 'hood' && L.hat !== 'kettle' && L.hat !== 'nasal' && L.hat !== 'royalHelm' && L.hat !== 'joustHelm') {
      const H = sh3(L.hairColor);
      R(c, HX - 2, HY + 10, HW + 4, 42, H[1]); R(c, HX - 2, HY + 10, 3, 42, H[0]); R(c, HX - 1, HY + 50, HW + 2, 3, H[0]);
    }
    // kaula
    R(c, FX - 5, 60, 10, 12, sk[0]); R(c, FX - 1, 62, 5, 8, sk[1]);
    // torso y 70..112
    const top = 70, bot = 113;
    for (let y = top; y < bot; y++) {
      const j = y - top;
      const hw = (j === 0 ? 15 : j === 1 ? 18 : j === 2 ? 19 : 20) + wd - (j > 26 ? 1 : 0) - (j > 34 ? 1 : 0);
      R(c, FX - hw, y, hw * 2, 1, C1[1]);
      R(c, FX - hw, y, 4, 1, C1[0]);
      R(c, FX + hw - 3, y, 2, 1, C1[2]);
    }
    // kädet (hihat) ja kämmenet
    const armC = (st === 'knight' || st === 'royalGuard' || st === 'joustKnight') ? [P.m1, P.m3, P.m4] : (st === 'farmer' ? C2 : (st === 'guard' ? C2 : C1));
    for (const side of [-1, 1]) {
      const ax = side < 0 ? FX - 26 - wd : FX + 19 + wd;
      R(c, ax, 74, 7, 30, armC[1]);
      R(c, ax, 74, 2, 30, armC[0]);
      R(c, ax + 6, 74, 1, 30, armC[2]);
      R(c, ax, 102, 7, 2, armC[0]);
      if (st === 'royalGuard' || st === 'joustKnight') {
        R(c, ax, 86, 7, 2, '#e8b62c'); R(c, ax, 101, 7, 2, '#e8b62c');
        if (st === 'joustKnight') R(c, ax + 4, 74, 2, 27, '#f2f5f8');
        R(c, ax, 104, 7, 6, P.m2); R(c, ax, 104, 2, 6, P.m1); R(c, ax + 5, 104, 1, 6, P.m4); R(c, ax + 1, 109, 5, 1, P.m0);
      } else {
        if (st === 'courier') { R(c, ax, 99, 7, 4, P.leather); R(c, ax, 99, 7, 1, '#8a5a3a'); R(c, ax, 102, 7, 1, P.leatherD); }
        if (st === 'marshal') { R(c, ax, 98, 7, 5, C2[1]); R(c, ax, 98, 7, 1, '#e8b62c'); R(c, ax, 102, 7, 1, '#9a7420'); }
        R(c, ax, 104, 7, 6, sk[1]); R(c, ax, 104, 2, 6, sk[0]); R(c, ax + 1, 109, 5, 1, sk[0]);
      }
    }
    if (st === 'peasant') {
      R(c, FX - 4, 70, 8, 6, sk[0]); R(c, FX - 2, 76, 4, 3, sk[0]);                         // V-kaula
      R(c, FX - 20 - wd, 96, 40 + wd * 2, 3, P.ochreD); R(c, FX + 4, 99, 3, 8, P.ochreD);   // köysivyö
      for (let i = 0; i < 40; i += 4) R(c, FX - 20 - wd + i, 97, 2, 1, P.ochre);
      R(c, FX - 12, 84, 4, 4, C1[0]);                                                          // paikka
      R(c, FX - 12, 84, 4, 1, mix(L.cloth, '#000', 0.5));
    } else if (st === 'farmer') {
      // paita alla, haalari/esiliina päällä olkaimin
      for (let y = 70; y < 84; y++) R(c, FX - 18 - wd, y, 36 + wd * 2, 1, C2[1]);
      R(c, FX - 18 - wd, 70, 4, 14, C2[0]); R(c, FX - 3, 70, 6, 5, sk[0]);
      R(c, FX - 13, 70, 5, 16, C1[1]); R(c, FX + 8, 70, 5, 16, C1[1]); R(c, FX - 13, 70, 1, 16, C1[0]);
      R(c, FX - 11, 84, 2, 2, P.m3); R(c, FX + 10, 84, 2, 2, P.m3);
      R(c, FX - 14, 86, 28, 4, C1[2]); R(c, FX - 6, 92, 12, 9, C1[0]); R(c, FX - 6, 92, 12, 1, C1[2]);  // tasku
      R(c, FX + 9, 74, 1, 9, '#d8b860'); R(c, FX + 10, 73, 1, 6, '#b8963e');                    // olki taskussa
    } else if (st === 'merchant') {
      R(c, FX - 1, 76, 2, 36, C1[0]);
      for (let k = 0; k < 4; k++) R(c, FX + 2, 80 + k * 8, 2, 2, P.gold);
      // turkiskaulus
      for (let i = 0; i < 46; i++) {
        const hh = 7 + ((i * 7) % 3) - (Math.abs(i - 23) > 18 ? 2 : 0);
        R(c, FX - 23 + i, 67, 1, hh, (i % 3 === 0) ? C2[0] : (i % 3 === 1 ? C2[1] : C2[2]));
      }
      R(c, FX - 20 - wd, 98, 40 + wd * 2, 3, P.leatherD); R(c, FX - 2, 98, 4, 3, P.gold);
      // kukkaro
      R(c, FX + 8, 101, 9, 10, P.leather); R(c, FX + 8, 101, 9, 2, '#8a5a3a'); R(c, FX + 8, 108, 9, 3, P.leatherD);
      R(c, FX + 11, 99, 3, 3, P.ochreD); R(c, FX + 15, 104, 1, 2, P.gold);
    } else if (st === 'guard') {
      // tikattu gambeson + tabardi
      for (let y = 71; y < 113; y++) {
        const hw = 19 + wd - (y > 96 ? 1 : 0);
        R(c, FX - hw, y, hw * 2, 1, (y - 70) % 5 === 0 ? C2[0] : C2[1]);
        R(c, FX - hw, y, 3, 1, C2[0]);
      }
      R(c, FX - 10, 72, 20, 41, C1[1]); R(c, FX - 10, 72, 2, 41, C1[0]); R(c, FX + 8, 72, 2, 41, C1[2]);
      R(c, FX - 2, 78, 4, 14, C2[2]); R(c, FX - 6, 82, 12, 4, C2[2]);                          // tunnus
      R(c, FX - 20 - wd, 98, 40 + wd * 2, 3, P.leatherD); R(c, FX - 2, 98, 5, 3, P.m3);
      R(c, FX - 6, 66, 12, 6, P.m2); R(c, FX - 6, 66, 12, 1, P.m3);                            // kaulus
    } else if (st === 'knight') {
      const M = [P.m0, P.m1, P.m2, P.m3, P.m4];
      for (let y = 70; y < 98; y++) {
        const hw = 17 + wd - (y > 90 ? 1 : 0);
        R(c, FX - hw, y, hw * 2, 1, M[2]); R(c, FX - hw, y, 4, 1, M[1]); R(c, FX + hw - 6, y, 4, 1, M[3]); R(c, FX + hw - 2, y, 1, 1, M[1]);
      }
      R(c, FX - 1, 72, 2, 24, M[3]);
      // olkapanssarit
      for (const s of [-1, 1]) { const px = s < 0 ? FX - 28 - wd : FX + 17 + wd; R(c, px, 69, 12, 9, M[2]); R(c, px, 69, 12, 2, M[3]); R(c, px, 76, 12, 2, M[0]); R(c, px, 73, 12, 1, M[1]); }
      R(c, FX - 7, 63, 14, 8, M[1]); R(c, FX - 7, 63, 14, 2, M[3]);                            // kaulapanssari
      // vaakunakilpi rinnassa
      const sx0 = FX - 8, sy0 = 76;
      for (let j = 0; j < 18; j++) {
        const hw = j < 11 ? 8 : 8 - Math.ceil((j - 10) * 1.1);
        if (hw <= 0) continue;
        for (let i = -hw; i < hw; i++) {
          let col = C1[1];
          const u = i + 8, v = j;
          if (L.charge === 'cross' && (Math.abs(i + 0.5) < 2 || (v > 5 && v < 9))) col = C2[1];
          else if (L.charge === 'pale' && Math.abs(i + 0.5) < 3) col = C2[1];
          else if (L.charge === 'chevron' && Math.abs(v - (12 - Math.abs(i + 0.5))) < 2) col = C2[1];
          else if (L.charge === 'saltire' && (Math.abs(u - v * 0.9) < 1.6 || Math.abs(16 - u - v * 0.9) < 1.6)) col = C2[1];
          else if (L.charge === 'roundel' && (i + 0.5) * (i + 0.5) + (v - 7) * (v - 7) < 14) col = C2[1];
          R(c, FX + i, sy0 + j, 1, 1, col);
        }
        R(c, FX - hw - 1, sy0 + j, 1, 1, P.m0); R(c, FX + hw, sy0 + j, 1, 1, P.m0);
      }
      R(c, sx0, sy0 - 1, 16, 1, P.m0);
      // vyö ja sotisopan helma
      R(c, FX - 19 - wd, 98, 38 + wd * 2, 3, P.leatherD); R(c, FX - 2, 98, 4, 3, P.gold);
      for (let y = 101; y < 113; y++) R(c, FX - 18 - wd, y, 36 + wd * 2, 1, (y % 4 === 0) ? C1[0] : C1[1]);
    } else if (st === 'noble') {
      const T = L.cloth2;
      R(c, FX - 1, 74, 2, 38, T);
      for (let k = 0; k < 5; k++) { R(c, FX - 6, 78 + k * 7, 3, 2, T); R(c, FX + 3, 78 + k * 7, 3, 2, T); }
      R(c, FX - 20 - wd, 110, 40 + wd * 2, 2, T);
      for (const s of [-1, 1]) { const ax = s < 0 ? FX - 26 - wd : FX + 19 + wd; R(c, ax, 100, 7, 2, T); R(c, ax, 88, 7, 1, T); }
      // pitsikaulus (röyhelö)
      for (let i = 0; i < 26; i++) R(c, FX - 13 + i, 64 + (i % 2), 1, 6, i % 2 ? '#e8e0d0' : '#c8bfae');
      // kaulaketju ja riipus
      for (let i = 0; i < 9; i++) { R(c, FX - 9 + i, 72 + i, 1, 1, P.gold); R(c, FX + 9 - i, 72 + i, 1, 1, P.gold); }
      R(c, FX - 2, 80, 4, 5, P.goldD); R(c, FX - 1, 81, 2, 3, L.jewel); R(c, FX - 1, 81, 1, 1, '#ffffff');
      R(c, FX - 20 - wd, 98, 40 + wd * 2, 3, P.k2); R(c, FX - 2, 98, 4, 3, T);
    } else if (st === 'traveler') {
      const T = sh3(L.cloth2);
      // tunika viitan aukossa + viitan reunat
      for (let y = 72; y < 113; y++) {
        const hw = 7 + Math.floor((y - 72) / 10);
        R(c, FX - hw, y, hw * 2, 1, T[1]); R(c, FX - hw, y, 1, 1, T[0]);
        R(c, FX - hw - 2, y, 2, 1, C1[0]); R(c, FX + hw, y, 2, 1, C1[2]);
      }
      R(c, FX - 9, 98, 18, 3, P.leatherD); R(c, FX - 1, 98, 3, 3, P.m3);                      // vyö
      if (L.pack === 'backpack') {
        R(c, FX - 13, 72, 3, 26, P.leatherD); R(c, FX + 10, 72, 3, 26, P.leatherD);           // olkahihnat
        R(c, FX - 13, 84, 3, 1, P.m3); R(c, FX + 10, 84, 3, 1, P.m3);
      } else {
        for (let i = 0; i < 29; i++) R(c, FX - 14 + Math.round(i * 0.83), 70 + i, 3, 2, P.leatherD);   // vinohihna
        R(c, FX + 3, 99, 15, 12, P.leather); R(c, FX + 3, 99, 15, 6, '#7a4a2e'); R(c, FX + 3, 99, 15, 1, '#8a5a3a');
        R(c, FX + 3, 105, 15, 1, P.leatherD); R(c, FX + 9, 104, 3, 3, P.m3); R(c, FX + 16, 99, 2, 12, P.leatherD);
      }
      // värikäs huivi raitoineen, solmu ja roikkuva pää
      const SC = sh3(L.scarf || '#c0303a'), s2 = L.scarf2 || P.cream;
      for (let i = 0; i < 26; i++) R(c, FX - 13 + i, 64 + (i % 3 === 0 ? 1 : 0), 1, 8, (i % 5 === 0) ? SC[0] : SC[1]);
      R(c, FX - 13, 64, 26, 1, SC[2]);
      for (let i = 0; i < 26; i += 6) R(c, FX - 12 + i, 67, 3, 1, s2);
      R(c, FX + 4, 70, 6, 5, SC[0]); R(c, FX + 5, 71, 4, 3, SC[1]);
      for (let j = 0; j < 16; j++) R(c, FX + 5 + Math.floor(j * 0.2), 74 + j, 4, 1, j % 5 === 4 ? s2 : (j % 2 ? SC[1] : SC[0]));
      R(c, FX + 8, 90, 1, 2, SC[1]); R(c, FX + 6, 90, 1, 2, SC[0]);
      R(c, FX - 12, 72, 4, 4, P.gold); R(c, FX - 11, 73, 2, 2, P.goldD);                        // viitan solki
    } else if (st === 'king') {
      // syvänpurppura samettitunika kultakirjonnalla
      const T = sh3('#4c143c');
      for (let y = 74; y < 113; y++) {
        const hw = 18 + wd - (y > 96 ? 1 : 0);
        R(c, FX - hw, y, hw * 2, 1, T[1]);
        R(c, FX - hw, y, 4, 1, T[0]); R(c, FX + hw - 3, y, 2, 1, T[2]);
      }
      // kultainen keskilista ja vaakakoristeet
      R(c, FX - 2, 75, 4, 38, '#e8b62c'); R(c, FX - 2, 75, 1, 38, '#fff098'); R(c, FX + 1, 75, 1, 38, '#9a7420');
      for (let k = 0; k < 4; k++) {
        const by = 80 + k * 7;
        R(c, FX - 10, by, 7, 2, '#e8b62c'); R(c, FX + 3, by, 7, 2, '#e8b62c');
        R(c, FX - 10, by, 7, 1, '#fff098'); R(c, FX + 3, by, 7, 1, '#fff098');
      }
      // hihansuiden kultareunus
      for (const s of [-1, 1]) {
        const ax = s < 0 ? FX - 26 - wd : FX + 19 + wd;
        R(c, ax, 99, 7, 3, '#e8b62c'); R(c, ax, 99, 7, 1, '#fff098'); R(c, ax, 101, 7, 1, '#9a7420');
      }
      // leveä valkoinen kärpännahkakaulus / olkaviitta mustine pilkkuineen
      for (let i = -26; i <= 26; i++) {
        const drop = Math.round(11 - (i * i) / 140);
        const y0 = 66 + (Math.abs(i) > 20 ? 2 : 0);
        R(c, FX + i, y0, 1, drop, Math.abs(i) > 22 ? '#cfc4b0' : '#f6f0e4');
        R(c, FX + i, y0, 1, 1, '#ffffff');
        R(c, FX + i, y0 + drop - 1, 1, 1, '#b8ac98');
      }
      for (const px of [-21, -15, -9, -3, 3, 9, 15, 21]) {
        const py = 69 + (Math.abs(px) % 2 ? 2 : 0);
        R(c, FX + px, py, 1, 2, P.k1);
        if (Math.abs(px) < 16) R(c, FX + px + 1, py + 1, 1, 1, '#4a4240');
      }
      // kultaiset olkaketjut (kuninkaallinen kääty) rinnalla
      for (let i = -18; i <= 18; i++) {
        const cy = Math.round(74 + 14 * (1 - (i / 18) * (i / 18)));
        const hi = (Math.abs(i) % 3 === 0);
        R(c, FX + i, cy, 1, 2, hi ? '#fff098' : '#e8b62c');
        R(c, FX + i, cy + 2, 1, 1, '#9a7420');
      }
      // olkasoljet + rinnan suuri rubiinisolki
      for (const sx of [FX - 19, FX + 15]) {
        R(c, sx, 71, 4, 4, '#e8b62c'); R(c, sx, 71, 4, 1, '#fff098'); R(c, sx + 1, 72, 2, 2, '#9a7420');
      }
      R(c, FX - 4, 71, 8, 6, '#e8b62c'); R(c, FX - 4, 71, 8, 1, '#fff098'); R(c, FX - 4, 76, 8, 1, '#9a7420');
      R(c, FX - 2, 72, 4, 4, '#d92638'); R(c, FX - 2, 72, 2, 2, '#ff7a88'); R(c, FX - 2, 72, 1, 1, '#ffe0e4');
      // kuninkaallinen vyö kultasoljella
      R(c, FX - 20 - wd, 97, 40 + wd * 2, 4, '#3a0c1c'); R(c, FX - 20 - wd, 97, 40 + wd * 2, 1, '#e8b62c');
      R(c, FX - 3, 96, 6, 6, '#e8b62c'); R(c, FX - 3, 96, 6, 1, '#fff098'); R(c, FX - 1, 98, 2, 2, '#d92638');
    } else if (st === 'royalGuard') {
      // kiiltävä teräshaarniska kultareunuksin
      const M = [P.m0, P.m1, P.m2, P.m3, P.m4];
      for (let y = 70; y < 113; y++) {
        const hw = 18 + wd - (y > 96 ? 1 : 0);
        R(c, FX - hw, y, hw * 2, 1, M[3]);
        R(c, FX - hw, y, 4, 1, M[1]);
        R(c, FX + hw - 5, y, 3, 1, M[4]);
        R(c, FX + hw - 2, y, 2, 1, M[1]);
      }
      // kaulapanssari (gorget) kultareunuksella
      R(c, FX - 8, 63, 16, 8, M[2]); R(c, FX - 8, 63, 16, 2, M[4]); R(c, FX - 8, 70, 16, 1, '#e8b62c');
      // olkapanssarit kultareunuksin
      for (const s of [-1, 1]) {
        const px = s < 0 ? FX - 28 - wd : FX + 16 + wd;
        R(c, px, 68, 13, 10, M[3]); R(c, px, 68, 13, 2, M[4]); R(c, px, 72, 13, 1, M[2]);
        R(c, px, 76, 13, 2, '#e8b62c'); R(c, px, 76, 13, 1, '#fff098'); R(c, px, 78, 13, 1, M[0]);
      }
      // punainen kuninkaallinen tabardi kultareunuksin ja kultaristillä
      R(c, FX - 13, 72, 26, 41, '#a81828');
      R(c, FX - 13, 72, 3, 41, '#6e0c18'); R(c, FX + 10, 72, 3, 41, '#cc283a');
      R(c, FX - 13, 72, 1, 41, '#e8b62c'); R(c, FX + 12, 72, 1, 41, '#e8b62c');
      // kultainen risti rinnassa
      R(c, FX - 2, 77, 4, 17, '#e8b62c'); R(c, FX - 2, 77, 1, 17, '#fff098'); R(c, FX + 1, 77, 1, 17, '#9a7420');
      R(c, FX - 8, 82, 16, 4, '#e8b62c'); R(c, FX - 8, 82, 16, 1, '#fff098'); R(c, FX - 8, 85, 16, 1, '#9a7420');
      // vyö kultasoljella
      R(c, FX - 19 - wd, 97, 38 + wd * 2, 3, P.leatherD);
      R(c, FX - 3, 96, 6, 5, '#e8b62c'); R(c, FX - 3, 96, 6, 1, '#fff098'); R(c, FX - 1, 98, 2, 1, P.leatherD);
    } else if (st === 'courier') {
      // vihreä/ruskea matkatakki, nahkakaulus, vyö ja postilaukku hihnalla rinnan yli
      // vaalea paita V-aukossa ja ruskea nahkakaulus/käänne
      R(c, FX - 5, 69, 10, 7, P.cream); R(c, FX - 4, 70, 8, 5, '#d8ceb8');
      R(c, FX - 12, 68, 7, 6, C2[1]); R(c, FX + 5, 68, 7, 6, C2[1]);
      R(c, FX - 12, 68, 7, 1, C2[2]); R(c, FX + 5, 68, 7, 1, C2[2]);
      R(c, FX - 7, 73, 4, 5, C2[0]); R(c, FX + 3, 73, 4, 5, C2[0]);
      // takin etulista ja messinkinapit
      R(c, FX - 1, 76, 2, 37, C1[0]);
      for (let k = 0; k < 4; k++) R(c, FX + 2, 79 + k * 7, 2, 2, P.gold);
      // vyö messinkisoljella
      R(c, FX - 20 - wd, 97, 40 + wd * 2, 3, P.leatherD);
      R(c, FX - 20 - wd, 97, 40 + wd * 2, 1, P.leather);
      R(c, FX - 2, 96, 4, 5, P.gold); R(c, FX - 1, 98, 2, 1, P.leatherD);
      // nahkainen vinohihna rinnan yli (vasen olkapää → oikea lanne)
      for (let i = 0; i < 30; i++) {
        const sx = FX - 15 + Math.round(i * 0.92);
        const sy = 70 + i;
        R(c, sx, sy, 4, 2, P.leatherD);
        R(c, sx + 1, sy, 2, 1, '#8a5a3a');
      }
      // messinkisolki rintahihnassa
      R(c, FX - 4, 81, 4, 4, P.gold); R(c, FX - 3, 82, 2, 2, P.leatherD);
      // nahkainen postilaukku oikealla lanteella + sinetöity kirjerulla
      R(c, FX + 5, 96, 15, 14, P.leather);
      R(c, FX + 5, 96, 15, 7, '#7d4c2e');
      R(c, FX + 5, 96, 15, 1, '#9c6640');
      R(c, FX + 5, 102, 15, 2, P.leatherD);
      R(c, FX + 18, 96, 2, 14, P.leatherD);
      R(c, FX + 11, 101, 3, 3, P.gold); R(c, FX + 11, 101, 2, 1, '#fff098');
      // pergamenttikirje pilkistää laukun reunasta
      R(c, FX + 7, 92, 6, 4, P.cream); R(c, FX + 7, 92, 6, 1, '#ffffff');
      R(c, FX + 9, 94, 2, 2, '#c0303a');
    } else if (st === 'joustKnight') {
      // kiiltävä hopeoitu levyhaarniska sinikultaisin yksityiskohdin
      const S0 = P.m1, S1 = P.m2, S2 = P.m3, S3 = P.m4, S4 = '#f4f8fc';
      for (let y = 70; y < 100; y++) {
        const hw = 18 + wd - (y > 92 ? 1 : 0);
        R(c, FX - hw, y, hw * 2, 1, S2);
        R(c, FX - hw, y, 4, 1, S0);
        R(c, FX - hw + 4, y, 4, 1, S1);
        R(c, FX + 2, y, 6, 1, S3);
        R(c, FX + 4, y, 2, 1, S4);
        R(c, FX + hw - 3, y, 3, 1, S0);
      }
      // pystysuora rintaharjanne
      R(c, FX - 1, 72, 2, 25, S4); R(c, FX + 1, 72, 1, 25, S1);
      // hopeoitu kaulapanssari (gorget) kultareunuksella
      R(c, FX - 8, 63, 16, 8, S2); R(c, FX - 8, 63, 16, 2, S4); R(c, FX - 8, 70, 16, 1, '#e8b62c');
      // suuret turnajaisolkapanssarit kulta- ja sinireunuksin
      for (const s of [-1, 1]) {
        const px = s < 0 ? FX - 29 - wd : FX + 16 + wd;
        R(c, px, 67, 14, 11, S3); R(c, px, 67, 14, 2, S4); R(c, px, 71, 14, 2, '#224488');
        R(c, px, 75, 14, 2, '#e8b62c'); R(c, px, 75, 14, 1, '#fff098'); R(c, px, 77, 14, 1, S0);
      }
      // sinikultainen turnajaisvyö ja vaakunakilpi rinnassa
      const sx0 = FX - 7, sy0 = 75;
      for (let j = 0; j < 15; j++) {
        const hw = j < 9 ? 7 : 7 - Math.ceil((j - 8) * 1.15);
        if (hw <= 0) continue;
        for (let i = -hw; i < hw; i++) {
          const v = j;
          const isGold = Math.abs(v - (10 - Math.abs(i + 0.5))) < 2;
          R(c, FX + i, sy0 + j, 1, 1, isGold ? '#e8b62c' : '#224488');
        }
        R(c, FX - hw - 1, sy0 + j, 1, 1, '#e8b62c'); R(c, FX + hw, sy0 + j, 1, 1, '#9a7420');
      }
      R(c, sx0 - 1, sy0 - 1, 16, 1, '#fff098');
      // vyö + sinikultainen helma
      R(c, FX - 19 - wd, 97, 38 + wd * 2, 3, '#1a2c56');
      R(c, FX - 19 - wd, 97, 38 + wd * 2, 1, '#e8b62c');
      R(c, FX - 3, 96, 6, 5, '#e8b62c'); R(c, FX - 3, 96, 6, 1, '#fff098'); R(c, FX - 1, 98, 2, 1, '#224488');
      for (let y = 100; y < 113; y++) {
        R(c, FX - 18 - wd, y, 36 + wd * 2, 1, (y % 4 === 0) ? '#183066' : '#224488');
        R(c, FX - 18 - wd, y, 2, 1, '#e8b62c'); R(c, FX + 16 + wd, y, 2, 1, '#e8b62c');
      }
    } else if (st === 'abbot') {
      // tummanruskea luostarikaapu, laskettu huppu/kaulus, köysivyö ja kultainen risti
      // kaavun pystylaskokset
      R(c, FX - 10, 76, 2, 37, C1[0]); R(c, FX + 8, 76, 2, 37, C1[0]);
      R(c, FX - 1, 76, 2, 37, C1[0]);
      // laskettu huppu / munkkikaulus olkapäillä
      for (let i = -21; i <= 21; i++) {
        const drop = Math.round(10 - (i * i) / 95);
        const y0 = 66 + (Math.abs(i) > 15 ? 2 : 0);
        R(c, FX + i, y0, 1, drop, Math.abs(i) > 17 ? C1[0] : C2[1]);
        R(c, FX + i, y0, 1, 1, C2[2]);
        R(c, FX + i, y0 + drop - 1, 1, 1, C1[0]);
      }
      R(c, FX - 8, 66, 16, 3, C1[0]); // hupun varjo kaulalla
      // kultainen ketju ja risti rinnassa
      for (let i = 0; i < 8; i++) {
        R(c, FX - 8 + i, 70 + Math.round(i * 1.15), 1, 1, '#e8b62c');
        R(c, FX + 8 - i, 70 + Math.round(i * 1.15), 1, 1, '#e8b62c');
      }
      R(c, FX - 1, 79, 3, 14, '#e8b62c'); R(c, FX - 1, 79, 1, 14, '#fff098'); R(c, FX + 1, 79, 1, 14, '#9a7420');
      R(c, FX - 5, 83, 11, 3, '#e8b62c'); R(c, FX - 5, 83, 11, 1, '#fff098'); R(c, FX - 5, 85, 11, 1, '#9a7420');
      // luostariköysivyö solmuineen
      R(c, FX - 20 - wd, 97, 40 + wd * 2, 3, '#b8a074');
      for (let i = 0; i < 40 + wd * 2; i += 3) R(c, FX - 20 - wd + i, 98, 2, 1, '#856e48');
      R(c, FX - 8, 97, 4, 4, '#d0b88c'); R(c, FX - 7, 100, 2, 12, '#b8a074'); R(c, FX - 8, 105, 3, 2, '#856e48'); R(c, FX - 8, 110, 3, 2, '#856e48');
    } else if (st === 'marshal') {
      // tummansininen/karmiininpunainen hoviunivormu, kultaiset epoletit ja rintaketju
      // karmiininpunainen rintapaneeli / kaulus
      R(c, FX - 8, 65, 16, 6, C2[1]); R(c, FX - 8, 65, 16, 1, '#e8b62c'); R(c, FX - 8, 70, 16, 1, '#9a7420');
      // karmiininpunaiset käänteet + kaksiriviset kultanapit
      R(c, FX - 6, 72, 12, 26, C2[1]); R(c, FX - 6, 72, 2, 26, C2[0]); R(c, FX + 4, 72, 2, 26, C2[2]);
      R(c, FX - 1, 72, 2, 40, C1[0]);
      for (let k = 0; k < 4; k++) {
        const by = 75 + k * 6;
        R(c, FX - 9, by, 3, 2, '#e8b62c'); R(c, FX - 9, by, 2, 1, '#fff098');
        R(c, FX + 6, by, 3, 2, '#e8b62c'); R(c, FX + 6, by, 2, 1, '#fff098');
      }
      // kultaiset epoletit molemmilla olkapäillä + hapsut
      for (const s of [-1, 1]) {
        const ex = s < 0 ? FX - 28 - wd : FX + 17 + wd;
        R(c, ex, 68, 12, 5, '#e8b62c'); R(c, ex, 68, 12, 2, '#fff098'); R(c, ex, 72, 12, 1, '#9a7420');
        for (let i = 0; i < 12; i += 2) R(c, ex + i, 73, 1, 3, i % 4 === 0 ? '#fff098' : '#e8b62c');
      }
      // kultainen rintaketju (virka-arvon kääty) ja kunniamerkki
      for (let i = -16; i <= 16; i++) {
        const cy = Math.round(74 + 12 * (1 - (i / 16) * (i / 16)));
        R(c, FX + i, cy, 1, 2, (Math.abs(i) % 3 === 0) ? '#fff098' : '#e8b62c');
        R(c, FX + i, cy + 2, 1, 1, '#9a7420');
      }
      R(c, FX - 3, 84, 6, 6, '#e8b62c'); R(c, FX - 3, 84, 6, 1, '#fff098');
      R(c, FX - 1, 86, 2, 2, '#d92638'); R(c, FX - 1, 86, 1, 1, '#ff9aa4');
      // vyö kultasoljella ja punakultainen vyönauha
      R(c, FX - 20 - wd, 97, 40 + wd * 2, 4, P.k2); R(c, FX - 20 - wd, 97, 40 + wd * 2, 1, '#e8b62c');
      R(c, FX - 3, 96, 6, 6, '#e8b62c'); R(c, FX - 3, 96, 6, 1, '#fff098'); R(c, FX - 1, 98, 2, 2, C2[1]);
      // takin helman kultareunus
      R(c, FX - 19 - wd, 110, 38 + wd * 2, 2, '#e8b62c');
    }
  }

  const HEAD_TOP = [8, 5, 4, 3, 2, 2, 1, 1, 1];
  const HEAD_BOT = [0, 0, 1, 1, 2, 3, 4, 6, 9];
  const headInset = (j) => (j < HEAD_TOP.length ? HEAD_TOP[j] : (j >= HH - HEAD_BOT.length ? HEAD_BOT[j - (HH - HEAD_BOT.length)] : 0));

  function drawHead(c, L, mood) {
    let sk = SKINS[L.skin % SKINS.length];
    if (mood === 'angry') sk = sk.map((s) => mix(s, '#d23a2a', 0.2));
    const H = sh3(L.hairColor);
    const C1 = sh3(L.cloth);
    const cx = HX + 16;
    const hood = L.hat === 'hood';
    // korvat
    R(c, HX - 3, HY + 15, 4, 8, sk[1]); R(c, HX - 2, HY + 17, 2, 4, sk[0]);
    R(c, HX + HW - 1, HY + 15, 4, 8, sk[1]); R(c, HX + HW, HY + 17, 2, 4, sk[0]);
    // kasvot
    for (let j = 0; j < HH; j++) {
      const ins = headInset(j);
      R(c, HX + ins, HY + j, HW - ins * 2, 1, sk[1]);
      R(c, HX + ins, HY + j, j > 8 ? 3 : 2, 1, sk[0]);
      R(c, HX + HW - ins - 2, HY + j, 1, 1, sk[2]);
    }
    R(c, HX + 6, HY + HH - 1, HW - 12, 1, sk[0]);
    R(c, HX + 24, HY + 9, 3, 6, sk[2]); // poskipään valo
    // posket
    const blush = mood === 'angry' ? '#c0392b' : '#d0605a';
    if (L.cheeks || mood === 'happy' || mood === 'angry') {
      const a = mood === 'angry' ? 0.55 : 0.3;
      R(c, HX + 4, HY + 22, 4, 2, mix(sk[1], blush, a)); R(c, HX + 24, HY + 22, 4, 2, mix(sk[1], blush, a));
    }
    if (mood === 'angry') {
      dither(c, HX + 6, HY + 6, HW - 12, 6, mix(sk[1], '#c0392b', 0.4), 0.4);
    }
    // parta (ennen suuta)
    if (L.beard === 'stubble') dither(c, HX + 4, HY + 23, HW - 8, 10, H[0], 0.3);
    if (L.beard === 'full') {
      for (let j = 22; j < HH + 5; j++) {
        const ins = j < HH ? headInset(j) : 9 + (j - HH) * 3;
        const w = HW - ins * 2;
        if (w <= 0) continue;
        R(c, HX + ins, HY + j, w, 1, H[1]);
        R(c, HX + ins, HY + j, 2, 1, H[0]);
        if (j % 3 === 0) R(c, HX + ins + 5 + (j % 5), HY + j, 2, 1, H[2]);
      }
      R(c, cx - 5, HY + 25, 10, 2, H[1]);
      R(c, cx - 4, HY + 27, 8, 2, mix(sk[1], H[0], 0.3)); // suun ympärys
    }
    if (L.beard === 'mustache' || L.beard === 'goatee') {
      R(c, cx - 5, HY + 25, 10, 2, H[1]); R(c, cx - 5, HY + 25, 3, 1, H[0]);
      if (L.beard === 'mustache') { R(c, cx - 6, HY + 26, 2, 3, H[1]); R(c, cx + 4, HY + 26, 2, 3, H[1]); }
      else { R(c, cx - 2, HY + 29, 5, 6, H[1]); R(c, cx - 2, HY + 29, 1, 6, H[0]); }
    }
    if (L.beard === 'royal') {
      // kuninkaan hopeanharmaa majesteettinen parta
      const R0 = '#8b857e', R1 = '#cdc6bc', R2 = '#eeebe4';
      for (let j = 21; j < HH + 10; j++) {
        const ins = j < HH ? Math.max(0, headInset(j) - 1) : 5 + Math.floor((j - HH) * 1.15);
        const w = HW - ins * 2;
        if (w <= 0) continue;
        R(c, HX + ins, HY + j, w, 1, R1);
        R(c, HX + ins, HY + j, 3, 1, R0);
        R(c, HX + ins + w - 2, HY + j, 2, 1, R0);
        if (w > 10) {
          R(c, cx - 4, HY + j, 2, 1, R2);
          R(c, cx + 2, HY + j, 2, 1, R2);
        } else if (w > 4) {
          R(c, cx - 1, HY + j, 2, 1, R2);
        }
      }
      // arvokkaat viikset suun yläpuolella (jättää suun selkeästi näkyviin ilmeille)
      R(c, cx - 7, HY + 24, 14, 2, R1); R(c, cx - 6, HY + 24, 12, 1, R2);
      R(c, cx - 8, HY + 25, 3, 3, R1); R(c, cx + 5, HY + 25, 3, 3, R1);
      R(c, cx - 8, HY + 27, 2, 1, R0); R(c, cx + 6, HY + 27, 2, 1, R0);
      R(c, cx - 4, HY + 26, 8, 3, mix(sk[1], R0, 0.25));
    }
    if (L.beard === 'marshal') {
      // hovimarsalkan siististi leikattu hopeanharmaa leukaparta ja arvokkaat viikset
      const R0 = '#827e78', R1 = '#c4c0b8', R2 = '#eceae4';
      for (let j = 23; j < HH + 3; j++) {
        const ins = j < HH ? headInset(j) : 9 + (j - HH) * 3;
        const w = HW - ins * 2;
        if (w <= 0) continue;
        R(c, HX + ins, HY + j, w, 1, R1);
        R(c, HX + ins, HY + j, 2, 1, R0);
        R(c, HX + ins + w - 2, HY + j, 2, 1, R0);
        if (j >= HH - 3 && w > 6) R(c, cx - 2, HY + j, 4, 1, R2);
      }
      // siistit hopeaviikset
      R(c, cx - 7, HY + 24, 14, 2, R1); R(c, cx - 6, HY + 24, 12, 1, R2);
      R(c, cx - 8, HY + 25, 2, 2, R0); R(c, cx + 6, HY + 25, 2, 2, R0);
      R(c, cx - 4, HY + 26, 8, 3, mix(sk[1], R0, 0.25));
    }
    // silmät
    for (const [ex, ey] of [EYE_L, EYE_R]) {
      R(c, ex, ey, 4, 4, '#f2ede2');
      R(c, ex, ey, 4, 1, P.k1);
      let px = ex + 1;
      if (mood === 'impatient') px = ex;
      if (mood === 'angry') px = ex + (ex === EYE_L[0] ? 2 : 0);
      R(c, px, ey + 1, 2, 3, L.eye);
      R(c, px, ey + 1, 1, 1, '#fffaf0');
      R(c, ex, ey + 4, 4, 1, sk[0]);
    }
    // kulmakarvat
    const bc = mul(L.hairColor, 0.75);
    const [lx, ly] = EYE_L, [rx] = EYE_R;
    if (mood === 'angry') {
      for (let i = 0; i < 5; i++) { R(c, lx - 1 + i, ly - 5 + Math.floor(i * 0.75), 1, 2, bc); R(c, rx + 4 - i, ly - 5 + Math.floor(i * 0.75), 1, 2, bc); }
    } else if (mood === 'happy') {
      R(c, lx - 1, ly - 4, 6, 1, bc); R(c, lx, ly - 5, 4, 1, bc);
      R(c, rx - 1, ly - 4, 6, 1, bc); R(c, rx, ly - 5, 4, 1, bc);
    } else if (mood === 'impatient') {
      R(c, lx - 1, ly - 5, 5, 2, bc); R(c, lx + 3, ly - 6, 2, 1, bc);
      R(c, rx - 1, ly - 3, 6, 2, bc);
    } else {
      R(c, lx - 1, ly - 4, 5, 2, bc); R(c, rx, ly - 4, 5, 2, bc);
    }
    // nenä
    const nx = cx - 1;
    if (L.nose === 'small') { R(c, nx, HY + 21, 2, 2, sk[0]); R(c, nx + 1, HY + 21, 1, 1, sk[2]); }
    else if (L.nose === 'long') { R(c, nx, HY + 17, 2, 6, sk[0]); R(c, nx + 1, HY + 17, 1, 4, sk[2]); R(c, nx - 1, HY + 22, 4, 1, sk[0]); }
    else if (L.nose === 'round') { R(c, nx - 1, HY + 19, 4, 4, sk[0]); R(c, nx, HY + 19, 2, 2, sk[2]); R(c, nx + 2, HY + 21, 1, 1, mix(sk[1], blush, 0.4)); }
    else { R(c, nx, HY + 17, 2, 5, sk[0]); R(c, nx - 1, HY + 21, 1, 2, sk[0]); R(c, nx + 1, HY + 17, 1, 3, sk[2]); }
    // suu
    const my = HY + 27, mc = '#5a2420';
    if (mood === 'happy') {
      R(c, cx - 4, my - 1, 1, 1, mc); R(c, cx + 3, my - 1, 1, 1, mc);
      R(c, cx - 3, my, 6, 2, mc); R(c, cx - 2, my, 4, 1, '#f2ede2'); R(c, cx - 2, my + 2, 4, 1, mc);
      R(c, cx - 1, my + 1, 2, 1, '#b8504a');
    } else if (mood === 'angry') {
      R(c, cx - 3, my - 1, 6, 1, mc); R(c, cx - 3, my, 6, 1, '#e4dccb'); R(c, cx - 3, my + 1, 6, 1, mc);
      R(c, cx - 4, my + 1, 1, 2, mc); R(c, cx + 3, my + 1, 1, 2, mc);
    } else if (mood === 'impatient') {
      R(c, cx - 4, my, 2, 1, mc); R(c, cx - 2, my + 1, 2, 1, mc); R(c, cx, my, 2, 1, mc); R(c, cx + 2, my + 1, 1, 1, mc);
    } else {
      R(c, cx - 3, my, 6, 1, mc); R(c, cx - 2, my + 1, 4, 1, sk[0]);
    }
    // hiukset
    const coverTop = ['hood', 'kettle', 'nasal', 'straw', 'plume', 'beret', 'chaperon', 'coif', 'widebrim', 'royalHelm', 'courierHat', 'joustHelm', 'marshalCap'].includes(L.hat);
    if (!hood) {
      if (L.hair === 'bald') {
        R(c, HX + 18, HY + 2, 5, 1, sk[2]); R(c, HX + 20, HY + 3, 3, 1, sk[2]);
        R(c, HX - 1, HY + 11, 4, 8, H[1]); R(c, HX + HW - 3, HY + 11, 4, 8, H[1]); R(c, HX - 1, HY + 11, 1, 8, H[0]);
      } else if (L.hair === 'tonsure') {
        // luostarin apotin harmaa tonsuuri: paljas päälaki + siisti harmaa hiusseppele sivuilla ja ohimoilla
        R(c, HX + 15, HY + 2, 7, 2, sk[2]); R(c, HX + 17, HY + 4, 4, 1, sk[2]);
        R(c, HX - 2, HY + 8, 6, 11, H[1]); R(c, HX - 2, HY + 8, 2, 11, H[0]); R(c, HX + 2, HY + 9, 2, 4, H[2]);
        R(c, HX + HW - 4, HY + 8, 6, 11, H[1]); R(c, HX + HW, HY + 8, 2, 11, H[0]); R(c, HX + HW - 3, HY + 9, 2, 4, H[2]);
        // ohut hiusrengas otsan reunoilla (paljas keskeltä)
        R(c, HX + 2, HY + 6, 6, 3, H[1]); R(c, HX + HW - 8, HY + 6, 6, 3, H[1]);
        R(c, HX + 4, HY + 6, 4, 1, H[2]); R(c, HX + HW - 8, HY + 6, 4, 1, H[2]);
      } else {
        const depth = L.hair === 'bowl' ? 11 : 8;
        for (let i = -1; i <= HW; i++) {
          const ins = headInset(0);
          let bottom = HY + depth + Math.floor(hash(i, L.seed, 7) * 3) - (L.hair === 'bowl' ? 1 : 0);
          if (L.hair === 'bowl') bottom = HY + depth;
          let topY = HY - 2;
          const edge = Math.min(i + 1, HW - i);
          if (edge < ins + 1) topY = HY + (ins + 1 - edge);
          if (L.hair === 'curly') topY -= ((i >> 2) & 1) ? 2 : 0;
          if (i < 4 || i > HW - 5) bottom = HY + (L.hair === 'long' ? 30 : (L.hair === 'bowl' ? 18 : 15));
          R(c, HX + i, topY, 1, bottom - topY, ((i + 1) % 9 === 0) ? H[0] : H[1]);
          if (i < 6) R(c, HX + i, topY, 1, bottom - topY, H[0]);
          else if (i > 16 && i < 24) R(c, HX + i, topY + 1, 1, 2, H[2]);
        }
        if (L.hair === 'tied') { R(c, HX - 5, HY + 6, 6, 9, H[1]); R(c, HX - 5, HY + 6, 2, 9, H[0]); R(c, HX - 1, HY + 8, 2, 3, C1[1]); }
        if (L.hair === 'curly') for (let k = 0; k < 6; k++) R(c, HX + 3 + k * 5, HY + 8 + (k % 2), 3, 2, H[0]);
      }
    }
    // päähineet
    const hat = L.hat;
    if (hat === 'hood') {
      for (let j = -4; j < 42; j++) {
        const ins = j < 0 ? 6 + Math.abs(j) : (j >= HH ? 0 : Math.max(0, headInset(j) - 3));
        const x0 = HX - 5 + ins, x1 = HX + HW + 5 - ins;
        if (j < 7 || j >= HH) R(c, x0, HY + j, x1 - x0, 1, C1[1]);
        else { R(c, x0, HY + j, 8, 1, C1[1]); R(c, x1 - 8, HY + j, 8, 1, C1[1]); R(c, x1 - 3, HY + j, 3, 1, C1[0]); }
        R(c, x0, HY + j, 3, 1, C1[0]);
      }
      for (let i = 4; i < HW - 4; i++) R(c, HX + i, HY + 6, 1, 2, C1[0]);
    } else if (hat === 'coif') {
      for (let j = -2; j < 12; j++) { const ins = j < 0 ? 6 : Math.max(0, headInset(j) - 1); R(c, HX - 1 + ins, HY + j, HW + 2 - ins * 2, 1, '#d8ceb8'); }
      R(c, HX - 1, HY + 10, HW + 2, 2, '#b3a88f'); R(c, HX - 2, HY + 12, 3, 14, '#d8ceb8'); R(c, HX + HW - 1, HY + 12, 3, 14, '#d8ceb8');
    } else if (hat === 'straw') {
      const S1 = '#d8b860', S0 = '#9a7a30', S2 = '#f0d888';
      for (let j = 0; j < 12; j++) { const w = 20 + Math.min(j, 3) * 2; R(c, cx - w / 2, HY - 9 + j, w, 1, j < 2 ? S2 : S1); R(c, cx - w / 2, HY - 9 + j, 2, 1, S0); }
      R(c, cx - 13, HY - 1, 26, 3, C1[1]);
      for (let j = 0; j < 5; j++) { const w = 54 - j * 2 + (j === 0 ? -6 : 0); R(c, cx - w / 2, HY + 2 + j, w, 1, j === 0 ? S2 : (j === 4 ? S0 : S1)); }
      for (let i = 0; i < 9; i++) R(c, cx - 24 + i * 6, HY + 3 + (i % 2), 3, 1, S0);
      R(c, cx + 22, HY + 6, 2, 3, S1); R(c, cx - 26, HY + 5, 2, 2, S1);
    } else if (hat === 'beret') {
      for (let j = 0; j < 11; j++) {
        const w = j < 3 ? 24 + j * 6 : 40 - Math.max(0, j - 7) * 3;
        const x0 = cx - 18 + (j < 3 ? 6 - j * 2 : 0) + 2;
        R(c, x0, HY - 6 + j, w, 1, C1[1]); R(c, x0, HY - 6 + j, 3, 1, C1[0]); R(c, x0 + w - 4, HY - 6 + j, 2, 1, C1[2]);
      }
      R(c, cx - 15, HY + 4, 34, 2, C1[0]); R(c, cx, HY - 8, 2, 2, C1[0]);
    } else if (hat === 'chaperon') {
      for (let j = 0; j < 9; j++) { const ins = j < 3 ? 3 - j : 0; R(c, HX - 3 + ins * 2, HY - 3 + j, HW + 6 - ins * 4, 1, (j % 3 === 0) ? C1[0] : C1[1]); }
      for (let j = 0; j < 30; j++) R(c, HX + HW + 1 + Math.floor(Math.sin(j * 0.15) * 2), HY + 4 + j, 4, 1, j % 6 === 0 ? C1[0] : C1[1]);
    } else if (hat === 'kettle' || hat === 'nasal') {
      const M = [P.m0, P.m1, P.m2, P.m3, P.m4];
      for (let j = 0; j < 16; j++) {
        const ins = hat === 'nasal' ? Math.max(0, Math.round((7 - j) * 1.7)) : Math.max(0, 6 - j * 2);
        const w = HW + 2 - ins * 2;
        if (w <= 0) continue;
        R(c, HX - 1 + ins, HY - 6 + j, w, 1, M[2]);
        R(c, HX - 1 + ins, HY - 6 + j, 4, 1, M[1]);
        R(c, HX - 1 + ins + Math.floor(w * 0.6), HY - 6 + j, 3, 1, M[3]);
      }
      if (hat === 'kettle') {
        R(c, HX - 7, HY + 8, HW + 14, 3, M[2]); R(c, HX - 7, HY + 8, HW + 14, 1, M[4]); R(c, HX - 7, HY + 10, HW + 14, 1, M[0]);
      } else {
        R(c, HX - 1, HY + 8, HW + 2, 3, M[1]); R(c, HX - 1, HY + 8, HW + 2, 1, M[3]);
        R(c, cx - 2, HY + 11, 3, 11, M[2]); R(c, cx - 2, HY + 11, 1, 11, M[3]); R(c, cx, HY + 11, 1, 11, M[0]);
        for (let i = 0; i < 5; i++) R(c, HX + 2 + i * 7, HY + 9, 1, 1, M[4]);
      }
    } else if (hat === 'widebrim') {
      // leveälierinen huopahattu: painunut kupu, huivinvärinen nauha, lieri reunoilta alas
      const HC = sh3(L.hatColor || '#4a3a2a');
      dither(c, HX + 2, HY + 5, HW - 4, 3, sk[0], 0.5);
      for (let j = 0; j < 11; j++) {
        const w = 22 + Math.min(j, 3) * 2, x0 = cx - Math.floor(w / 2);
        R(c, x0, HY - 10 + j, w, 1, j < 1 ? HC[2] : HC[1]);
        R(c, x0, HY - 10 + j, 3, 1, HC[0]); R(c, x0 + w - 5, HY - 10 + j, 3, 1, HC[2]);
      }
      R(c, cx - 4, HY - 10, 8, 1, HC[0]); R(c, cx - 3, HY - 9, 6, 1, HC[0]);
      const band = L.scarf || P.wine;
      R(c, cx - 14, HY - 2, 28, 3, band); R(c, cx - 14, HY - 2, 28, 1, mix(band, '#ffffff', 0.25));
      for (let j = 0; j < 4; j++) { const w = 62 - j * 2; R(c, cx - w / 2, HY + 1 + j, w, 1, j === 0 ? HC[2] : (j === 3 ? HC[0] : HC[1])); }
      R(c, cx - 31, HY + 4, 4, 2, HC[1]); R(c, cx + 27, HY + 4, 4, 2, HC[1]);
      R(c, cx - 31, HY + 5, 4, 1, HC[0]); R(c, cx + 27, HY + 5, 4, 1, HC[0]);
      if (L.feather) {
        const pts = [[-12, -3], [-14, -6], [-16, -9], [-18, -11], [-21, -12], [-24, -12]];
        pts.forEach(([u, v], i) => { R(c, cx + u, HY + v, 3, 2, L.plume); if (i % 2) R(c, cx + u, HY + v + 2, 2, 1, mix(L.plume, '#000', 0.3)); });
      }
    } else if (hat === 'circlet') {
      R(c, HX + 1, HY + 5, HW - 2, 2, P.gold); R(c, HX + 1, HY + 6, HW - 2, 1, P.goldD);
      R(c, cx - 2, HY + 3, 4, 4, P.goldD); R(c, cx - 1, HY + 4, 2, 2, L.jewel);
    } else if (hat === 'kingBand') {
      // kuninkaan kapea kultainen otsapanta (ei vielä uutta kruunua!)
      R(c, HX + 1, HY + 4, HW - 2, 1, '#fff098');
      R(c, HX + 1, HY + 5, HW - 2, 1, '#e8b62c');
      R(c, HX + 1, HY + 6, HW - 2, 1, '#9a7420');
      for (let i = 4; i < HW - 4; i += 6) R(c, HX + i, HY + 5, 1, 1, '#fff098');
      R(c, cx - 2, HY + 3, 4, 4, '#9a7420'); R(c, cx - 2, HY + 3, 4, 1, '#fff098');
      R(c, cx - 1, HY + 4, 2, 2, '#d92638'); R(c, cx - 1, HY + 4, 1, 1, '#ff9aa4');
    } else if (hat === 'royalHelm') {
      // kuninkaallisen vartijan kiiltävä teräskypärä kultareunuksin ja korkealla punaisella töyhdöllä
      const M = [P.m0, P.m1, P.m2, P.m3, P.m4];
      // korkea punainen töyhtö (kypärän yläpuolella)
      const pDir = L.side === 'left' ? 1 : -1;
      for (let s = 0; s <= 18; s++) {
        const f = s / 18;
        const px = Math.round(cx + pDir * (f * 7 + Math.sin(f * 2.4) * 2));
        const py = Math.round(HY - 10 - Math.sin(f * 2.1) * 14 - (1 - f) * 2);
        const r = Math.max(2, Math.round(4.4 - f * 2.2));
        R(c, px - r, py - r + 1, r * 2 + 1, r * 2 - 1, '#b81c2e');
        R(c, px - r, py - r + 1, r * 2, 2, '#e83848');
        if (s < 10) R(c, px - r + 1, py - r + 1, Math.max(1, r), 1, '#ff7a84');
        R(c, px - r + 1, py + r - 2, r * 2 - 1, 2, '#6e0e1c');
      }
      // kultainen töyhdön pidike
      R(c, cx - 2, HY - 10, 4, 4, '#e8b62c'); R(c, cx - 2, HY - 10, 4, 1, '#fff098'); R(c, cx + 1, HY - 10, 1, 4, '#9a7420');
      // kiiltävä kypärän kupu
      for (let j = 0; j < 19; j++) {
        const ins = j < 7 ? Math.max(0, Math.round((7 - j) * 1.45)) : 0;
        const w = HW + 2 - ins * 2;
        if (w <= 0) continue;
        R(c, HX - 1 + ins, HY - 7 + j, w, 1, M[3]);
        R(c, HX - 1 + ins, HY - 7 + j, 4, 1, M[1]);
        R(c, HX - 1 + ins + Math.floor(w * 0.58), HY - 7 + j, 4, 1, M[4]);
        R(c, HX - 1 + ins + w - 2, HY - 7 + j, 2, 1, M[1]);
      }
      // pystysuora kultaharjanne ja kultainen otsavanne
      R(c, cx - 1, HY - 7, 2, 17, '#e8b62c'); R(c, cx - 1, HY - 7, 1, 17, '#fff098');
      R(c, HX - 2, HY + 9, HW + 4, 3, '#e8b62c'); R(c, HX - 2, HY + 9, HW + 4, 1, '#fff098'); R(c, HX - 2, HY + 11, HW + 4, 1, '#9a7420');
      // poskisuojat ja leuan reuna (silmät jäävät näkyviin)
      R(c, HX - 2, HY + 12, 7, 21, M[2]); R(c, HX - 2, HY + 12, 2, 21, M[1]); R(c, HX + 4, HY + 12, 1, 21, '#e8b62c');
      R(c, HX + HW - 5, HY + 12, 7, 21, M[3]); R(c, HX + HW, HY + 12, 2, 21, M[1]); R(c, HX + HW - 5, HY + 12, 1, 21, '#e8b62c');
      R(c, HX + 4, HY + 31, HW - 8, 3, M[2]); R(c, HX + 4, HY + 31, HW - 8, 1, '#e8b62c');
    } else if (hat === 'plume') {
      for (let j = 0; j < 10; j++) { const w = 26 + Math.min(j, 2) * 2; R(c, cx - w / 2 - 1, HY - 8 + j, w, 1, C1[1]); R(c, cx - w / 2 - 1, HY - 8 + j, 3, 1, C1[0]); }
      R(c, cx - 15, HY - 1, 30, 2, L.cloth2);
      for (let j = 0; j < 4; j++) { const w = 46 - j * 2; R(c, cx - w / 2 - 1 - (j > 1 ? 1 : 0), HY + 1 + j, w, 1, j === 0 ? C1[2] : (j === 3 ? C1[0] : C1[1])); }
      // sulka
      const pts = [[10, -2], [12, -5], [13, -8], [15, -11], [17, -13], [20, -14], [23, -14], [25, -12], [26, -10]];
      pts.forEach(([u, v], i) => { R(c, cx + u, HY + v, 3, 2, L.plume); if (i % 2) R(c, cx + u + 1, HY + v + 2, 2, 1, mix(L.plume, '#000', 0.3)); });
      R(c, cx + 10, HY - 1, 1, 1, L.jewel);
    } else if (hat === 'courierHat') {
      // sanansaattajan reipas sulkahattu: kapea viisto vihreä/ruskea lakki, kultanauha ja vaalea sulka
      const HC = sh3('#264c30');
      for (let j = 0; j < 10; j++) {
        const w = 22 + Math.min(j, 4) * 3;
        const x0 = cx - Math.floor(w / 2) - 1;
        R(c, x0, HY - 7 + j, w, 1, j < 2 ? HC[2] : HC[1]);
        R(c, x0, HY - 7 + j, 3, 1, HC[0]);
        R(c, x0 + w - 4, HY - 7 + j, 2, 1, HC[2]);
      }
      // ruskea nahkanauha + kultasolki
      R(c, cx - 16, HY, 31, 3, P.leatherD); R(c, cx - 16, HY, 31, 1, P.leather);
      R(c, cx + 8, HY, 3, 3, P.gold); R(c, cx + 8, HY, 2, 1, '#fff098');
      // eteen/sivulle kaartuva kapea lieri
      for (let j = 0; j < 4; j++) {
        const w = 44 - j * 2;
        R(c, cx - Math.floor(w / 2) - 1, HY + 2 + j, w, 1, j === 0 ? HC[2] : (j === 3 ? HC[0] : HC[1]));
      }
      // reipas sulka nousee oikealle yläviistoon
      const pts = [[9, -1], [11, -4], [13, -7], [15, -10], [18, -12], [21, -13], [24, -12], [26, -10]];
      pts.forEach(([u, v], i) => {
        R(c, cx + u, HY + v, 3, 2, i < 5 ? '#f4e9d8' : '#e0b440');
        if (i % 2) R(c, cx + u + 1, HY + v + 2, 2, 1, '#b8a888');
      });
    } else if (hat === 'joustHelm') {
      // turnajaisritarin hopeoitu kypärä korkealla sinivalkoisella sulkatöyhdöllä
      const S0 = P.m1, S1 = P.m2, S2 = P.m3, S3 = P.m4, S4 = '#f4f8fc';
      // korkea sinivalkoinen sulkatöyhtö kypärän yllä
      for (let s = 0; s <= 20; s++) {
        const f = s / 20;
        const px = Math.round(cx - f * 10 - Math.sin(f * 2.3) * 2);
        const py = Math.round(HY - 10 - Math.sin(f * 2.2) * 16 - (1 - f) * 2);
        const r = Math.max(2, Math.round(4.6 - f * 2.2));
        const isWhite = (s % 4 < 2);
        R(c, px - r, py - r + 1, r * 2 + 1, r * 2 - 1, isWhite ? '#dce8f8' : '#2255aa');
        R(c, px - r, py - r + 1, r * 2, 2, isWhite ? '#ffffff' : '#4a88e0');
        R(c, px - r + 1, py + r - 2, r * 2 - 1, 2, isWhite ? '#9cb2d0' : '#142c66');
      }
      // kultainen töyhdön pidike
      R(c, cx - 2, HY - 10, 4, 4, '#e8b62c'); R(c, cx - 2, HY - 10, 4, 1, '#fff098'); R(c, cx + 1, HY - 10, 1, 4, '#9a7420');
      // kiiltävä hopeoitu kypärän kupu
      for (let j = 0; j < 19; j++) {
        const ins = j < 7 ? Math.max(0, Math.round((7 - j) * 1.45)) : 0;
        const w = HW + 2 - ins * 2;
        if (w <= 0) continue;
        R(c, HX - 1 + ins, HY - 7 + j, w, 1, S2);
        R(c, HX - 1 + ins, HY - 7 + j, 4, 1, S0);
        R(c, HX - 1 + ins + Math.floor(w * 0.52), HY - 7 + j, 5, 1, S3);
        R(c, HX - 1 + ins + Math.floor(w * 0.62), HY - 7 + j, 2, 1, S4);
        R(c, HX - 1 + ins + w - 2, HY - 7 + j, 2, 1, S0);
      }
      // kultaharjanne ja sinikultainen otsavanne
      R(c, cx - 1, HY - 7, 2, 16, '#e8b62c'); R(c, cx - 1, HY - 7, 1, 16, '#fff098');
      R(c, HX - 2, HY + 8, HW + 4, 4, '#224488');
      R(c, HX - 2, HY + 8, HW + 4, 1, '#fff098'); R(c, HX - 2, HY + 11, HW + 4, 1, '#e8b62c');
      // hopeoidut poskisuojat hengitysrei'illä ja leukasuoja (silmät näkyvissä)
      R(c, HX - 2, HY + 12, 7, 21, S2); R(c, HX - 2, HY + 12, 2, 21, S0); R(c, HX + 4, HY + 12, 1, 21, '#e8b62c');
      R(c, HX + HW - 5, HY + 12, 7, 21, S3); R(c, HX + HW, HY + 12, 2, 21, S0); R(c, HX + HW - 5, HY + 12, 1, 21, '#e8b62c');
      R(c, HX + 1, HY + 23, 1, 1, P.k1); R(c, HX + 1, HY + 26, 1, 1, P.k1);
      R(c, HX + HW - 2, HY + 23, 1, 1, P.k1); R(c, HX + HW - 2, HY + 26, 1, 1, P.k1);
      R(c, HX + 4, HY + 31, HW - 8, 3, S2); R(c, HX + 4, HY + 31, HW - 8, 1, '#e8b62c');
    } else if (hat === 'marshalCap') {
      // kuninkaan hovimarsalkan arvokas upseerilakki: tummansininen kupu, karmiininpunainen vanne, kultatunnus
      const UC = sh3('#1d2b4f');
      for (let j = 0; j < 10; j++) {
        const w = 36 - Math.abs(j - 2) * 1.2;
        const ww = Math.round(w);
        const x0 = cx - Math.floor(ww / 2);
        R(c, x0, HY - 8 + j, ww, 1, j < 2 ? UC[2] : UC[1]);
        R(c, x0, HY - 8 + j, 3, 1, UC[0]);
      }
      // kultapunos lakin yläreunassa
      R(c, cx - 16, HY - 8, 32, 1, '#e8b62c');
      // karmiininpunainen vanne kultareunuksin + kultainen kokardi
      R(c, HX - 1, HY + 1, HW + 2, 5, '#8e1b2c');
      R(c, HX - 1, HY + 1, HW + 2, 1, '#e8b62c'); R(c, HX - 1, HY + 5, HW + 2, 1, '#e8b62c');
      R(c, cx - 2, HY + 1, 4, 4, '#e8b62c'); R(c, cx - 2, HY + 1, 4, 1, '#fff098');
      R(c, cx - 1, HY + 2, 2, 2, '#d92638');
      // kiiltävä musta lippa
      R(c, HX - 2, HY + 6, HW + 4, 3, P.k1); R(c, HX, HY + 6, HW, 1, '#4a464a');
      R(c, HX - 1, HY + 8, HW + 2, 1, P.k0);
    }
    if (mood === 'angry') {
      // suonimerkki ohimolla
      const vx = HX + 25, vy = HY + 9;
      R(c, vx, vy, 1, 2, '#b02020'); R(c, vx + 3, vy, 1, 2, '#b02020'); R(c, vx, vy + 3, 1, 2, '#b02020'); R(c, vx + 3, vy + 3, 1, 2, '#b02020');
      R(c, vx + 1, vy + 2, 2, 1, '#b02020');
    }
    // leuan alle varjo
    R(c, HX + 9, HY + HH, HW - 18, 1, mix(sk[0], '#000', 0.3));
    return coverTop;
  }

  function drawLegs(c, L) {
    const st = L.style;
    let col = L.cloth2;
    if (st === 'farmer' || st === 'merchant' || st === 'noble') col = mul(L.cloth, 0.75);
    if (st === 'noble') col = '#2a2228';
    if (st === 'king') col = '#2c1026';
    if (st === 'courier') col = '#4a3a28';
    if (st === 'abbot') col = '#3b2418';
    if (st === 'marshal') col = '#16203c';
    const T = sh3(col);
    if (st === 'abbot') {
      // pitkä luostarikaavun helma
      R(c, FX - 14, 110, 28, 15, T[1]); R(c, FX - 14, 110, 4, 15, T[0]); R(c, FX + 11, 110, 3, 15, T[2]);
      R(c, FX - 1, 110, 2, 15, T[0]);
      for (const lx of [FX - 10, FX + 2]) { R(c, lx, 124, 9, 4, P.leatherD); R(c, lx, 124, 9, 1, P.leather); }
      return;
    }
    for (const lx of [FX - 11, FX + 2]) {
      if (st === 'knight' || st === 'royalGuard' || st === 'joustKnight') {
        R(c, lx, 110, 9, 15, (st === 'royalGuard' || st === 'joustKnight') ? P.m3 : P.m2);
        R(c, lx, 110, 2, 15, P.m1); R(c, lx + 6, 110, 2, 15, P.m4);
        R(c, lx, 116, 9, 2, (st === 'royalGuard' || st === 'joustKnight') ? '#e8b62c' : P.m3);
      } else {
        R(c, lx, 110, 9, 15, T[1]); R(c, lx, 110, 2, 15, T[0]);
        if (st === 'marshal') R(c, lx + 7, 110, 1, 15, '#e8b62c');
      }
      if (st === 'traveler' || st === 'courier') { R(c, lx - 1, 115, 11, 9, P.leather); R(c, lx - 1, 115, 11, 2, '#8a5a3a'); R(c, lx - 1, 117, 2, 7, P.leatherD); }
      const shoe = (st === 'knight' || st === 'royalGuard' || st === 'joustKnight') ? P.m1 : ((st === 'noble' || st === 'king' || st === 'marshal') ? P.k2 : P.leatherD);
      R(c, lx - 1, 124, 11, 4, shoe); R(c, lx - 1, 124, 11, 1, (st === 'king' || st === 'marshal') ? '#e8b62c' : mix(shoe, '#ffffff', 0.2));
    }
  }

  const custCache = new WeakMap();
  function custSprite(look, mood) {
    let e = custCache.get(look);
    if (!e) {
      const [lc, lctx] = mk(CW, CH);
      drawLegs(lctx, look);
      e = { legs: lc, moods: {} };
      custCache.set(look, e);
    }
    const mkKey = mood + '|' + (look.side || '');
    let m = e.moods[mkKey];
    if (!m) {
      const [cv, c] = mk(CW, CH);
      drawBody(c, look);
      drawHead(c, look, mood);
      let sk = SKINS[look.skin % SKINS.length];
      if (mood === 'angry') sk = sk.map((s) => mix(s, '#d23a2a', 0.2));
      m = e.moods[mkKey] = { cv, lid: sk[1], lidD: sk[0] };
    }
    return [e.legs, m];
  }

  function drawCustomer(ctx, x, y, look, mood = 'neutral', t = 0) {
    if (!look) return;
    if (!['neutral', 'happy', 'angry', 'impatient'].includes(mood)) mood = 'neutral';
    const seed = look.seed | 0;
    const [legs, m] = custSprite(look, mood);
    const ox = Math.round(x) - FX, oy = Math.round(y) - FY;
    const sp = mood === 'happy' ? 3.4 : (mood === 'angry' ? 3.0 : (look.style === 'king' ? 1.6 : 2.2));
    const b = Math.sin(t * sp + (seed % 97)) > 0.1 ? 1 : 0;           // hengitys 1 px
    let sx = 0;
    if (mood === 'angry') { const ph = (t + hash(seed, 93)) % 2.2; if (ph < 0.35) sx = (Math.floor(t * 30) & 1) ? 1 : -1; }
    ctx.drawImage(legs, ox, oy);
    ctx.drawImage(m.cv, ox + sx, oy - b);
    const hx = ox + sx, hy = oy - b;
    // räpäytys (deterministinen seedin ja t:n mukaan)
    const per = 2.6 + hash(seed, 91) * 2.6;
    const ph = (t + hash(seed, 92) * per) % per;
    const dbl = hash(seed, Math.floor((t + hash(seed, 92) * per) / per), 94) < 0.2;
    if (ph < 0.13 || (dbl && ph > 0.24 && ph < 0.34)) {
      for (const [ex, ey] of [EYE_L, EYE_R]) {
        R(ctx, hx + ex, hy + ey, 4, 3, m.lid);
        R(ctx, hx + ex, hy + ey + 3, 4, 1, P.k1);
      }
    }
    if (mood === 'impatient') {
      const f = ((t * 0.7 + hash(seed, 95)) % 1);
      const dx = hx + HX + HW - 3, dy = hy + HY + 6 + Math.floor(f * 12);
      R(ctx, dx + 1, dy, 1, 1, '#cfeaf4'); R(ctx, dx, dy + 1, 3, 2, '#8fc6dc'); R(ctx, dx + 1, dy + 3, 1, 1, '#5f97ad'); R(ctx, dx, dy + 1, 1, 1, '#ffffff');
    }
  }

  // ---------------------------------------------------------------- ESINEET (ruudukko → laatu/vauriot → väritys)
  // avaimet: 1..4 metalli tumma→vaalea, 5 terän kirkas reuna, 10..12 puu, 13..15 nahka, 20..21 ruoste
  function Grid(w, h) {
    const g = { w, h, a: new Uint8Array(w * h) };
    g.get = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? 0 : g.a[y * w + x];
    g.set = (x, y, k) => { if (x >= 0 && y >= 0 && x < w && y < h) g.a[y * w + x] = k; };
    g.fill = (x, y, ww, hh, k) => { for (let j = 0; j < hh; j++) for (let i = 0; i < ww; i++) g.set(x + i, y + j, k); };
    return g;
  }
  const isMetal = (k) => k >= 1 && k <= 5;
  // pallomainen varjostus pinnan normaalista (valo vasemmalta ylhäältä) → metalliavain 1..4
  const sphK = (nx, ny) => { const d = -nx * 0.55 - ny * 0.8; return d > 0.7 ? 4 : (d > 0.05 ? 3 : (d > -0.45 ? 2 : 1)); };

  const SPUR_LOOP = ['.44.', '4..4', '4..3', '3..3', '1..1', '.11.'];
  const SPUR_ROWEL = ['.....4.....', '.....4.....', '.4...3...4.', '..4..3..4..', '...43334...', '44333#33322',
    '...23332...', '..2..3..2..', '.2...3...2.', '.....2.....', '.....2.....'];
  const ITEM_SHAPES = {
    nails() {
      const g = Grid(24, 26);
      const nail = (x, y, len) => {
        g.fill(x - 2, y, 5, 1, 4); g.fill(x - 2, y + 1, 5, 1, 2);
        for (let j = 2; j < len; j++) {
          const tip = len - j;
          if (tip <= 3) { g.set(x, y + j, tip > 1 ? 3 : 2); if (tip > 2) g.set(x + 1, y + j, 2); }
          else { g.set(x, y + j, 4); g.set(x + 1, y + j, 2); }
        }
      };
      nail(5, 2, 21); nail(12, 5, 19); nail(19, 1, 22);
      return g;
    },
    horseshoe() {
      const g = Grid(30, 30);
      const cx = 14.5, cy = 13.5, ro = 13.6, ri = 7.6;
      for (let y = 0; y < 30; y++) for (let x = 0; x < 30; x++) {
        let dx = x - cx, dy = y - cy;
        if (dy > 0) { dx = dx * (1 + dy * 0.018); dy = 0; }
        const r = Math.sqrt(dx * dx + dy * dy);
        if (r > ro || r < ri || y > 28) continue;
        let k = 3;
        if (r > ro - 1.3) k = (dx + (y - cy) * 0.4 < 0) ? 4 : 1;
        else if (r < ri + 1.2) k = dx > 0 ? 4 : 2;
        else if (Math.abs(r - 10.6) < 0.55) k = 2;
        if (y >= 27) k = 1;
        g.set(x, y, k);
      }
      for (const th of [0.12, 0.52, 0.92, 1.3]) {
        for (const a of [Math.PI + th, -th]) g.set(Math.round(cx + Math.cos(a) * 10.6), Math.round(cy + Math.sin(a) * 10.6), 1);
      }
      g.set(Math.round(cx - 9.7), Math.round(cy + 6), 1); g.set(Math.round(cx + 9.7), Math.round(cy + 6), 1);
      return g;
    },
    axe() {
      const g = Grid(30, 36);
      for (let y = 4; y < 36; y++) { g.set(6, y, 12); g.set(7, y, 11); g.set(8, y, 10); }
      g.fill(5, 32, 5, 4, 11); g.fill(5, 32, 1, 4, 12); g.fill(9, 32, 1, 4, 10); g.fill(5, 35, 5, 1, 10);
      for (let y = 18; y < 31; y += 3) g.set(7, y, 10); // syyt
      // silmä
      g.fill(4, 2, 8, 9, 3); g.fill(4, 2, 8, 1, 4); g.fill(4, 2, 1, 9, 4); g.fill(11, 2, 1, 9, 2); g.fill(4, 10, 8, 1, 1);
      g.fill(3, 3, 1, 7, 2); g.set(7, 2, 1); g.set(7, 3, 10);
      // terä (parrakas)
      for (let x = 12; x < 28; x++) {
        const f = (x - 12) / 15;
        const top = 3 - Math.floor(f * 3.2);
        const bot = 9 + Math.floor(Math.pow(f, 1.5) * 11);
        for (let y = top; y <= bot; y++) {
          let k = 3;
          if (y === top) k = 4; else if (y === bot) k = 1; else if (y > bot - 2) k = 2;
          if (x >= 25) k = (y === bot) ? 4 : 5;
          else if (x === 24) k = 4;
          g.set(x, y, k);
        }
      }
      return g;
    },
    sword() {
      const g = Grid(66, 15);
      // nuppi
      g.fill(0, 5, 4, 5, 3); g.fill(0, 5, 4, 1, 4); g.fill(0, 9, 4, 1, 1); g.fill(1, 4, 2, 1, 3); g.fill(1, 10, 2, 1, 1);
      // kahva nahkakääreellä
      for (let x = 4; x < 16; x++) for (let y = 6; y <= 8; y++) g.set(x, y, y === 6 ? 15 : (((x + y) % 3 === 0) ? 13 : 14));
      // ristikko
      for (let y = 0; y < 15; y++) { const tip = y < 1 || y > 13; g.set(16, y, tip ? 3 : 4); g.set(17, y, 3); g.set(18, y, tip ? 1 : 2); }
      g.fill(15, 5, 1, 5, 2);
      // terä
      for (let x = 19; x < 66; x++) {
        const hw = x < 57 ? 2 : Math.round(2 * (65 - x) / 8);
        for (let y = 7 - hw; y <= 7 + hw; y++) {
          let k = 3;
          if (y === 7 - hw) k = 5; else if (y === 7 + hw) k = 2;
          else if (y === 7 && x > 20 && x < 50) k = 2;
          else if (y === 6) k = 4;
          if (hw === 0) k = 4;
          g.set(x, y, k);
        }
      }
      g.fill(19, 5, 2, 5, 3);
      return g;
    },

    // ---- laajennus 2: uudet esineet ----
    shovel() {
      const g = Grid(24, 36), cx = 11.5;
      // varren tynkä ja putki
      for (let y = 0; y < 8; y++) { g.set(10, y, 12); g.set(11, y, 11); g.set(12, y, 11); g.set(13, y, 10); }
      for (let y = 6; y < 15; y++) for (let x = 9; x <= 14; x++) g.set(x, y, x === 9 || x === 10 ? 4 : (x === 14 ? 1 : (x === 13 ? 2 : 3)));
      g.fill(9, 6, 6, 1, 4); g.fill(9, 10, 6, 1, 2); g.set(11, 12, 1); g.set(12, 12, 1);
      // terä: taitetut olat, keskiharjanne, kärkeä kohti kapeneva, kirkas leikkaava reuna
      const hwAt = (j) => (j < 8 ? 10.5 : 10.5 * (1 - Math.pow((j - 7) / 15, 2.2)));
      for (let y = 14; y < 36; y++) {
        const j = y - 14, hw = hwAt(j);
        const x0 = Math.ceil(cx - hw), x1 = Math.floor(cx + hw);
        const nhw = hwAt(j + 1), nx0 = Math.ceil(cx - nhw), nx1 = Math.floor(cx + nhw);
        for (let x = x0; x <= x1; x++) {
          let k = x > cx + 4 ? 2 : 3;
          if (j < 2) k = j === 0 ? 4 : 2;
          else if (x === x0) k = 4;
          else if (x === x1) k = 1;
          else if ((x === 11 || x === 12) && j < 13) k = x === 11 ? 4 : 2;
          if (j >= 2 && (y === 35 || x < nx0 || x > nx1)) k = 5;
          g.set(x, y, k);
        }
      }
      return g;
    },
    sickle() {
      const g = Grid(30, 32);
      const cx = 15, cy = 15, Ro = 12.5;
      // puolikuun muotoinen terä: selkä ulkokaarella, leikkaava terä sisäkaarella, kapenee kärkeen
      for (let y = 0; y < 25; y++) for (let x = 0; x < 30; x++) {
        const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy);
        if (r > Ro) continue;
        const th = Math.atan2(dy, dx) * 180 / Math.PI;
        const ph = th >= 135 ? th : th + 360;
        if (ph < 140 || ph > 372) continue;
        const u = (ph - 140) / 232;
        const t = u < 0.8 ? 4.4 - 1.4 * u : 0.6 + 2.68 * (1 - u) / 0.2;
        if (r < Ro - t) continue;
        let k = 3;
        if (r < Ro - t + 1.1) k = 5;
        else if (r > Ro - 1) k = dy < 0 ? 4 : 2;
        else if (r < Ro - t + 2.1) k = 2;
        g.set(x, y, k);
      }
      // holkki ja puukahva
      g.fill(4, 22, 6, 2, 2); g.fill(4, 22, 6, 1, 4);
      for (let y = 24; y < 32; y++) { g.set(5, y, 12); g.set(6, y, 11); g.set(7, y, 11); g.set(8, y, 10); }
      g.fill(5, 31, 4, 1, 10);
      for (let y = 26; y < 31; y += 2) g.set(7, y, 10);
      return g;
    },
    key() {
      const g = Grid(36, 16);
      const bx = 8, by = 7.5;
      const lobes = [[bx - 6.3, by], [bx, by - 6.3], [bx, by + 6.3]];
      // kädensija: rengas apilanlehtinupein
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const d = Math.hypot(x - bx, y - by);
        if (d < 3) continue;
        const lobe = lobes.some(([lx, ly]) => Math.hypot(x - lx, y - ly) <= 1.7);
        if (d > 6.2 && !lobe) continue;
        let k = 3;
        if (d > 6.2) k = (x < bx || y < by) ? 4 : 2;
        else if (d > 5.3) k = y < by ? 4 : 1;
        else if (d < 3.9) k = y < by ? 1 : 4;
        g.set(x, y, k);
      }
      // kaulus
      g.fill(14, 5, 3, 6, 3); g.fill(14, 5, 3, 1, 4); g.fill(14, 10, 3, 1, 1); g.fill(14, 6, 1, 4, 4);
      // varsi
      for (let x = 17; x < 35; x++) { g.set(x, 6, 4); g.set(x, 7, 3); g.set(x, 8, 2); }
      g.set(35, 7, 2);
      // lehti hammastuksin
      g.fill(27, 9, 7, 6, 3); g.fill(27, 9, 1, 6, 4); g.fill(33, 9, 1, 6, 2); g.fill(27, 14, 7, 1, 1);
      g.set(29, 12, 0); g.set(29, 13, 0); g.set(29, 14, 0); g.set(31, 13, 0); g.set(31, 14, 0);
      g.set(30, 12, 1); g.set(28, 12, 2);
      return g;
    },
    dagger() {
      const g = Grid(40, 11);
      // pyöreä nuppi
      for (let y = 1; y <= 9; y++) for (let x = 0; x <= 5; x++) {
        const d = Math.hypot(x - 2.5, y - 5);
        if (d <= 3.2) g.set(x, y, d > 2.3 ? (y < 5 ? 4 : 1) : (x < 3 && y < 5 ? 4 : 3));
      }
      // kahva
      for (let x = 6; x < 14; x++) for (let y = 4; y <= 6; y++) g.set(x, y, y === 4 ? 15 : (((x + y) % 3 === 0) ? 13 : 14));
      // väistin
      for (let y = 0; y < 11; y++) { const tip = y === 0 || y === 10; g.set(14, y, tip ? 3 : 4); g.set(15, y, tip ? 1 : 2); }
      // kaksiteräinen kapeneva terä keskiharjanteella
      for (let x = 16; x < 40; x++) {
        const hw = Math.max(0, Math.round(3 * (39 - x) / 23 + 0.2));
        for (let y = 5 - hw; y <= 5 + hw; y++) {
          let k = y < 5 ? 3 : 2;
          if (hw === 0) k = 4;
          else if (y === 5 - hw) k = 5;
          else if (y === 5 + hw) k = 4;
          else if (y === 5) k = 4;
          g.set(x, y, k);
        }
      }
      return g;
    },
    spear() {
      const g = Grid(46, 13);
      // varren tynkä
      for (let x = 0; x < 3; x++) { g.set(x, 4, 12); g.set(x, 5, 11); g.set(x, 6, 11); g.set(x, 7, 11); g.set(x, 8, 10); }
      // holkki (kapeneva putki) renkain
      for (let x = 3; x < 14; x++) {
        const hs = Math.round(3 - (x - 3) * 0.18);
        for (let y = 6 - hs; y <= 6 + hs; y++) g.set(x, y, y === 6 - hs ? 4 : (y === 6 + hs ? 1 : (y < 6 ? 3 : 2)));
      }
      for (const rx of [4, 5, 9]) {
        const hs = Math.round(3 - (rx - 3) * 0.18) + 1;
        for (let y = 6 - hs; y <= 6 + hs; y++) g.set(rx, y, y === 6 - hs ? 5 : (y === 6 + hs ? 1 : (rx === 5 ? 2 : 4)));
      }
      g.set(11, 6, 1); g.set(11, 5, 2);
      // lehtimäinen terä keskiruodolla
      for (let x = 14; x < 46; x++) {
        const f = (x - 14) / 31;
        const hwf = f < 0.35 ? 1.5 + 3.7 * Math.sin((f / 0.35) * Math.PI / 2) : 5.2 * Math.pow(1 - (f - 0.35) / 0.65, 0.9);
        const hw = Math.round(hwf);
        for (let y = 6 - hw; y <= 6 + hw; y++) {
          let k = y < 6 ? 3 : 2;
          if (hw === 0) k = 4;
          else if (y === 6 - hw) k = 5;
          else if (y === 6 + hw) k = 4;
          else if (y === 6) k = 4;
          else if (y === 7) k = 1;
          g.set(x, y, k);
        }
      }
      return g;
    },
    mace() {
      const g = Grid(28, 34);
      // laipat sivuprofiilissa (vasen valossa, oikea varjossa)
      for (let y = 2; y < 20; y++) {
        const j = y - 2;
        const outF = j < 5 ? j * 1.3 : (j < 11 ? 6.5 - (j - 5) * 0.15 : Math.max(0, 6 - (j - 11) * 1.0));
        const out = Math.round(outF);
        for (let i = 1; i <= out; i++) {
          const top = j === 0 || (j < 5 && i === out);
          g.set(10 - i, y, top ? 4 : 3);
          g.set(17 + i, y, i === out ? 1 : 2);
        }
        if (out > 0) { g.set(10 - out, y, 4); g.set(17 + out, y, 1); }
        // ydin + etulaippa
        for (let x = 10; x <= 17; x++) {
          let k = x <= 11 ? 3 : (x >= 16 ? 2 : 3);
          if (x === 13) k = 5; else if (x === 14) k = 4; else if (x === 12 || x === 15) k = 1;
          if (j === 0) k = 4;
          g.set(x, y, k);
        }
      }
      // nuppi
      g.set(13, 0, 4); g.set(14, 0, 4); g.fill(12, 1, 4, 1, 3); g.set(12, 1, 4); g.set(15, 1, 2);
      // kaulus ja holkki
      g.fill(10, 20, 8, 3, 3); g.fill(10, 20, 8, 1, 4); g.fill(10, 22, 8, 1, 1); g.fill(10, 21, 1, 1, 4);
      g.fill(11, 23, 6, 2, 2); g.fill(11, 23, 1, 2, 3);
      // varsi nahkakahvalla
      for (let y = 25; y < 34; y++) {
        if (y >= 29) { for (let x = 12; x <= 15; x++) g.set(x, y, x === 12 ? 15 : (((x + y) % 3 === 0) ? 13 : 14)); }
        else { g.set(12, y, 12); g.set(13, y, 11); g.set(14, y, 11); g.set(15, y, 10); }
      }
      return g;
    },
    candle() {
      const g = Grid(22, 38);
      // liekki
      const fl = ['..o.', '.oo.', 'oyyo', 'oyyo', 'oyyo', '.oo.'];
      fl.forEach((row, j) => { for (let i = 0; i < 4; i++) if (row[i] !== '.') g.set(9 + i, j, row[i] === 'y' ? 33 : 32); });
      g.set(10, 6, 1);
      // kynttilä (vaha) valumineen
      for (let y = 7; y < 19; y++) for (let x = 8; x <= 13; x++) g.set(x, y, x >= 12 ? 30 : 31);
      g.fill(9, 7, 4, 1, 30);
      g.set(13, 8, 31); g.set(13, 9, 31); g.set(13, 10, 31); g.set(14, 10, 31); g.set(8, 12, 30); g.set(8, 13, 30);
      // kuppi ja valumalautanen
      g.fill(7, 17, 8, 2, 3); g.fill(7, 17, 1, 2, 4); g.fill(14, 17, 1, 2, 1);
      g.fill(3, 19, 16, 1, 4); g.fill(4, 20, 14, 1, 2); g.set(3, 19, 3); g.set(18, 19, 1);
      // kierretty varsi nuppineen
      for (let y = 21; y < 32; y++) for (let x = 9; x <= 12; x++) g.set(x, y, ((x + y) % 4 < 2) ? 4 : 2);
      g.fill(8, 22, 6, 2, 3); g.fill(8, 22, 6, 1, 4); g.fill(8, 23, 6, 1, 1);
      g.fill(7, 28, 8, 2, 3); g.fill(7, 28, 8, 1, 4); g.fill(7, 29, 8, 1, 1);
      // kupera jalka punssikoristein
      const foot = [[7, 14], [5, 16], [3, 18], [2, 19], [1, 20], [1, 20]];
      foot.forEach(([a, b], j) => {
        const y = 32 + j;
        for (let x = a; x <= b; x++) {
          let k = x < 8 ? 3 : (x > 13 ? 2 : 3);
          if (j === 0 || x === a) k = 4;
          if (x === b) k = 1;
          if (j === 5) k = 1;
          g.set(x, y, k);
        }
      });
      for (let x = 3; x <= 18; x += 3) g.set(x, 35, 1);
      return g;
    },
    hinge() {
      const g = Grid(42, 18);
      // sarananivel (putki) nivelsaumoin
      for (let y = 1; y < 17; y++) { g.set(0, y, 2); g.set(1, y, 4); g.set(2, y, 3); g.set(3, y, 3); g.set(4, y, 1); }
      g.fill(0, 6, 5, 1, 1); g.fill(0, 11, 5, 1, 1);
      g.fill(1, 0, 3, 1, 3); g.fill(1, 17, 3, 1, 1);
      // kapeneva lehti
      for (let x = 5; x < 29; x++) {
        const n = Math.round(5 - (x - 5) / 23 * 2);
        for (let y = 9 - n; y <= 8 + n; y++) g.set(x, y, y === 9 - n ? 4 : (y === 8 + n ? 1 : (y === 9 - n + 1 ? 3 : (y > 9 ? 2 : 3))));
      }
      // naulankannat ja punssatut koristepisteet
      for (const nx of [9, 17, 24]) { g.set(nx, 8, 4); g.set(nx + 1, 8, 3); g.set(nx, 9, 3); g.set(nx + 1, 9, 1); }
      for (let x = 6; x < 28; x += 2) if (![9, 10, 17, 18, 24, 25].includes(x)) g.set(x, 6 + (x > 18 ? 1 : 0), 2);
      // haarautuvat kiemurat (ylös ja peilattuna alas)
      const scroll = (dir) => {
        const cy = dir < 0 ? 3.5 : 13.5;
        const leadA = dir < 0 ? 6 : 11, leadB = dir < 0 ? 7 : 10;
        for (let x = 29; x <= 35; x++) { g.set(x, leadA, dir < 0 ? 4 : 1); g.set(x, leadB, dir < 0 ? 3 : 2); }
        for (let s = 0; s <= 1.6 * Math.PI; s += 0.05) {
          const th = Math.PI / 2 - s;
          const r = 3.5 - s / (1.6 * Math.PI) * 2.3;
          const px = 36 + r * Math.cos(th), py = cy - dir * r * Math.sin(th);
          const up = py < cy;
          g.set(Math.round(px), Math.round(py), up ? 4 : 3);
          if (s < Math.PI) {
            const ox = Math.round(px + Math.cos(th) * 0.9), oy = Math.round(py - dir * Math.sin(th) * 0.9);
            if (!g.get(ox, oy)) g.set(ox, oy, up ? 4 : 2);
          }
        }
        const ex = 35, ey = dir < 0 ? 3 : 13;
        g.set(ex, ey, 4); g.set(ex - 1, ey, 3); g.set(ex, ey + 1, 3); g.set(ex - 1, ey + 1, 2);
      };
      scroll(-1); scroll(1);
      return g;
    },
    helmet() {
      const g = Grid(36, 30);
      const cx = 17.5, cy = 19, rx = 15, ry = 17;
      // kupu pallovarjostuksella
      for (let y = 1; y < 19; y++) for (let x = 2; x < 34; x++) {
        const nx = (x - cx) / rx, ny = (y - cy) / ry;
        if (nx * nx + ny * ny > 1) continue;
        g.set(x, y, sphK(nx, ny));
      }
      g.set(17, 1, 4); g.set(18, 1, 3); g.set(17, 2, 4); g.set(18, 2, 3);
      // pystyvanne niitteineen
      for (let y = 1; y < 18; y++) { if (g.get(16, y)) g.set(16, y, 4); if (g.get(17, y)) g.set(17, y, 3); if (g.get(18, y)) g.set(18, y, 2); }
      for (const ry2 of [5, 10, 15]) { g.set(17, ry2, 5); g.set(17, ry2 + 1, 1); }
      // otsavanne niitein
      for (let x = 2; x < 34; x++) { g.set(x, 18, 4); g.set(x, 19, 3); g.set(x, 20, 3); g.set(x, 21, 1); }
      for (let x = 5; x < 33; x += 5) { g.set(x, 19, 5); g.set(x, 20, 1); }
      // nenäsuojus edessä (oikealla)
      for (let y = 22; y < 29; y++) {
        const x0 = y < 26 ? 30 : 31;
        for (let x = x0; x <= 32; x++) g.set(x, y, x === x0 ? 4 : (x === 32 ? 1 : 3));
      }
      // niskasuojus takana (vasemmalla), leviää
      const neck = [[2, 8], [2, 8], [1, 8], [1, 7], [0, 6], [0, 5]];
      neck.forEach(([a, b], j) => { for (let x = a; x <= b; x++) g.set(x, 22 + j, j === 5 ? 1 : (x === a ? 4 : (x === b ? 2 : 3))); });
      g.set(5, 23, 5); g.set(5, 24, 1);
      // nahkavuori näkyy otsavanteen alla
      for (let x = 9; x < 30; x++) g.set(x, 22, x % 4 === 0 ? 13 : 14);
      return g;
    },
    mail() {
      const g = Grid(40, 36);
      const inside = (x, y) => {
        // pääntie
        const nx = (x - 19.5) / 5, ny = (y + 1) / 5;
        if (nx * nx + ny * ny < 1) return false;
        // halkio helmassa
        if ((x === 19 || x === 20) && y >= 31) return false;
        // vartalo, helma levenee
        const fl = y > 28 ? (y - 28) * 0.4 : 0;
        const top = 2 + (Math.abs(x - 19.5) > 8 ? 1 : 0);
        if (y >= top && x >= 9 - fl && x <= 30 + fl) return true;
        // lyhyet hihat
        if (x < 9) { const d = 8 - x; return y >= 3 + Math.floor(d * 0.35) && y <= 15 - Math.floor(d * 0.25); }
        if (x > 30) { const d = x - 31; return y >= 3 + Math.floor(d * 0.35) && y <= 15 - Math.floor(d * 0.25); }
        return false;
      };
      for (let y = 0; y < 36; y++) for (let x = 0; x < 40; x++) {
        if (!inside(x, y)) continue;
        // renkaat: 4×3 solu, joka toinen rivi siirretty 2 px
        const r = Math.floor(y / 3), u = (x + (r & 1) * 2) & 3, v = y % 3;
        let k;
        if (v === 0) k = (u === 1 || u === 2) ? 4 : 2;
        else if (v === 1) k = u === 0 ? 3 : (u === 3 ? 2 : 1);
        else k = (u === 1 || u === 2) ? 2 : 1;
        if (x > 26 && k > 1 && k < 4) k--;                      // oikea puoli varjossa
        const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
        if (edge && k === 1) k = 2;
        g.set(x, y, k);
      }
      // tiheämpi kaulus- ja helmareunus
      for (let x = 0; x < 40; x++) for (const y of [34, 35]) if (g.get(x, y)) g.set(x, y, y === 34 ? ((x & 1) ? 4 : 3) : 1);
      return g;
    },
    spurs() {
      const g = Grid(36, 20);
      // sanka: notkahtaa nilkan alta kantapäähän
      for (let x = 4; x < 24; x++) {
        const f = (x - 3) / 20, yc = Math.round(7 + 2.5 * Math.sin(Math.PI * f) + f * 2);
        g.set(x, yc, 4); g.set(x, yc + 1, (x % 4 === 2) ? 2 : 3); g.set(x, yc + 2, 1);
      }
      // päätesilmukka ja sen läpi kulkeva nahkahihna
      SPUR_LOOP.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') g.set(i, 5 + j, +row[i]); });
      g.fill(1, 6, 2, 4, 14); g.fill(1, 6, 2, 1, 15); g.fill(0, 11, 2, 4, 14); g.fill(0, 11, 1, 4, 13);
      // kaula ja ratas (8 piikkiä)
      for (let x = 23; x < 27; x++) { const y = Math.round(9 + (x - 23) * 0.5); g.set(x, y, 4); g.set(x, y + 1, 2); }
      SPUR_ROWEL.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] !== '.') g.set(25 + i, 6 + j, row[i] === '#' ? 5 : +row[i]); });
      return g;
    },
    ring() {
      const g = Grid(22, 24);
      // rengas hieman yläviistosta: sisäaukko ylempänä → alaosa paksumpi
      for (let y = 0; y < 24; y++) for (let x = 0; x < 22; x++) {
        const ox = (x - 10.5) / 9, oy = (y - 14.5) / 8.5;
        const ix = (x - 10.5) / 6, iy = (y - 13.5) / 5.5;
        const o = ox * ox + oy * oy, i = ix * ix + iy * iy;
        if (o > 1 || i < 1) continue;
        let k = 3;
        if (o > 0.78) k = sphK(ox, oy);
        else if (i < 1.35) k = y < 13.5 ? 1 : 4;
        else if (x > 15) k = 2;
        g.set(x, y, k);
      }
      // kehys ja hakaset
      g.fill(6, 6, 10, 3, 3); g.fill(6, 6, 10, 1, 4); g.fill(6, 8, 10, 1, 1); g.set(6, 7, 4); g.set(15, 7, 2);
      for (let y = 2; y <= 5; y++) { g.set(7, y, 4); g.set(14, y, 2); }
      // jalokivi
      for (let y = 1; y <= 7; y++) for (let x = 8; x <= 13; x++) {
        const d = Math.hypot(x - 10.5, y - 4);
        if (d > 3) continue;
        g.set(x, y, (x - 10.5) + (y - 4) < -0.5 ? 35 : 34);
      }
      g.set(9, 2, 39); g.set(9, 3, 35);
      return g;
    },
    waraxe() {
      const g = Grid(40, 38);
      // varsi, nahkakahva, kanta
      for (let y = 4; y < 35; y++) { g.set(18, y, 12); g.set(19, y, 11); g.set(20, y, 11); g.set(21, y, 10); }
      for (let y = 28; y < 35; y++) for (let x = 18; x <= 21; x++) g.set(x, y, x === 18 ? 15 : (((x + y) % 3 === 0) ? 13 : 14));
      g.fill(17, 35, 6, 3, 3); g.fill(17, 35, 6, 1, 4); g.fill(17, 37, 6, 1, 1);
      // tuplaterä (peilattu): viuhkamainen kaareva terä
      for (let y = 0; y < 26; y++) for (let x = 24; x < 40; x++) {
        const dx = x - 23.5, dy = y - 12;
        const e = (dx / 16) * (dx / 16) + (dy / 13) * (dy / 13);
        const fl = 2 + 0.75 * dx;
        if (e > 1 || Math.abs(dy) > fl) continue;
        let k = 3;
        if (e > 0.82) k = 5;
        else if (e > 0.66) k = 4;
        else if (dy < -fl + 1) k = 4;
        else if (dy > fl - 1) k = 1;
        else if (dy > 2) k = 2;
        g.set(x, y, k);
        g.set(39 - x, y, k);
      }
      // silmä renkain ja niitein, kielekkeet varressa
      for (let y = 5; y < 21; y++) for (let x = 16; x <= 23; x++) g.set(x, y, x === 16 ? 4 : (x === 23 ? 1 : (x > 20 ? 2 : 3)));
      g.fill(16, 5, 8, 1, 4); g.fill(16, 6, 8, 1, 2); g.fill(16, 19, 8, 1, 4); g.fill(16, 20, 8, 1, 1);
      g.set(19, 10, 5); g.set(19, 11, 1); g.set(20, 15, 5); g.set(20, 16, 1);
      for (let y = 21; y < 28; y++) { g.set(17, y, 4); g.set(22, y, 2); }
      // yläpiikki
      const sp = [[19, 20], [19, 20], [18, 21], [18, 21], [17, 22]];
      sp.forEach(([a, b], y) => { for (let x = a; x <= b; x++) g.set(x, y, y === 0 ? 5 : (x === a ? 4 : (x === b ? 2 : 3))); });
      return g;
    },
    knightsword() {
      const g = Grid(76, 17);
      // kiekkoponsi jalokivellä
      for (let y = 4; y <= 12; y++) for (let x = 0; x <= 7; x++) {
        const nx = (x - 3.5) / 3.8, ny = (y - 8) / 3.8;
        if (nx * nx + ny * ny > 1) continue;
        g.set(x, y, sphK(nx, ny));
      }
      g.set(3, 7, 39); g.set(4, 7, 34); g.set(3, 8, 35); g.set(4, 8, 34); g.set(3, 9, 34);
      g.fill(7, 7, 2, 3, 2); g.fill(7, 7, 2, 1, 4);
      // kahva: nahka + kierretty lanka
      for (let x = 9; x < 21; x++) for (let y = 6; y <= 10; y++) {
        let k = y === 6 ? 15 : (((x + y) % 3 === 0) ? 13 : 14);
        if ((x - y + 40) % 4 === 0 && y > 6 && y < 10) k = 4;
        g.set(x, y, k);
      }
      // koristeltu väistin: nupit päissä, keskikilpi kivellä
      for (let y = 1; y < 16; y++) { g.set(21, y, 4); g.set(22, y, 3); g.set(23, y, 1); }
      for (const ky of [0, 15]) { g.fill(21, ky, 4, 2, 3); g.fill(21, ky, 4, 1, ky === 0 ? 4 : 3); g.set(24, ky + 1, 1); g.set(20, ky + (ky ? 1 : 0), 2); }
      g.set(24, 0, 4); g.set(24, 16, 1);
      g.fill(20, 5, 6, 7, 3); g.fill(20, 5, 6, 1, 4); g.fill(20, 11, 6, 1, 1); g.fill(25, 6, 1, 5, 2);
      g.set(22, 8, 35); g.set(23, 8, 34); g.set(22, 9, 34);
      // terä: ricasso, uurre kaiverruksineen, kapeneva kärki
      const runes = [1, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1, 0, 1, 0];
      for (let x = 26; x < 76; x++) {
        const hw = x < 64 ? 3 : Math.round(3 * (75 - x) / 11);
        for (let y = 8 - hw; y <= 8 + hw; y++) {
          let k = y < 8 ? 3 : 2;
          if (hw === 0) k = 4;
          else if (y === 8 - hw) k = 5;
          else if (y === 8 + hw) k = 4;
          else if (x >= 29 && x < 60 && hw === 3 && y >= 7 && y <= 9) {
            k = y === 7 ? 1 : (y === 9 ? 3 : (x > 31 && x < 57 && runes[(x - 32) % runes.length] ? 4 : 2));
          } else if (y === 8 - hw + 1) k = 4;
          g.set(x, y, k);
        }
      }
      g.fill(26, 6, 3, 5, 3); g.fill(26, 6, 3, 1, 4);
      return g;
    },
    tourneyhelm() {
      const g = Grid(38, 38);
      // kypärän rivikohtaiset reunat
      const edges = (y) => {
        if (y < 9) return null;
        if (y < 17) { const hw = Math.sqrt(Math.max(0, 81 - (y - 17) * (y - 17))); return [Math.round(19 - hw), Math.round(19 + hw)]; }
        if (y < 30) { const beak = (y >= 17 && y <= 27) ? Math.max(0, 6 - Math.abs(y - 22) * 1.3) : 0; return [Math.round(10 - (y - 17) * 0.15), Math.round(28 + beak - (y > 27 ? (y - 27) * 0.4 : 0))]; }
        return [Math.round(8 - (y - 30) * 0.6), Math.round(27 + (y - 30) * 0.6)];
      };
      for (let y = 9; y < 38; y++) {
        const [xl, xr] = edges(y);
        for (let x = xl; x <= xr; x++) {
          let k = x < 19 ? 3 : 2;
          if (y < 12) k = 4;
          else if (x <= xl + 1) k = 4;
          else if (x >= xr) k = 1;
          if (y === 37) k = 1;
          g.set(x, y, k);
        }
      }
      // visiirin yläreuna ja silmärako (suljettu visiiri)
      for (let x = 14; x <= edges(17)[1]; x++) g.set(x, 17, 2);
      for (let x = 22; x <= edges(19)[1] - 1; x++) { g.set(x, 18, 4); if (x !== 26) g.set(x, 19, 1); }
      // hengitysreiät
      for (const [hx, hy] of [[25, 24], [28, 24], [31, 23], [26, 27], [29, 26], [24, 21]]) g.set(hx, hy, 1);
      // visiirin saranan niitti
      g.fill(13, 19, 3, 3, 1); g.set(14, 20, 5); g.set(13, 19, 2);
      // kauluksen vanne niitein
      for (let x = edges(31)[0]; x <= edges(31)[1]; x++) { g.set(x, 30, 4); g.set(x, 31, 3); }
      for (let x = 11; x < 28; x += 5) g.set(x, 31, 5);
      // töyhtö: kaartuu taakse (vasemmalle) ja valuu alas
      for (let s = 0; s <= 1.001; s += 0.04) {
        const px = 19 - 14 * s, py = 7 - 5 * Math.sin(Math.PI * s * 0.85) + 6 * s * s;
        const r = 2.4 - 1.0 * s;
        for (let y = Math.floor(py - r); y <= Math.ceil(py + r); y++) for (let x = Math.floor(px - r); x <= Math.ceil(px + r); x++) {
          const d = Math.hypot(x - px, y - py);
          if (d > r) continue;
          const k = (y - py) < -r * 0.3 ? 38 : ((y - py) > r * 0.4 ? 36 : 37);
          const cur = g.get(x, y);
          if ((cur === 37 || cur === 38) && k === 36) continue;  // valo voittaa varjon päällekkäin
          g.set(x, y, k);
        }
      }
      // töyhdön pidike kypärän laella
      g.fill(18, 8, 3, 2, 3); g.set(18, 8, 4); g.set(20, 9, 1);
      return g;
    },

    // ---- laajennus 5: neljän erikoishahmon uniikit esineet ----
    courierShoe() {
      // kapea, virtaviivainen kilpahevosenkenkä uurteella ja kiiltävillä naulanrei'illä (34×34)
      const g = Grid(34, 34);
      const cx = 16.5, cy = 15.5;
      for (let y = 1; y < 33; y++) for (let x = 1; x < 33; x++) {
        let dx = x - cx, dy = y - cy;
        if (dy > 0) {
          // virtaviivaisesti kapenevat ja hieman sisään kaartuvat kannat
          dx = dx * (1 + dy * 0.014);
          dy = dy * 0.52;
        }
        const ro = Math.hypot(dx / 13.4, dy / 14.2);
        const ri = Math.hypot(dx / 9.1, dy / 9.8);
        if (ro > 1 || ri < 1 || y > 31) continue;
        let k = 3;
        const rm = (ro + ri) * 0.5;
        if (ro > 0.90) k = (dx + (y - cy) * 0.45 < 0) ? 5 : 1;
        else if (ri < 1.09) k = dx > 0 ? 4 : 2;
        else if (Math.abs(rm - 1.0) < 0.08 && y < 27) k = 2; // kapea uurre
        if (y >= 30) k = (y === 31) ? 1 : 2;
        g.set(x, y, k);
      }
      // varvasklipsu edessä ylhäällä
      g.fill(15, 0, 4, 2, 4); g.set(15, 0, 5); g.set(18, 1, 2);
      // pienet pitohokit kannoissa
      g.fill(5, 30, 3, 2, 2); g.set(5, 30, 4); g.set(7, 31, 1);
      g.fill(26, 30, 3, 2, 2); g.set(26, 30, 4); g.set(28, 31, 1);
      // naulanreiät uurteessa (4 kummallakin puolella) kiiltävällä reunalla
      for (const th of [0.18, 0.55, 0.92, 1.26]) {
        for (const a of [Math.PI + th, -th]) {
          const nx = Math.round(cx + Math.cos(a) * 11.2);
          const ny = Math.round(cy + Math.sin(a) * 11.8);
          g.set(nx, ny, 1);
          if (g.get(nx, ny - 1) >= 2) g.set(nx, ny - 1, 5);
        }
      }
      return g;
    },
    lanceTip() {
      // pitkä terävä turnajaispeitsen kärki, keskiharu ja koristeltu kiinnitysholkki (64×22)
      const g = Grid(64, 22);
      const cy = 10.5;
      // varren tynkä
      for (let x = 0; x < 3; x++) {
        for (let y = 7; y <= 14; y++) g.set(x, y, y === 7 ? 12 : (y === 14 ? 10 : 11));
      }
      // koristeltu kapeneva kiinnitysholkki (x 3..17)
      for (let x = 3; x < 18; x++) {
        const hs = Math.round(4.6 - (x - 3) * 0.14);
        for (let y = Math.round(cy - hs); y <= Math.round(cy + hs); y++) {
          let k = y < cy ? 3 : 2;
          if (y === Math.round(cy - hs)) k = 4;
          else if (y === Math.round(cy + hs)) k = 1;
          else if (y === 10) k = 4;
          g.set(x, y, k);
        }
      }
      // koristerenkaat ja kultanauhat holkissa
      for (const rx of [4, 5, 10, 11]) {
        const hs = Math.round(4.6 - (rx - 3) * 0.14) + 1;
        for (let y = Math.round(cy - hs); y <= Math.round(cy + hs); y++) {
          g.set(rx, y, rx === 5 || rx === 11 ? (y < cy ? 42 : 40) : (y === Math.round(cy - hs) ? 43 : (y === Math.round(cy + hs) ? 40 : 41)));
        }
      }
      // niitit holkissa
      g.set(7, 10, 5); g.set(7, 11, 1); g.set(14, 10, 5); g.set(14, 11, 1);
      // koristeltu olka-/väistinkaulus holkin ja terän välissä (x 17..20)
      for (let x = 17; x <= 20; x++) {
        const hs = (x === 18 || x === 19) ? 8 : 6;
        for (let y = Math.round(cy - hs); y <= Math.round(cy + hs); y++) {
          let k = (x === 18) ? 4 : (x === 20 ? 2 : 3);
          if (y === Math.round(cy - hs)) k = 5;
          else if (y === Math.round(cy + hs)) k = 1;
          else if (x === 19 && (y === Math.round(cy - hs) + 2 || y === Math.round(cy + hs) - 2)) k = 42;
          g.set(x, y, k);
        }
      }
      // pitkä terävä turnajaispeitsen kärki keskiharuineen (x 21..63)
      for (let x = 21; x < 64; x++) {
        const f = (x - 21) / 42;
        const hw = Math.max(0, Math.round(6.2 * Math.pow(1 - f, 0.92)));
        const y0 = Math.round(cy - hw), y1 = Math.round(cy + hw);
        for (let y = y0; y <= y1; y++) {
          let k = y < 10 ? 3 : 2;
          if (hw === 0) k = 5;
          else if (y === y0) k = 5;
          else if (y === y1) k = 1;
          else if (y === y1 - 1 && hw > 1) k = 2;
          else if (y === 10) k = (x < 60 ? 5 : 4); // kirkas keskiharu
          else if (y === 11 && hw > 1) k = 1;      // keskiharun alavarjo
          else if (y === y0 + 1) k = 4;
          g.set(x, y, k);
        }
      }
      return g;
    },
    chalice() {
      // hopeinen alttarimalja: leveä kuppi kaiverrusvyöllä, sorvattu varsi ja leveä jalusta (34×44)
      const g = Grid(34, 44);
      const cx = 16.5;
      // leveä kuppi (y 2..19)
      for (let y = 2; y <= 19; y++) {
        const f = (y - 2) / 17;
        const hw = f < 0.14 ? 13.5 - f * 4 : (f < 0.65 ? 12.9 - (f - 0.14) * 4.5 : 10.6 * Math.pow(1 - (f - 0.65) / 0.35, 0.65) + 3.2);
        const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
        for (let x = x0; x <= x1; x++) {
          const u = (x - x0) / Math.max(1, x1 - x0);
          let k = u < 0.15 ? 4 : (u < 0.32 ? 5 : (u < 0.65 ? 3 : (u < 0.86 ? 2 : 1)));
          if (y === 2) {
            // maljan sisäsuu näkyy yläreunassa
            k = (u > 0.16 && u < 0.84) ? (u < 0.5 ? 1 : 2) : 5;
          } else if (y === 3) {
            k = (u > 0.12 && u < 0.88) ? 2 : 4;
          } else if (y === 4) {
            k = u < 0.5 ? 5 : 4; // kiiltävä huulireunus
          } else if (y === 8 || y === 13) {
            k = u < 0.4 ? 4 : 1; // kaiverrusvyön rajaviivat
          } else if (y >= 9 && y <= 12) {
            // kaiverrusvyö: timantti-/ristikuviointi
            const p = ((x - 16) + (y - 10) * 2 + 64) % 4;
            if (Math.abs(x - 16.5) < 1.6 && (y === 10 || y === 11)) k = 5;
            else if (Math.abs(x - 16.5) < 0.8 && (y === 9 || y === 12)) k = 5;
            else if (p === 0) k = 1;
            else if (p === 2) k = 5;
          }
          if (x === x0) k = 4;
          if (x === x1) k = 1;
          g.set(x, y, k);
        }
      }
      // sorvattu varsi nuppineen (y 20..32)
      const stemW = [4.5, 3.2, 2.2, 2.2, 3.5, 5.2, 5.8, 5.2, 3.5, 2.3, 2.4, 3.0, 4.0];
      for (let j = 0; j < stemW.length; j++) {
        const y = 20 + j, hw = stemW[j];
        const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
        for (let x = x0; x <= x1; x++) {
          const u = (x - x0) / Math.max(1, x1 - x0);
          let k = u < 0.28 ? 4 : (u < 0.62 ? 3 : (u < 0.85 ? 2 : 1));
          if (j === 6 && u > 0.15 && u < 0.45) k = 5; // nupin kirkas kiilto
          if (j === 5 || j === 7) { if ((x & 1) === 0 && u > 0.1 && u < 0.9) k = 4; }
          if (j === 0 || j === 9) k = Math.max(1, k - 1);
          g.set(x, y, k);
        }
      }
      // leveä jalusta (y 33..42)
      for (let y = 33; y <= 42; y++) {
        const f = (y - 33) / 9;
        const hw = 4.2 + 9.5 * Math.pow(f, 0.72);
        const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
        for (let x = x0; x <= x1; x++) {
          const u = (x - x0) / Math.max(1, x1 - x0);
          let k = u < 0.18 ? 4 : (u < 0.35 ? 5 : (u < 0.65 ? 3 : (u < 0.85 ? 2 : 1)));
          if (y === 39) k = u < 0.5 ? 5 : 4;
          else if (y === 40 && (x % 3 === 0)) k = 1;
          else if (y === 42) k = 1;
          if (x === x0) k = 4;
          if (x === x1) k = 1;
          g.set(x, y, k);
        }
      }
      return g;
    },
    marshalBlade() {
      // pitkä damaskoteräsmiekka aaltokuviolla, kultaisella kaarevalla väistimellä ja jalokiviponnella (68×22)
      const g = Grid(68, 22);
      const cy = 10.5;
      // kultainen jalokiviponsi (x 0..7, y 6..15)
      for (let y = 6; y <= 15; y++) for (let x = 0; x <= 7; x++) {
        const nx = (x - 3.5) / 3.8, ny = (y - cy) / 4.0;
        if (nx * nx + ny * ny > 1) continue;
        const d = -nx * 0.55 - ny * 0.8;
        g.set(x, y, d > 0.55 ? 43 : (d > 0.05 ? 42 : (d > -0.45 ? 41 : 40)));
      }
      // rubiinijalokivi ponnessa
      g.set(3, 9, 39); g.set(4, 9, 35); g.set(3, 10, 35); g.set(4, 10, 34); g.set(3, 11, 34); g.set(4, 11, 34);
      // kahva: tumma karmiini/nahka kultalankakääreellä (x 8..17, y 9..12)
      for (let x = 8; x < 18; x++) for (let y = 9; y <= 12; y++) {
        let k = y === 9 ? 37 : 36;
        if ((x - y + 40) % 3 === 0) k = y === 9 ? 43 : 42;
        g.set(x, y, k);
      }
      // kultainen kaareva väistin (kaartuu eteenpäin terää kohti päissä, x 18..24, y 1..20)
      for (let y = 1; y <= 20; y++) {
        const dy = Math.abs(y - cy) / 9.5;
        const gx = Math.round(18 + dy * dy * 4.5);
        g.set(gx, y, y < cy ? 43 : 42);
        g.set(gx + 1, y, 42);
        g.set(gx + 2, y, dy > 0.8 ? 40 : 41);
      }
      // väistimen kaartuvat päät (nupit)
      g.fill(22, 1, 3, 2, 42); g.set(22, 1, 43); g.set(24, 2, 40);
      g.fill(22, 19, 3, 2, 42); g.set(22, 19, 43); g.set(24, 20, 40);
      // väistimen keskikilpi ja pieni rubiini
      g.fill(17, 7, 5, 8, 42); g.fill(17, 7, 5, 1, 43); g.fill(17, 14, 5, 1, 40);
      g.set(21, 8, 41); g.set(21, 9, 41); g.set(21, 12, 40); g.set(21, 13, 40);
      g.set(19, 10, 35); g.set(20, 10, 34); g.set(19, 11, 34);
      // pitkä miekkanterä (metallit 1..4 → damaskokuvio piirtyy automaattisesti kun materialId === 'damascus')
      for (let x = 22; x < 68; x++) {
        const hw = x < 55 ? 3 : Math.max(0, Math.round(3 * (67 - x) / 12));
        const y0 = 10 - hw, y1 = 11 + hw;
        for (let y = y0; y <= y1; y++) {
          let k = y <= 10 ? 3 : 2;
          if (hw === 0) k = 5;
          else if (y === y0) k = 5;
          else if (y === y1) k = 4;
          else if (x >= 25 && x < 51 && hw === 3 && (y === 10 || y === 11)) k = y === 10 ? 2 : 3;
          else if (y === y0 + 1) k = 4;
          g.set(x, y, k);
        }
      }
      // kultainen ricasso-kaulus terän tyvessä
      g.fill(22, 8, 2, 6, 42); g.set(22, 8, 43); g.set(23, 13, 40);
      return g;
    },

    // ---- laajennus 8: valettavat esineet ----
    cauldron() {
      // pyöreä kolmijalkainen valurautapata sangan ja niittien kanssa (40×38)
      const g = Grid(40, 38);
      const cx = 19.5;
      // kaareva kantosanka (y 1..14)
      for (let y = 1; y <= 14; y++) for (let x = 3; x <= 36; x++) {
        const nx = (x - cx) / 15.8, ny = (y - 13.5) / 12.2;
        const r = Math.hypot(nx, ny);
        if (r > 1.02 || r < 0.86 || y > 13) continue;
        let k = (x < cx - 3) ? 4 : (x < cx + 5 ? 3 : 2);
        if (r > 0.96 && y < 7 && x < cx + 4) k = 5;
        if (r < 0.91) k = 1;
        g.set(x, y, k);
      }
      // sangan korvakkeet padan reunoilla
      for (const sx of [4, 33]) {
        g.fill(sx, 11, 3, 4, 3);
        g.fill(sx, 11, 3, 1, 4);
        g.set(sx + 1, 12, 1);
        g.fill(sx, 14, 3, 1, 1);
      }
      // kolme jalkaa (vasen, keski-taka, oikea; piirretään ennen runkoa jotta liitos on siisti)
      // keski-takajalka (lyhyempi perspektiivissä)
      for (let y = 31; y <= 36; y++) {
        const hw = y < 35 ? 1.6 : 1.1;
        for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
          g.set(x, y, x < cx ? 2 : 1);
        }
      }
      // vasen ja oikea etujalka (hieman ulospäin kaartuvat)
      for (let y = 29; y <= 37; y++) {
        const f = (y - 29) / 8;
        const lx = Math.round(10.5 - f * 2.6);
        const rx = Math.round(28.5 + f * 2.6);
        const w = y < 35 ? 4 : 3;
        for (let i = 0; i < w; i++) {
          g.set(lx + i, y, i === 0 ? 4 : (i === w - 1 ? 1 : 2));
          g.set(rx - i, y, i === 0 ? 1 : (i === w - 1 ? 3 : 2));
        }
        if (y === 37) { g.fill(lx, y, w, 1, 1); g.fill(rx - w + 1, y, w, 1, 1); }
      }
      // pyöreä padan runko (y 13..33)
      for (let y = 13; y <= 33; y++) for (let x = 4; x <= 35; x++) {
        const nx = (x - cx) / 15.2, ny = (y - 22.8) / 10.6;
        const d2 = nx * nx + ny * ny;
        if (d2 > 1) continue;
        let k = sphK(nx, ny);
        // pehmeä pyöreä kiilto ylävasemmalla
        if (nx > -0.62 && nx < -0.15 && ny > -0.58 && ny < -0.12 && d2 < 0.72) k = 4;
        if (nx > -0.48 && nx < -0.26 && ny > -0.44 && ny < -0.24) k = 5;
        if (d2 > 0.84) k = (nx + ny < 0) ? Math.min(4, k) : 1;
        g.set(x, y, k);
      }
      // suuaukko ja paksu pyöristetty huulireunus (y 11..15)
      for (let x = 6; x <= 33; x++) {
        const u = (x - 6) / 27;
        // tumma sisäpuoli näkyy yläreunassa
        if (x >= 8 && x <= 31) {
          g.set(x, 11, u < 0.6 ? 1 : 2);
          g.set(x, 12, 1);
        }
        // huulireunus
        const rimK = u < 0.22 ? 4 : (u < 0.44 ? 5 : (u < 0.72 ? 3 : (u < 0.88 ? 2 : 1)));
        g.set(x, 13, rimK);
        g.set(x, 14, u < 0.35 ? 4 : (u < 0.7 ? 2 : 1));
        if (x >= 7 && x <= 32) g.set(x, 15, 1); // huulen alavarjo
      }
      g.set(6, 12, 4); g.set(7, 12, 4); g.set(32, 12, 2); g.set(33, 12, 1);
      // vahvikevanne ja niitit padan yläosassa (y 18..20)
      for (let x = 5; x <= 34; x++) {
        const nx = (x - cx) / 15.2, ny = (19 - 22.8) / 10.6;
        if (nx * nx + ny * ny > 0.98) continue;
        const u = (x - 5) / 29;
        g.set(x, 18, u < 0.4 ? 4 : (u < 0.75 ? 3 : 2));
        g.set(x, 19, u < 0.55 ? 3 : (u < 0.85 ? 2 : 1));
        g.set(x, 20, 1);
      }
      // niitit vanteessa
      for (const rx of [9, 14, 19, 24, 29]) {
        g.set(rx, 18, rx < 22 ? 5 : 4);
        g.set(rx + 1, 18, rx < 22 ? 4 : 3);
        g.set(rx, 19, rx < 22 ? 3 : 2);
        g.set(rx + 1, 19, 1);
      }
      return g;
    },
    bell() {
      // klassinen kello kaarevalla helmalla, koristeraidoilla, ripustuslenkillä ja kielellä (36×40)
      const g = Grid(36, 40);
      const cx = 17.5;
      // ripustuslenkki ylhäällä (y 1..7)
      for (let y = 1; y <= 7; y++) for (let x = 13; x <= 22; x++) {
        const ox = (x - cx) / 4.2, oy = (y - 4.2) / 3.2;
        const ix = (x - cx) / 2.0, iy = (y - 4.2) / 1.5;
        if (ox * ox + oy * oy > 1 || ix * ix + iy * iy < 1) continue;
        g.set(x, y, x < cx ? 4 : (y < 4 ? 3 : 1));
      }
      // kannakekaulus (y 7..9)
      for (let y = 7; y <= 9; y++) {
        const hw = y === 7 ? 3.5 : (y === 8 ? 5.2 : 6.8);
        const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
        for (let x = x0; x <= x1; x++) {
          const u = (x - x0) / Math.max(1, x1 - x0);
          g.set(x, y, u < 0.25 ? 4 : (u < 0.6 ? 3 : (u < 0.85 ? 2 : 1)));
        }
      }
      // kellon runko ja kaareva helma (y 9..33)
      for (let y = 9; y <= 33; y++) {
        const f = (y - 9) / 24;
        let hw;
        if (f < 0.18) hw = 6.8 + 3.2 * Math.sin((f / 0.18) * Math.PI * 0.5);
        else if (f < 0.62) hw = 10.0 + (f - 0.18) * 3.8;
        else {
          const t = (f - 0.62) / 0.38;
          hw = 11.67 + 4.3 * t * t;
        }
        const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
        for (let x = x0; x <= x1; x++) {
          const u = (x - x0) / Math.max(1, x1 - x0);
          let k = u < 0.14 ? 3 : (u < 0.26 ? 4 : (u < 0.38 ? 5 : (u < 0.64 ? 3 : (u < 0.84 ? 2 : 1))));
          // yläreunan koristeraita
          if (y === 13) k = u < 0.45 ? 5 : (u < 0.78 ? 4 : 2);
          else if (y === 14) k = u < 0.35 ? 2 : 1;
          // leveämpi koristeraita helman yläpuolella
          else if (y === 26 || y === 29) k = u < 0.48 ? 5 : (u < 0.78 ? 4 : 2);
          else if (y === 27 || y === 28) {
            const p = ((x - 17) + (y - 27) * 2 + 64) % 4;
            if (p === 0) k = 1;
            else if (p === 2 && u < 0.75) k = 5;
          }
          // helman paksu alareuna
          else if (y === 32) k = u < 0.5 ? 5 : (u < 0.82 ? 4 : 2);
          else if (y === 33) k = u < 0.3 ? 3 : (u < 0.7 ? 2 : 1);
          if (x === x0) k = 4;
          if (x === x1) k = 1;
          g.set(x, y, k);
        }
      }
      // kellon tumma sisäsuu (y 34..35)
      for (let x = 4; x <= 31; x++) {
        g.set(x, 34, (x < 6 || x > 29) ? 2 : 1);
        if (x >= 7 && x <= 28) g.set(x, 35, 1);
      }
      // kellon kieli ja pyöreä kielen pää (y 34..39)
      g.set(17, 34, 3); g.set(18, 34, 2);
      g.set(17, 35, 3); g.set(18, 35, 2);
      for (let y = 35; y <= 39; y++) for (let x = 15; x <= 20; x++) {
        const nx = (x - cx) / 2.6, ny = (y - 37.0) / 2.4;
        if (nx * nx + ny * ny > 1) continue;
        let k = sphK(nx, ny);
        if (nx < -0.2 && ny < -0.2) k = 5;
        g.set(x, y, k);
      }
      return g;
    },
    medallion() {
      // koristeellinen kaulariipus ripustuslenkillä, kohoreunalla ja keskikuviolla (32×36)
      const g = Grid(32, 36);
      const cx = 15.5, cy = 21.5;
      // ripustuslenkki (y 1..7)
      for (let y = 1; y <= 7; y++) for (let x = 11; x <= 20; x++) {
        const ox = (x - cx) / 4.2, oy = (y - 4.0) / 3.0;
        const ix = (x - cx) / 2.0, iy = (y - 4.0) / 1.4;
        if (ox * ox + oy * oy > 1 || ix * ix + iy * iy < 1) continue;
        g.set(x, y, x < cx ? 4 : (y < 4 ? 3 : 1));
      }
      // koristeellinen kannake lenkin ja riipuksen välissä (y 7..9)
      g.fill(13, 7, 6, 3, 3);
      g.fill(13, 7, 2, 3, 4); g.fill(18, 7, 1, 3, 1);
      g.set(14, 7, 5); g.set(15, 8, 4); g.set(16, 8, 2);
      // riipuksen kiekko, kohoreuna ja keskikuvio (y 9..34)
      for (let y = 9; y <= 34; y++) for (let x = 3; x <= 28; x++) {
        const dx = x - cx, dy = y - cy;
        const r = Math.hypot(dx, dy);
        if (r > 12.6) continue;
        const nx = dx / 12.6, ny = dy / 12.6;
        let k = 3;
        if (r > 10.2) {
          // ulompi kohoreuna viisteineen
          k = sphK(nx, ny);
          if (r > 11.4 && nx + ny < -0.4) k = 5;
          else if (r > 11.4 && nx + ny > 0.5) k = 1;
        } else if (r > 9.1) {
          // sisempi helminauha / ura kohoreunan vieressä
          const ang = Math.atan2(dy, dx);
          const bead = Math.sin(ang * 16) > 0;
          k = bead ? (nx + ny < 0.2 ? 4 : 2) : 1;
        } else {
          // upotettu sisäkenttä (varjo ylävasemmalla reunan alla, valo alaoikealla)
          k = (nx + ny < -0.35) ? 2 : (nx + ny > 0.45 ? 3 : 2);
          if (r > 8.1 && nx + ny < -0.25) k = 1;
          if (r > 8.1 && nx + ny > 0.35) k = 4;
          // 8-sakarainen tähtikuvio keskellä
          const ax = Math.abs(dx), ay = Math.abs(dy);
          const onCard = (ax <= 1.25 && ay <= 7.2) || (ay <= 1.25 && ax <= 7.2);
          const diag = Math.abs(ax - ay);
          const onDiag = diag <= 1.15 && r <= 6.2;
          if (onCard || onDiag) {
            k = (dx + dy < 0) ? 4 : 3;
            if (ax < 0.7 || ay < 0.7) k = (dx + dy < 1.5) ? 5 : 4;
            if ((onCard && (dx > 0.5 && ay <= 1.25 || dy > 0.5 && ax <= 1.25)) && r > 4) k = 2;
          }
          // korostettu keskuskupura
          if (r <= 2.6) {
            k = sphK(dx / 2.6, dy / 2.6);
            if (dx < 0 && dy < 0 && r < 1.6) k = 5;
          }
        }
        g.set(x, y, k);
      }
      return g;
    },
    candelabra() {
      // 3-haarainen komea kynttiläkruunu kaarevine oksineen, kynttiläkuppeineen ja jalustoineen (46×44)
      const g = Grid(46, 44);
      const cx = 22.5;
      // apuri: kynttilä + liekki + kuppi + valumalautanen
      const drawBranchTop = (bx, topY, waxH) => {
        // liekki (4×5)
        const fl = ['.o.', 'oyo', 'oyo', 'oyo', '.o.'];
        fl.forEach((row, j) => {
          for (let i = 0; i < 3; i++) if (row[i] !== '.') g.set(bx - 1 + i, topY + j, row[i] === 'y' ? 33 : 32);
        });
        // sydänlanka
        g.set(bx, topY + 5, 1);
        // kynttilän vaha
        const wy0 = topY + 6;
        for (let y = wy0; y < wy0 + waxH; y++) {
          g.set(bx - 1, y, 31); g.set(bx, y, 31); g.set(bx + 1, y, 30);
        }
        g.set(bx - 1, wy0, 30); g.set(bx + 1, wy0 + 1, 31);
        // kuppi ja leveä valumalautanen
        const cy = wy0 + waxH;
        g.fill(bx - 2, cy, 5, 2, 3); g.set(bx - 2, cy, 4); g.set(bx - 2, cy + 1, 4); g.set(bx + 2, cy, 1); g.set(bx + 2, cy + 1, 1);
        g.fill(bx - 4, cy + 2, 9, 1, 4); g.set(bx - 4, cy + 2, 5); g.set(bx + 4, cy + 2, 2);
        g.fill(bx - 3, cy + 3, 7, 1, 2); g.set(bx - 3, cy + 3, 3); g.set(bx + 3, cy + 3, 1);
      };
      // keski-, vasen ja oikea kynttilä
      drawBranchTop(22, 0, 7);
      drawBranchTop(7, 3, 7);
      drawBranchTop(38, 3, 7);
      // kaarevat sivuoksat (vasen x 7..21, oikea x 24..38)
      for (const dir of [-1, 1]) {
        const steps = 40;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          // kaareva oksa kupin alta (t=0) alas ja kaartaen keskipylvääseen (t=1)
          const ax = cx + dir * (15.0 * (1 - t) + 1.5 * t);
          const ay = 19.5 + Math.sin(t * Math.PI) * 9.5 + t * 6.5;
          const ix = Math.round(ax), iy = Math.round(ay);
          g.set(ix, iy - 1, dir < 0 ? 4 : 3);
          g.set(ix, iy, dir < 0 ? 3 : 2);
          g.set(ix, iy + 1, 1);
          if (i > 4 && i < 16 && dir < 0) g.set(ix, iy - 1, 5);
        }
        // pieni kiehkurakoriste oksan ulkokaaren alla
        const sx = Math.round(cx + dir * 11);
        g.set(sx, 28, 3); g.set(sx + dir, 28, 4); g.set(sx + dir, 29, 2); g.set(sx, 29, 1);
      }
      // sorvattu keskipylväs nuppineen (y 17..36)
      const stem = [
        [17, 2.5], [18, 1.8], [19, 1.5], [20, 2.8], [21, 3.2], [22, 2.6],
        [23, 1.6], [24, 1.8], [25, 3.0], [26, 3.8], [27, 3.5], [28, 2.4],
        [29, 1.8], [30, 1.8], [31, 2.0], [32, 3.2], [33, 3.6], [34, 2.8], [35, 2.5], [36, 3.5],
      ];
      for (const [y, hw] of stem) {
        const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
        for (let x = x0; x <= x1; x++) {
          const u = (x - x0) / Math.max(1, x1 - x0);
          let k = u < 0.25 ? 4 : (u < 0.58 ? 3 : (u < 0.85 ? 2 : 1));
          if ((y === 20 || y === 26 || y === 33) && u > 0.15 && u < 0.45) k = 5;
          if (x === x0) k = 4;
          if (x === x1) k = 1;
          g.set(x, y, k);
        }
      }
      // leveä porrastettu jalusta (y 37..43)
      for (let y = 37; y <= 43; y++) {
        const f = (y - 37) / 6;
        const hw = 4.5 + 9.2 * Math.pow(f, 0.72);
        const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
        for (let x = x0; x <= x1; x++) {
          const u = (x - x0) / Math.max(1, x1 - x0);
          let k = u < 0.18 ? 4 : (u < 0.35 ? 5 : (u < 0.65 ? 3 : (u < 0.85 ? 2 : 1)));
          if (y === 39 || y === 41) k = u < 0.5 ? 5 : (u < 0.82 ? 4 : 2);
          else if (y === 40 && (x % 3 === 0)) k = 1;
          else if (y === 43) k = 1;
          if (x === x0) k = 4;
          if (x === x1) k = 1;
          g.set(x, y, k);
        }
      }
      return g;
    },
  };

  function processGrid(src, item, quality, damaged) {
    const g = Grid(src.w, src.h);
    g.a.set(src.a);
    const seed = item.length * 131 + item.charCodeAt(0);
    const edge = (x, y) => isMetal(g.get(x, y)) && (!g.get(x - 1, y) || !g.get(x + 1, y) || !g.get(x, y - 1) || !g.get(x, y + 1));
    if (quality < 50) {
      const rough = (50 - quality) / 50;
      const orig = Uint8Array.from(g.a);
      const og = (x, y) => (x < 0 || y < 0 || x >= g.w || y >= g.h) ? 0 : orig[y * g.w + x];
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
        const k = og(x, y), hsh = hash(x, y, seed);
        if (isMetal(k)) {
          const onEdge = !og(x - 1, y) || !og(x + 1, y) || !og(x, y - 1) || !og(x, y + 1);
          if (onEdge && hsh < rough * 0.3) g.set(x, y, 0);
          else if (hsh > 1 - rough * 0.35) g.set(x, y, clamp(k === 5 ? 3 : k - 1, 1, 4));
          else if (hsh > 1 - rough * 0.5 && k < 4) g.set(x, y, k + 1);
        } else if (k === 0) {
          const nb = og(x - 1, y) || og(x + 1, y) || og(x, y - 1) || og(x, y + 1);
          if (isMetal(nb) && hsh < rough * 0.18) g.set(x, y, 2);
        }
      }
      // tylsä terä: kirkas reuna himmenee
      for (let i = 0; i < g.a.length; i++) if (g.a[i] === 5 && hash(i, seed, 2) < rough) g.a[i] = 3;
    } else if (quality >= 90) {
      for (let i = 0; i < g.a.length; i++) if (g.a[i] === 4 && hash(i, seed, 3) < 0.12) g.a[i] = 5;
    }
    if (damaged) {
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
        const k = g.get(x, y);
        if (!isMetal(k)) continue;
        const n = hash(x >> 2, y >> 2, seed + 31);
        if (n < 0.3 && hash(x, y, seed + 32) < 0.75) g.set(x, y, hash(x, y, seed + 33) < 0.5 ? 20 : 21);
        else if (k === 5) g.set(x, y, 3);
      }
      // lommot reunoille
      const edges = [];
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (edge(x, y)) edges.push([x, y]);
      for (let d = 0; d < 4 && edges.length; d++) {
        const [ex, ey] = edges[Math.floor(hash(d, seed, 34) * edges.length)];
        g.set(ex, ey, 0);
        for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = g.get(ex + ox, ey + oy); if (isMetal(k)) g.set(ex + ox, ey + oy, 1); }
      }
    }
    return g;
  }

  function gridColors(cols, heat) {
    const c = [null, cols[0], cols[1], cols[2], cols[3], mix(cols[3], '#ffffff', 0.45)];
    for (let i = 1; i <= 5; i++) c[i] = heatMix(c[i], heat);
    const m = {};
    for (let i = 1; i <= 5; i++) m[i] = c[i];
    Object.assign(m, { 10: P.w1, 11: P.w3, 12: P.w4, 13: P.leatherD, 14: P.leather, 15: '#8a5a3a', 20: heatMix(P.rust, heat * 0.8), 21: heatMix(P.rustD, heat * 0.8) });
    // 30..31 vaha, 32..33 liekki, 34..35 jalokivi, 36..38 töyhtö, 39 kiven välke, 40..43 kultakoriste
    Object.assign(m, {
      30: '#c8b890', 31: '#efe6cc', 32: P.f3, 33: P.f5, 34: '#8a1a2a', 35: '#e8505a', 36: P.wineD, 37: '#b02c38', 38: '#e86a6a', 39: '#fff6f0',
      40: heatMix('#7a5410', heat * 0.6), 41: heatMix('#b8841c', heat * 0.6), 42: heatMix('#e8b62c', heat * 0.6), 43: heatMix('#fff098', heat * 0.6),
    });
    return m;
  }
  // damaskokuvio: metalliavaimille 1..4 vaaleat ja tummat raitavariantit (5 = kirkas reuna jää ennalleen)
  function damascusPattern(colMap) {
    const L = {}, Dk = {};
    for (let k = 1; k <= 4; k++) {
      L[k] = k < 4 ? mix(colMap[k], colMap[k + 1], 0.7) : mix(colMap[4], '#ffffff', 0.3);
      Dk[k] = k > 1 ? mix(colMap[k], colMap[k - 1], 0.7) : mul(colMap[1], 0.7);
    }
    return (x, y, k) => { const v = damWave(x, y); return v > 0.5 ? L[k] : (v < -0.5 ? Dk[k] : colMap[k]); };
  }
  function renderGrid(g, colMap, pattern) {
    const [cv, c] = mk(g.w, g.h);
    for (let y = 0; y < g.h; y++) {
      let x = 0;
      while (x < g.w) {
        const k = g.a[y * g.w + x];
        if (pattern && k >= 1 && k <= 4) { c.fillStyle = pattern(x, y, k); c.fillRect(x, y, 1, 1); x++; continue; }
        let e = x + 1;
        while (e < g.w && g.a[y * g.w + e] === k) e++;
        if (k && colMap[k]) { c.fillStyle = colMap[k]; c.fillRect(x, y, e - x, 1); }
        x = e;
      }
    }
    return cv;
  }

  const gridCache = new Map(), imgCache = new Map();
  function cachePut(map, key, v) { if (map.size > 500) map.clear(); map.set(key, v); return v; }
  function blitScaled(ctx, cv, x, y, scale) {
    const w = Math.max(1, Math.round(cv.width * scale)), h = Math.max(1, Math.round(cv.height * scale));
    const old = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cv, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
    ctx.imageSmoothingEnabled = old;
  }

  function drawCrownItem(ctx, materialId, x, y, opts) {
    const scale = opts.scale == null ? 1 : +opts.scale || 1;
    const heat = clamp(+opts.heat || 0, 0, 1);
    const quality = opts.quality == null ? 100 : +opts.quality;
    const damaged = !!opts.damaged;
    const showGems = opts.gems !== false;
    const isBad = damaged || quality < 45;
    const isMaster = !damaged && quality >= 85;
    const mat = materialId || 'gold';
    const ik = 'crown|' + mat + '|' + Math.round(heat * 50) + '|' + (isBad ? 'b' : (isMaster ? 'm' : 'n')) + '|' + (showGems ? 1 : 0);
    let cv = imgCache.get(ik);
    if (!cv) {
      const W = 48, H = 36;
      const [cnv, c] = mk(W, H);
      const mc = (sh) => metalColor(mat, heat, isBad ? Math.min(sh, 1.08) : sh);
      const curve = (px) => Math.round(2.4 * (1 - Math.pow((px - 23.5) / 20, 2)));
      const bandShade = (px) => {
        const u = (px - 4) / 39;
        if (u < 0.14) return 0.65;
        if (u < 0.36) return 1.38;
        if (u < 0.64) return 1.05;
        if (u < 0.84) return 0.72;
        return 0.42;
      };
      // sisäpuolen tumma takakaari (3D-syvyys)
      for (let px = 7; px <= 40; px++) {
        const by = 17 - Math.round(2.0 * (1 - Math.pow((px - 23.5) / 17, 2)));
        R(c, px, by, 1, 5, mc(0.26));
        R(c, px, by, 1, 1, mc(0.45));
      }
      // 5 sakaraa kärkihelmineen
      const spikes = [
        { x: 6.5, topY: 10, baseW: 4.0, tilt: -0.20, pearl: 1 },
        { x: 14.5, topY: 7, baseW: 4.6, tilt: -0.07, pearl: 1 },
        { x: 23.5, topY: 4, baseW: 5.6, tilt: 0.0, pearl: 2 },
        { x: 32.5, topY: 7, baseW: 4.6, tilt: 0.07, pearl: 1 },
        { x: 40.5, topY: 10, baseW: 4.0, tilt: 0.20, pearl: 1 },
      ];
      // sakaroiden välinen kaareva yläkaulus
      for (let px = 5; px <= 42; px++) {
        const cy = curve(px);
        const sh = bandShade(px);
        R(c, px, 17 + cy, 1, 3, mc(sh * 0.92));
        R(c, px, 17 + cy, 1, 1, mc(Math.min(1.5, sh + 0.3)));
      }
      spikes.forEach((sp, si) => {
        const baseY = 20 + curve(sp.x);
        const span = Math.max(1, baseY - sp.topY);
        for (let py = sp.topY; py <= baseY; py++) {
          const f = (py - sp.topY) / span;
          let hw = 0.9 + sp.baseW * Math.pow(f, 0.82);
          if (si === 2 && f > 0.22 && f < 0.44) hw += 0.9 * Math.sin(((f - 0.22) / 0.22) * Math.PI);
          const sx = sp.x + sp.tilt * (baseY - py);
          const x0 = Math.round(sx - hw), x1 = Math.round(sx + hw);
          for (let px = x0; px <= x1; px++) {
            const rel = (px - x0) / Math.max(1, x1 - x0);
            let sh = rel < 0.22 ? 1.45 : (rel < 0.52 ? 1.16 : (rel < 0.82 ? 0.82 : 0.45));
            if (si === 2 && Math.abs(px - sx) < 0.8 && f > 0.15) sh = 1.48;
            if (si >= 3) sh *= 0.88;
            R(c, px, py, 1, 1, mc(sh));
          }
        }
        // kärkihelmi
        const tx = Math.round(sp.x + sp.tilt * (baseY - sp.topY));
        const ty = sp.topY - 1;
        if (sp.pearl === 2) {
          R(c, tx - 1, ty - 2, 3, 4, mc(1.18));
          R(c, tx - 2, ty - 1, 5, 2, mc(1.12));
          R(c, tx - 1, ty - 2, 2, 2, mc(1.5));
          R(c, tx + 1, ty, 1, 2, mc(0.5));
          if (!isBad) R(c, tx - 1, ty - 2, 1, 1, '#fffbe8');
        } else {
          R(c, tx - 1, ty - 1, 3, 3, mc(1.1));
          R(c, tx - 1, ty - 1, 2, 1, mc(1.48));
          R(c, tx + 1, ty + 1, 1, 1, mc(0.48));
          if (!isBad && si < 3) R(c, tx - 1, ty - 1, 1, 1, '#fffbe8');
        }
      });
      // kaareva kruunukehä ylä- ja alareunuksineen
      for (let px = 4; px <= 43; px++) {
        const cy = curve(px);
        const sh = bandShade(px);
        const edge = (px === 4 || px === 43);
        // yläreunus helminauhana
        R(c, px, 19 + cy, 1, 2, edge ? mc(0.35) : mc(Math.min(1.5, sh + 0.3)));
        R(c, px, 21 + cy, 1, 1, mc(sh * 0.55));
        if (!edge && (px % 3 === 0)) R(c, px, 19 + cy, 1, 1, mc(1.5));
        // kehän pääpinta
        R(c, px, 22 + cy, 1, 8, edge ? mc(0.32) : mc(sh));
        if (!edge) {
          R(c, px, 22 + cy, 1, 1, mc(Math.min(1.5, sh + 0.16)));
          R(c, px, 29 + cy, 1, 1, mc(sh * 0.68));
        }
        // alareunus
        R(c, px, 30 + cy, 1, 2, edge ? mc(0.28) : mc(Math.min(1.5, sh + 0.22)));
        R(c, px, 32 + cy, 1, 1, mc(0.28));
      }
      // vauriot / kolhut huonolla laadulla
      if (isBad) {
        R(c, 18, 20, 2, 2, mc(0.2)); R(c, 30, 30, 3, 1, mc(0.2));
        R(c, 10, 28, 2, 1, mc(0.25)); R(c, 36, 21, 2, 2, mc(0.22));
      }
      // jalokivet (keskellä iso punainen rubiini, sivuilla siniset safiirit ja vihreät smaragdit)
      if (showGems) {
        const dim = (col) => (isBad ? mix(col, '#3a3234', 0.45) : col);
        const drawGem = (gx, gy, gw, gh, dark, mid, hi, spec, cracked) => {
          // kultainen istutuskehys ja kynnet
          R(c, gx - 1, gy - 1, gw + 2, gh + 2, mc(0.45));
          R(c, gx - 1, gy - 1, 2, 1, mc(1.45)); R(c, gx + gw - 1, gy - 1, 2, 1, mc(1.3));
          R(c, gx - 1, gy + gh, 2, 1, mc(1.1)); R(c, gx + gw - 1, gy + gh, 2, 1, mc(0.8));
          // fasetoitu jalokivi
          R(c, gx, gy, gw, gh, dim(dark));
          if (gw > 2 && gh > 2) R(c, gx + 1, gy + 1, gw - 2, gh - 2, dim(mid));
          else R(c, gx, gy, gw - 1, gh - 1, dim(mid));
          R(c, gx, gy, Math.max(1, Math.floor(gw * 0.5)), Math.max(1, Math.floor(gh * 0.45)), dim(hi));
          if (!cracked) R(c, gx + (gw >= 5 ? 1 : 0), gy + (gh >= 6 ? 1 : 0), 1, 1, isBad ? dim(spec) : spec);
          if (cracked) {
            R(c, gx + 1, gy, 1, 2, '#1a1214');
            R(c, gx + 2, gy + 2, 1, 2, '#1a1214');
          }
        };
        // keskimmäinen suuri rubiini
        drawGem(21, 24, 6, 6, '#8a1020', '#d92638', '#ff6b7a', '#ffe0e4', false);
        // kaksi sinistä safiiria (huonolla laadulla oikea safiiri vinossa ja halki)
        drawGem(12, 24, 4, 5, '#123080', '#2255cc', '#66aaff', '#d8eeff', false);
        drawGem(32 + (isBad ? 1 : 0), 24 + (isBad ? 1 : 0), 4, 5, '#123080', '#2255cc', '#66aaff', '#d8eeff', isBad);
        // kaksi vihreää smaragdia
        drawGem(6, 23, 3, 4, '#0e4f28', '#1f8f4a', '#6ee095', '#d8ffe6', false);
        drawGem(39, 23, 3, 4, '#0e4f28', '#1f8f4a', '#6ee095', '#d8ffe6', isBad);
      }
      // mestariteoksen kirkkaat valkoiset kiiltotähdet jalokivissä
      if (isMaster) {
        const star = (sx, sy) => {
          R(c, sx - 1, sy, 3, 1, '#fff8d8'); R(c, sx, sy - 1, 1, 3, '#fff8d8');
          R(c, sx, sy, 1, 1, '#ffffff');
        };
        if (showGems) {
          star(22, 25);
          star(13, 25);
          star(33, 25);
        }
        star(23, 2);
        star(14, 19);
      }
      cv = cachePut(imgCache, ik, cnv);
    }
    blitScaled(ctx, cv, x, y, scale);
  }

  function drawItem(ctx, itemId, materialId, x, y, opts = {}) {
    opts = opts || {};
    if (itemId === 'crown') {
      drawCrownItem(ctx, materialId, x, y, opts);
      return;
    }
    const scale = opts.scale == null ? 1 : +opts.scale || 1;
    const heat = clamp(+opts.heat || 0, 0, 1);
    const quality = opts.quality == null ? 100 : +opts.quality;
    const damaged = !!opts.damaged;
    if (!ITEM_SHAPES[itemId]) itemId = 'nails';
    const qb = quality < 50 ? 'r' + Math.round(quality / 5) : (quality >= 90 ? 'hi' : 'ok');
    const gk = itemId + '|' + qb + '|' + (damaged ? 1 : 0);
    let g = gridCache.get(gk);
    if (!g) g = cachePut(gridCache, gk, processGrid(ITEM_SHAPES[itemId](), itemId, quality, damaged));
    const cols = matCols(materialId);
    const dam = materialId === 'damascus';
    const ik = gk + '|' + cols.join('') + '|' + Math.round(heat * 50) + (dam ? '|d' : '');
    let cv = imgCache.get(ik);
    if (!cv) {
      const cm = gridColors(cols, heat);
      cv = cachePut(imgCache, ik, renderGrid(g, cm, dam ? damascusPattern(cm) : null));
    }
    blitScaled(ctx, cv, x, y, scale);
  }
  // mitat scale 1:llä (leveys, korkeus)
  const sz = (w, h) => { const a = [w, h]; a.w = w; a.h = h; return a; };
  const CROWN_SIZE = sz(48, 36);
  const ITEM_SIZE = {
    nails: [24, 26], horseshoe: [30, 30], axe: [30, 36], sword: [66, 15],
    shovel: [24, 36], sickle: [30, 32], key: [36, 16], dagger: [40, 11], spear: [46, 13],
    mace: [28, 34], candle: [22, 38], hinge: [42, 18], helmet: [36, 30], mail: [40, 36],
    spurs: [36, 20], ring: [22, 24], waraxe: [40, 38], knightsword: [76, 17], tourneyhelm: [38, 38],
    crown: CROWN_SIZE,
    courierShoe: sz(34, 34), lanceTip: sz(64, 22), chalice: sz(34, 44), marshalBlade: sz(68, 22),
    cauldron: sz(40, 38), bell: sz(36, 40), medallion: sz(32, 36), candelabra: sz(46, 44),
  };

  // harkot: (x,y) = pinon alareunan keskikohta
  function ingotGrid(units) {
    const caps = [3, 2, 1, 1, 1, 1];
    const rows = [];
    let left = Math.max(1, units | 0);
    for (let r = 0; left > 0 && r < caps.length; r++) { const n = Math.min(caps[r], left); rows.push(n); left -= n; }
    if (left > 0) rows[0] += left;
    const IW = 16, IH = 7;
    const W = Math.max(...rows) * (IW + 1), H = rows.length * IH;
    const g = Grid(W, H);
    rows.forEach((n, r) => {
      const rowW = n * (IW + 1) - 1;
      const x0 = Math.floor((W - rowW) / 2);
      const y0 = H - (r + 1) * IH;
      for (let i = 0; i < n; i++) {
        const ix = x0 + i * (IW + 1);
        g.fill(ix + 2, y0, IW - 4, 1, 5); g.fill(ix + 1, y0 + 1, IW - 2, 1, 4);
        g.fill(ix, y0 + 2, IW, 4, 3); g.fill(ix, y0 + 2, 1, 4, 4); g.fill(ix + IW - 2, y0 + 2, 2, 4, 2);
        g.fill(ix, y0 + 6, IW, 1, 1);
        g.set(ix + 4, y0 + 3, 2); g.set(ix + 5, y0 + 3, 2); // leima
      }
    });
    return g;
  }
  function drawIngot(ctx, materialId, x, y, heat = 0, units = 1) {
    units = clamp(Math.round(+units || 1), 1, 12);
    heat = clamp(+heat || 0, 0, 1);
    const gk = 'ingot|' + units;
    let g = gridCache.get(gk);
    if (!g) g = cachePut(gridCache, gk, ingotGrid(units));
    const cols = matCols(materialId);
    const dam = materialId === 'damascus';
    const ik = gk + '|' + cols.join('') + '|' + Math.round(heat * 50) + (dam ? '|d' : '');
    let cv = imgCache.get(ik);
    if (!cv) {
      const cm = gridColors(cols, heat);
      cv = cachePut(imgCache, ik, renderGrid(g, cm, dam ? damascusPattern(cm) : null));
    }
    ctx.drawImage(cv, Math.round(x - cv.width / 2), Math.round(y - cv.height));
  }
  // työkappale: varjostettu metallitanko suorakulmioon (x,y = vasen yläkulma)
  function drawBar(ctx, materialId, x, y, w, h, heat = 0) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    if (w <= 0 || h <= 0) return;
    R(ctx, x, y, w, h, metalColor(materialId, heat, 1));
    R(ctx, x, y, w, 1, metalColor(materialId, heat, 1.5));
    if (h > 3) R(ctx, x, y + 1, w, 1, metalColor(materialId, heat, 1.25));
    if (h > 2) R(ctx, x, y + h - 1, w, 1, metalColor(materialId, heat, 0.3));
    if (h > 5) R(ctx, x, y + h - 2, w, 1, metalColor(materialId, heat, 0.65));
    R(ctx, x, y, 1, h, metalColor(materialId, heat, 1.2));
    R(ctx, x + w - 1, y, 1, h, metalColor(materialId, heat, 0.5));
    // damasko: aaltoileva kerroskuvio sisäpintaan (rajattu pinta-ala, piirretään joka frame)
    if (materialId === 'damascus' && h > 4 && w > 2 && w * h <= 8000) {
      const lc = metalColor(materialId, heat, 1.35), dc = metalColor(materialId, heat, 0.6);
      for (let j = 2; j < h - 2; j++) for (let i = 1; i < w - 1; i++) {
        const v = damWave(i, j);
        if (v > 0.6) R(ctx, x + i, y + j, 1, 1, lc);
        else if (v < -0.6) R(ctx, x + i, y + j, 1, 1, dc);
      }
    }
  }

  // ---------------------------------------------------------------- TYÖKALUT
  // (x,y) = työkalun keskikohta; opts {scale=1, t=0, squeeze=0 (palkeet), glow (ahjo)}
  function drawTool(ctx, name, x, y, opts = {}) {
    opts = opts || {};
    const s = opts.scale == null ? 1 : +opts.scale || 1;
    const t = +opts.t || 0;
    const X = Math.round(x), Y = Math.round(y);
    const q = (x0, y0, w, h, col) => {
      const ax = Math.round(X + x0 * s), ay = Math.round(Y + y0 * s);
      R(ctx, ax, ay, Math.round(X + (x0 + w) * s) - ax, Math.round(Y + (y0 + h) * s) - ay, col);
    };
    switch (name) {
      case 'hammer':
        q(-1, -6, 3, 20, P.w3); q(-1, -6, 1, 20, P.w4); q(1, -6, 1, 20, P.w1); q(-1, 11, 3, 3, P.w2);
        q(-8, -13, 15, 7, P.m2); q(-8, -13, 15, 1, P.m3); q(-8, -7, 15, 1, P.m0); q(-8, -13, 1, 7, P.m3);
        q(5, -13, 2, 7, P.m1); q(-9, -12, 1, 5, P.m1); q(-1, -13, 3, 1, P.w2);
        break;
      case 'tongs': {
        const lv = clamp(Math.floor(+opts.level || 0), 0, 3);
        if (lv >= 1) {
          // paremmat pihdit: pultinpitäjäleuat, messinkiniitti, (2+) nahkakääre, (3) lukitusrengas
          q(-4, -15, 2, 10, P.m2); q(-4, -15, 1, 10, P.m3);
          q(2, -15, 2, 10, P.m1); q(3, -15, 1, 10, P.m0);
          q(-3, -17, 2, 2, P.m2); q(-3, -17, 2, 1, P.m3); q(1, -17, 2, 2, P.m1);
          q(-5, -11, 1, 3, P.m2); q(4, -11, 1, 3, P.m1);
          q(-3, -6, 6, 4, P.m2); q(-3, -6, 6, 1, P.m3); q(-1, -5, 2, 2, P.gold); q(-1, -5, 1, 1, '#ffe9a0');
          for (let j = -2; j < 17; j++) {
            const sp = Math.floor((j + 2) / 6);
            q(-3 - sp, j, 2, 1, P.m1); q(-3 - sp, j, 1, 1, P.m3);
            q(1 + sp, j, 2, 1, P.m1); q(2 + sp, j, 1, 1, P.m0);
          }
          if (lv >= 2) for (let j = 8; j < 15; j++) {
            const sp = Math.floor((j + 2) / 6), col = j % 2 ? P.leather : P.leatherD;
            q(-3 - sp, j, 2, 1, col); q(1 + sp, j, 2, 1, col);
          }
          if (lv >= 3) { q(-4, 2, 8, 1, P.gold); q(-4, 4, 8, 1, P.goldD); q(-4, 2, 1, 3, P.gold); q(3, 2, 1, 3, P.goldD); }
          break;
        }
        q(-3, -15, 2, 11, P.m1); q(1, -15, 2, 11, P.m1); q(-3, -15, 1, 11, P.m2);
        q(-2, -16, 2, 2, P.m1); q(0, -16, 2, 2, P.m1);
        for (let j = -3; j < 15; j++) {
          const sp = Math.floor((j + 3) / 5);
          q(-3 - sp, j, 2, 1, P.m1); q(-3 - sp, j, 1, 1, P.m2);
          q(1 + sp, j, 2, 1, P.m1); q(2 + sp, j, 1, 1, P.m0);
        }
        q(-2, -5, 4, 3, P.m2); q(-1, -4, 2, 1, P.m3);
        break;
      }
      case 'bellows': {
        const sq = clamp(+opts.squeeze || 0, 0, 1);
        const lift = Math.round((1 - sq) * 4);
        for (let i = 0; i < 22; i++) {
          const f = 1 - i / 22;
          const top = Math.round(-2 - (4 + lift) * f), bot = Math.round(2 + 5 * f);
          q(-13 + i, top, 1, bot - top, (i + lift) % 6 < 1 ? P.leatherD : P.leather);
          q(-13 + i, top - 1, 1, 1, P.w3); q(-13 + i, bot, 1, 1, P.w2);
        }
        q(9, -1, 7, 3, P.m2); q(9, -1, 7, 1, P.m3);
        q(-17, -8 - lift, 6, 2, P.w4); q(-17, 5, 6, 2, P.w2);
        break;
      }
      case 'anvil':
        q(-11, -10, 24, 4, P.m2); q(-11, -10, 24, 1, P.m4); q(-11, -7, 24, 1, P.m1);
        for (let i = 0; i < 7; i++) q(-18 + i, -10 + (i < 3 ? 1 : 0), 1, Math.max(1, 1 + Math.floor(i / 2)), P.m2);
        q(-18, -9, 3, 1, P.m3);
        q(13, -10, 4, 4, P.m1); q(13, -10, 4, 1, P.m3);
        q(-5, -6, 12, 7, P.m1); q(-5, -6, 2, 7, P.m2); q(5, -6, 2, 7, P.m0);
        q(-10, 1, 22, 4, P.m1); q(-10, 1, 22, 1, P.m2); q(-12, 5, 26, 3, P.m0); q(-12, 5, 26, 1, P.m1);
        break;
      case 'bucket':
        for (let j = 0; j < 14; j++) {
          const hw = 9 - Math.floor(j / 5);
          q(-hw, -4 + j, hw * 2, 1, P.w3);
          q(-hw, -4 + j, 2, 1, P.w4); q(hw - 2, -4 + j, 2, 1, P.w1);
          for (let k = -hw + 4; k < hw - 2; k += 4) q(k, -4 + j, 1, 1, P.w2);
        }
        q(-9, -4, 18, 2, P.water); q(-7, -4, 10, 1, P.waterL); q(-9, -5, 18, 1, P.w4);
        q(-9, -1, 18, 2, P.m1); q(-8, 6, 16, 2, P.m1);
        for (let i = 0; i < 9; i++) { const dy = Math.round(-Math.sqrt(Math.max(0, 81 - (i * 2 - 8) * (i * 2 - 8))) * 0.7); q(-9 + i * 2, -6 + dy, 2, 1, P.m2); }
        break;
      case 'grindstone': {
        q(-12, 6, 3, 9, P.w2); q(10, 6, 3, 9, P.w2); q(-14, 4, 28, 3, P.w3); q(-14, 4, 28, 1, P.w5);
        // pieni rasteroitu kiekko
        const r = 9, cy = -4;
        for (let dy = -r; dy <= r; dy++) {
          const hw = Math.floor(Math.sqrt(r * r - dy * dy) + 0.35);
          q(-hw, cy + dy, hw * 2 + 1, 1, dy < -5 ? '#a39886' : (dy > 5 ? '#5c5448' : '#857b6d'));
        }
        const a = t * 4;
        for (let k = 0; k < 4; k++) q(Math.round(Math.cos(a + k * 1.57) * 6), cy + Math.round(Math.sin(a + k * 1.57) * 6), 2, 2, '#4e4840');
        q(-1, cy - 1, 3, 3, P.m2);
        q(9, cy, 6, 2, P.m1); q(14, cy - 3, 2, 6, P.w4);
        break;
      }
      case 'forge': {
        const gl = opts.glow == null ? flick(t) : clamp(+opts.glow, 0, 1);
        q(-6, -16, 12, 6, P.s1); q(-14, -10, 28, 4, P.s2); q(-14, -10, 28, 1, P.s4);
        q(-13, -6, 26, 8, P.k1);
        for (let i = 0; i < 6; i++) q(-11 + i * 4, -2 - (i % 2), 4, 3, heatColor(0.45 + gl * 0.4 * (0.6 + 0.4 * Math.sin(t * 5 + i * 1.7))));
        q(-16, 2, 32, 13, P.s2); q(-16, 2, 32, 2, P.s4); q(-16, 2, 2, 13, P.s3); q(14, 2, 2, 13, P.s0);
        for (let i = 0; i < 3; i++) q(-14 + i * 10, 8, 9, 1, P.s1);
        q(-4, 9, 8, 6, P.k0);
        break;
      }
      case 'coal': {
        // avoin säkkikangassäkki täynnä kivihiiltä
        const B0 = '#5e4c32', B1 = '#8a7450', B2 = '#ae9670', BW = '#76623f';
        for (let j = -7; j < 13; j++) {
          const hw = j < 3 ? 9 : (j < 10 ? 10 : 19 - j);
          q(-hw, j, hw * 2, 1, B1);
          q(-hw, j, 2, 1, B2); q(hw - 3, j, 3, 1, B0);
          for (let i = -hw + 3; i < hw - 4; i += 3) if (((i + j) & 1) === 0) q(i, j, 1, 1, BW);
        }
        q(-10, -10, 20, 3, B2); q(-10, -10, 20, 1, '#c4ae86'); q(-10, -8, 20, 1, B0); q(7, -10, 3, 3, B1);
        // hiilikeko suulla
        q(-7, -13, 4, 3, P.k2); q(-3, -14, 5, 4, P.k1); q(2, -13, 4, 3, P.k2); q(5, -12, 3, 2, P.k1); q(-8, -11, 16, 1, P.k1);
        q(-2, -14, 2, 1, '#4a4448'); q(3, -13, 1, 1, '#4a4448'); q(-6, -13, 1, 1, '#3e383a');
        // paikka ja leima
        q(3, 2, 5, 5, B0); q(3, 2, 5, 1, BW); q(-5, 0, 1, 3, B0); q(-6, 1, 3, 1, B0);
        q(-9, 12, 18, 1, B0);
        // irtohiiliä maassa
        q(10, 10, 3, 2, P.k1); q(11, 10, 1, 1, '#3e383a'); q(-13, 11, 3, 2, P.k2);
        break;
      }
      case 'oil': {
        // matala rautainen öljyallas; (2+) messinkivanne, (3) kauha
        const lv = clamp(Math.floor(+opts.level || 0), 0, 3);
        const O0 = '#241a06', O1 = '#4a3a12', O2 = '#7a6020', O3 = '#c8a040';
        q(-11, 8, 3, 3, P.m0); q(8, 8, 3, 3, P.m0);
        for (let j = -2; j < 9; j++) {
          const hw = 13 - Math.max(0, j - 3);
          q(-hw, j, hw * 2, 1, P.m1);
          q(-hw, j, 2, 1, P.m2); q(hw - 3, j, 3, 1, P.m0);
        }
        q(-13, -9, 26, 1, P.m1);
        q(-14, -8, 28, 4, O1); q(-14, -8, 28, 1, O0); q(-14, -8, 1, 4, P.m2); q(13, -8, 1, 4, P.m0);
        q(-9, -6, 9, 1, O2); q(-7, -6, 3, 1, O3); q(3, -5, 4, 1, O2);
        q(-14, -4, 28, 2, P.m3); q(-14, -3, 28, 1, P.m2);
        const band = lv >= 2 ? [P.gold, '#ffe9a0', P.goldD] : [P.m2, P.m3, P.m0];
        q(-13, 1, 26, 2, band[0]); q(-13, 1, 26, 1, band[1]); q(-13, 3, 26, 1, band[2]);
        for (let i = -11; i < 12; i += 5) q(i, 2, 1, 1, P.m4);
        q(-17, -5, 3, 1, P.m2); q(-17, -5, 1, 5, P.m2); q(-17, -1, 3, 1, P.m1);
        q(14, -5, 3, 1, P.m2); q(16, -5, 1, 5, P.m1); q(14, -1, 3, 1, P.m1);
        q(6, -2, 1, 3, O1); q(6, 1, 1, 1, O2);                // valuma reunan yli
        if (lv >= 3) { q(-4, -14, 2, 10, P.w3); q(-4, -14, 1, 10, P.w4); q(-6, -6, 6, 2, P.m2); }
        break;
      }
      case 'molds': {
        // tuurna (kartio) ja muottiharkko urineen
        for (let j = 0; j < 22; j++) {
          const hw = Math.floor(j / 5);
          q(9 - hw, -12 + j, hw * 2 + 2, 1, P.m1); q(9 - hw, -12 + j, 1, 1, P.m3); q(10 + hw, -12 + j, 1, 1, P.m0);
        }
        q(9, -13, 2, 1, P.m2);
        q(-14, -6, 22, 6, P.m2); q(-14, -6, 22, 1, P.m3); q(-14, -6, 1, 6, P.m3);
        q(-11, -4, 3, 2, P.k0); q(-6, -4, 2, 2, P.k0); q(-2, -5, 3, 3, P.k0); q(-1, -5, 1, 1, P.k2); q(3, -3, 4, 1, P.k0);
        q(-10, -2, 2, 1, P.m3); q(-5, -2, 1, 1, P.m3); q(-1, -2, 2, 1, P.m3);
        q(-14, 0, 22, 9, P.m1); q(-14, 0, 22, 1, P.m3); q(-14, 0, 1, 9, P.m2);
        for (const [ux, uw] of [[-12, 4], [-6, 3], [-1, 5], [5, 2]]) { q(ux, 0, uw, 2, P.k1); q(ux + 1, 2, Math.max(1, uw - 2), 1, P.k1); q(ux, 0, 1, 2, P.m0); }
        q(-12, 5, 18, 1, P.m0); q(8, -5, 3, 14, P.m0); q(8, -5, 1, 14, P.m1); q(8, -6, 2, 1, P.m2);
        q(-15, 9, 27, 1, P.k1);
        break;
      }
      default:
        q(-6, -6, 12, 12, P.m1);
    }
  }

  // ---------------------------------------------------------------- KUVAKKEET 9×9
  const ICONS = {
    coin: { o: false, pal: { k: '#3a2408', y: P.gold, Y: '#ffe9a0', d: P.goldD }, rows: [
      '..kkkkk..', '.kYYYyyk.', 'kYYyyyydk', 'kYyydyydk', 'kyyydyydk', 'kyyydyydk', 'kyyyyyddk', '.kydddyk.', '..kkkkk..'] },
    star: { o: true, pal: { y: P.gold, Y: '#ffe9a0', d: P.goldD }, rows: [
      '....y....', '....y....', '...yYy...', 'yyyyYyyyy', '.yyYyyyd.', '..yyyyd..', '..yydyy..', '.yyd.dyy.', '.yd...dy.'] },
    clock: { o: false, pal: { k: '#2a1e18', c: P.cream, h: P.k1 }, rows: [
      '..kkkkk..', '.kccccck.', 'kccchccck', 'kccchccck', 'kccchhhck', 'kccccccck', 'kccccccck', '.kccccck.', '..kkkkk..'] },
    heart: { o: true, pal: { r: '#c0303a', R: '#f08080', x: '#7a1a22' }, rows: [
      '.........', '..rr.rr..', '.rRrrrrr.', '.rRrrrrr.', '.rrrrrrx.', '..rrrrx..', '...rrx...', '....x....', '.........'] },
    fire: { o: true, pal: { f: P.f2, o: P.f3, y: P.f4, Y: P.f5 }, rows: [
      '....f....', '...ff..f.', '..ffo.ff.', '.ffoofff.', '.fooyoff.', '.foyyyof.', '.fyyYyyf.', '..fyyyf..', '.........'] },
    water: { o: true, pal: { b: '#4f9cc4', W: '#cfeaf4', D: '#2f5c73' }, rows: [
      '....b....', '...bb....', '...bbb...', '..bWbbb..', '.bWbbbbb.', '.bWbbbbD.', '.bbbbbbD.', '..bbbDD..', '.........'] },
    hammer: { o: true, pal: { M: P.m4, m: P.m2, n: P.m1, w: P.w4, v: P.w2 }, rows: [
      '.........', '.MMMMMm..', '.mmmmmmn.', '....wv...', '....wv...', '....wv...', '....wv...', '....wv...', '.........'] },
  };
  // laajennus 2: resepti (pergamenttirulla sinettineen), kirja, kukkaro
  ICONS.scroll = { o: true, pal: { P: '#f6ecd0', p: '#e8d6ae', d: '#b89a6a', l: '#6a4a2a', r: '#a8303a', R: '#e05a5a' }, rows: [
    '.........', '.dPPPPPd.', '..ppppp..', '..pllll..', '..ppppp..', '..plllp..', '..pppRr..', '.dPPPPrd.', '.........'] };
  ICONS.book = { o: true, pal: { s: P.wineD, b: P.wine, B: '#9c3a48', g: P.gold, p: P.cream, q: '#c8b890' }, rows: [
    '.........', '.sBBBBB..', '.sbbbbbp.', '.sbgggbp.', '.sbgbgbp.', '.sbgggbp.', '.sbbbbbp.', '..qqqqqq.', '.........'] };
  ICONS.pouch = { o: true, pal: { t: P.ochre, l: P.leather, L: '#8a5a3a', D: P.leatherD, g: P.gold }, rows: [
    '.........', '..t...t..', '...tlt...', '...lLl...', '..lLlll..', '.lLllglD.', '.llllllD.', '..lDDDD..', '.........'] };
  ICONS.starEmpty = { o: true, outline: '#857670', pal: { y: '#3b3134', Y: '#4f4442', d: '#2b2426' }, rows: ICONS.star.rows };
  // laajennus 4: kuninkaan kruunu ja jalokivi
  ICONS.crown = { o: true, pal: { Y: '#fff098', y: P.gold, d: P.goldD, r: '#e03040' }, rows: [
    '.........',
    '....Y....',
    '.Y..y..Y.',
    '.yYyyYyy.',
    '.yyyyyyd.',
    '.yyryydd.',
    '.ydddddd.',
    '.........',
    '.........'] };
  ICONS.gem = { o: true, pal: { W: '#ffffff', R: '#ff7080', r: '#d92638', d: '#7a1020' }, rows: [
    '.........',
    '..RRRRR..',
    '.RWRrrrd.',
    '.RRrrrrd.',
    '..rrrrd..',
    '...rrd...',
    '....d....',
    '.........',
    '.........'] };
  const iconCache = {};
  function iconCanvas(name) {
    if (iconCache[name]) return iconCache[name];
    const ic = ICONS[name];
    if (!ic) return null;
    const [cv, c] = mk(9, 9);
    const filled = (x, y) => x >= 0 && y >= 0 && x < 9 && y < 9 && ic.rows[y][x] !== '.';
    for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) {
      const ch = ic.rows[y][x];
      if (ch !== '.') R(c, x, y, 1, 1, ic.pal[ch] || '#ff00ff');
      else if (ic.o && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) R(c, x, y, 1, 1, ic.outline || '#140e10');
    }
    iconCache[name] = cv;
    return cv;
  }
  // (x,y) = vasen yläkulma; scale kokonaisluku (valinnainen)
  function drawIcon(ctx, name, x, y, scale = 1) {
    const cv = iconCanvas(name);
    if (!cv) return;
    const sc = Math.max(1, Math.round(+scale || 1));
    const old = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cv, Math.round(x), Math.round(y), 9 * sc, 9 * sc);
    ctx.imageSmoothingEnabled = old;
  }

  // ---------------------------------------------------------------- vienti
  S.spr = {
    heatColor, metalColor,
    drawShopBG, drawCounter,
    drawWorkshopBG, drawQuenchFront,
    makeLook, drawCustomer,
    drawItem, drawIngot, drawBar, drawTool, drawIcon,
    STATION, ITEM_SIZE, STYLES,
    CUSTOMER_SIZE: { w: 56, h: 114, headTop: 98, counterY: 255, shopFeetY: 275 },
    PALETTE: P,
  };
})();
