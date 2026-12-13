// Sepän paja – MUSIC: alkuperäiset keskiaikaishenkiset chiptune-kappaleet.
// Asettaa vain datan S.musicTracks (muoto SPEC3.md:n mukaan); audio.js:n sekvensseri soittaa sen.
//
// Kappaleet kirjoitetaan alla olevaan SONGS-tauluun luettavana merkkijononotaationa, ja ne
// muunnetaan latausvaiheessa muotoon { bpm, swing, steps, channels: [{ inst, vol, pan, notes }] },
// jossa notes = [[step, midi, len, vel], ...]. 16 askelta = yksi 4/4-tahti.
//
// NOTAATIO (välilyönnein erotetut tokenit):
//   NUOTTI[:pituus][@voimakkuus]    esim. "D4:4", "F#5:2@0.9", "Bb3"
//     nuotti   = sävel A-G, etumerkki # tai b, oktaavi (C4 = 60). Sointu: "D3+A3:64".
//     pituus   = askelina (1/16-osina); puuttuessa käytetään edellistä pituutta (alussa 4).
//     @v       = voimakkuus 0..1; oletuksena kanavan vel.
//   r:pituus   = tauko.
//   |          = tahtiviiva (vain luettavuuteen; varoitus konsoliin, jos ei osu tahdin rajalle).
//   $nimi, $nimi*3 = kappaleen phrases-taulun fraasi (toistettuna n kertaa).
//   Rumpukanavalla (inst 'drum') nuotin tilalla lyömäsoittimen nimi: kick, tom, snare, tamb, hat.
//
// KANAVA: { inst, vol, pan, vel, parts, arps, voicings }
//   parts:  [[tahti, 'nuotit', vel?], ...]               – nuotit alkaen tahdista (0 = ensimmäinen).
//   arps:   [[tahti, 'kuvio', 'soinnut', vel?], ...]     – murtosointu/ostinato.
//     soinnut: "Dm C:8 G:8" = voicings-taulun sointuja, pituus askelina (oletus 16 = tahti).
//     kuvio:   "0:3 1:3 2:2" = soinnun äänen indeksi:pituus (r = tauko, 0+2 = kaksi ääntä kerralla).
//              Kuvio kiertää koko sointujakson yli; tahdin 1. isku korostuu (+0.1) ilman @-arvoa.
//   voicings: { Dm: 'D3 A3 D4 F4', ... } – sointujen äänet alhaalta ylös (indeksi 0 = ensimmäinen).
(() => {
  const S = window.S = window.S || {};

  // ---------------------------------------------------------------------------------------------
  // SÄVELLYKSET
  // ---------------------------------------------------------------------------------------------
  const SONGS = {
    title: {
      title: 'Sepän alku', group: 'title',
      // Juhlallinen ja hieman haikea. D-dorinen, 76 bpm, 16 tahtia.
      // A = a (kysymys, puolilopuke A:han) + a' (vastaus, kadenssi C -> Dm); B = korkeampi b + b'.
      bpm: 76, swing: 0, bars: 16,
      phrases: {
        a1: 'A4:6 D5:2 C5:4 A4:4 | G4:4 E4:4 F4:2 G4:2 A4:4 | F4:6 E4:2 D4:4 F4:4 | G4:4 B4:4 A4:8 |',
        a2: 'A4:6 D5:2 C5:4 A4:4 | G4:4 E4:4 G4:4 C5:4 | A4:6 G4:2 F4:4 E4:4 | D4:12 E4:2 F4:2 |',
        b1: 'A4:4 C5:4 F5:6 E5:2 | D5:4 E5:2 D5:2 C5:8 | D5:6 E5:2 F5:4 D5:4 | E5:6 D5:2 B4:4 G4:4 |',
        b2: 'F5:4 E5:4 D5:4 C5:4 | D5:6 C5:2 A4:4 G4:4 | A4:4 F4:4 G4:2 F4:2 E4:4 | D4:12 E4:2 G4:2 |',
        hA: 'Dm C Dm G:8 Am:8 | Dm C F:8 C:8 Dm |',
        hB: 'F C Dm G | F:8 C:8 Dm:8 C:8 F:8 C:8 Dm |',
      },
      channels: [
        { inst: 'flute', vol: 0.65, pan: 0.15, vel: 0.75, parts: [[0, '$a1 $a2 $b1 $b2']] },
        { inst: 'lute', vol: 0.42, pan: -0.3, vel: 0.58,
          voicings: { Dm: 'D3 A3 D4 F4', C: 'C3 G3 C4 E4', F: 'F3 C4 F4 A4', G: 'G2 D3 G3 B3', Am: 'A2 E3 A3 C4' },
          arps: [[0, '0:3 1:3 2:2 3:3 2:3 1:2', '$hA'], [8, '0:2 1:2 2:2 3:2 2:2 1:2 2:2 3:2', '$hB']] },
        { inst: 'drone', vol: 0.28, pan: 0, vel: 0.7, parts: [[0, 'D3+A3:64 D3+A3:64 D3+A3:64 D3+A3:64']] },
        { inst: 'bell', vol: 0.28, pan: 0.35, vel: 0.5, parts: [[0, 'D5:16'], [8, 'F5:16@0.45']] },
      ],
    },

    shop: {
      title: 'Kauppatanssi', group: 'shop',
      // Rento kauppatanssi. G-miksolyydinen, 104 bpm, 32 tahtia: A A' B B'.
      // Saltarello-henkinen pisteellinen rytmi (3+1), A:n 1. kerta päättyy avoimesti D:hen, 2. kerta G:hen.
      // Sovitus kasvaa: A tamburiinilla, A' + harppu ja tom, B' + nokkahuilun vastamelodia.
      bpm: 104, swing: 0.18, bars: 32,
      phrases: {
        A1: 'G4:3 B4:1 D5:4 D5:3 E5:1 D5:2 B4:2 | C5:3 B4:1 A4:2 G4:2 A4:4 F4:4 | G4:3 B4:1 D5:4 G5:3 F5:1 E5:2 D5:2 | C5:2 D5:2 E5:2 C5:2 D5:8 |',
        A1v: 'G4:2 A4:1 B4:1 D5:4 D5:3 E5:1 D5:2 B4:2 | C5:3 B4:1 A4:2 G4:2 A4:4 F4:4 | G4:2 A4:1 B4:1 D5:4 G5:3 F5:1 E5:2 D5:2 | C5:2 D5:2 E5:2 C5:2 D5:8 |',
        A2: 'F5:3 E5:1 D5:2 C5:2 D5:3 C5:1 B4:2 G4:2 | A4:3 B4:1 C5:2 A4:2 B4:4 G4:4 | F4:2 G4:2 A4:2 B4:2 C5:3 B4:1 A4:4 |',
        endA1: 'C5:4 A4:2 F4:2 G4:4 D5:4 |',
        endA2: 'C5:4 A4:2 F4:2 G4:8 |',
        B1: 'E5:4 G5:4 E5:3 D5:1 C5:4 | F5:3 E5:1 D5:2 C5:2 A4:4 C5:4 | E5:4 G5:4 F5:2 E5:2 D5:4 | D5:3 C5:1 B4:2 C5:2 D5:8 |',
        B2: 'F5:3 G5:1 F5:2 E5:2 D5:4 F5:4 | E5:3 F5:1 E5:2 D5:2 C5:4 E5:4 | D5:2 C5:2 B4:2 A4:2 G4:2 A4:2 B4:2 C5:2 |',
        endB1: 'D5:4 B4:2 G4:2 A4:2 B4:2 C5:2 D5:2 |',
        endB2: 'D5:4 B4:2 A4:2 G4:6 D4:2 |',
        counter: 'C5:8 G4:8 | A4:8 C5:8 | C5:8 B4:8 | B4:8 A4:8 | A4:8 F4:8 | G4:8 E4:8 | F4:8 E4:8 | B4:8 G4:8 |',
        hA: 'G C:8 F:8 G C:8 Dm:8 | F:8 G:8 Am:8 G:8 F:8 Am:8 F:8 G:8 |',
        hB: 'C F C:8 G:8 G:8 Dm:8 | F:8 Dm:8 C:8 Am:8 Dm:8 C:8 G |',
        tl: 'tamb:4@0.5 tamb:2@0.3 tamb:2@0.38 tamb:4@0.5 tamb:2@0.3 tamb:2@0.38 |',
        tf: 'tom:4@0.7 tamb:2@0.38 tamb:2@0.42 tom:3@0.55 tom:1@0.35 tamb:4@0.5 |',
        fill: 'tom:2@0.7 tamb:2@0.4 tom:2@0.6 tamb:2@0.4 tom:2@0.6 tom:2@0.5 tom:2@0.62 tamb:2@0.6 |',
      },
      channels: [
        { inst: 'lute', vol: 0.62, pan: -0.1, vel: 0.75,
          parts: [[0, '$A1 $A2 $endA1 $A1v $A2 $endA2 $B1 $B2 $endB1 $B1 $B2 $endB2']] },
        { inst: 'bass', vol: 0.45, pan: 0, vel: 0.7,
          voicings: { G: 'G2 D3', C: 'C3 G2', F: 'F2 C3', Dm: 'D3 A2', Am: 'A2 E3' },
          arps: [[0, '0:6 1:2 0:4 1:4', '$hA $hA $hB $hB']] },
        { inst: 'harp', vol: 0.32, pan: 0.35, vel: 0.5,
          voicings: { G: 'G3 B3 D4 G4', C: 'G3 C4 E4 G4', F: 'F3 A3 C4 F4', Dm: 'F3 A3 D4 F4', Am: 'E3 A3 C4 E4' },
          arps: [[8, 'r:2 1:2 2:2 1:2 r:2 3:2 2:2 1:2', '$hA $hB $hB']] },
        { inst: 'recorder', vol: 0.42, pan: 0.3, vel: 0.6, parts: [[24, '$counter']] },
        { inst: 'drum', vol: 0.35, pan: 0, vel: 0.5,
          parts: [[0, '$tl*7 $fill $tf*7 $fill $tf*7 $fill $tf*7 $fill']] },
      ],
    },

    forge: {
      title: 'Ahjon tahti', group: 'forge',
      // Ahjon tahti. A-aiolinen, 92 bpm, 16 tahtia. Matala luuttu-ostinato 3+3+2 kuin vasaranlyönnit,
      // bordun A+E ja tom. A-osa pelkkä ostinato, B-osassa hiljainen huilumelodia. Em lopussa johtaa alkuun.
      bpm: 92, swing: 0.08, bars: 16,
      phrases: {
        hA: 'Am Am G Am | F G Am Em |',
        hB: 'Am F G Am | F G Am Em |',
        mel: 'A4:8 C5:4 B4:4 | A4:12 G4:2 F4:2 | G4:8 B4:4 D5:4 | C5:4 B4:4 A4:8 | F4:8 A4:4 C5:4 | B4:8 A4:4 G4:4 | A4:6 G4:2 E4:8 | E4:12 r:4 |',
        t: 'tom:6@0.7 tom:2@0.4 tom:6@0.6 tom:2@0.35 |',
        tf: 'tom:6@0.7 tom:2@0.4 tom:3@0.5 tom:3@0.5 tom:2@0.6 |',
      },
      channels: [
        { inst: 'drone', vol: 0.3, pan: 0, vel: 0.7, parts: [[0, 'A2+E3:64 A2+E3:64 A2+E3:64 A2+E3:64']] },
        { inst: 'lute', vol: 0.45, pan: -0.2, vel: 0.65,
          voicings: { Am: 'A2 E3 A3 C4', G: 'G2 D3 G3 B3', F: 'F2 C3 F3 A3', Em: 'E2 B2 E3 G3' },
          arps: [[0, '0:3 1:3 2:2 0:3 1:3 3:2', '$hA'], [8, '0:3 1:3 2:2 3:3 2:3 1:2', '$hB']] },
        { inst: 'flute', vol: 0.5, pan: 0.25, vel: 0.6, parts: [[8, '$mel']] },
        { inst: 'drum', vol: 0.35, pan: 0, vel: 0.6, parts: [[0, '$t*3 $tf $t*3 $tf $t*3 $tf $t*3 $tf']] },
      ],
    },

    evening: {
      title: 'Iltahämärä', group: 'evening',
      // Rauhallinen ilta. C-miksolyydinen, 70 bpm, 16 tahtia: A (kysymys G:hen + vastaus C:hen) ja B.
      // Viimeinen tahti Gm -> Bb johtaa miksolyydisellä bVII-I-kadenssilla takaisin alkuun.
      bpm: 70, swing: 0.1, bars: 16,
      phrases: {
        a: 'G4:6 E4:2 G4:4 C5:4 | D5:8 Bb4:4 F4:4 | A4:6 G4:2 F4:4 A4:4 | G4:12 r:4 |',
        a2: 'G4:6 E4:2 G4:4 C5:4 | D5:6 F5:2 D5:4 Bb4:4 | A4:4 D5:4 C5:4 A4:4 | Bb4:6 D5:2 C5:8 |',
        b: 'C5:6 D5:2 C5:4 A4:4 | G4:6 A4:2 G4:4 E4:4 | F4:4 Bb4:4 D5:6 C5:2 | C5:4 E5:4 D5:8 |',
        b2: 'F5:6 E5:2 D5:4 C5:4 | D5:6 C5:2 Bb4:4 D5:4 | C5:6 A4:2 F4:4 A4:4 | Bb4:6 A4:2 G4:4 F4:4 |',
        hA: 'C Bb F C | C Bb Dm Gm:8 C:8 |',
        hB: 'F C Bb C | F Bb F Gm:8 Bb:8 |',
      },
      channels: [
        { inst: 'recorder', vol: 0.6, pan: 0.15, vel: 0.65, parts: [[0, '$a $a2 $b $b2']] },
        { inst: 'harp', vol: 0.45, pan: -0.25, vel: 0.55,
          voicings: { C: 'C3 G3 C4 E4 G4', Bb: 'Bb2 F3 Bb3 D4 F4', F: 'F2 C3 F3 A3 C4', Dm: 'D3 A3 D4 F4 A4', Gm: 'G2 D3 G3 Bb3 D4' },
          arps: [[0, '0:2 1:2 2:2 3:2 4:2 3:2 2:2 1:2', '$hA'], [8, '0:3 2:3 3:2 4:3 3:3 1:2', '$hB']] },
        { inst: 'bass', vol: 0.35, pan: 0, vel: 0.6,
          voicings: { C: 'C3 G2', Bb: 'Bb2 F2', F: 'F2 C3', Dm: 'D3 A2', Gm: 'G2 D3' },
          arps: [[0, '0:8 1:8', '$hA $hB']] },
        { inst: 'bell', vol: 0.25, pan: 0.4, vel: 0.4, parts: [[0, 'G5:16'], [8, 'C6:16@0.35']] },
      ],
    },

    merchant: {
      title: 'Kiertokauppias', group: 'merchant',
      // Kaukaa tullut kauppias. E-frygiadominantti (A-harmonisen mollin 5. moodi: E F G# A B C D),
      // 108 bpm, 16 tahtia: A (a + a') ja B (b + b'). Rummut maqsum-henkisesti (dum = tom, tak = tamb).
      bpm: 108, swing: 0.12, bars: 16,
      phrases: {
        a: 'E4:2 F4:2 G#4:2 A4:2 B4:4 A4:2 G#4:2 | A4:3 G#4:1 F4:4 E4:8 | E4:2 F4:2 G#4:2 A4:2 B4:2 C5:2 B4:2 A4:2 | D5:3 C5:1 B4:2 A4:2 B4:8 |',
        a2: 'C5:3 B4:1 A4:2 C5:2 E5:4 D5:2 C5:2 | D5:3 C5:1 B4:2 A4:2 F5:4 E5:2 D5:2 | C5:3 B4:1 A4:2 G#4:2 F4:4 G#4:2 A4:2 | G#4:3 F4:1 E4:12 |',
        b: 'A4:2 C5:2 E5:2 C5:2 A4:2 C5:2 E5:4 | D5:2 E5:2 F5:2 E5:2 D5:2 C5:2 B4:4 | A4:2 C5:2 E5:2 C5:2 A4:2 C5:2 E5:2 A5:2 | F5:4 E5:2 D5:2 C5:2 B4:2 G#4:4 |',
        b2: 'F5:3 E5:1 D5:2 F5:2 A5:4 F5:2 D5:2 | E5:3 D5:1 C5:2 B4:2 G#4:4 B4:4 | A4:3 G#4:1 A4:2 B4:2 C5:2 B4:2 A4:2 G#4:2 | B4:3 A4:1 G#4:2 F4:2 E4:4 r:4 |',
        hA: 'E F:8 E:8 E Dm:8 E:8 | Am Dm F:8 E:8 E |',
        hB: 'Am Dm:8 E:8 Am F:8 E:8 | Dm E Am:8 E:8 E |',
        d: 'tom:2@0.75 tamb:4@0.5 tamb:2@0.42 tom:4@0.62 tamb:2@0.5 hat:2@0.28 |',
        df: 'tom:2@0.75 tamb:4@0.5 tamb:2@0.42 tom:2@0.62 tom:1@0.45 tom:1@0.5 tom:1@0.55 tom:1@0.6 tamb:2@0.6 |',
      },
      channels: [
        { inst: 'lute', vol: 0.64, pan: 0.1, vel: 0.78, parts: [[0, '$a $a2 $b $b2']] },
        { inst: 'drone', vol: 0.28, pan: 0, vel: 0.7, parts: [[0, 'E2+B2:64 E2+B2:64 E2+B2:64 E2+B2:64']] },
        { inst: 'bass', vol: 0.42, pan: -0.1, vel: 0.7,
          voicings: { E: 'E2 B2', F: 'F2 C3', Dm: 'D2 A2', Am: 'A2 E2' },
          arps: [[0, '0:4 r:2 0:2 0:4 1:4', '$hA $hB']] },
        { inst: 'drum', vol: 0.4, pan: 0, vel: 0.5, parts: [[0, '$d*7 $df $d*7 $df']] },
      ],
    },

    king: {
      title: 'Kuninkaan fanfaari', group: 'king',
      // Majesteettinen keskiaikainen hovifanfaari ja marssi. D-duuri / miksolyydinen, 96 bpm, 16 tahtia.
      // A = juhlava fanfaariteema (a1 + a2), B = avara hovimodulaatio bVII:n (C) kautta takaisin D:hen.
      bpm: 96, swing: 0, bars: 16,
      phrases: {
        a1: 'D5:6 A4:2 D5:4 F#5:4 | E5:6 C#5:2 A4:4 E5:4 | D5:4 C#5:2 B4:2 F#5:4 D5:4 | B4:4 D5:4 C#5:6 A4:2 |',
        a2: 'D5:6 A4:2 D5:4 F#5:4 | G5:6 F#5:2 E5:4 D5:4 | E5:4 C#5:4 D5:4 B4:4 | G4:4 B4:4 A4:8 |',
        b1: 'G5:6 E5:2 C5:4 E5:4 | D5:6 B4:2 G4:4 B4:4 | A4:4 D5:4 F#5:6 E5:2 | E5:8 C#5:4 A4:4 |',
        b2: 'F#5:6 D5:2 B4:4 D5:4 | G5:6 F#5:2 E5:4 D5:4 | B4:4 D5:4 E5:4 C#5:4 | D5:10 r:2 A4:2 A4:2 |',
        cB: 'E5:8 G5:4 C5:4 | B4:8 D5:4 G4:4 | F#4:4 A4:4 D5:8 | C#5:8 A4:8 | D5:8 F#5:4 D5:4 | B4:8 G4:4 B4:4 | D5:4 B4:4 C#5:4 E5:4 | F#5:10 r:6 |',
        hA: 'D A Bm G:8 A:8 | D G A:8 Bm:8 G:8 A:8 |',
        hB: 'C G D A | Bm G G:8 A:8 D |',
        dm: 'kick:4@0.85 snare:3@0.55 snare:1@0.45 kick:2@0.75 tom:2@0.65 snare:4@0.65 |',
        dm2: 'kick:4@0.85 tamb:2@0.45 snare:2@0.6 kick:2@0.75 tom:2@0.65 snare:2@0.65 tamb:2@0.45 |',
        df: 'kick:4@0.85 snare:2@0.6 tom:2@0.65 snare:2@0.65 snare:1@0.5 snare:1@0.55 snare:2@0.7 tamb:2@0.65 |',
      },
      channels: [
        { inst: 'recorder', vol: 0.66, pan: 0.1, vel: 0.78, parts: [[0, '$a1 $a2 $b1 $b2']] },
        { inst: 'flute', vol: 0.44, pan: -0.25, vel: 0.62, parts: [[8, '$cB']] },
        { inst: 'lute', vol: 0.46, pan: -0.2, vel: 0.64,
          voicings: { D: 'D3 A3 D4 F#4', A: 'A2 E3 A3 C#4', Bm: 'B2 F#3 B3 D4', G: 'G2 D3 G3 B3', C: 'C3 G3 C4 E4' },
          arps: [[0, '0:4 1+2:2 3:2 0:4 2:2 1:2', '$hA'], [8, '0:2 1:2 2:2 3:2 0:2 2:2 3:2 1:2', '$hB']] },
        { inst: 'harp', vol: 0.36, pan: 0.3, vel: 0.56,
          voicings: { D: 'D3 A3 D4 F#4 A4', A: 'A2 E3 A3 C#4 E4', Bm: 'B2 F#3 B3 D4 F#4', G: 'G2 D3 G3 B3 D4', C: 'C3 G3 C4 E4 G4' },
          arps: [[0, '0:4 2:4 3:4 4:4', '$hA'], [8, '0:2 2:2 3:2 4:2 3:2 2:2 4:2 3:2', '$hB']] },
        { inst: 'drone', vol: 0.32, pan: 0, vel: 0.72, parts: [[0, 'D2+A2:64 D2+A2:64 D2+A2:64 D2+A2:64']] },
        { inst: 'bell', vol: 0.26, pan: 0.35, vel: 0.48, parts: [[0, 'D5:16'], [8, 'C5:16@0.42'], [15, 'D5:16@0.5']] },
        { inst: 'drum', vol: 0.44, pan: 0, vel: 0.6, parts: [[0, '$dm*3 $df $dm*3 $df $dm2*3 $df $dm2*3 $df']] },
      ],
    },

    shop2: {
      title: 'Kylätorin polska', group: 'shop',
      // Iloinen markkinapäivän tanssi. F-duuri, 112 bpm, 24 tahtia: A A' B.
      // Kepeä nokkahuiluteema, huilun vastamelodia A':ssa, harppu ja tamburiini.
      bpm: 112, swing: 0.14, bars: 24,
      phrases: {
        a1: 'F4:3 A4:1 C5:4 C5:2 D5:2 C5:2 A4:2 | G4:3 A4:1 G4:2 E4:2 C5:4 G4:4 | A4:3 G4:1 F4:2 A4:2 D5:4 C5:2 A4:2 | Bb4:4 D5:2 Bb4:2 C5:6 G4:2 |',
        a2: 'A4:3 Bb4:1 C5:4 F5:4 E5:2 D5:2 | D5:3 C5:1 Bb4:2 D5:2 E5:4 C5:4 | D5:2 C5:2 A4:2 F4:2 G4:2 A4:2 G4:2 E4:2 | F4:6 A4:2 F4:8 |',
        a1v: 'F4:2 G4:1 A4:1 C5:4 C5:3 D5:1 C5:2 A4:2 | G4:2 A4:1 Bb4:1 G4:2 E4:2 C5:4 G4:2 E4:2 | A4:2 Bb4:1 A4:1 F4:2 A4:2 D5:3 E5:1 D5:2 A4:2 | Bb4:2 C5:2 D5:2 Bb4:2 C5:6 A4:2 |',
        b1: 'D5:4 F5:4 E5:2 D5:2 C5:2 A4:2 | C5:4 E5:4 D5:2 C5:2 A4:4 | D5:3 E5:1 F5:2 D5:2 Bb4:4 D5:4 | C5:4 A4:2 C5:2 F5:6 E5:2 |',
        b2: 'D5:3 C5:1 Bb4:2 G4:2 Bb4:4 D5:4 | E5:3 D5:1 C5:2 G4:2 C5:4 E5:4 | F5:2 E5:2 D5:2 A4:2 D5:2 C5:2 Bb4:2 D5:2 | C5:4 G4:2 A4:2 C5:4 r:4 |',
        cA: 'A4:8 C5:8 | E5:8 C5:8 | F5:8 D5:8 | D5:8 E5:8 | F5:8 C5:8 | D5:8 E5:8 | F5:8 E5:8 | C5:8 A4:8 |',
        hA: 'F C Dm Bb:8 C:8 | F Bb:8 C:8 Dm:8 C:8 F |',
        hB: 'Dm Am Bb F | Gm C Dm:8 Bb:8 C |',
        d1: 'tamb:4@0.48 tamb:2@0.3 tamb:2@0.38 tom:4@0.55 tamb:2@0.32 tamb:2@0.42 |',
        d2: 'tom:4@0.68 tamb:2@0.36 tamb:2@0.44 tom:3@0.55 tom:1@0.35 tamb:4@0.5 |',
        df: 'tom:2@0.68 tamb:2@0.4 tom:2@0.6 tamb:2@0.42 tom:2@0.58 tom:2@0.52 tom:2@0.62 tamb:2@0.58 |',
      },
      channels: [
        { inst: 'recorder', vol: 0.58, pan: 0.12, vel: 0.72, parts: [[0, '$a1 $a2 $a1v $a2 $b1 $b2']] },
        { inst: 'flute', vol: 0.38, pan: -0.25, vel: 0.54, parts: [[8, '$cA']] },
        { inst: 'lute', vol: 0.44, pan: -0.15, vel: 0.62,
          voicings: { F: 'F3 A3 C4 F4', C: 'C3 G3 C4 E4', Dm: 'D3 A3 D4 F4', Bb: 'Bb2 F3 Bb3 D4', Am: 'A2 E3 A3 C4', Gm: 'G2 D3 G3 Bb3' },
          arps: [[0, '0:4 1+2:2 3:2 0:4 2:2 1:2', '$hA $hA $hB']] },
        { inst: 'harp', vol: 0.34, pan: 0.32, vel: 0.52,
          voicings: { F: 'F3 A3 C4 F4', C: 'G3 C4 E4 G4', Dm: 'F3 A3 D4 F4', Bb: 'F3 Bb3 D4 F4', Am: 'E3 A3 C4 E4', Gm: 'G3 Bb3 D4 G4' },
          arps: [[8, 'r:2 1:2 2:2 3:2 r:2 2:2 1:2 3:2', '$hA $hB']] },
        { inst: 'bass', vol: 0.42, pan: 0, vel: 0.68,
          voicings: { F: 'F2 C3', C: 'C3 G2', Dm: 'D3 A2', Bb: 'Bb2 F2', Am: 'A2 E3', Gm: 'G2 D3' },
          arps: [[0, '0:6 1:2 0:4 1:4', '$hA $hA $hB']] },
        { inst: 'drum', vol: 0.34, pan: 0, vel: 0.5, parts: [[0, '$d1*7 $df $d2*7 $df $d2*7 $df']] },
      ],
    },

    shop3: {
      title: 'Kievarin pillipiipari', group: 'shop',
      // Eläväinen kelttiläis-keskiaikainen kievaritanssi. E-dorinen, 108 bpm, 24 tahtia: A A' B.
      // Huilu-päämelodia, nokkahuilun vastamelodia B:ssä, luuttu-ostinato ja kevyt E+B borduna.
      bpm: 108, swing: 0.16, bars: 24,
      phrases: {
        a1: 'E5:3 D5:1 B4:2 G4:2 B4:4 E5:4 | F#5:3 E5:1 D5:2 A4:2 D5:4 F#5:4 | G5:3 F#5:1 E5:2 B4:2 E5:2 F#5:2 G5:2 E5:2 | D5:4 B4:4 C#5:6 A4:2 |',
        a2: 'B4:3 D5:1 E5:4 G5:4 F#5:2 E5:2 | D5:3 E5:1 F#5:2 D5:2 A4:4 D5:4 | B4:2 D5:2 G5:2 D5:2 E5:2 C#5:2 A4:2 B4:2 | E5:8 B4:4 G4:2 A4:2 |',
        a1v: 'E5:2 F#5:1 G5:1 E5:2 B4:2 G4:2 B4:2 E5:4 | F#5:2 G5:1 F#5:1 D5:2 A4:2 D5:2 E5:2 F#5:4 | G5:2 A5:1 G5:1 E5:2 B4:2 E5:2 F#5:2 G5:2 E5:2 | D5:3 E5:1 D5:2 B4:2 C#5:6 A4:2 |',
        b1: 'G5:4 B5:4 A5:2 G5:2 D5:4 | F#5:4 A5:4 G5:2 F#5:2 D5:4 | E5:3 F#5:1 G5:2 E5:2 B4:4 E5:4 | F#5:4 D5:2 B4:2 F#5:6 D5:2 |',
        b2: 'G5:3 F#5:1 G5:2 B5:2 A5:2 G5:2 D5:4 | E5:3 F#5:1 E5:2 C#5:2 A4:4 C#5:4 | D5:2 E5:2 F#5:2 D5:2 A5:2 F#5:2 D5:2 F#5:2 | E5:10 r:2 B4:2 D5:2 |',
        cB: 'B4:8 G4:8 | A4:8 F#4:8 | G4:8 B4:8 | B4:8 F#4:8 | B4:8 G4:8 | C#5:8 A4:8 | F#4:8 A4:8 | B4:8 G4:8 |',
        hA: 'Em D Em G:8 A:8 | Em D G:8 A:8 Em |',
        hB: 'G D Em Bm | G A Bm:8 D:8 Em |',
        d1: 'tom:3@0.68 tamb:1@0.35 tamb:2@0.4 hat:2@0.26 tom:4@0.62 tamb:2@0.42 hat:2@0.28 |',
        df: 'tom:2@0.72 tamb:2@0.42 tom:2@0.62 tom:2@0.55 tamb:2@0.46 tom:2@0.62 tom:2@0.68 tamb:2@0.6 |',
      },
      channels: [
        { inst: 'flute', vol: 0.6, pan: 0.14, vel: 0.72, parts: [[0, '$a1 $a2 $a1v $a2 $b1 $b2']] },
        { inst: 'recorder', vol: 0.36, pan: -0.26, vel: 0.56, parts: [[16, '$cB']] },
        { inst: 'lute', vol: 0.5, pan: -0.14, vel: 0.68,
          voicings: { Em: 'E3 B3 E4 G4', D: 'D3 A3 D4 F#4', G: 'G2 D3 G3 B3', A: 'A2 E3 A3 C#4', Bm: 'B2 F#3 B3 D4' },
          arps: [[0, '0:3 1:3 2:2 3:3 2:3 1:2', '$hA $hA $hB']] },
        { inst: 'drone', vol: 0.22, pan: 0, vel: 0.64, parts: [[8, 'E2+B2:64 E2+B2:64 E2+B2:64 E2+B2:64']] },
        { inst: 'bass', vol: 0.42, pan: 0, vel: 0.68,
          voicings: { Em: 'E2 B2', D: 'D3 A2', G: 'G2 D3', A: 'A2 E3', Bm: 'B2 F#2' },
          arps: [[0, '0:4 1:4 0:4 1:4', '$hA $hA $hB']] },
        { inst: 'drum', vol: 0.36, pan: 0, vel: 0.52, parts: [[0, '$d1*7 $df $d1*7 $df $d1*7 $df']] },
      ],
    },

    rain: {
      title: 'Sateinen pajapäivä', group: 'weather',
      // Rauhallinen ja hieman haikea sadekelin kappale. G-dorinen -> G-aiolinen, 78 bpm, 16 tahtia.
      // Harpun sadepisara-arpeggiot, laulava huilu, lämmin basso ja harvat kelloiskut.
      bpm: 78, swing: 0.06, bars: 16,
      phrases: {
        a1: 'D5:6 C5:2 Bb4:4 G4:4 | A4:6 G4:2 F4:4 A4:4 | G4:4 C5:4 E5:4 D5:2 C5:2 | D5:12 r:4 |',
        a2: 'F5:6 D5:2 Bb4:4 D5:4 | C5:6 A4:2 F4:4 A4:4 | G4:4 C5:4 A4:4 F4:4 | G4:12 A4:2 Bb4:2 |',
        b1: 'G5:6 F5:2 Eb5:4 Bb4:4 | D5:6 C5:2 Bb4:4 D5:4 | C5:4 A4:4 F4:4 A4:2 C5:2 | Bb4:6 A4:2 G4:8 |',
        b2: 'Eb5:6 D5:2 C5:4 G4:4 | D5:6 C5:2 Bb4:4 G4:4 | A4:4 F4:4 C5:4 A4:4 | G4:12 r:4 |',
        hA: 'Gm F C Gm | Bb F C:8 Dm:8 Gm |',
        hB: 'Eb Bb F Gm | Cm Gm Dm:8 F:8 Gm |',
      },
      channels: [
        { inst: 'flute', vol: 0.58, pan: 0.12, vel: 0.66, parts: [[0, '$a1 $a2 $b1 $b2']] },
        { inst: 'harp', vol: 0.48, pan: -0.22, vel: 0.54,
          voicings: {
            Gm: 'G3 Bb3 D4 G4 Bb4', F: 'F3 A3 C4 F4 A4', C: 'G3 C4 E4 G4 C5',
            Bb: 'F3 Bb3 D4 F4 Bb4', Dm: 'F3 A3 D4 F4 A4', Eb: 'G3 Bb3 Eb4 G4 Bb4', Cm: 'G3 C4 Eb4 G4 C5',
          },
          arps: [[0, '0:2 2:2 1:2 3:2 4:2 2:2 3:2 1:2', '$hA'], [8, '0:2 1:2 3:2 2:2 4:2 3:2 2:2 1:2', '$hB']] },
        { inst: 'bass', vol: 0.36, pan: 0, vel: 0.58,
          voicings: { Gm: 'G2 D3', F: 'F2 C3', C: 'C3 G2', Bb: 'Bb2 F2', Dm: 'D3 A2', Eb: 'Eb2 Bb2', Cm: 'C3 G2' },
          arps: [[0, '0:8 1:8', '$hA $hB']] },
        { inst: 'bell', vol: 0.24, pan: 0.38, vel: 0.38, parts: [[0, 'G5:16'], [4, 'Bb5:16@0.32'], [8, 'Eb5:16@0.35'], [12, 'G5:16@0.34']] },
      ],
    },

    snow: {
      title: 'Talvinen ahjo', group: 'weather',
      // Kuulas, kimmeltävä lumisateen kappale. A-aiolinen / C-duuri, 82 bpm, 16 tahtia.
      // Huilu, kimmeltävät kellot, harppu, lämmin luuttu ja pehmeä basso.
      bpm: 82, swing: 0.05, bars: 16,
      phrases: {
        a1: 'E5:6 D5:2 C5:4 A4:4 | B4:6 A4:2 G4:4 B4:4 | C5:4 A4:4 F4:4 A4:2 B4:2 | C5:8 G4:8 |',
        a2: 'D5:6 E5:2 F5:4 D5:4 | E5:6 D5:2 C5:4 A4:4 | B4:4 D5:4 B4:4 G4:4 | A4:12 r:4 |',
        b1: 'G5:6 E5:2 C5:4 E5:4 | D5:6 B4:2 G4:4 B4:4 | A4:4 D5:4 F5:4 E5:2 D5:2 | E5:10 C5:2 A4:4 |',
        b2: 'F5:6 E5:2 C5:4 A4:4 | E5:6 D5:2 C5:4 G4:4 | D5:4 F5:4 D5:4 B4:4 | A4:12 r:4 |',
        hA: 'Am G F C | Dm Am G:8 Em:8 Am |',
        hB: 'C G Dm Am | F C Dm:8 G:8 Am |',
      },
      channels: [
        { inst: 'flute', vol: 0.56, pan: 0.1, vel: 0.66, parts: [[0, '$a1 $a2 $b1 $b2']] },
        { inst: 'harp', vol: 0.44, pan: -0.25, vel: 0.54,
          voicings: {
            Am: 'A3 C4 E4 A4', G: 'G3 B3 D4 G4', F: 'F3 A3 C4 F4',
            C: 'G3 C4 E4 G4', Dm: 'F3 A3 D4 F4', Em: 'G3 B3 E4 G4',
          },
          arps: [[0, '0:2 1:2 2:2 3:2 2:2 1:2 3:2 2:2', '$hA $hB']] },
        { inst: 'lute', vol: 0.34, pan: 0.25, vel: 0.5,
          voicings: { Am: 'A2 E3 A3 C4', G: 'G2 D3 G3 B3', F: 'F2 C3 F3 A3', C: 'C3 G3 C4 E4', Dm: 'D3 A3 D4 F4', Em: 'E2 B2 E3 G3' },
          arps: [[8, '0:4 2:4 1:4 3:4', '$hB']] },
        { inst: 'bass', vol: 0.34, pan: 0, vel: 0.58,
          voicings: { Am: 'A2 E3', G: 'G2 D3', F: 'F2 C3', C: 'C3 G2', Dm: 'D3 A2', Em: 'E2 B2' },
          arps: [[0, '0:8 1:8', '$hA $hB']] },
        { inst: 'bell', vol: 0.28, pan: 0.36, vel: 0.4,
          parts: [[0, 'A5:8 r:8 | G5:8 r:8 | F5:8 r:8 | E5:8 r:8 |'], [8, 'C6:8 r:8 | B5:8 r:8 | A5:8 r:8 | E5:8 r:8 |']] },
      ],
    },

    noble: {
      title: 'Hovin menuetti', group: 'noble',
      // Arvokas renessanssityylinen hovipavane aatelisille ja erikoisvieraille. B-molli, 90 bpm, 16 tahtia.
      // Ylväs nokkahuilu, siro luuttu, harppu, kello ja hillitty tamburiini.
      bpm: 90, swing: 0, bars: 16,
      phrases: {
        a1: 'B4:4 D5:4 F#5:6 E5:2 | C#5:4 A4:4 F#4:4 C#5:4 | D5:4 B4:2 D5:2 G5:4 F#5:2 E5:2 | F#5:8 D5:8 |',
        a2: 'G5:4 E5:4 B4:4 E5:4 | F#5:4 D5:4 B4:4 D5:4 | C#5:4 F#5:4 E5:4 C#5:4 | B4:12 r:4 |',
        b1: 'F#5:6 G5:2 A5:4 F#5:4 | E5:6 F#5:2 E5:4 C#5:4 | D5:4 F#5:4 B4:4 D5:4 | C#5:8 A4:8 |',
        b2: 'B4:4 D5:4 G5:6 F#5:2 | F#5:4 D5:4 A4:4 D5:4 | E5:4 G5:4 F#5:4 C#5:4 | B4:12 r:4 |',
        hA: 'Bm F#m G D | Em Bm F#m:8 A:8 Bm |',
        hB: 'D A Bm F#m | G D Em:8 F#m:8 Bm |',
        dt: 'tamb:4@0.42 r:4 tamb:4@0.32 tamb:2@0.26 tamb:2@0.32 |',
      },
      channels: [
        { inst: 'recorder', vol: 0.6, pan: 0.12, vel: 0.72, parts: [[0, '$a1 $a2 $b1 $b2']] },
        { inst: 'lute', vol: 0.48, pan: -0.22, vel: 0.64,
          voicings: {
            Bm: 'B2 F#3 B3 D4', 'F#m': 'F#2 C#3 F#3 A3', G: 'G2 D3 G3 B3',
            D: 'D3 A3 D4 F#4', Em: 'E2 B2 E3 G3', A: 'A2 E3 A3 C#4',
          },
          arps: [[0, '0:4 1+2:4 3:4 2:4', '$hA'], [8, '0:2 1:2 2:2 3:2 2:2 1:2 2:2 3:2', '$hB']] },
        { inst: 'harp', vol: 0.36, pan: 0.28, vel: 0.52,
          voicings: {
            Bm: 'B3 D4 F#4 B4', 'F#m': 'A3 C#4 F#4 A4', G: 'G3 B3 D4 G4',
            D: 'A3 D4 F#4 A4', Em: 'G3 B3 E4 G4', A: 'A3 C#4 E4 A4',
          },
          arps: [[0, '0:4 2:4 3:4 1:4', '$hA $hB']] },
        { inst: 'bass', vol: 0.36, pan: 0, vel: 0.6,
          voicings: { Bm: 'B2 F#2', 'F#m': 'F#2 C#3', G: 'G2 D3', D: 'D3 A2', Em: 'E2 B2', A: 'A2 E3' },
          arps: [[0, '0:8 1:8', '$hA $hB']] },
        { inst: 'bell', vol: 0.22, pan: 0.38, vel: 0.42, parts: [[0, 'B5:16'], [8, 'D6:16@0.36']] },
        { inst: 'drum', vol: 0.26, pan: 0, vel: 0.45, parts: [[0, '$dt*16']] },
      ],
    },

    forge2: {
      title: 'Alasimen laulu', group: 'forge',
      // Voimakas ja määrätietoinen taontarytmi. D-dorinen, 100 bpm, 16 tahtia.
      // Sykkivä luuttu-ostinato, jämäkkä pajakomppi ja ylväs nokkahuiluteema B-osassa.
      bpm: 100, swing: 0.06, bars: 16,
      phrases: {
        hA: 'Dm Dm C Dm | Bb C Dm Am |',
        hB: 'Dm F C Dm | Bb C Am Dm |',
        mel: 'D5:6 F5:2 A5:4 G5:4 | F5:6 E5:2 D5:4 C5:4 | E5:4 G5:4 E5:4 C5:4 | D5:8 A4:8 | Bb4:4 D5:4 F5:4 D5:4 | C5:4 E5:4 G5:4 E5:4 | A4:4 C5:4 E5:4 C5:4 | D5:12 r:4 |',
        d1: 'kick:4@0.82 tom:2@0.55 snare:2@0.5 kick:4@0.75 tom:2@0.6 tamb:2@0.38 |',
        df: 'kick:4@0.85 snare:2@0.58 tom:2@0.65 tom:2@0.6 snare:2@0.62 tom:2@0.68 tamb:2@0.52 |',
      },
      channels: [
        { inst: 'drone', vol: 0.28, pan: 0, vel: 0.68, parts: [[0, 'D2+A2:64 D2+A2:64 D2+A2:64 D2+A2:64']] },
        { inst: 'lute', vol: 0.48, pan: -0.2, vel: 0.68,
          voicings: { Dm: 'D3 A3 D4 F4', C: 'C3 G3 C4 E4', Bb: 'Bb2 F3 Bb3 D4', Am: 'A2 E3 A3 C4', F: 'F2 C3 F3 A3' },
          arps: [[0, '0:3 1:3 2:2 0:2 2:2 3:2 1:2', '$hA'], [8, '0:3 1:3 2:2 3:3 2:3 1:2', '$hB']] },
        { inst: 'bass', vol: 0.42, pan: 0, vel: 0.7,
          voicings: { Dm: 'D2 A2', C: 'C3 G2', Bb: 'Bb2 F2', Am: 'A2 E3', F: 'F2 C3' },
          arps: [[0, '0:4 0:2 1:2 0:4 1:4', '$hA $hB']] },
        { inst: 'recorder', vol: 0.5, pan: 0.24, vel: 0.64, parts: [[8, '$mel']] },
        { inst: 'drum', vol: 0.4, pan: 0, vel: 0.6, parts: [[0, '$d1*3 $df $d1*3 $df $d1*3 $df $d1*3 $df']] },
      ],
    },

    forge3: {
      title: 'Hehkuva rauta', group: 'forge',
      // Hypnoottinen ja keskittynyt ahjotunnelma. E-aiolinen, 96 bpm, 16 tahtia.
      // Virtaava harppu + luuttu-ostinato, E+B borduna ja mystinen huiluteema B-osassa.
      bpm: 96, swing: 0.08, bars: 16,
      phrases: {
        hA: 'Em Em D Em | C D Em Bm |',
        hB: 'Em C D Em | C G Bm Em |',
        mel: 'E5:6 G5:2 B5:4 A5:4 | G5:6 E5:2 C5:8 | F#5:6 E5:2 D5:4 F#5:4 | E5:8 B4:8 | G5:6 F#5:2 E5:4 C5:4 | D5:6 B4:2 G4:4 B4:4 | F#5:4 D5:4 B4:4 D5:4 | E5:12 r:4 |',
        d1: 'tom:4@0.68 hat:2@0.26 tom:2@0.48 tom:4@0.6 hat:2@0.28 tom:2@0.5 |',
        df: 'tom:3@0.72 tom:3@0.6 tom:2@0.55 tom:2@0.62 tom:2@0.58 tom:2@0.66 hat:2@0.35 |',
      },
      channels: [
        { inst: 'drone', vol: 0.28, pan: 0, vel: 0.68, parts: [[0, 'E2+B2:64 E2+B2:64 E2+B2:64 E2+B2:64']] },
        { inst: 'harp', vol: 0.4, pan: 0.24, vel: 0.56,
          voicings: {
            Em: 'E3 G3 B3 E4', D: 'D3 F#3 A3 D4', C: 'C3 E3 G3 C4',
            Bm: 'B2 D3 F#3 B3', G: 'G3 B3 D4 G4',
          },
          arps: [[0, '0:2 2:2 1:2 3:2 2:2 3:2 1:2 2:2', '$hA $hB']] },
        { inst: 'lute', vol: 0.44, pan: -0.22, vel: 0.64,
          voicings: { Em: 'E2 B2 E3 G3', D: 'D2 A2 D3 F#3', C: 'C3 G3 C4 E4', Bm: 'B2 F#3 B3 D4', G: 'G2 D3 G3 B3' },
          arps: [[0, '0:4 r:2 1:2 2:4 1:4', '$hA $hB']] },
        { inst: 'flute', vol: 0.52, pan: 0.18, vel: 0.64, parts: [[8, '$mel']] },
        { inst: 'drum', vol: 0.36, pan: 0, vel: 0.58, parts: [[0, '$d1*3 $df $d1*3 $df $d1*3 $df $d1*3 $df']] },
      ],
    },

    masterwork: {
      title: 'Mestarin koetus', group: 'masterwork',
      // Dramaattinen ja intensiivinen mestariteoksen taontateema (kuningas & erikoishaasteet).
      // C-molli, 114 bpm, 16 tahtia. Nopea luuttu, taistelurumpu, nokkahuilu + huilu-duetto.
      bpm: 114, swing: 0.04, bars: 16,
      phrases: {
        a1: 'C5:4 Eb5:4 G5:6 F5:2 | D5:4 F5:4 Bb4:4 D5:4 | Eb5:4 C5:2 Eb5:2 Ab5:4 G5:2 F5:2 | G5:8 D5:8 |',
        a2: 'C5:4 G5:4 Eb5:4 C5:4 | D5:4 F5:4 Bb4:4 D5:4 | C5:4 F5:4 Ab5:4 F5:4 | G5:6 F5:2 D5:4 B4:4 |',
        b1: 'Ab5:6 G5:2 Eb5:4 C5:4 | G5:6 F5:2 Eb5:4 Bb4:4 | F5:4 Bb4:4 D5:4 F5:4 | Eb5:6 D5:2 C5:8 |',
        b2: 'F5:4 Ab5:4 C6:6 Bb5:2 | G5:4 Eb5:4 C5:4 Eb5:4 | D5:4 B4:4 G4:4 B4:4 | C5:12 r:4 |',
        cB: 'C5:8 Eb5:8 | Bb4:8 G4:8 | D5:8 Bb4:8 | C5:8 G4:8 | C5:8 Ab4:8 | Eb5:8 C5:8 | B4:8 G4:8 | G4:8 C5:8 |',
        hA: 'Cm Bb Ab Gm | Cm Bb Fm G |',
        hB: 'Ab Eb Bb Cm | Fm Cm G Cm |',
        d1: 'kick:3@0.86 kick:1@0.55 snare:4@0.68 kick:2@0.78 tom:2@0.66 snare:2@0.64 hat:2@0.32 |',
        df: 'kick:2@0.86 snare:2@0.68 tom:2@0.66 snare:2@0.68 tom:2@0.66 snare:2@0.72 kick:2@0.82 snare:2@0.76 |',
      },
      channels: [
        { inst: 'recorder', vol: 0.56, pan: 0.14, vel: 0.76, parts: [[0, '$a1 $a2 $b1 $b2']] },
        { inst: 'flute', vol: 0.42, pan: -0.24, vel: 0.62, parts: [[8, '$cB']] },
        { inst: 'lute', vol: 0.48, pan: -0.16, vel: 0.68,
          voicings: {
            Cm: 'C3 G3 C4 Eb4', Bb: 'Bb2 F3 Bb3 D4', Ab: 'Ab2 Eb3 Ab3 C4',
            Gm: 'G2 D3 G3 Bb3', Fm: 'F2 C3 F3 Ab3', G: 'G2 D3 G3 B3', Eb: 'Eb3 Bb3 Eb4 G4',
          },
          arps: [[0, '0:2 1:2 2:2 3:2 0:2 2:2 3:2 1:2', '$hA $hB']] },
        { inst: 'bass', vol: 0.46, pan: 0, vel: 0.74,
          voicings: { Cm: 'C2 G2', Bb: 'Bb2 F2', Ab: 'Ab2 Eb2', Gm: 'G2 D3', Fm: 'F2 C3', G: 'G2 D3', Eb: 'Eb2 Bb2' },
          arps: [[0, '0:3 0:1 0:2 1:2 0:3 0:1 1:4', '$hA $hB']] },
        { inst: 'bell', vol: 0.26, pan: 0.36, vel: 0.48, parts: [[0, 'C5:16'], [8, 'Ab5:16@0.42'], [12, 'F5:16@0.42']] },
        { inst: 'drum', vol: 0.42, pan: 0, vel: 0.64, parts: [[0, '$d1*3 $df $d1*3 $df $d1*3 $df $d1*3 $df']] },
      ],
    },

    evening2: {
      title: 'Tähdet pajan yllä', group: 'evening',
      // Lempeä tähtiyön kehtolaulu päivän päätteeksi. D-duuri / B-molli, 68 bpm, 16 tahtia.
      // Keinuva harppu, lämmin huilu, pehmeä basso ja kimmeltävät kaukaiset kellot.
      bpm: 68, swing: 0.08, bars: 16,
      phrases: {
        a1: 'F#4:6 A4:2 D5:4 F#5:4 | E5:8 C#5:4 A4:4 | D5:6 B4:2 F#4:4 B4:4 | G4:8 B4:8 |',
        a2: 'A4:6 F#4:2 D4:4 A4:4 | B4:6 D5:2 G4:4 B4:4 | A4:4 C#5:4 E5:4 C#5:4 | D5:12 r:4 |',
        b1: 'D5:6 E5:2 F#5:4 D5:4 | C#5:6 B4:2 A4:4 F#4:4 | B4:4 D5:4 G5:4 F#5:2 E5:2 | F#5:8 D5:8 |',
        b2: 'E5:6 D5:2 B4:4 G4:4 | D5:6 B4:2 F#4:4 B4:4 | G4:4 B4:4 C#5:4 E5:4 | D5:12 r:4 |',
        hA: 'D A Bm G | D G A D |',
        hB: 'Bm F#m G D | Em Bm G:8 A:8 D |',
      },
      channels: [
        { inst: 'flute', vol: 0.56, pan: 0.14, vel: 0.62, parts: [[0, '$a1 $a2 $b1 $b2']] },
        { inst: 'harp', vol: 0.46, pan: -0.24, vel: 0.52,
          voicings: {
            D: 'D3 A3 D4 F#4 A4', A: 'A2 E3 A3 C#4 E4', Bm: 'B2 F#3 B3 D4 F#4',
            G: 'G2 D3 G3 B3 D4', 'F#m': 'F#2 C#3 F#3 A3 C#4', Em: 'E2 B2 E3 G3 B3',
          },
          arps: [[0, '0:2 1:2 2:2 3:2 4:2 3:2 2:2 1:2', '$hA'], [8, '0:3 2:3 3:2 4:3 3:3 1:2', '$hB']] },
        { inst: 'bass', vol: 0.34, pan: 0, vel: 0.56,
          voicings: { D: 'D3 A2', A: 'A2 E3', Bm: 'B2 F#2', G: 'G2 D3', 'F#m': 'F#2 C#3', Em: 'E2 B2' },
          arps: [[0, '0:8 1:8', '$hA $hB']] },
        { inst: 'bell', vol: 0.24, pan: 0.38, vel: 0.36, parts: [[0, 'A5:16'], [8, 'F#5:16@0.32'], [15, 'D6:16@0.3']] },
      ],
    },

    prison: {
      title: 'Kuninkaan tyrmä', group: 'prison',
      // Synkkä ja kolkko keskiaikainen tyrmätunnelma. D-fryyginen / d-molli, 60 bpm, 16 tahtia.
      // Syvä D+A-borduna, karu harva luuttu-arpeggio, matalat kellonlyönnit ja B-osan kaihoisa huilu.
      bpm: 60, swing: 0, bars: 16,
      phrases: {
        b1: 'r:4 A4:6 F4:4 D4:2 | G4:8 Bb4:4 G4:4 | Eb4:8 F4:4 Eb4:4 | D4:10 r:6 |',
        b2: 'r:4 G4:6 F4:2 Eb4:4 | D5:6 Bb4:4 G4:6 | A4:6 G4:2 E4:8 | D4:10 r:6 |',
        hA: 'Dm Eb Dm Gm:8 Am:8 | Dm Eb Gm A |',
        hB: 'Dm Gm Eb Dm | Eb Gm Am:8 A:8 Dm |',
      },
      channels: [
        { inst: 'drone', vol: 0.34, pan: 0, vel: 0.72, parts: [[0, 'D2+A2:64 D2+A2:64 D2+A2:64 D2+A2:64']] },
        { inst: 'lute', vol: 0.42, pan: -0.22, vel: 0.56,
          voicings: {
            Dm: 'D3 A3 D4 F4', Eb: 'Eb3 Bb3 Eb4 G4', Gm: 'G2 D3 G3 Bb3',
            Am: 'A2 E3 A3 C4', A: 'A2 E3 A3 C#4',
          },
          arps: [[0, '0:4 r:2 2:2 0:4 3:2 r:2', '$hA'], [8, '0:4 1:2 2:2 0:2 3:2 2:2 r:2', '$hB']] },
        { inst: 'flute', vol: 0.52, pan: 0.2, vel: 0.6, parts: [[8, '$b1 $b2']] },
        { inst: 'bell', vol: 0.3, pan: 0.34, vel: 0.48,
          parts: [[0, 'D4:16'], [4, 'A4:16@0.44'], [5, 'Eb4:16@0.42'], [8, 'D4:16@0.5'], [10, 'Eb4:16@0.44'], [14, 'A4:16@0.4']] },
      ],
    },
  }; // END SONGS

  // ---------------------------------------------------------------------------------------------
  // MUUNNOS DATAKSI
  // ---------------------------------------------------------------------------------------------
  const BAR = 16;
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const DRUMS = ['kick', 'tom', 'snare', 'tamb', 'hat'];
  const warn = (msg) => { if (window.console) console.warn('music: ' + msg); };
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  // 'F#4' -> 66, 'Bb3' -> 58; virheellinen -> null
  function noteNum(name) {
    const m = /^([A-G])(#|b)?(-?\d)$/.exec(name);
    if (!m) return null;
    return 12 * (Number(m[3]) + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  }

  // Korvaa $nimi ja $nimi*n fraaseilla (sisäkkäin korkeintaan muutama taso).
  function expand(str, phrases, depth) {
    return String(str).replace(/\$(\w+)(?:\*(\d+))?/g, (all, name, times) => {
      const p = phrases && phrases[name];
      if (p == null) { warn('tuntematon fraasi $' + name); return ' '; }
      const body = depth < 4 ? expand(p, phrases, depth + 1) : p;
      const n = times ? Math.max(1, Number(times)) : 1;
      const parts = [];
      for (let i = 0; i < n; i++) parts.push(body);
      return ' ' + parts.join(' ') + ' ';
    });
  }

  function tokens(str, phrases) {
    return expand(str, phrases, 0).split(/\s+/).filter((t) => t.length > 0);
  }

  // Melodia-/rumpurivi -> nuotit. Palauttaa loppukohdan askelina.
  function parseLine(str, at, vel, phrases, drum, out, where) {
    let t = at;
    let len = 4;
    for (const tok of tokens(str, phrases)) {
      if (tok === '|') {
        if (t % BAR !== 0) warn(where + ': tahtiviiva askeleella ' + t);
        continue;
      }
      const m = /^([A-Za-z0-9#+]+)(?::(\d+))?(?:@(\d*\.?\d+))?$/.exec(tok);
      if (!m) { warn(where + ': outo merkintä "' + tok + '"'); continue; }
      if (m[2]) len = Math.max(1, Number(m[2]));
      const v = m[3] ? Number(m[3]) : vel;
      if (m[1] !== 'r') {
        for (const nm of m[1].split('+')) {
          const n = drum ? (DRUMS.indexOf(nm) >= 0 ? nm : null) : noteNum(nm);
          if (n == null) warn(where + ': tuntematon nuotti "' + nm + '"');
          else out.push([t, n, len, v]);
        }
      }
      t += len;
    }
    return t;
  }

  // Murtosointu/ostinato: kuvio kiertää sointujakson yli, sointu valitaan nuotin alkukohdan mukaan.
  function parseArp(at, pattern, chords, voicings, vel, phrases, out, where) {
    const spans = [];
    let t = at;
    for (const tok of tokens(chords, phrases)) {
      if (tok === '|') {
        if (t % BAR !== 0) warn(where + ': sointujen tahtiviiva askeleella ' + t);
        continue;
      }
      const m = /^([A-Za-z0-9#]+)(?::(\d+))?$/.exec(tok);
      if (!m) { warn(where + ': outo sointu "' + tok + '"'); continue; }
      const len = m[2] ? Math.max(1, Number(m[2])) : BAR;
      let notes = null;
      if (m[1] !== 'r') {
        const v = voicings && voicings[m[1]];
        if (!v) warn(where + ': tuntematon sointu "' + m[1] + '"');
        else notes = v.trim().split(/\s+/).map(noteNum).filter((n) => n != null);
      }
      spans.push([t, t + len, notes]);
      t += len;
    }
    const end = t;
    const pat = [];
    let plen = 4;
    for (const tok of tokens(pattern, phrases)) {
      if (tok === '|') continue;
      const m = /^(r|\d+(?:\+\d+)*)(?::(\d+))?(?:@(\d*\.?\d+))?$/.exec(tok);
      if (!m) { warn(where + ': outo kuvio "' + tok + '"'); continue; }
      if (m[2]) plen = Math.max(1, Number(m[2]));
      pat.push({ idx: m[1] === 'r' ? null : m[1].split('+').map(Number), len: plen, vel: m[3] ? Number(m[3]) : null });
    }
    if (!pat.length || !spans.length) return end;
    let s = at;
    let i = 0;
    let si = 0;
    while (s < end) {
      const p = pat[i % pat.length];
      i++;
      while (si < spans.length - 1 && spans[si][1] <= s) si++;
      const notes = spans[si][2];
      if (p.idx && notes && notes.length) {
        let v = p.vel != null ? p.vel : vel;
        if (p.vel == null && s % BAR === 0) v += 0.1;
        for (const k of p.idx) out.push([s, notes[k % notes.length], Math.min(p.len, end - s), v]);
      }
      s += p.len;
    }
    return end;
  }

  function build(id, def) {
    const steps = Math.max(1, Math.round(def.bars || 1)) * BAR;
    const phrases = def.phrases || {};
    const channels = (def.channels || []).map((c, ci) => {
      const out = [];
      const where = id + '/' + c.inst + '#' + ci;
      const drum = c.inst === 'drum';
      const vel = c.vel != null ? c.vel : 0.8;
      for (const p of c.parts || []) {
        parseLine(p[1], p[0] * BAR, p[2] != null ? p[2] : vel, phrases, drum, out, where);
      }
      for (const a of c.arps || []) {
        parseArp(a[0] * BAR, a[1], a[2], c.voicings || def.voicings || {}, a[3] != null ? a[3] : vel, phrases, out, where);
      }
      const notes = out
        .filter((n) => n[0] >= 0 && n[0] < steps)
        .map((n) => [n[0], n[1], Math.max(1, Math.min(n[2], steps - n[0])), Math.round(clamp01(n[3]) * 100) / 100])
        .sort((x, y) => x[0] - y[0]);
      return { inst: c.inst, vol: c.vol != null ? c.vol : 0.5, pan: c.pan || 0, notes };
    });
    return { bpm: def.bpm, swing: def.swing || 0, steps, channels, title: def.title || id, group: def.group || id };
  }

  const tracks = {};
  const order = [];
  for (const id of Object.keys(SONGS)) {
    try {
      tracks[id] = build(id, SONGS[id]);
      order.push(id);
    } catch (e) {
      warn('kappaleen ' + id + ' muunnos epäonnistui: ' + (e && e.message));
    }
  }
  S.musicTracks = tracks;
  S.musicOrder = order;
})();
