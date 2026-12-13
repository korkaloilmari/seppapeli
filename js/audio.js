// Sepän paja – äänet: Web Audio -syntetisaattori (ei äänitiedostoja).
// Sisältää: asetukset (localStorage seppa_audio_v1), master/musiikki/efektiväylät, kevyen
// kompressorin ja kaiun, ääniefektit (S.audio.sfx), jatkuvat loopit (S.audio.loop),
// soittimet sekä sekvensserin, joka soittaa S.musicTracks-dataa lookahead-ajastuksella.
// Kappale valitaan automaattisesti näkymän mukaan S.tickers-funktiolla.
(() => {
  const S = window.S = window.S || {};

  // ---------------------------------------------------------------------------
  // Vakiot ja apurit
  // ---------------------------------------------------------------------------
  const KEY = 'seppa_audio_v1';
  const MAX_SFX = 24;          // samanaikaiset efektit (loopit ja ritinät eivät laske)
  const MAX_NOTES = 96;        // samanaikaiset musiikkinuotit
  const LOOKAHEAD = 0.12;      // s, kuinka pitkälle eteenpäin nuotit ajastetaan
  const LOOKAHEAD_HIDDEN = 1.1;// piilotetulla välilehdellä ajastin hidastuu ~1 s:iin
  const TICK_MS = 25;
  const XFADE = 1.5;           // ristihäivytys, s
  const MASTER = 0.9;
  const MUSIC_LVL = 3.6;       // musiikkiväylän perustaso (kerrotaan vol²:lla)
  const SFX_LVL = 0.07;        // hyvin hillitty efektitaso musiikkiin nähden
  const FORGE_DUCK = 0.85;     // takomisessa musiikki -15 %

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const num = (v, d) => ((typeof v === 'number' && isFinite(v)) ? v : d);
  const rnd = (a, b) => a + Math.random() * (b - a);
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const nowMs = () => ((window.performance && performance.now) ? performance.now() : Date.now());

  // ---------------------------------------------------------------------------
  // Asetukset
  // ---------------------------------------------------------------------------
  const settings = { music: 0.65, sfx: 0.5, muted: false };
  try {
    const raw = window.localStorage && localStorage.getItem(KEY);
    if (raw) {
      const o = JSON.parse(raw);
      if (o && typeof o === 'object') {
        settings.music = clamp(num(+o.music, settings.music), 0, 1);
        settings.sfx = clamp(num(+o.sfx, settings.sfx), 0, 1);
        settings.muted = !!o.muted;
      }
    }
  } catch (e) { /* oletukset */ }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) { /* ei tallennusta */ }
  }

  // ---------------------------------------------------------------------------
  // Tila
  // ---------------------------------------------------------------------------
  let ac = null, failed = false, unlockAt = -1e9;
  let master = null, musicBus = null, sfxBus = null;
  let noiseBuf = null, brownBuf = null;
  const W = {};                         // PeriodicWavet
  let timer = 0;
  let duck = 1;
  let lastAuto;                         // viimeisin automaattisesti valittu kappale
  let autoMode = true;                  // automaattinen kappalevalinta (false = käsin valittu)
  let lastCtx = null;                   // viimeisin musiikkikonteksti (poolin kiertoon)
  let lastDay = -1;                     // päivän vaihtumisen seuranta
  const poolIdx = Object.create(null);  // nykyinen indeksi per soittolista
  const poolSeen = Object.create(null); // onko soittolistassa jo käyty
  const sfxVoices = [];
  let noteCount = 0;
  const lastPlay = Object.create(null);
  const loops = Object.create(null);
  const loopWant = Object.create(null);
  const insts = [];                     // soivat kappaleinstanssit (nykyinen + häivytettävät)
  let curInst = null;
  const prepCache = new WeakMap();
  let lastCrackT = 0;
  let wasAudible = true;                // musiikki kuuluvissa edellisellä tikillä (ks. resumeHeld)

  // ---------------------------------------------------------------------------
  // AudioParam-apurit
  // ---------------------------------------------------------------------------
  function holdAt(p, t) {
    if (p.cancelAndHoldAtTime) {
      try { p.cancelAndHoldAtTime(t); return; } catch (e) { /* fallback */ }
    }
    const v = p.value;
    p.cancelScheduledValues(t);
    p.setValueAtTime(v, t);
  }
  function setParam(p, v, tau) {
    if (!ac) return;
    const now = ac.currentTime;
    holdAt(p, now);
    p.setTargetAtTime(v, now, tau);
  }
  // nopea hyökkäys + eksponentiaalinen vaimeneminen; palauttaa ajan jolloin ääni on hiljaa
  function envAD(p, t, peak, a, tau) {
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(peak, t + a);
    p.setTargetAtTime(0, t + a, tau);
    return t + a + tau * 6.5;
  }
  // hyökkäys -> vaimeneminen sustainiin -> vapautus hetkellä t+gate
  function envASR(p, t, peak, a, dTau, sus, gate, rTau) {
    if (gate < a + 0.01) gate = a + 0.01;
    p.setValueAtTime(0, t);
    p.linearRampToValueAtTime(peak, t + a);
    p.setTargetAtTime(peak * sus, t + a, dTau);
    p.setTargetAtTime(0, t + gate, rTau);
    return t + gate + rTau * 6.5;
  }
  // useita iskuja samaan soivaan ääneen (kello, kolahdus+pomppu); list = [[aika, huippu], ...]
  function strikes(p, list, a, tau) {
    let lastT = -1, lastV = 0;
    for (let i = 0; i < list.length; i++) {
      const t = list[i][0], pk = list[i][1];
      const cur = lastT < 0 ? 0 : lastV * Math.exp(-(t - lastT) / tau);
      const top = Math.max(pk, cur);
      p.setValueAtTime(cur, t);
      p.linearRampToValueAtTime(top, t + a);
      p.setTargetAtTime(0, t + a, tau);
      lastT = t + a; lastV = top;
    }
    return lastT + tau * 6.5;
  }

  // ---------------------------------------------------------------------------
  // Äänet (voice): kaikki solmut kirjataan, ja kun viimeinen lähde päättyy,
  // kaikki irrotetaan (stop + disconnect onended).
  // ---------------------------------------------------------------------------
  function mkVoice(dest, vol) {
    const v = { out: null, nodes: [], srcs: [], live: 0, done: false, end: 0, onDone: null };
    v.out = ac.createGain();
    v.out.gain.value = vol;
    v.out.connect(dest);
    v.nodes.push(v.out);
    return v;
  }
  function vFinish(v) {
    if (v.done) return;
    v.done = true;
    for (let i = 0; i < v.nodes.length; i++) { try { v.nodes[i].disconnect(); } catch (e) { /* */ } }
    v.nodes.length = 0;
    v.srcs.length = 0;
    if (v.onDone) { try { v.onDone(v); } catch (e) { /* */ } }
  }
  function vAbort(v) {
    if (v.done) return;
    const now = ac.currentTime;
    for (let i = 0; i < v.srcs.length; i++) { try { v.srcs[i].stop(now); } catch (e) { /* */ } }
    vFinish(v);
  }
  // pehmeä pikasammutus (äänen varastus / kappaleen hylkäys)
  function vKill(v) {
    if (v.done) return;
    const now = ac.currentTime;
    try { holdAt(v.out.gain, now); v.out.gain.setTargetAtTime(0, now, 0.012); } catch (e) { /* */ }
    for (let i = 0; i < v.srcs.length; i++) { try { v.srcs[i].stop(now + 0.08); } catch (e) { /* */ } }
    setTimeout(() => vFinish(v), 160);
  }
  function src(v, s, t0, t1, off) {
    v.nodes.push(s);
    v.srcs.push(s);
    v.live++;
    if (t1 > v.end) v.end = t1;
    s.onended = () => { v.live--; if (v.live <= 0) vFinish(v); };
    if (off) s.start(t0, off); else s.start(t0);
    if (t1 !== Infinity) s.stop(t1);
    return s;
  }
  function gain(v, val) {
    const g = ac.createGain();
    g.gain.value = val;
    v.nodes.push(g);
    return g;
  }
  function filt(v, type, f, q) {
    const b = ac.createBiquadFilter();
    b.type = type;
    b.frequency.value = f;
    if (q != null) b.Q.value = q;
    v.nodes.push(b);
    return b;
  }
  function osc(v, type, f, t0, t1) {
    const o = ac.createOscillator();
    if (typeof type === 'string') o.type = type;
    else if (type) o.setPeriodicWave(type);
    else o.type = 'triangle';
    o.frequency.value = f;
    return src(v, o, t0, t1);
  }
  function noise(v, t0, t1, buf) {
    const s = ac.createBufferSource();
    s.buffer = buf || noiseBuf;
    s.loop = true;
    return src(v, s, t0, t1, Math.random() * (s.buffer.duration - 0.05));
  }
  function mix(v, node, level, dest) {
    const g = gain(v, level);
    node.connect(g);
    g.connect(dest);
    return g;
  }
  // suodatettu kohinaisku
  function nperc(v, dest, t, type, f, q, peak, a, tau, buf) {
    const g = gain(v, 0);
    const end = envAD(g.gain, t, peak, a, tau);
    const fl = filt(v, type, f, q);
    const s = noise(v, t, end, buf);
    s.connect(fl); fl.connect(g); g.connect(dest);
    return fl;
  }
  // oskillaattori-isku valinnaisella sävelliukumalla
  function operc(v, dest, t, type, f0, f1, glide, peak, a, tau) {
    const g = gain(v, 0);
    const end = envAD(g.gain, t, peak, a, tau);
    const o = osc(v, type, f0, t, end);
    if (f1 && f1 !== f0) {
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f1, t + glide);
    }
    o.connect(g); g.connect(dest);
    return o;
  }
  // inharmoniset osasävelet (metalli, kello); st = valinnaiset uusintaiskut [[aika, suhteellinen]]
  function partials(v, dest, t, f0, ratios, amps, taus, peak, st) {
    for (let i = 0; i < ratios.length; i++) {
      const f = f0 * ratios[i];
      if (f > 16000 || f < 20) continue;
      const g = gain(v, 0);
      g.connect(dest);
      const end = st
        ? strikes(g.gain, st.map((s) => [s[0], s[1] * peak * amps[i]]), 0.0015, taus[i])
        : envAD(g.gain, t, peak * amps[i], 0.0015, taus[i]);
      osc(v, 'sine', f, t, end).connect(g);
    }
  }
  function vibrato(v, oscs, t, end, rate, depth, delay) {
    const l = osc(v, 'sine', rate * rnd(0.95, 1.05), t, end);
    const d = gain(v, 0);
    l.connect(d);
    for (let i = 0; i < oscs.length; i++) d.connect(oscs[i].frequency);
    d.gain.setValueAtTime(0, t);
    d.gain.setValueAtTime(0, t + delay);
    d.gain.linearRampToValueAtTime(depth, t + delay + 0.3);
  }

  // ---------------------------------------------------------------------------
  // Soittimet: fn(v, dest, t, taajuus, kesto_s, voimakkuus)
  // ---------------------------------------------------------------------------
  function instLute(v, dest, t, f, dur, amp) {
    const tau = clamp(0.42 * Math.sqrt(196 / f), 0.14, 0.6);
    const rel = t + Math.min(Math.max(dur, 0.08) + 0.1, tau * 5);
    const g = gain(v, 0);
    g.connect(dest);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.003);
    g.gain.setTargetAtTime(0, t + 0.003, tau);
    g.gain.setTargetAtTime(0, rel, 0.06);
    const end = rel + 0.06 * 6.5;
    const f0 = Math.min(f * 7, 6500);
    const lp = filt(v, 'lowpass', f0, 1.3);
    lp.frequency.setValueAtTime(f0, t);
    lp.frequency.setTargetAtTime(Math.max(f * 1.8, 500), t + 0.004, 0.09);
    lp.connect(g);
    mix(v, osc(v, 'triangle', f, t, end), 0.55, lp);
    const o2 = osc(v, 'triangle', f, t, end);
    o2.detune.value = 7;                       // kaksoiskieli
    mix(v, o2, 0.35, lp);
    mix(v, osc(v, W.p25, f, t, end), 0.22, lp);
  }

  function instHarp(v, dest, t, f, dur, amp) {
    const tau = clamp(0.8 * Math.pow(262 / f, 0.35), 0.35, 1.4);
    const rel = t + Math.min(Math.max(dur + 0.35, 0.5), tau * 5);
    const g = gain(v, 0);
    g.connect(dest);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.002);
    g.gain.setTargetAtTime(0, t + 0.002, tau);
    g.gain.setTargetAtTime(0, rel, 0.12);
    const end = rel + 0.12 * 6.5;
    const f0 = Math.min(f * 9, 8000);
    const lp = filt(v, 'lowpass', f0, 0.8);
    lp.frequency.setValueAtTime(f0, t);
    lp.frequency.setTargetAtTime(Math.max(f * 3, 900), t + 0.003, 0.25);
    lp.connect(g);
    mix(v, osc(v, 'sine', f, t, end), 0.6, lp);
    mix(v, osc(v, 'triangle', f, t, end), 0.45, lp);
    mix(v, osc(v, 'sine', f * 2, t, end), 0.12, lp);
  }

  function instFlute(v, dest, t, f, dur, amp) {
    const gate = Math.max(dur - 0.03, 0.09);
    const g = gain(v, 0);
    g.connect(dest);
    const end = envASR(g.gain, t, amp, 0.07, 0.25, 0.8, gate, 0.07);
    const lp = filt(v, 'lowpass', Math.min(f * 4, 7000), 0.5);
    lp.connect(g);
    const o1 = osc(v, 'sine', f, t, end);
    const o2 = osc(v, 'triangle', f, t, end);
    mix(v, o1, 0.8, lp);
    mix(v, o2, 0.22, lp);
    if (gate > 0.3) vibrato(v, [o1, o2], t, end, 5.2, f * 0.006, 0.22);
    // henkäys: kohina sävelen ympäriltä, korostuu hyökkäyksessä
    const ng = gain(v, 0);
    envASR(ng.gain, t, amp * 0.12, 0.015, 0.05, 0.2, gate, 0.05);
    const bp = filt(v, 'bandpass', Math.min(f * 2, 9000), 1.5);
    noise(v, t, end).connect(bp);
    bp.connect(ng); ng.connect(dest);
  }

  function instRecorder(v, dest, t, f, dur, amp) {
    const gate = Math.max(dur - 0.025, 0.08);
    const g = gain(v, 0);
    g.connect(dest);
    const end = envASR(g.gain, t, amp, 0.03, 0.2, 0.82, gate, 0.05);
    const lp = filt(v, 'lowpass', Math.min(f * 2.6, 6000), 0.6);
    lp.connect(g);
    const o1 = osc(v, W.p25, f, t, end);
    const o2 = osc(v, 'sine', f, t, end);
    mix(v, o1, 0.45, lp);
    mix(v, o2, 0.55, lp);
    if (gate > 0.28) vibrato(v, [o1, o2], t, end, 4.7, f * 0.004, 0.25);
    // "chiff" – lyhyt kohinasuhahdus alussa
    nperc(v, dest, t, 'bandpass', Math.min(f * 3, 10000), 2, amp * 0.3, 0.004, 0.02);
  }

  function instBass(v, dest, t, f, dur, amp) {
    const gate = Math.max(dur * 0.9, 0.08);
    const g = gain(v, 0);
    g.connect(dest);
    const end = envASR(g.gain, t, amp, 0.006, 0.22, 0.55, gate, 0.06);
    const lp = filt(v, 'lowpass', Math.min(f * 5, 1200), 0.7);
    lp.connect(g);
    mix(v, osc(v, 'triangle', f, t, end), 1.0, lp);
    mix(v, osc(v, W.p50, f, t, end), 0.18, lp);
  }

  function instDrone(v, dest, t, f, dur, amp) {
    const gate = Math.max(dur, 0.3);
    const g = gain(v, 0);
    g.connect(dest);
    const end = envASR(g.gain, t, amp, 0.35, 0.5, 1, gate, 0.45);
    const cut = Math.min(f * 3, 1500);
    const lp = filt(v, 'lowpass', cut, 0.9);
    lp.connect(g);
    const s1 = osc(v, 'sawtooth', f, t, end); s1.detune.value = -6;
    const s2 = osc(v, 'sawtooth', f, t, end); s2.detune.value = 6;
    mix(v, s1, 0.4, lp);
    mix(v, s2, 0.4, lp);
    mix(v, osc(v, 'triangle', f / 2, t, end), 0.35, lp);
    if (gate > 2) {                             // hidas sävyn liike (kampiliira)
      const l = osc(v, 'sine', rnd(0.11, 0.16), t, end);
      mix(v, l, cut * 0.25, lp.frequency);
    }
  }

  function instBell(v, dest, t, f, dur, amp) {
    const tau = clamp(0.9 * Math.pow(523 / f, 0.3), 0.4, 1.6);
    const rel = t + Math.min(Math.max(dur, 0.5) + tau, tau * 5);
    const g = gain(v, 0);
    g.connect(dest);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp, t + 0.002);
    g.gain.setTargetAtTime(0, t + 0.002, tau);
    g.gain.setTargetAtTime(0, rel, 0.3);
    const end = rel + 0.3 * 6.5;
    const lp = filt(v, 'lowpass', 7000, 0.5);
    lp.connect(g);
    const car = osc(v, 'sine', f, t, end);
    const mod = osc(v, 'sine', f * 3.5, t, end);
    const mg = gain(v, 0);
    mg.gain.setValueAtTime(f * 2.2, t);
    mg.gain.setTargetAtTime(f * 0.2, t, tau * 0.4);
    mod.connect(mg); mg.connect(car.frequency);
    mix(v, car, 0.85, lp);
    mix(v, osc(v, 'sine', f * 2, t, end), 0.12, lp);
  }

  const DRUM_NUM = { 35: 'kick', 36: 'kick', 37: 'snare', 38: 'snare', 39: 'tamb', 40: 'snare',
    41: 'tom', 43: 'tom', 45: 'tom', 47: 'tom', 48: 'tom', 50: 'tom', 42: 'hat', 44: 'hat',
    46: 'hat', 54: 'tamb' };
  function instDrum(v, dest, t, kind, amp) {
    if (typeof kind === 'number') kind = DRUM_NUM[Math.round(kind)] || 'tom';
    switch (kind) {
      case 'kick':
        operc(v, dest, t, 'sine', 120, 48, 0.12, amp * 0.9, 0.002, 0.09);
        nperc(v, dest, t, 'lowpass', 1500, 0.7, amp * 0.15, 0.001, 0.006);
        break;
      case 'tom':
        operc(v, dest, t, 'triangle', 160, 100, 0.18, amp * 0.8, 0.002, 0.12);
        nperc(v, dest, t, 'bandpass', 500, 1, amp * 0.25, 0.001, 0.025);
        break;
      case 'snare':
        nperc(v, dest, t, 'bandpass', 2000, 0.6, amp * 0.5, 0.001, 0.055);
        operc(v, dest, t, 'triangle', 200, 165, 0.04, amp * 0.35, 0.001, 0.045);
        break;
      case 'tamb': {
        const g = gain(v, 0);
        const end = strikes(g.gain, [[t, amp * 0.3], [t + 0.012, amp * 0.22], [t + 0.03, amp * 0.15]], 0.001, 0.035);
        const hp = filt(v, 'highpass', 6000, 0.7);
        const lp = filt(v, 'lowpass', 11000, 0.5);
        noise(v, t, end).connect(hp);
        hp.connect(lp); lp.connect(g); g.connect(dest);
        operc(v, dest, t, 'triangle', 330, 0, 0, amp * 0.12, 0.001, 0.015);
        break;
      }
      case 'hat':
        nperc(v, dest, t, 'highpass', 7500, 0.7, amp * 0.22, 0.001, 0.022);
        break;
      default:
        break;
    }
  }

  // lvl = soittimen perustaso; xd/xt = saman sävelen uusinnassa edellisen häivytyksen viive/aikavakio
  // sus = pitkä soiva ääni, joka käynnistetään uudelleen kesken nuotin (mykistyksen/hypyn jälkeen)
  const INST = {
    lute: { fn: instLute, lvl: 0.34, xd: 0, xt: 0.03 },
    harp: { fn: instHarp, lvl: 0.3, xd: 0, xt: 0.04 },
    flute: { fn: instFlute, lvl: 0.26, xd: 0, xt: 0.03 },
    recorder: { fn: instRecorder, lvl: 0.22, xd: 0, xt: 0.03 },
    bass: { fn: instBass, lvl: 0.4, xd: 0, xt: 0.025 },
    drone: { fn: instDrone, lvl: 0.2, xd: 0.15, xt: 0.12, sus: true },
    bell: { fn: instBell, lvl: 0.16, xd: 0, xt: 0.05 },
  };
  const DRUM_LVL = 0.55;

  // ---------------------------------------------------------------------------
  // Ääniefektit: fn(v, t, pitch) – v.out on efektin oma gain (vol) -> efektiväylä
  // ---------------------------------------------------------------------------
  function metalClink(v, dest, t, f, pk) {
    partials(v, dest, t, f, [1, 2.32, 3.86, 5.6], [1, 0.45, 0.3, 0.12], [0.2, 0.1, 0.06, 0.035], pk);
    nperc(v, dest, t, 'highpass', 5000, 0.7, pk * 0.35, 0.0005, 0.003);
  }
  // "mumina": sahalaine formanttisuodattimien läpi, tavuittain sävelkulku
  function mumble(v, t, syl, f1s, f2s, growl, level) {
    const lastS = syl[syl.length - 1];
    const end = t + lastS[0] + lastS[1] + 0.05;
    const o = osc(v, 'sawtooth', syl[0][2], t, end);
    const amp = gain(v, 0);
    o.connect(amp);
    const b1 = filt(v, 'bandpass', f1s[0], 4);
    const b2 = filt(v, 'bandpass', f2s[0], 6);
    const lp = filt(v, 'lowpass', 2600, 0.5);
    amp.connect(b1); amp.connect(b2);
    mix(v, b1, 1.0, lp);
    mix(v, b2, 0.45, lp);
    lp.connect(v.out);
    for (let i = 0; i < syl.length; i++) {
      const s = syl[i], ts = t + s[0], d = Math.max(s[1], 0.07);
      o.frequency.setValueAtTime(s[2], ts);
      o.frequency.exponentialRampToValueAtTime(s[3], ts + d);
      amp.gain.setValueAtTime(0, ts);
      amp.gain.linearRampToValueAtTime(level, ts + 0.025);
      amp.gain.linearRampToValueAtTime(level * 0.7, ts + d - 0.03);
      amp.gain.linearRampToValueAtTime(0, ts + d);
      b1.frequency.setValueAtTime(f1s[i % f1s.length], ts);
      b2.frequency.setValueAtTime(f2s[i % f2s.length], ts);
    }
    if (growl) {
      const l = osc(v, 'sine', 28, t, end);
      mix(v, l, syl[0][2] * 0.04, o.frequency);
    }
  }

  const SFX = {
    hammer(v, t, p) {
      p *= rnd(0.97, 1.03);
      const out = v.out;
      const lp = filt(v, 'lowpass', 7000, 0.5);
      lp.connect(out);
      nperc(v, out, t, 'bandpass', 3200 * p, 0.8, 0.4, 0.001, 0.016);
      nperc(v, out, t, 'lowpass', 600, 0.7, 0.35, 0.001, 0.03);
      operc(v, out, t, 'sine', 130 * p, 70 * p, 0.06, 0.32, 0.002, 0.045);
      partials(v, lp, t, 840 * p, [1, 1.004, 2.76, 5.4, 8.93],
        [0.3, 0.12, 0.16, 0.09, 0.04], [0.38, 0.36, 0.22, 0.11, 0.06], 1);
    },
    hammerPerfect(v, t, p) {
      p *= rnd(0.985, 1.015);
      const out = v.out;
      const lp = filt(v, 'lowpass', 9000, 0.5);
      lp.connect(out);
      nperc(v, out, t, 'bandpass', 4500 * p, 0.9, 0.36, 0.001, 0.012);
      nperc(v, out, t, 'lowpass', 700, 0.7, 0.3, 0.001, 0.025);
      operc(v, out, t, 'sine', 140 * p, 75 * p, 0.06, 0.3, 0.002, 0.045);
      partials(v, lp, t, 1040 * p, [1, 1.003, 2.0, 2.76, 3.0, 4.1, 5.4],
        [0.34, 0.14, 0.16, 0.18, 0.05, 0.08, 0.06], [0.75, 0.7, 0.5, 0.32, 0.35, 0.18, 0.12], 1);
    },
    hammerMiss(v, t, p) {
      p *= rnd(0.95, 1.05);
      const out = v.out;
      operc(v, out, t, 'sine', 150 * p, 60 * p, 0.08, 0.45, 0.002, 0.06);
      nperc(v, out, t, 'lowpass', 900 * p, 0.7, 0.35, 0.001, 0.035);
      nperc(v, out, t, 'bandpass', 300 * p, 1.5, 0.2, 0.001, 0.05);
    },
    clang(v, t, p) {
      p *= rnd(0.96, 1.04);
      const out = v.out;
      const lp = filt(v, 'lowpass', 6500, 0.5);
      lp.connect(out);
      const t2 = t + 0.085;
      nperc(v, out, t, 'bandpass', 1800 * p, 0.8, 0.45, 0.001, 0.022);
      nperc(v, out, t2, 'bandpass', 2100 * p, 0.8, 0.18, 0.001, 0.018);
      operc(v, out, t, 'sine', 110 * p, 60 * p, 0.05, 0.25, 0.002, 0.05);
      partials(v, lp, t, 310 * p, [1, 1.003, 1.47, 2.09, 2.56, 3.37, 4.53],
        [0.24, 0.1, 0.2, 0.17, 0.13, 0.09, 0.06], [0.6, 0.58, 0.5, 0.42, 0.32, 0.22, 0.14], 1,
        [[t, 1], [t2, 0.4]]);
    },
    click(v, t, p) {
      const out = v.out;
      nperc(v, out, t, 'bandpass', 2300 * p, 2.5, 0.3, 0.0008, 0.006);
      operc(v, out, t, 'sine', 1050 * p, 650 * p, 0.02, 0.12, 0.001, 0.01);
      operc(v, out, t, 'triangle', 380 * p, 300 * p, 0.03, 0.1, 0.001, 0.012);
    },
    whoosh(v, t, p) {
      const g = gain(v, 0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.5, t + 0.12);
      g.gain.setTargetAtTime(0, t + 0.13, 0.06);
      const end = t + 0.13 + 0.06 * 6.5;
      const bp = filt(v, 'bandpass', 350 * p, 1.3);
      bp.frequency.setValueAtTime(350 * p, t);
      bp.frequency.exponentialRampToValueAtTime(1600 * p, t + 0.14);
      bp.frequency.exponentialRampToValueAtTime(500 * p, t + 0.3);
      noise(v, t, end).connect(bp);
      bp.connect(g); g.connect(v.out);
    },
    error(v, t, p) {
      const lp = filt(v, 'lowpass', 700, 0.7);
      lp.connect(v.out);
      const notes = [[0, 196], [0.12, 147]];
      for (let i = 0; i < notes.length; i++) {
        const t0 = t + notes[i][0], f = notes[i][1] * p;
        const g = gain(v, 0);
        g.connect(lp);
        const end = envASR(g.gain, t0, 0.28, 0.008, 0.05, 0.7, 0.09, 0.03);
        mix(v, osc(v, W.p50, f, t0, end), 0.7, g);
        mix(v, osc(v, 'triangle', f / 2, t0, end), 0.6, g);
      }
      operc(v, v.out, t, 'sine', 110 * p, 70 * p, 0.05, 0.15, 0.002, 0.03);
    },
    pickup(v, t, p) {
      p *= rnd(0.98, 1.02);
      const lp = filt(v, 'lowpass', 4000, 0.5);
      lp.connect(v.out);
      operc(v, lp, t, 'triangle', 520 * p, 880 * p, 0.05, 0.3, 0.003, 0.06);
      operc(v, lp, t, 'sine', 1560 * p, 1760 * p, 0.05, 0.07, 0.002, 0.04);
      nperc(v, v.out, t, 'bandpass', 3000 * p, 1.2, 0.1, 0.001, 0.006);
    },
    upgrade(v, t, p) {
      const notes = [72, 76, 79, 84];
      for (let i = 0; i < notes.length; i++) {
        const last = i === notes.length - 1;
        instHarp(v, v.out, t + i * 0.075, mtof(notes[i]) * p, last ? 0.9 : 0.3, last ? 0.26 : 0.22);
      }
      instBell(v, v.out, t + 0.3, mtof(88) * p, 0.6, 0.06);
    },
    angry(v, t, p) {
      const k = p * rnd(0.85, 1.2);
      mumble(v, t, [[0, 0.13, 150 * k, 175 * k], [0.17, 0.12, 165 * k, 140 * k], [0.33, 0.24, 150 * k, 100 * k]],
        [450, 520, 400], [850, 1000, 750], true, 1.3);
    },
    happy(v, t, p) {
      const k = p * rnd(0.85, 1.2);
      mumble(v, t, [[0, 0.09, 220 * k, 255 * k], [0.12, 0.09, 250 * k, 290 * k], [0.24, 0.2, 280 * k, 360 * k]],
        [700, 550, 650], [1200, 1800, 1500], false, 1.2);
    },
    sizzle(v, t, p) {
      const out = v.out;
      const end = t + 1.6;
      const g = gain(v, 0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.32, t + 0.02);
      g.gain.setTargetAtTime(0.14, t + 0.02, 0.12);
      g.gain.setTargetAtTime(0, t + 0.4, 0.2);
      g.connect(out);
      const s = noise(v, t, end);
      const hp = filt(v, 'highpass', 2200 * p, 0.7);
      const lp = filt(v, 'lowpass', 9500, 0.5);
      s.connect(hp); hp.connect(lp); lp.connect(g);
      const bp = filt(v, 'bandpass', 5200 * p, 0.8);
      bp.frequency.setValueAtTime(5200 * p, t);
      bp.frequency.exponentialRampToValueAtTime(2800 * p, t + 1.2);
      s.connect(bp);
      mix(v, bp, 0.6, g);
      for (let i = 0; i < 7; i++) {             // kuplien poksahdukset
        const r = rnd(0.03, 0.9);
        nperc(v, out, t + r, 'bandpass', rnd(2500, 6500) * p, 2, 0.15 * (1 - r), 0.001, rnd(0.003, 0.008));
      }
    },
    coin(v, t, p) {
      p *= rnd(0.98, 1.02);
      metalClink(v, v.out, t, 1760 * p, 0.22);
      metalClink(v, v.out, t + 0.075, 2340 * p, 0.2);
    },
    crack(v, t, p) {
      const out = v.out;
      nperc(v, out, t, 'highpass', 1600, 0.7, 0.75, 0.0005, 0.012);
      for (let i = 0; i < 5; i++) {
        nperc(v, out, t + 0.015 + rnd(0, 0.14), 'bandpass', rnd(2200, 5200), 1.5, rnd(0.15, 0.4), 0.0005, 0.006);
      }
      operc(v, out, t, 'sine', 95 * p, 45 * p, 0.1, 0.45, 0.002, 0.07);
      partials(v, out, t, 520 * p, [1, 1.065, 2.38, 2.52], [0.18, 0.16, 0.08, 0.07], [0.35, 0.3, 0.15, 0.12], 1);
    },
    bell(v, t, p) {                               // ovikello: pieni kello, kolme iskua
      p *= rnd(0.99, 1.01);
      const st = [[t, 1], [t + 0.14, 0.7], [t + 0.32, 0.45]];
      partials(v, v.out, t, 1180 * p, [1, 1.0035, 2.0, 2.76, 3.9, 5.4],
        [0.22, 0.14, 0.1, 0.1, 0.05, 0.03], [0.8, 0.75, 0.55, 0.4, 0.22, 0.14], 1, st);
      for (let i = 0; i < st.length; i++) {
        nperc(v, v.out, st[i][0], 'highpass', 4000, 0.7, 0.05 * st[i][1], 0.0005, 0.004);
      }
    },
    dayEnd(v, t, p) {                             // lyhyt kadenssi: IV – V – I (D)
      const chords = [
        [0, [55, 59, 62, 67], instLute, 0.5, 0.15],
        [0.42, [57, 61, 64, 69], instLute, 0.5, 0.15],
        [0.9, [50, 57, 62, 66, 74], instHarp, 1.8, 0.16],
      ];
      for (let c = 0; c < chords.length; c++) {
        const ch = chords[c];
        for (let i = 0; i < ch[1].length; i++) {
          ch[2](v, v.out, t + ch[0] + i * 0.03, mtof(ch[1][i]) * p, ch[3], ch[4]);
        }
      }
      instBell(v, v.out, t + 1.05, mtof(86) * p, 0.8, 0.05);
    },
    bellows(v, t, p) {                            // yksi puhallus
      const g = gain(v, 0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.55, t + 0.18);
      g.gain.setTargetAtTime(0, t + 0.2, 0.12);
      g.connect(v.out);
      const end = t + 0.2 + 0.12 * 6.5;
      const lp = filt(v, 'lowpass', 250 * p, 0.5);
      lp.frequency.setValueAtTime(250 * p, t);
      lp.frequency.exponentialRampToValueAtTime(900 * p, t + 0.2);
      lp.frequency.exponentialRampToValueAtTime(350 * p, t + 0.6);
      noise(v, t, end).connect(lp);
      lp.connect(g);
      const lp2 = filt(v, 'lowpass', 200, 0.5);
      noise(v, t, end, brownBuf).connect(lp2);
      mix(v, lp2, 0.4, g);
    },
    grind(v, t, p) {                              // lyhyt hionta-raapaisu
      const g = gain(v, 0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.35, t + 0.04);
      g.gain.setTargetAtTime(0, t + 0.3, 0.06);
      g.connect(v.out);
      const end = t + 0.3 + 0.06 * 6.5;
      const bp = filt(v, 'bandpass', 2600 * p, 2);
      const am = gain(v, 0.6);
      noise(v, t, end).connect(bp);
      bp.connect(am); am.connect(g);
      mix(v, osc(v, 'sine', 14, t, end), 0.4, am.gain);
    },
    door(v, t, p) {                               // matala puinen narahdus + pehmeä tömähdys
      const out = v.out;
      const g = gain(v, 0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(1.2, t + 0.08);
      g.gain.setTargetAtTime(0.75, t + 0.08, 0.1);
      g.gain.setTargetAtTime(0, t + 0.42, 0.05);
      const end = t + 0.42 + 0.05 * 6.5;
      const o = osc(v, 'sawtooth', 58 * p, t, end);
      o.frequency.setValueAtTime(58 * p, t);
      o.frequency.linearRampToValueAtTime(74 * p, t + 0.25);
      o.frequency.linearRampToValueAtTime(64 * p, t + 0.5);
      mix(v, osc(v, 'sine', 9, t, end), 6 * p, o.frequency);   // tahmea nyky
      const b1 = filt(v, 'bandpass', 420, 5);
      const b2 = filt(v, 'bandpass', 900, 7);
      const lp = filt(v, 'lowpass', 1600, 0.5);
      o.connect(b1); o.connect(b2);
      mix(v, b1, 1, lp);
      mix(v, b2, 0.5, lp);
      lp.connect(g); g.connect(out);
      operc(v, out, t + 0.48, 'sine', 95 * p, 60 * p, 0.06, 0.22, 0.002, 0.05);
      nperc(v, out, t + 0.48, 'lowpass', 500, 0.7, 0.12, 0.001, 0.02);
    },
    scroll(v, t, p) {                             // pehmeä pergamentin kahina
      const g = gain(v, 0);
      const st = [[t, 0.18], [t + rnd(0.04, 0.06), 0.26], [t + rnd(0.1, 0.12), 0.14],
        [t + rnd(0.15, 0.17), 0.22], [t + rnd(0.23, 0.25), 0.12]];
      const end = strikes(g.gain, st, 0.006, 0.03);
      const hp = filt(v, 'highpass', 1200, 0.7);
      const bp = filt(v, 'bandpass', 3400 * p, 0.8);
      noise(v, t, end).connect(hp);
      hp.connect(bp); bp.connect(g); g.connect(v.out);
      nperc(v, v.out, t + 0.2, 'lowpass', 900, 0.7, 0.08, 0.004, 0.05);
    },
    buy(v, t, p) {                                // hillitty kukkaron kahahdus (soi coinin kanssa)
      const g = gain(v, 0);
      const end = strikes(g.gain, [[t, 0.16], [t + 0.06, 0.2], [t + 0.13, 0.1]], 0.008, 0.035);
      const bp = filt(v, 'bandpass', 1800 * p, 0.7);
      const lp = filt(v, 'lowpass', 4000, 0.5);
      noise(v, t, end).connect(bp);
      bp.connect(lp); lp.connect(g); g.connect(v.out);
      const muff = filt(v, 'lowpass', 2500, 0.5);
      muff.connect(v.out);
      partials(v, muff, t + 0.07, 1500 * p, [1, 2.32], [0.06, 0.025], [0.08, 0.04], 1);
    },
    rivet(v, t, p) {
      p *= rnd(0.97, 1.03);
      nperc(v, v.out, t, 'bandpass', 3500 * p, 1, 0.3, 0.0008, 0.008);
      operc(v, v.out, t, 'sine', 170 * p, 90 * p, 0.04, 0.2, 0.001, 0.03);
      partials(v, v.out, t, 1450 * p, [1, 2.76, 5.4], [0.18, 0.1, 0.04], [0.14, 0.08, 0.04], 1);
    },
    engrave(v, t, p) {                            // kaiverruksen raapaisu
      const g = gain(v, 0);
      const st = [];
      for (let i = 0; i < 6; i++) st.push([t + i * 0.05 + rnd(0, 0.012), rnd(0.2, 0.3)]);
      const end = strikes(g.gain, st, 0.01, 0.02);
      const bp = filt(v, 'bandpass', 4200 * p, 5);
      bp.frequency.setValueAtTime(4200 * p, t);
      for (let i = 1; i <= 8; i++) bp.frequency.linearRampToValueAtTime(rnd(3500, 5200) * p, t + i * 0.04);
      noise(v, t, end).connect(bp);
      bp.connect(g); g.connect(v.out);
    },
    weld(v, t, p) {                               // sihinä + ritinä
      const out = v.out;
      const g = gain(v, 0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.22, t + 0.03);
      g.gain.setTargetAtTime(0, t + 0.25, 0.12);
      const end = t + 0.25 + 0.12 * 6.5;
      const hp = filt(v, 'highpass', 1800 * p, 0.7);
      const lp = filt(v, 'lowpass', 8000, 0.5);
      noise(v, t, end).connect(hp);
      hp.connect(lp); lp.connect(g); g.connect(out);
      for (let i = 0; i < 10; i++) {
        nperc(v, out, t + rnd(0, 0.6), 'bandpass', rnd(1500, 5000) * p, 1.2, rnd(0.12, 0.3), 0.0005, rnd(0.003, 0.009));
      }
      operc(v, out, t, 'sine', 100 * p, 0, 0, 0.08, 0.02, 0.15);
    },
    flux(v, t, p) {                               // jauheen ripottelu
      const g = gain(v, 0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.05);
      g.gain.setTargetAtTime(0, t + 0.06, 0.09);
      const end = t + 0.06 + 0.09 * 6.5;
      const bp = filt(v, 'bandpass', 6000 * p, 0.8);
      noise(v, t, end).connect(bp);
      bp.connect(g); g.connect(v.out);
      nperc(v, v.out, t, 'highpass', 3500 * p, 0.7, 0.07, 0.02, 0.22);
    },
    fanfare(v, t, p) {                            // 4-sävelinen keskiaikainen torvifanfaari (D4-A4-A4-D5)
      const notes = [[0, 62, 0.14, 0.32], [0.16, 69, 0.14, 0.34], [0.32, 69, 0.10, 0.3], [0.44, 74, 0.65, 0.38]];
      for (let i = 0; i < notes.length; i++) {
        const t0 = t + notes[i][0], f = mtof(notes[i][1]) * p, gate = notes[i][2], pk = notes[i][3];
        const last = i === notes.length - 1;
        const g = gain(v, 0);
        g.connect(v.out);
        const end = envASR(g.gain, t0, pk, 0.022, 0.12, 0.8, gate, last ? 0.26 : 0.06);
        const lp = filt(v, 'lowpass', Math.min(f * 5.2, 5500), 1.4);
        lp.frequency.setValueAtTime(Math.min(f * 1.6, 2200), t0);
        lp.frequency.linearRampToValueAtTime(Math.min(f * 5.2, 5500), t0 + 0.045);
        lp.frequency.setTargetAtTime(Math.min(f * 3.0, 3400), t0 + 0.05, 0.18);
        lp.connect(g);
        const s1 = osc(v, 'sawtooth', f, t0, end); s1.detune.value = -5;
        const s2 = osc(v, W.p25, f, t0, end); s2.detune.value = 5;
        mix(v, s1, 0.55, lp);
        mix(v, s2, 0.45, lp);
        mix(v, osc(v, 'triangle', f / 2, t0, end), 0.25, lp);
      }
      // komea kaiku viimeiselle huippusävelelle
      const et = t + 0.64, ef = mtof(74) * p;
      const eg = gain(v, 0);
      eg.connect(v.out);
      const eEnd = envASR(eg.gain, et, 0.14, 0.04, 0.2, 0.6, 0.45, 0.35);
      const elp = filt(v, 'lowpass', Math.min(ef * 2.4, 2600), 0.7);
      elp.connect(eg);
      mix(v, osc(v, 'sawtooth', ef, et, eEnd), 0.5, elp);
      mix(v, osc(v, 'triangle', ef, et, eEnd), 0.5, elp);
    },
    gemSet(v, t, p) {                             // kirkas kristallimainen kilahdus + harmoninen kimalle
      p *= rnd(0.985, 1.015);
      const out = v.out;
      partials(v, out, t, 1760 * p, [1, 2.0, 3.01, 4.02, 5.4],
        [0.24, 0.15, 0.1, 0.06, 0.03], [0.42, 0.3, 0.2, 0.13, 0.08], 1);
      operc(v, out, t, 'triangle', 1760 * p, 0, 0, 0.16, 0.001, 0.14);
      nperc(v, out, t, 'highpass', 5500, 0.8, 0.14, 0.0005, 0.004);
      const spark = [2637, 3520, 4186];
      for (let i = 0; i < spark.length; i++) {
        operc(v, out, t + 0.03 + i * 0.038, 'sine', spark[i] * p, 0, 0, 0.11 - i * 0.02, 0.0015, 0.16);
      }
    },
    gemCrack(v, t, p) {                           // terävä lasimainen/kristallinen räsähdys + särö
      p *= rnd(0.96, 1.04);
      const out = v.out;
      nperc(v, out, t, 'highpass', 3600, 0.8, 0.68, 0.0005, 0.014);
      for (let i = 0; i < 6; i++) {
        nperc(v, out, t + 0.012 + rnd(0, 0.11), 'bandpass', rnd(4200, 8800), 2.2, rnd(0.14, 0.34), 0.0005, rnd(0.003, 0.007));
      }
      const hp = filt(v, 'highpass', 700, 0.7);
      hp.connect(out);
      operc(v, hp, t, 'sawtooth', 2600 * p, 420 * p, 0.085, 0.24, 0.001, 0.045);
      partials(v, out, t, 1520 * p, [1, 1.13, 2.41, 3.87],
        [0.16, 0.14, 0.09, 0.06], [0.14, 0.12, 0.08, 0.05], 1);
    },
    crownFail(v, t, p) {                          // matala, vakava laskeva vaskikadenssi (D3-C3-Bb2-A2)
      const notes = [[0, 50, 0.28, 0.34], [0.32, 48, 0.28, 0.34], [0.64, 46, 0.30, 0.34], [0.98, 45, 0.82, 0.38]];
      for (let i = 0; i < notes.length; i++) {
        const t0 = t + notes[i][0], f = mtof(notes[i][1]) * p, gate = notes[i][2], pk = notes[i][3];
        const last = i === notes.length - 1;
        const g = gain(v, 0);
        g.connect(v.out);
        const end = envASR(g.gain, t0, pk, 0.035, 0.18, 0.76, gate, last ? 0.32 : 0.07);
        const lp = filt(v, 'lowpass', Math.min(f * 3.4, 1400), 1.1);
        lp.frequency.setValueAtTime(Math.min(f * 1.4, 700), t0);
        lp.frequency.linearRampToValueAtTime(Math.min(f * 3.4, 1400), t0 + 0.06);
        lp.frequency.setTargetAtTime(Math.min(f * 1.6, 800), t0 + 0.08, 0.25);
        lp.connect(g);
        const s1 = osc(v, 'sawtooth', f, t0, end); s1.detune.value = -6;
        const s2 = osc(v, 'sawtooth', f, t0, end); s2.detune.value = 6;
        mix(v, s1, 0.45, lp);
        mix(v, s2, 0.45, lp);
        mix(v, osc(v, 'triangle', f / 2, t0, end), 0.4, lp);
      }
    },
    woodHit(v, t, p) {                            // pehmeä, lämmin puinen kopahdus/kiilalyönti
      p *= rnd(0.96, 1.04);
      const out = v.out;
      nperc(v, out, t, 'lowpass', 720 * p, 0.8, 0.38, 0.001, 0.024);
      nperc(v, out, t, 'bandpass', 420 * p, 1.6, 0.24, 0.001, 0.02);
      operc(v, out, t, 'triangle', 240 * p, 95 * p, 0.045, 0.42, 0.0015, 0.045);
      operc(v, out, t, 'sine', 160 * p, 85 * p, 0.04, 0.2, 0.002, 0.035);
    },
    polishSpark(v, t, p) {                        // kirkas, hienovarainen kiilto-/kimallekilahdus
      p *= rnd(0.99, 1.01);
      const out = v.out;
      const notes = [1760, 2217, 2637, 3520];
      for (let i = 0; i < notes.length; i++) {
        operc(v, out, t + i * 0.042, 'sine', notes[i] * p, 0, 0, 0.12 - i * 0.015, 0.003, 0.18 + i * 0.02);
      }
      operc(v, out, t + 0.08, 'sine', 4186 * p, 0, 0, 0.05, 0.004, 0.22);
    },
    pour(v, t, p) {                               // matala sulan metallin solina + pehmeä kuplinta
      p *= rnd(0.96, 1.04);
      const out = v.out;
      const g = gain(v, 0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.36, t + 0.05);
      g.gain.setTargetAtTime(0.24, t + 0.06, 0.1);
      g.gain.setTargetAtTime(0, t + 0.26, 0.08);
      g.connect(out);
      const end = t + 0.26 + 0.08 * 6.5;
      const lp = filt(v, 'lowpass', 420 * p, 0.8);
      lp.frequency.setValueAtTime(340 * p, t);
      lp.frequency.linearRampToValueAtTime(520 * p, t + 0.14);
      lp.frequency.linearRampToValueAtTime(320 * p, t + 0.34);
      noise(v, t, end, brownBuf).connect(lp);
      lp.connect(g);
      const bp = filt(v, 'bandpass', 640 * p, 1.4);
      noise(v, t, end).connect(bp);
      mix(v, bp, 0.22, g);
      nperc(v, out, t + 0.02, 'bandpass', 1800 * p, 1.2, 0.06, 0.01, 0.05);
      for (let i = 0; i < 3; i++) {               // pehmeä kuplinta
        const bt = t + 0.03 + i * 0.085 + rnd(0, 0.03);
        const bf = rnd(140, 240) * p;
        operc(v, out, bt, 'sine', bf, bf * rnd(1.5, 1.9), 0.038, rnd(0.07, 0.11), 0.004, 0.025);
      }
    },
    moldBreak(v, t, p) {                          // saven kuiva murtuminen ja rapina
      p *= rnd(0.96, 1.04);
      const out = v.out;
      nperc(v, out, t, 'bandpass', 1450 * p, 1.1, 0.56, 0.0008, 0.022);
      nperc(v, out, t, 'lowpass', 650 * p, 0.8, 0.42, 0.001, 0.035);
      operc(v, out, t, 'triangle', 210 * p, 75 * p, 0.05, 0.36, 0.001, 0.04);
      for (let i = 0; i < 5; i++) {               // savimurusten ropina
        nperc(v, out, t + 0.02 + rnd(0, 0.16), 'bandpass', rnd(900, 3200) * p, rnd(1.4, 2.2), rnd(0.11, 0.28), 0.0008, rnd(0.006, 0.016));
      }
    },
    catMeow(v, t, p) {                            // lämmin, ilmeikäs kissan maukaisu ("m-i-a-u")
      const dur = rnd(0.32, 0.44);
      const end = t + dur + 0.03;
      const f0 = rnd(420, 520) * p;
      const fp = Math.pow(p, 0.35);
      const bus = gain(v, 1);
      const oSaw = osc(v, 'sawtooth', f0 * 0.88, t, end);
      const oTri = osc(v, 'triangle', f0 * 0.88, t, end);
      oTri.detune.value = 4;
      const fPeak = f0 * rnd(1.14, 1.22);
      const fEnd = f0 * rnd(0.75, 0.82);
      const oscs = [oSaw, oTri];
      for (let i = 0; i < oscs.length; i++) {
        const fr = oscs[i].frequency;
        fr.setValueAtTime(f0 * 0.88, t);
        fr.exponentialRampToValueAtTime(fPeak, t + dur * 0.36);
        fr.exponentialRampToValueAtTime(f0 * 1.05, t + dur * 0.68);
        fr.exponentialRampToValueAtTime(fEnd, t + dur);
      }
      const vib = osc(v, 'sine', rnd(5.5, 6.8), t, end);
      mix(v, vib, f0 * 0.012, oSaw.frequency);
      mix(v, vib, f0 * 0.012, oTri.frequency);
      mix(v, oSaw, 0.55, bus);
      mix(v, oTri, 0.55, bus);
      const b1 = filt(v, 'bandpass', clamp(450 * fp, 120, 4000), 3.6);
      b1.frequency.setValueAtTime(clamp(450 * fp, 120, 4000), t);
      b1.frequency.exponentialRampToValueAtTime(clamp(540 * fp, 140, 4500), t + dur * 0.18);
      b1.frequency.exponentialRampToValueAtTime(clamp(850 * fp, 180, 5500), t + dur * 0.46);
      b1.frequency.exponentialRampToValueAtTime(clamp(500 * fp, 130, 4200), t + dur);
      const b2 = filt(v, 'bandpass', clamp(1500 * fp, 300, 7000), 4.8);
      b2.frequency.setValueAtTime(clamp(1500 * fp, 300, 7000), t);
      b2.frequency.exponentialRampToValueAtTime(clamp(1920 * fp, 400, 8000), t + dur * 0.22);
      b2.frequency.exponentialRampToValueAtTime(clamp(1520 * fp, 320, 7000), t + dur * 0.56);
      b2.frequency.exponentialRampToValueAtTime(clamp(1240 * fp, 280, 6000), t + dur);
      const lp = filt(v, 'lowpass', clamp(2400 * fp, 900, 3800), 0.6);
      const g = gain(v, 0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.42, t + 0.035);
      g.gain.linearRampToValueAtTime(0.95, t + dur * 0.30);
      g.gain.linearRampToValueAtTime(0.66, t + dur * 0.72);
      g.gain.linearRampToValueAtTime(0, t + dur);
      bus.connect(b1); bus.connect(b2);
      mix(v, b1, 1.0, lp);
      mix(v, b2, 0.5, lp);
      lp.connect(g); g.connect(v.out);
      nperc(v, v.out, t, 'bandpass', clamp(1400 * fp, 400, 4000), 1.6, 0.045, 0.015, 0.028);
    },
    catPurr(v, t, p) {                            // pehmeä, kotoisa kissan kehräys
      const dur = rnd(0.65, 0.85);
      const end = t + dur + 0.03;
      const f0 = rnd(65, 80) * p;
      const fp = Math.pow(p, 0.35);
      const g = gain(v, 0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.46, t + dur * 0.28);
      g.gain.linearRampToValueAtTime(0.42, t + dur * 0.68);
      g.gain.linearRampToValueAtTime(0, t + dur);
      g.connect(v.out);
      const am = gain(v, 0.62);
      am.connect(g);
      mix(v, osc(v, 'sine', rnd(24.5, 27.5), t, end), 0.36, am.gain);
      const lp = filt(v, 'lowpass', clamp(240 * Math.pow(p, 0.5), 120, 600), 0.8);
      lp.connect(am);
      const oTri = osc(v, 'triangle', f0, t, end);
      const oSaw = osc(v, 'sawtooth', f0, t, end);
      oSaw.detune.value = 5;
      const oscs = [oTri, oSaw];
      for (let i = 0; i < oscs.length; i++) {
        const fr = oscs[i].frequency;
        fr.setValueAtTime(f0, t);
        fr.linearRampToValueAtTime(f0 * 1.04, t + dur * 0.45);
        fr.linearRampToValueAtTime(f0 * 0.96, t + dur);
      }
      mix(v, oTri, 0.65, lp);
      mix(v, oSaw, 0.28, lp);
      const bp = filt(v, 'bandpass', clamp(220 * fp, 120, 520), 1.3);
      bp.frequency.setValueAtTime(clamp(195 * fp, 120, 480), t);
      bp.frequency.linearRampToValueAtTime(clamp(325 * fp, 160, 680), t + dur * 0.45);
      bp.frequency.linearRampToValueAtTime(clamp(190 * fp, 120, 480), t + dur);
      mix(v, noise(v, t, end, brownBuf), 0.52, bp);
      mix(v, noise(v, t, end), 0.14, bp);
      bp.connect(am);
    },
    catChirp(v, t, p) {                           // lyhyt, nouseva kissan "mrrp!"-trilli
      const dur = rnd(0.16, 0.22);
      const end = t + dur + 0.025;
      const f0 = rnd(345, 385) * p;
      const f1 = f0 * rnd(1.72, 1.86);
      const fp = Math.pow(p, 0.35);
      const bus = gain(v, 1);
      const oTri = osc(v, 'triangle', f0, t, end);
      const oSaw = osc(v, 'sawtooth', f0, t, end);
      oSaw.detune.value = 4;
      const oscs = [oTri, oSaw];
      for (let i = 0; i < oscs.length; i++) {
        const fr = oscs[i].frequency;
        fr.setValueAtTime(f0, t);
        fr.exponentialRampToValueAtTime(f1, t + dur * 0.88);
        fr.exponentialRampToValueAtTime(f1 * 1.04, t + dur);
      }
      const lfo = osc(v, 'sine', rnd(26, 30), t, end);
      mix(v, lfo, f0 * 0.045, oTri.frequency);
      mix(v, lfo, f0 * 0.045, oSaw.frequency);
      mix(v, oTri, 0.65, bus);
      mix(v, oSaw, 0.35, bus);
      const bp = filt(v, 'bandpass', clamp(800 * fp, 300, 3200), 1.8);
      bp.frequency.setValueAtTime(clamp(780 * fp, 300, 3000), t);
      bp.frequency.exponentialRampToValueAtTime(clamp(1450 * fp, 450, 4500), t + dur);
      const lp = filt(v, 'lowpass', clamp(2400 * fp, 900, 4200), 0.6);
      const am = gain(v, 0.72);
      mix(v, lfo, 0.26, am.gain);
      const g = gain(v, 0);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.68, t + 0.022);
      g.gain.linearRampToValueAtTime(0.75, t + dur * 0.65);
      g.gain.linearRampToValueAtTime(0, t + dur);
      bus.connect(bp);
      mix(v, bp, 0.9, lp);
      mix(v, bus, 0.32, lp);
      lp.connect(am); am.connect(g); g.connect(v.out);
    },
    prisonDoor(v, t, p) {                         // raskas rautaportin pamahdus, kahleet ja lukkosalpa (~0.85s)
      p *= rnd(0.97, 1.03);
      const out = v.out;
      const lp = filt(v, 'lowpass', 5800, 0.6);
      lp.connect(out);
      operc(v, out, t, 'sine', 130 * p, 36 * p, 0.14, 0.62, 0.002, 0.12);
      nperc(v, out, t, 'lowpass', 520 * p, 0.8, 0.5, 0.001, 0.045);
      nperc(v, out, t, 'bandpass', 1600 * p, 0.9, 0.38, 0.001, 0.025);
      partials(v, lp, t, 240 * p, [1, 1.004, 1.53, 2.18, 2.89, 3.74, 4.92],
        [0.28, 0.12, 0.22, 0.17, 0.12, 0.08, 0.05], [0.22, 0.2, 0.16, 0.12, 0.09, 0.06, 0.04], 1);
      // kilisevät rautakahleet
      nperc(v, out, t + 0.09, 'highpass', 4200 * p, 0.8, 0.24, 0.0005, 0.014);
      nperc(v, out, t + 0.17, 'bandpass', 3600 * p, 1.8, 0.22, 0.0005, 0.016);
      nperc(v, out, t + 0.27, 'highpass', 4800 * p, 0.9, 0.18, 0.0005, 0.012);
      metalClink(v, out, t + 0.14, 1520 * p, 0.17);
      metalClink(v, out, t + 0.24, 1890 * p, 0.14);
      // raskas lukkosalvan napsahdus
      const tb = t + 0.36;
      nperc(v, out, tb, 'bandpass', 2400 * p, 1.4, 0.42, 0.0008, 0.014);
      nperc(v, out, tb + 0.035, 'bandpass', 1800 * p, 1.8, 0.32, 0.0008, 0.016);
      operc(v, out, tb, 'triangle', 320 * p, 110 * p, 0.04, 0.36, 0.001, 0.045);
      partials(v, lp, tb, 680 * p, [1, 2.24, 3.61], [0.2, 0.12, 0.06], [0.09, 0.06, 0.035], 1);
    },
    gameOver(v, t, p) {                           // synkkä keskiaikainen tuomiokello ja fryyginen vaskisointu (~1.6s)
      const out = v.out;
      const steps = [
        [0, [50], 0.34, 0.12, 0.34],
        [0.38, [51], 0.38, 0.14, 0.36],
        [0.80, [38, 45], 0.82, 0.42, 0.34],
      ];
      for (let i = 0; i < steps.length; i++) {
        const t0 = t + steps[i][0], midis = steps[i][1], gate = steps[i][2], rel = steps[i][3], pk = steps[i][4];
        for (let j = 0; j < midis.length; j++) {
          const f = mtof(midis[j]) * p;
          const g = gain(v, 0);
          g.connect(out);
          const end = envASR(g.gain, t0, pk, 0.04, 0.22, 0.72, gate, rel);
          const lp = filt(v, 'lowpass', Math.min(f * 3.2, 1100), 1.0);
          lp.frequency.setValueAtTime(Math.min(f * 1.4, 480), t0);
          lp.frequency.linearRampToValueAtTime(Math.min(f * 3.2, 1100), t0 + 0.07);
          lp.frequency.setTargetAtTime(Math.min(f * 1.3, 420), t0 + 0.1, 0.32);
          lp.connect(g);
          const s1 = osc(v, 'sawtooth', f, t0, end); s1.detune.value = -7;
          const s2 = osc(v, 'sawtooth', f, t0, end); s2.detune.value = 7;
          mix(v, s1, 0.45, lp);
          mix(v, s2, 0.45, lp);
          mix(v, osc(v, 'triangle', f / 2, t0, end), 0.35, lp);
        }
      }
      instBell(v, out, t, mtof(50) * p, 0.55, 0.16);
      instBell(v, out, t + 0.38, mtof(51) * p, 0.55, 0.17);
      instBell(v, out, t + 0.80, mtof(50) * p, 1.0, 0.2);
      instBell(v, out, t + 0.82, mtof(45) * p, 1.0, 0.14);
      operc(v, out, t + 0.80, 'sine', 92 * p, 36 * p, 0.18, 0.35, 0.005, 0.28);
    },
  };

  // uudelleenlaukaisun minimiväli samalle efektille (s)
  const GAP = { click: 0.035, hammer: 0.045, hammerPerfect: 0.045, hammerMiss: 0.045, clang: 0.05,
    sizzle: 0.1, whoosh: 0.06, pickup: 0.03, coin: 0.05, error: 0.08, upgrade: 0.12, angry: 0.3,
    happy: 0.3, bell: 0.25, dayEnd: 0.8, crack: 0.1, bellows: 0.12, grind: 0.1, door: 0.3,
    scroll: 0.08, buy: 0.1, rivet: 0.04, engrave: 0.06, weld: 0.1, flux: 0.1,
    fanfare: 0.5, gemSet: 0.04, gemCrack: 0.08, crownFail: 0.6, woodHit: 0.045, polishSpark: 0.08,
    pour: 0.22, moldBreak: 0.08, catMeow: 0.22, catPurr: 0.45, catChirp: 0.16,
    prisonDoor: 0.4, gameOver: 0.8 };

  // ---------------------------------------------------------------------------
  // Loopit: builder(v, t) rakentaa jatkuvat lähteet v.out:iin ja palauttaa tason
  // ---------------------------------------------------------------------------
  const LOOPS = {
    fire(v, t) {                                  // matala humina; ritinät schedTickissä
      const lp = filt(v, 'lowpass', 340, 0.6);
      const rg = gain(v, 0.8);
      noise(v, t, Infinity, brownBuf).connect(lp);
      lp.connect(rg); rg.connect(v.out);
      mix(v, osc(v, 'sine', 0.17, t, Infinity), 110, lp.frequency);
      mix(v, osc(v, 'sine', 0.61, t, Infinity), 0.22, rg.gain);
      const bp = filt(v, 'bandpass', 1100, 0.5);
      noise(v, t, Infinity).connect(bp);
      mix(v, bp, 0.05, v.out);
      return 0.45;
    },
    bellows(v, t) {                               // hengittävä puhallus
      const bg = gain(v, 0.35);
      bg.connect(v.out);
      const bp = filt(v, 'bandpass', 420, 0.6);
      noise(v, t, Infinity).connect(bp);
      bp.connect(bg);
      const lp = filt(v, 'lowpass', 250, 0.5);
      noise(v, t, Infinity, brownBuf).connect(lp);
      mix(v, lp, 0.5, bg);
      mix(v, osc(v, 'sine', 0.8, t, Infinity), 0.3, bg.gain);
      return 0.5;
    },
    grind(v, t) {                                 // karhea hiomakivi
      const am = gain(v, 0.3);
      am.connect(v.out);
      const bp = filt(v, 'bandpass', 2400, 1.6);
      noise(v, t, Infinity).connect(bp);
      bp.connect(am);
      mix(v, osc(v, 'sine', 13, t, Infinity), 0.08, am.gain);
      mix(v, osc(v, 'sine', 2.3, t, Infinity), 0.1, am.gain);
      const hp = filt(v, 'highpass', 6500, 0.7);
      noise(v, t, Infinity).connect(hp);
      mix(v, hp, 0.04, v.out);
      const lp = filt(v, 'lowpass', 400, 0.7);
      osc(v, 'sawtooth', 110, t, Infinity).connect(lp);
      mix(v, lp, 0.05, v.out);
      return 0.5;
    },
  };

  function applyLoop(name) {
    if (!ac || !LOOPS[name]) return;
    const want = !!loopWant[name];
    let L = loops[name];
    if (want) {
      if (L && !L.stopping) return;
      if (L) {                                    // sammumassa -> herätetään
        L.stopping = false;
        clearTimeout(L.timer);
        setParam(L.v.out.gain, L.level, 0.15);
        return;
      }
      const now = ac.currentTime;
      const v = mkVoice(sfxBus, 0);
      let level;
      try { level = LOOPS[name](v, now + 0.01); } catch (e) { vAbort(v); return; }
      L = loops[name] = { v, level, stopping: false, timer: 0 };
      v.out.gain.setValueAtTime(0, now);
      v.out.gain.setTargetAtTime(level, now + 0.01, 0.2);
    } else {
      if (!L || L.stopping) return;
      L.stopping = true;
      setParam(L.v.out.gain, 0, 0.18);
      L.timer = setTimeout(() => {
        if (loops[name] === L && L.stopping) { delete loops[name]; vAbort(L.v); }
      }, 1400);
    }
  }

  function fireCrackle(now) {
    const dt = Math.min(0.1, Math.max(0, now - lastCrackT));
    lastCrackT = now;
    const L = loops.fire;
    if (!L || L.stopping || settings.muted || settings.sfx <= 0.001) return;
    if (Math.random() >= 5.5 * dt) return;
    const v = mkVoice(L.v.out, 1);
    const t = now + 0.03 + Math.random() * 0.02;
    try {
      nperc(v, v.out, t, 'bandpass', rnd(1200, 4200), 1.2, rnd(0.08, 0.32), 0.0005, rnd(0.003, 0.011));
      if (Math.random() < 0.3) {
        nperc(v, v.out, t + rnd(0.015, 0.05), 'bandpass', rnd(1800, 5000), 1.5, rnd(0.05, 0.18), 0.0005, rnd(0.003, 0.008));
      }
    } catch (e) { vAbort(v); }
  }

  // ---------------------------------------------------------------------------
  // Sekvensseri
  // ---------------------------------------------------------------------------
  function prepare(data) {
    if (!data || typeof data !== 'object') return null;
    if (prepCache.has(data)) return prepCache.get(data);
    let res = null;
    try {
      const bpm = clamp(num(+data.bpm, 100), 30, 300);
      const swing = clamp(num(+data.swing, 0), 0, 0.5);
      const chs = Array.isArray(data.channels) ? data.channels : [];
      const chans = [], evs = [];
      let maxStep = -1;
      for (let ci = 0; ci < chs.length; ci++) {
        const c = chs[ci];
        chans.push({ vol: clamp(num(c && +c.vol, 0.7), 0, 1.5), pan: clamp(num(c && +c.pan, 0), -1, 1) });
        if (!c || !Array.isArray(c.notes)) continue;
        const isDrum = c.inst === 'drum';
        const def = INST[c.inst] || INST.lute;
        for (let j = 0; j < c.notes.length; j++) {
          let a = c.notes[j];
          if (!Array.isArray(a)) {
            if (a && typeof a === 'object') a = [a.step, a.midi != null ? a.midi : a.note, a.len, a.vel];
            else continue;
          }
          const step = Math.round(+a[0]);
          if (!(step >= 0)) continue;
          const m = a[1];
          const vel = clamp(num(a[3] == null ? 0.8 : +a[3], 0.8), 0, 1.5);
          const len = Math.max(0.25, num(+a[2], 1));
          let ev;
          if (typeof m === 'string' || isDrum) {
            if (typeof m !== 'string' && typeof m !== 'number') continue;
            ev = { ch: ci, drum: true, midi: m, len, vel };
          } else {
            if (typeof m !== 'number' || !isFinite(m)) continue;
            ev = { ch: ci, drum: false, def, midi: clamp(m, 12, 120), len, vel };
          }
          evs.push([step, ev]);
          if (step > maxStep) maxStep = step;
        }
      }
      if (evs.length) {
        let steps = Math.round(num(+data.steps, 0));
        if (!(steps > 0)) steps = Math.max(16, Math.ceil((maxStep + 1) / 16) * 16);
        const buckets = new Array(steps);
        for (let i = 0; i < evs.length; i++) {
          const st = evs[i][0];
          if (st >= steps) continue;
          (buckets[st] || (buckets[st] = [])).push(evs[i][1]);
        }
        res = { bpm, swing, steps, sd: 60 / bpm / 4, chans, buckets };
      }
    } catch (e) { res = null; }
    prepCache.set(data, res);
    return res;
  }

  function stepTime(inst, k) {
    const sd = inst.prep.sd;
    return inst.t0 + k * sd + ((k & 1) ? inst.prep.swing * sd : 0);
  }

  function startInst(id, prep, t0, startLvl, fadeDur) {
    const now = ac.currentTime;
    const out = ac.createGain();
    out.gain.setValueAtTime(startLvl, now);
    out.gain.setValueAtTime(startLvl, t0);
    if (startLvl < 1) out.gain.linearRampToValueAtTime(1, t0 + fadeDur);
    out.connect(musicBus);
    const chans = prep.chans.map((c) => {
      const g = ac.createGain();
      g.gain.value = c.vol;
      const nodes = [g];
      let last = g;
      if (c.pan && ac.createStereoPanner) {
        const p = ac.createStereoPanner();
        p.pan.value = c.pan;
        g.connect(p);
        nodes.push(p);
        last = p;
      }
      last.connect(out);
      return { in: g, nodes, held: new Map() };
    });
    const inst = { id, prep, out, chans, t0, k: 0, stopAt: 0, dead: false, notes: new Set() };
    insts.push(inst);
    return inst;
  }

  function fadeOut(inst, dur) {
    const now = ac.currentTime;
    const g = inst.out.gain;
    holdAt(g, now);
    if (dur > 0.2) g.linearRampToValueAtTime(0, now + dur);
    else g.setTargetAtTime(0, now, dur / 5);
    inst.stopAt = inst.stopAt ? Math.min(inst.stopAt, now + dur) : now + dur;
  }

  function discard(inst) {
    if (inst.dead) return;
    inst.dead = true;
    const now = ac.currentTime;
    const list = Array.from(inst.notes);
    for (let i = 0; i < list.length; i++) {
      const v = list[i];
      for (let j = 0; j < v.srcs.length; j++) { try { v.srcs[j].stop(now); } catch (e) { /* */ } }
      vFinish(v);
    }
    for (let i = 0; i < inst.chans.length; i++) {
      const ns = inst.chans[i].nodes;
      for (let j = 0; j < ns.length; j++) { try { ns[j].disconnect(); } catch (e) { /* */ } }
    }
    try { inst.out.disconnect(); } catch (e) { /* */ }
    const i = insts.indexOf(inst);
    if (i >= 0) insts.splice(i, 1);
    if (curInst === inst) curInst = null;
  }

  function playStep(inst, k, t) {
    const b = inst.prep.buckets[k % inst.prep.steps];
    if (!b) return;
    for (let i = 0; i < b.length; i++) {
      if (noteCount >= MAX_NOTES) return;
      playEv(inst, b[i], t, b[i].len);
    }
  }

  // Pitkät soivat nuotit (drone), jotka alkoivat kun musiikki oli mykistettynä / hiljaa tai jotka
  // ohitettiin jälkeen jäätäessä: soitetaan jäljellä oleva osa alkaen hetkestä t.
  function resumeHeld(inst, t) {
    const prep = inst.prep, N = prep.steps, k = inst.k;
    for (let s = 0; s < N; s++) {
      const b = prep.buckets[s];
      if (!b) continue;
      const ks = k - 1 - ((((k - 1 - s) % N) + N) % N);   // viimeisin askel < k, jolla tämä nuotti alkoi
      if (ks < 0) continue;
      for (let i = 0; i < b.length; i++) {
        const ev = b[i];
        if (ev.drum || !ev.def.sus) continue;
        const rem = ks + ev.len - k;
        if (rem * prep.sd < 0.6) continue;
        const ch = inst.chans[ev.ch];
        const old = ch && ch.held.get(ev.midi);
        if (!ch || (old && !old.done && old.end > t + 0.5)) continue;   // soi jo
        if (noteCount >= MAX_NOTES) return;
        playEv(inst, ev, t, rem);
      }
    }
  }

  function playEv(inst, ev, t, len) {
    const prep = inst.prep;
    const ch = inst.chans[ev.ch];
    if (!ch) return;
    const v = mkVoice(ch.in, 1);
    try {
      if (ev.drum) instDrum(v, v.out, t, ev.midi, ev.vel * DRUM_LVL);
      else ev.def.fn(v, v.out, t, mtof(ev.midi), len * prep.sd, ev.vel * ev.def.lvl);
    } catch (e) { vAbort(v); return; }
    if (v.live <= 0) { vFinish(v); return; }
    noteCount++;
    inst.notes.add(v);
    // polyfoninen kanava: vain saman sävelen edellinen soiva nuotti häivytetään
    if (!ev.drum) {
      const old = ch.held.get(ev.midi);
      if (old && !old.done && old.end > t) {
        const ts = t + ev.def.xd, tau = ev.def.xt;
        try {
          old.out.gain.setValueAtTime(1, ts);
          old.out.gain.setTargetAtTime(0, ts, tau);
        } catch (e) { /* */ }
        const stopT = ts + tau * 7;
        if (stopT < old.end) {
          for (let j = 0; j < old.srcs.length; j++) { try { old.srcs[j].stop(stopT); } catch (e) { /* */ } }
          old.end = stopT;
        }
      }
      ch.held.set(ev.midi, v);
    }
    const midi = ev.midi, drum = ev.drum;
    v.onDone = () => {
      noteCount--;
      inst.notes.delete(v);
      if (!drum && ch.held.get(midi) === v) ch.held.delete(midi);
    };
  }

  function tryStartCurrent(cross) {
    if (!ac || !api.current || curInst) return;
    const tracks = S.musicTracks;
    const prep = prepare(tracks && tracks[api.current]);
    if (!prep) return;
    if (cross === undefined) cross = insts.length > 0;
    const t0 = ac.currentTime + (cross ? 0.2 : 0.08);
    curInst = startInst(api.current, prep, t0, cross ? 0.12 : 0.35, cross ? XFADE : 0.6);
  }

  function switchMusic() {
    if (!ac) return;
    let had = false;
    for (let i = 0; i < insts.length; i++) {
      if (!insts[i].stopAt) { fadeOut(insts[i], XFADE); had = true; }
    }
    curInst = null;
    const fading = insts.filter((x) => !x.dead);
    while (fading.length > 2) fadeOut(fading.shift(), 0.08);   // ei kasata häivytyksiä
    if (api.current) tryStartCurrent(had || insts.length > 0);
  }

  function schedTick() {
    if (!ac) return;
    let now;
    try { now = ac.currentTime; } catch (e) { return; }
    try {
      const hidden = !!document.hidden;
      const horizon = now + (hidden ? LOOKAHEAD_HIDDEN : LOOKAHEAD);
      const audible = !settings.muted && settings.music > 0.001;
      for (let i = insts.length - 1; i >= 0; i--) {
        const inst = insts[i];
        if (inst.stopAt && now > inst.stopAt + 0.15) discard(inst);
      }
      const unmuted = audible && !wasAudible;
      wasAudible = audible;
      for (let i = 0; i < insts.length; i++) {
        const inst = insts[i];
        let resume = unmuted;
        // jäätiin jälkeen (piilotettu välilehti): hypätään eteenpäin, ei kasata nuotteja
        if (stepTime(inst, inst.k) < now - 0.5) {
          inst.k = Math.max(inst.k, Math.ceil((now - inst.t0) / inst.prep.sd));
          resume = audible;
        }
        // mykistyksen / hypyn aikana alkaneet pitkät nuotit (drone) soimaan heti
        if (resume && !inst.stopAt) resumeHeld(inst, now + 0.03);
        let guard = 0;
        while (guard++ < 512) {
          const tk = stepTime(inst, inst.k);
          if (tk >= horizon) break;
          if (inst.stopAt && tk >= inst.stopAt) break;
          if (audible && tk >= now - 0.05) playStep(inst, inst.k, Math.max(tk, now));
          inst.k++;
        }
      }
      if (!hidden) fireCrackle(now);
      else lastCrackT = now;
      if (api.current && !curInst && ac.state === 'running') tryStartCurrent();
      // turvaverkko: efektit, joiden onended ei jostain syystä tullut
      for (let i = sfxVoices.length - 1; i >= 0; i--) {
        const v = sfxVoices[i];
        if (v.done) sfxVoices.splice(i, 1);
        else if (v.end < now - 2) vFinish(v);
      }
    } catch (e) { /* hiljaa */ }
  }

  // ---------------------------------------------------------------------------
  // Väylät ja rakennus
  // ---------------------------------------------------------------------------
  function musicTarget() { return settings.music * settings.music * MUSIC_LVL * duck; }
  function sfxTarget() { return settings.sfx * settings.sfx * SFX_LVL; }
  function applyMusic(tau) { if (ac) setParam(musicBus.gain, musicTarget(), tau || 0.05); }
  function applySfx() { if (ac) setParam(sfxBus.gain, sfxTarget(), 0.05); }
  function applyMaster() { if (ac) setParam(master.gain, settings.muted ? 0 : MASTER, 0.03); }

  function pulseWave(duty, n, roll) {
    const re = new Float32Array(n + 1), im = new Float32Array(n + 1);
    for (let k = 1; k <= n; k++) {
      re[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty) / (1 + Math.pow(k / roll, 2));
    }
    return ac.createPeriodicWave(re, im);
  }
  function makeNoise(sec, brown) {
    const sr = ac.sampleRate, n = Math.floor(sr * sec);
    const b = ac.createBuffer(1, n, sr);
    const d = b.getChannelData(0);
    if (!brown) {
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      return b;
    }
    let y = 0;
    for (let i = 0; i < n; i++) { y = (y + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = y; }
    const drift = d[n - 1] - d[0];                 // saumaton looppi
    let max = 0;
    for (let i = 0; i < n; i++) { d[i] -= drift * i / (n - 1); const a = Math.abs(d[i]); if (a > max) max = a; }
    const k = max > 0 ? 0.9 / max : 1;
    for (let i = 0; i < n; i++) d[i] *= k;
    return b;
  }
  function makeIR(sec) {
    const sr = ac.sampleRate, len = Math.floor(sr * sec), pre = Math.floor(sr * 0.012);
    const buf = ac.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let y = 0;
      for (let i = pre; i < len; i++) {
        const x = i / len;
        y += (0.55 - 0.4 * x) * ((Math.random() * 2 - 1) - y);   // tummuva häntä
        d[i] = y * (1 - x) * (1 - x) * Math.exp(-x * 2.5);
      }
    }
    return buf;
  }

  function build() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { failed = true; return false; }
    try {
      ac = new AC();
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 10;
      comp.ratio.value = 3;
      comp.attack.value = 0.004;
      comp.release.value = 0.2;
      master = ac.createGain();
      master.gain.value = settings.muted ? 0 : MASTER;
      comp.connect(master);
      master.connect(ac.destination);
      musicBus = ac.createGain();
      musicBus.gain.value = musicTarget();
      musicBus.connect(comp);
      sfxBus = ac.createGain();
      sfxBus.gain.value = sfxTarget();
      sfxBus.connect(comp);
      noiseBuf = makeNoise(2, false);
      brownBuf = makeNoise(2, true);
      try { W.p25 = pulseWave(0.25, 32, 10); W.p50 = pulseWave(0.5, 32, 8); } catch (e) { /* kolmio */ }
      try {                                         // kevyt kiviholvin kaiku
        const conv = ac.createConvolver();
        conv.buffer = makeIR(1.7);
        const ret = ac.createGain(); ret.gain.value = 0.35;
        conv.connect(ret); ret.connect(comp);
        const ms = ac.createGain(); ms.gain.value = 0.5;
        musicBus.connect(ms); ms.connect(conv);
        const ss = ac.createGain(); ss.gain.value = 0.22;
        sfxBus.connect(ss); ss.connect(conv);
      } catch (e) { /* ilman kaikua */ }
      timer = setInterval(schedTick, TICK_MS);
      return true;
    } catch (e) {
      failed = true;
      if (timer) clearInterval(timer);
      try { if (ac && ac.close) ac.close(); } catch (e2) { /* */ }
      ac = null;
      return false;
    }
  }

  // ---------------------------------------------------------------------------
  // Automaattinen kappaleen valinta ja soittolistojen kierto (S.tickers)
  // ---------------------------------------------------------------------------
  const POOLS = {
    shop: ['shop', 'shop2', 'shop3'],
    rain: ['rain', 'shop3'],
    snow: ['snow', 'shop2'],
    forge: ['forge', 'forge2', 'forge3'],
    evening: ['evening', 'evening2'],
  };

  function trackIds() {
    const tracks = S.musicTracks;
    if (!tracks) return [];
    if (Array.isArray(S.musicOrder) && S.musicOrder.length) {
      return S.musicOrder.filter((id) => !!tracks[id]);
    }
    return Object.keys(tracks);
  }
  function trackInfo(id) {
    const k = id != null ? id : api.current;
    if (!k) return null;
    const tr = S.musicTracks && S.musicTracks[k];
    return {
      id: k,
      title: (tr && tr.title) || k,
      group: (tr && tr.group) || k,
    };
  }
  function trackList() {
    return trackIds().map((id) => trackInfo(id));
  }

  function poolTracks(ctx) {
    const list = POOLS[ctx];
    if (!list) return null;
    const tracks = S.musicTracks;
    const avail = tracks ? list.filter((id) => !!tracks[id]) : list;
    return avail.length ? avail : null;
  }

  function autoContext() {
    const sc = S.scene;
    if (sc === 'title') return 'title';
    if (sc === 'kingEnd') return 'king';
    if (sc === 'kingPrison') return 'prison';
    const c = S.shop && S.shop.current;
    if (sc === 'shop') {
      if (c && c.king) return 'king';
      if (c && c.merchant) return 'merchant';
      if (c && (c.special || (c.customer && c.customer.typeId === 'noble'))) return 'noble';
      const wt = S.weather && typeof S.weather.current === 'function' ? S.weather.current().type : null;
      if (wt === 'rain' || wt === 'storm') return 'rain';
      if (wt === 'snow') return 'snow';
      return 'shop';
    }
    if (sc === 'forge') {
      if (c && (c.king || c.special)) return 'masterwork';
      return 'forge';
    }
    if (sc === 'dayEnd' || sc === 'upgrades' || sc === 'recipes') return 'evening';
    return undefined;                               // tuntematon näkymä: pidä nykyinen
  }

  function autoChoice() {
    const ctx = autoContext();
    if (ctx === undefined) return undefined;
    const day = (S.state && Number(S.state.day)) || 1;
    if (lastDay >= 0 && day !== lastDay) {
      // Uusi päivä: vaihda seuraava kaupan ja illan kappale; sääpäivä alkaa aina sääkappaleella
      const sp = poolTracks('shop');
      if (sp) poolIdx.shop = ((poolIdx.shop || 0) + 1) % sp.length;
      const ep = poolTracks('evening');
      if (ep) poolIdx.evening = ((poolIdx.evening || 0) + 1) % ep.length;
      poolIdx.rain = 0;
      poolIdx.snow = 0;
    }
    lastDay = day;

    const pool = poolTracks(ctx);
    if (!pool) {
      lastCtx = ctx;
      return ctx;
    }
    // Pajaan palatessa uusi taontakappale joka työlle (ensimmäisellä kerralla indeksi 0)
    if (ctx === 'forge' && lastCtx !== 'forge') {
      if (poolSeen.forge) poolIdx.forge = ((poolIdx.forge || 0) + 1) % pool.length;
      poolSeen.forge = true;
    }
    // Kahden täyden kierron jälkeen vaihdetaan sulavasti saman tunnelman seuraavaan kappaleeseen
    if (lastCtx === ctx && pool.length > 1 && curInst && !curInst.stopAt && curInst.id === pool[(poolIdx[ctx] || 0) % pool.length]) {
      if (curInst.k >= curInst.prep.steps * 2) {
        poolIdx[ctx] = ((poolIdx[ctx] || 0) + 1) % pool.length;
      }
    }
    lastCtx = ctx;
    return pool[(poolIdx[ctx] || 0) % pool.length];
  }

  function autoTick() {
    try {
      if (autoMode) {
        const want = autoChoice();
        if (want !== undefined && want !== lastAuto) { lastAuto = want; music(want); }
      }
      const d = S.scene === 'forge' ? FORGE_DUCK : 1;
      if (d !== duck) { duck = d; applyMusic(0.4); }
    } catch (e) { /* hiljaa */ }
  }

  // ---------------------------------------------------------------------------
  // Julkinen rajapinta
  // ---------------------------------------------------------------------------
  function unlock() {
    if (failed) return;
    try {
      let fresh = false;
      if (!ac) { if (!build()) return; fresh = true; }
      if (ac.state !== 'running' && ac.resume) {
        const pr = ac.resume();
        if (pr && pr.catch) pr.catch(() => {});
      }
      unlockAt = nowMs();
      if (fresh) {                                  // iOS: hiljainen puskuri eleen aikana
        try {
          const s = ac.createBufferSource();
          s.buffer = ac.createBuffer(1, 1, ac.sampleRate);
          s.connect(ac.destination);
          s.onended = () => { try { s.disconnect(); } catch (e) { /* */ } };
          s.start(0);
        } catch (e) { /* */ }
      }
      if (S.tickers && S.tickers.indexOf(autoTick) < 0) S.tickers.push(autoTick);
      autoTick();
      if (api.current && !curInst) tryStartCurrent();
      for (const name in loopWant) applyLoop(name);
    } catch (e) { /* hiljaa */ }
  }

  function sfx(name, opts) {
    if (!ac || failed) return;
    const fn = SFX[name];
    if (!fn) return;
    if (settings.muted || settings.sfx <= 0.001) return;
    try {
      if (ac.state !== 'running' && nowMs() - unlockAt > 1500) return;
      const tNow = nowMs() / 1000;
      const gap = GAP[name] != null ? GAP[name] : 0.03;
      if (lastPlay[name] != null && tNow - lastPlay[name] < gap) return;
      lastPlay[name] = tNow;
      const vol = clamp(num(opts && +opts.vol, 1), 0, 2);
      const pitch = clamp(num(opts && +opts.pitch, 1), 0.25, 4);
      if (vol <= 0.001) return;
      while (sfxVoices.length >= MAX_SFX) vKill(sfxVoices.shift());
      const v = mkVoice(sfxBus, vol);
      try { fn(v, ac.currentTime + 0.005, pitch); } catch (e) { vAbort(v); return; }
      if (v.live <= 0) { vFinish(v); return; }
      v.onDone = () => { const i = sfxVoices.indexOf(v); if (i >= 0) sfxVoices.splice(i, 1); };
      sfxVoices.push(v);
    } catch (e) { /* hiljaa */ }
  }

  function loop(name, on) {
    if (!LOOPS[name]) return;
    loopWant[name] = !!on;
    if (!ac || failed) return;
    try { applyLoop(name); } catch (e) { /* hiljaa */ }
  }

  function music(id) {
    if (id === undefined || id === '') id = null;
    if (id === api.current) return;
    api.current = id;
    if (!ac || failed) return;
    try { switchMusic(); } catch (e) { /* hiljaa */ }
  }

  function setMuted(b) {
    settings.muted = !!b;
    api.muted = settings.muted;
    save();
    try { applyMaster(); } catch (e) { /* */ }
  }
  function toggleMute() {
    setMuted(!settings.muted);
    return settings.muted;
  }
  function getVol(kind) {
    if (kind === 'music') return settings.music;
    if (kind === 'sfx') return settings.sfx;
    return 0;
  }
  function setVol(kind, v) {
    if (kind !== 'music' && kind !== 'sfx') return;
    settings[kind] = clamp(num(+v, settings[kind]), 0, 1);
    save();
    try { if (kind === 'music') applyMusic(0.05); else applySfx(); } catch (e) { /* */ }
  }

  function isAuto() { return autoMode; }
  function setAuto(on) {
    autoMode = !!on;
    if (autoMode) {
      lastAuto = undefined;
      autoTick();
    }
  }
  function stepTrack(dir) {
    const ids = trackIds();
    if (!ids.length) return null;
    autoMode = false;
    const idx = ids.indexOf(api.current);
    const next = ids[(idx < 0 ? 0 : idx + (dir < 0 ? -1 : 1) + ids.length) % ids.length];
    music(next);
    return next;
  }

  const api = S.audio = {
    muted: settings.muted,
    current: null,
    unlock, sfx, loop, toggleMute, getVol, setVol, setMuted, music,
    list: trackList, trackInfo, isAuto, setAuto,
    nextTrack: () => stepTrack(1),
    prevTrack: () => stepTrack(-1),
  };

  // automaattinen kappaleen valinta jo latauksessa (soi vasta unlockin jälkeen)
  S.tickers = S.tickers || [];
  if (S.tickers.indexOf(autoTick) < 0) S.tickers.push(autoTick);

  // Selain voi keskeyttää kontekstin myöhemmin (välilehden vaihto, iOS-keskeytys). core.js kutsuu
  // unlockia vain ensimmäisistä eleistä, joten herätetään konteksti koko istunnon ajan jokaisesta
  // eleestä ja välilehdelle palattaessa. Ei luo kontekstia (se on unlockin tehtävä).
  function wake() {
    if (!ac || failed) return;
    try {
      if (ac.state !== 'running' && ac.state !== 'closed' && ac.resume) {
        unlockAt = nowMs();
        const pr = ac.resume();
        if (pr && pr.catch) pr.catch(() => {});
      }
    } catch (e) { /* hiljaa */ }
  }
  try {
    const opt = { passive: true, capture: true };
    window.addEventListener('pointerdown', wake, opt);
    window.addEventListener('touchend', wake, opt);
    window.addEventListener('keydown', wake, opt);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
  } catch (e) { /* ei kuuntelijoita */ }
})();
