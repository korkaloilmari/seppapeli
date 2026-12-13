# Sepän paja – laajennus 5: 10 päivän kampanja-aikataulu ja 4 uniikkia erikoishahmoa

Pohjana `SPEC.md`, `SPEC2.md`, `SPEC3.md` ja `SPEC4.md`. Vanhat tallennukset (`seppa_save_v1`)
latautuvat yhä ongelmitta.

## 10 päivän aikataulu

| Päivä | Tapahtuma |
|---|---|
| 1 | Normaali avauspäivä (ei erikoishahmoa, ei kauppiasta) |
| **2** | **Sanansaattaja** – *Kilpakenkä* (`courierShoe`, rauta) · **Aikahaaste** (≤ 75 s, laatu ≥ 60) |
| **3** | **Kiertelevä kauppias** (varma vierailu) |
| **4** | **Turnajaisritari** – *Turnajaispeitsi* (`lanceTip`, teräs) · **Virheetön & terävä** (0 puutetta, terävyys ≥ 78, laatu ≥ 70) |
| **5** | **Kiertelevä kauppias** (varma vierailu) |
| **6** | **Luostarin apotti** – *Alttarimalja* (`chalice`, hopea) · **Mestarillinen kauneus** (kauneus ≥ 80, laatu ≥ 72) |
| **7** | **Kiertelevä kauppias** (varma vierailu) |
| **8** | **Kuninkaan hovimarsalkka** – *Hovimarsalkan miekka* (`marshalBlade`, damaskoteräs) · **Kuninkaan esikoe** (laatu ≥ 75, tiukennettu vaikeus) |
| **9** | **Kiertelevä kauppias** (varma vierailu) + illan huhuvihje kuninkaasta |
| **10** | **Kuningas + 2 vartijaa** – *Kuninkaan kruunu* (`crown`, kulta + jalokivet) |
| 11+ | Vapaa peli: kauppias ~kerran 2 päivässä |

Kaikki 4 uutta erikoisesinettä ovat `specialOnly: true`, `minRep: 999`, `recipe: null` –
ne eivät jää tavallisiksi resepteiksi eivätkä ilmesty tavallisille asiakkaille tai kauppaan.
Kukin erikoishahmo tuo materiaalit mukanaan (`suppliedMaterial: true`, 0 mk).

## Tiedostot ja omistajat

| Tiedosto | Omistaja | Sisältö |
|---|---|---|
| `js/data.js` | DATA | 4 uutta esinettä (`courierShoe`, `lanceTip`, `chalice`, `marshalBlade`), `SPECIALS` (päivien 2/4/6/8 määrittelyt ja repliikit), `knows`/`recipeList` suojaus |
| `js/sprites.js` | SPRITES | 4 uutta asiakastyyliä (`courier`, `joustKnight`, `abbot`, `marshal`), 4 uutta `drawItem`-spriteä + `ITEM_SIZE` |
| `js/forge.js` | FORGE | `order.timeLimit` (ajastin), `order.special` (UI & `Tilaajan materiaali`), `order.challengeDiff` (porrastettu vaikeus päivän 8 esikokeelle) |
| `js/shop.js` | SHOP | Päivien 2/4/6/8 erikoishahmojen vierailu & arviointi (ei tinkimistä), päivien 3/5/7/9 varma kauppias, `ensureState().specialsDone`, suodatus `specialOnly` |
| `js/core.js` | DEV | Dev Mode: `Nollaa haasteet` (nollaa `kingChallenge`, `royalTitle`, `specialsDone`, `merchant`) |

---

## 1. DATA (`js/data.js`)

### 1.1 Neljä uutta uniikkia esinettä (`ITEMS`)
Kaikilla: `minRep: 999`, `recipe: null`, `masterOf: null`, `specialOnly: true`.
Jokaisen `shape`-taulukon kaikki rivit saman pituisia (`'#'` ja `'.'`, max 40×14, ei yksittäisiä irrallisia `#`-pisteitä).

