// Sepän paja – Vaihtuva sää (1 sää / päivä) + jatkuva päivän pimeneminen (08:00 -> ilta)
// Itsenäinen moduuli: käärii S.spr.drawShopBG ja S.spr.drawWorkshopBG ilman muutoksia muihin tiedostoihin.
window.S = window.S || {};
(() => {
  const S = window.S;

  const DAY_START = 480; // 08:00
  const DAY_END = 1080;  // 18:00

  const WEATHER_TYPES = ['clear', 'cloudy', 'rain', 'storm', 'snow'];
  const WEATHER_LABELS = {
    clear: 'Selkeä',
    cloudy: 'Pilvinen',
    rain: 'Sade',
    storm: 'Ukkonen',
    snow: 'Lumisade',
  };

  // Ikkunan ja oviaukon tarkat koordinaatit (js/sprites.js: buildShop)
  const WIN = { x: 40, y: 62, w: 84, h: 74 };
  const DOOR = { x: 150, y: 92, w: 66, h: 135 };

  // Tilamuuttujat
  let curDay = -1;
  let curType = 'clear';
  let prevType = 'clear';
  let flashAlpha = 0;       // salaman välähdys (0..1)
  let nextFlashIn = 14;     // sekuntia seuraavaan salamaan
  let thunderDelay = -1;    // sekuntia kaukaisen jyrinän alkuun
  let lastT = 0;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function hash(n, s) {
    const x = Math.sin(n * 127.1 + s * 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function rgb(r, g, b, a) {
    return 'rgba(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ',' + clamp(a, 0, 1).toFixed(3) + ')';
  }
  function mixRGB(c1, c2, t) {
    t = clamp(t, 0, 1);
    return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
  }

  // ---------------------------------------------------------------------------
  // Päiväkohtainen sään arpominen (1 sää / päivä)
  // ---------------------------------------------------------------------------
  function rollWeatherForDay(day) {
    // Päivä 1: selkeä tai kevyesti pilvinen, jotta tutoriaalipäivä on kutsuva
    if (day <= 1) return Math.random() < 0.72 ? 'clear' : 'cloudy';

    // Painotettu arvonta: ei kahta ukkosmyrskyä peräkkäin
    const weights = [
      ['clear', 0.30],
      ['cloudy', 0.25],
      ['rain', 0.23],
      ['storm', prevType === 'storm' ? 0.0 : 0.12],
      ['snow', 0.10],
    ];
    let sum = 0;
    for (const w of weights) sum += w[1];
    let r = Math.random() * sum;
    for (const [type, w] of weights) {
      r -= w;
      if (r <= 0) return type;
    }
    return 'clear';
  }

  function syncDayWeather() {
    const st = S.state;
    if (!st) return curType;
    const day = Number(st.day) || 1;
    // Jos tallennuksessa on jo tälle päivälle tallennettu sää, käytetään sitä
    if (st.weather && st.weather.day === day && WEATHER_LABELS[st.weather.type]) {
      curDay = day;
      curType = st.weather.type;
      return curType;
    }
    if (day !== curDay) {
      prevType = curType;
      curDay = day;
      curType = rollWeatherForDay(day);
      st.weather = { day, type: curType };
      nextFlashIn = 8 + Math.random() * 14;
      flashAlpha = 0;
      thunderDelay = -1;
    }
    return curType;
  }

  // Jatkuva pimenemisaste: 0.00 = 08:00 (kirkas aamu) -> 1.00 = 18:00 (hämärä/yö)
  function getDayProgress() {
    const st = S.state;
    if (!st || typeof st.clock !== 'number') return 0;
    return clamp((st.clock - DAY_START) / (DAY_END - DAY_START), 0, 1.15);
  }

  // ---------------------------------------------------------------------------
  // Hienovarainen Web Audio -sää-äänimaailma (sade + kaukainen ukkonen)
  // Kunnioittaa S.audio.muted ja S.audio.getVol('sfx') -asetuksia.
  // ---------------------------------------------------------------------------
  let wac = null;
  let rainGain = null;
  let rainRunning = false;
  let audioFailed = false;
  let noiseBuf = null;

  function ensureWeatherAudio() {
    if (audioFailed) return false;
    if (wac) {
      if (wac.state === 'suspended' && wac.resume) {
        try { const p = wac.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* */ }
      }
      return wac.state === 'running';
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { audioFailed = true; return false; }
    try {
      wac = new AC();
      // 3 sekunnin pehmeä vaaleanpunainen kohinapuskuri sateelle ja ukkoselle
      const len = Math.floor(wac.sampleRate * 3);
      noiseBuf = wac.createBuffer(1, len, wac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        d[i] = clamp((b0 + b1 + b2 + w * 0.14) * 0.65, -1, 1);
      }

      const src = wac.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;

      // Kaksi suodinta: kiviseinän takaa kuuluva pehmeä sateen ropina
      const hp = wac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 380;

      const lp = wac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1350;

      rainGain = wac.createGain();
      rainGain.gain.value = 0;

      src.connect(hp);
      hp.connect(lp);
      lp.connect(rainGain);
      rainGain.connect(wac.destination);
      src.start(0);
      rainRunning = true;
      return wac.state === 'running';
    } catch (e) {
      audioFailed = true;
      return false;
    }
  }

  function weatherAudioVol() {
    if (S.audio) {
      if (S.audio.muted) return 0;
      if (typeof S.audio.getVol === 'function') {
        const v = Number(S.audio.getVol('sfx'));
        return isFinite(v) ? clamp(v, 0, 1) : 0.7;
      }
    }
    return 0.7;
  }

  function playDistantThunder() {
    if (!wac || wac.state !== 'running' || !noiseBuf) return;
    const sfxV = weatherAudioVol();
    if (sfxV <= 0.01) return;
    const sc = S.scene;
    if (sc !== 'shop' && sc !== 'forge' && sc !== 'dayEnd') return;
    try {
      const now = wac.currentTime;
      const src = wac.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;

      const lp = wac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(115, now);
      lp.frequency.exponentialRampToValueAtTime(42, now + 2.6);

      const g = wac.createGain();
      const peak = (sc === 'forge' ? 0.045 : 0.085) * sfxV * sfxV;
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(peak, now + 0.18);
      g.gain.linearRampToValueAtTime(peak * 0.55, now + 0.65);
      g.gain.linearRampToValueAtTime(peak * 0.75, now + 1.05);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);

      src.connect(lp);
      lp.connect(g);
      g.connect(wac.destination);
      src.start(now);
      src.stop(now + 2.9);
      src.onended = () => {
        try { src.disconnect(); lp.disconnect(); g.disconnect(); } catch (e) { /* */ }
      };
    } catch (e) { /* hiljaa */ }
  }

  function updateWeatherAudio(dt) {
    if (!rainRunning || !wac || !rainGain) return;
    const sc = S.scene;
    const activeScene = sc === 'shop' || sc === 'forge' || sc === 'dayEnd';
    const isRainy = curType === 'rain' || curType === 'storm';
    const sfxV = weatherAudioVol();
    let target = 0;
    if (activeScene && isRainy && sfxV > 0.01 && wac.state === 'running') {
      const base = curType === 'storm' ? 0.042 : 0.026;
      const sceneMult = sc === 'forge' ? 0.45 : sc === 'dayEnd' ? 0.7 : 1.0;
      target = base * sceneMult * sfxV * sfxV;
    }
    try {
      const now = wac.currentTime;
      rainGain.gain.setTargetAtTime(target, now, 0.25);
    } catch (e) { /* */ }
  }

  // Avataan sää-audio ensimmäisellä käyttäjän klikkauksella tai näppäinpainalluksella
  function onGesture() {
    ensureWeatherAudio();
  }
  window.addEventListener('pointerdown', onGesture, { passive: true });
  window.addEventListener('keydown', onGesture, { passive: true });

  // ---------------------------------------------------------------------------
  // Päivitys (salama, jyrinä, sää-audio)
  // ---------------------------------------------------------------------------
  function weatherTick(dt) {
    syncDayWeather();
    dt = clamp(Number(dt) || 0, 0, 0.1);
    if (flashAlpha > 0) {
      flashAlpha = Math.max(0, flashAlpha - dt * 3.8);
    }
    const sc = S.scene;
    if (curType === 'storm' && (sc === 'shop' || sc === 'forge')) {
      nextFlashIn -= dt;
      if (nextFlashIn <= 0) {
        flashAlpha = 0.85 + Math.random() * 0.15;
        thunderDelay = 0.45 + Math.random() * 0.75;
        nextFlashIn = 11 + Math.random() * 17;
        if (S.cat && typeof S.cat.onThunder === 'function') S.cat.onThunder();
      }
      if (thunderDelay >= 0) {
        thunderDelay -= dt;
        if (thunderDelay <= 0) {
          thunderDelay = -1;
          playDistantThunder();
        }
      }
    } else {
      thunderDelay = -1;
    }
    updateWeatherAudio(dt);
  }

  // Rekisteröidään coren ticker-silmukkaan
  S.tickers = S.tickers || [];
  S.tickers.push(weatherTick);

  // ---------------------------------------------------------------------------
  // Piirtoapurit: taivas, tähdet, kuu, pilvet, sade, lumi, valot
  // ---------------------------------------------------------------------------
  function drawOutsideAtmosphere(ctx, rx, ry, rw, rh, t, p, type, isWindow) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(rx, ry, rw, rh);
    ctx.clip();

    // 1. Jatkuvasti pimenevä ulkovärjäys (08:00 -> 18:00+)
    // Aamusta alkaen ulkotila tummuu vähitellen:
    //  0.00–0.45: päivänvalo tummenee hienovaraisesti
    //  0.45–0.75: lämmin iltapäivä -> syvä iltarusko
    //  0.75–1.05: hämärä -> tumma yötaivas
    const dusk = smoothstep(0.35, 0.78, p);
    const night = smoothstep(0.66, 1.04, p);
    const overcast = type === 'storm' ? 0.52 : type === 'rain' ? 0.36 : type === 'cloudy' ? 0.18 : type === 'snow' ? 0.22 : 0;

    // Yläosan ja horisontin värisävyt
    const topCol = mixRGB(
      mixRGB([62, 86, 118], [54, 40, 74], dusk),
      [8, 12, 30],
      night
    );
    const botCol = mixRGB(
      mixRGB([195, 145, 92], [186, 86, 48], dusk),
      [16, 20, 44],
      night
    );

    // Jatkuva monotoninen tummuminen koko päivän läpi (p = 0 -> 1.15)
    const topAlpha = clamp(p * 0.22 + dusk * 0.28 + night * 0.42 + overcast * 0.34, 0, 0.90);
    const botAlpha = clamp(p * 0.16 + dusk * 0.22 + night * 0.38 + overcast * 0.26, 0, 0.84);

    const grad = ctx.createLinearGradient(rx, ry, rx, ry + rh);
    grad.addColorStop(0, rgb(topCol[0], topCol[1], topCol[2], topAlpha));
    grad.addColorStop(0.58, rgb(botCol[0], botCol[1], botCol[2], botAlpha));
    grad.addColorStop(1, rgb(topCol[0] * 0.5, topCol[1] * 0.5, topCol[2] * 0.6, clamp(p * 0.20 + night * 0.48 + overcast * 0.22, 0, 0.82)));
    ctx.fillStyle = grad;
    ctx.fillRect(rx, ry, rw, rh);

    // Selkeän illan lämmin iltaruskonauha taivaanrannassa (n. 14:30–17:15)
    if (type === 'clear' || type === 'cloudy') {
      const sunsetGlow = Math.sin(clamp((p - 0.48) / 0.44, 0, 1) * Math.PI) * (type === 'clear' ? 0.34 : 0.16);
      if (sunsetGlow > 0.01) {
        const sg = ctx.createLinearGradient(rx, ry + rh * 0.25, rx, ry + rh * 0.72);
        sg.addColorStop(0, 'rgba(255,150,70,0)');
        sg.addColorStop(0.55, rgb(255, 132, 58, sunsetGlow));
        sg.addColorStop(1, 'rgba(180,68,36,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(rx, ry + rh * 0.2, rw, rh * 0.55);
      }
    }

    // 2. Tähdet ja kuunsirppi illan tullen (ikkunassa ylätaivaalla)
    if (isWindow && night > 0.15 && (type === 'clear' || type === 'cloudy')) {
      const starVis = smoothstep(0.22, 0.85, night) * (type === 'clear' ? 1 : 0.45);
      for (let i = 0; i < 14; i++) {
        const sx = rx + 4 + Math.floor(hash(i, 11) * (rw - 8));
        const sy = ry + 3 + Math.floor(hash(i, 12) * 28);
        const tw = 0.55 + 0.45 * Math.sin(t * (1.8 + hash(i, 13) * 2.5) + i * 2.1);
        ctx.fillStyle = rgb(245, 240, 210, starVis * tw);
        ctx.fillRect(sx, sy, 1, 1);
      }
      // Pieni pikselikuunsirppi oikeassa yläkulmassa selkeällä illalla
      if (type === 'clear' && starVis > 0.25) {
        const mx = rx + rw - 14, my = ry + 10;
        ctx.fillStyle = rgb(255, 244, 200, starVis * 0.9);
        ctx.fillRect(mx, my, 4, 1);
        ctx.fillRect(mx - 1, my + 1, 3, 1);
        ctx.fillRect(mx - 1, my + 2, 2, 2);
        ctx.fillRect(mx - 1, my + 4, 3, 1);
        ctx.fillRect(mx, my + 5, 4, 1);
      }
    }

    // 3. Lipuvat pilvet (pilvinen, sade, ukkonen, lumisade)
    if (type !== 'clear') {
      const cloudCount = type === 'storm' ? 5 : type === 'rain' ? 4 : 3;
      const cCol = type === 'storm'
        ? mixRGB([74, 78, 92], [22, 26, 40], night)
        : type === 'rain'
          ? mixRGB([112, 118, 130], [32, 36, 52], night)
          : mixRGB([212, 218, 224], [52, 58, 78], night);
      const cAlpha = type === 'storm' ? 0.65 : type === 'rain' ? 0.52 : 0.42;
      const speed = type === 'storm' ? 7 : type === 'rain' ? 5 : 3;
      ctx.fillStyle = rgb(cCol[0], cCol[1], cCol[2], cAlpha);
      for (let i = 0; i < cloudCount; i++) {
        const cw = 20 + Math.floor(hash(i, 21) * 18);
        const span = rw + cw + 16;
        const cx = rx - cw + Math.floor(((t * speed + hash(i, 22) * span) % span + span) % span);
        const cy = ry + 4 + Math.floor(hash(i, 23) * (isWindow ? 20 : 22));
        ctx.fillRect(cx + 3, cy, cw - 6, 3);
        ctx.fillRect(cx, cy + 2, cw, 4);
        ctx.fillRect(cx + 4, cy + 6, cw - 8, 2);
      }
    }

    // 4. Vastapäisen talon ikkunavalot syttyvät hämärässä
    const houseGlow = smoothstep(0.52, 0.82, p);
    if (houseGlow > 0.02) {
      const flick = 0.88 + 0.12 * Math.sin(t * 5.2 + 1.1);
      if (isWindow) {
        // Kaukaisen kylätalon ikkuna (wx+15, wy+52, 6x7)
        ctx.fillStyle = rgb(255, 198, 92, houseGlow * 0.88 * flick);
        ctx.fillRect(rx + 15, ry + 52, 6, 7);
        ctx.fillStyle = rgb(255, 236, 168, houseGlow * 0.65 * flick);
        ctx.fillRect(rx + 16, ry + 53, 3, 4);
      } else {
        // Kadun toisen puolen ristikkotalon ikkuna (dx+29, dy+49, 10x12)
        ctx.fillStyle = rgb(255, 186, 84, houseGlow * 0.82 * flick);
        ctx.fillRect(rx + 29, ry + 49, 10, 12);
        ctx.fillStyle = rgb(255, 232, 158, houseGlow * 0.55 * flick);
        ctx.fillRect(rx + 30, ry + 50, 4, 4);
        // Ristikkopuitteet takaisin päälle
        ctx.fillStyle = '#3a2418';
        ctx.fillRect(rx + 34, ry + 49, 1, 12);
        ctx.fillRect(rx + 29, ry + 55, 10, 1);
      }
    }

    // 5. Sääefektit: sade, ukkonen, lumisade, tuulen lehti
    if (type === 'rain' || type === 'storm') {
      const count = type === 'storm' ? (isWindow ? 42 : 48) : (isWindow ? 24 : 28);
      const speedY = type === 'storm' ? 195 : 145;
      const slant = type === 'storm' ? -3 : -2;
      const len = type === 'storm' ? 6 : 5;
      const dropCol = mixRGB([195, 218, 238], [130, 152, 190], night);
      ctx.fillStyle = rgb(dropCol[0], dropCol[1], dropCol[2], type === 'storm' ? 0.62 : 0.48);
      for (let i = 0; i < count; i++) {
        const phase = (t * (speedY / (rh + 16)) + hash(i, 31)) % 1;
        const dy = Math.floor(phase * (rh + 16)) - 8;
        const baseX = hash(i, 32) * (rw + 24);
        const dx = Math.floor(((baseX + dy * (slant / len)) % (rw + 16) + (rw + 16)) % (rw + 16)) - 8;
        for (let k = 0; k < len; k++) {
          ctx.fillRect(rx + dx + Math.floor(k * slant / len), ry + dy + k, 1, 1);
        }
      }
      // Pieniä roiskeita ikkunan alareunassa / kynnyksellä
      ctx.fillStyle = rgb(210, 228, 245, 0.35);
      for (let i = 0; i < 6; i++) {
        const sp = (t * 3.2 + hash(i, 44) * 5) % 1;
        if (sp < 0.25) {
          const sx = rx + 6 + Math.floor(hash(i + Math.floor(t * 2), 45) * (rw - 12));
          ctx.fillRect(sx, ry + rh - 2, 1, 1);
          ctx.fillRect(sx + 2, ry + rh - 3, 1, 1);
        }
      }
    } else if (type === 'snow') {
      const count = isWindow ? 26 : 32;
      const flakeCol = mixRGB([246, 250, 255], [185, 200, 232], night);
      ctx.fillStyle = rgb(flakeCol[0], flakeCol[1], flakeCol[2], 0.85);
      for (let i = 0; i < count; i++) {
        const spd = 16 + hash(i, 51) * 14;
        const fy = Math.floor(((t * spd + hash(i, 52) * rh) % rh + rh) % rh);
        const fx = Math.floor(hash(i, 53) * rw + Math.sin(t * (1.2 + hash(i, 54)) + i) * 4);
        const sz = (i % 5 === 0) ? 2 : 1;
        ctx.fillRect(rx + ((fx % rw + rw) % rw), ry + fy, sz, sz);
      }
      // Hento huurre ikkunaruutujen kulmissa
      if (isWindow) {
        ctx.fillStyle = rgb(225, 240, 255, 0.24);
        ctx.fillRect(rx, ry, 8, 2); ctx.fillRect(rx, ry, 2, 8);
        ctx.fillRect(rx + rw - 8, ry, 8, 2); ctx.fillRect(rx + rw - 2, ry, 2, 8);
        ctx.fillRect(rx, ry + rh - 2, 10, 2);
        ctx.fillRect(rx + rw - 10, ry + rh - 2, 10, 2);
      }
    } else if (type === 'cloudy' && isWindow) {
      // Satunnainen tuulen mukana lipuva lehti ikkunan ohi
      const cyc = (t * 0.14) % 1;
      if (cyc < 0.35) {
        const f = cyc / 0.35;
        const lx = rx + Math.floor(f * rw);
        const ly = ry + 18 + Math.floor(f * 36 + Math.sin(t * 5) * 4);
        ctx.fillStyle = '#8a6c34';
        ctx.fillRect(lx, ly, 2, 1);
      }
    }

    // 6. Salaman välähdys ikkunasta / ovesta
    if (flashAlpha > 0.02) {
      ctx.fillStyle = rgb(225, 238, 255, flashAlpha * 0.72);
      ctx.fillRect(rx, ry, rw, rh);
    }

    ctx.restore();
  }

  // Piirretään ikkunapuitteet ja ikkunalaudan ruukku/kynttilä takaisin ulkoefektien päälle
  function redrawWindowForeground(ctx, p, t) {
    const wx = WIN.x, wy = WIN.y, ww = WIN.w, wh = WIN.h;
    // Ristikkopuitteet
    ctx.fillStyle = '#4a3122';
    ctx.fillRect(wx + ww / 2 - 2, wy, 4, wh);
    ctx.fillRect(wx, wy + wh / 2 - 2, ww, 4);
    ctx.fillStyle = '#735038';
    ctx.fillRect(wx + ww / 2 - 2, wy, 1, wh);
    ctx.fillRect(wx, wy + wh / 2 - 2, ww, 1);
    ctx.fillStyle = '#1e120c';
    ctx.fillRect(wx + ww / 2 + 1, wy, 1, wh);
    ctx.fillRect(wx, wy + wh / 2 + 1, ww, 1);

    // Saviruukku ja yrtit ikkunalaudan vasemmassa reunassa
    ctx.fillStyle = '#8b4728'; ctx.fillRect(wx + 6, wy + wh - 4, 11, 8);
    ctx.fillStyle = '#b8683e'; ctx.fillRect(wx + 5, wy + wh - 5, 13, 2);
    ctx.fillStyle = '#a85a32'; ctx.fillRect(wx + 6, wy + wh - 3, 2, 7);
    ctx.fillStyle = '#5c2b16'; ctx.fillRect(wx + 15, wy + wh - 3, 2, 7);
    ctx.fillStyle = '#56763a'; ctx.fillRect(wx + 8, wy + wh - 11, 2, 6);
    ctx.fillStyle = '#7a9a46'; ctx.fillRect(wx + 11, wy + wh - 13, 2, 8);
    ctx.fillStyle = '#3a5228'; ctx.fillRect(wx + 14, wy + wh - 9, 2, 4);

    // Kynttilänpätkä ikkunalaudan oikeassa reunassa — syttyy iltahämärässä!
    ctx.fillStyle = '#4a4a52'; ctx.fillRect(wx + ww - 15, wy + wh - 2, 8, 6);
    ctx.fillStyle = '#f4e9d8'; ctx.fillRect(wx + ww - 13, wy + wh - 7, 4, 5);
    ctx.fillStyle = '#120a06'; ctx.fillRect(wx + ww - 12, wy + wh - 9, 1, 2);

    const candleOn = smoothstep(0.42, 0.65, p);
    if (candleOn > 0.02) {
      const fl = 0.8 + 0.2 * Math.sin(t * 9.3) * Math.cos(t * 4.7);
      const cx = wx + ww - 11, cy = wy + wh - 11;
      // Pehmeä lämmin halo
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, 24);
      g.addColorStop(0, rgb(255, 195, 85, 0.34 * candleOn * fl));
      g.addColorStop(0.5, rgb(255, 130, 40, 0.12 * candleOn * fl));
      g.addColorStop(1, 'rgba(255,120,30,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - 24, cy - 24, 48, 48);
      // Pieni lepattava liekki
      const sway = Math.round(Math.sin(t * 8.1) * 0.6);
      ctx.fillStyle = rgb(255, 155, 45, candleOn);
      ctx.fillRect(cx - 1 + sway, cy - 1, 2, 3);
      ctx.fillStyle = rgb(255, 245, 185, candleOn);
      ctx.fillRect(cx + sway, cy, 1, 2);
    }
  }

  // Pajan sisävalaistuksen hienovarainen iltahämärä + lämpimien valojen korostus
  function drawShopIndoorMood(ctx, p, type, t) {
    const dusk = smoothstep(0.32, 1.02, p);
    const stormDim = type === 'storm' ? 0.11 : type === 'rain' ? 0.06 : 0;
    const veil = clamp(dusk * 0.28 + stormDim, 0, 0.36);

    if (veil > 0.01) {
      // Hieno viileä iltahämärähuivi (jättää ylimmän 20px HUD-palkin koskemattomaksi)
      ctx.fillStyle = rgb(10, 14, 34, veil);
      ctx.fillRect(0, 20, S.W || 640, (S.H || 360) - 20);
    }

    // Iltaa kohti ahjon ja keskipylvään lyhdyn lämmin hehku korostuu tunnelmallisesti
    if (dusk > 0.15) {
      const fl = 0.85 + 0.15 * Math.sin(t * 6.4);
      // Pylväslyhty (x 246, y 63)
      const lg = ctx.createRadialGradient(246, 63, 2, 246, 63, 56);
      lg.addColorStop(0, rgb(255, 185, 78, 0.22 * dusk * fl));
      lg.addColorStop(1, 'rgba(255,140,40,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(190, 20, 112, 100);

      // Ahjon lämmin kajastus oikealla (x ~535, y ~165)
      const fg = ctx.createRadialGradient(535, 165, 8, 535, 165, 150);
      fg.addColorStop(0, rgb(255, 128, 38, 0.18 * dusk * fl));
      fg.addColorStop(1, 'rgba(255,90,20,0)');
      ctx.fillStyle = fg;
      ctx.fillRect(380, 20, 260, 240);
    }

    // Salaman välähdys valaisee koko pajan hetkeksi
    if (flashAlpha > 0.02) {
      ctx.fillStyle = rgb(215, 232, 255, flashAlpha * 0.22);
      ctx.fillRect(0, 20, S.W || 640, (S.H || 360) - 20);
    }
  }

  // ---------------------------------------------------------------------------
  // Kääritään S.spr.drawShopBG ja S.spr.drawWorkshopBG
  // ---------------------------------------------------------------------------
  if (S.spr && typeof S.spr.drawShopBG === 'function') {
    const origShopBG = S.spr.drawShopBG;
    S.spr.drawShopBG = function wrappedDrawShopBG(ctx, t = 0) {
      origShopBG.call(this, ctx, t);
      try {
        const type = syncDayWeather();
        const p = getDayProgress();
        // Ulkoefektit ikkunaan ja oviaukkoon
        drawOutsideAtmosphere(ctx, WIN.x, WIN.y, WIN.w, WIN.h, t, p, type, true);
        drawOutsideAtmosphere(ctx, DOOR.x, DOOR.y, DOOR.w, DOOR.h, t, p, type, false);
        redrawWindowForeground(ctx, p, t);
        // Sisätilan hämärtyminen & lämpimät valot
        drawShopIndoorMood(ctx, p, type, t);
      } catch (e) {
        if (S.reportError) S.reportError('weather.shop', e);
      }
    };
  }

  if (S.spr && typeof S.spr.drawWorkshopBG === 'function') {
    const origWsBG = S.spr.drawWorkshopBG;
    S.spr.drawWorkshopBG = function wrappedDrawWorkshopBG(ctx, t = 0, station = 'forge', opts = {}) {
      origWsBG.call(this, ctx, t, station, opts);
      try {
        const type = syncDayWeather();
        const p = getDayProgress();
        const dusk = smoothstep(0.35, 1.02, p);
        const stormDim = type === 'storm' ? 0.07 : type === 'rain' ? 0.04 : 0;
        const veil = clamp(dusk * 0.20 + stormDim, 0, 0.26);
        if (veil > 0.01) {
          ctx.fillStyle = rgb(8, 12, 28, veil);
          ctx.fillRect(0, 20, S.W || 640, (S.H || 360) - 20);
        }
        if (flashAlpha > 0.02) {
          ctx.fillStyle = rgb(210, 228, 255, flashAlpha * 0.14);
          ctx.fillRect(0, 20, S.W || 640, (S.H || 360) - 20);
        }
      } catch (e) {
        if (S.reportError) S.reportError('weather.workshop', e);
      }
    };
  }

  // Julkinen apurajapinta (testaamiseen / dev-konsoliin)
  S.weather = {
    types: WEATHER_TYPES.slice(),
    current: () => ({ type: syncDayWeather(), label: WEATHER_LABELS[curType] || curType, day: curDay }),
    daylight: () => 1 - clamp(getDayProgress(), 0, 1),
    set: (type) => {
      if (!WEATHER_LABELS[type]) return false;
      curType = type;
      if (S.state) S.state.weather = { day: Number(S.state.day) || 1, type };
      return true;
    },
    flash: () => {
      flashAlpha = 1;
      thunderDelay = 0.5;
      if (S.cat && typeof S.cat.onThunder === 'function') S.cat.onThunder();
    },
  };
})();
