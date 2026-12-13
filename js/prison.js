// Tao & Tingi - KUNINKAAN TYRMÄ (Päivän 10 epäonnistumisen kohtaus + Game Over)
window.S = window.S || {};
(() => {
  const S = window.S;
  S.scenes = S.scenes || {};

  const W = 640;
  const H = 360;

  // 7 taottua pystykalteria tasavälein (symmetrisesti x=320 ympärillä)
  const BAR_XS = [68, 152, 236, 320, 404, 488, 572];
  const BAR_W = 10;
  const TORCH_X = 110;
  const TORCH_Y = 152;
  const KING_X = 286;
  const KING_Y = 276;
  const GUARD_X = 436;
  const GUARD_Y = 276;
  const CROWN_X = 218;
  const CROWN_Y = 250;

  const BAYER4 = [
    0, 8, 2, 10,
    12, 4, 14, 6,
    3, 11, 1, 9,
    15, 7, 13, 5,
  ];

  // ---------------------------------------------------------------------------
  // Apurit
  // ---------------------------------------------------------------------------
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hash2(x, y, s) {
    let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul((s || 0) | 0, 1442695041)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }
  function R(ctx, x, y, w, h, col) {
    if (w <= 0 || h <= 0) return;
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function bayerOn(x, y, frac) {
    const idx = ((y & 3) << 2) | (x & 3);
    return frac * 16 > BAYER4[idx];
  }
  function playSfx(name, opts) {
    try {
      if (S.audio && typeof S.audio.sfx === 'function') S.audio.sfx(name, opts);
    } catch (e) { /* hiljaa */ }
  }
  function fmtMoney(n) {
    if (typeof S.fmtMoney === 'function') return S.fmtMoney(n);
    n = Math.round(Number(n) || 0);
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' mk';
  }
  function qualityColor(q) {
    if (q >= 90) return '#f0c450';
    if (q >= 75) return '#88d468';
    if (q >= 55) return '#e0a040';
    return '#e05044';
  }
  function clipText(str, maxW) {
    str = String(str || '');
    if (!S.textWidth || S.textWidth(str) <= maxW) return str;
    const chars = Array.from(str);
    while (chars.length > 1 && S.textWidth(chars.join('') + '...') > maxW) chars.pop();
    return chars.join('') + '...';
  }
  function drawFrame(ctx, x, y, w, h, col) {
    R(ctx, x, y, w, 1, col);
    R(ctx, x, y + h - 1, w, 1, col);
    R(ctx, x, y, 1, h, col);
    R(ctx, x + w - 1, y, 1, h, col);
  }
  function drawStatRow(label, val, x, y, w, valCol) {
    S.text(label, x, y, { color: '#b49e90' });
    S.text(val, x + w, y, { align: 'right', color: valCol || '#f0e2d0' });
  }
  function makeCanvas(w, h) {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    return [cv, g];
  }

  // ---------------------------------------------------------------------------
  // Staattisten pikselitaidekerrosten välimuisti (640x360 x 2)
  // ---------------------------------------------------------------------------
  let bgCache = null;
  let fgCache = null;

  function drawStoneWall(g, x0, y0, w, h, seed) {
    const tones = ['#1a171e', '#211d26', '#28232e', '#302a36', '#383140'];
    const rowH = 16;
    for (let ry = 0; ry < h; ry += rowH) {
      const row = (ry / rowH) | 0;
      const offset = (row & 1) ? 18 : 0;
      let cx = -offset;
      while (cx < w) {
        const bw = 28 + Math.floor(hash2(cx, row, seed + 1) * 18);
        const bx = x0 + cx;
        const by = y0 + ry;
        const visX0 = Math.max(x0, bx);
        const visX1 = Math.min(x0 + w, bx + bw);
        const visY1 = Math.min(y0 + h, by + rowH);
        const vw = visX1 - visX0;
        const vh = visY1 - by;
        if (vw > 1 && vh > 1) {
          // Etäisyys soihdusta ja ikkunasta vaikuttaa perussävyyn
          const mx = (visX0 + visX1) * 0.5;
          const my = (by + visY1) * 0.5;
          const dTorch = Math.hypot(mx - TORCH_X, my - TORCH_Y);
          const dWin = Math.hypot(mx - 526, my - 80);
          let ti = Math.floor(hash2(bx, by, seed + 3) * 3) + 1;
          if (dTorch < 115) ti = Math.min(4, ti + 1);
          else if (dWin < 95) ti = Math.min(4, ti + 1);
          else if (my < 48 || my > 230) ti = Math.max(0, ti - 1);

          // Kivi + laastisauma
          R(g, visX0, by, vw, vh, '#100d13');
          if (vw > 2 && vh > 2) {
            R(g, visX0 + 1, by + 1, vw - 2, vh - 2, tones[ti]);
            // Ylä- ja vasemman reunan viistovalo
            const hiCol = ti >= 3 ? '#433b4b' : '#352e3c';
            R(g, visX0 + 1, by + 1, vw - 2, 1, hiCol);
            R(g, visX0 + 1, by + 1, 1, vh - 3, hiCol);
            // Alareunan varjo
            R(g, visX0 + 1, by + vh - 2, vw - 2, 1, '#16131a');
            // Hienovarainen kiven tekstuuri / halkeama
            const h3 = hash2(bx, by, seed + 7);
            if (h3 > 0.62 && vw > 10) {
              const px = visX0 + 3 + Math.floor(hash2(bx, by, seed + 11) * (vw - 7));
              const py = by + 3 + Math.floor(hash2(bx, by, seed + 13) * Math.max(1, vh - 6));
              R(g, px, py, 3, 1, '#18141c');
              R(g, px + 2, py + 1, 2, 1, '#18141c');
            }
            if (h3 < 0.25 && vw > 8) {
              const sx = visX0 + 2 + Math.floor(hash2(bx, by, seed + 17) * (vw - 5));
              R(g, sx, by + 3, 2, 1, '#3e3746');
            }
          }
        }
        cx += bw;
      }
    }
  }

  function drawMossPatch(g, cx, cy, rx, ry, seed) {
    const cols = ['#162117', '#1f3020', '#294029', '#345032'];
    for (let y = cy - ry; y <= cy + ry; y++) {
      for (let x = cx - rx; x <= cx + rx; x++) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        const d = dx * dx + dy * dy;
        const n = hash2(x >> 1, y >> 1, seed);
        if (d + n * 0.45 < 0.92 && bayerOn(x, y, 1.0 - d * 0.72)) {
          const ci = clamp(Math.floor((1 - d) * 3.2 + (n - 0.5) * 1.2), 0, 3);
          g.fillStyle = cols[ci];
          g.fillRect(x, y, 1, 1);
        }
      }
    }
  }

  function drawChainLink(g, x, y, vertical, rust) {
    if (vertical) {
      R(g, x - 1, y, 3, 5, '#0c0b0e');
      R(g, x - 1, y + 1, 1, 3, rust ? '#583b2c' : '#35333d');
      R(g, x + 1, y + 1, 1, 3, '#1e1d24');
      R(g, x, y, 1, 1, '#4b4855');
      R(g, x, y + 4, 1, 1, '#25232b');
    } else {
      R(g, x, y, 2, 4, '#0c0b0e');
      R(g, x, y + 1, 1, 2, rust ? '#6b4735' : '#4a4754');
      R(g, x + 1, y + 1, 1, 2, '#1c1b22');
    }
  }

  function drawHangingChain(g, ax, ay, len, sway, hasCuff, seed) {
    // Rautarengas seinässä
    R(g, ax - 4, ay - 4, 9, 9, '#121016');
    R(g, ax - 3, ay - 3, 7, 7, '#292730');
    R(g, ax - 2, ay - 2, 5, 5, '#19171e');
    R(g, ax - 2, ay - 3, 4, 1, '#474452');
    R(g, ax - 1, ay - 1, 3, 3, '#383640');
    let cy = ay + 3;
    for (let i = 0; i < len; i++) {
      const t = i / Math.max(1, len - 1);
      const lx = Math.round(ax + Math.sin(t * Math.PI) * sway);
      const rust = hash2(lx, i, seed) > 0.65;
      drawChainLink(g, lx, cy, (i & 1) === 0, rust);
      cy += (i & 1) === 0 ? 4 : 3;
    }
    if (hasCuff) {
      const cx = Math.round(ax + sway * 0.2);
      R(g, cx - 5, cy, 11, 8, '#0c0b0e');
      R(g, cx - 4, cy + 1, 9, 6, '#2b2933');
      R(g, cx - 2, cy + 2, 5, 4, '#141219');
      R(g, cx - 4, cy + 1, 9, 1, '#4a4654');
      R(g, cx - 4, cy + 4, 2, 2, '#5c3c2d');
    }
  }

  function buildBgCache() {
    const [cv, g] = makeCanvas(W, H);

    // 1. Tumma kiviseinä taustalla
    R(g, 0, 0, W, H, '#120f15');
    drawStoneWall(g, 0, 0, W, 260, 101);

    // 2. Keskikäytävän syvennetty holvikaari (x=242..446)
    const archCx = 344;
    const archRx = 96;
    const archTopY = 64;
    const archSpringY = 148;
    const floorY = 258;

    // Syvä käytävän tausta holvin sisällä
    for (let y = archTopY; y < floorY; y++) {
      let hw = archRx;
      if (y < archSpringY) {
        const dy = (archSpringY - y) / (archSpringY - archTopY);
        hw = Math.round(archRx * Math.sqrt(Math.max(0, 1 - dy * dy)));
      }
      if (hw > 0) {
        const depthShade = y < 120 ? '#0c0a0f' : (y < 190 ? '#110e15' : '#16131c');
        R(g, archCx - hw, y, hw * 2, 1, depthShade);
        // Sisäholvin syvyysvarjo ja hienovarainen kivireunus
        if (hw > 14) {
          R(g, archCx - hw, y, 8, 1, '#1a1720');
          R(g, archCx + hw - 8, y, 8, 1, '#16131c');
        }
      }
    }

    // Etäinen sisempi kaarikäytävä ja rautaniitattu tammiovi käytävän päässä
    const doorX = archCx - 34;
    const doorY = 142;
    const doorW = 68;
    const doorH = 116;
    // Etäisen oven kivikehys
    R(g, doorX - 6, doorY - 6, doorW + 12, doorH + 6, '#1c1821');
    R(g, doorX - 4, doorY - 4, doorW + 8, doorH + 4, '#0c0a0e');
    // Tumma tammiovi pystylankuilla
    for (let lx = 0; lx < doorW; lx += 11) {
      const pw = Math.min(10, doorW - lx);
      R(g, doorX + lx, doorY, pw, doorH, (lx % 22 === 0) ? '#1b1411' : '#17110f');
      R(g, doorX + lx, doorY, 1, doorH, '#241b17');
    }
    // Oven holviyläreuna pyöristettynä
    for (let dy = 0; dy < 20; dy++) {
      const cut = Math.round((1 - Math.sqrt(1 - Math.pow((20 - dy) / 20, 2))) * 26);
      if (cut > 0) {
        R(g, doorX, doorY + dy, cut, 1, '#0c0a0e');
        R(g, doorX + doorW - cut, doorY + dy, cut, 1, '#0c0a0e');
      }
    }
    // Rautavanteet ja niitit ovessa
    for (const bandY of [doorY + 34, doorY + 72, doorY + 102]) {
      R(g, doorX + 2, bandY, doorW - 4, 4, '#100f14');
      R(g, doorX + 2, bandY, doorW - 4, 1, '#2a2832');
      for (let rx = doorX + 6; rx < doorX + doorW - 6; rx += 12) {
        R(g, rx, bandY + 1, 2, 2, '#3a3744');
      }
    }
    // Pieni rautarengaskahva
    R(g, doorX + doorW - 14, doorY + 60, 5, 5, '#34313d');
    R(g, doorX + doorW - 13, doorY + 61, 3, 3, '#141110');

    // Holvikaaren kiilakivet (voussoirs) ja sivupilarit
    for (let i = 0; i <= 14; i++) {
      const ang = Math.PI + (i / 14) * Math.PI;
      const vx = Math.round(archCx + Math.cos(ang) * (archRx + 6));
      const vy = Math.round(archSpringY + Math.sin(ang) * (archSpringY - archTopY + 6));
      const isWarm = vx < archCx;
      R(g, vx - 7, vy - 5, 15, 11, '#100d13');
      R(g, vx - 6, vy - 4, 13, 9, isWarm ? '#342c34' : '#2a2733');
      R(g, vx - 6, vy - 4, 13, 1, isWarm ? '#4c4048' : '#3e3b4c');
    }
    // Holvin sivupilarien kivet
    for (let y = archSpringY; y < floorY; y += 16) {
      for (const side of [-1, 1]) {
        const px = side < 0 ? (archCx - archRx - 14) : (archCx + archRx);
        R(g, px, y, 14, 16, '#100d13');
        R(g, px + 1, y + 1, 12, 14, side < 0 ? '#322b35' : '#272430');
        R(g, px + 1, y + 1, 12, 1, side < 0 ? '#493f4d' : '#3a3647');
      }
    }

    // 3. Korkea kalterillinen tyrmän ikkuna oikealla seinällä (x=502..556, y=46..106)
    const wx = 502, wy = 46, ww = 54, wh = 60;
    // Syvä kiviupotus
    R(g, wx - 7, wy - 6, ww + 14, wh + 14, '#100d13');
    R(g, wx - 5, wy - 4, ww + 10, wh + 10, '#23202d');
    R(g, wx - 5, wy + wh + 2, ww + 10, 4, '#363b4e'); // ikkunalaudan kylmä kuunvalo
    R(g, wx - 5, wy + wh + 2, ww + 10, 1, '#586c8c');
    // Yötaivas ikkunan takana
    for (let y = 0; y < wh; y++) {
      const col = y < 18 ? '#0a1222' : (y < 38 ? '#112038' : '#1b3152');
      R(g, wx, wy + y, ww, 1, col);
    }
    // Kuunsirppi ja heikko pilviharso
    R(g, wx + 34, wy + 10, 9, 9, '#b8d6f0');
    R(g, wx + 36, wy + 9, 5, 11, '#b8d6f0');
    R(g, wx + 33, wy + 12, 11, 5, '#b8d6f0');
    R(g, wx + 31, wy + 10, 7, 8, '#0f1c32'); // sirpin leikkaus
    R(g, wx + 6, wy + 34, 24, 3, '#253f64');
    R(g, wx + 18, wy + 42, 30, 3, '#223a5c');
    // Ikkunan ruosteiset kalterit
    for (const bx of [wx + 13, wx + 27, wx + 41]) {
      R(g, bx, wy, 3, wh, '#0b0a0e');
      R(g, bx + 2, wy, 1, wh, '#2e384b');
    }
    for (const by of [wy + 20, wy + 40]) {
      R(g, wx, by, ww, 3, '#0b0a0e');
      R(g, wx, by, ww, 1, '#313d52');
    }
    // Kosteusvalumat ikkunan alla
    for (let i = 0; i < 6; i++) {
      const sx = wx + 4 + i * 9;
      const sh = 24 + Math.floor(hash2(sx, wy, 77) * 52);
      R(g, sx, wy + wh + 6, 2, sh, 'rgba(12, 18, 26, 0.45)');
    }

    // 4. Sammal- ja kosteuslaikut alaseinissä
    drawMossPatch(g, 82, 248, 34, 18, 21);
    drawMossPatch(g, 166, 250, 26, 14, 23);
    drawMossPatch(g, 488, 246, 36, 18, 25);
    drawMossPatch(g, 578, 240, 28, 22, 27);
    drawMossPatch(g, 244, 246, 16, 12, 29);

    // 5. Roikkuvat ruosteiset kahleet seinillä
    drawHangingChain(g, 236, 122, 10, -2, true, 31);
    drawHangingChain(g, 474, 134, 12, 3, true, 37);
    drawHangingChain(g, 566, 126, 9, -2, false, 41);

    // 6. Kivinen lattiakäytävä (y=256..360) perspektiivilaatoilla
    R(g, 0, floorY, W, H - floorY, '#141118');
    let fy = floorY;
    let rowIdx = 0;
    while (fy < H) {
      const fh = Math.round(9 + rowIdx * 2.4);
      const tileW = Math.round(36 + rowIdx * 9);
      const off = (rowIdx & 1) ? Math.floor(tileW * 0.5) : 0;
      for (let fx = -off; fx < W; fx += tileW) {
        const shade = hash2(fx, rowIdx, 53);
        const cx = fx + tileW * 0.5;
        const nearTorch = Math.abs(cx - TORCH_X) < 120;
        const nearMoon = cx > 395 && cx < 545 && fy < 312;
        let col = shade < 0.35 ? '#1c1820' : (shade < 0.72 ? '#231e28' : '#2a2430');
        if (nearTorch && fy < 315) col = shade < 0.5 ? '#2a2125' : '#33272b';
        else if (nearMoon) col = shade < 0.5 ? '#202636' : '#283044';
        R(g, fx, fy, tileW, fh, '#0e0c11');
        R(g, fx + 1, fy + 1, tileW - 2, fh - 2, col);
        R(g, fx + 1, fy + 1, tileW - 2, 1, nearMoon ? '#3b4a66' : '#352f3d');
      }
      fy += fh;
      rowIdx++;
    }

    // Kostealätäkkö käytävän lattialla kuunvalon alla
    for (let y = 276; y < 292; y++) {
      const dy = (y - 284) / 8;
      const rx = Math.round(38 * Math.sqrt(Math.max(0, 1 - dy * dy)));
      R(g, 474 - rx, y, rx * 2, 1, '#141e2e');
      if (y === 281 || y === 284) {
        R(g, 474 - Math.floor(rx * 0.6), y, Math.floor(rx * 0.9), 1, '#344f74');
      }
    }

    // 7. Kylmä sininen kuunvalokiila ikkunasta lattialle (porrastettu dither)
    g.save();
    g.fillStyle = 'rgba(110, 155, 215, 0.08)';
    g.beginPath();
    g.moveTo(wx, wy + wh);
    g.lineTo(wx + ww, wy + wh);
    g.lineTo(486, 304);
    g.lineTo(392, 304);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(145, 190, 240, 0.06)';
    g.beginPath();
    g.moveTo(wx + 8, wy + wh);
    g.lineTo(wx + ww - 8, wy + wh);
    g.lineTo(466, 296);
    g.lineTo(414, 296);
    g.closePath();
    g.fill();
    g.restore();

    // 8. Taottu seinäsoihdun pidike vasemmalla (TORCH_X, TORCH_Y)
    // Seinälevy + niitit
    R(g, TORCH_X - 5, TORCH_Y + 6, 10, 24, '#0c0b0e');
    R(g, TORCH_X - 4, TORCH_Y + 7, 8, 22, '#28262e');
    R(g, TORCH_X - 4, TORCH_Y + 7, 2, 22, '#3d3944');
    R(g, TORCH_X - 2, TORCH_Y + 9, 2, 2, '#524d5a');
    R(g, TORCH_X - 2, TORCH_Y + 25, 2, 2, '#524d5a');
    // Soihdun puuvarsi + rautarengas + palokuppi
    R(g, TORCH_X - 3, TORCH_Y - 1, 6, 20, '#2a1a10');
    R(g, TORCH_X - 2, TORCH_Y - 1, 2, 20, '#4a2f1c');
    R(g, TORCH_X - 6, TORCH_Y + 4, 12, 4, '#18171e');
    R(g, TORCH_X - 5, TORCH_Y + 4, 10, 1, '#4b4754');
    R(g, TORCH_X - 6, TORCH_Y - 4, 12, 5, '#19161b');
    R(g, TORCH_X - 5, TORCH_Y - 4, 10, 2, '#3d3640');
    R(g, TORCH_X - 4, TORCH_Y - 6, 8, 3, '#3b2416'); // hiiltynyt kärki

    // 9. Kivi-alusta / jalusta hylätylle kruunulle kuninkaan vieressä (CROWN_X = 218)
    const pedX = CROWN_X - 36;
    const pedY = 264;
    const pedW = 72;
    const pedH = 40;
    // Lattiavarjo jalustan ympärillä
    R(g, pedX - 6, pedY + pedH - 5, pedW + 14, 9, 'rgba(5, 3, 6, 0.55)');
    // Jalustan pystykivi
    R(g, pedX + 4, pedY + 9, pedW - 8, pedH - 9, '#120f15');
    R(g, pedX + 6, pedY + 10, pedW - 12, pedH - 11, '#28232d');
    R(g, pedX + 6, pedY + 10, 7, pedH - 11, '#3b333f'); // soihdun puolen valo
    R(g, pedX + pedW - 12, pedY + 10, 6, pedH - 11, '#1b1820');
    // Halkeama ja kivisaumat jalustassa
    R(g, pedX + 6, pedY + 23, pedW - 12, 1, '#15121a');
    R(g, pedX + 34, pedY + 10, 1, 13, '#15121a');
    R(g, pedX + 48, pedY + 24, 1, 14, '#15121a');
    // Jalustan kansilaatta (päällyspinta y=264..274)
    R(g, pedX, pedY, pedW, 11, '#100d13');
    R(g, pedX + 1, pedY + 1, pedW - 2, 4, '#3e3643');
    R(g, pedX + 1, pedY + 1, 24, 4, '#4e414a'); // lämmin reunavalo
    R(g, pedX + 1, pedY + 5, pedW - 2, 5, '#2b2530');
    R(g, pedX + 1, pedY + 1, pedW - 2, 1, '#5d4f58');
    // Kulunut tummanpunainen hoviliina jalustan päällä
    R(g, pedX + 14, pedY + 2, pedW - 28, 5, '#4b121b');
    R(g, pedX + 16, pedY + 2, pedW - 32, 2, '#691b27');
    R(g, pedX + 20, pedY + 7, pedW - 40, 11, '#3c0e15');
    R(g, pedX + 22, pedY + 7, pedW - 44, 9, '#52151f');
    R(g, pedX + 22, pedY + 15, pedW - 44, 1, '#8c6628'); // kulunut kultahapsu

    // 10. Hienovarainen dither-vinjetti kattoon ja kulmiin
    for (let y = 0; y < 56; y++) {
      const f = (1 - y / 56) * 0.7;
      for (let x = 0; x < W; x += 2) {
        if (bayerOn(x >> 1, y >> 1, f)) {
          R(g, x, y, 2, 1, 'rgba(6, 4, 8, 0.55)');
        }
      }
    }

    bgCache = cv;
    return bgCache;
  }

  function drawStrawWisp(g, x, y, len, dx, dy, col) {
    for (let i = 0; i < len; i++) {
      const px = Math.round(x + dx * i);
      const py = Math.round(y + dy * i);
      R(g, px, py, 2, 1, col);
    }
  }

  function buildFgCache() {
    const [cv, g] = makeCanvas(W, H);

    // 1. Etualan 7 pystysuoraa taottua rautakalteria (piirretään hahmojen PÄÄLLE!)
    for (let bi = 0; bi < BAR_XS.length; bi++) {
      const bx = BAR_XS[bi] - Math.floor(BAR_W / 2);
      // Syvä musta ääriviiva ja 3-sävyinen taottu rauta
      R(g, bx, 18, BAR_W, 314, '#08070a');
      R(g, bx + 1, 18, BAR_W - 2, 314, '#18171e');
      R(g, bx + 2, 18, 4, 314, '#272630');
      R(g, bx + 3, 18, 2, 314, '#383644');
      R(g, bx + 4, 18, 1, 314, '#484556');
      // Käsintaottu pinta ja ruostepisteet
      for (let y = 26; y < 322; y += 7) {
        const h = hash2(bi, y, 89);
        if (h > 0.72) R(g, bx + 2, y, 2, 3, '#1f1e26');
        else if (h < 0.16) R(g, bx + 5, y, 2, 2, '#4c3226');
        else if (h > 0.45 && h < 0.55) R(g, bx + 3, y, 1, 2, '#575366');
      }
      // Kylmä kuunvalon reunakiilto oikeimmissa kaltereissa
      if (bi >= 4) {
        R(g, bx + BAR_W - 2, 46, 1, 256, bi >= 5 ? '#4c6588' : '#33435c');
      }
      // Kalterin upotuskohta kivikynnyksessä
      R(g, bx - 2, 324, BAR_W + 4, 5, '#0b0a0e');
      R(g, bx - 1, 324, BAR_W + 2, 2, '#2a2832');
    }

    // 2. Vaakasuorat rautapalkit ylhäällä ja alhaalla niittikauluksineen
    const crossYs = [34, 304];
    for (const cy of crossYs) {
      R(g, 16, cy, W - 32, 12, '#08070a');
      R(g, 16, cy + 1, W - 32, 10, '#1b1a22');
      R(g, 16, cy + 2, W - 32, 3, '#302e3a');
      R(g, 16, cy + 2, W - 32, 1, '#474454');
      R(g, 16, cy + 9, W - 32, 2, '#100f14');
      // Taotut kaulukset ja niitit jokaisen kalterin kohdalla
      for (let bi = 0; bi < BAR_XS.length; bi++) {
        const bx = BAR_XS[bi] - Math.floor(BAR_W / 2) - 2;
        R(g, bx, cy - 2, BAR_W + 4, 16, '#08070a');
        R(g, bx + 1, cy - 1, BAR_W + 2, 14, '#24232c');
        R(g, bx + 1, cy - 1, BAR_W + 2, 2, '#444150');
        R(g, bx + 1, cy + 11, BAR_W + 2, 2, '#131218');
        // Kaksi niittiä
        R(g, bx + 3, cy + 4, 3, 3, '#0b0a0e');
        R(g, bx + 3, cy + 4, 2, 2, '#5a5668');
        R(g, bx + BAR_W - 2, cy + 4, 3, 3, '#0b0a0e');
        R(g, bx + BAR_W - 2, cy + 4, 2, 2, '#5a5668');
      }
    }

    // 3. Raskas rautainen tyrmän lukkokotelo kalterissa 1 (vasemmalla)
    const lx = BAR_XS[1] - 6;
    const ly = 186;
    R(g, lx, ly, 24, 30, '#070609');
    R(g, lx + 1, ly + 1, 22, 28, '#23212a');
    R(g, lx + 1, ly + 1, 22, 2, '#433f4e');
    R(g, lx + 1, ly + 1, 2, 28, '#383442');
    // Lukon avaimenreikä
    R(g, lx + 12, ly + 9, 4, 4, '#070609');
    R(g, lx + 13, ly + 13, 2, 7, '#070609');
    R(g, lx + 15, ly + 10, 1, 2, '#575264');
    // 4 kulmaniittiä lukkokotelossa
    for (const [rx, ry] of [[3, 3], [19, 3], [3, 25], [19, 25]]) {
      R(g, lx + rx, ly + ry, 2, 2, '#555162');
    }

    // 4. Etualan tumma sellin kivikehys (vasen, oikea, katto, lattiasyvennys)
    // Katto
    R(g, 0, 0, W, 22, '#0a080c');
    for (let x = 0; x < W; x += 48) {
      R(g, x + 1, 0, 46, 19, '#17141b');
      R(g, x + 1, 18, 46, 2, '#292430');
    }
    R(g, 0, 21, W, 2, '#050406');
    // Vasen ja oikea kivipieli
    for (let y = 20; y < H - 30; y += 22) {
      R(g, 0, y, 24, 22, '#0a080c');
      R(g, 0, y + 1, 21, 20, '#18151d');
      R(g, 19, y + 1, 3, 20, '#2c2632');
      R(g, 22, y + 1, 1, 20, '#3d343e');

      R(g, W - 24, y, 24, 22, '#0a080c');
      R(g, W - 21, y + 1, 21, 20, '#16141c');
      R(g, W - 22, y + 1, 3, 20, '#262532');
      R(g, W - 23, y + 1, 1, 20, '#35384a');
    }
    // Etualan sellin kivikynnys ja pimeä lattia (y=326..360)
    R(g, 0, 326, W, 34, '#09080c');
    R(g, 0, 326, W, 2, '#282430');
    R(g, 0, 328, W, 1, '#1b1822');
    for (let x = 0; x < W; x += 64) {
      R(g, x + 1, 330, 62, 29, '#131018');
      R(g, x + 1, 330, 62, 1, '#211d28');
    }

    // 5. Kosteat oljenkorret etualan alakulmissa (sellin sisäpuoli)
    const strawCols = ['#3c3018', '#594722', '#78612f', '#977c3e'];
    const drawStrawCluster = (baseX, dir, seed) => {
      for (let i = 0; i < 28; i++) {
        const sx = baseX + dir * Math.floor(hash2(i, 1, seed) * 124);
        const sy = 330 + Math.floor(hash2(i, 2, seed) * 26);
        const len = 8 + Math.floor(hash2(i, 3, seed) * 14);
        const ang = (hash2(i, 4, seed) - 0.5) * 0.7 + (dir > 0 ? -0.15 : 0.15);
        const ci = Math.floor(hash2(i, 5, seed) * strawCols.length);
        drawStrawWisp(g, sx, sy, len, Math.cos(ang) * dir, Math.sin(ang) * 0.45, strawCols[ci]);
      }
    };
    drawStrawCluster(14, 1, 201);
    drawStrawCluster(W - 14, -1, 211);

    fgCache = cv;
    return fgCache;
  }

  // ---------------------------------------------------------------------------
  // Kohtauksen tila
  // ---------------------------------------------------------------------------
  const st = {
    phase: 'black', // 'black' | 'cell' | 'gameover'
    t: 0,
    phaseT: 0,
    doorPlayed: false,
    goPlayed: false,
    typed: 0,
    typeFrac: 0,
    typeDoneT: 0,
    mumbleCd: 0,
    outcome: 'prison',
    result: null,
    q: 0,
    reward: 0,
    repDelta: 0,
    declined: false,
    kingLook: null,
    guardLook: null,
    speech: '',
    snap: { day: 10, served: 0, earned: 0, best: 0, rep: 0 },
    embers: [],
    dust: [],
    steam: [],
  };

  function initParticles() {
    st.embers = [];
    for (let i = 0; i < 16; i++) {
      st.embers.push({
        x: TORCH_X + (Math.random() - 0.5) * 12,
        y: TORCH_Y - 12 - Math.random() * 68,
        vx: (Math.random() - 0.5) * 8,
        vy: -(16 + Math.random() * 22),
        life: Math.random(),
        maxLife: 0.9 + Math.random() * 1.1,
        ph: Math.random() * 6.28,
      });
    }
    st.dust = [];
    for (let i = 0; i < 14; i++) {
      st.dust.push({
        x: 410 + Math.random() * 140,
        y: 80 + Math.random() * 210,
        vx: -(4 + Math.random() * 5),
        vy: 5 + Math.random() * 6,
        ph: Math.random() * 6.28,
      });
    }
    st.steam = [];
  }

  function buildSpeech() {
    if (st.result) {
      return 'Vain ' + Math.round(st.q) + ' pistettä?! Vaadin vähintään 80! Kehtasitkin tuoda minulle tällaisen räpellyksen. Täällä tyrmässä saat miettiä tekosiasi!';
    }
    if (st.declined) {
      return 'Kieltäydyit kuninkaan käskystä! Vartijat - lukitkaa tyrmän ovi. Tästä tulee uusi pajasi!';
    }
    return 'Jätit kuninkaan kruunun kesken! Sellainen pelkuruus palkitaan linnan tyrmällä!';
  }

  function enterGameOver() {
    st.phase = 'gameover';
    st.phaseT = 0;
    if (!st.goPlayed) {
      st.goPlayed = true;
      playSfx('gameOver');
      if (typeof S.shake === 'function') S.shake(2);
    }
  }

  // ---------------------------------------------------------------------------
  // Dynaaminen piirto: soihtu, kipinät, kalterien hehku, hahmot, puhekupla
  // ---------------------------------------------------------------------------
  function updateParticles(dt, talking) {
    // Soihdun nousevat kipinät
    for (let i = 0; i < st.embers.length; i++) {
      const e = st.embers[i];
      e.life += dt;
      e.x += (e.vx + Math.sin(st.t * 4.5 + e.ph) * 7) * dt;
      e.y += e.vy * dt;
      if (e.life >= e.maxLife || e.y < 36) {
        e.x = TORCH_X + (Math.random() - 0.5) * 9;
        e.y = TORCH_Y - 12 - Math.random() * 6;
        e.vx = (Math.random() - 0.5) * 9;
        e.vy = -(16 + Math.random() * 24);
        e.life = 0;
        e.maxLife = 0.8 + Math.random() * 1.1;
      }
    }
    // Kuunvalon pölyhiukkaset
    for (let i = 0; i < st.dust.length; i++) {
      const d = st.dust[i];
      d.x += (d.vx + Math.sin(st.t * 1.3 + d.ph) * 2.5) * dt;
      d.y += d.vy * dt;
      if (d.y > 296 || d.x < 388) {
        d.x = 486 + Math.random() * 68;
        d.y = 72 + Math.random() * 48;
      }
    }
    // Kuninkaan vihainen höyrypuuska huutaessa
    if (talking && Math.random() < dt * 7) {
      const side = Math.random() < 0.5 ? -1 : 1;
      st.steam.push({
        x: KING_X + side * (16 + Math.random() * 4),
        y: KING_Y - 88 + (Math.random() - 0.5) * 6,
        vx: side * (10 + Math.random() * 10),
        vy: -(10 + Math.random() * 12),
        life: 0,
        maxLife: 0.45 + Math.random() * 0.25,
      });
    }
    for (let i = st.steam.length - 1; i >= 0; i--) {
      const p = st.steam[i];
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life >= p.maxLife) st.steam.splice(i, 1);
    }
  }

  function drawTorchAndGlow(ctx, fl) {
    const fx = TORCH_X;
    const fy = TORCH_Y - 12;

    // Lämpimät porrastetut säteittäiset valorenkaat
    const rings = [
      { r: Math.round(138 * fl), col: 'rgba(204, 58, 16, 0.09)' },
      { r: Math.round(96 * fl), col: 'rgba(235, 96, 22, 0.13)' },
      { r: Math.round(58 * fl), col: 'rgba(255, 148, 38, 0.17)' },
      { r: Math.round(28 * fl), col: 'rgba(255, 208, 92, 0.22)' },
    ];
    for (let i = 0; i < rings.length; i++) {
      ctx.fillStyle = rings[i].col;
      ctx.beginPath();
      ctx.arc(fx, fy, rings[i].r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Animoitu pikseliliekki (ulko-oranssi -> meripihka -> kulta -> valkoinen ydin)
    const sway = Math.round(Math.sin(st.t * 14.5) * 1.4 + Math.cos(st.t * 23) * 0.7);
    const tall = Math.round(14 + Math.sin(st.t * 19.3) * 2.5);

    // Ulkoliekki
    R(ctx, fx - 5, fy - 2, 10, 9, '#d64514');
    R(ctx, fx - 4 + Math.round(sway * 0.3), fy - 7, 8, 7, '#e86018');
    R(ctx, fx - 3 + Math.round(sway * 0.6), fy - tall + 3, 6, Math.max(3, tall - 8), '#f0781e');
    R(ctx, fx - 1 + sway, fy - tall, 3, 4, '#ff9c2a');
    if (fl > 0.94) R(ctx, fx + sway, fy - tall - 2, 2, 2, '#ffb840');

    // Keskiosa
    R(ctx, fx - 3, fy - 1, 6, 7, '#ffae2e');
    R(ctx, fx - 2 + Math.round(sway * 0.4), fy - 6, 4, 6, '#ffd258');
    // Valkohehkuinen ydin
    R(ctx, fx - 1, fy + 1, 3, 4, '#fff6c8');
    R(ctx, fx, fy + 2, 1, 2, '#ffffff');

    // Nousevat kipinät
    for (let i = 0; i < st.embers.length; i++) {
      const e = st.embers[i];
      const f = e.life / e.maxLife;
      const col = f < 0.35 ? '#ffe888' : (f < 0.7 ? '#ff8424' : '#9c2d12');
      R(ctx, e.x, e.y, f < 0.25 ? 2 : 1, 1, col);
    }
  }

  function drawDungeonScene(ctx, talking) {
    if (!bgCache) buildBgCache();
    if (!fgCache) buildFgCache();

    const fl = 0.9 + 0.1 * Math.sin(st.t * 13.7) * Math.cos(st.t * 7.3) + 0.05 * Math.sin(st.t * 23.1);

    // 1. Staattinen tyrmätausta
    ctx.drawImage(bgCache, 0, 0);

    // 2. Soihdun valo, liekki ja kipinät
    drawTorchAndGlow(ctx, fl);

    // 3. Kuunvalon pölyhiukkaset ikkunasäteessä
    for (let i = 0; i < st.dust.length; i++) {
      const d = st.dust[i];
      const a = 0.25 + 0.2 * Math.sin(st.t * 2.2 + d.ph);
      R(ctx, d.x, d.y, 1, 1, 'rgba(176, 214, 248, ' + a.toFixed(2) + ')');
    }

    // 4. Hahmojen varjot käytävän kivillä
    R(ctx, KING_X - 24, KING_Y - 3, 48, 7, 'rgba(6, 4, 8, 0.55)');
    R(ctx, KING_X - 18, KING_Y - 5, 36, 4, 'rgba(6, 4, 8, 0.35)');
    R(ctx, GUARD_X - 22, GUARD_Y - 3, 44, 7, 'rgba(6, 4, 8, 0.52)');
    R(ctx, GUARD_X - 16, GUARD_Y - 5, 32, 4, 'rgba(6, 4, 8, 0.32)');

    // 5. Hylätty vaurioitunut kultakruunu kivijalustalla
    R(ctx, CROWN_X - 22, 265, 44, 4, 'rgba(10, 4, 6, 0.55)');
    if (S.spr && typeof S.spr.drawItem === 'function') {
      S.spr.drawItem(ctx, 'crown', 'gold', CROWN_X, CROWN_Y, {
        scale: 1.5,
        quality: st.q,
        damaged: true,
      });
    }

    // 6. Vihainen kuningas & kuninkaallinen vartija kalterien takana
    let kingShakeX = 0;
    let kingLiftY = 0;
    if (talking) {
      const burst = (st.t * 2.6) % 1;
      if (burst < 0.55) {
        kingShakeX = ((Math.floor(st.t * 28) & 1) ? 1 : -1);
      }
      if ((Math.floor(st.t * 10) % 3) === 0) kingLiftY = -1;
    }

    // Hienovarainen punertava kiukun hohde kuninkaan ympärillä hänen huutaessaan
    if (talking) {
      ctx.fillStyle = 'rgba(180, 32, 24, 0.12)';
      ctx.beginPath();
      ctx.arc(KING_X, KING_Y - 72, 34, 0, Math.PI * 2);
      ctx.fill();
    }

    if (S.spr && typeof S.spr.drawCustomer === 'function') {
      if (st.guardLook) {
        S.spr.drawCustomer(ctx, GUARD_X, GUARD_Y, st.guardLook, 'neutral', st.t);
      }
      if (st.kingLook) {
        S.spr.drawCustomer(ctx, KING_X + kingShakeX, KING_Y + kingLiftY, st.kingLook, 'angry', st.t);
      }
    }

    // Lisäkorostus vihaiselle kuninkaalle: nousevat kiukkuhöyryt + sykkivä suonimerkki puheen aikana
    if (talking) {
      const pulse = Math.floor(st.t * 9) & 1;
      const vx = KING_X + kingShakeX + 19;
      const vy = KING_Y + kingLiftY - 98;
      const vCol = pulse ? '#ff4a38' : '#cc221c';
      R(ctx, vx, vy, 1, 2, vCol);
      R(ctx, vx + 3, vy, 1, 2, vCol);
      R(ctx, vx, vy + 3, 1, 2, vCol);
      R(ctx, vx + 3, vy + 3, 1, 2, vCol);
      R(ctx, vx + 1, vy + 2, 2, 1, '#ff9860');
    }
    for (let i = 0; i < st.steam.length; i++) {
      const p = st.steam[i];
      const f = p.life / p.maxLife;
      const col = f < 0.45 ? 'rgba(255, 196, 176, 0.65)' : 'rgba(205, 92, 72, 0.35)';
      R(ctx, p.x, p.y, f < 0.5 ? 2 : 1, f < 0.5 ? 2 : 1, col);
    }

    // 7. Etualan rautakalterit, kivikehys ja oljet (hahmojen PÄÄLLÄ)
    ctx.drawImage(fgCache, 0, 0);

    // 8. Elävä soihdun reunavalo kalterien vasemmilla/soihtua kohti kääntyvillä sivuilla
    for (let bi = 0; bi < BAR_XS.length; bi++) {
      const cx = BAR_XS[bi];
      const dist = Math.abs(cx - TORCH_X);
      const strength = clamp((1 - dist / 410) * fl, 0, 1);
      if (strength <= 0.05) continue;
      const bx = cx - Math.floor(BAR_W / 2);
      const edgeX = cx > TORCH_X ? bx + 1 : bx + BAR_W - 2;
      const a1 = (strength * 0.52).toFixed(2);
      const a2 = (strength * 0.24).toFixed(2);
      R(ctx, edgeX, 46, 1, 256, 'rgba(255, 148, 48, ' + a1 + ')');
      R(ctx, edgeX + (cx > TORCH_X ? 1 : -1), 72, 1, 200, 'rgba(255, 112, 30, ' + a2 + ')');
    }
  }

  function drawKingSpeechBubble(ctx) {
    const shownChars = Math.min(st.speech.length, Math.floor(st.typed));
    const shownText = st.speech.slice(0, shownChars);
    const bw = 468;
    const bx = Math.round((W - bw) / 2);
    const by = 12;
    const padX = 14;
    const lines = typeof S.wrap === 'function' ? S.wrap(shownText, bw - padX * 2, 1) : [shownText];
    const fullLines = typeof S.wrap === 'function' ? S.wrap(st.speech, bw - padX * 2, 1) : [st.speech];
    const lineCount = Math.max(2, Math.min(4, fullLines.length));
    const bh = 28 + lineCount * 11 + 8;

    // Varjo kuplan alla
    R(ctx, bx + 3, by + 3, bw, bh, 'rgba(5, 2, 4, 0.72)');
    // Tumma kivi/pergamenttikupla karmiini-kultareunuksella
    S.panel(bx, by, bw, bh, 'dark');
    drawFrame(ctx, bx + 1, by + 1, bw - 2, bh - 2, '#8e2420');
    drawFrame(ctx, bx + 2, by + 2, bw - 4, bh - 4, '#3c1212');
    R(ctx, bx + 3, by + 3, bw - 6, 1, 'rgba(240, 176, 80, 0.25)');

    // Puhekuplan osoitinkärki alas kohti kuningasta (KING_X)
    const tx = clamp(KING_X, bx + 28, bx + bw - 28);
    R(ctx, tx - 6, by + bh - 2, 12, 3, '#140c0a');
    R(ctx, tx - 5, by + bh, 10, 3, '#8e2420');
    R(ctx, tx - 4, by + bh, 8, 2, '#140c0a');
    R(ctx, tx - 3, by + bh + 3, 6, 3, '#8e2420');
    R(ctx, tx - 2, by + bh + 2, 4, 2, '#140c0a');
    R(ctx, tx - 1, by + bh + 6, 2, 2, '#8e2420');

    // Puhujan otsikko + pieni kruunuikoni
    let nameX = bx + padX;
    if (S.spr && typeof S.spr.drawIcon === 'function') {
      S.spr.drawIcon(ctx, 'crown', bx + padX, by + 7, 1);
      nameX += 13;
    }
    S.text('KUNINGAS', nameX, by + 8, { color: '#f0b848' });
    R(ctx, bx + padX, by + 19, bw - padX * 2, 1, 'rgba(170, 56, 44, 0.45)');

    // Kirjoituskone-teksti
    for (let i = 0; i < Math.min(4, lines.length); i++) {
      S.text(lines[i], bx + padX, by + 25 + i * 11, { color: '#f4e6d8' });
    }
  }

  function drawGameOverHeader(ctx) {
    const title = 'GAME OVER';
    const cx = Math.round(W / 2);
    const ty = 12;
    const sc = 3;

    // Syvä musta 8-suuntainen reunus + tummanpunainen hehku
    for (const [ox, oy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, -2], [-2, 2], [2, 2]]) {
      S.text(title, cx + ox, ty + oy, { align: 'center', scale: sc, color: '#090203', shadow: false });
    }
    S.text(title, cx, ty + 3, { align: 'center', scale: sc, color: '#4d0a0c', shadow: false });
    // Karmiininpunainen perusväri
    S.text(title, cx, ty, { align: 'center', scale: sc, color: '#d43026', shadow: false });

    // Kultainen yläpuoliskon liukuväri pikselitarkalla rajauksella
    const pulse = 0.5 + 0.5 * Math.sin(st.t * 3.2);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, ty - 2, W, 11);
    ctx.clip();
    S.text(title, cx, ty, { align: 'center', scale: sc, color: pulse > 0.5 ? '#f6b448' : '#e89838', shadow: false });
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, ty - 2, W, 5);
    ctx.clip();
    S.text(title, cx, ty, { align: 'center', scale: sc, color: '#ffe088', shadow: false });
    ctx.restore();

    // Alaotsikko
    S.text('TUOMITTU KUNINKAAN TYRMÄÄN', cx, 39, { align: 'center', color: '#d89b48' });
  }

  function drawGameOverUI(ctx) {
    const fade = clamp(st.phaseT / 0.42, 0, 1);

    // Tumma karmiininmusta vinjetti (kalterit näkyvät himmeästi takana!)
    R(ctx, 0, 0, W, H, 'rgba(10, 4, 5, ' + (0.76 * fade).toFixed(3) + ')');
    // Syvempi reunavinjetti reunoilla
    R(ctx, 0, 0, W, 24, 'rgba(6, 2, 3, ' + (0.35 * fade).toFixed(3) + ')');
    R(ctx, 0, H - 24, W, 24, 'rgba(6, 2, 3, ' + (0.35 * fade).toFixed(3) + ')');

    ctx.save();
    ctx.globalAlpha = fade;

    drawGameOverHeader(ctx);

    // Tumma kivinen yhteenvetopaneeli karmiini-rauta-kaksoiskehyksellä
    const px = 42;
    const py = 54;
    const pw = 556;
    const ph = 286;
    S.panel(px, py, pw, ph, 'stone');
    drawFrame(ctx, px + 2, py + 2, pw - 4, ph - 4, '#8a2420');
    drawFrame(ctx, px + 4, py + 4, pw - 8, ph - 8, '#461414');
    R(ctx, px + 5, py + 5, pw - 10, 1, 'rgba(235, 110, 62, 0.22)');
    // Rautaniitit kulmissa
    for (const [rx, ry] of [[px + 7, py + 7], [px + pw - 10, py + 7], [px + 7, py + ph - 10], [px + pw - 10, py + ph - 10]]) {
      R(ctx, rx, ry, 3, 3, '#1a0a0a');
      R(ctx, rx, ry, 2, 2, '#6a4b44');
    }

    // Vasen sarake: hylätty kruunu + laatupalkki + puutteet
    const lx = px + 18;
    const ly = py + 16;
    const lw = 224;
    const boxH = 88;
    R(ctx, lx, ly, lw, boxH, '#160b0c');
    drawFrame(ctx, lx, ly, lw, boxH, '#6b221e');
    drawFrame(ctx, lx + 1, ly + 1, lw - 2, boxH - 2, '#2d0f10');

    // Hylätty kruunu esikatselussa
    if (S.spr && typeof S.spr.drawItem === 'function') {
      const wob = Math.round(Math.sin(st.t * 2.0) * 1);
      S.spr.drawItem(ctx, 'crown', 'gold', lx + Math.round(lw / 2), ly + Math.round(boxH / 2) + 2 + wob, {
        scale: 2,
        quality: st.q,
        damaged: true,
      });
    }
    if (S.spr && typeof S.spr.drawIcon === 'function') {
      S.spr.drawIcon(ctx, 'crown', lx + 7, ly + 7, 1);
    }
    S.text('HYLÄTTY', lx + lw - 7, ly + 7, { align: 'right', color: '#b43a32' });

    let cy = ly + boxH + 8;
    const qInt = Math.round(st.q);
    S.text('Kruunun laatu', lx, cy, { color: '#b49e90' });
    S.text(qInt + '/100', lx + lw, cy, { align: 'right', color: '#e25246' });
    S.bar(lx, cy + 11, lw, 7, clamp(st.q / 100, 0, 1), '#c83a30', '#180c0d');
    // 80/100 vaatimuksen merkintäviiva palkissa
    const reqX = lx + Math.round(lw * 0.8);
    R(ctx, reqX, cy + 10, 1, 9, '#f0c050');
    cy += 21;
    S.text('Vaatimus: 80/100', lx, cy, { color: '#c8a664' });
    cy += 15;

    if (st.result) {
      const flaws = Array.isArray(st.result.flaws)
        ? st.result.flaws.filter((f) => typeof f === 'string' && f.trim())
        : [];
      S.text('Puutteet:', lx, cy, { color: '#b49e90' });
      cy += 12;
      if (flaws.length) {
        for (let i = 0; i < Math.min(3, flaws.length); i++) {
          S.text('- ' + clipText(flaws[i], lw - 12), lx + 3, cy, { color: '#e26a5c' });
          cy += 11;
        }
      } else {
        S.text('- Laatu jäi alle 80 pisteen.', lx + 3, cy, { color: '#e26a5c' });
      }
    } else if (st.declined) {
      S.text('Kieltäydyit haasteesta.', lx, cy, { color: '#e25246' });
      cy += 13;
      const dLines = typeof S.wrap === 'function'
        ? S.wrap('Kuningas ei suvaitse tottelemattomuutta.', lw, 1)
        : ['Kuningas ei suvaitse tottelemattomuutta.'];
      for (let i = 0; i < Math.min(2, dLines.length); i++) {
        S.text(dLines[i], lx, cy + i * 11, { color: '#a89288' });
      }
    } else {
      S.text('Kruunu jäi kesken.', lx, cy, { color: '#e25246' });
      cy += 13;
      const aLines = typeof S.wrap === 'function'
        ? S.wrap('Keskeytetty työ tuomittiin petokseksi.', lw, 1)
        : ['Keskeytetty työ tuomittiin petokseksi.'];
      for (let i = 0; i < Math.min(2, aLines.length); i++) {
        S.text(aLines[i], lx, cy + i * 11, { color: '#a89288' });
      }
    }

    // Pystyjakaja sarakkeiden välissä
    const divX = lx + lw + 12;
    R(ctx, divX, ly, 1, 206, 'rgba(0, 0, 0, 0.45)');
    R(ctx, divX + 1, ly, 1, 206, 'rgba(220, 120, 90, 0.12)');

    // Oikea sarake: Seppäuran lopputilastot + tuomio
    const rx = divX + 14;
    const rw = px + pw - 18 - rx;
    let ry = ly + 2;

    S.text('Seppäuran lopputilastot', rx, ry, { color: '#e8b64c' });
    R(ctx, rx, ry + 11, rw, 1, '#3c1c18');
    R(ctx, rx, ry + 12, rw, 1, 'rgba(232, 182, 76, 0.18)');
    ry += 18;

    drawStatRow('Päivä:', String(st.snap.day), rx, ry, rw, '#f4e6d8'); ry += 16;
    drawStatRow('Palvellut asiakkaat:', String(st.snap.served), rx, ry, rw, '#f4e6d8'); ry += 16;
    drawStatRow('Tienatut markat:', fmtMoney(st.snap.earned), rx, ry, rw, '#f0c458'); ry += 16;
    drawStatRow('Paras työ:', Math.round(st.snap.best) + '/100', rx, ry, rw, qualityColor(st.snap.best)); ry += 16;
    drawStatRow('Lopullinen maine:', Math.round(st.snap.rep) + '/100', rx, ry, rw, '#e0d2c4'); ry += 22;

    // Korostettu lopputuomion laatikko
    const vx = rx;
    const vy = ry;
    const vw = rw;
    const vh = 66;
    R(ctx, vx, vy, vw, vh, '#1e0b0d');
    drawFrame(ctx, vx, vy, vw, vh, '#9c2824');
    drawFrame(ctx, vx + 1, vy + 1, vw - 2, vh - 2, '#4a1414');
    R(ctx, vx + 2, vy + 2, vw - 4, 1, 'rgba(255, 112, 82, 0.25)');

    const vText = 'Pajasi suljettiin. Ei mahdollisuutta jatkaa.';
    const vLines = typeof S.wrap === 'function' ? S.wrap(vText, vw - 20, 1) : [vText];
    const vStartY = vy + 14;
    for (let i = 0; i < Math.min(3, vLines.length); i++) {
      S.text(vLines[i], vx + Math.round(vw / 2), vStartY + i * 12, {
        align: 'center',
        color: '#ffd8cc',
      });
    }
    S.text('Automaattitallennus tyhjennettiin.', vx + Math.round(vw / 2), vy + vh - 16, {
      align: 'center',
      color: '#a87c74',
    });

    // Alareunan jakoviiva ennen nappeja
    R(ctx, px + 18, py + ph - 48, pw - 36, 1, 'rgba(0, 0, 0, 0.45)');
    R(ctx, px + 18, py + ph - 47, pw - 36, 1, 'rgba(210, 95, 70, 0.16)');

    // VAIN KAKSI NAPPIA ALHAALLA (ei jatka-nappia!)
    const btnsReady = st.phaseT >= 0.35;
    const by = py + ph - 37;
    const btnW = 166;
    const btnH = 25;
    const gap = 28;
    const leftBtnX = Math.round(W / 2 - btnW - gap / 2);
    const rightBtnX = Math.round(W / 2 + gap / 2);

    let act = null;
    if (S.button('kp_new', leftBtnX, by, btnW, btnH, 'Uusi peli', {
      enabled: btnsReady,
      active: btnsReady,
      hotkey: btnsReady ? 'Enter' : null,
    })) {
      act = 'new';
    } else if (S.button('kp_title', rightBtnX, by, btnW, btnH, 'Alkuvalikko', {
      enabled: btnsReady,
      hotkey: btnsReady ? 'Escape' : null,
    })) {
      act = 'title';
    }

    ctx.restore();

    if (act === 'new') {
      S.state = S.newState();
      if (S.save && S.save.clear) S.save.clear();
      if (S.cat && S.cat.reset) S.cat.reset();
      S.setScene('shop', { start: true });
      return;
    }
    if (act === 'title') {
      S.state = S.newState();
      S.setScene('title');
      return;
    }
  }

  // ---------------------------------------------------------------------------
  // SCENE: S.scenes.kingPrison
  // ---------------------------------------------------------------------------
  S.scenes.kingPrison = {
    enter(params) {
      params = params || {};

      // Tyhjennä automaattitallennus (slotti 0) välittömästi - ei mahdollisuutta jatkaa!
      if (S.save && typeof S.save.clear === 'function') S.save.clear();

      // Sammuta mahdollinen ahjon tulilooppi
      try {
        if (S.audio && typeof S.audio.loop === 'function') S.audio.loop('fire', false);
      } catch (e) { /* hiljaa */ }

      // Ota lopputilastojen tilannekuva Game Over -ruutua varten
      const gs = S.state || {};
      const gsStats = gs.stats || {};
      st.snap = {
        day: Number(gs.day) || 10,
        served: Number(gsStats.served) || 0,
        earned: Number(gsStats.earned) || 0,
        best: Number(gsStats.best) || 0,
        rep: Number(gs.rep) || 0,
      };

      st.outcome = params.outcome || 'prison';
      st.result = params.result || null;
      st.declined = !!params.declined;
      if (params.q != null) {
        st.q = clamp(Number(params.q) || 0, 0, 100);
      } else if (st.result && st.result.quality != null) {
        st.q = clamp(Number(st.result.quality) || 0, 0, 100);
      } else {
        st.q = 0;
      }
      st.reward = Number(params.reward) || 0;
      st.repDelta = Number(params.repDelta) || 0;

      // Hahmojen ulkonäöt (luodaan oletukset jos ei annettu)
      if (params.kingLook) {
        st.kingLook = params.kingLook;
      } else if (S.spr && typeof S.spr.makeLook === 'function') {
        st.kingLook = S.spr.makeLook('king');
      } else {
        st.kingLook = null;
      }

      if (params.guardLook) {
        st.guardLook = params.guardLook;
      } else if (S.spr && typeof S.spr.makeLook === 'function') {
        st.guardLook = Object.assign({}, S.spr.makeLook('royalGuard', { side: 'right' }), { side: 'right' });
      } else {
        st.guardLook = null;
      }

      // Alusta 3-osaisen kohtauksen tila
      st.phase = 'black';
      st.t = 0;
      st.phaseT = 0;
      st.doorPlayed = false;
      st.goPlayed = false;
      st.typed = 0;
      st.typeFrac = 0;
      st.typeDoneT = 0;
      st.mumbleCd = 0;
      st.speech = buildSpeech();
      initParticles();
    },

    exit() {
      st.steam.length = 0;
    },

    update(dt) {
      dt = Math.min(dt || 0, 0.1);
      st.t += dt;
      st.phaseT += dt;

      // Vaihe 1: Musta ruutu + rautaoven pamahdus (0.0s .. 1.9s)
      if (st.phase === 'black') {
        if (!st.doorPlayed && st.phaseT >= 0.16) {
          st.doorPlayed = true;
          playSfx('prisonDoor');
          if (typeof S.shake === 'function') S.shake(4);
        }
        if (st.phaseT >= 1.9) {
          st.phase = 'cell';
          st.phaseT = 0;
          st.typed = 0;
          st.typeFrac = 0;
          st.typeDoneT = 0;
          st.mumbleCd = 0.08;
        }
        return;
      }

      // Vaihe 2: Tyrmä paljastuu + vihainen kuningas kalterien takana
      if (st.phase === 'cell') {
        const speechStarted = st.phaseT >= 0.52;
        const typingDone = st.typed >= st.speech.length;
        const talking = speechStarted && !typingDone;

        updateParticles(dt, talking);

        if (talking) {
          st.mumbleCd -= dt;
          const prevTyped = st.typed;
          const speed = 34; // merkkiä sekunnissa
          st.typeFrac += dt * speed;
          while (st.typeFrac >= 1 && st.typed < st.speech.length) {
            const ch = st.speech[st.typed];
            st.typed++;
            st.typeFrac -= (ch === '!' || ch === '?' || ch === '.') ? 4.2 : 1;
          }
          if (st.typed > prevTyped && st.mumbleCd <= 0) {
            const ch = st.speech[st.typed - 1];
            if (ch && ch !== ' ') {
              st.mumbleCd = 0.42;
              playSfx('angry', { vol: 0.4, pitch: 0.74 + Math.random() * 0.14 });
            }
          }
        } else if (typingDone) {
          st.typeDoneT += dt;
        }

        // Klikkaus tai Enter / Space etenee
        const advance = st.phaseT >= 0.22 && (
          (S.input && S.input.pressed) ||
          (typeof S.keyPressed === 'function' && (S.keyPressed('Enter') || S.keyPressed('Space')))
        );

        if (advance) {
          if (!typingDone) {
            st.typed = st.speech.length;
            st.typeDoneT = 0;
            if (st.phaseT < 0.8) st.phaseT = 0.8;
          } else {
            enterGameOver();
            return;
          }
        } else if (typingDone && st.typeDoneT >= 2.6) {
          enterGameOver();
          return;
        }
        return;
      }

      // Vaihe 3: Game Over -ruutu (taustan soihtu ja kipinät elävät yhä)
      if (st.phase === 'gameover') {
        updateParticles(dt, false);
      }
    },

    draw(ctx) {
      if (!ctx) return;

      // Vaihe 1: Pikimusta ruutu + haalistuva teksti
      if (st.phase === 'black') {
        R(ctx, 0, 0, W, H, '#050304');
        let alpha = 1;
        if (st.phaseT < 0.35) alpha = clamp(st.phaseT / 0.35, 0, 1);
        else if (st.phaseT > 1.45) alpha = clamp((1.9 - st.phaseT) / 0.45, 0, 1);

        if (alpha > 0.01) {
          const caption = st.declined
            ? 'Vartijat tarttuvat sinuun kuninkaan käskystä...'
            : 'Vartijat raahaavat sinut linnan tyrmään...';
          ctx.save();
          ctx.globalAlpha = alpha;
          S.text(caption, Math.round(W / 2), Math.round(H / 2) - 4, {
            align: 'center',
            color: '#cfc4b8',
          });
          ctx.restore();
        }
        return;
      }

      // Vaihe 2: Tyrmäkohtaus
      if (st.phase === 'cell') {
        const speechStarted = st.phaseT >= 0.52;
        const typingDone = st.typed >= st.speech.length;
        const talking = speechStarted && !typingDone;

        drawDungeonScene(ctx, talking);

        if (speechStarted) {
          drawKingSpeechBubble(ctx);
        }

        // Sykkivä jatka-kehote oikeassa alakulmassa, kun puhe on valmis
        if (typingDone) {
          const prompt = 'Jatka (Klikkaa / Enter)';
          const pw = (S.textWidth ? S.textWidth(prompt) : prompt.length * 6) + 16;
          const px = W - pw - 16;
          const py = H - 24;
          const pulse = 0.6 + 0.4 * Math.sin(st.t * 5.2);
          R(ctx, px, py, pw, 16, 'rgba(10, 6, 8, 0.78)');
          drawFrame(ctx, px, py, pw, 16, 'rgba(190, 130, 74, ' + (0.45 * pulse + 0.25).toFixed(2) + ')');
          ctx.save();
          ctx.globalAlpha = 0.65 + 0.35 * pulse;
          S.text(prompt, px + 8, py + 5, { color: '#f0d8b0' });
          ctx.restore();
        }

        // 0.8s feidi ylös pikimustasta
        if (st.phaseT < 0.8) {
          const f = 1 - clamp(st.phaseT / 0.8, 0, 1);
          R(ctx, 0, 0, W, H, 'rgba(5, 3, 4, ' + (f * f).toFixed(3) + ')');
        }
        return;
      }

      // Vaihe 3: Game Over -ruutu (tyrmä ja kalterit himmeästi takana)
      drawDungeonScene(ctx, false);
      drawGameOverUI(ctx);
    },
  };
})();
