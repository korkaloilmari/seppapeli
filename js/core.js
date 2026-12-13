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

  const PREVENT_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Backspace', 'F9', 'Backquote']);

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
      if (e.code === 'F9' || e.code === 'Backquote') {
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
  // Dev Mode -paneeli (F9 / Backquote)
  // ---------------------------------------------------------------------------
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

    // Otsikko
    S.text('DEV MODE', px + 14, py + 13, { color: '#f0c050' });
    if (S.scene) {
      S.text('Näkymä: ' + S.scene, px + pw - 14, py + 13, { color: '#b8a898', align: 'right' });
    }
    S.rect(px + 12, py + 25, pw - 24, 1, '#5c5650');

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
      S.floatText(added > 0 ? ('Opittu ' + added + ' reseptiä!') : 'Kaikki reseptit jo opittu', S.W / 2, yBot - 6, '#9be36a');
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
    if (S.button('dev_close', px + 438, yBot, 88, 24, 'Sulje (F9)')) {
      S.devOpen = false;
      ui.activeId = null;
      clearFrameInput();
    }
  }

  // ---------------------------------------------------------------------------
  // Päivän 1 keskeyttävä tutoriaali (S.tut)
  // ---------------------------------------------------------------------------
  const TUT_STEPS = {
    shop_welcome: {
      title: 'Tervetuloa Tao & Tingi -peliin!',
      hl: { x: 400, y: 38, w: 228, h: 184 },
      lines: 'Asiakas tilaa esineen tiskin takana. Tilauskortissa näet esineen ja toiveet, yläpalkissa asiakkaan kärsivällisyyden. Jos kestää liian kauan, asiakas hermostuu ja lähtee vihaisena (maine laskee)! Klikkaa "Otan työn" aloittaaksesi.',
    },
    forge_material: {
      title: '1. Materiaalin valinta',
      hl: { x: 52, y: 40, w: 412, h: 260 },
      lines: 'Valitse metalli ja harkkojen määrä (suositus näkyy vihreänä). Liian vähän harkkoja tekee hauraan esineen, liikaa tekee siitä raskaan.',
    },
    forge_heat: {
      title: '2. Ahjo ja kuumennus',
      hl: { x: 6, y: 40, w: 42, h: 260 },
      lines: 'Pumppaa palkeita pitämällä hiirtä tai Välilyöntiä pohjassa (päästä välillä irti!). Pidä lämpö valkoisten merkkien välissä. Kapea vihreä alue tuo 100 pistettä! Älä ylitä punaista palamisrajaa äläkä anna lämmön karata ikkunasta.',
    },
    forge_hammer: {
      title: '3. Vasarointi',
      hl: { x: 52, y: 40, w: 412, h: 260 },
      lines: 'Klikkaa kohdetta (tai paina Välilyöntiä hiiri kohteen päällä) juuri kun kutistuva rengas osuu sisäympyrään. Jos metalli jäähtyy liikaa, paina R palataksesi ahjoon!',
    },
    forge_shape: {
      title: '4. Muotoilu',
      hl: { x: 470, y: 40, w: 162, h: 135 },
      lines: 'Siirrä metalli vaalean pohjakuvion päälle. 1 Tasavasara on ainoa työkalu paksujen kohtien (pisteiden) tasoitukseen. 2 Pena siirtää ohuita paloja (käännä suuntaa rullalla, oikealla napilla tai Q/E). Leikkuri poistaa ylimääräisen.',
    },
    forge_quench: {
      title: '5. Karkaisu',
      hl: { x: 6, y: 40, w: 42, h: 260 },
      lines: 'Odota että metallin lämpö laskee sinisen merkin kohdalle. Upota pitämällä hiirtä tai Välilyöntiä pohjassa, ja päästä irti kun aika osuu vihreälle alueelle!',
    },
    forge_grind: {
      title: '6. Hionta',
      hl: { x: 52, y: 40, w: 412, h: 260 },
      lines: 'Vedä terää hiomakiven yli hiiri pohjassa tasaisella vauhdilla koko terän pituudelta.',
    },
    forge_hilt: {
      title: 'Kahvan kiinnitys',
      hl: { x: 52, y: 40, w: 412, h: 260 },
      lines: 'Valitse ensin kahvamateriaali (tammi, nahkakääre tai luu ja messinki). Suorista kahva vihreälle keskilinjalle ja napsauta, sitten kiilaa se kiinni kolmella ajoitetulla lyönnillä kutistuvan renkaan osuessa kohteeseen.',
    },
    forge_polish: {
      title: 'Lämpösinistys',
      hl: { x: 52, y: 40, w: 412, h: 260 },
      lines: 'Kiillota ensin pinta tasaiseksi vetämällä nahkaa esineen yli hiiri pohjassa. Valitse sitten tavoitesävy, kuumenna pintaa pitämällä hiirtä tai Välilyöntiä pohjassa ja päästä irti vihreän ikkunan kohdalla ennen kuin sävy palaa.',
    },
    forge_cast: {
      title: 'Valaminen',
      hl: { x: 52, y: 40, w: 412, h: 260 },
      lines: 'Kallista upokasta pitämällä hiirtä tai Välilyöntiä pohjassa. Pidä kaatovirtaus vihreällä alueella (liian nopea tekee ilmakuplia, liian hidas kylmäsauman) ja lopeta kaato täyttöviivalla. Murra lopuksi savimuotti klikkaamalla tai Välilyönnillä.',
    },
    shop_haggle: {
      title: 'Tinkiminen',
      hl: { x: 414, y: 24, w: 220, h: 232 },
      lines: 'Säädä hintapyyntöä liukusäätimellä (tai nuolinäppäimillä). Asiakas tulee vastaan, mutta liian ahne pyyntö kuluttaa pinnaa. Hinnan laskeminen alle tarjouksen tuo mainetta reiluudesta!',
    },
    dayEnd_first: {
      title: 'Päivä 1 päättyi!',
      hl: null,
      lines: 'Hienoa työtä! Päivän lopussa voit päivittää Työkaluja, ostaa Reseptejä ja tehdä Tallennuksia. Parillisina päivinä (2, 4, 6, 8, 10) saapuu erikoishahmo haasteineen, ja parittomina (3, 5, 7, 9) vierailee kauppias!',
    },
  };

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
      if (!S.state || S.state.day !== 1 || S.devOpen) return false;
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
      const pulse = 0.5 + 0.5 * Math.sin(S.time.t * 6);
      const col = pulse > 0.5 ? '#ffe070' : '#f0b838';
      // Tumma ulkoreuna
      S.rect(hx - 3, hy - 3, hw + 6, 1, 'rgba(0,0,0,0.65)');
      S.rect(hx - 3, hy + hh + 2, hw + 6, 1, 'rgba(0,0,0,0.65)');
      S.rect(hx - 3, hy - 2, 1, hh + 4, 'rgba(0,0,0,0.65)');
      S.rect(hx + hw + 2, hy - 2, 1, hh + 4, 'rgba(0,0,0,0.65)');
      // 2px kultainen kehys
      S.rect(hx - 2, hy - 2, hw + 4, 2, col);
      S.rect(hx - 2, hy + hh, hw + 4, 2, col);
      S.rect(hx - 2, hy, 2, hh, col);
      S.rect(hx + hw, hy, 2, hh, col);
      // Kirkas sykkivä hehku kulmissa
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

    // Tutoriaaliboksin mitat ja sijoitus
    const bw = 344;
    const innerW = bw - 28;
    const titleScale = S.textWidth(step.title, 2) <= innerW ? 2 : 1;
    const titleH = S.FONT_H * titleScale;
    const wrapped = S.wrap(step.lines, innerW, 1);
    const lineStep = 11;
    const textTop = 14 + titleH + 12;
    const bh = Math.max(134, textTop + wrapped.length * lineStep + 14 + 22 + 12);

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

    // Otsikko kultaisena
    S.text(step.title, bx + Math.round(bw / 2), by + 14, {
      color: '#f0c050', align: 'center', scale: titleScale,
    });
    S.rect(bx + 14, by + 14 + titleH + 5, innerW, 1, '#6d6254');

    // Rivitetty teksti
    for (let i = 0; i < wrapped.length; i++) {
      S.text(wrapped[i], bx + 14, by + textTop + i * lineStep, { color: '#f4e9d8' });
    }

    // Napit
    const ready = tutLock <= 0;
    const btnY = by + bh - 34;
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

      const cur = ui.hoverPointer ? 'pointer' : 'default';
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
