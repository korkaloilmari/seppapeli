// Sepän paja - Noki: interaktiivinen pikselitaide-pajakissa (640x360, 1:1 natiivipikselit)
// Itsenäinen moduuli: tarjoaa S.cat = { update, drawBehind, drawFront, handleClick, getState, onThunder, reset }
window.S = window.S || {};
(() => {
  const S = window.S;

  // ---------------------------------------------------------------------------
  // Vakioarvot ja huoneen koordinaatit (640x360)
  // ---------------------------------------------------------------------------
  const FLOOR_X_MIN = 30;
  const FLOOR_X_MAX = 605;
  const FLOOR_Y_MIN = 235;
  const FLOOR_Y_MAX = 248;

  const COUNTER_Y = 260;
  const COUNTER_L_MIN = 118;
  const COUNTER_L_MAX = 248;
  const COUNTER_R_MIN = 408;
  const COUNTER_R_MAX = 532;
  const COUNTER_SAFE_X = 395;

  const SILL_X_MIN = 72;
  const SILL_X_MAX = 98;
  const SILL_Y = 140;
  const SILL_TAKEOFF_X = 84;
  const SILL_TAKEOFF_Y = 238;

  // Viihtyisät lempipaikat lattialla
  const FLOOR_SPOTS = {
    sun:    { xMin: 68,  xMax: 148, y: 242 },
    door:   { xMin: 160, xMax: 210, y: 242 },
    mid:    { xMin: 270, xMax: 390, y: 244 },
    hearth: { xMin: 495, xMax: 588, y: 242 },
  };

  // Nokikissan lämmin 3-sävyinen pikselipaletti (ei kovaa mustaa ääriviivaa)
  const C = {
    edge:  '#3d1e12', // lämmin tummanruskea reuna-/raita-aksentti
    rustD: '#7e3616', // syvä ruosteraita ja varjo
    rust:  '#a85524', // lämmin ruoste / varjoturkki
    mid:   '#d67a32', // kirkas inkivääriturkki
    hi:    '#ec9b4a', // auringon/ahjon valaisema korostus
    cream: '#f2d2a9', // kermainen vatsa, kuono, rintakarva
    crmHi: '#faead0', // vaalea kerma
    soot:  '#241a16', // noenmustat korvankärjet, tassut ja hännänpää
    sootM: '#4a3328', // pehmeä nokisiirtymä
    eye:   '#b8e050', // ilmeikkäät vihreänkultaiset silmät
    pupil: '#1e2b10', // tumma pupilli
    glint: '#eef8c0', // silmän pilke
    nose:  '#e88c8c', // pieni vaaleanpunainen nenä ja korvan sisus
    blush: '#ee9a90', // hento poskipuna tyytyväisenä
    shd:   'rgba(0,0,0,0.34)',
  };

  // Suomalaiset reaktiotekstit (vain ASCII + ÄÖÅäöå... · ° ×)
  const PURR_LINES = [
    'Kehrää...',
    'Miau!',
    'Hyrr...',
    'Noki puskee kättä',
    'Pajan onnenkissa!',
  ];
  const PLAY_LINES = [
    'Mrrp!',
    'Noki jahtaa kipinää!',
    'Kuperkeikka!',
  ];

  // ---------------------------------------------------------------------------
  // Apufunktiot
  // ---------------------------------------------------------------------------
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randi(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  // Turvallinen tallennustila S.state.cat:iin (varalla paikallinen objekti)
  const fallbackSave = { name: 'Noki', pets: 0, lastGiftDay: 0, lastCharmDay: 0 };
  function getCatSave() {
    if (!S.state) return fallbackSave;
    if (!S.state.cat || typeof S.state.cat !== 'object') {
      S.state.cat = { name: 'Noki', pets: 0, lastGiftDay: 0, lastCharmDay: 0 };
    }
    const c = S.state.cat;
    if (!c.name) c.name = 'Noki';
    if (typeof c.pets !== 'number' || !isFinite(c.pets)) c.pets = 0;
    if (typeof c.lastGiftDay !== 'number' || !isFinite(c.lastGiftDay)) c.lastGiftDay = 0;
    if (typeof c.lastCharmDay !== 'number' || !isFinite(c.lastCharmDay)) c.lastCharmDay = 0;
    return c;
  }

  function currentDay() {
    return (S.state && Number(S.state.day)) || 1;
  }

  function getWeather(info) {
    if (info && info.weather) return info.weather;
    if (S.weather && typeof S.weather.getType === 'function') {
      try { return S.weather.getType(); } catch (e) { /* */ }
    }
    if (S.state && S.state.weather && S.state.weather.type) return S.state.weather.type;
    return 'clear';
  }

  function playSfx(name, opts) {
    if (S.audio && typeof S.audio.sfx === 'function') {
      try { S.audio.sfx(name, opts); } catch (e) { /* hiljaa */ }
    }
  }

  function say(str, fx, fy, col) {
    if (typeof S.floatText === 'function') {
      const cx = clamp(Math.round(fx), 64, 576);
      const cy = clamp(Math.round(fy), 28, 336);
      S.floatText(str, cx, cy, col || '#f5c878');
    }
  }

  function pickNonRepeat(arr, lastIdxRef) {
    if (arr.length <= 1) return { text: arr[0], idx: 0 };
    let idx = Math.floor(Math.random() * arr.length);
    if (idx === lastIdxRef) idx = (idx + 1 + Math.floor(Math.random() * (arr.length - 1))) % arr.length;
    return { text: arr[idx], idx };
  }

  // ---------------------------------------------------------------------------
  // Kissan tila
  // ---------------------------------------------------------------------------
  let zone = 'floor';         // 'floor' | 'counter' | 'sill'
  let state = 'sit';          // 'sit' | 'walk' | 'crouch' | 'jump' | 'sleep' | 'groom' | 'stretch' | 'happy' | 'hop' | 'zoom' | 'startled'
  let x = 112;
  let y = 242;
  let facing = 1;             // 1 = oikea, -1 = vasen

  let animT = 0;              // kokonaisaika animaatioille
  let stateT = 0;             // kulunut aika nykyisessä tilassa
  let stateDur = 4.5;         // nykyisen tilan kesto
  let zoneStayT = 0;          // kauanko samassa vyöhykkeessä

  // Kävely & zoomies
  let walkTx = x;
  let walkTy = y;
  let walkSpeed = 30;
  let pendingJump = null;     // { toZone, tx, ty, dur, arcH, afterState }
  let postJumpState = null;   // tila johon siirrytään hypyn jälkeen
  let postJumpZoom = null;    // { tx, ty } jos hypyn jälkeen tehdään pieni pyrähdys

  // Parabolinen hyppy (zone-vaihto tai iloinen hop)
  let jump = null;            // { fromZone, toZone, sx, sy, tx, ty, t, dur, arcH }

  // Räpyttely, korvan nykäisy, katse
  let blinkTimer = 3.2;
  let blinkLeft = 0;
  let earTimer = 5.5;
  let earLeft = 0;
  let lookX = 0;              // -1..1 (paikallinen katse suuntaan suhteutettuna)
  let lookY = 0;              // -1..1
  let sleepZTimer = 0.8;
  let heartTimer = 0.25;
  let zoomSparkTimer = 0;

  // Klikkausten seuranta & säikähtäminen
  let rapidClicks = 0;
  let rapidTimer = 0;
  let pendingStartle = false;
  let lastPurrIdx = -1;
  let lastPlayIdx = -1;

  // Paikalliset pikselipartikkelit (sydämet, Zzz, kipinät, !)
  const parts = [];
  const MAX_PARTS = 36;

  // ---------------------------------------------------------------------------
  // Syvyyskerros & partikkelit
  // ---------------------------------------------------------------------------
  function isInFront() {
    if ((state === 'jump' || state === 'hop') && jump) {
      return jump.fromZone === 'counter' || jump.toZone === 'counter';
    }
    return zone === 'counter';
  }

  function addPart(p) {
    if (parts.length >= MAX_PARTS) parts.shift();
    parts.push({
      kind: p.kind,
      x: p.x,
      y: p.y,
      vx: p.vx || 0,
      vy: p.vy || 0,
      t: 0,
      life: p.life || 1.0,
      col: p.col || '#ff7a98',
      phase: rand(0, Math.PI * 2),
      front: p.front !== undefined ? !!p.front : isInFront(),
    });
  }

  function spawnHearts(count, includeGold) {
    const front = isInFront();
    const cols = includeGold
      ? ['#ffd35c', '#ff7a98', '#ffa8b8', '#ffe478']
      : ['#ff7a98', '#ffa8b8', '#ff6488'];
    for (let i = 0; i < count; i++) {
      addPart({
        kind: 'heart',
        x: x + rand(-8, 8),
        y: y - 16 - rand(0, 6),
        vx: rand(-5, 5),
        vy: -rand(12, 20),
        life: rand(0.95, 1.45),
        col: pick(cols),
        front,
      });
    }
  }

  function spawnSleepZ() {
    const big = Math.random() < 0.45;
    addPart({
      kind: big ? 'Z' : 'z',
      x: x + facing * 5 + rand(-1, 2),
      y: y - 9,
      vx: rand(3, 6) * (facing >= 0 ? 1 : 0.6),
      vy: -rand(9, 13),
      life: rand(1.4, 2.0),
      col: big ? '#e4edf7' : '#c6d6ea',
      front: isInFront(),
    });
  }

  function spawnBang() {
    addPart({
      kind: 'bang',
      x: x + facing * 1,
      y: y - 22,
      vx: 0,
      vy: -14,
      life: 0.72,
      col: '#ffd85c',
      front: isInFront(),
    });
  }

  function spawnSparks(count, goldOnly) {
    const front = isInFront();
    const cols = goldOnly
      ? ['#ffd84a', '#fff2b0', '#f5b830']
      : ['#ffb84d', '#ffd860', '#fff0b8', '#ff8833'];
    for (let i = 0; i < count; i++) {
      addPart({
        kind: 'spark',
        x: x + rand(-7, 7),
        y: y - rand(3, 13),
        vx: rand(-22, 22),
        vy: -rand(16, 40),
        life: rand(0.35, 0.75),
        col: pick(cols),
        front,
      });
    }
  }

  function updateParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.t += dt;
      if (p.t >= p.life) {
        parts.splice(i, 1);
        continue;
      }
      if (p.kind === 'spark') {
        p.vy += 90 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else if (p.kind === 'bang') {
        p.vy *= Math.max(0, 1 - 6 * dt);
        p.y += p.vy * dt;
      } else {
        // heart, z, Z: kevyt aaltoilu ylöspäin
        p.x += (p.vx + Math.sin(p.t * 4.5 + p.phase) * 5) * dt;
        p.y += p.vy * dt;
      }
    }
  }

  function drawParts(ctx, frontLayer) {
    const prevAlpha = ctx.globalAlpha;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.front !== frontLayer) continue;
      const frac = p.t / p.life;
      const alpha = frac < 0.65 ? 1 : Math.max(0, 1 - (frac - 0.65) / 0.35);
      ctx.globalAlpha = prevAlpha * alpha;
      const px = Math.round(p.x);
      const py = Math.round(p.y);

      if (p.kind === 'heart') {
        // 5x5 pikselisydän
        ctx.fillStyle = C.edge;
        ctx.fillRect(px - 2, py, 5, 2);
        ctx.fillStyle = p.col;
        ctx.fillRect(px - 2, py - 2, 2, 1);
        ctx.fillRect(px + 1, py - 2, 2, 1);
        ctx.fillRect(px - 2, py - 1, 5, 2);
        ctx.fillRect(px - 1, py + 1, 3, 1);
        ctx.fillRect(px,     py + 2, 1, 1);
        ctx.fillStyle = '#fff0f4';
        ctx.fillRect(px - 1, py - 1, 1, 1);
      } else if (p.kind === 'Z') {
        // 4x5 iso Z
        ctx.fillStyle = C.edge;
        ctx.fillRect(px + 1, py + 1, 4, 1);
        ctx.fillRect(px + 1, py + 5, 4, 1);
        ctx.fillStyle = p.col;
        ctx.fillRect(px,     py,     4, 1);
        ctx.fillRect(px + 2, py + 1, 1, 1);
        ctx.fillRect(px + 1, py + 2, 1, 1);
        ctx.fillRect(px,     py + 3, 1, 1);
        ctx.fillRect(px,     py + 4, 4, 1);
      } else if (p.kind === 'z') {
        // 3x4 pieni z
        ctx.fillStyle = p.col;
        ctx.fillRect(px,     py,     3, 1);
        ctx.fillRect(px + 1, py + 1, 1, 1);
        ctx.fillRect(px,     py + 2, 1, 1);
        ctx.fillRect(px,     py + 3, 3, 1);
      } else if (p.kind === 'bang') {
        // 2x7 terävä huutomerkki !
        ctx.fillStyle = C.edge;
        ctx.fillRect(px,     py - 5, 2, 5);
        ctx.fillRect(px,     py + 1, 2, 2);
        ctx.fillStyle = p.col;
        ctx.fillRect(px - 1, py - 6, 2, 4);
        ctx.fillRect(px - 1, py,     2, 2);
        ctx.fillStyle = '#fff8cc';
        ctx.fillRect(px - 1, py - 6, 1, 2);
      } else if (p.kind === 'spark') {
        ctx.fillStyle = p.col;
        const sz = frac < 0.45 ? 2 : 1;
        ctx.fillRect(px, py, sz, sz);
      }
    }
    ctx.globalAlpha = prevAlpha;
  }

  // ---------------------------------------------------------------------------
  // Osuminen & UI-estotarkistus
  // ---------------------------------------------------------------------------
  function isBlockedByUI(mx, my, info) {
    if (my < 20) return true;
    if (info && info.rightCardOpen && mx >= 418 && my >= 26) return true;
    if (info && info.bottomPanelOpen && mx >= 18 && mx <= 406 && my >= 268) return true;
    return false;
  }

  function isHovered(info) {
    const inp = S.input;
    if (!inp) return false;
    const mx = inp.x;
    const my = inp.y;
    if (mx < 0 || my < 0 || mx >= 640 || my >= 360) return false;
    if (isBlockedByUI(mx, my, info)) return false;
    // Reilu ~28x24 osuma-alue kissan rungon keskellä (jalat pisteessä x, y)
    return mx >= x - 14 && mx <= x + 14 && my >= y - 22 && my <= y + 2;
  }

  // ---------------------------------------------------------------------------
  // Liike- ja hyppyapufunktiot
  // ---------------------------------------------------------------------------
  function enterState(next, dur) {
    state = next;
    stateT = 0;
    stateDur = dur !== undefined ? dur : 3.0;
    if (next === 'sleep') sleepZTimer = 0.6;
    if (next === 'happy') heartTimer = 0.18;
  }

  function startWalk(tx, ty, speed, afterJump) {
    walkTx = tx;
    walkTy = ty;
    walkSpeed = speed || 30;
    pendingJump = afterJump || null;
    if (Math.abs(tx - x) > 1) facing = tx >= x ? 1 : -1;
    enterState('walk', 12);
  }

  function startZoom(tx, ty) {
    walkTx = tx;
    walkTy = ty;
    walkSpeed = 86;
    pendingJump = null;
    if (Math.abs(tx - x) > 1) facing = tx >= x ? 1 : -1;
    zoomSparkTimer = 0.04;
    enterState('zoom', 4.5);
  }

  function beginJump(toZone, tx, ty, dur, arcH, afterState, afterZoom, isPlayfulHop) {
    pendingJump = null;
    postJumpState = afterState || 'sit';
    postJumpZoom = afterZoom || null;
    if (Math.abs(tx - x) > 2) facing = tx >= x ? 1 : -1;
    jump = {
      fromZone: zone,
      toZone,
      sx: x,
      sy: y,
      tx,
      ty,
      t: 0,
      dur: dur || 0.45,
      arcH: arcH || 28,
    };
    enterState(isPlayfulHop ? 'hop' : 'jump', jump.dur);
  }

  function queueCrouchJump(toZone, tx, ty, dur, arcH, afterState, afterZoom) {
    if (Math.abs(tx - x) > 2) facing = tx >= x ? 1 : -1;
    pendingJump = { toZone, tx, ty, dur, arcH, afterState, afterZoom };
    enterState('crouch', 0.22);
  }

  function jumpToSillFromFloor() {
    const destX = rand(SILL_X_MIN + 4, SILL_X_MAX - 4);
    const takeoffX = clamp(SILL_TAKEOFF_X + rand(-6, 8), 72, 102);
    const takeoffY = SILL_TAKEOFF_Y;
    const j = { toZone: 'sill', tx: destX, ty: SILL_Y, dur: 0.62, arcH: 42, afterState: 'sit' };
    if (Math.hypot(x - takeoffX, y - takeoffY) > 18) {
      startWalk(takeoffX, takeoffY, 32, j);
    } else {
      queueCrouchJump(j.toZone, j.tx, j.ty, j.dur, j.arcH, j.afterState);
    }
  }

  function jumpFromSillToFloor(afterZoom) {
    const destX = rand(76, 122);
    const destY = rand(239, 244);
    queueCrouchJump('floor', destX, destY, 0.56, 26, 'sit', afterZoom || null);
  }

  function jumpToCounterFromFloor(info) {
    const useRight = !(info && info.rightCardOpen) && Math.random() < 0.34;
    const destX = useRight
      ? rand(COUNTER_R_MIN + 10, COUNTER_R_MAX - 10)
      : rand(COUNTER_L_MIN + 10, COUNTER_L_MAX - 10);
    const takeoffX = clamp(destX + rand(-18, 18), FLOOR_X_MIN + 10, FLOOR_X_MAX - 10);
    const takeoffY = rand(238, 244);
    const j = { toZone: 'counter', tx: destX, ty: COUNTER_Y, dur: 0.44, arcH: 30, afterState: 'sit' };
    if (Math.hypot(x - takeoffX, y - takeoffY) > 28) {
      startWalk(takeoffX, takeoffY, 32, j);
    } else {
      queueCrouchJump(j.toZone, j.tx, j.ty, j.dur, j.arcH, j.afterState);
    }
  }

  function jumpFromCounterToFloor(preferLeft) {
    let destX;
    if (preferLeft) {
      // Hyppää turvallisesti oikean kortin (x >= 418) ulkopuolelle
      destX = rand(290, 382);
    } else if (x > 395) {
      destX = rand(365, 520);
    } else {
      destX = clamp(x + rand(-36, 36), 60, 275);
    }
    const destY = rand(239, 245);
    queueCrouchJump('floor', destX, destY, 0.44, 30, 'sit');
  }

  function pickFloorSpot(info) {
    const w = getWeather(info);
    const cold = (w === 'rain' || w === 'storm' || w === 'snow');
    const r = Math.random();
    let spot;
    if (info && info.hasCustomer && r < 0.30) {
      // Utelias kissa tepastelee asiakkaan lähelle
      const cx = clamp(Number(info.customerX) || 320, 140, 480);
      return {
        x: clamp(cx + rand(-55, 55), FLOOR_X_MIN + 10, info.rightCardOpen ? 390 : FLOOR_X_MAX - 10),
        y: rand(240, 246),
        spotName: 'customer',
      };
    }
    if (cold) {
      if (r < 0.50 && !(info && info.rightCardOpen)) spot = 'hearth';
      else if (r < 0.72) spot = 'sun';
      else if (r < 0.88) spot = 'mid';
      else spot = 'door';
    } else {
      if (r < 0.34) spot = 'sun';
      else if (r < 0.56) spot = 'mid';
      else if (r < 0.74) spot = 'door';
      else spot = (info && info.rightCardOpen) ? 'mid' : 'hearth';
    }
    const s = FLOOR_SPOTS[spot];
    return {
      x: rand(s.xMin, s.xMax),
      y: clamp(s.y + rand(-2, 2), FLOOR_Y_MIN, FLOOR_Y_MAX),
      spotName: spot,
    };
  }

  function isInCozyNapSpot() {
    if (zone === 'sill') return true;
    if (zone === 'counter') return x <= COUNTER_L_MAX;
    const inHearth = x >= FLOOR_SPOTS.hearth.xMin - 8 && x <= FLOOR_SPOTS.hearth.xMax + 8;
    const inSun = x >= FLOOR_SPOTS.sun.xMin - 6 && x <= FLOOR_SPOTS.sun.xMax + 6;
    return inHearth || inSun;
  }

  // ---------------------------------------------------------------------------
  // Autonominen tekoäly (päätökset kun tila päättyy)
  // ---------------------------------------------------------------------------
  function chooseNextAction(info) {
    const w = getWeather(info);
    const wetOrSnow = (w === 'rain' || w === 'snow');
    const cold = (wetOrSnow || w === 'storm');

    // Ikkunalaudalla: tykkää katsella sadetta/lunta, välillä peseytyy tai torkahtaa
    if (zone === 'sill') {
      if (zoneStayT > (wetOrSnow ? 28 : 18) || Math.random() < (wetOrSnow ? 0.24 : 0.38)) {
        jumpFromSillToFloor();
        return;
      }
      const r = Math.random();
      if (r < 0.48) {
        facing = Math.random() < 0.65 ? -1 : 1;
        enterState('sit', rand(4.0, 7.5));
      } else if (r < 0.74) {
        enterState('groom', rand(2.5, 4.0));
      } else if (r < 0.92) {
        enterState('sleep', rand(8.0, 14.0));
      } else {
        enterState('stretch', rand(1.2, 1.5));
      }
      return;
    }

    // Tiskillä: ei kävele keskelle esillepanomattoa (248..408)
    if (zone === 'counter') {
      if (info && info.rightCardOpen && x > COUNTER_SAFE_X) {
        jumpFromCounterToFloor(true);
        return;
      }
      if (zoneStayT > 22 || Math.random() < 0.34) {
        jumpFromCounterToFloor(false);
        return;
      }
      const r = Math.random();
      if (r < 0.32) {
        // Kääntyy asiakkaaseen tai katselemaan huonetta
        if (info && info.hasCustomer) {
          const cx = Number(info.customerX) || 320;
          facing = cx >= x ? 1 : -1;
        }
        enterState('sit', rand(3.5, 6.5));
      } else if (r < 0.54) {
        enterState('groom', rand(2.4, 3.8));
      } else if (r < 0.72 && x <= COUNTER_L_MAX) {
        enterState('sleep', rand(8.0, 14.0));
      } else if (r < 0.82) {
        enterState('stretch', rand(1.2, 1.5));
      } else {
        // Lyhyt kävely oman tiskin puoliskon sisällä
        const onRight = x > 320;
        const lo = onRight ? COUNTER_R_MIN + 8 : COUNTER_L_MIN + 8;
        const hi = onRight ? COUNTER_R_MAX - 8 : COUNTER_L_MAX - 8;
        const tx = rand(lo, hi);
        if (Math.abs(tx - x) > 14) startWalk(tx, COUNTER_Y, 26);
        else enterState('sit', rand(3.0, 5.5));
      }
      return;
    }

    // Lattialla
    const r = Math.random();
    const hasCounter = !(info && info.scene === 'title');
    const sillChance = wetOrSnow ? 0.16 : 0.09;
    const counterChance = hasCounter ? ((info && info.hasCustomer) ? 0.18 : 0.12) : 0;
    const napChance = isInCozyNapSpot() ? (cold ? 0.26 : 0.20) : 0.07;
    const base = sillChance + counterChance + napChance;

    if (r < sillChance) {
      jumpToSillFromFloor();
    } else if (r < sillChance + counterChance) {
      jumpToCounterFromFloor(info);
    } else if (r < base) {
      enterState('sleep', rand(10.0, 18.0));
    } else if (r < base + 0.10) {
      enterState('groom', rand(2.4, 4.0));
    } else if (r < base + 0.15) {
      enterState('stretch', rand(1.2, 1.5));
    } else if (r < base + 0.19) {
      // Spontaani leikkisä pyrähdys (zoomies) lattialla
      const maxX = (info && info.rightCardOpen) ? 385 : FLOOR_X_MAX - 20;
      const dir = x < 240 ? 1 : (x > maxX - 100 ? -1 : (Math.random() < 0.5 ? -1 : 1));
      const tx = clamp(x + dir * rand(75, 155), FLOOR_X_MIN + 15, maxX);
      startZoom(tx, rand(239, 245));
    } else if (r < 0.92) {
      const dest = pickFloorSpot(info);
      if (Math.abs(dest.x - x) > 16) {
        startWalk(dest.x, dest.y, rand(26, 35));
      } else {
        enterState('sit', rand(3.5, 6.5));
      }
    } else {
      if (info && info.hasCustomer) {
        const cx = Number(info.customerX) || 320;
        facing = cx >= x ? 1 : -1;
      }
      enterState('sit', rand(3.5, 7.0));
    }
  }

  // ---------------------------------------------------------------------------
  // Julkinen: update(dt, info)
  // ---------------------------------------------------------------------------
  function update(dt, info) {
    info = info || {};
    dt = clamp(Number(dt) || 0, 0, 0.1);
    animT += dt;
    stateT += dt;
    zoneStayT += dt;

    // Nopeiden klikkausten laskurin hiipuminen
    if (rapidTimer > 0) {
      rapidTimer -= dt;
      if (rapidTimer <= 0) {
        rapidTimer = 0;
        rapidClicks = 0;
      }
    }

    // Räpyttely ja korvan nykäisy
    if (blinkLeft > 0) {
      blinkLeft -= dt;
    } else {
      blinkTimer -= dt;
      if (blinkTimer <= 0) {
        blinkLeft = 0.13;
        blinkTimer = rand(3.0, 5.2);
      }
    }
    if (earLeft > 0) {
      earLeft -= dt;
    } else {
      earTimer -= dt;
      if (earTimer <= 0) {
        earLeft = 0.16;
        earTimer = rand(4.2, 9.5);
      }
    }

    // Hieno silmien vilkaisu läheiseen kursoriin
    lookX = 0;
    lookY = 0;
    if (S.input && S.input.x >= 0 && S.input.y >= 0 && state === 'sit') {
      const dx = S.input.x - x;
      const dy = S.input.y - (y - 12);
      const dist = Math.hypot(dx, dy);
      if (dist < 105) {
        const relX = dx * facing;
        if (relX > 10) lookX = 1;
        else if (relX < -10) lookX = -1;
        if (dy < -16) lookY = -1;
        else if (dy > 16) lookY = 1;
      }
    }

    // Aloitusruudussa ei piirretä tiskiä: pidä kissa lattialla tai ikkunalaudalla
    if (info.scene === 'title' && zone === 'counter' && state !== 'jump' && state !== 'hop') {
      zone = 'floor';
      y = clamp(y, FLOOR_Y_MIN, FLOOR_Y_MAX);
      enterState('sit', rand(2.5, 5.0));
    }

    // Oikean kortin väistö: jos rightCardOpen aukeaa kissan ollessa oikealla tiskillä
    if (info.rightCardOpen) {
      if (zone === 'counter' && x > COUNTER_SAFE_X && state !== 'jump' && state !== 'hop' && state !== 'crouch') {
        jumpFromCounterToFloor(true);
      } else if ((state === 'jump' || state === 'hop') && jump && jump.toZone === 'counter' && jump.tx > COUNTER_SAFE_X) {
        // Kääntää kesken hypyn laskeutumaan lattialle turvaan
        jump.toZone = 'floor';
        jump.tx = clamp(jump.sx - 60, 295, 380);
        jump.ty = 243;
      } else if (state === 'walk' && pendingJump && pendingJump.toZone === 'counter' && pendingJump.tx > COUNTER_SAFE_X) {
        pendingJump = null;
        enterState('sit', rand(1.5, 3.0));
      }
    }

    // Tilakohtainen päivitys
    if (state === 'jump' || state === 'hop') {
      if (!jump) {
        enterState('sit', 3.0);
      } else {
        jump.t += dt;
        const u = clamp(jump.t / jump.dur, 0, 1);
        x = lerp(jump.sx, jump.tx, u);
        const baseY = lerp(jump.sy, jump.ty, u);
        const lift = 4 * jump.arcH * u * (1 - u);
        y = baseY - lift;
        if (u >= 1) {
          const prevZone = zone;
          zone = jump.toZone;
          x = jump.tx;
          y = jump.ty;
          if (zone !== prevZone) zoneStayT = 0;
          jump = null;

          if (pendingStartle) {
            pendingStartle = false;
            enterState('startled', 0.65);
            spawnBang();
          } else if (postJumpZoom) {
            const zt = postJumpZoom;
            postJumpZoom = null;
            postJumpState = null;
            startZoom(zt.tx, zt.ty);
          } else {
            const next = postJumpState || 'sit';
            postJumpState = null;
            enterState(next, next === 'happy' ? rand(1.5, 2.0) : rand(2.8, 6.0));
          }
        }
      }
    } else if (state === 'crouch') {
      if (stateT >= stateDur) {
        if (pendingJump) {
          const pj = pendingJump;
          beginJump(pj.toZone, pj.tx, pj.ty, pj.dur, pj.arcH, pj.afterState, pj.afterZoom, false);
        } else {
          enterState('sit', 3.0);
        }
      }
    } else if (state === 'walk' || state === 'zoom') {
      const dx = walkTx - x;
      const dy = walkTy - y;
      const dist = Math.hypot(dx, dy);
      const step = walkSpeed * dt;
      if (state === 'zoom') {
        zoomSparkTimer -= dt;
        if (zoomSparkTimer <= 0) {
          zoomSparkTimer = 0.08;
          addPart({
            kind: 'spark',
            x: x - facing * 5 + rand(-2, 2),
            y: y - rand(1, 4),
            vx: -facing * rand(8, 18),
            vy: -rand(8, 18),
            life: rand(0.25, 0.45),
            col: pick(['#ffd860', '#f2d2a9', '#ff9b42']),
            front: isInFront(),
          });
        }
      }
      if (dist <= step || dist < 1.2 || stateT >= stateDur) {
        x = walkTx;
        y = walkTy;
        if (pendingJump) {
          const pj = pendingJump;
          queueCrouchJump(pj.toZone, pj.tx, pj.ty, pj.dur, pj.arcH, pj.afterState, pj.afterZoom);
        } else if (state === 'zoom') {
          enterState('sit', rand(2.2, 4.2));
        } else {
          // Saavuttuaan lämpimään paikkaan torkahtaa herkemmin
          const w = getWeather(info);
          const cozySleep = isInCozyNapSpot() && Math.random() < ((w === 'rain' || w === 'storm' || w === 'snow') ? 0.55 : 0.30);
          if (cozySleep) enterState('sleep', rand(10.0, 17.0));
          else enterState('sit', rand(3.0, 6.5));
        }
      } else {
        x += (dx / dist) * step;
        y += (dy / dist) * step;
        if (Math.abs(dx) > 0.5) facing = dx >= 0 ? 1 : -1;
      }
    } else if (state === 'sleep') {
      sleepZTimer -= dt;
      if (sleepZTimer <= 0) {
        sleepZTimer = rand(1.15, 1.75);
        spawnSleepZ();
      }
      if (stateT >= stateDur) {
        enterState('stretch', rand(1.2, 1.45));
      }
    } else if (state === 'happy') {
      heartTimer -= dt;
      if (heartTimer <= 0) {
        heartTimer = rand(0.38, 0.62);
        spawnHearts(1, false);
      }
      if (stateT >= stateDur) {
        enterState('sit', rand(2.5, 5.0));
      }
    } else if (state === 'startled') {
      if (stateT >= stateDur) {
        enterState('sit', rand(2.5, 4.5));
      }
    } else {
      // sit, groom, stretch
      if (stateT >= stateDur) {
        chooseNextAction(info);
      }
    }

    // Turvarajaus maassa
    if (state !== 'jump' && state !== 'hop') {
      if (zone === 'floor') {
        x = clamp(x, FLOOR_X_MIN, FLOOR_X_MAX);
        y = clamp(y, FLOOR_Y_MIN, FLOOR_Y_MAX);
      } else if (zone === 'counter') {
        y = COUNTER_Y;
        if (x <= 320) x = clamp(x, COUNTER_L_MIN, COUNTER_L_MAX);
        else x = clamp(x, COUNTER_R_MIN, COUNTER_R_MAX);
      } else if (zone === 'sill') {
        x = clamp(x, SILL_X_MIN, SILL_X_MAX);
        y = SILL_Y;
      }
    }

    updateParts(dt);

    // Kursorin osoitin kun hiiri kissan päällä interaktiivisessa tilassa
    if (info.interactive && isHovered(info) && typeof S.setPointer === 'function') {
      S.setPointer();
    }
  }

  // ---------------------------------------------------------------------------
  // Julkinen: handleClick(info)
  // ---------------------------------------------------------------------------
  function handleClick(info) {
    info = info || {};
    if (!info.interactive) return false;
    if (!isHovered(info)) return false;

    const cat = getCatSave();
    const day = currentDay();
    const airborne = (state === 'jump' || state === 'hop');

    // Päivitä nopeiden klikkausten laskuri (hiipuu 4s jälkeen)
    if (rapidTimer > 0) rapidClicks += 1;
    else rapidClicks = 1;
    rapidTimer = 4.0;

    // 1. Jos Noki nukkuu -> herää venytellen
    if (state === 'sleep') {
      playSfx('catChirp');
      enterState('stretch', 1.3);
      spawnHearts(3, false);
      say('Mrrp! *venyttelee*', x, y - 22, '#f5c878');
      return true;
    }

    // 2. Jos nopeita klikkauksia >= 4 -> leikkisä oikukas kissa pyrähtää karkuun!
    if (rapidClicks >= 4) {
      rapidClicks = 0;
      rapidTimer = 0;
      playSfx('catChirp', { pitch: 1.15 });
      spawnSparks(6, false);
      say('Noki pyrähtää karkuun!', x, y - 22, '#f5c878');

      if (!airborne) {
        if (zone === 'sill') {
          const ztx = clamp(rand(230, 360), FLOOR_X_MIN + 15, info.rightCardOpen ? 375 : 460);
          beginJump('floor', rand(86, 118), 241, 0.50, 26, 'sit', { tx: ztx, ty: 243 }, false);
        } else if (zone === 'counter') {
          const destX = info.rightCardOpen ? rand(260, 370) : (x < 300 ? rand(300, 440) : rand(100, 210));
          beginJump('floor', destX, 242, 0.42, 32, 'sit', null, false);
        } else {
          // Lattialla: hyppää ikkunalaudalle jos lähellä, muuten tiskille tai vauhdikas zoomies
          if (x < 175) {
            beginJump('sill', rand(SILL_X_MIN + 5, SILL_X_MAX - 5), SILL_Y, 0.58, 44, 'sit', null, false);
          } else if (info.scene !== 'title' && Math.random() < 0.52) {
            const destX = rand(COUNTER_L_MIN + 14, COUNTER_L_MAX - 14);
            beginJump('counter', destX, COUNTER_Y, 0.44, 34, 'sit', null, false);
          } else {
            const maxX = info.rightCardOpen ? 380 : FLOOR_X_MAX - 25;
            const tx = x > 280 ? rand(75, 160) : rand(Math.min(310, maxX - 30), maxX);
            startZoom(tx, rand(239, 244));
          }
        }
      }
      return true;
    }

    // 3. Muuten: normaali silitys -> kasvata laskuria
    cat.pets += 1;

    // Käänny kevyesti hiiren suuntaan jos maassa
    if (!airborne && S.input && Math.abs(S.input.x - x) > 4) {
      facing = S.input.x >= x ? 1 : -1;
    }

    // 3a. Asiakkaan hurmausbonus (1x / päivä)
    if (info.hasCustomer && typeof info.onCharmCustomer === 'function' && cat.lastCharmDay !== day) {
      cat.lastCharmDay = day;
      try { info.onCharmCustomer(); } catch (e) { /* */ }
      playSfx('catMeow', { pitch: rand(0.96, 1.08) });
      playSfx('catPurr');
      spawnHearts(6, true);
      if (!airborne) enterState('happy', 2.2);
      else postJumpState = 'happy';
      say('Asiakas hymyilee Nokille!', x, y - 22, '#ffd86a');
      return true;
    }

    // 3b. Onnenkolikko-lahja (1x / päivä, 4.+ silityksellä puodissa)
    if (cat.pets >= 4 && cat.lastGiftDay !== day && typeof info.onGiftCoin === 'function' && info.scene === 'shop') {
      cat.lastGiftDay = day;
      const amt = randi(2, 4);
      try { info.onGiftCoin(amt); } catch (e) { /* */ }
      playSfx('catChirp', { pitch: 1.08 });
      playSfx('catPurr');
      spawnSparks(10, true);
      if (S.fx && typeof S.fx.burst === 'function') {
        S.fx.burst(x, y - 10, 16, { color: '#ffd84a', life: 0.8, gravity: 180 });
        S.fx.burst(x, y - 10, 7, { color: '#fff2b0', life: 0.5, gravity: 120 });
      }
      if (!airborne) {
        beginJump(zone, x, y, 0.34, 18, 'happy', null, true);
      } else {
        postJumpState = 'happy';
      }
      say('Noki löysi kolikon! +' + amt + ' mk', x, y - 22, '#ffd84a');
      return true;
    }

    // 3c. Vaihtelevat perusreaktiot (~65% kehräys/happy, ~35% leikkisä hyppy/zoomies)
    if (Math.random() < 0.65) {
      playSfx('catPurr');
      if (Math.random() < 0.45) playSfx('catMeow', { pitch: rand(0.92, 1.12) });
      spawnHearts(randi(2, 4), false);
      if (!airborne) enterState('happy', rand(1.7, 2.3));
      else postJumpState = 'happy';
      const chosen = pickNonRepeat(PURR_LINES, lastPurrIdx);
      lastPurrIdx = chosen.idx;
      say(chosen.text, x, y - 22, '#f5c878');
    } else {
      playSfx('catChirp', { pitch: rand(0.95, 1.15) });
      spawnSparks(7, false);
      if (S.fx && typeof S.fx.burst === 'function') {
        S.fx.burst(x, y - 8, 8, { color: '#ffb84d', life: 0.45, gravity: 140, speedMax: 75 });
      }
      if (!airborne) {
        // Lyhyt iloinen hyppy + pieni leikkisä pyrähdys turvallisella alueella
        let hopTx = x;
        let zoomTarget = null;
        if (zone === 'floor') {
          const maxX = info.rightCardOpen ? 385 : FLOOR_X_MAX - 15;
          const dir = x < 140 ? 1 : (x > maxX - 80 ? -1 : (Math.random() < 0.5 ? -1 : 1));
          hopTx = clamp(x + dir * rand(14, 26), FLOOR_X_MIN + 10, maxX);
          const ztx = clamp(hopTx + dir * rand(32, 68), FLOOR_X_MIN + 10, maxX);
          zoomTarget = { tx: ztx, ty: clamp(y + rand(-2, 2), FLOOR_Y_MIN, FLOOR_Y_MAX) };
        } else if (zone === 'counter') {
          const onRight = x > 320;
          const lo = onRight ? COUNTER_R_MIN + 10 : COUNTER_L_MIN + 10;
          const hi = onRight ? COUNTER_R_MAX - 10 : COUNTER_L_MAX - 10;
          const dir = x < (lo + hi) * 0.5 ? 1 : -1;
          hopTx = clamp(x + dir * rand(12, 24), lo, hi);
        } else {
          // Sill: iloinen pikkuhyppy paikoillaan
          hopTx = clamp(x + rand(-4, 4), SILL_X_MIN + 4, SILL_X_MAX - 4);
        }
        beginJump(zone, hopTx, y, 0.34, 17, 'happy', zoomTarget, true);
      }
      const chosen = pickNonRepeat(PLAY_LINES, lastPlayIdx);
      lastPlayIdx = chosen.idx;
      say(chosen.text, x, y - 22, '#ffb860');
    }

    return true;
  }

  // ---------------------------------------------------------------------------
  // Julkinen: onThunder(), getState(), reset()
  // ---------------------------------------------------------------------------
  function onThunder() {
    if (state === 'jump' || state === 'hop') {
      pendingStartle = true;
      spawnBang();
      return;
    }
    playSfx('catChirp', { pitch: 1.25, vol: 0.7 });
    enterState('startled', 0.72);
    spawnBang();
  }

  function getState() {
    const cat = getCatSave();
    return {
      zone,
      state,
      x: Math.round(x),
      y: Math.round(y),
      facing,
      pets: cat.pets,
    };
  }

  function reset() {
    parts.length = 0;
    jump = null;
    pendingJump = null;
    postJumpState = null;
    postJumpZoom = null;
    pendingStartle = false;
    rapidClicks = 0;
    rapidTimer = 0;
    zoneStayT = 0;

    const w = getWeather(null);
    const cold = (w === 'rain' || w === 'storm' || w === 'snow');
    const r = Math.random();

    if (cold && r < 0.52) {
      zone = 'floor';
      x = rand(FLOOR_SPOTS.hearth.xMin + 10, FLOOR_SPOTS.hearth.xMax - 12);
      y = FLOOR_SPOTS.hearth.y;
      facing = -1;
      enterState('sleep', rand(9.0, 16.0));
    } else if (r < 0.74) {
      zone = 'floor';
      x = rand(FLOOR_SPOTS.sun.xMin + 10, FLOOR_SPOTS.sun.xMax - 10);
      y = FLOOR_SPOTS.sun.y;
      facing = 1;
      enterState(Math.random() < 0.35 ? 'sleep' : 'sit', rand(4.0, 8.0));
    } else {
      zone = 'counter';
      x = rand(COUNTER_L_MIN + 18, COUNTER_L_MAX - 18);
      y = COUNTER_Y;
      facing = 1;
      enterState('sit', rand(4.0, 7.5));
    }
  }

  // ---------------------------------------------------------------------------
  // Pikselitaiteen piirto (1:1 kokonaislukupikselit, ei sumeutta)
  // ---------------------------------------------------------------------------
  // Peilaa paikalliset koordinaatit (lx, ly, w, h) siististi facing-suunnan mukaan
  function px(ctx, ox, oy, f, lx, ly, w, h, col) {
    ctx.fillStyle = col;
    const rx = f >= 0 ? (ox + lx) : (ox - lx - w);
    ctx.fillRect(rx, oy + ly, w, h);
  }

  // Ilmeikäs 3/4-profiilin kissan pää (leveys 8, korkeus 7 + korvat 2px ylös)
  // eyeMode: 'open' | 'blink' | 'happy' | 'half' | 'wide'
  function drawHead(ctx, ox, oy, f, hx, hy, eyeMode, twitchEar) {
    const etBack = twitchEar ? 1 : 0;

    // Korvat (soot-dipped kärjet + vaaleanpunainen sisus)
    px(ctx, ox, oy, f, hx,     hy - 2 + etBack, 1, 1, C.soot);
    px(ctx, ox, oy, f, hx,     hy - 1,          1, 1, C.rust);
    px(ctx, ox, oy, f, hx + 1, hy - 1,          1, 1, C.nose);

    px(ctx, ox, oy, f, hx + 6, hy - 2,          1, 1, C.soot);
    px(ctx, ox, oy, f, hx + 5, hy - 1,          1, 1, C.nose);
    px(ctx, ox, oy, f, hx + 6, hy - 1,          1, 1, C.rust);

    // Pään perusmuoto + lämmin 3-sävyinen varjostus
    px(ctx, ox, oy, f, hx,     hy,     7, 1, C.mid);
    px(ctx, ox, oy, f, hx,     hy + 1, 8, 3, C.mid);
    px(ctx, ox, oy, f, hx + 1, hy + 4, 6, 1, C.mid);

    // Takaosan varjostus & lämmin reuna-aksentti
    px(ctx, ox, oy, f, hx,     hy,     1, 4, C.rust);
    px(ctx, ox, oy, f, hx,     hy + 3, 1, 1, C.edge);
    px(ctx, ox, oy, f, hx + 1, hy + 4, 1, 1, C.rust);

    // Auringon korostus otsalla & tiikeriraidat
    px(ctx, ox, oy, f, hx + 3, hy,     1, 1, C.hi);
    px(ctx, ox, oy, f, hx + 2, hy + 1, 2, 1, C.hi);
    px(ctx, ox, oy, f, hx + 2, hy,     1, 1, C.rustD);
    px(ctx, ox, oy, f, hx + 4, hy,     1, 1, C.rustD);
    px(ctx, ox, oy, f, hx + 1, hy + 3, 1, 1, C.rustD); // poskiraita

    // Kermainen kuono & leuka + pieni vaaleanpunainen nenä
    px(ctx, ox, oy, f, hx + 4, hy + 4, 3, 1, C.cream);
    px(ctx, ox, oy, f, hx + 2, hy + 5, 4, 1, C.cream);
    px(ctx, ox, oy, f, hx + 5, hy + 4, 1, 1, C.nose);

    // Silmät (vasen silmä hx+2..3, oikea silmä hx+5..6, korkeus hy+2..3)
    if (eyeMode === 'blink' || eyeMode === 'half') {
      if (eyeMode === 'half') {
        px(ctx, ox, oy, f, hx + 2, hy + 2, 2, 1, C.rust);
        px(ctx, ox, oy, f, hx + 5, hy + 2, 2, 1, C.rust);
      }
      px(ctx, ox, oy, f, hx + 2, hy + 3, 2, 1, C.edge);
      px(ctx, ox, oy, f, hx + 5, hy + 3, 2, 1, C.edge);
    } else if (eyeMode === 'happy') {
      // Iloiset siristävät ^ ^ silmät + hento poskipuna
      px(ctx, ox, oy, f, hx + 1, hy + 3, 1, 1, C.edge);
      px(ctx, ox, oy, f, hx + 2, hy + 2, 1, 1, C.edge);
      px(ctx, ox, oy, f, hx + 3, hy + 3, 1, 1, C.edge);
      px(ctx, ox, oy, f, hx + 1, hy + 4, 1, 1, C.blush);

      px(ctx, ox, oy, f, hx + 5, hy + 3, 1, 1, C.edge);
      px(ctx, ox, oy, f, hx + 6, hy + 2, 1, 1, C.edge);
      px(ctx, ox, oy, f, hx + 7, hy + 3, 1, 1, C.edge);
      px(ctx, ox, oy, f, hx + 6, hy + 4, 1, 1, C.blush);
    } else if (eyeMode === 'wide') {
      // Säikähtäneet suuret silmät
      px(ctx, ox, oy, f, hx + 2, hy + 2, 2, 2, C.eye);
      px(ctx, ox, oy, f, hx + 5, hy + 2, 2, 2, C.eye);
      px(ctx, ox, oy, f, hx + 2, hy + 2, 1, 1, C.glint);
      px(ctx, ox, oy, f, hx + 5, hy + 2, 1, 1, C.glint);
      px(ctx, ox, oy, f, hx + 3, hy + 3, 1, 1, C.pupil);
      px(ctx, ox, oy, f, hx + 6, hy + 3, 1, 1, C.pupil);
    } else {
      // Avoimet ilmeikkäät vihreänkultaiset silmät + hienovarainen katse kursoriin
      px(ctx, ox, oy, f, hx + 2, hy + 2, 2, 2, C.eye);
      px(ctx, ox, oy, f, hx + 5, hy + 2, 2, 2, C.eye);
      const po = lookX < 0 ? 0 : 1;
      if (lookY < 0) {
        px(ctx, ox, oy, f, hx + 2 + po, hy + 2, 1, 1, C.pupil);
        px(ctx, ox, oy, f, hx + 5 + po, hy + 2, 1, 1, C.pupil);
      } else if (lookY > 0) {
        px(ctx, ox, oy, f, hx + 2 + po, hy + 3, 1, 1, C.pupil);
        px(ctx, ox, oy, f, hx + 5 + po, hy + 3, 1, 1, C.pupil);
      } else {
        px(ctx, ox, oy, f, hx + 2 + po, hy + 2, 1, 2, C.pupil);
        px(ctx, ox, oy, f, hx + 5 + po, hy + 2, 1, 2, C.pupil);
      }
      // Pieni silmäpilke
      px(ctx, ox, oy, f, hx + 2 + (1 - po), hy + 2, 1, 1, C.glint);
    }
  }

  // Istuva perusasento (käytetään sit, happy, groom, crouch)
  function drawSeatedBody(ctx, ox, oy, f, squatY, wagSpeed, tailUp) {
    // Selkä ja istuva lantio
    px(ctx, ox, oy, f, -6, -8 + squatY, 9, 7 - squatY, C.mid);
    px(ctx, ox, oy, f, -5, -9 + squatY, 7, 1, C.mid);
    px(ctx, ox, oy, f, -6, -7 + squatY, 2, 5 - squatY, C.rust);
    px(ctx, ox, oy, f, -6, -4,          1, 3, C.edge);
    px(ctx, ox, oy, f, -4, -9 + squatY, 3, 1, C.hi);

    // Tiikeriraidat kyljessä
    px(ctx, ox, oy, f, -5, -7 + squatY, 2, 1, C.rustD);
    px(ctx, ox, oy, f, -4, -5 + squatY, 2, 1, C.rustD);

    // Kermainen rintakarva
    px(ctx, ox, oy, f,  0, -9 + squatY, 3, 5 - squatY, C.cream);
    px(ctx, ox, oy, f,  1, -8 + squatY, 1, 3 - squatY, C.crmHi);

    // Siistit etujalat & noenmustat tassut
    px(ctx, ox, oy, f, -4, -2, 2, 1, C.sootM);
    px(ctx, ox, oy, f, -4, -1, 3, 1, C.soot); // takatassu koukussa
    px(ctx, ox, oy, f,  0, -4, 2, 2, C.mid);
    px(ctx, ox, oy, f,  2, -4, 2, 2, C.rust);
    px(ctx, ox, oy, f,  0, -2, 4, 1, C.sootM);
    px(ctx, ox, oy, f,  0, -1, 4, 1, C.soot);

    // Häntä
    if (tailUp) {
      // Iloinen pystyhäntä heiluu puolelta toiselle
      const sw = Math.round(Math.sin(animT * wagSpeed) * 1.6);
      px(ctx, ox, oy, f, -7,          -4, 2, 2, C.rust);
      px(ctx, ox, oy, f, -8,          -8, 2, 4, C.mid);
      px(ctx, ox, oy, f, -8 + sw,    -12, 2, 4, C.mid);
      px(ctx, ox, oy, f, -7 + sw,    -14, 2, 2, C.sootM);
      px(ctx, ox, oy, f, -7 + sw,    -15, 2, 1, C.soot);
    } else {
      // Rauhallinen keinuva kiekkohäntä sivulla
      const sw = Math.round(Math.sin(animT * wagSpeed) * 1.2);
      px(ctx, ox, oy, f, -7,      -2,      2, 2, C.rust);
      px(ctx, ox, oy, f, -9,      -3,      2, 2, C.mid);
      px(ctx, ox, oy, f, -10,     -5 + sw, 2, 2, C.mid);
      px(ctx, ox, oy, f, -9,      -6 + sw, 1, 1, C.sootM);
      px(ctx, ox, oy, f, -9,      -7 + sw, 2, 1, C.soot);
    }
  }

  // 1. SIT
  function drawSit(ctx, ox, oy, f) {
    const breathe = Math.sin(animT * 2.1) > 0.65 ? -1 : 0;
    drawSeatedBody(ctx, ox, oy, f, 0, 2.2, false);
    const eyeMode = blinkLeft > 0 ? 'blink' : 'open';
    drawHead(ctx, ox, oy, f, -2, -15 + breathe, eyeMode, earLeft > 0);
  }

  // 2. CROUCH (hyppyvalmistautuminen)
  function drawCrouch(ctx, ox, oy, f) {
    const wig = Math.round(Math.sin(animT * 26) * 0.6);
    drawSeatedBody(ctx, ox, oy, f, 2, 10, false);
    drawHead(ctx, ox, oy, f, -1 + wig, -13, 'open', false);
  }

  // 3. WALK (4-ruutuinen ravisykli)
  function drawWalk(ctx, ox, oy, f) {
    const frame = Math.floor(animT * 9) % 4;
    const bob = (frame === 1 || frame === 3) ? -1 : 0;

    // 4-ruudun jalkojen asennot [taka1X, taka2X, etu1X, etu2X, liftMask]
    let b1 = -6, b2 = -4, f1 = 1, f2 = 3;
    let b1Up = 0, b2Up = 0, f1Up = 0, f2Up = 0;
    if (frame === 0) {
      b1 = -7; b2 = -4; f1 = 1; f2 = 4;
    } else if (frame === 1) {
      b1 = -5; b2 = -6; f1 = 3; f2 = 2;
      b2Up = -1; f1Up = -1;
    } else if (frame === 2) {
      b1 = -4; b2 = -7; f1 = 4; f2 = 1;
    } else {
      b1 = -6; b2 = -5; f1 = 2; f2 = 3;
      b1Up = -1; f2Up = -1;
    }

    // Taemmat jalat (tummemmat)
    px(ctx, ox, oy, f, b2, -4 + b2Up, 2, 2, C.rust);
    px(ctx, ox, oy, f, b2, -2 + b2Up, 2, 1, C.sootM);
    px(ctx, ox, oy, f, b2, -1 + b2Up, 2, 1, C.soot);

    px(ctx, ox, oy, f, f2, -4 + f2Up, 2, 2, C.rust);
    px(ctx, ox, oy, f, f2, -2 + f2Up, 2, 1, C.sootM);
    px(ctx, ox, oy, f, f2, -1 + f2Up, 2, 1, C.soot);

    // Vaakasuora notkea runko
    px(ctx, ox, oy, f, -7, -10 + bob, 11, 5, C.mid);
    px(ctx, ox, oy, f, -6, -10 + bob,  9, 1, C.hi);
    px(ctx, ox, oy, f, -7,  -9 + bob,  1, 4, C.rust);
    // Tiikeriraidat selässä
    px(ctx, ox, oy, f, -5, -10 + bob,  1, 3, C.rustD);
    px(ctx, ox, oy, f, -2, -10 + bob,  1, 3, C.rustD);
    px(ctx, ox, oy, f,  1, -10 + bob,  1, 2, C.rustD);
    // Kermainen vatsa ja rinta
    px(ctx, ox, oy, f, -4,  -5 + bob,  7, 1, C.cream);
    px(ctx, ox, oy, f,  2,  -8 + bob,  2, 3, C.cream);

    // Lähemmät jalat
    px(ctx, ox, oy, f, b1, -5 + b1Up, 2, 3, C.mid);
    px(ctx, ox, oy, f, b1, -2 + b1Up, 2, 1, C.sootM);
    px(ctx, ox, oy, f, b1, -1 + b1Up, 2, 1, C.soot);

    px(ctx, ox, oy, f, f1, -5 + f1Up, 2, 3, C.mid);
    px(ctx, ox, oy, f, f1, -2 + f1Up, 2, 1, C.sootM);
    px(ctx, ox, oy, f, f1, -1 + f1Up, 2, 1, C.soot);

    // Iloisesti pystyssä huojuva häntä
    const sw = Math.round(Math.sin(animT * 6.5) * 1.4);
    px(ctx, ox, oy, f, -8,      -10 + bob, 2, 2, C.rust);
    px(ctx, ox, oy, f, -9,      -13 + bob, 2, 3, C.mid);
    px(ctx, ox, oy, f, -9 + sw, -16 + bob, 2, 3, C.mid);
    px(ctx, ox, oy, f, -8 + sw, -17 + bob, 2, 1, C.sootM);
    px(ctx, ox, oy, f, -8 + sw, -18 + bob, 2, 1, C.soot);

    // Pää
    const eyeMode = blinkLeft > 0 ? 'blink' : 'open';
    drawHead(ctx, ox, oy, f, 1, -15 + bob, eyeMode, false);
  }

  // 4. SLEEP (pyöreä kanelipullakerä)
  function drawSleep(ctx, ox, oy, f) {
    const br = Math.sin(animT * 2.2) > 0.35 ? -1 : 0;

    // Pyöreä kerävartalo
    px(ctx, ox, oy, f, -7, -6,      14, 5, C.mid);
    px(ctx, ox, oy, f, -6, -8 + br, 11, 3, C.mid);
    px(ctx, ox, oy, f, -4, -9 + br,  7, 1, C.hi);
    px(ctx, ox, oy, f, -7, -5,       2, 4, C.rust);
    px(ctx, ox, oy, f, -6, -1,      12, 1, C.rust);
    // Kierteiset tiikeriraidat selässä
    px(ctx, ox, oy, f, -5, -7 + br,  2, 1, C.rustD);
    px(ctx, ox, oy, f, -2, -8 + br,  2, 1, C.rustD);
    px(ctx, ox, oy, f, -4, -5,       3, 1, C.rustD);
    px(ctx, ox, oy, f,  1, -7 + br,  1, 2, C.rustD);

    // Pää painettuna kerän etuosaan
    px(ctx, ox, oy, f,  1, -7, 6, 5, C.mid);
    px(ctx, ox, oy, f,  2, -8, 1, 1, C.soot);  // pieni korvankärki
    px(ctx, ox, oy, f,  5, -8, 1, 1, C.soot);
    px(ctx, ox, oy, f,  2, -7, 1, 1, C.nose);
    px(ctx, ox, oy, f,  3, -5, 2, 1, C.edge);  // suljettu silmä
    px(ctx, ox, oy, f,  5, -4, 2, 2, C.cream); // kuono
    px(ctx, ox, oy, f,  6, -4, 1, 1, C.nose);  // pieni nenä

    // Nenän eteen käpertynyt nokipäinen häntä
    px(ctx, ox, oy, f, -4, -2, 5, 1, C.rust);
    px(ctx, ox, oy, f,  0, -2, 3, 2, C.mid);
    px(ctx, ox, oy, f,  3, -2, 1, 2, C.sootM);
    px(ctx, ox, oy, f,  4, -2, 2, 2, C.soot);
  }

  // 5. GROOM (istuu ja pesee naamaansa tassulla rytmikkäästi)
  function drawGroom(ctx, ox, oy, f) {
    const phase = (animT * 3.0) % 4;
    const pawHigh = phase < 2.2;
    const wipe = phase >= 0.8 && phase < 1.8;
    const lick = phase >= 0.2 && phase < 0.8;

    drawSeatedBody(ctx, ox, oy, f, 0, 1.8, false);
    // Pää kallistuu hieman pesuliikkeeseen
    const hy = -15 + (wipe ? 1 : 0);
    drawHead(ctx, ox, oy, f, -2, hy, 'half', wipe);

    // Pieni vaaleanpunainen kieli nuolaisussa
    if (lick) {
      px(ctx, ox, oy, f, 4, hy + 5, 1, 1, C.nose);
    }

    // Kohotettu etutassu kasvoille
    if (pawHigh) {
      const py = wipe ? -12 : -10;
      const plx = wipe ? 3 : 4;
      px(ctx, ox, oy, f, 2,   py + 2, 2, 4, C.mid);
      px(ctx, ox, oy, f, plx, py + 1, 2, 1, C.sootM);
      px(ctx, ox, oy, f, plx, py,     2, 1, C.soot);
    }
  }

  // 6. STRETCH (suloinen etutassut edessä, takapuoli korkealla -venyttely)
  function drawStretch(ctx, ox, oy, f) {
    // Korkea takapää & suorat takajalat
    px(ctx, ox, oy, f, -6, -6, 2, 4, C.mid);
    px(ctx, ox, oy, f, -4, -6, 2, 4, C.rust);
    px(ctx, ox, oy, f, -6, -2, 4, 1, C.sootM);
    px(ctx, ox, oy, f, -6, -1, 4, 1, C.soot);

    // Kaareutuva selkä ylhäältä alas rintaan
    px(ctx, ox, oy, f, -7, -11, 5, 5, C.mid);
    px(ctx, ox, oy, f, -6, -12, 4, 1, C.hi);
    px(ctx, ox, oy, f, -3,  -9, 4, 5, C.mid);
    px(ctx, ox, oy, f,  0,  -6, 4, 4, C.mid);
    px(ctx, ox, oy, f, -5, -11, 1, 3, C.rustD);
    px(ctx, ox, oy, f, -2,  -9, 1, 3, C.rustD);
    px(ctx, ox, oy, f,  0,  -4, 3, 2, C.cream); // matala rinta

    // Pitkälle eteen ojennetut etutassut
    px(ctx, ox, oy, f,  3, -3, 4, 2, C.mid);
    px(ctx, ox, oy, f,  6, -2, 2, 1, C.sootM);
    px(ctx, ox, oy, f,  7, -1, 3, 1, C.soot);

    // Suoraan ylös ojentunut häntä
    const tipSway = Math.round(Math.sin(animT * 4.5));
    px(ctx, ox, oy, f, -8,           -14, 2, 4, C.mid);
    px(ctx, ox, oy, f, -8,           -17, 2, 3, C.mid);
    px(ctx, ox, oy, f, -7 + tipSway, -19, 2, 2, C.sootM);
    px(ctx, ox, oy, f, -7 + tipSway, -20, 2, 1, C.soot);

    // Matalalla lepäävä tyytyväinen pää
    drawHead(ctx, ox, oy, f, 1, -11, 'happy', false);
  }

  // 7. HAPPY (tyytyväinen kehräävä ^ ^ -ilme, hännän heilutus, kevyt värinä)
  function drawHappy(ctx, ox, oy, f) {
    const purrX = Math.sin(animT * 26) > 0.6 ? 1 : 0;
    const bounce = Math.sin(animT * 8) > 0.5 ? -1 : 0;
    drawSeatedBody(ctx, ox + purrX, oy, f, 0, 7.5, true);
    drawHead(ctx, ox + purrX, oy, f, -2, -15 + bounce, 'happy', earLeft > 0);
  }

  // 8a. AIRBORNE JUMP / HOP (parabolisen hypyn asento nousu/laki/lasku)
  function drawAirborne(ctx, ox, oy, f) {
    const u = jump ? clamp(jump.t / jump.dur, 0, 1) : 0.5;
    if (u < 0.38) {
      // Nousu: etutassut yläviistoon, takajalat suorina perässä
      px(ctx, ox, oy, f, -6, -9,  9, 5, C.mid);
      px(ctx, ox, oy, f, -4, -10, 6, 1, C.hi);
      px(ctx, ox, oy, f, -4, -9,  1, 3, C.rustD);
      px(ctx, ox, oy, f, -1, -9,  1, 3, C.rustD);
      px(ctx, ox, oy, f,  1, -6,  3, 2, C.cream);
      // Etutassut eteen-ylös
      px(ctx, ox, oy, f,  3, -9,  3, 2, C.mid);
      px(ctx, ox, oy, f,  6, -10, 2, 2, C.soot);
      // Takajalat alas-taakse
      px(ctx, ox, oy, f, -8, -5,  3, 3, C.mid);
      px(ctx, ox, oy, f, -9, -2,  2, 2, C.soot);
      // Häntä perässä
      px(ctx, ox, oy, f, -10, -7, 4, 2, C.rust);
      px(ctx, ox, oy, f, -12, -5, 2, 2, C.soot);
      drawHead(ctx, ox, oy, f, 1, -15, 'open', false);
    } else if (u < 0.68) {
      // Laki: notkea vaakaloikka ilmassa
      px(ctx, ox, oy, f, -6, -10, 11, 5, C.mid);
      px(ctx, ox, oy, f, -5, -11,  8, 1, C.hi);
      px(ctx, ox, oy, f, -4, -10,  1, 3, C.rustD);
      px(ctx, ox, oy, f, -1, -10,  1, 3, C.rustD);
      px(ctx, ox, oy, f, -2,  -5,  5, 1, C.cream);
      // Tassut koukussa loikassa
      px(ctx, ox, oy, f,  4,  -6,  3, 2, C.mid);
      px(ctx, ox, oy, f,  6,  -5,  2, 1, C.soot);
      px(ctx, ox, oy, f, -8,  -6,  3, 2, C.mid);
      px(ctx, ox, oy, f, -10, -5,  2, 1, C.soot);
      // Virtaviivainen häntä
      px(ctx, ox, oy, f, -11, -10, 5, 2, C.mid);
      px(ctx, ox, oy, f, -13, -10, 2, 2, C.soot);
      drawHead(ctx, ox, oy, f, 2, -15, 'open', false);
    } else {
      // Lasku: etutassut kurottavat alaspäin ottamaan vastaan
      px(ctx, ox, oy, f, -6, -10, 9, 5, C.mid);
      px(ctx, ox, oy, f, -5, -11, 6, 1, C.hi);
      px(ctx, ox, oy, f, -4, -10, 1, 3, C.rustD);
      px(ctx, ox, oy, f, -1, -10, 1, 3, C.rustD);
      // Etutassut alaviistoon
      px(ctx, ox, oy, f,  2,  -5, 2, 3, C.mid);
      px(ctx, ox, oy, f,  3,  -2, 2, 2, C.soot);
      // Takajalat hieman perässä
      px(ctx, ox, oy, f, -7,  -6, 2, 3, C.mid);
      px(ctx, ox, oy, f, -8,  -3, 2, 2, C.soot);
      // Häntä ylhäällä tasapainottamassa
      px(ctx, ox, oy, f, -8, -14, 2, 4, C.mid);
      px(ctx, ox, oy, f, -9, -17, 2, 3, C.soot);
      drawHead(ctx, ox, oy, f, 1, -14, 'open', false);
    }
  }

  // 8b. ZOOM (vauhdikas laukkaava pyrähdys lattialla)
  function drawZoom(ctx, ox, oy, f) {
    const ext = Math.floor(animT * 13) % 2 === 0;
    const bob = ext ? -2 : 0;

    // Runko hieman pidentyneenä vauhdissa
    px(ctx, ox, oy, f, -7, -9 + bob, 12, 4, C.mid);
    px(ctx, ox, oy, f, -6, -10 + bob, 9, 1, C.hi);
    px(ctx, ox, oy, f, -5, -9 + bob,  1, 3, C.rustD);
    px(ctx, ox, oy, f, -2, -9 + bob,  1, 3, C.rustD);
    px(ctx, ox, oy, f,  1, -9 + bob,  1, 2, C.rustD);
    px(ctx, ox, oy, f, -3, -5 + bob,  7, 1, C.cream);

    if (ext) {
      // Venytetty loikkavaihe
      px(ctx, ox, oy, f,  4, -5 + bob, 3, 2, C.mid);
      px(ctx, ox, oy, f,  6, -3 + bob, 2, 1, C.soot);
      px(ctx, ox, oy, f, -9, -5 + bob, 3, 2, C.mid);
      px(ctx, ox, oy, f, -10,-3 + bob, 2, 1, C.soot);
    } else {
      // Koottu maakosketusvaihe
      px(ctx, ox, oy, f,  1, -5, 2, 3, C.mid);
      px(ctx, ox, oy, f,  1, -2, 3, 2, C.soot);
      px(ctx, ox, oy, f, -5, -5, 2, 3, C.mid);
      px(ctx, ox, oy, f, -5, -2, 3, 2, C.soot);
    }

    // Kohotettu leikkisä häntä
    px(ctx, ox, oy, f, -9,  -12 + bob, 2, 4, C.mid);
    px(ctx, ox, oy, f, -11, -14 + bob, 2, 2, C.sootM);
    px(ctx, ox, oy, f, -12, -15 + bob, 2, 2, C.soot);

    drawHead(ctx, ox, oy, f, 2, -14 + bob, 'open', false);
  }

  // 9. STARTLED (säikähtänyt kaareva selkä, pörröinen pulloharjanhäntä & pikkuloikka)
  function drawStartled(ctx, ox, oy, f) {
    const hopFrac = clamp(stateT / 0.30, 0, 1);
    const popY = -Math.round(Math.sin(hopFrac * Math.PI) * 8);
    const py = oy + popY;

    // Suorat jäykät jalat
    px(ctx, ox, oy, f, -5, -7 + popY, 2, 5, C.mid);
    px(ctx, ox, oy, f, -3, -7 + popY, 1, 5, C.rust);
    px(ctx, ox, oy, f, -5, -2 + popY, 3, 2, C.soot);

    px(ctx, ox, oy, f,  1, -7 + popY, 2, 5, C.mid);
    px(ctx, ox, oy, f,  3, -7 + popY, 1, 5, C.rust);
    px(ctx, ox, oy, f,  1, -2 + popY, 3, 2, C.soot);

    // Korkealle kaareutunut selkä + pörhistyneet karvat
    px(ctx, ox, oy, f, -6, -12 + popY, 10, 5, C.mid);
    px(ctx, ox, oy, f, -5, -14 + popY,  8, 3, C.mid);
    px(ctx, ox, oy, f, -3, -15 + popY,  4, 1, C.hi);
    // Pörröpiikit selkärangalla
    px(ctx, ox, oy, f, -5, -15 + popY,  1, 1, C.rustD);
    px(ctx, ox, oy, f, -2, -16 + popY,  1, 1, C.hi);
    px(ctx, ox, oy, f,  1, -15 + popY,  1, 1, C.rustD);
    px(ctx, ox, oy, f, -4, -12 + popY,  1, 3, C.rustD);
    px(ctx, ox, oy, f, -1, -13 + popY,  1, 3, C.rustD);

    // Pörröinen pulloharjahäntä!
    px(ctx, ox, oy, f, -9, -15 + popY, 3, 7, C.rust);
    px(ctx, ox, oy, f, -8, -16 + popY, 2, 7, C.mid);
    px(ctx, ox, oy, f, -10,-14 + popY, 1, 1, C.sootM);
    px(ctx, ox, oy, f, -10,-11 + popY, 1, 1, C.rustD);
    px(ctx, ox, oy, f, -9, -18 + popY, 3, 3, C.soot);
    px(ctx, ox, oy, f, -8, -19 + popY, 2, 1, C.soot);

    drawHead(ctx, ox, py, f, 0, -16, 'wide', true);
  }

  // Varjo tassujen alla
  function drawShadow(ctx) {
    let sx = Math.round(x);
    let sy = Math.round(y);
    let sw = state === 'sleep' ? 14 : (state === 'stretch' ? 15 : 12);
    let alpha = 0.34;

    if ((state === 'jump' || state === 'hop') && jump) {
      const u = clamp(jump.t / jump.dur, 0, 1);
      // Ikkunalaudan ja lattian välillä varjo häipyy seinän kohdalla
      const wallGap = (jump.fromZone === 'sill' || jump.toZone === 'sill') && (u > 0.22 && u < 0.78);
      if (wallGap) return;
      const gY = lerp(jump.sy, jump.ty, u);
      const height = Math.max(0, gY - y);
      const scale = clamp(1 - height / 70, 0.36, 1);
      sy = Math.round(gY);
      sw = Math.max(4, Math.round(sw * scale));
      alpha = 0.34 * scale;
    } else if (state === 'startled') {
      const hopFrac = clamp(stateT / 0.30, 0, 1);
      const pop = Math.sin(hopFrac * Math.PI) * 8;
      const scale = clamp(1 - pop / 26, 0.65, 1);
      sw = Math.round(sw * scale);
      alpha = 0.34 * scale;
    }

    ctx.fillStyle = 'rgba(0,0,0,' + alpha.toFixed(2) + ')';
    ctx.fillRect(sx - (sw >> 1), sy - 1, sw, 2);
  }

  function drawCat(ctx) {
    drawShadow(ctx);
    const ox = Math.round(x);
    const oy = Math.round(y);
    const f = facing;

    if (state === 'walk') drawWalk(ctx, ox, oy, f);
    else if (state === 'sleep') drawSleep(ctx, ox, oy, f);
    else if (state === 'groom') drawGroom(ctx, ox, oy, f);
    else if (state === 'stretch') drawStretch(ctx, ox, oy, f);
    else if (state === 'happy') drawHappy(ctx, ox, oy, f);
    else if (state === 'jump' || state === 'hop') drawAirborne(ctx, ox, oy, f);
    else if (state === 'zoom') drawZoom(ctx, ox, oy, f);
    else if (state === 'startled') drawStartled(ctx, ox, oy, f);
    else if (state === 'crouch') drawCrouch(ctx, ox, oy, f);
    else drawSit(ctx, ox, oy, f);
  }

  // ---------------------------------------------------------------------------
  // Julkinen: drawBehind(ctx) ja drawFront(ctx)
  // ---------------------------------------------------------------------------
  function drawBehind(ctx) {
    ctx = ctx || S.ctx;
    if (!ctx) return;
    if (!isInFront()) drawCat(ctx);
    drawParts(ctx, false);
  }

  function drawFront(ctx) {
    ctx = ctx || S.ctx;
    if (!ctx) return;
    if (isInFront()) drawCat(ctx);
    drawParts(ctx, true);
  }

  // Alusta siisti lähtöasento
  reset();

  // Julkinen rajapinta
  S.cat = {
    update,
    drawBehind,
    drawFront,
    handleClick,
    getState,
    onThunder,
    reset,
  };
})();