1. **`courierShoe`** – *Kilpakenkä* (`part: 'kilpakengän'`, `gen: 'kilpakengän'`, `group: 'arki'`):
   - `basePrice: 45`, `units: { min: 2, max: 2, ideal: 2 }`, `hits: 8`, `grind: false`, `time: 75`
   - `stages: ['heat', 'hammer', 'shape', 'quench']`
   - `shape`: siro, kevyt juoksuhevosenkenkä (~14×10), `edge: null`, `wishes: ['fast', 'light']`.
2. **`lanceTip`** – *Turnajaispeitsi* (`part: 'turnajaispeitsen'`, `gen: 'turnajaispeitsen'`, `group: 'ase'`):
   - `basePrice: 110`, `units: { min: 3, max: 3, ideal: 3 }`, `hits: 14`, `grind: true`, `time: 140`
   - `stages: ['heat', 'hammer', 'shape', 'quench', 'grind']`
   - `shape`: pitkä, terävä uurrettu peitsenkärki (~30×9), `edge`: terän ylä- ja alareunan pisteet kärkeen ja takaisin (kuten miekassa), `wishes: ['sharp', 'durable']`.
3. **`chalice`** – *Alttarimalja* (`part: 'alttarimaljan'`, `gen: 'alttarimaljan'`, `group: 'koriste'`):
   - `basePrice: 160`, `units: { min: 3, max: 3, ideal: 3 }`, `hits: 12`, `grind: false`, `time: 180`
   - `stages: ['heat', 'dish', 'shape', 'engrave']`
   - `shape`: leveä pikari / alttarimalja jalustoineen (~16×12), `edge: null`, `wishes: ['beautiful']`.
4. **`marshalBlade`** – *Hovimarsalkan miekka* (`part: 'hovimarsalkan miekan'`, `gen: 'hovimarsalkan miekan'`, `group: 'ase'`):
   - `basePrice: 240`, `units: { min: 4, max: 4, ideal: 4 }`, `hits: 20`, `grind: true`, `time: 280`
   - `stages: ['heat', 'weld', 'shape', 'quench', 'grind', 'engrave']` (damaskoteräs lisää `fold` heti `heat`:in jälkeen → 7 vaihetta!)
   - `shape`: pitkä, koristeellinen ritarimiekka (~36×9), `edge`: terän reunapisteet, `wishes: ['sharp', 'beautiful']`.

### 1.2 `S.data.SPECIALS` (avain päivänumero 2, 4, 6, 8)
```js
const SPECIALS = {
  2: {
    day: 2, id: 'courier', name: 'Sanansaattaja', title: 'Kuninkaan postiratsastaja',
    style: 'courier', item: 'courierShoe', material: 'iron',
    badge: 'AIKAHAASTE',
    ruleText: 'Valmiiksi alle 1:15 · Laatu >= 60',
    timeLimit: 75, minQuality: 60, maxFlaws: null, minSharp: null, minBeauty: null, challengeDiff: 0,
    reward: 110, repPass: 10, repFail: -2,
    lines: { arrive, order, pass, fail, decline },
  },
  4: {
    day: 4, id: 'joustKnight', name: 'Sir Valdemar', title: 'Turnajaisritari',
    style: 'joustKnight', item: 'lanceTip', material: 'steel',
    badge: 'VIRHEETÖN TERÄ',
    ruleText: '0 puutetta · Terävyys >= 78 · Laatu >= 70',
    timeLimit: null, minQuality: 70, maxFlaws: 0, minSharp: 78, minBeauty: null, challengeDiff: 0,
    reward: 220, repPass: 12, repFail: -3,
    lines: { arrive, order, pass, fail, decline },
  },
  6: {
    day: 6, id: 'abbot', name: 'Apotti Tuomas', title: 'Luostarin apotti',
    style: 'abbot', item: 'chalice', material: 'silver',
    badge: 'MESTARILLINEN KAUNEUS',
    ruleText: 'Kauneus >= 80 · Laatu >= 72',
    timeLimit: null, minQuality: 72, maxFlaws: null, minSharp: null, minBeauty: 80, challengeDiff: 0,
    reward: 320, repPass: 14, repFail: -3,
    lines: { arrive, order, pass, fail, decline },
  },
  8: {
    day: 8, id: 'marshal', name: 'Hovimarsalkka', title: 'Kuninkaan hovimarsalkka',
    style: 'marshal', item: 'marshalBlade', material: 'damascus',
    badge: 'KUNINKAAN ESIKOE',
    ruleText: 'Laatu >= 75 · Damaskoteräs',
    timeLimit: null, minQuality: 75, maxFlaws: null, minSharp: null, minBeauty: null, challengeDiff: 0.5,
    reward: 480, repPass: 16, repFail: -4,
    lines: { arrive, order, pass, fail, decline },
  },
};
```
Vie `SPECIALS` `S.data`-oliossa. Kaikki tekstit suomeksi, fontin merkistössä (ASCII + ÄÖÅäöå… · ° ×; EI `–` eikä `„”`).
Varmista ettei `knows(id)` palauta `true` `specialOnly`-esineille (jotta ne eivät koskaan päädy normaaleiksi resepteiksi).

