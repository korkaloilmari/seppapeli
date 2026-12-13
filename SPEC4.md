# Sepän paja – laajennus 4: Päivän 10 kuninkaan kruunuhaaste

Pohjana `SPEC.md`, `SPEC2.md` ja `SPEC3.md` (kaikki yhä voimassa). Peli toimii: ÄLÄ riko
olemassa olevaa toimintaa, ja vanhat tallennukset (`seppa_save_v1`) pitää yhä ladata.

Käyttäjän päätökset:
- Kun päivä 10 koittaa, kuningas saapuu pajaan kahden kuninkaallisen vartijan kanssa ja
  tilaa kullasta tehdyn kruunun, jossa on jalokiviä.
- Haaste on **hyvin vaikea**: pitkä 6-vaiheinen erikoisketju, herkkä kulta-materiaali,
  tiukennetut tarkkuus-/ajoitusrajat ja uusi **Jalokivien istutus (`gemset`)** -minipeli,
  jossa jalokivet voivat haljeta virheestä.
- Kuningas tuo kuninkaallisen kullan ja jalokivet mukanaan (ei rahapula-jumia). Kulta
  avautuu samalla normaaliksi materiaaliksi tuleviin päiviin.
- Haasteen jälkeen näytetään oma lopetusruutu (`kingEnd`) kuninkaan tuomiolla (3 eri
  lopputulosta laadun mukaan) + mahdollisuus jatkaa vapaata pelaamista päivästä 11 eteenpäin.

## Tiedostot ja omistajat

Jokainen agentti muokkaa VAIN omia tiedostojaan.

| Tiedosto | Omistaja | Sisältö |
|---|---|---|
| `js/data.js` | DATA | `MATERIALS.gold`, `ITEMS.crown`, `STAGE_NAMES.gemset`, `LINES.king*`, `recipeList`/`stagesFor` tuki |
| `js/sprites.js` | SPRITES | `makeLook('king')`, `makeLook('royalGuard')`, `drawCustomer` näille, `drawItem` `'crown'` (jalokivin), `ITEM_SIZE.crown`, `drawIcon` `'crown'` & `'gem'` |
| `js/forge.js` | FORGE | `order.suppliedMaterial` (ohittaa materiaalivaiheen, 0 mk), `order.royal` (tiukempi vasarointi & muotoilu, luovutusvaroitus, kuninkaan yhteenvetonappi) |
| `js/techniques.js` | TECH | Uusi vaihe `gemset` ("Jalokivien istutus") `S.forgeKit.register`illa + `engrave` kuninkaallinen filigraanikuvio & tiukempi vaikeus kun `F.order.royal` |
| `js/shop.js` | SHOP | Päivän 10 kuninkaan saapuminen (kuningas + 2 vartijaa), tilaus, kuninkaan tuomio ilman tinkimistä, uusi scene `kingEnd`, `ensureState()` päivitys, päivän 9 vihje |
| `js/audio.js`, `js/music.js` | AUDIO | Uusi kappale `S.musicTracks.king`, uudet SFX:t (`fanfare`, `gemSet`, `gemCrack`, `crownFail`), automaattinen kappalevalinta (`kingEnd` ja `S.shop.current.king`) |
| `js/core.js`, `index.html` | DEV | Dev Mode -paneeli (`F9` / `Backquote`): rahan, päivän, maineen, kaikkien päivitysten, reseptien ja päivän 10 kuninkaan pikakäynnistyksen säätö; ohjerivi `F9: Dev` |

`js/main.js` ei tarvitse muutoksia.

---

## 1. DATA (`js/data.js`)

