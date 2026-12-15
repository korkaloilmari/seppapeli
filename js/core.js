// Sepän paja – CORE: canvas, silmukka, syöte, fontti, UI-apurit, efektit, tila, tallennus.
window.S = window.S || {};
(() => {
  const S = window.S;

  S.W = 640;
  S.H = 360;
  S.cv = null;
  S.ctx = null;
  S.time = { t: 0, dt: 0, frame: 0 };
  S.input = {
    x: -1, y: -1,
    down: false, pressed: false, released: false,
    rdown: false, rpressed: false, rreleased: false,
    wheel: 0,
    keys: new Set(),
  };
  S.scenes = S.scenes || {};
  S.scene = null;
  S.tickers = S.tickers || [];
  S.devOpen = false;
  S.devTestActive = false;
  S.LINE_H = 10;
  S.CHAR_W = 6;
  S.FONT_H = 7;

  const keysPressed = new Set();

  // ---------------------------------------------------------------------------
  // Apurit
  // ---------------------------------------------------------------------------
  S.rand = (a, b) => {
    if (b === undefined) { b = a; a = 0; }
    return a + Math.random() * (b - a);
  };
  S.randi = (a, b) => {
    if (b === undefined) { b = a; a = 0; }
    a = Math.ceil(a); b = Math.floor(b);
    return a + Math.floor(Math.random() * (b - a + 1));
  };
  S.pick = (arr) => (arr && arr.length ? arr[Math.floor(Math.random() * arr.length)] : undefined);
  S.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  S.lerp = (a, b, t) => a + (b - a) * t;
  S.fmtMoney = (n) => {
    n = Math.round(Number(n) || 0);
    const neg = n < 0;
    let s = String(Math.abs(n));
    if (s.length > 3) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return (neg ? '-' : '') + s + ' mk';
  };
  S.keyPressed = (code) => keysPressed.has(code);

  // ---------------------------------------------------------------------------
  // Virheiden käsittely
  // ---------------------------------------------------------------------------
  const loggedErrors = new Set();
  let lastError = null; // { msg, at }
  S.fatalMsg = null;

  function report(where, err) {
    const msg = (err && err.message) ? err.message : String(err);
    const key = where + '|' + msg;
    if (!loggedErrors.has(key)) {
      loggedErrors.add(key);
      console.error('[Tao & Tingi] ' + where + ':', err);
    }
    lastError = { msg: where + ': ' + msg, at: S.time.t };
  }
  S.reportError = report;
  S.fatal = (msg) => { S.fatalMsg = String(msg); };

  // ---------------------------------------------------------------------------
  // Bittikarttafontti 5×7
  // Rivit erotetaan välilyönnillä, '#' = pikseli. Rivi 0 = versaalikorkeuden yläreuna,
  // rivi 6 = peruslinja, rivit 7–8 = laskeutuvat osat. '^'-alkuiset glyfit alkavat
  // kaksi riviä ylempää (rivi -2), jotta Ä/Ö/Å saavat täyskokoisen kirjaimen.
  // ---------------------------------------------------------------------------
  const GLYPHS = {
    ' ': '',
    '!': '..#.. ..#.. ..#.. ..#.. ..#.. ..... ..#..',
    '"': '.#.#. .#.#. .#.#.',
    '#': '.#.#. .#.#. ##### .#.#. ##### .#.#. .#.#.',
    '$': '..#.. .#### #.#.. .###. ..#.# ####. ..#..',
    '%': '##... ##..# ...#. ..#.. .#... #..## ...##',
    '&': '.##.. #..#. #.#.. .#... #.#.# #..#. .##.#',
    "'": '..#.. ..#.. .#...',
    '(': '...#. ..#.. .#... .#... .#... ..#.. ...#.',
    ')': '.#... ..#.. ...#. ...#. ...#. ..#.. .#...',
    '*': '..... ..#.. #.#.# .###. #.#.# ..#.. .....',
    '+': '..... ..#.. ..#.. ##### ..#.. ..#.. .....',
    ',': '..... ..... ..... ..... ..... .##.. .##.. ..#.. .#...',
    '-': '..... ..... ..... .###. ..... ..... .....',
    '.': '..... ..... ..... ..... ..... .##.. .##..',
    '/': '....# ....# ...#. ..#.. .#... #.... #....',
    '0': '.###. #...# #..## #.#.# ##..# #...# .###.',
    '1': '..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.',
    '2': '.###. #...# ....# ...#. ..#.. .#... #####',
    '3': '##### ...#. ..#.. ...#. ....# #...# .###.',
    '4': '...#. ..##. .#.#. #..#. ##### ...#. ...#.',
    '5': '##### #.... ####. ....# ....# #...# .###.',
    '6': '..##. .#... #.... ####. #...# #...# .###.',
    '7': '##### ....# ...#. ..#.. .#... .#... .#...',
    '8': '.###. #...# #...# .###. #...# #...# .###.',
    '9': '.###. #...# #...# .#### ....# ...#. .##..',
    ':': '..... .##.. .##.. ..... .##.. .##.. .....',
    ';': '..... .##.. .##.. ..... .##.. .##.. ..#.. .#...',
    '<': '...#. ..#.. .#... #.... .#... ..#.. ...#.',
    '=': '..... ..... ##### ..... ##### ..... .....',
    '>': '.#... ..#.. ...#. ....# ...#. ..#.. .#...',
    '?': '.###. #...# ....# ...#. ..#.. ..... ..#..',
    '@': '.###. #...# ....# .##.# #.#.# #.#.# .###.',
    'A': '.###. #...# #...# ##### #...# #...# #...#',
    'B': '####. #...# #...# ####. #...# #...# ####.',
    'C': '.###. #...# #.... #.... #.... #...# .###.',
    'D': '###.. #..#. #...# #...# #...# #..#. ###..',
    'E': '##### #.... #.... ####. #.... #.... #####',
    'F': '##### #.... #.... ####. #.... #.... #....',
    'G': '.###. #...# #.... #.### #...# #...# .####',
    'H': '#...# #...# #...# ##### #...# #...# #...#',
    'I': '.###. ..#.. ..#.. ..#.. ..#.. ..#.. .###.',
    'J': '..### ...#. ...#. ...#. ...#. #..#. .##..',
    'K': '#...# #..#. #.#.. ##... #.#.. #..#. #...#',
    'L': '#.... #.... #.... #.... #.... #.... #####',
    'M': '#...# ##.## #.#.# #.#.# #...# #...# #...#',
    'N': '#...# #...# ##..# #.#.# #..## #...# #...#',
    'O': '.###. #...# #...# #...# #...# #...# .###.',
    'P': '####. #...# #...# ####. #.... #.... #....',
    'Q': '.###. #...# #...# #...# #.#.# #..#. .##.#',
    'R': '####. #...# #...# ####. #.#.. #..#. #...#',
    'S': '.#### #.... #.... .###. ....# ....# ####.',
    'T': '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
    'U': '#...# #...# #...# #...# #...# #...# .###.',
    'V': '#...# #...# #...# #...# #...# .#.#. ..#..',
    'W': '#...# #...# #...# #.#.# #.#.# #.#.# .#.#.',
    'X': '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
    'Y': '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..',
    'Z': '##### ....# ...#. ..#.. .#... #.... #####',
    '[': '.###. .#... .#... .#... .#... .#... .###.',
    '\\': '#.... #.... .#... ..#.. ...#. ....# ....#',
    ']': '.###. ...#. ...#. ...#. ...#. ...#. .###.',
    '^': '..#.. .#.#. #...#',
    '_': '..... ..... ..... ..... ..... ..... ..... #####',
    '`': '.#... ..#.. ...#.',
    'a': '..... ..... .###. ....# .#### #...# .####',
    'b': '#.... #.... #.##. ##..# #...# #...# ####.',
    'c': '..... ..... .###. #.... #.... #...# .###.',
    'd': '....# ....# .##.# #..## #...# #...# .####',
    'e': '..... ..... .###. #...# ##### #.... .###.',
    'f': '..##. .#..# .#... ###.. .#... .#... .#...',
    'g': '..... ..... .#### #...# #...# #...# .#### ....# .###.',
    'h': '#.... #.... #.##. ##..# #...# #...# #...#',
    'i': '..#.. ..... .##.. ..#.. ..#.. ..#.. .###.',
    'j': '...#. ..... ..##. ...#. ...#. ...#. ...#. #..#. .##..',
    'k': '#.... #.... #..#. #.#.. ##... #.#.. #..#.',
    'l': '.##.. ..#.. ..#.. ..#.. ..#.. ..#.. .###.',
    'm': '..... ..... ##.#. #.#.# #.#.# #...# #...#',
    'n': '..... ..... #.##. ##..# #...# #...# #...#',
    'o': '..... ..... .###. #...# #...# #...# .###.',
    'p': '..... ..... ####. #...# #...# #...# ####. #.... #....',
    'q': '..... ..... .#### #...# #...# #...# .#### ....# ....#',
    'r': '..... ..... #.##. ##..# #.... #.... #....',
    's': '..... ..... .###. #.... .###. ....# ####.',
    't': '.#... .#... ###.. .#... .#... .#..# ..##.',
    'u': '..... ..... #...# #...# #...# #..## .##.#',
    'v': '..... ..... #...# #...# #...# .#.#. ..#..',
    'w': '..... ..... #...# #...# #.#.# #.#.# .#.#.',
    'x': '..... ..... #...# .#.#. ..#.. .#.#. #...#',
    'y': '..... ..... #...# #...# #...# #...# .#### ....# .###.',
    'z': '..... ..... ##### ...#. ..#.. .#... #####',
    '{': '...#. ..#.. ..#.. .#... ..#.. ..#.. ...#.',
    '|': '..#.. ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
    '}': '.#... ..#.. ..#.. ...#. ..#.. ..#.. .#...',
    '~': '..... ..... .#... #.#.# ...#. ..... .....',
    'Ä': '^.#.#. ..... .###. #...# #...# ##### #...# #...# #...#',
    'Ö': '^.#.#. ..... .###. #...# #...# #...# #...# #...# .###.',
    'Å': '^..#.. .#.#. .###. #...# #...# ##### #...# #...# #...#',
    'ä': '.#.#. ..... .###. ....# .#### #...# .####',
    'ö': '.#.#. ..... .###. #...# #...# #...# .###.',
    'å': '..#.. .#.#. .###. ....# .#### #...# .####',
    '…': '..... ..... ..... ..... ..... ..... #.#.#',
    '·': '..... ..... ..... ..#.. ..... ..... .....',
    '°': '.##.. #..#. .##..',
    '×': '..... #...# .#.#. ..#.. .#.#. #...# .....',
  };
  const ALIAS = {
    '–': '-', '—': '-', '‐': '-', '−': '-',
    '‘': "'", '’': "'", '´': "'",
    '“': '"', '”': '"', '„': '"', '«': '"', '»': '"',
    '\u00a0': ' ', '\u202f': ' ', '\u2009': ' ', '\t': ' ',
    'é': 'e', 'è': 'e', 'ü': 'u', 'Ü': 'U', 'É': 'E', 'õ': 'ö', 'Õ': 'Ö',
  };

  const GW = 5;          // glyfin leveys
  const ADV = 6;         // merkkiväli
  const CELL_H = 11;     // atlaksen solu: rivit -2..8
  const TOP = 2;         // rivin 0 sijainti solussa
  const glyphIndex = new Map();
  let glyphCount = 0;
  let maskAtlas = null;
  const colorAtlases = new Map();

  function buildMask() {
    const chars = Object.keys(GLYPHS);
    glyphCount = chars.length;
    const c = document.createElement('canvas');
    c.width = glyphCount * ADV;
    c.height = CELL_H;
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    chars.forEach((ch, i) => {
      glyphIndex.set(ch, i);
      let def = GLYPHS[ch];
      if (!def) return;
      let startRow = TOP;
      if (def[0] === '^') { def = def.slice(1); startRow = 0; }
      const rows = def.split(' ');
      for (let r = 0; r < rows.length; r++) {
        const row = rows[r];
        for (let col = 0; col < GW; col++) {
          if (row[col] === '#') g.fillRect(i * ADV + col, startRow + r, 1, 1);
        }
      }
    });
    maskAtlas = c;
  }

  function atlasFor(color) {
    let a = colorAtlases.get(color);
    if (a) return a;
    if (!maskAtlas) buildMask();
    if (colorAtlases.size > 96) colorAtlases.clear();
    a = document.createElement('canvas');
    a.width = maskAtlas.width;
    a.height = maskAtlas.height;
    const g = a.getContext('2d');
    g.drawImage(maskAtlas, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, a.width, a.height);
    colorAtlases.set(color, a);
    return a;
  }

  function idxOf(ch) {
    if (!maskAtlas) buildMask();
    let i = glyphIndex.get(ch);
    if (i !== undefined) return i;
    const al = ALIAS[ch];
    if (al !== undefined) {
      i = glyphIndex.get(al);
      if (i !== undefined) return i;
    }
    return glyphIndex.get('?');
  }

  function charsOf(line) { return Array.from(line); }

  function lineWidth(line, scale) {
    const n = charsOf(line).length;
    return n > 0 ? (n * ADV - 1) * scale : 0;
  }

  S.textWidth = (str, scale = 1) => {
    if (str === undefined || str === null) return 0;
    const lines = String(str).split('\n');
    let w = 0;
    for (const l of lines) w = Math.max(w, lineWidth(l, scale));
    return w;
  };

  function drawLine(ctx, chars, x, y, scale, atlas) {
    const spaceIdx = glyphIndex.get(' ');
    for (let i = 0; i < chars.length; i++) {
      const gi = idxOf(chars[i]);
      if (gi === spaceIdx) continue;
      ctx.drawImage(atlas, gi * ADV, 0, GW, CELL_H,
        x + i * ADV * scale, y - TOP * scale, GW * scale, CELL_H * scale);
    }
  }

  const SHADOW_COL = '#120a06';

  S.text = (str, x, y, opts) => {
    const ctx = S.ctx;
    if (!ctx || str === undefined || str === null) return 0;
    opts = opts || {};
    const color = opts.color || '#f4e9d8';
    const align = opts.align || 'left';
    const scale = Math.max(1, Math.round(opts.scale || 1));
    const shadow = opts.shadow === undefined ? true : opts.shadow;
    const lines = String(str).split('\n');
    const atlas = atlasFor(color);
    const shAtlas = shadow ? atlasFor(typeof shadow === 'string' ? shadow : SHADOW_COL) : null;
    let maxW = 0;
    y = Math.round(y);
    for (let li = 0; li < lines.length; li++) {
      const chars = charsOf(lines[li]);
      const w = chars.length > 0 ? (chars.length * ADV - 1) * scale : 0;
      if (w > maxW) maxW = w;
      let lx = x;
      if (align === 'center') lx = x - w / 2;
      else if (align === 'right') lx = x - w;
      lx = Math.round(lx);
      const ly = y + li * S.LINE_H * scale;
      if (shAtlas) drawLine(ctx, chars, lx + scale, ly + scale, scale, shAtlas);
      drawLine(ctx, chars, lx, ly, scale, atlas);
    }
    return maxW;
  };

  S.wrap = (str, maxW, scale = 1) => {
    const out = [];
    if (str === undefined || str === null) return out;
    const paras = String(str).split('\n');
    for (const para of paras) {
      const words = para.split(' ').filter((w) => w.length > 0);
      if (words.length === 0) { out.push(''); continue; }
      let line = '';
      for (let word of words) {
        // liian pitkä sana pilkotaan
        while (S.textWidth(word, scale) > maxW && charsOf(word).length > 1) {
          if (line) { out.push(line); line = ''; }
          const cs = charsOf(word);
          let n = Math.max(1, Math.floor((maxW / scale + 1) / ADV));
          out.push(cs.slice(0, n).join(''));
          word = cs.slice(n).join('');
        }
        const cand = line ? line + ' ' + word : word;
        if (S.textWidth(cand, scale) <= maxW || !line) line = cand;
        else { out.push(line); line = word; }
      }
      if (line) out.push(line);
    }
    return out;
  };

  // ---------------------------------------------------------------------------
  // Piirtoapurit
  // ---------------------------------------------------------------------------
  S.rect = (x, y, w, h, color) => {
    const ctx = S.ctx;
    if (!ctx) return;
    if (color) ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  S.hover = (x, y, w, h) => {
    const i = S.input;
    return i.x >= x && i.y >= y && i.x < x + w && i.y < y + h;
  };

  S.bar = (x, y, w, h, frac, color, bg = '#1a1110') => {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    S.rect(x, y, w, h, bg);
    const fw = Math.round(w * S.clamp(Number(frac) || 0, 0, 1));
    if (fw > 0) {
      S.rect(x, y, fw, h, color || '#e0a040');
      if (h >= 3) {
        S.rect(x, y, fw, 1, 'rgba(255,255,255,0.28)');
        S.rect(x, y + h - 1, fw, 1, 'rgba(0,0,0,0.3)');
      }
    }
  };

  // Deterministinen kohina paneelien tekstuureille
  function hash(x, y, s) {
    let h = (x * 374761393 + y * 668265263 + (s || 0) * 2147483647) | 0;
    h = (h ^ (h >>> 13)) * 1274126177 | 0;
    h = h ^ (h >>> 16);
    return (h >>> 0) / 4294967296;
  }

  function cutCorners(g, w, h) {
    g.clearRect(0, 0, 1, 1);
    g.clearRect(w - 1, 0, 1, 1);
    g.clearRect(0, h - 1, 1, 1);
    g.clearRect(w - 1, h - 1, 1, 1);
  }

  function rivet(g, x, y) {
    g.fillStyle = '#3a2410'; g.fillRect(x, y, 3, 3);
    g.fillStyle = '#d9b97a'; g.fillRect(x, y, 2, 2);
    g.fillStyle = '#fff0c0'; g.fillRect(x, y, 1, 1);
  }

  const PANEL_PAINTERS = {
    wood(g, w, h) {
      g.fillStyle = '#140b06'; g.fillRect(0, 0, w, h);
      // reunus
      g.fillStyle = '#7d5330'; g.fillRect(1, 1, w - 2, h - 2);
      g.fillStyle = '#a3723f'; g.fillRect(1, 1, w - 2, 1); g.fillRect(1, 1, 1, h - 2);
      g.fillStyle = '#4e321c'; g.fillRect(1, h - 2, w - 2, 1); g.fillRect(w - 2, 1, 1, h - 2);
      // reunuksen syyt
      for (let x = 2; x < w - 2; x++) {
        if (hash(x, 0, 7) < 0.18) { g.fillStyle = '#6c4628'; g.fillRect(x, 2, 1, 1); }
        if (hash(x, 1, 7) < 0.18) { g.fillStyle = '#6c4628'; g.fillRect(x, h - 3, 1, 1); }
      }
      if (w > 12 && h > 12) {
        g.fillStyle = '#1e1209'; g.fillRect(5, 5, w - 10, h - 10);
        g.fillStyle = '#3d2716'; g.fillRect(6, 6, w - 12, h - 12);
        // lankut
        const iw = w - 12, ih = h - 12;
        const plankH = 9;
        for (let py = 0; py < ih; py += plankH) {
          if (py > 0) { g.fillStyle = '#26170c'; g.fillRect(6, 6 + py, iw, 1); }
          g.fillStyle = '#47301b';
          g.fillRect(6, 6 + py + (py > 0 ? 1 : 0), iw, 1);
          for (let yy = py + 2; yy < Math.min(py + plankH, ih); yy++) {
            let x = 0;
            while (x < iw) {
              const r = hash(x, yy, 3);
              const len = 3 + Math.floor(hash(yy, x, 5) * 12);
              if (r < 0.22) { g.fillStyle = '#4a3220'; g.fillRect(6 + x, 6 + yy, Math.min(len, iw - x), 1); }
              else if (r < 0.36) { g.fillStyle = '#33200f'; g.fillRect(6 + x, 6 + yy, Math.min(len, iw - x), 1); }
              x += len + 2;
            }
          }
          // oksankohta
          if (iw > 40 && hash(py, iw, 11) < 0.35) {
            const kx = 6 + 6 + Math.floor(hash(py, 3, 12) * (iw - 14));
            const ky = 6 + py + 4;
            if (ky + 2 < 6 + ih) {
              g.fillStyle = '#2a1a0d'; g.fillRect(kx, ky, 3, 2);
              g.fillStyle = '#55391f'; g.fillRect(kx + 1, ky, 1, 1);
            }
          }
        }
        // sisävarjo
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(6, 6, iw, 1); g.fillRect(6, 6, 1, ih);
      }
      if (w >= 16 && h >= 16) {
        rivet(g, 1, 1); rivet(g, w - 4, 1); rivet(g, 1, h - 4); rivet(g, w - 4, h - 4);
      }
      cutCorners(g, w, h);
    },

    stone(g, w, h) {
      g.fillStyle = '#0e0d0c'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#6d6862'; g.fillRect(1, 1, w - 2, h - 2);
      g.fillStyle = '#8f8981'; g.fillRect(1, 1, w - 2, 1); g.fillRect(1, 1, 1, h - 2);
      g.fillStyle = '#48443f'; g.fillRect(1, h - 2, w - 2, 1); g.fillRect(w - 2, 1, 1, h - 2);
      for (let x = 2; x < w - 2; x++) {
        if (hash(x, 2, 9) < 0.2) { g.fillStyle = '#5c5853'; g.fillRect(x, 2 + Math.floor(hash(x, 4, 9) * 2), 1, 1); }
      }
      if (w > 10 && h > 10) {
        g.fillStyle = '#1c1a18'; g.fillRect(4, 4, w - 8, h - 8);
        const ix = 5, iy = 5, iw = w - 10, ih = h - 10;
        g.fillStyle = '#2a2826'; g.fillRect(ix, iy, iw, ih); // laasti
        const bh = 10;
        let row = 0;
        for (let by = 0; by < ih; by += bh, row++) {
          let bx = (row % 2) ? -Math.floor(8 + hash(row, 1, 2) * 8) : 0;
          let n = 0;
          while (bx < iw) {
            const bw = 16 + Math.floor(hash(row, n, 4) * 14);
            const x0 = Math.max(0, bx), x1 = Math.min(iw, bx + bw - 1);
            const y0 = by, y1 = Math.min(ih, by + bh - 1);
            if (x1 > x0 && y1 > y0) {
              const t = hash(row, n, 6);
              g.fillStyle = t < 0.33 ? '#3f3c38' : t < 0.66 ? '#383532' : '#34312e';
              g.fillRect(ix + x0, iy + y0, x1 - x0, y1 - y0);
              g.fillStyle = '#4a4743'; g.fillRect(ix + x0, iy + y0, x1 - x0, 1);
              g.fillStyle = '#2e2c29'; g.fillRect(ix + x0, iy + y1 - 1, x1 - x0, 1);
              // pilkut
              for (let k = 0; k < 3; k++) {
                const px = x0 + Math.floor(hash(row * 7 + k, n, 8) * (x1 - x0));
                const py = y0 + 1 + Math.floor(hash(n, row * 7 + k, 8) * Math.max(1, y1 - y0 - 2));
                g.fillStyle = hash(k, n + row, 10) < 0.5 ? '#45423e' : '#2f2d2a';
                g.fillRect(ix + px, iy + py, 1, 1);
              }
            }
            bx += bw; n++;
          }
        }
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(ix, iy, iw, 1); g.fillRect(ix, iy, 1, ih);
      }
      cutCorners(g, w, h);
    },

    paper(g, w, h) {
      g.fillStyle = '#3a2414'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#c9ac7a'; g.fillRect(1, 1, w - 2, h - 2);
      g.fillStyle = '#dcc394'; g.fillRect(2, 2, w - 4, h - 4);
      g.fillStyle = '#e8d6ae'; g.fillRect(3, 3, w - 6, h - 6);
      // laikut ja kuidut
      for (let y = 3; y < h - 3; y++) {
        for (let x = 3; x < w - 3; x++) {
          const r = hash(x, y, 13);
          if (r < 0.025) { g.fillStyle = '#d6c08f'; g.fillRect(x, y, 1, 1); }
          else if (r > 0.993) { g.fillStyle = '#f3e6c6'; g.fillRect(x, y, 1, 1); }
        }
      }
      // reunojen tummuminen
      for (let x = 2; x < w - 2; x++) {
        if (hash(x, 1, 14) < 0.3) { g.fillStyle = '#b8986a'; g.fillRect(x, 2, 1, 1); }
        if (hash(x, 2, 14) < 0.3) { g.fillStyle = '#b8986a'; g.fillRect(x, h - 3, 1, 1); }
      }
      for (let y = 2; y < h - 2; y++) {
        if (hash(1, y, 15) < 0.3) { g.fillStyle = '#b8986a'; g.fillRect(2, y, 1, 1); }
        if (hash(2, y, 15) < 0.3) { g.fillStyle = '#b8986a'; g.fillRect(w - 3, y, 1, 1); }
      }
      // taitetut kulmat
      g.clearRect(0, 0, 2, 1); g.clearRect(0, 0, 1, 2);
      g.clearRect(w - 2, 0, 2, 1); g.clearRect(w - 1, 0, 1, 2);
      g.clearRect(0, h - 1, 2, 1); g.clearRect(0, h - 2, 1, 2);
      g.clearRect(w - 2, h - 1, 2, 1); g.clearRect(w - 1, h - 2, 1, 2);
      g.fillStyle = '#3a2414';
      g.fillRect(1, 1, 1, 1); g.fillRect(w - 2, 1, 1, 1); g.fillRect(1, h - 2, 1, 1); g.fillRect(w - 2, h - 2, 1, 1);
    },

    dark(g, w, h) {
      g.fillStyle = '#0a0605'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#5c4232'; g.fillRect(1, 1, w - 2, h - 2);
      g.fillStyle = '#7a5a40'; g.fillRect(1, 1, w - 2, 1);
      g.fillStyle = '#3a281e'; g.fillRect(1, h - 2, w - 2, 1);
      g.clearRect(2, 2, w - 4, h - 4);
      g.fillStyle = 'rgba(18,12,10,0.92)'; g.fillRect(2, 2, w - 4, h - 4);
      g.fillStyle = 'rgba(255,200,140,0.06)'; g.fillRect(2, 2, w - 4, 1);
      cutCorners(g, w, h);
    },
  };

  const panelCache = new Map();
  S.panel = (x, y, w, h, style = 'wood') => {
    const ctx = S.ctx;
    if (!ctx) return;
    w = Math.round(w); h = Math.round(h);
    if (w < 3 || h < 3) return;
    const painter = PANEL_PAINTERS[style] || PANEL_PAINTERS.wood;
    const key = (PANEL_PAINTERS[style] ? style : 'wood') + ':' + w + 'x' + h;
    let c = panelCache.get(key);
    if (!c) {
      if (panelCache.size > 160) panelCache.clear();
      c = document.createElement('canvas');
      c.width = w; c.height = h;
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      painter(g, w, h);
      panelCache.set(key, c);
    }
    ctx.drawImage(c, Math.round(x), Math.round(y));
  };

  // ---------------------------------------------------------------------------
  // Napit (immediate mode)
  // ---------------------------------------------------------------------------
  const ui = { activeId: null, firedFrame: new Map(), hoverPointer: false };
  S.setPointer = () => { ui.hoverPointer = true; };

  // Warcraft-tyylinen pikselitaide-nahkarukkanen (kinnas) kursoriksi
  const GAUNTLET_PAL = {
    O: '#140a05', // tumma ääriviiva
    D: '#522b14', // syvä nahkavarjo
    M: '#824922', // lämmin ruskea nahka
    L: '#b06a34', // valaistu nahka
    H: '#d69052', // kirkas korostus
    C: '#3a1e0e', // ranteen taitos
    G: '#e8b848', // messinkiniitti
    Y: '#fff0a0', // kultainen kiilto / hover-hohde
  };
  const GAUNTLET_SPR = {
    idle: [
      'OO..............',
      'OHO.............',
      'OHLO............',
      '.OHLOOO.........',
      '.OMHLMLO........',
      '..OMLMLMO.......',
      '..ODMMLMMO......',
      '.OODMMLMMO......',
      'OHLODMMLMDO.....',
      'OMMLDMMMDMO.....',
      '.OMMDMMMDDO.....',
      '..OODMMMCCO.....',
      '...OCCCCCCDO....',
      '...OLLLLLLDMOO..',
      '....OMMGMMMDMO..',
      '....ODDDDDDDMO..',
      '.....OOOOOOOOO..',
    ],
    hover: [
      'OO..............',
      'OYO.............',
      'OYHO............',
      '.OYHOOO.........',
      '.OMYLHLO........',
      '..OMLHLMO.......',
      '..ODMMLMMO......',
      '.OODMMLMMO......',
      'OYHODMMLMDO.....',
      'OMMLDMMMDMO.....',
      '.OMMDMMMDDO.....',
      '..OODMMMCCO.....',
      '...OCCCCCCDO....',
      '...OLLLLLLDMOO..',
      '....OMMYMMMDMO..',
      '....ODDDDDDDMO..',
      '.....OOOOOOOOO..',
    ],
    down: [
      '................',
      '.OOOO...........',
      'OHLLLOO.........',
      'OMHLMLMO........',
      'ODMLMLMMO.......',
      '.ODMMMMMMO......',
      '.OOMMMLMMO......',
      'OHLOMMMLMDO.....',
      'OMMLDMMMDMO.....',
      '.OMMDMMMDDO.....',
      '..OODMMMCCO.....',
      '...OCCCCCCDO....',
      '...OLLLLLLDMOO..',
      '....OMMGMMMDMO..',
      '....ODDDDDDDMO..',
      '.....OOOOOOOOO..',
      '................',
    ],
  };
  const gauntletCache = {};
  function getGauntletCanvas(state) {
    if (gauntletCache[state]) return gauntletCache[state];
    const rows = GAUNTLET_SPR[state] || GAUNTLET_SPR.idle;
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = rows.length;
    const g = c.getContext('2d');
    for (let ry = 0; ry < rows.length; ry++) {
      const row = rows[ry];
      for (let rx = 0; rx < row.length; rx++) {
        const col = GAUNTLET_PAL[row[rx]];
        if (!col) continue;
        g.fillStyle = col;
        g.fillRect(rx, ry, 1, 1);
      }
    }
    gauntletCache[state] = c;
    return c;
  }
  function drawGauntletCursor(ctx, x, y, hover, down) {
    const state = down ? 'down' : hover ? 'hover' : 'idle';
    const img = getGauntletCanvas(state);
    ctx.drawImage(img, Math.round(x), Math.round(y));
  }

  const BTN_COL = {
    normal:   { out: '#140a05', body: '#7a5030', hl: '#a87444', sh: '#56371f', depth: '#2c1b0e', text: '#f4e9d8' },
    hover:    { out: '#140a05', body: '#90613a', hl: '#c48c54', sh: '#65412a', depth: '#2c1b0e', text: '#fff8e6' },
    pressed:  { out: '#140a05', body: '#664226', hl: '#7e5634', sh: '#4c3019', depth: '#2c1b0e', text: '#f0e2cc' },
    disabled: { out: '#151312', body: '#4a4644', hl: '#5d5956', sh: '#3a3634', depth: '#1e1c1b', text: '#8f8984' },
  };

  function hotkeyHit(hk) {
    if (!hk) return false;
    if (Array.isArray(hk)) return hk.some((k) => keysPressed.has(k));
    return keysPressed.has(hk);
  }

  S.button = (id, x, y, w, h, label, opts) => {
    opts = opts || {};
    const enabled = opts.enabled === undefined ? true : !!opts.enabled;
    const small = !!opts.small;
    const active = !!opts.active;
    const inp = S.input;
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    const over = S.hover(x, y, w, h);
    let clicked = false;

    if (enabled) {
      if (over) ui.hoverPointer = true;
      if (inp.pressed && over) ui.activeId = id;
      if (inp.released && over && ui.activeId === id) {
        clicked = true;
        ui.activeId = null;
      }
      if (!clicked && hotkeyHit(opts.hotkey)) clicked = true;
      if (clicked) {
        if (ui.firedFrame.get(id) === S.time.frame) clicked = false;
        else {
          ui.firedFrame.set(id, S.time.frame);
          if (S.audio && S.audio.sfx) S.audio.sfx('click');
        }
      }
    }

    // piirto
    const isDown = enabled && ui.activeId === id && inp.down && over;
    const st = !enabled ? 'disabled' : isDown ? 'pressed' : over ? 'hover' : 'normal';
    const c = BTN_COL[st];
    const depth = small ? 0 : 1;
    const off = (isDown && !small) ? 1 : 0;
    const fy = y + off;               // napin pinnan yläreuna
    const fh = h - depth;             // pinnan korkeus (ilman syvyysriviä)
    // syvyys / varjo alla
    if (depth && !isDown) {
      S.rect(x + 1, y + h - 1, w - 2, 1, c.depth);
    }
    // ääriviiva leikatuin kulmin
    const outCol = (active && enabled) ? '#f0c050' : c.out;
    S.rect(x + 1, fy, w - 2, fh, outCol);
    S.rect(x, fy + 1, w, fh - 2, outCol);
    if (active && enabled) {
      S.rect(x + 1, fy + 1, w - 2, fh - 2, '#140a05');
    }
    const ins = (active && enabled) ? 2 : 1;
    const bx = x + ins, by = fy + ins, bw = w - ins * 2, bh = fh - ins * 2;
    if (bw > 0 && bh > 0) {
      S.rect(bx, by, bw, bh, active && enabled && st === 'normal' ? '#8a5c30' : c.body);
      S.rect(bx, by, bw, 1, c.hl);
      if (bh > 2) {
        S.rect(bx, by + 1, 1, bh - 2, c.hl);
        S.rect(bx, by + bh - 1, bw, 1, c.sh);
        S.rect(bx + bw - 1, by + 1, 1, bh - 2, c.sh);
      }
    }
    if (label !== undefined && label !== null && label !== '') {
      const scale = Math.max(1, Math.round(opts.scale || 1));
      const lines = String(label).split('\n');
      const textH = (lines.length - 1) * S.LINE_H * scale + S.FONT_H * scale;
      const ty = fy + Math.floor((fh - textH) / 2);
      S.text(label, x + w / 2, ty, {
        color: opts.color && enabled ? opts.color : c.text,
        align: 'center', scale, shadow: enabled,
      });
    }
    return clicked;
  };

  // ---------------------------------------------------------------------------
  // Efektit: partikkelit, ruudun tärinä, leijuvat tekstit
  // ---------------------------------------------------------------------------
  const particles = [];
  const MAX_PARTICLES = 1600;
  const floats = [];
  let shakeAmt = 0;
  let shakeX = 0, shakeY = 0;

  const SPARK_COLS = ['#fff6c8', '#ffd860', '#ffb030', '#ff7a1a'];

  S.fx = {
    spawn(o) {
      if (!o) return;
      if (particles.length >= MAX_PARTICLES) particles.shift();
      const life = o.life !== undefined ? o.life : 0.6;
      particles.push({
        x: o.x || 0, y: o.y || 0,
        vx: o.vx || 0, vy: o.vy || 0,
        life, max: life > 0 ? life : 0.0001,
        color: o.color || (o.colors ? S.pick(o.colors) : '#ffd860'),
        size: o.size || 1,
        gravity: o.gravity || 0,
        drag: o.drag || 0,
        fade: o.fade === undefined ? true : !!o.fade,
      });
    },
    // opts: {color, colors, speed, speedMin, speedMax, angle, spread, life, lifeMin, lifeMax,
    //        size, gravity, drag, vx, vy, jitter}
    burst(x, y, n, opts) {
      opts = opts || {};
      const sMin = opts.speedMin !== undefined ? opts.speedMin : (opts.speed !== undefined ? opts.speed * 0.4 : 40);
      const sMax = opts.speedMax !== undefined ? opts.speedMax : (opts.speed !== undefined ? opts.speed : 150);
      const angle = opts.angle !== undefined ? opts.angle : -Math.PI / 2;
      const spread = opts.spread !== undefined ? opts.spread : Math.PI * 2;
      const lMin = opts.lifeMin !== undefined ? opts.lifeMin : (opts.life !== undefined ? opts.life * 0.6 : 0.25);
      const lMax = opts.lifeMax !== undefined ? opts.lifeMax : (opts.life !== undefined ? opts.life : 0.7);
      const jitter = opts.jitter || 0;
      const cols = opts.colors || (opts.color ? [opts.color] : SPARK_COLS);
      for (let i = 0; i < n; i++) {
        const a = angle + (Math.random() - 0.5) * spread;
        const sp = S.rand(sMin, sMax);
        S.fx.spawn({
          x: x + (jitter ? S.rand(-jitter, jitter) : 0),
          y: y + (jitter ? S.rand(-jitter, jitter) : 0),
          vx: Math.cos(a) * sp + (opts.vx || 0),
          vy: Math.sin(a) * sp + (opts.vy || 0),
          life: S.rand(lMin, lMax),
          color: S.pick(cols),
          size: opts.size || 1,
          gravity: opts.gravity !== undefined ? opts.gravity : 260,
          drag: opts.drag !== undefined ? opts.drag : 1.2,
          fade: opts.fade,
        });
      }
    },
    update(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        p.vy += p.gravity * dt;
        if (p.drag) {
          const k = Math.max(0, 1 - p.drag * dt);
          p.vx *= k; p.vy *= k;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      for (let i = floats.length - 1; i >= 0; i--) {
        floats[i].t += dt;
        if (floats[i].t >= floats[i].life) floats.splice(i, 1);
      }
    },
    draw(ctx) {
      ctx = ctx || S.ctx;
      const ga = ctx.globalAlpha;
      for (const p of particles) {
        const f = p.life / p.max;
        ctx.globalAlpha = p.fade ? Math.min(1, f * 2) * ga : ga;
        ctx.fillStyle = p.color;
        const s = p.size;
        ctx.fillRect(Math.round(p.x - (s >> 1)), Math.round(p.y - (s >> 1)), s, s);
      }
      ctx.globalAlpha = ga;
    },
    clear() { particles.length = 0; floats.length = 0; },
    count() { return particles.length; },
  };

  S.shake = (amount) => {
    shakeAmt = Math.min(24, Math.max(shakeAmt, Number(amount) || 0));
  };

  S.floatText = (str, x, y, color) => {
    if (floats.length > 40) floats.shift();
    floats.push({ str: String(str), x, y, color: color || '#f4e9d8', t: 0, life: 1.1 });
  };

  // M-näppäimen ilmoitus ylhäällä keskellä; edellinen ilmoitus korvataan, ettei pinoudu
  function muteNote(off) {
    for (let i = floats.length - 1; i >= 0; i--) if (floats[i].muteNote) floats.splice(i, 1);
    S.floatText(off ? 'Äänet pois' : 'Äänet päällä', S.W / 2, 44, off ? '#ffb070' : '#9be36a');
    if (floats.length) floats[floats.length - 1].muteNote = true;
  }

  function drawFloats(ctx) {
    const ga = ctx.globalAlpha;
    for (const f of floats) {
      const k = f.t / f.life;
      const rise = 22 * (1 - (1 - k) * (1 - k));
      ctx.globalAlpha = (k < 0.6 ? 1 : Math.max(0, 1 - (k - 0.6) / 0.4)) * ga;
      S.text(f.str, f.x, f.y - rise, { color: f.color, align: 'center' });
    }
    ctx.globalAlpha = ga;
  }

  // ---------------------------------------------------------------------------
  // Tila ja tallennus
  // ---------------------------------------------------------------------------
  const SAVE_KEY = 'seppa_save_v1';
  const SAVE_SLOTS = 5;

  S.newState = () => ({
    version: 1, day: 1, money: 30, rep: 0,
    clock: 480,
    upgrades: { hammer: 0, bellows: 0, anvil: 0, quench: 0, grind: 0 },
    stats: { served: 0, earned: 0, best: 0, angry: 0 },
    today: { earned: 0, served: 0, repStart: 0, log: [] },
    tut: { done: false, seen: {} },
    cat: { name: 'Noki', pets: 0, lastGiftDay: 0, lastCharmDay: 0 },
  });
  S.state = S.newState();

  function mergeState(raw) {
    const base = S.newState();
    if (!raw || typeof raw !== 'object' || raw.version !== 1) return null;
    for (const k of Object.keys(raw)) {
      if (k === '_meta') continue;
      const v = raw[k];
      if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) && v && typeof v === 'object') {
        base[k] = Object.assign(base[k], v);
      } else if (v !== undefined) {
        base[k] = v;
      }
    }
    if (!Array.isArray(base.today.log)) base.today.log = [];
    if (!base.tut || typeof base.tut !== 'object') base.tut = { done: false, seen: {} };
    if (!base.tut.seen || typeof base.tut.seen !== 'object') base.tut.seen = {};
    return base;
  }

  function slotKey(slot) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= SAVE_SLOTS) return null;
    return slot === 0 ? SAVE_KEY : SAVE_KEY + '_s' + slot;
  }

  S.save = {
    SLOTS: SAVE_SLOTS,
    slotKey,
    saveSlot(slot, label) {
      const key = slotKey(slot);
      if (!key) return false;
      try {
        const payload = Object.assign({}, S.state, {
          _meta: { savedAt: Date.now(), label: label ? String(label) : '' },
        });
        window.localStorage.setItem(key, JSON.stringify(payload));
        return true;
      } catch (e) {
        return false;
      }
    },
    loadSlot(slot) {
      const key = slotKey(slot);
      if (!key) return null;
      try {
        const s = window.localStorage.getItem(key);
        if (!s) return null;
        const st = mergeState(JSON.parse(s));
        if (st) S.state = st;
        return st;
      } catch (e) {
        return null;
      }
    },
    deleteSlot(slot) {
      const key = slotKey(slot);
      if (!key) return;
      try { window.localStorage.removeItem(key); } catch (e) { /* ei tallennusta */ }
    },
    peekSlot(slot) {
      const key = slotKey(slot);
      if (!key) return null;
      try {
        const s = window.localStorage.getItem(key);
        if (!s) return null;
        const raw = JSON.parse(s);
        const st = mergeState(raw);
        if (!st) return null;
        return {
          slot,
          day: st.day,
          clock: st.clock,
          money: st.money,
          rep: st.rep,
          royalTitle: st.royalTitle || null,
          kingChallenge: st.kingChallenge || null,
          savedAt: (raw._meta && raw._meta.savedAt) || 0,
          label: (raw._meta && raw._meta.label) || '',
        };
      } catch (e) {
        return null;
      }
    },
    list() {
      const out = [];
      for (let i = 0; i < SAVE_SLOTS; i++) out.push(S.save.peekSlot(i));
      return out;
    },
    hasAny() {
      return S.save.list().some(Boolean);
    },
    load() {
      return S.save.loadSlot(0);
    },
    write() {
      return S.save.saveSlot(0, 'Automaattinen');
    },
    clear() {
      S.save.deleteSlot(0);
    },
    has() {
      return !!S.save.peekSlot(0);
    },
  };

  // ---------------------------------------------------------------------------
  // Scenet
  // ---------------------------------------------------------------------------
  function clearFrameInput() {
    const i = S.input;
    i.pressed = false; i.released = false;
    i.rpressed = false; i.rreleased = false;
    i.wheel = 0;
    keysPressed.clear();
  }

  S.setScene = (name, params) => {
    const next = S.scenes[name];
    if (!next) {
      report('setScene', new Error('Tuntematon näkymä: ' + name));
      return;
    }
    const prev = S.scene ? S.scenes[S.scene] : null;
    if (prev && prev.exit) {
      try { prev.exit(); } catch (e) { report(S.scene + '.exit', e); }
    }
    S.prevScene = S.scene;
    S.scene = name;
    tutCur = null;
    tutLock = 0;
    clearFrameInput();
    ui.activeId = null;
    if (next.enter) {
      try { next.enter(params || {}); } catch (e) { report(name + '.enter', e); }
    }
  };

  // ---------------------------------------------------------------------------
  // Syöte ja skaalaus
  // ---------------------------------------------------------------------------
  let gestureByPointer = false, gestureAny = false;
  function unlockAudio(fromPointer) {
    if (fromPointer ? gestureByPointer : gestureAny) return;
    gestureAny = true;
    if (fromPointer) gestureByPointer = true;
    try {
      if (S.audio && S.audio.unlock) S.audio.unlock();
    } catch (e) { report('audio.unlock', e); }
  }

  function toLocal(e) {
    const cv = S.cv;
    if (!cv) return;
    const r = cv.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    S.input.x = Math.floor((e.clientX - r.left) * S.W / r.width);
    S.input.y = Math.floor((e.clientY - r.top) * S.H / r.height);
  }

  const PREVENT_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Backspace']);

  function bindInput() {
    const cv = S.cv;
    const inp = S.input;
    cv.addEventListener('pointerdown', (e) => {
      unlockAudio(true);
      toLocal(e);
      if (e.button === 0) { inp.down = true; inp.pressed = true; }
      else if (e.button === 2) { inp.rdown = true; inp.rpressed = true; }
      try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ei tukea */ }
      e.preventDefault();
    });
    window.addEventListener('pointermove', (e) => { toLocal(e); });
    window.addEventListener('pointerup', (e) => {
      toLocal(e);
      if (e.button === 0) { if (inp.down) inp.released = true; inp.down = false; }
      else if (e.button === 2) { if (inp.rdown) inp.rreleased = true; inp.rdown = false; }
    });
    window.addEventListener('pointercancel', () => {
      if (inp.down) inp.released = true;
      inp.down = false; inp.rdown = false;
      ui.activeId = null;
    });
    cv.addEventListener('pointerleave', () => { if (!inp.down) { inp.x = -1; inp.y = -1; } });
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
    cv.addEventListener('wheel', (e) => {
      let d = e.deltaY;
      if (e.deltaMode === 1) d *= 16;
      else if (e.deltaMode === 2) d *= 360;
      inp.wheel += d;
      e.preventDefault();
    }, { passive: false });
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (PREVENT_KEYS.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      unlockAudio(false);
      if (e.key === '§') {
        e.preventDefault();
        S.devOpen = !S.devOpen;
        ui.activeId = null;
        clearFrameInput();
        return;
      }
      if (S.devOpen) {
        if (e.code === 'Escape') {
          e.preventDefault();
          S.devOpen = false;
  S.devTestActive = false;
          ui.activeId = null;
          clearFrameInput();
        }
        return;
      }
      if (S.tut.isOpen()) {
        if (tutLock <= 0 && (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape')) {
          e.preventDefault();
          if (S.audio && S.audio.sfx) S.audio.sfx('click');
          S.tut.close();
        }
        return;
      }
      inp.keys.add(e.code);
      keysPressed.add(e.code);
      if (e.code === 'KeyM' && S.audio && S.audio.toggleMute) {
        try {
          const r = S.audio.toggleMute();
          muteNote(typeof S.audio.muted === 'boolean' ? S.audio.muted : !!r);
        } catch (err) { report('audio.toggleMute', err); }
      }
    });
    window.addEventListener('keyup', (e) => { inp.keys.delete(e.code); });
    window.addEventListener('blur', () => {
      inp.keys.clear();
      if (inp.down) inp.released = true;
      inp.down = false; inp.rdown = false;
    });
    window.addEventListener('resize', resize);
    if (window.matchMedia) {
      // reagoi zoomaukseen / näytön vaihtoon (devicePixelRatio muuttuu)
      const watchDpr = () => {
        try {
          const mq = window.matchMedia('(resolution: ' + (window.devicePixelRatio || 1) + 'dppx)');
          const fn = () => { mq.removeEventListener('change', fn); resize(); watchDpr(); };
          mq.addEventListener('change', fn);
        } catch (e) { /* vanha selain */ }
      };
      watchDpr();
    }
  }

  function resize() {
    const cv = S.cv;
    if (!cv) return;
    const help = document.getElementById('help');
    const helpH = help ? Math.ceil(help.getBoundingClientRect().height) + 12 : 26;
    // täytä saatavilla oleva selainikkuna 16:9-kuvasuhteella (pieni reuna kotelolle ja ohjeriville)
    const availW = Math.max(160, window.innerWidth - 32);
    const availH = Math.max(90, window.innerHeight - 32 - helpH);
    const scale = Math.min(availW / S.W, availH / S.H);
    const w = Math.max(1, Math.floor(S.W * scale));
    const h = Math.max(1, Math.floor(S.H * scale));
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
    S.pixelScale = scale;
  }

  // ---------------------------------------------------------------------------
  // Silmukka
  // ---------------------------------------------------------------------------
  function current() { return S.scene ? S.scenes[S.scene] : null; }

  function drawErrorOverlay(ctx) {
    if (!lastError || S.time.t - lastError.at > 6) return;
    let msg = 'Virhe: ' + lastError.msg;
    const maxChars = 62;
    if (msg.length > maxChars) msg = msg.slice(0, maxChars - 1) + '…';
    const w = S.textWidth(msg) + 8;
    ctx.globalAlpha = 1;
    S.rect(2, S.H - 14, w, 12, 'rgba(60,0,0,0.85)');
    S.rect(2, S.H - 14, w, 1, '#c03020');
    S.text(msg, 6, S.H - 12, { color: '#ffb0a0' });
  }

  function drawFatal(ctx) {
    ctx.fillStyle = '#140d0a';
    ctx.fillRect(0, 0, S.W, S.H);
    S.panel(120, 130, 400, 100, 'dark');
    S.text('Peliä ei voitu käynnistää', S.W / 2, 150, { color: '#ffb060', align: 'center', scale: 2 });
    const lines = S.wrap(S.fatalMsg || 'Näkymää ei ole asetettu.', 380);
    lines.slice(0, 4).forEach((l, i) => S.text(l, S.W / 2, 180 + i * S.LINE_H, { color: '#e8d8c0', align: 'center' }));
  }

  // ---------------------------------------------------------------------------
  // Dev Mode -paneeli (§)
  // ---------------------------------------------------------------------------
  let devTab = 'main';
  const devRc = { cat: 'all', page: 0, itemId: 'nails', matId: '', repair: false, returnScene: 'shop', wheelT: -1 };
  const DEV_CATS = [
    { id: 'all', label: 'Kaikki' },
    { id: 'arki', label: 'Arki' },
    { id: 'ase', label: 'Aseet' },
    { id: 'varuste', label: 'Varusteet' },
    { id: 'koriste', label: 'Koriste' },
    { id: 'special', label: 'Erikois' },
  ];
  const DEV_MAT_SHORT = {
    iron: 'Rauta', steel: 'Teräs', bronze: 'Pronssi', silver: 'Hopea',
    damascus: 'Damasko', whitebronze: 'Valkopr.', gold: 'Kulta',
  };

  function devClipText(str, maxW) {
    str = String(str || '');
    if (S.textWidth(str) <= maxW) return str;
    while (str.length > 1 && S.textWidth(str + '…') > maxW) str = str.slice(0, -1);
    return str.trimEnd() + '…';
  }

  function devLearnAllRecipes(yNote) {
    let added = 0;
    if (S.data && typeof S.data.learn === 'function') {
      if (S.data.ITEMS) {
        for (const id of Object.keys(S.data.ITEMS)) {
          if (S.data.learn(id)) added++;
        }
      }
      if (S.data.MATERIALS) {
        for (const id of Object.keys(S.data.MATERIALS)) {
          if (S.data.learn(id)) added++;
        }
      }
    }
    S.floatText(added > 0 ? ('Opittu ' + added + ' reseptiä!') : 'Kaikki reseptit jo opittu', S.W / 2, yNote, '#9be36a');
  }

  function devItemSourceTag(it) {
    if (!it) return '';
    if (it.royalOnly) return 'Kuningas';
    if (it.specialOnly) return 'Erikois';
    if (!it.recipe) return 'Perus';
    const src = it.recipe.source;
    if (src === 'shop') return 'Kauppa';
    if (src === 'merchant') return 'Kauppias';
    if (src === 'king') return 'Kuningas';
    return 'Resepti';
  }

  function devItemList(cat) {
    const ITEMS = (S.data && S.data.ITEMS) || {};
    const out = [];
    for (const id of Object.keys(ITEMS)) {
      const it = ITEMS[id];
      if (!it) continue;
      const isSpecial = !!(it.royalOnly || it.specialOnly);
      if (cat === 'special') {
        if (!isSpecial) continue;
      } else if (cat !== 'all') {
        if (isSpecial || it.group !== cat) continue;
      }
      out.push({ id, it });
    }
    return out;
  }

  function devStagesFor(itemId, matId, repair) {
    if (S.data && typeof S.data.stagesFor === 'function') {
      try {
        const s = S.data.stagesFor(itemId, matId || null, !!repair);
        if (Array.isArray(s) && s.length) return s;
      } catch (e) { /* */ }
    }
    const it = (S.data && S.data.ITEMS && S.data.ITEMS[itemId]) || {};
    const base = Array.isArray(it.stages) && it.stages.length ? it.stages.slice() : ['heat', 'hammer', 'shape', 'quench'];
    return repair ? base : ['material'].concat(base);
  }

  function startDevRecipeTest() {
    if (!S.scenes || !S.scenes.forge) return;
    const ITEMS = (S.data && S.data.ITEMS) || {};
    const MATS = (S.data && S.data.MATERIALS) || {};
    const itemId = ITEMS[devRc.itemId] ? devRc.itemId : (Object.keys(ITEMS)[0] || 'nails');
    const it = ITEMS[itemId] || { id: itemId, name: itemId };
    const matId = devRc.matId && MATS[devRc.matId] ? devRc.matId : null;
    const retScene = (S.scene && S.scene !== 'forge' && S.scenes[S.scene]) ? S.scene : (S.scenes.shop ? 'shop' : 'title');
    devRc.returnScene = retScene;

    const order = {
      item: itemId,
      material: matId,
      suppliedMaterial: !!matId,
      repair: !!devRc.repair,
      royal: itemId === 'crown',
      wishes: Array.isArray(it.wishes) && it.wishes.length ? [it.wishes[0]] : [],
      devTest: true,
      customer: { name: 'Reseptitesti' },
    };

    S.devTestActive = true;
    S.devOpen = false;
    ui.activeId = null;
    clearFrameInput();

    let doneCalled = false;
    S.setScene('forge', {
      order,
      onDone: (res) => {
        if (doneCalled) return;
        doneCalled = true;
        S.devTestActive = false;
        const back = (devRc.returnScene && S.scenes[devRc.returnScene]) ? devRc.returnScene : (S.scenes.shop ? 'shop' : 'title');
        S.setScene(back, {});
        devTab = 'recipes';
        S.devOpen = true;
        ui.activeId = null;
        clearFrameInput();
        if (res && res.quality != null) {
          const m = MATS[res.material];
          const mName = m ? m.name : (res.material || '');
          S.floatText(it.name + (mName ? ' (' + mName + ')' : '') + ': ' + Math.round(res.quality) + '/100', S.W / 2, 52, '#f0c050');
        } else {
          S.floatText('Reseptitesti keskeytetty', S.W / 2, 52, '#d8c8b0');
        }
      },
    });
  }

  function drawDevRecipes(ctx, px, py, pw, ph) {
    const ITEMS = (S.data && S.data.ITEMS) || {};
    const MATS = (S.data && S.data.MATERIALS) || {};
    const stageNames = (S.data && S.data.STAGE_NAMES) || {};
    const stageLbl = (k) => stageNames[k] || k;

    const list = devItemList(devRc.cat);
    if (!ITEMS[devRc.itemId] && list.length) devRc.itemId = list[0].id;
    const perPage = 12;
    const pages = Math.max(1, Math.ceil(list.length / perPage));
    const wh = (S.input && S.input.wheel) || 0;
    if (wh && S.time.t - devRc.wheelT > 0.22) {
      devRc.wheelT = S.time.t;
      devRc.page = S.clamp(devRc.page + (wh > 0 ? 1 : -1), 0, pages - 1);
    }
    devRc.page = S.clamp(devRc.page, 0, pages - 1);

    // 1. Kategoria-suodattimet + sivutus
    let cx = px + 14;
    const yCat = py + 32;
    for (let i = 0; i < DEV_CATS.length; i++) {
      const c = DEV_CATS[i];
      const cw = Math.max(46, S.textWidth(c.label) + 12);
      if (S.button('dev_rc_cat_' + c.id, cx, yCat, cw, 16, c.label, { small: true, active: devRc.cat === c.id })) {
        if (devRc.cat !== c.id) {
          devRc.cat = c.id;
          devRc.page = 0;
          const nl = devItemList(c.id);
          if (nl.length && !nl.some((x) => x.id === devRc.itemId)) devRc.itemId = nl[0].id;
        }
      }
      cx += cw + 4;
    }
    if (pages > 1) {
      const pgX = px + pw - 14 - 84;
      if (S.button('dev_rc_prev', pgX, yCat, 20, 16, '<', { small: true, enabled: devRc.page > 0 }) && devRc.page > 0) devRc.page--;
      S.text((devRc.page + 1) + '/' + pages, pgX + 42, yCat + 4, { align: 'center', color: '#d8c8b0' });
      if (S.button('dev_rc_next', pgX + 64, yCat, 20, 16, '>', { small: true, enabled: devRc.page < pages - 1 }) && devRc.page < pages - 1) devRc.page++;
    } else {
      S.text(list.length + ' kpl', px + pw - 14, yCat + 4, { align: 'right', color: '#a89c90' });
    }

    // 2. Reseptiruudukko (3 saraketta × 4 riviä)
    const slice = list.slice(devRc.page * perPage, (devRc.page + 1) * perPage);
    const colW = 168, rowH = 31, gapX = 4, gapY = 3;
    const gx0 = px + 14, gy0 = py + 53;
    const previewMat = (devRc.matId && MATS[devRc.matId]) ? devRc.matId : 'iron';

    for (let i = 0; i < slice.length; i++) {
      const entry = slice[i];
      const id = entry.id;
      const it = entry.it;
      const col = i % 3;
      const row = Math.floor(i / 3);
      const rx = gx0 + col * (colW + gapX);
      const ry = gy0 + row * (rowH + gapY);
      const sel = devRc.itemId === id;
      const over = S.hover(rx, ry, colW, rowH);
      if (over) ui.hoverPointer = true;
      if (over && S.input.pressed) {
        devRc.itemId = id;
        if (S.audio && S.audio.sfx) S.audio.sfx('click');
      }

      S.rect(rx, ry, colW, rowH, sel ? '#f0c050' : (over ? '#7a6854' : '#161210'));
      S.rect(rx + 1, ry + 1, colW - 2, rowH - 2, sel ? '#3d2c1a' : (over ? '#302720' : '#241e1a'));
      // Esineen pienoiskuva
      S.rect(rx + 3, ry + 3, 34, 25, '#16100c');
      if (S.spr && typeof S.spr.drawItem === 'function') {
        const sz = S.spr.ITEM_SIZE && S.spr.ITEM_SIZE[id];
        const iw = sz ? (Array.isArray(sz) ? sz[0] : (sz.w || 24)) : 24;
        const ih = sz ? (Array.isArray(sz) ? sz[1] : (sz.h || 24)) : 24;
        const sc = Math.min(1, 30 / Math.max(1, iw), 21 / Math.max(1, ih));
        ctx.save();
        ctx.beginPath();
        ctx.rect(rx + 3, ry + 3, 34, 25);
        ctx.clip();
        try { S.spr.drawItem(ctx, id, previewMat, rx + 20, ry + 15, { scale: sc, quality: 95 }); } catch (e) { /* */ }
        ctx.restore();
      }

      const tx = rx + 41, twMax = colW - 45;
      S.text(devClipText(it.name || id, twMax), tx, ry + 5, { color: sel ? '#ffd870' : '#f4e9d8' });
      const stg = devStagesFor(id, devRc.matId, devRc.repair).filter((k) => k !== 'material');
      const sub = devItemSourceTag(it) + ' · ' + stg.length + ' v.';
      S.text(devClipText(sub, twMax), tx, ry + 17, { color: sel ? '#d8c098' : '#9c8e7c' });
    }
    if (!slice.length) {
      S.text('Ei reseptejä tässä kategoriassa.', px + pw / 2, gy0 + 54, { align: 'center', color: '#8a7a68' });
    }

    // 3. Metallivalinta (kaikki materiaalit + "Pajassa")
    const yMat = py + 193;
    S.text('Metalli:', px + 14, yMat + 4, { color: '#d8c8b0' });
    let mx = px + 64;
    const matKeys = [''].concat(Object.keys(MATS));
    for (let i = 0; i < matKeys.length; i++) {
      const mk = matKeys[i];
      const lbl = mk === '' ? 'Pajassa' : (DEV_MAT_SHORT[mk] || (MATS[mk] && MATS[mk].name) || mk);
      const mw = Math.max(40, S.textWidth(lbl) + 8);
      if (mx + mw > px + pw - 12) break;
      if (S.button('dev_rc_mat_' + (mk || 'forge'), mx, yMat, mw, 16, lbl, { small: true, active: devRc.matId === mk })) {
        devRc.matId = mk;
      }
      mx += mw + 3;
    }

    // 4. Valitun reseptin tiedot + Uusi/Korjaus-kytkin
    const yInf = py + 214;
    const selIt = ITEMS[devRc.itemId] || { id: devRc.itemId, name: devRc.itemId || '-' };
    const selMat = devRc.matId && MATS[devRc.matId] ? MATS[devRc.matId].name : 'Valitse pajassa (ilmainen)';
    S.rect(px + 14, yInf, pw - 28, 36, '#1a1614');
    S.rect(px + 14, yInf, pw - 28, 1, '#5c5650');
    S.rect(px + 14, yInf + 35, pw - 28, 1, '#0e0a08');

    const repBtnW = 92;
    const headMaxW = pw - 28 - repBtnW - 18;
    S.text(devClipText(selIt.name + ' · ' + selMat, headMaxW), px + 20, yInf + 6, { color: '#f0c050' });
    if (S.button('dev_rc_rep', px + pw - 18 - repBtnW, yInf + 3, repBtnW, 15, devRc.repair ? 'Tila: Korjaus' : 'Tila: Uusi', { small: true, active: devRc.repair })) {
      devRc.repair = !devRc.repair;
    }
    const stages = devStagesFor(devRc.itemId, devRc.matId, devRc.repair).filter((k) => !devRc.matId || k !== 'material');
    const stgStr = 'Vaiheet: ' + stages.map(stageLbl).join(' · ');
    S.text(devClipText(stgStr, pw - 40), px + 20, yInf + 21, { color: '#d8c8b0' });

    // 5. Alarivin toiminnot
    S.rect(px + 12, py + 255, pw - 24, 1, '#5c5650');
    const yBot = py + 265;
    if (S.button('dev_rc_forge', px + 14, yBot, 140, 24, 'Tao nyt!', { active: true, enabled: !!(S.scenes && S.scenes.forge) })) {
      startDevRecipeTest();
      return;
    }
    if (S.button('dev_rc_rand', px + 162, yBot, 108, 24, 'Satunnainen')) {
      const all = devItemList('all');
      if (all.length) {
        const pickItem = S.pick(all);
        devRc.cat = 'all';
        devRc.itemId = pickItem.id;
        const idx = all.findIndex((x) => x.id === pickItem.id);
        devRc.page = idx >= 0 ? Math.floor(idx / perPage) : 0;
      }
      const mks = Object.keys(MATS);
      if (mks.length) devRc.matId = S.pick(mks);
    }
    if (S.button('dev_rc_learn', px + 278, yBot, 152, 24, 'Opi kaikki reseptit')) {
      devLearnAllRecipes(yBot - 6);
    }
    if (S.button('dev_rc_close', px + 438, yBot, 88, 24, 'Sulje (§)')) {
      S.devOpen = false;
      ui.activeId = null;
      clearFrameInput();
    }
  }

  function ensureDevState() {
    if (!S.state || typeof S.state !== 'object') S.state = S.newState();
    const st = S.state;
    if (!st.upgrades || typeof st.upgrades !== 'object') st.upgrades = {};
    if (typeof st.day !== 'number' || !isFinite(st.day)) st.day = 1;
    if (typeof st.money !== 'number' || !isFinite(st.money)) st.money = 0;
    if (typeof st.rep !== 'number' || !isFinite(st.rep)) st.rep = 0;
    return st;
  }

  function drawDevPanel(ctx) {
    const st = ensureDevState();
    const px = 50, py = 25, pw = 540, ph = 310;
    S.panel(px, py, pw, ph, 'stone');

    // Otsikko + välilehdet
    S.text('DEV MODE', px + 14, py + 13, { color: '#f0c050' });
    if (S.button('dev_tab_main', px + 80, py + 9, 68, 16, 'Yleinen', { small: true, active: devTab === 'main' })) {
      devTab = 'main';
    }
    if (S.button('dev_tab_recipes', px + 152, py + 9, 98, 16, 'Reseptitesti', { small: true, active: devTab === 'recipes' })) {
      devTab = 'recipes';
    }
    if (S.scene) {
      S.text('Näkymä: ' + S.scene, px + pw - 14, py + 13, { color: '#b8a898', align: 'right' });
    }
    S.rect(px + 12, py + 27, pw - 24, 1, '#5c5650');

    if (devTab === 'recipes') {
      drawDevRecipes(ctx, px, py, pw, ph);
      return;
    }

    // 1. Päivä (vaihto nollaa ja käynnistää koko päivän heti: uudet asiakkaat, tapahtuma, kello 08:00)
    const refreshDay = (closePanel) => {
      st.clock = 480;
      st.event = null;
      st.today = { earned: 0, served: 0, repStart: Number(st.rep) || 0, log: [], spent: 0, visitors: 0, recipes: 0 };
      if (st.merchant && typeof st.merchant === 'object') {
        if (st.merchant.checked === st.day) st.merchant.checked = 0;
        if (st.merchant.day === st.day) st.merchant.day = 0;
        st.merchant.due = 0;
      }
      if (st.specialsDone && typeof st.specialsDone === 'object') {
        delete st.specialsDone[st.day];
      }
      if (st.day >= 2 && st.tut && typeof st.tut === 'object') st.tut.done = true;
      if (closePanel) {
        S.devOpen = false;
  S.devTestActive = false;
        ui.activeId = null;
        clearFrameInput();
      }
      if (S.scenes && S.scenes.shop) S.setScene('shop', { start: true });
    };
    const yDay = py + 32;
    S.text('Päivä:', px + 14, yDay + 4, { color: '#d8c8b0' });
    S.text(String(st.day), px + 54, yDay + 4, { color: '#fff4d8' });
    if (S.button('dev_day_m1', px + 130, yDay, 28, 16, '-1', { small: true })) {
      st.day = Math.max(1, Math.round(st.day) - 1);
      refreshDay(false);
    }
    if (S.button('dev_day_p1', px + 162, yDay, 28, 16, '+1', { small: true })) {
      st.day = Math.round(st.day) + 1;
      refreshDay(false);
    }
    if (S.button('dev_day_9', px + 194, yDay, 40, 16, 'Pv 9', { small: true })) {
      st.day = 9;
      refreshDay(false);
    }
    if (S.button('dev_day_10', px + 238, yDay, 116, 16, 'Pv 10 (Kuningas)', { small: true })) {
      st.day = 10;
      st.kingChallenge = null;
      refreshDay(false);
      S.floatText('Päivä 10 (Kuningas) käynnistetty', S.W / 2, py + 24, '#f0c050');
    }
    if (S.button('dev_start_day', px + 358, yDay, 114, 16, 'Käynnistä päivä', { small: true, active: true })) {
      refreshDay(true);
      return;
    }
    if (st.kingChallenge) {
      S.text(String(st.kingChallenge), px + pw - 14, yDay + 4, { color: '#c8b89a', align: 'right' });
    }

    // 2. Rahat
    const yMon = py + 53;
    S.text('Rahat:', px + 14, yMon + 4, { color: '#d8c8b0' });
    S.text(S.fmtMoney(st.money), px + 54, yMon + 4, { color: '#f4d060' });
    if (S.button('dev_mon_m100', px + 130, yMon, 42, 16, '-100', { small: true })) {
      st.money = Math.max(0, Math.round(st.money - 100));
    }
    if (S.button('dev_mon_p100', px + 176, yMon, 42, 16, '+100', { small: true })) {
      st.money = Math.round(st.money + 100);
    }
    if (S.button('dev_mon_p1000', px + 222, yMon, 48, 16, '+1000', { small: true })) {
      st.money = Math.round(st.money + 1000);
    }
    if (S.button('dev_mon_0', px + 274, yMon, 42, 16, '0 mk', { small: true })) {
      st.money = 0;
    }

    // 3. Maine (0, -10, +10 ja suorat tähtitasot 1*-5*)
    const yRep = py + 74;
    const repVal = Math.round(st.rep);
    const curStars = Math.floor(S.clamp(repVal, 0, 100) / 20);
    S.text('Maine:', px + 14, yRep + 4, { color: '#d8c8b0' });
    S.text(repVal + ' / 100', px + 54, yRep + 4, { color: repVal >= 100 ? '#f0c050' : '#9be36a' });
    if (S.button('dev_rep_0', px + 126, yRep, 24, 16, '0', { small: true })) {
      st.rep = 0;
    }
    if (S.button('dev_rep_m10', px + 154, yRep, 32, 16, '-10', { small: true })) {
      st.rep = S.clamp(repVal - 10, 0, 100);
    }
    if (S.button('dev_rep_p10', px + 190, yRep, 32, 16, '+10', { small: true })) {
      st.rep = S.clamp(repVal + 10, 0, 100);
    }
    for (let s = 1; s <= 5; s++) {
      if (S.button('dev_rep_s' + s, px + 228 + (s - 1) * 28, yRep, 25, 16, s + '*', { small: true, active: curStars === s })) {
        st.rep = s * 20;
      }
    }
    const tierObj = S.data && typeof S.data.repTier === 'function' ? S.data.repTier(st.rep) : null;
    if (tierObj && tierObj.name) {
      S.text(tierObj.name, px + pw - 14, yRep + 4, { color: st.rep >= 100 ? '#f0c050' : '#c8b89a', align: 'right' });
    }

    S.rect(px + 12, py + 96, pw - 24, 1, '#5c5650');

    // 4. Päivitykset (2 saraketta)
    const yUpHdr = py + 102;
    S.text('Päivitykset:', px + 14, yUpHdr + 4, { color: '#f0c050' });
    const ups = (S.data && S.data.UPGRADES) ? S.data.UPGRADES : null;
    const upKeys = ups ? Object.keys(ups) : [];
    if (S.button('dev_up_all0', px + pw - 166, yUpHdr, 72, 16, 'Kaikki 0', { small: true, enabled: upKeys.length > 0 })) {
      for (let i = 0; i < upKeys.length; i++) st.upgrades[upKeys[i]] = 0;
    }
    if (S.button('dev_up_allmax', px + pw - 90, yUpHdr, 76, 16, 'Kaikki MAX', { small: true, enabled: upKeys.length > 0 })) {
      for (let i = 0; i < upKeys.length; i++) {
        const k = upKeys[i];
        const u = ups[k];
        const maxLv = (u && Array.isArray(u.levels) && u.levels.length > 0) ? u.levels.length - 1 : 3;
        st.upgrades[k] = maxLv;
      }
    }

    const half = Math.ceil(upKeys.length / 2);
    const yUpStart = py + 125;
    for (let i = 0; i < upKeys.length; i++) {
      const k = upKeys[i];
      const u = ups[k];
      const col = i < half ? 0 : 1;
      const row = i < half ? i : i - half;
      const cx = px + 14 + col * 262;
      const ry = yUpStart + row * 23;
      const maxLv = (u && Array.isArray(u.levels) && u.levels.length > 0) ? u.levels.length - 1 : 3;
      const lv = S.clamp(Math.round(Number(st.upgrades[k]) || 0), 0, maxLv);
      const name = (u && u.name) ? u.name : k;
      S.text(name, cx, ry + 4, { color: '#e8dcc8' });
      if (S.button('dev_up_m_' + k, cx + 150, ry, 22, 16, '-', { small: true, enabled: lv > 0 })) {
        st.upgrades[k] = Math.max(0, lv - 1);
      }
      const lvCol = lv >= maxLv ? '#f0c050' : lv > 0 ? '#9be36a' : '#a89c90';
      S.text(lv + '/' + maxLv, cx + 193, ry + 4, { color: lvCol, align: 'center' });
      if (S.button('dev_up_p_' + k, cx + 214, ry, 22, 16, '+', { small: true, enabled: lv < maxLv })) {
        st.upgrades[k] = Math.min(maxLv, lv + 1);
      }
    }

    // 5. Alarivi
    S.rect(px + 12, py + 252, pw - 24, 1, '#5c5650');
    const yBot = py + 265;
    if (S.button('dev_learn_all', px + 14, yBot, 122, 24, 'Opi kaikki reseptit')) {
      devLearnAllRecipes(yBot - 6);
    }
    if (S.button('dev_reset_king', px + 142, yBot, 104, 24, 'Nollaa haasteet')) {
      st.kingChallenge = null;
      st.royalTitle = null;
      st.specialsDone = {};
      st.merchant = { day: 0, checked: 0, due: 0 };
      S.floatText('Haasteet nollattu!', S.W / 2, yBot - 6, '#f0c050');
    }
    if (S.button('dev_test_prison', px + 252, yBot, 92, 24, 'Testaa tyrmä', { enabled: !!(S.scenes && S.scenes.kingPrison) })) {
      S.devOpen = false;
  S.devTestActive = false;
      ui.activeId = null;
      clearFrameInput();
      if (S.scenes && S.scenes.kingPrison) {
        S.setScene('kingPrison', {
          outcome: 'failed',
          imprisoned: true,
          result: { quality: 62, flaws: ['Epätasainen reuna', 'Huono kiillotus'] },
          q: 62,
          reward: 0,
          repDelta: -15,
          declined: false,
        });
      }
      return;
    }
    if (S.button('dev_save', px + 350, yBot, 82, 24, 'Tallenna')) {
      const ok = S.save && S.save.write ? S.save.write() : false;
      S.floatText(ok ? 'Tallennettu!' : 'Tallennus epäonnistui', S.W / 2, yBot - 6, ok ? '#9be36a' : '#ff8070');
    }
    if (S.button('dev_close', px + 438, yBot, 88, 24, 'Sulje (§)')) {
      S.devOpen = false;
  S.devTestActive = false;
      ui.activeId = null;
      clearFrameInput();
    }
  }

  // ---------------------------------------------------------------------------
  // Päivän 1 keskeyttävä tutoriaali (S.tut) - visuaaliset minidemo-ohjeet
  // ---------------------------------------------------------------------------
  const TUT_STEPS = {
    shop_welcome: {
      title: 'Tervetuloa pajaan!',
      hl: { x: 416, y: 24, w: 216, h: 232 },
      lines: 'Tarkista tilaus ja kärsivällisyys -> klikkaa Otan työn.',
    },
    forge_material: {
      title: '1. Materiaali',
      hl: { x: 52, y: 40, w: 412, h: 260 },
      lines: 'Valitse metalli ja vihreä suositusmäärä harkkoja.',
    },
    forge_heat: {
      title: '2. Ahjo',
      hl: { x: 6, y: 40, w: 42, h: 260 },
      lines: 'Pumppaa pitämällä pohjassa, päästä välillä irti. Pidä vihreällä!',
    },
    forge_hammer: {
      title: '3. Vasarointi',
      hl: { x: 52, y: 40, w: 412, h: 260 },
      lines: 'Lyö kun rengas osuu ympyrään. Kylmä metalli -> R.',
    },
    forge_shape: {
      title: '4. Muotoilu',
      hl: { x: 470, y: 40, w: 162, h: 135 },
      lines: 'Täytä pohjakuvio: 1 tasoita · 2 siirrä (Q/E) · 3 leikkaa.',
    },
    forge_quench: {
      title: '5. Karkaisu',
      hl: { x: 6, y: 40, w: 42, h: 260 },
      lines: 'Odota siniseen merkkiin -> upota pohjassa -> irrota vihreällä.',
    },
    forge_grind: {
      title: '6. Hionta',
      hl: { x: 52, y: 40, w: 412, h: 260 },
      lines: 'Vedä terää tasaisesti. Älä hio yli 100-viivan tai terä menee rikki!',
    },
    forge_hilt: {
      title: 'Kahvan kiinnitys',
      hl: { x: 52, y: 40, w: 412, h: 260 },
      lines: '1. Materiaali -> 2. Suorista vihreälle -> 3. Kiilaa ×3.',
    },
    forge_polish: {
      title: 'Lämpösinistys',
      hl: { x: 52, y: 40, w: 412, h: 260 },
      lines: '1. Kiillota vetämällä -> 2. Kuumenna ja irrota vihreällä.',
    },
    forge_cast: {
      title: 'Valaminen',
      hl: { x: 52, y: 40, w: 412, h: 260 },
      lines: 'Kaada tasaisesti vihreällä viivaan asti -> murra savimuotti.',
    },
    shop_haggle: {
      title: 'Tinkiminen',
      hl: { x: 414, y: 24, w: 220, h: 232 },
      lines: 'Oikealle = +rahaa (pinna kuluu) · Vasemmalle = +maine.',
    },
    dayEnd_first: {
      title: 'Päivä 1 päättyi!',
      hl: null,
      lines: 'Päivitä työkalut ja reseptit illalla ennen uutta päivää.',
    },
  };

  // Visuaalisen tutoriaalin pikseligrafiikka-apurit
  function tutCard(x, y, w, h, fill, border) {
    S.rect(x, y, w, h, border || '#4a3a2c');
    S.rect(x + 1, y + 1, w - 2, h - 2, fill || '#1b1410');
  }
  function tutKey(lbl, x, y, active) {
    const w = Math.max(14, S.textWidth(lbl) + 8);
    const h = 13;
    S.rect(x, y, w, h, active ? '#f0c050' : '#140c08');
    S.rect(x + 1, y + 1, w - 2, h - 2, active ? '#6a4a24' : '#3a2c22');
    S.rect(x + 1, y + 1, w - 2, 1, active ? '#ffd878' : '#5e4b3c');
    S.text(lbl, x + Math.round(w / 2), y + 3, { align: 'center', color: active ? '#fff8d0' : '#f4e9d8' });
    return w;
  }
  function tutMouse(x, y, pressed) {
    S.rect(x, y + 1, 10, 12, '#140c08');
    S.rect(x + 1, y, 8, 14, '#140c08');
    S.rect(x + 1, y + 1, 8, 12, '#b8a898');
    S.rect(x + 1, y + 1, 4, 5, pressed ? '#ffd260' : '#d8ccb8');
    S.rect(x + 5, y + 1, 1, 5, '#4a3c32');
    S.rect(x + 1, y + 6, 8, 1, '#4a3c32');
  }
  function tutArrowR(x, y, col) {
    col = col || '#f0c050';
    S.rect(x, y + 2, 6, 2, col);
    S.rect(x + 6, y, 1, 6, col);
    S.rect(x + 7, y + 1, 1, 4, col);
    S.rect(x + 8, y + 2, 1, 2, col);
  }
  function tutArrowL(x, y, col) {
    col = col || '#f0c050';
    S.rect(x + 3, y + 2, 6, 2, col);
    S.rect(x + 2, y, 1, 6, col);
    S.rect(x + 1, y + 1, 1, 4, col);
    S.rect(x, y + 2, 1, 2, col);
  }
  function tutRing(cx, cy, r, col) {
    const n = Math.max(12, Math.round(r * 6));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      S.rect(cx + Math.cos(a) * r - 1, cy + Math.sin(a) * r - 1, 2, 2, col);
    }
  }
  function tutCheck(x, y, col) {
    col = col || '#9fe07a';
    S.rect(x, y + 3, 2, 2, col);
    S.rect(x + 2, y + 5, 2, 2, col);
    S.rect(x + 4, y + 3, 2, 2, col);
    S.rect(x + 6, y + 1, 2, 2, col);
  }
  function tutCross(x, y, col) {
    col = col || '#ff6a5a';
    for (let i = 0; i < 6; i++) {
      S.rect(x + i, y + i, 2, 1, col);
      S.rect(x + 5 - i, y + i, 2, 1, col);
    }
  }
  function tutHeart(x, y, col) {
    col = col || '#e05040';
    S.rect(x + 1, y, 2, 1, col); S.rect(x + 5, y, 2, 1, col);
    S.rect(x, y + 1, 8, 2, col);
    S.rect(x + 1, y + 3, 6, 1, col);
    S.rect(x + 2, y + 4, 4, 1, col);
    S.rect(x + 3, y + 5, 2, 1, col);
  }

  function drawTutDemo(ctx, id, x, y, w, h, t) {
    // Tumma demo-kehys
    S.rect(x, y, w, h, '#0e0a08');
    S.rect(x + 1, y + 1, w - 2, h - 2, '#17110d');
    S.rect(x + 1, y + 1, w - 2, 1, '#2b2018');
    S.rect(x + 1, y + h - 2, w - 2, 1, '#3b2c20');

    if (id === 'shop_welcome') {
      // 1. Tilauskortti -> 2. Kärsivällisyys -> 3. Otan työn
      tutCard(x + 10, y + 10, 84, 72, '#281b12', '#6e4e32');
      S.text('TILAUS', x + 52, y + 15, { align: 'center', color: '#ffd27a' });
      S.rect(x + 18, y + 26, 68, 24, '#160f0a');
      // Pieni miekka
      S.rect(x + 26, y + 37, 44, 3, '#c8d0dc');
      S.rect(x + 70, y + 38, 4, 1, '#eef2f8');
      S.rect(x + 34, y + 33, 2, 11, '#d8a848');
      S.rect(x + 21, y + 37, 13, 3, '#7a4a24');
      S.text('Toive', x + 52, y + 56, { align: 'center', color: '#ffd27a' });
      S.text('Hinta', x + 52, y + 68, { align: 'center', color: '#bfa888' });

      tutArrowR(x + 99, y + 43, '#f0c050');

      const p = 1 - ((t * 0.28) % 1);
      const pCol = p > 0.55 ? '#5fb04a' : p > 0.28 ? '#e0c040' : '#e05040';
      tutCard(x + 113, y + 10, 92, 72, '#201712', p <= 0.28 && Math.floor(t * 6) % 2 ? '#ff6a5a' : '#584434');
      tutHeart(x + 122, y + 20, pCol);
      S.bar(x + 134, y + 20, 62, 6, p, pCol);
      S.text('Kärsivällisyys', x + 159, y + 34, { align: 'center', color: '#e8dcc8' });
      S.text(p <= 0.28 ? 'Kiire!' : 'Aikaa on', x + 159, y + 52, { align: 'center', color: pCol });
      if (p <= 0.28) S.text('-Maine', x + 159, y + 66, { align: 'center', color: '#ff7a6a' });

      tutArrowR(x + 210, y + 43, '#f0c050');

      const clickPhase = (t * 0.9) % 1;
      const clicking = clickPhase > 0.55 && clickPhase < 0.78;
      tutCard(x + 224, y + 10, 86, 72, '#201712', '#584434');
      const bx = x + 232, by = y + 22;
      S.rect(bx, by, 70, 20, clicking ? '#ffd260' : '#90613a');
      S.rect(bx + 1, by + 1, 68, 18, clicking ? '#664226' : '#7a5030');
      S.text('Otan työn', bx + 35, by + 6, { align: 'center', color: '#fff8e6' });
      // Animoitu kursori
      const cx = bx + 52 - Math.sin(clickPhase * Math.PI) * 10;
      const cy = by + 24 - Math.sin(clickPhase * Math.PI) * 9;
      if (clicking) tutRing(cx, cy, 6 + (clickPhase - 0.55) * 24, '#ffe070');
      S.rect(cx, cy, 2, 8, '#fff8e6');
      S.rect(cx + 2, cy + 2, 2, 5, '#fff8e6');
      S.rect(cx + 4, cy + 4, 2, 2, '#fff8e6');
      tutKey('Enter', x + 248, y + 59, clicking);
      return;
    }

    if (id === 'forge_material') {
      const pulse = Math.sin(t * 5) > 0;
      const drawIngot = (ix, iy) => {
        S.rect(ix, iy, 28, 7, '#5a606c');
        S.rect(ix + 1, iy, 26, 2, '#b8c0cc');
        S.rect(ix + 1, iy + 6, 26, 1, '#2b2d34');
      };
      // Liian vähän
      tutCard(x + 10, y + 10, 94, 72, '#211512', '#6a3028');
      drawIngot(x + 43, y + 34);
      tutCross(x + 88, y + 16, '#ff6a5a');
      S.text('1 harkko', x + 57, y + 16, { align: 'center', color: '#c8b090' });
      S.text('Hauras', x + 57, y + 66, { align: 'center', color: '#ff7a6a' });

      // Suositus (vihreä)
      tutCard(x + 113, y + 10, 94, 72, '#182414', pulse ? '#9fe07a' : '#5a9444');
      drawIngot(x + 146, y + 30);
      drawIngot(x + 146, y + 40);
      tutCheck(x + 190, y + 16, '#9fe07a');
      S.text('Suositus', x + 160, y + 16, { align: 'center', color: '#9fe07a' });
      S.text('Tasapaino!', x + 160, y + 66, { align: 'center', color: '#9fe07a' });

      // Liikaa
      tutCard(x + 216, y + 10, 94, 72, '#221b12', '#7a5c28');
      for (let i = 0; i < 4; i++) drawIngot(x + 249, y + 25 + i * 8);
      S.text('4 harkkoa', x + 263, y + 14, { align: 'center', color: '#c8b090' });
      S.text('Raskas', x + 263, y + 68, { align: 'center', color: '#ffd27a' });
      return;
    }

    if (id === 'forge_heat') {
      const cyc = (t * 0.55) % 1;
      const pumping = cyc < 0.45;
      const heat = 0.56 + 0.16 * Math.sin(t * 2.4);
      // Palkeet vasemmalla
      const sq = pumping ? 5 : 0;
      S.rect(x + 16, y + 18 + sq, 46, 7, '#7a4a24');
      S.rect(x + 18, y + 25 + sq, 42, 16 - sq * 1.4, '#4a2c18');
      S.rect(x + 16, y + 41 - sq * 0.4, 46, 7, '#653a1c');
      S.rect(x + 62, y + 31, 14, 5, '#8a8e98');
      if (pumping) {
        for (let i = 0; i < 4; i++) {
          const spx = x + 78 + ((t * 50 + i * 9) % 24);
          const spy = y + 32 + Math.sin(t * 14 + i) * 6;
          S.rect(spx, spy, 2, 2, i % 2 ? '#ffd860' : '#ff7a20');
        }
      }
      tutMouse(x + 18, y + 60, pumping);
      S.text('/', x + 32, y + 63, { color: '#8a7a60' });
      tutKey('Space', x + 40, y + 60, pumping);

      // Lämpömittari oikealla
      const gx = x + 114, gy = y + 32, gw = 190, gh = 22;
      S.rect(gx - 1, gy - 1, gw + 2, gh + 2, '#0a0604');
      S.rect(gx, gy, gw, gh, '#261812');
      // Väriliukuaskeleet
      const cols = ['#5a2018', '#982818', '#d04a1e', '#f08222', '#ffbc38', '#ffe478', '#fff4c8'];
      const fillW = Math.round(gw * heat);
      for (let i = 0; i < fillW; i += 4) {
        const ci = Math.min(cols.length - 1, Math.floor((i / gw) * cols.length));
        S.rect(gx + i, gy, Math.min(4, fillW - i), gh, cols[ci]);
      }
      // Takomisikkuna (valkoiset merkit)
      const wLo = gx + Math.round(gw * 0.48), wHi = gx + Math.round(gw * 0.78);
      S.rect(wLo, gy - 3, 2, gh + 6, '#f4e9d8');
      S.rect(wHi, gy - 3, 2, gh + 6, '#f4e9d8');
      // Kapea vihreä 100p alue
      const sLo = gx + Math.round(gw * 0.59), sW = Math.round(gw * 0.11);
      S.rect(sLo, gy, sW, gh, 'rgba(130,235,95,0.42)');
      S.rect(sLo, gy - 2, sW, 2, '#9fe07a');
      S.rect(sLo, gy + gh, sW, 2, '#9fe07a');
      S.text('100p', sLo + Math.round(sW / 2), gy - 12, { align: 'center', color: '#9fe07a' });
      // Palamisraja (punainen)
      const bX = gx + Math.round(gw * 0.90);
      S.rect(bX, gy - 3, 2, gh + 6, '#ff4a3a');
      S.text('Palaa!', bX - 4, gy - 12, { align: 'center', color: '#ff5a4a' });
      // Nykyinen lämpömerkki
      const hx = gx + fillW;
      S.rect(hx - 1, gy - 4, 3, gh + 8, '#fff8e0');
      S.text(pumping ? 'Pumppaa...' : 'Päästä irti!', gx + gw / 2, y + 66, {
        align: 'center', color: pumping ? '#ffd27a' : '#9fe07a',
      });
      return;
    }

    if (id === 'forge_hammer') {
      // Vasen: kutistuva rengas + osuma
      const cyc = (t * 0.72) % 1;
      const cx = x + 100, cy = y + 46;
      // Alasin + kuuma tanko
      S.rect(x + 28, y + 60, 144, 14, '#3e3d42');
      S.rect(x + 28, y + 60, 144, 2, '#6c6b72');
      S.rect(x + 42, y + 36, 116, 20, '#d85c22');
      S.rect(x + 44, y + 38, 112, 16, '#f08c2e');
      // Sisäkehä (kohde)
      tutRing(cx, cy, 9, '#fff6c8');
      if (cyc < 0.72) {
        const r = 26 - (cyc / 0.72) * 17;
        const near = r < 12;
        tutRing(cx, cy, r, near ? '#9fe07a' : '#ffd260');
      } else {
        // Osumaefekti!
        const p = (cyc - 0.72) / 0.28;
        S.rect(cx - 8, cy - 8, 16, 16, 'rgba(255,248,200,' + (1 - p).toFixed(2) + ')');
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.4;
          S.rect(cx + Math.cos(a) * (10 + p * 22), cy + Math.sin(a) * (10 + p * 18), 2, 2, '#ffe070');
        }
        S.text('OSUMA!', cx, y + 12, { align: 'center', color: '#9fe07a' });
      }
      tutMouse(x + 20, y + 14, cyc >= 0.68 && cyc < 0.82);

      // Erotin
      S.rect(x + 204, y + 12, 1, 68, '#3a2c22');

      // Oikea: jäähtynyt metalli -> R ahjoon
      S.text('Jäähtyy?', x + 262, y + 14, { align: 'center', color: '#8ab4ff' });
      S.rect(x + 226, y + 30, 72, 12, '#4a5468');
      S.rect(x + 228, y + 32, 68, 8, '#667896');
      tutKey('R', x + 228, y + 54, Math.sin(t * 4) > 0);
      tutArrowR(x + 248, y + 58, '#ff9a3a');
      // Pieni liekki
      S.rect(x + 266, y + 52, 10, 14, '#e04a1a');
      S.rect(x + 268, y + 55, 6, 10, '#ffb830');
      S.rect(x + 270, y + 59, 2, 5, '#fff4b8');
      S.text('Ahjo', x + 282, y + 57, { color: '#ffd27a' });
      return;
    }

    if (id === 'forge_shape') {
      const ph = (t * 0.8) % 1;
      const step = Math.floor(ph * 2);
      // 1 Tasavasara
      tutCard(x + 8, y + 8, 96, 76, '#1f1814', '#5c4632');
      tutKey('1', x + 14, y + 14, step === 0);
      S.text('Tasavasara', x + 32, y + 17, { color: '#ffd27a' });
      // Ruudukko: paksu piste tasoittuu
      const g1x = x + 34, g1y = y + 34;
      for (let i = 0; i < 4; i++) S.rect(g1x + i * 11, g1y + 11, 10, 10, '#d87a2c');
      if (step === 0) {
        S.rect(g1x + 11, g1y + 11, 10, 10, '#ffb84a');
        S.rect(g1x + 14, g1y + 14, 4, 4, '#fff8d8'); // paksu piste
      } else {
        S.rect(g1x + 11, g1y, 10, 10, '#d87a2c');
        S.rect(g1x + 11, g1y + 22, 10, 10, '#d87a2c');
      }
      S.text('Tasoita paksu', x + 56, y + 71, { align: 'center', color: '#bfa888' });

      // 2 Pena
      tutCard(x + 112, y + 8, 96, 76, '#1f1814', '#5c4632');
      tutKey('2', x + 118, y + 14, step === 1);
      S.text('Pena', x + 136, y + 17, { color: '#ffd27a' });
      const g2x = x + 132, g2y = y + 38;
      // Pohjakuvion ääriviiva oikealla
      S.rect(g2x + 36, g2y, 14, 14, 'rgba(255,240,190,0.22)');
      S.rect(g2x + 36, g2y, 14, 1, '#ffe08a'); S.rect(g2x + 36, g2y + 13, 14, 1, '#ffe08a');
      // Liukuva metallipala
      const slide = Math.min(1, ph * 1.4);
      S.rect(g2x + Math.round(slide * 36), g2y + 1, 12, 12, '#e88a30');
      tutArrowR(g2x + 18, g2y + 4, '#9fe07a');
      S.text('Q/E kääntää', x + 160, y + 71, { align: 'center', color: '#9fe07a' });

      // 3 Leikkuri
      tutCard(x + 216, y + 8, 96, 76, '#1f1814', '#5c4632');
      tutKey('3', x + 222, y + 14, false);
      S.text('Leikkuri', x + 240, y + 17, { color: '#ffd27a' });
      const g3x = x + 238, g3y = y + 38;
      S.rect(g3x, g3y, 24, 14, '#d87a2c');
      if (step === 0) {
        S.rect(g3x + 26, g3y, 14, 14, '#c04838');
        tutCross(g3x + 30, g3y + 4, '#fff0e0');
      } else {
        S.rect(g3x + 32, g3y + 6, 4, 4, '#ff7a5a');
      }
      S.text('Poista liika', x + 264, y + 71, { align: 'center', color: '#ff8a7a' });
      return;
    }

    if (id === 'forge_quench') {
      const cyc = (t * 0.45) % 1;
      // Vaihe 1: odota siniseen merkkiin
      S.text('1. Odota', x + 48, y + 10, { align: 'center', color: '#8ab4ff' });
      const tx = x + 38, ty = y + 22, th = 56;
      S.rect(tx, ty, 16, th, '#100c0a');
      const cool = 0.85 - Math.min(0.42, cyc * 0.9);
      const fh = Math.round(th * cool);
      S.rect(tx + 2, ty + th - fh, 12, fh, cool < 0.50 ? '#e07a28' : '#ffaa38');
      const blueY = ty + Math.round(th * 0.54);
      S.rect(tx - 3, blueY, 22, 3, '#68b4ff');
      if (cool <= 0.48) tutCheck(x + 62, blueY - 2, '#9fe07a');

      tutArrowR(x + 92, y + 44, '#f0c050');

      // Vaihe 2: upota ja irrota vihreällä
      const dip = cyc > 0.35 && cyc < 0.82;
      const fill = dip ? Math.min(1, (cyc - 0.35) / 0.42) : 0;
      const inGreen = fill >= 0.48 && fill <= 0.72;
      S.text('2. Upota -> irrota vihreällä', x + 210, y + 10, { align: 'center', color: '#9fe07a' });
      // Ajoituspalkki
      const bx = x + 124, by = y + 24, bw = 172, bh = 12;
      S.rect(bx, by, bw, bh, '#100c0a');
      S.rect(bx + Math.round(bw * 0.48), by, Math.round(bw * 0.24), bh, '#2c5e24');
      S.rect(bx + Math.round(bw * 0.48), by - 1, Math.round(bw * 0.24), 1, '#9fe07a');
      S.rect(bx, by + 2, Math.round(bw * fill), bh - 4, inGreen ? '#9fe07a' : '#ffd260');
      // Vesisanko + terä
      S.rect(x + 150, y + 58, 120, 22, '#244e78');
      S.rect(x + 150, y + 58, 120, 2, '#68b4ff');
      const bladeY = dip ? y + 52 : y + 40;
      S.rect(x + 178, bladeY, 64, 6, dip ? '#98a6b8' : '#f09030');
      if (dip) {
        for (let i = 0; i < 4; i++) {
          S.rect(x + 174 + i * 20, y + 54 - ((t * 25 + i * 7) % 12), 3, 3, 'rgba(220,240,255,0.6)');
        }
      }
      if (inGreen) S.text('IRROTA!', x + 210, y + 42, { align: 'center', color: '#9fe07a' });
      return;
    }

    if (id === 'forge_grind') {
      // Pyörivä hiomakivi + liikkuva terä
      const cx = x + 94, cy = y + 66, r = 22;
      // Kivi
      for (let dy = -r; dy <= r; dy++) {
        const hw = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)));
        if (cy + dy < y + h - 2) S.rect(cx - hw, cy + dy, hw * 2, 1, '#6c6862');
      }
      for (let i = 0; i < 4; i++) {
        const a = t * 5 + (i * Math.PI) / 2;
        const px = cx + Math.cos(a) * 14, py = cy + Math.sin(a) * 14;
        if (py < y + h - 4) S.rect(px, py, 2, 2, '#9a948c');
      }
      // Terä liukuu edestakaisin kiven päällä
      const slide = Math.sin(t * 2.5) * 32;
      const bx = x + 64 + Math.round(slide), by = y + 34;
      S.rect(bx, by, 64, 8, '#8a94a4');
      S.rect(bx, by + 6, 64, 2, '#eef4ff');
      // Kipinät kosketuskohdasta
      for (let i = 0; i < 5; i++) {
        const p = (t * 2.5 + i * 0.2) % 1;
        S.rect(cx + 6 + p * 34, cy - r + 2 - p * 12 + p * p * 14, 2, 2, i % 2 ? '#fff4b0' : '#ffaa30');
      }
      tutMouse(x + 16, y + 20, true);
      S.text('Vedä', x + 32, y + 23, { color: '#ffd27a' });

      // Vauhtimittari oikealla
      S.rect(x + 188, y + 12, 1, 68, '#3a2c22');
      S.text('Tasainen vauhti', x + 252, y + 18, { align: 'center', color: '#9fe07a' });
      const mx = x + 200, my = y + 38, mw = 104, mh = 12;
      S.rect(mx, my, mw, mh, '#1a1110');
      S.rect(mx, my, 24, mh, '#5a2218');
      S.rect(mx + 24, my, 52, mh, '#2e5e26');
      S.rect(mx + 76, my, 28, mh, '#644a1c');
      const pos = 0.48 + Math.sin(t * 2.2) * 0.16;
      S.rect(mx + Math.round(mw * pos), my - 3, 3, mh + 6, '#ffe08a');
      S.text('Hidas', mx, my + 18, { color: '#ff7a5a' });
      S.text('Hyvä', mx + 50, my + 18, { align: 'center', color: '#9fe07a' });
      S.text('Nopea', mx + mw, my + 18, { align: 'right', color: '#ffd27a' });
      return;
    }

    if (id === 'forge_hilt') {
      const sel = Math.floor(t * 1.1) % 3;
      // 1. Materiaali
      tutCard(x + 8, y + 8, 96, 76, '#1f1814', '#5c4632');
      S.text('1. Materiaali', x + 56, y + 14, { align: 'center', color: '#ffd27a' });
      const sw = [['#7a4e26', 'Tammi'], ['#6b3622', 'Nahka'], ['#cfc4aa', 'Luu']];
      for (let i = 0; i < 3; i++) {
        const sy = y + 29 + i * 16;
        if (sel === i) S.rect(x + 15, sy - 1, 82, 13, '#f0c050');
        S.rect(x + 16, sy, 80, 11, '#140e0a');
        S.rect(x + 18, sy + 2, 12, 7, sw[i][0]);
        S.text(sw[i][1], x + 34, sy + 2, { color: sel === i ? '#fff8d0' : '#c8b8a0' });
      }

      // 2. Suorista
      tutCard(x + 112, y + 8, 96, 76, '#1f1814', '#5c4632');
      S.text('2. Suorista', x + 160, y + 14, { align: 'center', color: '#ffd27a' });
      const ang = Math.sin(t * 2.4) * 14;
      const aligned = Math.abs(ang) < 3.5;
      S.rect(x + 160, y + 28, 1, 46, aligned ? '#9fe07a' : '#4a6a3a');
      S.rect(x + 156, y + 32, 8, 22, '#98a5b6');
      S.rect(x + 157 + Math.round(ang), y + 54, 6, 18, '#7a4e26');
      if (aligned) tutCheck(x + 190, y + 30, '#9fe07a');

      // 3. Kiilaa ×3
      tutCard(x + 216, y + 8, 96, 76, '#1f1814', '#5c4632');
      S.text('3. Kiilaa ×3', x + 264, y + 14, { align: 'center', color: '#ffd27a' });
      const cyc = (t * 0.9) % 1;
      const cx = x + 264, cy = y + 52;
      tutRing(cx, cy, 7, '#fff6c8');
      tutRing(cx, cy, 20 - cyc * 14, cyc > 0.72 ? '#9fe07a' : '#ffd260');
      return;
    }

    if (id === 'forge_polish') {
      // 1. Kiillota nahalla
      tutCard(x + 10, y + 10, 138, 72, '#1f1814', '#5c4632');
      S.text('1. Kiillota', x + 79, y + 16, { align: 'center', color: '#ffd27a' });
      const p = (t * 0.55) % 1;
      const bx = x + 24, by = y + 40, bw = 110;
      const sh = Math.round(bw * p);
      S.rect(bx, by, bw, 12, '#646872');
      S.rect(bx, by, sh, 12, '#d8e4f4');
      S.rect(bx, by + 2, sh, 2, '#ffffff');
      // Kiillotusnahka
      S.rect(bx + sh - 8, by - 4, 16, 20, '#8a4c28');
      S.rect(bx + sh - 6, by - 2, 12, 16, '#b06838');
      S.text('Vedä yli', x + 79, y + 66, { align: 'center', color: '#bfa888' });

      tutArrowR(x + 153, y + 43, '#f0c050');

      // 2. Lämpösinistys
      tutCard(x + 168, y + 10, 142, 72, '#1f1814', '#5c4632');
      S.text('2. Sinistys', x + 239, y + 16, { align: 'center', color: '#8ab4ff' });
      const tx = x + 180, ty = y + 36, tw = 118, th = 14;
      const tints = ['#b8bcc4', '#e8c458', '#a058c8', '#3c74e0', '#50545c'];
      for (let i = 0; i < tints.length; i++) {
        S.rect(tx + Math.round((i * tw) / 5), ty, Math.ceil(tw / 5), th, tints[i]);
      }
      // Vihreä tavoiteikkuna sinisen kohdalla
      const gx = tx + Math.round(tw * 0.62), gw = Math.round(tw * 0.18);
      S.rect(gx, ty - 2, gw, 2, '#9fe07a');
      S.rect(gx, ty + th, gw, 2, '#9fe07a');
      const hp = (t * 0.45) % 0.85;
      const hit = hp >= 0.62 && hp <= 0.80;
      S.rect(tx + Math.round(tw * hp), ty - 4, 3, th + 8, '#fff8e0');
      S.text(hit ? 'IRROTA!' : 'Kuumenna...', x + 239, y + 62, {
        align: 'center', color: hit ? '#9fe07a' : '#ffd27a',
      });
      return;
    }

    if (id === 'forge_cast') {
      const cyc = (t * 0.35) % 1;
      const pouring = cyc < 0.72;
      const fill = Math.min(1, cyc / 0.70);
      // Vasen: upokas + valuvirta + muotti
      S.rect(x + 28, y + 14, 24, 18, '#5a5048');
      S.rect(x + 31, y + 16, 18, 12, '#ff8828');
      // Kaatovirta
      if (pouring) {
        S.rect(x + 52, y + 22, 4, 48, '#ff9a2e');
        S.rect(x + 53, y + 22, 2, 48, '#ffe070');
      }
      // Savimuotti
      const mx = x + 36, my = y + 48, mw = 40, mh = 32;
      S.rect(mx, my, mw, mh, '#7a5238');
      S.rect(mx + 6, my + 4, mw - 12, mh - 8, '#261810');
      const fh = Math.round((mh - 8) * fill);
      S.rect(mx + 6, my + mh - 4 - fh, mw - 12, fh, '#ff8c28');
      // Täyttöviiva
      S.rect(mx + 2, my + 8, mw - 4, 1, '#9fe07a');

      // Oikea ylhäällä: virtausmittari
      S.text('1. Virtaus vihreällä', x + 206, y + 12, { align: 'center', color: '#9fe07a' });
      const fx = x + 120, fy = y + 26, fw = 172, fh2 = 12;
      S.rect(fx, fy, fw, fh2, '#1a1110');
      S.rect(fx + 52, fy, 68, fh2, '#2e5e26');
      const fp = 0.5 + Math.sin(t * 2.8) * 0.14;
      S.rect(fx + Math.round(fw * fp), fy - 2, 3, fh2 + 4, '#ffe08a');

      // Oikea alhaalla: muotin murtaminen
      const crack = !pouring;
      tutCard(x + 120, y + 48, 172, 32, '#1f1814', crack ? '#ffd260' : '#4a3a2c');
      S.rect(x + 132, y + 54, 22, 20, crack ? '#ffd260' : '#7a5238');
      if (crack) {
        S.rect(x + 138, y + 54, 2, 20, '#1f1814');
        S.rect(x + 144, y + 60, 10, 2, '#1f1814');
      }
      S.text('2. Murra muotti', x + 220, y + 59, { align: 'center', color: crack ? '#ffd27a' : '#bfa888' });
      return;
    }

    if (id === 'shop_haggle') {
      const wave = Math.sin(t * 1.4);
      const sx = x + 26, sy = y + 34, sw = 268, sh = 12;
      const mid = sx + Math.round(sw * 0.45);
      // Ura
      S.rect(sx - 1, sy - 1, sw + 2, sh + 2, '#0a0604');
      S.rect(sx, sy, mid - sx, sh, '#2e5e26');
      S.rect(mid, sy, sx + sw - mid, sh, '#6b3e1a');
      S.rect(mid + Math.round((sx + sw - mid) * 0.62), sy, Math.round((sx + sw - mid) * 0.38), sh, '#7a2418');
      // Tarjouksen merkki
      S.rect(mid, sy - 4, 2, sh + 8, '#f4e9d8');
      S.text('Tarjous', mid, sy - 16, { align: 'center', color: '#c8b8a0' });
      // Liukukahva
      const kx = mid + Math.round(wave * 88);
      const disc = kx < mid;
      S.rect(kx - 4, sy - 4, 9, sh + 8, '#0a0604');
      S.rect(kx - 3, sy - 3, 7, sh + 6, disc ? '#8be068' : '#ffd260');
      S.text(disc ? '+Maine!' : '+Lisää rahaa', kx, sy + 18, {
        align: 'center', color: disc ? '#9fe07a' : '#ffd27a',
      });
      // Alhaalla ohjaimet
      tutKey('<', x + 26, y + 68, wave < -0.3);
      tutKey('>', x + 44, y + 68, wave > 0.3);
      S.text('Säädä hinta', x + 64, y + 71, { color: '#bfa888' });
      tutKey('Enter', x + 240, y + 68, false);
      return;
    }

    if (id === 'dayEnd_first') {
      // Ylärivi: 3 iltatoimintoa
      const items = [
        ['Työkalut', '#ffd27a'],
        ['Reseptit', '#9fe07a'],
        ['Tallennus', '#8ab4ff'],
      ];
      for (let i = 0; i < 3; i++) {
        const cx = x + 12 + i * 100;
        tutCard(cx, y + 10, 92, 28, '#231912', '#5c4632');
        S.rect(cx + 8, y + 19, 10, 10, items[i][1]);
        S.text(items[i][0], cx + 24, y + 21, { color: items[i][1] });
      }
      // Alarivi: päivien rytmi
      tutCard(x + 12, y + 48, 96, 34, '#241c12', '#b89038');
      S.text('Pv 2,4,6,8', x + 60, y + 53, { align: 'center', color: '#ffd27a' });
      S.text('Erikoisvieras', x + 60, y + 66, { align: 'center', color: '#e8dcc8' });

      tutCard(x + 114, y + 48, 96, 34, '#182214', '#5a8a44');
      S.text('Pv 3,5,7,9', x + 162, y + 53, { align: 'center', color: '#9fe07a' });
      S.text('Kauppias', x + 162, y + 66, { align: 'center', color: '#e8dcc8' });

      tutCard(x + 216, y + 48, 92, 34, '#2a1812', '#ffd260');
      S.text('Pv 10', x + 262, y + 53, { align: 'center', color: '#ffd260' });
      S.text('Kuningas!', x + 262, y + 66, { align: 'center', color: '#fff2b0' });
    }
  }

  const TUT_PREF_KEY = 'seppa_tut_pref_v1';
  let tutEnabled = true;
  try {
    const tp = window.localStorage.getItem(TUT_PREF_KEY);
    if (tp === '0' || tp === 'false') tutEnabled = false;
  } catch (e) { /* ei tallennusta */ }

  let tutCur = null;
  let tutLock = 0;

  S.tut = {
    isEnabled() {
      return !!tutEnabled;
    },
    setEnabled(on) {
      tutEnabled = !!on;
      try { window.localStorage.setItem(TUT_PREF_KEY, tutEnabled ? '1' : '0'); } catch (e) { /* */ }
      if (!tutEnabled && tutCur) {
        tutCur = null;
        tutLock = 0;
      }
      return tutEnabled;
    },
    isOpen() {
      return !!(tutCur && TUT_STEPS[tutCur]);
    },
    trigger(id) {
      if (!tutEnabled) return false;
      if (!S.state || S.state.day !== 1 || S.devOpen || S.devTestActive) return false;
      if (!TUT_STEPS[id]) return false;
      if (!S.state.tut || typeof S.state.tut !== 'object') S.state.tut = { done: false, seen: {} };
      if (!S.state.tut.seen || typeof S.state.tut.seen !== 'object') S.state.tut.seen = {};
      if (S.state.tut.done || S.state.tut.seen[id] || tutCur) return false;
      tutCur = id;
      tutLock = 0.35;
      S.state.tut.seen[id] = true;
      ui.activeId = null;
      clearFrameInput();
      return true;
    },
    close() {
      if (!tutCur) return;
      tutCur = null;
      tutLock = 0;
      ui.activeId = null;
      clearFrameInput();
    },
    skip() {
      if (S.state) {
        if (!S.state.tut || typeof S.state.tut !== 'object') S.state.tut = { done: false, seen: {} };
        S.state.tut.done = true;
      }
      tutCur = null;
      tutLock = 0;
      ui.activeId = null;
      clearFrameInput();
    },
    reset() {
      tutCur = null;
      tutLock = 0;
      if (S.state) S.state.tut = { done: false, seen: {} };
    },
  };

  function drawTutorial(ctx) {
    const step = tutCur ? TUT_STEPS[tutCur] : null;
    if (!step) return;
    const hl = step.hl;
    const t = S.time.t || 0;

    // Kevyt himmennys (korostusalue jää kirkkaaksi)
    ctx.fillStyle = 'rgba(0,0,0,0.52)';
    if (hl) {
      const hx = Math.max(0, Math.round(hl.x));
      const hy = Math.max(0, Math.round(hl.y));
      const hw = Math.min(S.W - hx, Math.round(hl.w));
      const hh = Math.min(S.H - hy, Math.round(hl.h));
      if (hy > 0) ctx.fillRect(0, 0, S.W, hy);
      if (hy + hh < S.H) ctx.fillRect(0, hy + hh, S.W, S.H - (hy + hh));
      if (hx > 0) ctx.fillRect(0, hy, hx, hh);
      if (hx + hw < S.W) ctx.fillRect(hx + hw, hy, S.W - (hx + hw), hh);

      // Sykkivä kultainen korostuskehys
      const pulse = 0.5 + 0.5 * Math.sin(t * 6);
      const col = pulse > 0.5 ? '#ffe070' : '#f0b838';
      S.rect(hx - 3, hy - 3, hw + 6, 1, 'rgba(0,0,0,0.65)');
      S.rect(hx - 3, hy + hh + 2, hw + 6, 1, 'rgba(0,0,0,0.65)');
      S.rect(hx - 3, hy - 2, 1, hh + 4, 'rgba(0,0,0,0.65)');
      S.rect(hx + hw + 2, hy - 2, 1, hh + 4, 'rgba(0,0,0,0.65)');
      S.rect(hx - 2, hy - 2, hw + 4, 2, col);
      S.rect(hx - 2, hy + hh, hw + 4, 2, col);
      S.rect(hx - 2, hy, 2, hh, col);
      S.rect(hx + hw, hy, 2, hh, col);
      const ga = ctx.globalAlpha;
      ctx.globalAlpha = 0.45 + 0.55 * pulse;
      S.rect(hx - 2, hy - 2, 8, 2, '#fff8d0');
      S.rect(hx - 2, hy - 2, 2, 8, '#fff8d0');
      S.rect(hx + hw - 6, hy - 2, 8, 2, '#fff8d0');
      S.rect(hx + hw, hy - 2, 2, 8, '#fff8d0');
      S.rect(hx - 2, hy + hh, 8, 2, '#fff8d0');
      S.rect(hx - 2, hy + hh - 6, 2, 8, '#fff8d0');
      S.rect(hx + hw - 6, hy + hh, 8, 2, '#fff8d0');
      S.rect(hx + hw, hy + hh - 6, 2, 8, '#fff8d0');
      ctx.globalAlpha = ga;
    } else {
      ctx.fillRect(0, 0, S.W, S.H);
    }

    // Tutoriaaliboksin mitat: otsikko + animoitu visuaalidemo + 1-2 lyhyttä riviä + napit
    const bw = 348;
    const innerW = bw - 28;
    const demoH = 92;
    const titleScale = S.textWidth(step.title, 2) <= innerW ? 2 : 1;
    const titleH = S.FONT_H * titleScale;
    const wrapped = S.wrap(step.lines, innerW, 1);
    const lineStep = 11;
    const demoTop = 12 + titleH + 10;
    const textTop = demoTop + demoH + 9;
    const bh = textTop + wrapped.length * lineStep + 40;

    let bx = Math.round((S.W - bw) / 2);
    let by = Math.round((S.H - bh) / 2);
    if (hl) {
      if (hl.x >= 320 && hl.x - bw - 16 >= 12) {
        bx = Math.max(16, Math.min(bx, hl.x - bw - 16));
      } else if (hl.x + hl.w <= 200 && hl.x + hl.w + 16 + bw <= S.W - 12) {
        bx = Math.min(S.W - bw - 16, Math.max(bx, hl.x + hl.w + 16));
      }
    }

    S.panel(bx, by, bw, bh, 'stone');

    // Osoitin-nuoli korostusalueeseen, kun laatikko on sen vieressä
    if (hl) {
      const bob = Math.round(Math.sin(t * 7) * 2);
      const ay = Math.round(by + bh / 2) - 3;
      if (bx + bw + 6 < hl.x) {
        tutArrowR(bx + bw + 4 + bob, ay, '#ffe070');
      } else if (bx > hl.x + hl.w + 6) {
        tutArrowL(bx - 13 - bob, ay, '#ffe070');
      }
    }

    // Otsikko kultaisena
    S.text(step.title, bx + Math.round(bw / 2), by + 12, {
      color: '#f0c050', align: 'center', scale: titleScale,
    });
    S.rect(bx + 14, by + 12 + titleH + 4, innerW, 1, '#6d6254');

    // Animoitu visuaalinen minidemo
    drawTutDemo(ctx, tutCur, bx + 14, by + demoTop, innerW, demoH, t);

    // Lyhyt tiivistetty teksti keskitettynä
    for (let i = 0; i < wrapped.length; i++) {
      S.text(wrapped[i], bx + Math.round(bw / 2), by + textTop + i * lineStep, {
        color: '#f4e9d8', align: 'center',
      });
    }

    // Napit
    const ready = tutLock <= 0;
    const btnY = by + bh - 32;
    const btnW = 142;
    const btnGap = 16;
    const btn1X = bx + Math.round((bw - (btnW * 2 + btnGap)) / 2);
    const btn2X = btn1X + btnW + btnGap;
    if (S.button('tut_next', btn1X, btnY, btnW, 22, 'Jatka (Enter)', { enabled: ready, active: ready })) {
      S.tut.close();
      return;
    }
    if (S.button('tut_skip', btn2X, btnY, btnW, 22, 'Ohita tutoriaali', { enabled: ready })) {
      S.tut.skip();
      return;
    }
  }

  let lastNow = 0;
  let running = false;

  function frame(now) {
    requestAnimationFrame(frame);
    try {
      let dt = lastNow ? (now - lastNow) / 1000 : 0;
      lastNow = now;
      if (!(dt > 0)) dt = 0;
      if (dt > 0.05) dt = 0.05;
      S.time.dt = dt;
      S.time.t += dt;
      S.time.frame++;
      ui.hoverPointer = false;

      const ctx = S.ctx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.imageSmoothingEnabled = false;

      const tutOpen = S.tut.isOpen() && !S.devOpen;
      const overlayOpen = S.devOpen || tutOpen;

      if (!overlayOpen) {
        for (let i = 0; i < S.tickers.length; i++) {
          try { S.tickers[i](dt); } catch (e) { report('ticker', e); }
        }

        let sc = current();
        if (sc && sc.update) {
          try { sc.update(dt); } catch (e) { report(S.scene + '.update', e); }
        }
        try { S.fx.update(dt); } catch (e) { report('fx.update', e); }

        // tärinä
        if (shakeAmt > 0.05) {
          shakeX = Math.round(S.rand(-shakeAmt, shakeAmt));
          shakeY = Math.round(S.rand(-shakeAmt, shakeAmt));
          shakeAmt *= Math.exp(-dt * 9);
          shakeAmt = Math.max(0, shakeAmt - dt * 2);
        } else {
          shakeAmt = 0; shakeX = 0; shakeY = 0;
        }
      } else if (S.devOpen) {
        for (let i = floats.length - 1; i >= 0; i--) {
          floats[i].t += dt;
          if (floats[i].t >= floats[i].life) floats.splice(i, 1);
        }
      } else if (tutOpen) {
        if (tutLock > 0) tutLock = Math.max(0, tutLock - dt);
      }

      ctx.fillStyle = '#0c0807';
      ctx.fillRect(0, 0, S.W, S.H);

      const sc = current();
      if (sc) {
        ctx.save();
        ctx.translate(shakeX, shakeY);
        if (sc.draw) {
          let savedInput = null;
          let savedKeys = null;
          if (S.devOpen || S.tut.isOpen()) {
            const inp = S.input;
            savedInput = {
              x: inp.x, y: inp.y,
              down: inp.down, pressed: inp.pressed, released: inp.released,
              rdown: inp.rdown, rpressed: inp.rpressed, rreleased: inp.rreleased,
              wheel: inp.wheel,
              keys: inp.keys,
            };
            savedKeys = new Set(keysPressed);
            inp.x = -999; inp.y = -999;
            inp.down = false; inp.pressed = false; inp.released = false;
            inp.rdown = false; inp.rpressed = false; inp.rreleased = false;
            inp.wheel = 0;
            inp.keys = new Set();
            keysPressed.clear();
          }
          try { sc.draw(ctx); } catch (e) { report(S.scene + '.draw', e); }
          finally {
            if (savedInput) {
              Object.assign(S.input, savedInput);
              for (const k of savedKeys) keysPressed.add(k);
            }
          }
        }
        ctx.setTransform(1, 0, 0, 1, shakeX, shakeY);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        try {
          S.fx.draw(ctx);
          if (!S.devOpen) drawFloats(ctx);
        } catch (e) { report('fx.draw', e); }
        ctx.restore();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
      } else {
        drawFatal(ctx);
      }

      if (S.devOpen) {
        ctx.fillStyle = 'rgba(0,0,0,0.68)';
        ctx.fillRect(0, 0, S.W, S.H);
        try { drawDevPanel(ctx); } catch (e) { report('devPanel', e); }
        try { drawFloats(ctx); } catch (e) { report('fx.draw', e); }
      } else if (S.tut.isOpen()) {
        try { drawTutorial(ctx); } catch (e) { report('tutorial', e); }
      }
      drawErrorOverlay(ctx);

      const inCanvas = S.input.x >= 0 && S.input.y >= 0 && S.input.x < S.W && S.input.y < S.H;
      if (inCanvas) {
        try { drawGauntletCursor(ctx, S.input.x, S.input.y, ui.hoverPointer, S.input.down); }
        catch (e) { report('cursor', e); }
      }
      const cur = inCanvas ? 'none' : 'default';
      if (S.cv.style.cursor !== cur) S.cv.style.cursor = cur;
    } catch (e) {
      report('frame', e);
    }
    // framekohtainen syöte nollataan
    if (!S.input.down) ui.activeId = null;
    clearFrameInput();
  }

  // ---------------------------------------------------------------------------
  // Alustus
  // ---------------------------------------------------------------------------
  S.init = () => {
    if (S.cv) return;
    let cv = document.getElementById('game');
    if (!cv) {
      cv = document.createElement('canvas');
      cv.id = 'game';
      (document.getElementById('case') || document.body).appendChild(cv);
    }
    cv.width = S.W;
    cv.height = S.H;
    cv.style.imageRendering = 'pixelated';
    cv.style.touchAction = 'none';
    S.cv = cv;
    S.ctx = cv.getContext('2d', { alpha: false });
    S.ctx.imageSmoothingEnabled = false;
    bindInput();
    resize();
  };

  S.start = () => {
    if (running) return;
    if (!S.cv) S.init();
    running = true;
    requestAnimationFrame(frame);
  };
})();