---

## 2. SPRITES (`js/sprites.js`)

### 2.1 Neljä uutta asiakastyyliä (`makeLook` & `drawCustomer`)
- `'courier'`: vihreä/ruskea matkatakki, nahkainen postilaukku hihnalla rinnan yli, sulkahattu, reipas nuori ilme.
- `'joustKnight'`: kiiltävä hopeoitu haarniska, sinikultainen viitta, turnajaiskypärä korkealla sinivalkoisella sulkatöyhdöllä.
- `'abbot'`: tummanruskea luostarikaapu hupulla/kauluksella, kultainen risti kaulassa, harmaa tonsuuri-tukka, rauhallinen arvokas ilme.
- `'marshal'`: tummansininen/karmiininpunainen hoviunivormu, kultaiset epoletit ja rintaketju, siisti hopeanharmaa parta/viikset, arvokas upseerilakki/paljas pää.

### 2.2 Neljä uutta esinespriteä (`drawItem` & `ITEM_SIZE`)
- `'courierShoe'` (`ITEM_SIZE.courierShoe = [34, 34]`): kapea, virtaviivainen kilpahevosenkenkä kiiltävillä naulanrei'illä ja uurteella.
- `'lanceTip'` (`ITEM_SIZE.lanceTip = [64, 22]`): pitkä terävä turnajaispeitsen kärki, keskiharu ja koristeltu kiinnitysholkki.
- `'chalice'` (`ITEM_SIZE.chalice = [34, 44]`): hopeinen alttarimalja, leveä kuppi kaiverrusvyöllä, sorvattu varsi ja leveä jalusta.
- `'marshalBlade'` (`ITEM_SIZE.marshalBlade = [68, 22]`): pitkä damaskoteräsmiekka aaltokuviolla, kultaisella kaarevalla väistimellä ja jalokiviponnella.

---

## 3. FORGE (`js/forge.js`)

- **`order.timeLimit`** (luku sekunteina, esim. `75`):
  - Näytä jäljellä oleva aika selkeästi yläreunassa/oikeassa paneelissa (esim. `Aikaraja 0:42`, vilkkuu punaisena kun `< 15 s`, ja `"AIKA LOPPUI!"` jos `F.time > order.timeLimit`).
- **`order.special`**:
  - Kun `order.suppliedMaterial` on tosi ja `!order.royal`, yhteenvetoruudussa näytetään `"Tilaajan materiaali"` kulujen tilalla.
  - Kun `order.special` ja `!order.royal`, yhteenvetoruudun nappi on `'Esittele tilaajalle (Enter)'` (ja luovutusdialogi kertoo että erikoishaaste epäonnistuu).
- **`order.challengeDiff`** (0..1, esim. 0.5 päivän 8 hovimarsalkalla):
  - `PH.hammer.ringTime()` ja `PH.hammer.winScale()` voivat käyttää `order.royal ? 0.80 : (diff ? lerp(1, 0.85, diff) : 1)` ja `order.royal ? 0.82 : (diff ? lerp(1, 0.88, diff) : 1)`.
  - `shapeScore()` käyttää `order.royal ? 1.15 : (diff ? 1 + 0.1 * diff : 1)`.

---