### 1.1 Uusi materiaali: `MATERIALS.gold`
```js
gold: {
  id: 'gold', name: 'Kulta', elat: 'kullasta', cost: 35, minRep: 60,
  colors: ['#5a3d0a', '#a87414', '#e8b62c', '#fff098'],
  heat: { lo: 0.34, hi: 0.44 },      // hyvin kapea takomisikkuna
  burn: 0.50,                         // sulaa/palaa heti jos ei varo
  cool: 0.068,                        // jäähtyy nopeasti
  quench: { temp: 0.36, time: 2.2 },
  props: { weight: 1.45, hardness: 0.12, toughness: 0.30, beauty: 1.0 },
  value: 3.2,
  heatRate: 1.55,                     // kuumenee erittäin nopeasti
  hardenable: 0.0,
  desc: 'Kuninkaallisen puhdasta kultaa. Kuumenee hetkessä ja sulaa varomattoman käsiin.',
  weld: 0.46,                         // 0.04 alle palamisrajan!
  extraStages: null,
  recipe: { price: 0, minRep: 60, source: 'king',
    desc: 'Kuninkaan hovista opittu kullantaonnan taito.' },
}
```
Huom: `source: 'king'` varmistaa, ettei kulta ilmesty tavalliseen reseptikauppaan (`'shop'`)
eikä kauppiaalle (`'merchant'`). Kun `S.data.learn('gold')` kutsutaan, `knows('gold')` on
`true` ja kulta näkyy materiaalivalikossa normaalisti (kun `minRep <= S.state.rep`, tai
kuninkaan haasteessa aina `suppliedMaterial`:na).

### 1.2 Uusi esine: `ITEMS.crown`
```js
crown: {
  id: 'crown', name: 'Kuninkaan kruunu', part: 'kuninkaan kruunun', gen: 'kuninkaan kruunun',
  group: 'koriste', basePrice: 300, minRep: 999,
  units: { min: 4, max: 4, ideal: 4 },
  hits: 24, grind: false, time: 360,
  shape: [ ... ], // 28 leveä x 12 korkea koristeellinen 5-sakara-kruunu ('#' ja '.')
  edge: null,
  wishes: ['beautiful', 'durable'],
  stages: ['heat', 'hammer', 'weld', 'shape', 'engrave', 'gemset'],
  masterOf: null,
  royalOnly: true,
  recipe: { price: 0, minRep: 999, source: 'king',
    desc: 'Kuninkaan jalokivin koristeltu kultakruunu.' },
}
```
- `shape`: 28 merkkiä leveä, 12 riviä korkea, kaikki rivit täsmälleen 28 merkkiä, vain `#` ja `.`,
  5 selkeää sakaraa yläreunassa (keskimmäinen korkein) ja kiinteä kruunukehä alareunassa.
- `minRep: 999` + `royalOnly: true` + `recipe.source: 'king'` estävät sen arpomisen tavallisille
  asiakkaille ja näkymisen reseptikaupassa.

### 1.3 `STAGE_NAMES`
Lisää `gemset: 'Jalokivet'` taulukkoon `STAGE_NAMES`.

### 1.4 `LINES.king`
Lisää `LINES.king` (olio, jossa taulukoita tai merkkijonoja suomeksi, fontin merkistössä
ASCII + ÄÖÅäöå… · ° ×; EI `–` eikä `„”`):
- `arrive`: kuninkaan saapumisrepliikki (esim. `"Seppä! Olemme kuulleet taidoistasi koko valtakunnassa."`)
- `order`: kuninkaan tilausrepliikki (kullasta tehty kruunu jalokivin, tuo itse kullan ja jalokivet, vaatii täydellisyyttä)
- `guardWarn`: vartijan lyhyt repliikki (esim. `"Kuningasta ei pidä odotuttaa, seppä."`)
- `decline`: kuninkaan reaktio jos pelaaja kieltäytyy haasteesta
- `master`: kuninkaan ylistys mestariteoksesta (laatu ≥ 85, ei rikkinäisiä jalokiviä)
- `passed`: kuninkaan arvokas hyväksyntä (laatu 65..84 tai pieni puute)
- `failed`: kuninkaan ankara hylkäys (laatu < 65 tai luovutus)
- `day9Hint`: lyhyt huhuteksti päivän 9 iltaruutuun (`"Huhu kiertää kylällä: huomenna pajaan saapuu itse kuningas..."`)

---

## 2. SPRITES (`js/sprites.js`)

### 2.1 Uudet asiakastyylit `makeLook(style)` ja `drawCustomer(ctx, x, y, look, mood, t)`
- **`makeLook('king')`**:
  - Arvokas, tunnistettava kuninkaan ulkonäkö: syvä karmiininpunainen/purppura kuninkaallinen
    viitta valkoisella kärpännahkareunuksella (pieniä mustia pisteitä), kultaiset ketjut ja
    solki rinnassa, hopeanharmaa majesteettinen parta ja hiukset, kapea kultainen otsapanta
    (hän tarvitsee uuden kruunun!).
