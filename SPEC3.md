# Sepän paja – laajennus 3: ääniefektit ja taustamusiikki

Pohjana SPEC.md ja SPEC2.md. Peli toimii ja on julkaistu; ÄLÄ riko mitään. Kaikki äänet
syntetisoidaan Web Audio API:lla koodissa (ei äänitiedostoja, ei ulkoisia resursseja).

Käyttäjän päätökset:
- Musiikki: keskiaikainen chiptune – retroäänillä soitettuja keskiaikaisia sävelmiä
  (dooriset/aioliset/miksolyydiset asteikot, luuttu- ja huilumaiset äänet, bordun-drone,
  tamburiini/rumpu). Ei kirkuvaa; miellyttävä kuunnella pitkään.
- Oma kappale per näkymä, pehmeät ristihäivytykset (n. 1,5 s).
- Erilliset voimakkuussäätimet musiikille ja efekteille asetusvalikossa + M mykistää kaiken;
  asetukset tallentuvat (localStorage, try/catch).

## Tiedostot ja omistajat
| Tiedosto | Omistaja |
|---|---|
| `js/audio.js` (korvaa tyngän) | AUDIO |
| `js/music.js` (UUSI) | MUSIC |
| `js/shop.js`, `js/core.js`, `index.html` | UI |

Latausjärjestys: core, data, **audio**, **music**, sprites, forge, techniques, shop, main.
(UI lisää `<script src="js/music.js"></script>` heti audio.js:n jälkeen.)
music.js asettaa vain dataa (`S.musicTracks`), ei kutsu audiota latausvaiheessa.

## AUDIO: `js/audio.js`
Säilytä nykyinen rajapinta ja laajenna:
```js
S.audio = {
  unlock(),                 // luo AudioContextin käyttäjäeleestä; voidaan kutsua monta kertaa; käynnistää nykyisen näkymän musiikin
  sfx(name, opts),          // opts {vol=1, pitch=1}; tuntematon nimi = hiljaisuus
  loop(name, on),           // 'fire', 'bellows', 'grind' – idempotentti, pehmeä sammutus
  toggleMute() -> muted, muted,
  getVol(kind) -> 0..1,     // kind 'music' | 'sfx'
  setVol(kind, v),          // tallentuu heti
  setMuted(bool),
  music(trackId|null),      // vaihda kappale ristihäivytyksellä; sama id = ei tee mitään; null = hiljaa
  current,                  // nykyisen kappaleen id
};
```
- Asetukset: localStorage `seppa_audio_v1` = `{music:0.5, sfx:0.8, muted:false}` oletuksina.
- Master → musiikkiväylä (gain) ja efektiväylä (gain). Kevyt kompressori masteriin.
- Kaikki kutsut turvallisia ennen unlockia ja ilman AudioContextia.
- **Automaattinen musiikin valinta**: rekisteröi `S.tickers`-funktio (S.tickers on core.js:n taulukko; lisää siihen ajon aikana, esim. unlockissa tai latauksessa jos olemassa), joka valitsee kappaleen näkymän mukaan:
  `title` → 'title'; `shop` → 'shop' (paitsi jos `S.shop && S.shop.current && S.shop.current.merchant` → 'merchant');
  `forge` → 'forge'; `dayEnd`, `upgrades`, `recipes` → 'evening'. Tuntematon näkymä → pidä nykyinen.
  Takomisessa musiikki hiljaisempana (−40 %), koska pajan äänet (ahjo, vasara) ovat pääosassa.
- **Sekvensseri** soittaa `S.musicTracks[id]` -muotoa (alla) lookahead-ajastuksella (setInterval ~25 ms, aikataulu ~0.12 s eteenpäin, AudioContext-ajalla), looppaa saumattomasti.
- **Soittimet** (nimet kiinteät): `lute` (näppäilty: kolmio/pulssi + nopea vaimeneminen + alipäästö), `harp` (kirkkaampi näppäily, pidempi soiminen), `flute` (pehmeä hyökkäys, kolmio/sini, vibrato), `recorder` (hieman pulssimaisempi huilu), `bass` (kolmio), `drone` (kaksi hieman epävireistä sahaa/pulssia alipäästettynä – kampiliira/säkkipilli-bordun, pitkät nuotit), `bell` (FM-kello), `drum` (perkussio: nuottiarvot `'kick'|'tom'|'snare'|'tamb'|'hat'`).
- **Efektit** – kaikki nimet joita koodi kutsuu: `whoosh, error, pickup, hammerMiss, click, hammer, clang, upgrade, hammerPerfect, angry, sizzle, happy, coin, crack, bell, dayEnd, bellows`, sekä varalle `grind, door, scroll, buy, rivet, engrave, weld, flux`. Laadukas suunnittelu: hammer = metallinen kalahdus (kohinapurske + inharmoniset osasävelet jotka soivat), pieni satunnainen pitch-vaihtelu; hammerPerfect kirkkaampi kilahdus; sizzle suodatettu kohina joka hiipuu ~1,2 s; coin kaksi kilahdusta; bell ovikello; angry/happy lyhyet "mumina"-melodiat; upgrade nouseva arpeggio; dayEnd lyhyt kadenssi; click pehmeä puinen naksahdus; error matala tylppä.
- **Loopit**: fire = matala rätisevä humina (suodatettu kohina + satunnaiset ritinät), bellows = puhallus, grind = karhea kohina. Efektiväylän kautta.