## 4. SHOP (`js/shop.js`)

### 4.1 Tila (`ensureState`)
- Lisää `st.specialsDone = st.specialsDone || {}` (avain päivä `'2'|'4'|'6'|'8'`, arvo `'pass'|'fail'|'decline'`).
- Suodata `specialOnly`-esineet pois `genOrder()`, `pickBlueprint()` ja reseptilistoista.

### 4.2 Deterministinen kauppias päivinä 3, 5, 7, 9
- `rollMerchant()`:
  - Päivänä 1: kauppias EI tule.
  - Päivinä `3, 5, 7, 9`: kauppias tulee **varmasti** (100 %, jos ei ole jo käynyt tänä päivänä), vaikka maine olisi pieni!
  - `merchantOffers()`: päivinä 3, 5, 7, 9 jos ostettavia tarjouksia olisi muuten 0 (esim. pelaaja osti jo kaikki halvat), näytä silti lukitut kauppiaan reseptit houkuttimena jotta kauppias saapuu aikataulun mukaan (jos tuntemattomia reseptejä ylipäätään on).
  - Päivinä `2, 4, 6, 8, 10`: kauppias EI tule (ne ovat erikoishahmojen päiviä!).
  - Päivistä `11+` eteenpäin: nykyinen ~kerran 2 päivässä -rytmi (75 % kahden päivän jälkeen, 100 % kolmen päivän jälkeen).

### 4.3 Erikoishahmot päivinä 2, 4, 6, 8
- Päivän alussa `shop.enter` / `spawnCustomer()`:
  - Jos `S.data.SPECIALS && S.data.SPECIALS[st.day] && !st.specialsDone[st.day]`:
    - Kutsu `spawnSpecial(spec)` päivän ensimmäisenä vierailijana!
    - `specialOrder = { item: spec.item, material: spec.material, suppliedMaterial: true, special: true, specialDef: spec, timeLimit: spec.timeLimit, challengeDiff: spec.challengeDiff || 0, repair: false, wishes: ITEMS[spec.item].wishes || [], customer }`.
    - Tilauskortti näyttää kulta-/hopeareunalla: `spec.badge`, esineen nimi, `"Materiaali tilaajalta (<materiaali>)"`, haasteen ehto (`spec.ruleText`), palkkio (`spec.reward mk`).
    - Napit: `"Otan haasteen vastaan"` → `forge`, ja `"Kieltäydy"` (merkitsee `specialsDone[day] = 'decline'`, hahmo lähtee pettyneenä, päivä jatkuu tavallisilla asiakkailla).
  - Luovutus (`onSpecialDone(result)`):
    - Ei tinkimistä! Tarkista kaikki ehdot:
      - `result !== null`
      - `result.quality >= spec.minQuality`
      - Jos `spec.timeLimit != null`: `result.timeSpent <= spec.timeLimit`
      - Jos `spec.maxFlaws != null`: `(result.flaws || []).length <= spec.maxFlaws`
      - Jos `spec.minSharp != null`: `(result.attrs && result.attrs.sharpness || 0) >= spec.minSharp`
      - Jos `spec.minBeauty != null`: `(result.attrs && result.attrs.beauty || 0) >= spec.minBeauty`
    - **Onnistui**: `st.specialsDone[day] = 'pass'`, `+spec.reward mk`, `+spec.repPass` maine, `sfx('happy')` + `sfx('coin')` + kultakipinät, hieno onnistumiskortti + `spec.lines.pass`, nappi `"Jatka päivää"` → tavalliset asiakkaat.
    - **Epäonnistui**: `st.specialsDone[day] = 'fail'`, `0 mk`, `spec.repFail` maine, kerro tarkalleen mikä ehto epäonnistui, `sfx('angry')`, nappi `"Jatka päivää"` → tavalliset asiakkaat.

---

## 5. DEV (`js/core.js`)
- Vaihda Dev Mode -paneelin `Nollaa kuningas` -nappi nimelle `Nollaa haasteet`, joka nollaa `kingChallenge = null`, `royalTitle = null`, `specialsDone = {}` ja `merchant = { day: 0, checked: 0, due: 0 }`.