- **`makeLook('royalGuard')`**:
  - Kiiltävä teräshaarniska kultareunuksin, punainen kuninkaallinen tabardi kultaristillä/viivalla,
    suljettu/puoliavoin kypärä korkealla punaisella töyhdöllä, pitkä pystyssä oleva hilpari/keihäs
    kultaisella nauhalla. `look.side` (`'left'` | `'right'`, valinnainen) voi kääntää keihään
    ulommalle puolelle kun vartijat seisovat kuninkaan molemmin puolin!

### 2.2 Uusi esine `drawItem(ctx, 'crown', materialId, x, y, opts)`
- Piirtää upean kultaisen (tai `materialId`-värisen) kruunun keskitettynä `(x, y)`-kohtaan.
- `ITEM_SIZE.crown = { w: 48, h: 36 }`.
- Kaareva kehä, 5 koristeellista sakaraa kärkihelmineen, syvä varjostus, kirkas kiilto.
- **Jalokivet** (piirretään kun `opts.gems !== false`):
  - Keskellä iso punainen rubiini (`#d92638` / `#ff6b7a` / `#ffe0e4`)
  - Kaksi sinistä safiiria (`#2255cc` / `#66aaff`)
  - Kaksi vihreää smaragdia (`#1f8f4a` / `#6ee095`)
  - Jos `opts.damaged` tai `(opts.quality != null && opts.quality < 45)`: himmeämpi kiilto ja
    yksi kivi vinossa/halki.
  - Jos `opts.quality >= 85`: ylimääräiset pienet valkoiset kiiltotähdet jalokivissä.

### 2.3 Uudet ikonit `drawIcon(ctx, name, x, y)` (9×9)
- `'crown'`: pieni kultainen 3-sakarainen kruunu.
- `'gem'`: pieni fasetoitu punainen/kirkas jalokivi.

---

## 3. FORGE (`js/forge.js`)

### 3.1 Kuninkaan toimittama materiaali (`order.suppliedMaterial`)
- Jos `order.suppliedMaterial` on tosi (esim. `{ item: 'crown', material: 'gold', suppliedMaterial: true, royal: true }`):
  - `F.matId` lukitaan `order.material`:iin (`'gold'`), `F.units = F.uIdeal`, `F.cost = 0`.
  - `'material'`-vaihe ohitetaan kokonaan (`F.phases` alkaa suoraan `'heat'`:sta).
  - Huom: jos `F.phases` lasketaan `chainFor(F.matId, false)`:lla, poista `'material'` alusta kun
    `order.suppliedMaterial` on tosi.

### 3.2 Kuninkaallinen vaikeustaso (`order.royal`)
Kun `F.order && F.order.royal` on tosi:
- **Vasarointi (`PH.hammer`)**:
  - Rengas kutistuu 22 % nopeammin (eli rengasaika × 0.80).
  - Täydellisen/hyvän ajoitusikkuna 18 % kapeampi (kerroin × 0.82).
- **Muotoilu (`PH.shape`)**:
  - Lopullinen tarkkuuspisteytys hieman tiukempi (esim. virheelliset/puuttuvat ruudut sakottavat
    1.15×), jotta täydellinen kruunumuoto vaatii huolellisuutta.
- **Luovutusdialogi (`drawConfirm`)**:
  - Teksti: `"Kuningas ei suvaitse luovuttamista! Haaste päättyy tappioon."`
- **Yhteenvetoruutu (`drawSummary`)**:
  - Nappi: `'Esittele kuninkaalle (Enter)'` (tavallisen `'Vie asiakkaalle (Enter)'` sijaan).
  - Näyttää selkeästi `"Kuninkaan kulta ja jalokivet"` kulujen tilalla.

