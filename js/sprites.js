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
  function matCols(id) {
    const D = S.data;
    const m = D && D.MATERIALS && D.MATERIALS[id];
    const c = m && m.colors;
    return (Array.isArray(c) && c.length >= 4) ? c : FALLBACK_COLS;
  }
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
  let shopCache = null, counterCache = null;

  function buildShop() {
    const [cv, c] = mk(640, 360);
    stoneWall(c, 0, 0, 640, 228, 11);
    vshade(c, 0, 0, 640, 70, P.k1, 0.55, 0.0);           // savun tummentama yläosa
    // lattia
    plankFloor(c, 0, 226, 640, 134, 12);
    R(c, 0, 226, 640, 2, P.k1);
    vshade(c, 0, 228, 640, 12, P.k0, 0.5, 0);
    // kattoparru ja pylväät
    beam(c, 0, 20, 640, 11);
    post(c, 0, 31, 12, 196);
    post(c, 230, 31, 10, 196);
    post(c, 628, 31, 12, 196);

    // ikkuna
    const wx = 40, wy = 62, ww = 84, wh = 74;
    R(c, wx - 6, wy - 6, ww + 12, wh + 12, P.w1);
    R(c, wx - 5, wy - 5, ww + 10, 1, P.w3);
    outside(c, wx, wy, ww, wh, 128);
    // puu ikkunan takana
    disc(c, wx + 62, wy + 34, 12, P.leafD); disc(c, wx + 60, wy + 31, 10, P.leaf); disc(c, wx + 57, wy + 28, 4, P.grass);
    R(c, wx + 61, wy + 44, 3, 30, P.w2);
    R(c, wx + ww / 2 - 2, wy, 4, wh, P.w2); R(c, wx, wy + wh / 2 - 2, ww, 4, P.w2);
    R(c, wx + ww / 2 - 2, wy, 1, wh, P.w4); R(c, wx, wy + wh / 2 - 2, ww, 1, P.w4);
    R(c, wx - 10, wy + wh + 4, ww + 20, 5, P.w3); R(c, wx - 10, wy + wh + 4, ww + 20, 1, P.w5); R(c, wx - 10, wy + wh + 8, ww + 20, 2, P.w0);
    // ikkunan valo seinällä ja lattialla
    for (let j = 0; j < 70; j++) dither(c, wx + 4 + Math.floor(j * 0.6), wy + wh + 10 + j, ww - 8, 1, '#e9d2a2', 0.14 * (1 - j / 70));
    dither(c, 52, 230, 120, 20, '#e2c494', 0.22);
    // ruukku ikkunalaudalla
    R(c, wx + 6, wy + wh - 4, 9, 8, P.rust); R(c, wx + 6, wy + wh - 4, 9, 1, '#b0623a'); R(c, wx + 8, wy + wh - 10, 2, 6, P.leaf); R(c, wx + 11, wy + wh - 8, 2, 4, P.grass);

    // avoin ovi
    const dx = 150, dy = 92, dw = 66, dh = 135;
    R(c, dx - 7, dy - 9, dw + 14, dh + 9, P.w1);
    outside(c, dx, dy, dw, dh, 170);
    // kadun toisella puolella ristikkotalo
    R(c, dx, dy + 40, dw, 70, '#c9b48e');
    R(c, dx, dy + 34, dw, 7, '#6e3b28'); R(c, dx, dy + 34, dw, 1, '#8e5236');
    for (let i = 0; i < dw; i += 22) R(c, dx + i + 4, dy + 41, 3, 69, P.w1);
    R(c, dx, dy + 70, dw, 3, P.w1);
    R(c, dx + 30, dy + 50, 10, 12, P.k2); R(c, dx + 34, dy + 50, 1, 12, P.w2);
    R(c, dx, dy + 110, dw, dh - 110, '#7b6a52');
    for (let k = 0; k < 40; k++) R(c, dx + Math.floor(hash(k, 9) * (dw - 3)), dy + 112 + Math.floor(hash(k, 10) * (dh - 114)), 3, 1, '#5f5040');
    // valoa ovelta lattialle
    dither(c, dx - 4, 228, dw + 26, 24, '#e2c494', 0.18);
    // karmit + kamana + auki kääntynyt ovilehti
    R(c, dx - 7, dy - 9, dw + 14, 9, P.w2); R(c, dx - 7, dy - 9, dw + 14, 1, P.w4); R(c, dx - 7, dy - 1, dw + 14, 1, P.w0);
    R(c, dx - 7, dy, 7, dh, P.w2); R(c, dx + dw, dy, 7, dh, P.w2); R(c, dx - 7, dy, 1, dh, P.w4); R(c, dx + dw + 6, dy, 1, dh, P.w0);
    // ovilehti seinää vasten (perspektiivissä kapea)
    for (let j = 0; j < dh; j++) R(c, dx + dw + 7, dy - 2 + j, 12, 1, (j % 22 === 0) ? P.w0 : P.w3);
    R(c, dx + dw + 7, dy - 2, 1, dh, P.w4); R(c, dx + dw + 18, dy - 2, 1, dh, P.w0);
    R(c, dx + dw + 7, dy + 22, 12, 3, P.m1); R(c, dx + dw + 7, dy + dh - 30, 12, 3, P.m1);

    // työkaluteline
    R(c, 252, 70, 162, 10, P.w2); R(c, 252, 70, 162, 1, P.w4); R(c, 252, 79, 162, 2, P.w0);
    for (let i = 0; i < 6; i++) { R(c, 266 + i * 27, 79, 3, 4, P.w4); R(c, 266 + i * 27, 82, 3, 1, P.w0); }
    drawTool(c, 'hammer', 268, 102, { hang: true });
    drawTool(c, 'tongs', 295, 108, { hang: true });
    drawItem(c, 'horseshoe', 'iron', 321, 96, {});
    drawItem(c, 'horseshoe', 'iron', 348, 99, { quality: 70 });
    drawItem(c, 'axe', 'iron', 378, 106, { quality: 90 });
    R(c, 398, 84, 6, 34, P.w4); R(c, 398, 84, 1, 34, P.w5); R(c, 396, 116, 10, 4, P.m2); // saha/viila
    // hylly
    R(c, 252, 156, 162, 6, P.w3); R(c, 252, 156, 162, 1, P.w5); R(c, 252, 161, 162, 2, P.w0);
    R(c, 262, 162, 4, 12, P.w1); R(c, 398, 162, 4, 12, P.w1);
    drawIngot(c, 'iron', 278, 156, 0, 3);
    drawIngot(c, 'bronze', 322, 156, 0, 2);
    // savikannu
    R(c, 340, 140, 14, 16, '#8a4a2a'); R(c, 342, 136, 10, 4, '#8a4a2a'); R(c, 340, 140, 2, 16, '#a8603a'); R(c, 351, 140, 3, 16, '#5e2f1a'); R(c, 343, 134, 8, 2, '#5e2f1a');
    drawTool(c, 'bucket', 380, 146, {});
    // tynnyri oven ja telineen välissä
    const bx = 244, by = 196;
    R(c, bx, by, 24, 30, P.w2); R(c, bx + 2, by - 2, 20, 2, P.w3); R(c, bx, by, 3, 30, P.w3); R(c, bx + 19, by, 5, 30, P.w1);
    R(c, bx, by + 6, 24, 2, P.m1); R(c, bx, by + 22, 24, 2, P.m1);
    // alasin kannollaan ahjon vieressä
    R(c, 414, 204, 34, 22, P.w2); R(c, 414, 204, 34, 2, P.w4); R(c, 444, 204, 4, 22, P.w0);
    drawTool(c, 'anvil', 431, 196, {});

    // ahjo
    const F = SHOP_FORGE;
    // huuva
    for (let j = 0; j < 72; j++) {
      const wj = 60 + Math.floor(j * 1.25);
      const x = F.cx - Math.floor(wj / 2);
      R(c, x, 34 + j, wj, 1, j % 9 === 0 ? P.s1 : P.s2);
      R(c, x, 34 + j, 2, 1, P.s3); R(c, x + wj - 3, 34 + j, 3, 1, P.s0);
    }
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
    // tuhka-aukko
    R(c, F.cx - 18, F.y + 42, 36, 22, P.k0); R(c, F.cx - 20, F.y + 40, 40, 2, P.s4);
    // hehku – staattinen pohjasävy
    c.globalAlpha = 1;
    c.drawImage(glowCanvas(190, P.f2, 0.16, 6), F.cx - 190, F.cy - 190);
    shopCache = cv;
  }

  function drawShopBG(ctx, t = 0) {
    if (!shopCache) buildShop();
    ctx.drawImage(shopCache, 0, 0);
    const F = SHOP_FORGE;
    const g = flick(t);
    drawGlow(ctx, F.cx, F.cy + 8, 120, P.f2, 0.10 + 0.08 * g);
    drawFlames(ctx, F.fireX + 6, F.fireY - 6, F.fireW - 12, 34, t, g);
    drawCoals(ctx, F.fireX, F.fireY - 10, F.fireW, 9, t, 0.55 + 0.4 * g, 7);
    drawSparks(ctx, F.cx, F.fireY - 14, 70, t, 10, 70);
    drawGlow(ctx, F.cx, F.fireY - 8, 46, P.f4, 0.06 + 0.06 * g);
    // pölyhiukkasia ikkunan valossa
    for (let i = 0; i < 7; i++) {
      const ph = (t * 0.05 + hash(i, 77)) % 1;
      const px = 50 + hash(i, 78) * 100 + Math.sin(t * 0.7 + i) * 4;
      const py = 150 + ph * 70;
      R(ctx, px, py, 1, 1, '#f0dcb0');
    }
  }

  function buildCounter() {
    const [cv, c] = mk(640, 105);
    // pöytälevy y 255..267 (paikallinen 0..12)
    R(c, 0, 0, 640, 12, P.w4);
    R(c, 0, 0, 640, 1, P.w5);
    R(c, 0, 1, 640, 1, mix(P.w4, P.w5, 0.5));
    for (let i = 0; i < 80; i++) R(c, Math.floor(hash(i, 40) * 630), 2 + Math.floor(hash(i, 41) * 9), 6 + Math.floor(hash(i, 42) * 20), 1, mix(P.w4, P.w2, 0.4 + hash(i, 43) * 0.3));
    for (let x = 90; x < 640; x += 160) R(c, x, 0, 1, 12, P.w2);
    for (let i = 0; i < 6; i++) R(c, 30 + i * 107, 4 + (i % 3) * 2, 3, 1, P.w1); // kolhuja
    R(c, 0, 12, 640, 2, P.w1); R(c, 0, 14, 640, 3, P.w0);
    // etupaneelit
    for (let x = 0; x < 640; x += 32) {
      const tone = hash(x, 44);
      const base = tone < 0.3 ? P.w2 : tone < 0.8 ? mix(P.w2, P.w3, 0.45) : P.w3;
      R(c, x, 17, 32, 88, base);
      R(c, x, 17, 1, 88, P.w0);
      R(c, x + 1, 17, 1, 88, mix(base, P.w5, 0.3));
      for (let k = 0; k < 5; k++) R(c, x + 4 + Math.floor(hash(x, k, 45) * 24), 20 + Math.floor(hash(x, k, 46) * 80), 1, 6 + Math.floor(hash(x, k, 47) * 14), mix(base, P.w0, 0.35));
      if (hash(x, 48) < 0.25) { R(c, x + 12, 50, 4, 3, P.w0); R(c, x + 13, 51, 2, 1, P.w1); } // oksankohta
    }
    vshade(c, 0, 17, 640, 30, P.k0, 0.55, 0);
    vshade(c, 0, 70, 640, 35, P.k0, 0, 0.4);
    // rautavanteet niitteineen
    for (const by of [40, 84]) {
      R(c, 0, by, 640, 4, P.m1); R(c, 0, by, 640, 1, P.m2); R(c, 0, by + 3, 640, 1, P.m0);
      for (let x = 14; x < 640; x += 32) { R(c, x, by + 1, 2, 2, P.m3); R(c, x + 1, by + 2, 1, 1, P.m0); }
    }
    // kirja ja kolikkokulho tiskillä (sivuilla, keskiosa vapaa)
    R(c, 560, 2, 40, 8, P.wine); R(c, 560, 2, 40, 1, '#9c3a48'); R(c, 562, 8, 36, 2, P.cream); R(c, 560, 10, 40, 1, P.wineD);
    R(c, 30, 4, 22, 6, P.w1); R(c, 32, 3, 18, 2, P.w2); R(c, 35, 2, 4, 2, P.gold); R(c, 40, 1, 4, 2, P.gold); R(c, 44, 2, 3, 1, P.goldD);
    counterCache = cv;
  }
  // Tiski piirretään ASIAKKAAN JÄLKEEN (peittää asiakkaan alaosan). Kattaa y 255..360.
  function drawCounter(ctx, t = 0) {
    if (!counterCache) buildCounter();
    ctx.drawImage(counterCache, 0, 255);
    // ahjon heijastus tiskin oikeassa reunassa
    const g = flick(t);
    const old = ctx.globalAlpha;
    ctx.globalAlpha = 0.05 + 0.05 * g;
    R(ctx, 470, 255, 170, 2, P.f3);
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
  const STYLES = ['peasant', 'farmer', 'merchant', 'guard', 'knight', 'noble'];
  const SKINS = [
    ['#a3684c', '#d29a76', '#ecc09c'], ['#8f5a40', '#bd8260', '#d9a37c'], ['#6a3e28', '#93603f', '#b17a52'],
    ['#4e2c1c', '#70462c', '#8c5c3a'], ['#b07a62', '#e2ae90', '#f6d0b4'], ['#9a6a4a', '#c99a6c', '#e2b98a'],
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
  };
  const sh3 = (col) => [mul(col, 0.62), col, mix(col, '#f4e9d8', 0.24)];

  function makeLook(style) {
    if (!STYLE_CFG[style]) style = 'peasant';
    const seed = (Math.random() * 0x7fffffff) | 0;
    const r = rng(seed);
    const pick = (a) => a[Math.floor(r() * a.length)];
    const cfg = STYLE_CFG[style];
    const hairStyle = pick(['short', 'short', 'bowl', 'long', 'curly', 'bald', 'tied']);
    const beardRoll = r();
    let beard = 'none';
    if (hairStyle !== 'long' || beardRoll < 0.15) beard = beardRoll < 0.4 ? 'none' : pick(['stubble', 'full', 'mustache', 'goatee', 'full']);
    let cloth = pick(cfg.cloth), cloth2 = pick(cfg.cloth2);
    if (cloth2 === cloth) cloth2 = cfg.cloth2[0];
    return {
      style, seed,
      skin: Math.floor(r() * SKINS.length),
      hair: hairStyle,
      hairColor: (style === 'noble' || style === 'knight') && r() < 0.2 ? HAIRS[7] : pick(HAIRS),
      beard,
      nose: pick(['small', 'long', 'round', 'hook']),
      eye: pick(EYES),
      cloth, cloth2,
      hat: pick(cfg.hats),
      charge: pick(['cross', 'chevron', 'pale', 'saltire', 'roundel']),
      jewel: pick(['#c0303a', '#3a7ac0', '#40a060']),
      plume: pick(['#f4e9d8', '#c0303a', '#e0b440', '#3a7ac0']),
      wide: r() < 0.3 ? 2 : 0,           // tukevampi vartalo
      cheeks: r() < 0.5,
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
    if (st === 'knight') {
      const K = sh3(L.cloth);
      for (let j = 0; j < 58; j++) { const w = 46 + Math.floor(j * 0.35); R(c, FX - Math.floor(w / 2), 68 + j, w, 1, j % 11 === 0 ? K[0] : K[1]); }
      R(c, FX - 23, 68, 3, 58, K[0]);
    }
    if (L.hair === 'long' && L.hat !== 'hood' && L.hat !== 'kettle' && L.hat !== 'nasal') {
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
    const armC = st === 'knight' ? sh3(P.m2) : (st === 'farmer' ? C2 : (st === 'guard' ? C2 : C1));
    for (const side of [-1, 1]) {
      const ax = side < 0 ? FX - 26 - wd : FX + 19 + wd;
      R(c, ax, 74, 7, 30, armC[1]);
      R(c, ax, 74, 2, 30, armC[0]);
      R(c, ax + 6, 74, 1, 30, armC[2]);
      R(c, ax, 102, 7, 2, armC[0]);
      R(c, ax, 104, 7, 6, sk[1]); R(c, ax, 104, 2, 6, sk[0]); R(c, ax + 1, 109, 5, 1, sk[0]);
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
    const coverTop = ['hood', 'kettle', 'nasal', 'straw', 'plume', 'beret', 'chaperon', 'coif'].includes(L.hat);
    if (!hood) {
      if (L.hair === 'bald') {
        R(c, HX + 18, HY + 2, 5, 1, sk[2]); R(c, HX + 20, HY + 3, 3, 1, sk[2]);
        R(c, HX - 1, HY + 11, 4, 8, H[1]); R(c, HX + HW - 3, HY + 11, 4, 8, H[1]); R(c, HX - 1, HY + 11, 1, 8, H[0]);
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
    } else if (hat === 'circlet') {
      R(c, HX + 1, HY + 5, HW - 2, 2, P.gold); R(c, HX + 1, HY + 6, HW - 2, 1, P.goldD);
      R(c, cx - 2, HY + 3, 4, 4, P.goldD); R(c, cx - 1, HY + 4, 2, 2, L.jewel);
    } else if (hat === 'plume') {
      for (let j = 0; j < 10; j++) { const w = 26 + Math.min(j, 2) * 2; R(c, cx - w / 2 - 1, HY - 8 + j, w, 1, C1[1]); R(c, cx - w / 2 - 1, HY - 8 + j, 3, 1, C1[0]); }
      R(c, cx - 15, HY - 1, 30, 2, L.cloth2);
      for (let j = 0; j < 4; j++) { const w = 46 - j * 2; R(c, cx - w / 2 - 1 - (j > 1 ? 1 : 0), HY + 1 + j, w, 1, j === 0 ? C1[2] : (j === 3 ? C1[0] : C1[1])); }
      // sulka
      const pts = [[10, -2], [12, -5], [13, -8], [15, -11], [17, -13], [20, -14], [23, -14], [25, -12], [26, -10]];
      pts.forEach(([u, v], i) => { R(c, cx + u, HY + v, 3, 2, L.plume); if (i % 2) R(c, cx + u + 1, HY + v + 2, 2, 1, mix(L.plume, '#000', 0.3)); });
      R(c, cx + 10, HY - 1, 1, 1, L.jewel);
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
    const T = sh3(col);
    for (const lx of [FX - 11, FX + 2]) {
      if (st === 'knight') { R(c, lx, 110, 9, 15, P.m2); R(c, lx, 110, 2, 15, P.m1); R(c, lx + 6, 110, 2, 15, P.m3); R(c, lx, 116, 9, 2, P.m3); }
      else { R(c, lx, 110, 9, 15, T[1]); R(c, lx, 110, 2, 15, T[0]); }
      const shoe = st === 'knight' ? P.m1 : (st === 'noble' ? P.k2 : P.leatherD);
      R(c, lx - 1, 124, 11, 4, shoe); R(c, lx - 1, 124, 11, 1, mix(shoe, '#ffffff', 0.2));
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
    let m = e.moods[mood];
    if (!m) {
      const [cv, c] = mk(CW, CH);
      drawBody(c, look);
      drawHead(c, look, mood);
      let sk = SKINS[look.skin % SKINS.length];
      if (mood === 'angry') sk = sk.map((s) => mix(s, '#d23a2a', 0.2));
      m = e.moods[mood] = { cv, lid: sk[1], lidD: sk[0] };
    }
    return [e.legs, m];
  }

  function drawCustomer(ctx, x, y, look, mood = 'neutral', t = 0) {
    if (!look) return;
    if (!['neutral', 'happy', 'angry', 'impatient'].includes(mood)) mood = 'neutral';
    const seed = look.seed | 0;
    const [legs, m] = custSprite(look, mood);
    const ox = Math.round(x) - FX, oy = Math.round(y) - FY;
    const sp = mood === 'happy' ? 3.4 : (mood === 'angry' ? 3.0 : 2.2);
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
    return m;
  }
  function renderGrid(g, colMap) {
    const [cv, c] = mk(g.w, g.h);
    for (let y = 0; y < g.h; y++) {
      let x = 0;
      while (x < g.w) {
        const k = g.a[y * g.w + x];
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

  function drawItem(ctx, itemId, materialId, x, y, opts = {}) {
    opts = opts || {};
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
    const ik = gk + '|' + cols.join('') + '|' + Math.round(heat * 50);
    let cv = imgCache.get(ik);
    if (!cv) cv = cachePut(imgCache, ik, renderGrid(g, gridColors(cols, heat)));
    blitScaled(ctx, cv, x, y, scale);
  }
  // mitat scale 1:llä (leveys, korkeus)
  const ITEM_SIZE = { nails: [24, 26], horseshoe: [30, 30], axe: [30, 36], sword: [66, 15] };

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
    const ik = gk + '|' + cols.join('') + '|' + Math.round(heat * 50);
    let cv = imgCache.get(ik);
    if (!cv) cv = cachePut(imgCache, ik, renderGrid(g, gridColors(cols, heat)));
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
  ICONS.starEmpty = { o: true, outline: '#857670', pal: { y: '#3b3134', Y: '#4f4442', d: '#2b2426' }, rows: ICONS.star.rows };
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