## MUSIC: `js/music.js`
```js
S.musicTracks = {
  title:    { bpm, swing: 0..0.3, steps: N /* 16 askelta per tahti; N = tahdit*16 */,
              channels: [ { inst: 'lute', vol: 0..1, pan: -1..1, notes: [[step, midi, len, vel], ...] }, ... ] },
  shop, forge, evening, merchant,
};
```
- `step` 0..N-1 (kuudestoistaosat), `midi` nuottinumero (60 = C4) tai drum-kanavalla merkkijono
  (`'kick'|'tom'|'snare'|'tamb'|'hat'`), `len` askelina, `vel` 0..1 (oletus 0.8).
- Saat kirjoittaa apufunktioita (esim. merkkijonomuotoinen nuottikirjoitus → taulukko) music.js:n sisälle, kunhan lopputulos on yllä oleva data.
- Kappaleet (alkuperäisiä sävellyksiä, ei olemassa olevia kappaleita):
  - `title` – juhlallinen, hieman haikea, 70–84 bpm, huilu + luuttu + drone, 16–24 tahtia.
  - `shop` – rento, tanssillinen kauppatunnelma, 96–112 bpm, luuttu-melodia, basso, tamburiini, 24–32 tahtia, A- ja B-osa.
  - `forge` – rytminen, ahjon tahtiin sopiva mutta ei häiritsevä, 88–100 bpm, drone + matala luuttu-ostinato + tom, 16–24 tahtia.
  - `evening` – rauhallinen iltakappale, 64–76 bpm, harppu + nokkahuilu, 16 tahtia.
  - `merchant` – eksoottisempi, frygialainen tai harmoninen molli, 100–116 bpm, luuttu + tamburiini, 16 tahtia.
- Melodiat oikeasti melodisia ja loopit saumattomia (viimeinen tahti johtaa ensimmäiseen).

## UI: `js/shop.js`, `js/core.js`, `index.html`
- index.html: `<script src="js/music.js"></script>` audio.js:n jälkeen; ohjeriville takaisin "M: äänet".
- core.js: KeyM-käsittelyyn floatText "Äänet pois" / "Äänet päällä" (S.audio.muted mukaan).
- shop.js: **Asetukset**-paneeli (overlay-dialogi) avattavissa alkuvalikosta (nappi "Asetukset") ja Escape-valikosta ("Asetukset"). Sisältö: Musiikki-liukusäädin, Efektit-liukusäädin (vedettävä hiirellä + −/+ napit, prosentti näkyvissä), Mykistä kaikki -valintaruutu, Sulje (Esc). Säätimet kutsuvat S.audio.setVol/getVol/setMuted; efektiliukua säädettäessä soita testiääni (`click` tai `hammer`) korkeintaan ~5 krt/s. Liukusäädin piirretään S.rect/S.panel-tyylillä pelin ilmeeseen sopivaksi. Kaikki fallbackein jos S.audio-funktioita puuttuu.
- Kauppiaan vierailu: varmista että `S.shop.current.merchant` on tosi kauppiaan ollessa paikalla (audio valitsee merchant-kappaleen sen perusteella); jos tila on muualla, aseta se.
- Lisää uusia sfx-kutsuja sopiviin kohtiin shop.js:ssä jos puuttuvat (ovi asiakkaan saapuessa 'door' bellin lisäksi, reseptiosto 'buy' tai 'scroll').

## Yleiset säännöt
- Vain omat tiedostot; kohdennetut muutokset olemassa oleviin (Edit). Ei uusia globaaleja (vain S.*). Ei alert/confirm/prompt.
- Teksti suomeksi, fontin merkistö (ASCII + ÄÖÅäöå… · ° ×).
- JS:ää ei voi ajaa (ei nodea eikä selainta, älä asenna/lataa mitään): tarkista sulkujen tasapaino Python-skriptillä (esim. /tmp/claude-1000/s/944710827881/scratchpad/bal.py jos olemassa) ja lue koodisi huolellisesti. Älä commitoi.