### 3.3 `S.forgeKit`
Varmista että `S.forgeKit` toimii saumattomasti `gemset`-vaiheen kanssa (kaikki tarvittavat apurit
ovat jo olemassa: `register`, `endPhase`, `addFlaw`, `hasFlaw`, `flawPenalty`, `scoreWeight`,
`clicked`, `held`, `key`, `keyHeld`, `mouseIn`, `btn`, `txt`, `label`, `rightPanel`, `sfx`,
`burst`, `spawn`, `shake`, `floatT`, `AREA`, `PANEL`, `clamp`, `lerp`, `rnd`, `F`).

---

## 4. TECH (`js/techniques.js`)

### 4.1 Uusi vaihe: `gemset` – Jalokivien istutus
Rekisteröidään `S.forgeKit.register('gemset', def)`:
- `label: 'Jalokivien istutus'`, `short: 'Jalokivet'`, `station: 'bench'`, `needsHeat: false`.
- `scoreWeight('gemset', 0.30, { beauty: 1.0, durability: 0.35 })`.
- Virheet `flawPenalty`:
  - `'Haljennut jalokivi'`: laatu -14, kestävyys -6
  - `'Vino jalokivi'`: laatu -8, kestävyys -4
  - `'Puuttuva jalokivi'`: laatu -16, kestävyys -5
  - `'Naarmu istutuksessa'`: laatu -5, kestävyys -2

Mekaniikka (5 jalokiveä: 0 = Smaragdi, 1 = Safiiri, 2 = Kuninkaan rubiini [vaikein], 3 = Safiiri, 4 = Smaragdi):
- Pelaajalla on **2 varakiveä** (`spares = 2`), jotka näkyvät oikeassa paneelissa.
- Pelialueen yläosassa näkyy kultaisen kruunun etuosa ja kaikki 5 pesää (jo istutetut kivet kimaltelevat).
- Keskellä on suurennettu työskentelyalue aktiiviselle pesälle:
  - **Alivaihe A – Asettelu (`place`)**:
    - Jalokivi liikkuu hiiren mukana mutta siihen vaikuttaa jatkuva hienovarainen käden tärinä /
      heilunta (kaksi eri taajuuden siniaaltoa; keskimmäisellä rubiinilla voimakkaampi).
    - Pesän keskellä näkyy kohderengas; kun kivi on riittävän lähellä keskustaa, rengas hohtaa
      vihreänä/kultaisena.
    - Klikkaus (tai Välilyönti) laskee kiven pesään:
      - Etäisyys ≤ 5 px → Täydellinen asettelu! (`gemSet`-ääni, siirtyy kynsien taivutukseen).
      - Etäisyys 5..12 px → Hiukan vino (siirtyy kynsiin, mutta kiven pistekatto alenee, > 9 px → virhe `'Vino jalokivi'`).
      - Etäisyys > 12 px → Lipeää! Jos > 20 px, kivi halkeaa (`gemCrack`, käyttää varakiven tai jos varakivet 0 → `'Haljennut jalokivi'` ja pesä jää puutteelliseksi `'Puuttuva jalokivi'`); 12..20 px → `'Naarmu istutuksessa'` ja kivi pitää asettaa uudelleen.
  - **Alivaihe B – Kultakynsien taivutus (`prong`)**:
    - Kiven ympärillä on 4 kultakynttä (ylä, oikea, ala, vasen), jotka taivutetaan järjestyksessä.
    - Pidä hiiren nappi tai Välilyönti pohjassa → painemittari nousee nopeasti (kiven kovuudesta/koosta riippuen 1.1–1.55 / s; rubiinilla nopein ja kapein ikkuna!).
    - Vapauta oikealla vihreällä alueella (leveys 0.14–0.20, rubiinilla 0.13):
      - Osuma keskelle vihreää → täydellinen taivutus (`gemSet` + kultakipinä).
      - Liian aikaisin (alle vihreän) → kynsi jää löysäksi (`click`, -6 p kiveltä, pitää yrittää kynsi uudelleen).
      - **Liian myöhään (punainen alue, yli vihreän)** → **JALOKIVI HALKEAA!** (`gemCrack`, `shake(5)`, värillinen sirpalepurske). Jos varakiviä jäljellä: varakivi kuluu, palataan saman pesän `place`-vaiheeseen (`floatT('Varakivi käytetty!', ...)`). Jos varakivet loppu: `addFlaw('Haljennut jalokivi')`, pesä merkitään haljenneeksi ja siirrytään seuraavaan pesään.
- Kun kaikki 5 pesää on käyty läpi, lasketaan kokonaispisteet 0..100 ja kutsutaan `endPhase('gemset', score, notes)`.
- Oikeassa paneelissa: kiven nimi, edistyminen (esim. `Kivi 3/5`), varakivet, ohje nykyiselle alivaiheelle.

### 4.2 Kaiverrus (`engrave`) kuninkaalliselle kruunulle
- Jos `F.itemId === 'crown'` tai `(F.order && F.order.royal)`:
  - Käytä kruunulle omaa juhlallista kuninkaallista filigraanikuviota (kruunukaaret + lilja/spiraali)
    ja tiukenna sallittua poikkeamaa / lipsahdusnopeusrajaa ~15 %!

---

## 5. SHOP (`js/shop.js`)

### 5.1 Tila (`ensureState`)
- Lisää `st.kingChallenge = st.kingChallenge || null` (`null` | `'master'` | `'passed'` | `'failed'`).
- Lisää `st.royalTitle = st.royalTitle || null` (`null` | `'Kuninkaan kruunuseppä'`).
- Vanhat tallennukset latautuvat normaalisti (`kingChallenge: null`). Jos vanha tallennus on jo
  päivässä ≥ 10, kuninkaan haaste käynnistyy seuraavan päivän alussa (tai heti shop-scenessä kun
  `day >= 10 && !kingChallenge`).

### 5.2 Päivän 9 vihje (`dayEnd`)
- Kun `S.state.day === 9 && !S.state.kingChallenge`, näytä päivän lopun yhteenvedossa
  kultareunainen ilmoitus: `LINES.king.day9Hint` (`"Huhu kiertää kylällä: huomenna pajaan saapuu itse kuningas..."`).

### 5.3 Päivän 10 kuninkaan saapuminen (`shop`-scene)
- Päivän alussa, kun `S.state.day >= 10 && !S.state.kingChallenge`:
  - Ohitetaan kiertelevä kauppias tälle päivälle.
  - Luodaan kuninkaan vierailu:
    - `S.shop.current = { king: true, customer: kingCustomer, order: kingOrder, guards: [leftGuard, rightGuard], ... }`
    - `kingCustomer`: `name: 'Kuningas'`, `type: 'Kuningas'`, `look: makeLook('king')`, `mood: 'neutral'`,
      `maxPatience: 900`, `patience: 900` (pitkä odotus, ei lopu kesken normaalin taonnan).
    - `leftGuard`: `makeLook('royalGuard')` (esim. `side: 'left'`), `rightGuard`: `makeLook('royalGuard')` (`side: 'right'`).
    - `kingOrder`: `{ item: 'crown', material: 'gold', suppliedMaterial: true, royal: true, repair: false, wishes: ['beautiful', 'durable'], customer: kingCustomer }`.
  - Piirto tiskin takana: kuningas keskellä, kaksi vartijaa hänen molemmin puolin (esim. `x - 86` ja `x + 86`, astuvat sisään yhtä aikaa kuninkaan kanssa!).
  - Saapuessa soitetaan `S.audio.sfx('fanfare')` (ja ovikello/ovi).
  - Tilauskortissa selkeästi: **"KUNINKAALLINEN KÄSKY"**, esine `"Kuninkaan kruunu"`, `"Kulta ja jalokivet kuninkaalta"`, toiveet `"Kaunis, Kestävä"`, `"Äärimmäinen haaste"`.
  - Napit:
    - **"Otan haasteen vastaan"** → `S.setScene('forge', { order: kingOrder, onDone: onKingForgeDone })`
    - **"Kieltäydy"** → avaa vahvistuksen tai vaatii toisen klikkauksen ("Oletko varma? Päätät haasteen tappioon.") → merkitsee `kingChallenge = 'failed'`, siirtyy `kingEnd`-sceneen (`{ outcome: 'failed', declined: true, result: null }`).

### 5.4 Kuninkaan tuomio (ei tinkimistä)
- Kun `onKingForgeDone(result)` palaa:
  - Jos `result === null` (pelaaja luovutti forgessa): `outcome = 'failed'`, kuningas sanoo `LINES.king.failed`, sitten nappi `"Kuninkaan tuomio"` → `S.setScene('kingEnd', ...)`.
  - Muuten kuningas tarkastelee valmista kruunua tiskin päällä (`S.spr.drawItem(ctx, 'crown', 'gold', ...)`):
    - Tarkista haljenneet/puuttuvat jalokivet: `const gemBad = result.flaws.some(f => f.indexOf('jalokivi') >= 0)`.
    - **Mestariteos (`'master'`)**: `result.quality >= 85 && !gemBad`
      - Palkkio: `+800 mk`, maine `+25` (clamp 0..100), `st.royalTitle = 'Kuninkaan kruunuseppä'`, `S.data.learn('gold')`, `sfx('fanfare')` + kultapartikkelit.
    - **Hyväksytty (`'passed'`)**: `result.quality >= 65`
      - Palkkio: `+450 mk`, maine `+12` (clamp 0..100), `S.data.learn('gold')`, `sfx('happy')` + `sfx('coin')`.
    - **Hylätty (`'failed'`)**: `result.quality < 65`
      - Palkkio: `0 mk`, maine `-15` (clamp 0..100), `S.data.learn('gold')` (kullantaonnan oppi jää käsiin), `sfx('crownFail')`.
    - `st.kingChallenge = outcome`, päivitä tilastot (`served`, `earned`, `best`, `today.log`), `S.save.write()`.
    - Kuningas lausuu tuomiorepliikkinsä (`LINES.king[outcome]`), pelaaja klikkaa **"Kuninkaan tuomio"** → `S.setScene('kingEnd', { outcome, result, reward, repDelta, unlockedGold, declined: false })`.

### 5.5 Uusi scene: `S.scenes.kingEnd`
- Juhlallinen koko ruudun lopetusnäkymä (taustalla paja himmennettynä + kulta- tai kivikehyksinen paneeli).
- Otsikko ja väritys lopun mukaan:
  - `'master'`: **`KUNINKAAN KRUUNUSEPPÄ!`** (kultainen, kipinöitä!)
  - `'passed'`: **`KRUUNU HYVÄKSYTTY`** (lämmin kulta/vihreä)
  - `'failed'`: **`KUNINKAAN PETTYMYS`** (tumma punainen/harmaa)
- Keskellä vasemmalla: valmis kruunu isolla (`scale: 2`, jos `result`), laatu ja virheet.
- Oikealla: kuninkaan tuomio, palkkiot (markat, maine, uusi arvonimi, `"Kulta avattu materiaaliksi!"`), sekä 10 päivän seppäuran tilastot (palvellut asiakkaat, tienatut markat, paras työ, nykyinen maine).
- Alhaalla kaksi nappia:
  - **`Jatka vapaata peliä (Päivä 11)`**: asettaa `st.day = Math.max(st.day + 1, 11)`, nollaa päivän kellon ja `today`-laskurit, tallentaa, siirtyy `shop`-sceneen.
  - **`Alkuvalikko`**: tallentaa ja siirtyy `title`-sceneen.
- HUD: jos `st.royalTitle` on asetettu, arvonimenä voidaan näyttää `st.royalTitle`!

---

## 6. AUDIO & MUSIC (`js/audio.js`, `js/music.js`)

### 6.1 `js/music.js` – uusi kappale `S.musicTracks.king`
- Majesteettinen keskiaikainen hovifanfaari/marssi: 94–100 bpm, 16 tai 24 tahtia, saumaton looppi.
- Soittimet: `recorder`/`flute` (juhlava fanfaarimelodia), `harp`/`lute` (arvokas säestys), `drone` (syvä bordun), `drum` (juhlallinen marssirytmi `kick`, `snare`, `tom`, `tamb`).
- Lisää `tracks.king` `S.musicTracks`-olioon.

### 6.2 `js/audio.js`
- Lisää `SFX`-taulukkoon:
  - `fanfare`: juhlallinen keskiaikainen 4-sävelinen torvifanfaari (puhallinmainen pulssi/saha alipäästettynä, nouseva kvintti + oktaavi).
  - `gemSet`: kirkas kristallimainen kilahdus (korkea sini/kolmio + harmoninen kimalle).
  - `gemCrack`: terävä lasimainen/kristallinen räsähdys (lyhyt korkeapäästetty kohina + nopea alas putoava särö).
  - `crownFail`: matala, vakava laskeva vaskikadenssi.
- Päivitä `autoTick()` / kappaleen valinta:
  - `S.scene === 'kingEnd'` → `'king'`
  - `S.scene === 'shop' && S.shop && S.shop.current && S.shop.current.king` → `'king'`
  - (Kaikki muut säännöt ennallaan.)

---

## 7. DEV (`js/core.js`, `index.html`) – Dev Mode

Pelaajalle (kehittäjälle) tarkoitettu sisäänrakennettu säätöpaneeli testaukseen, toimii
kaikissa näkymissä (`title`, `shop`, `forge`, `dayEnd`, `upgrades`, `recipes`, `kingEnd`):

- **Avaus / sulku**: näppäin **`F9`** (sekä vaihtoehtoisesti **`Backquote`** `§`/`~`) avaa ja
  sulkee Dev Mode -paneelin. Kun paneeli on auki, `Escape` sulkee sen.
- **Syötteen esto**: kun Dev Mode -paneeli on auki (`S.devOpen === true`), `core.js`:n
  pääsilmukka pysäyttää taustascenen `update(dt)`-kutsut (ja tickerit), piirtää taustascenen
  normaalisti, himmentää ruudun (`rgba(0,0,0,0.65)`) ja piirtää Dev Mode -paneelin päällimmäiseksi
  niin, etteivät klikkaukset mene läpi peliin.
- **Säädettävät asiat** (selkeä, siisti pikselipaneeli n. 520×300 keskellä ruutua):
  1. **Päivä**: näytä `S.state.day`, napit `-1`, `+1`, `Pv 9`, **`Pv 10 (Kuningas)`**
     (asettaa `day = 10`, `clock = 480`, `kingChallenge = null`, ja jos ollaan pelissä,
     tarjoa nappi **`Käynnistä päivä`** joka siirtyy `S.setScene('shop')`:iin, jotta kuningas
     saapuu heti!).
  2. **Rahat**: näytä `S.fmtMoney(S.state.money)`, napit `-100`, `+100`, `+1000`, `0 mk`.
  3. **Maine**: näytä `S.state.rep / 100`, napit `-10`, `+10`, `Max`.
  4. **Päivitykset**: listaa kaikki `S.data.UPGRADES`-avaimet (9 kpl, 2 sarakkeessa), jokaiselle
     nimi, nykyinen taso `0..3` ja `-` / `+` napit, sekä pikanapit **`Kaikki 0`** ja **`Kaikki MAX`**.
  5. **Pikatestaus & tallennus**:
     - **`Opi kaikki reseptit`** (kutsuu `S.data.learn` kaikille `ITEMS`- ja `MATERIALS`-avaimille)
     - **`Nollaa kuningas`** (`S.state.kingChallenge = null; S.state.royalTitle = null`)
     - **`Tallenna`** (`S.save.write()` + `floatText('Tallennettu!', ...)`)
     - **`Sulje (F9)`**
- Puolustava koodi: varmista että `S.state` ja `S.state.upgrades` ovat olemassa ennen muokkausta.
- `index.html`: lisää alareunan ohjeriville ` · F9: Dev`.

---

## Yleiset säännöt agenteille
- Muokkaa VAIN omia tiedostojasi kohdennetusti (`edit_file`).
- Ei uusia globaaleja (kaikki `S.*`-oliossa, tiedosto `(() => { ... })();`-kääreessä).
- Kaikki pelaajalle näkyvä teksti suomeksi, vain fontin merkistössä (ASCII + ÄÖÅäöå… · ° ×; EI `–` eikä `„”`).
- Puolustava koodi: fallbackit jos toisen moduulin uusi kenttä puuttuu.
- Tarkista lopuksi muokkaamasi tiedoston sulkujen ja merkkijonojen tasapaino Pythonilla (esim. yksinkertainen lukutarkistus / Python-skripti) äläkä commitoi.
