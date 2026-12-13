# Tao & Tingi – laajennus 8: Valaminen (cast) ja 4 uutta valettavaa esinettä

Pohjana `SPEC.md`–`SPEC7.md`. Vanhat tallennukset toimivat yhä. ÄLÄ commitoi.

## Tiedostot ja omistajat

| Tiedosto | Omistaja | Sisältö |
|---|---|---|
| `js/data.js` | DATA | `STAGE_NAMES.cast`, 4 uutta esinettä (`cauldron`, `bell`, `medallion`, `candelabra`), `candle` & `ring` ketjuihin `cast`, `CUSTOMERS[].items` päivitys |
| `js/sprites.js` | SPRITES | 4 uutta esinespriteä (`cauldron`, `bell`, `medallion`, `candelabra`) + `ITEM_SIZE` |
| `js/techniques.js` | TECH | Uusi vaihe `cast` ("Valaminen") `S.forgeKit.register`illa: upokkaan kallistus + kaatovirtaus + täyttöviiva + savimuotin murtaminen |
| `js/forge.js`, `js/core.js` | FORGE_CORE | `SHORT.cast = 'Valu'`, `TUT_STEPS.forge_cast` |
| `js/shop.js`, `js/audio.js`, `index.html` | SHOP_AUDIO | `STAGE_NAMES.cast = 'Valaminen'`, uudet SFX:t `pour` & `moldBreak`, `?v=5` välimuistinohitus |

---

## 1. DATA (`js/data.js`)

### 1.1 `STAGE_NAMES`
Lisää `cast: 'Valaminen'`.

### 1.2 Neljä uutta valettavaa esinettä (`ITEMS`)
Jokaisen `shape` max 40×14, kaikki rivit saman pituisia (`#`/`.`), yhtenäinen (ei yksittäisiä irrallisia `#`-soluja).

1. **`cauldron`** – *Valurautapata* (`part: 'valurautapadan'`, `gen: 'valurautapadan'`, `group: 'arki'`):
   - `basePrice: 48`, `minRep: 12`, `units: { min: 3, max: 5, ideal: 4 }`, `hits: 10`, `grind: false`, `time: 125`
   - `stages: ['heat', 'cast', 'rivet']`, `edge: null`, `wishes: ['durable', 'light']`, `masterOf: null`
   - `recipe: { price: 85, minRep: 12, source: 'shop', desc: 'Kestävä kolmijalkainen valurautapata keittotulelle.' }`
2. **`bell`** – *Pronssikello* (`part: 'pronssikellon'`, `gen: 'pronssikellon'`, `group: 'koriste'`):
   - `basePrice: 85`, `minRep: 25`, `units: { min: 2, max: 4, ideal: 3 }`, `hits: 10`, `grind: false`, `time: 165`
   - `stages: ['heat', 'cast', 'engrave', 'polish']`, `edge: null`, `wishes: ['beautiful', 'durable']`, `masterOf: null`
   - `recipe: { price: 140, minRep: 25, source: 'shop', desc: 'Kirkasääninen valettu kello kylän torniin tai kartanoon.' }`
3. **`medallion`** – *Riipus* (`part: 'riipuksen'`, `gen: 'riipuksen'`, `group: 'koriste'`):
   - `basePrice: 70`, `minRep: 20`, `units: { min: 1, max: 2, ideal: 1 }`, `hits: 8`, `grind: false`, `time: 130`
   - `stages: ['heat', 'cast', 'engrave', 'polish']`, `edge: null`, `wishes: ['beautiful', 'light']`, `masterOf: null`
   - `recipe: { price: 110, minRep: 20, source: 'blueprint', desc: 'Hienostunut valettu ja kaiverrettu kaulariipus.' }`
4. **`candelabra`** – *Kynttiläkruunu* (`part: 'kynttiläkruunun'`, `gen: 'kynttiläkruunun'`, `group: 'koriste'`):
   - `basePrice: 175`, `minRep: 55`, `units: { min: 3, max: 5, ideal: 4 }`, `hits: 14`, `grind: false`, `time: 210`
   - `stages: ['heat', 'cast', 'engrave', 'polish']`, `edge: null`, `wishes: ['beautiful', 'durable']`, `masterOf: 'candle'`
   - `recipe: { price: 420, minRep: 55, source: 'merchant', desc: 'Kolmihaarainen mestaritason valettu kynttiläkruunu juhlasaleihin.' }`

### 1.3 Olemassa olevat esineet (`candle`, `ring`) ja `CUSTOMERS`
- `candle`: päivitä `stages: ['heat', 'cast', 'engrave']`.
- `ring`: päivitä `stages: ['heat', 'cast', 'engrave']`.
- `CUSTOMERS[].items`:
  - `farmer`: lisää `'cauldron'`
  - `merchant`: lisää `'cauldron'`, `'bell'`, `'medallion'`
  - `knight`: lisää `'medallion'`
  - `noble`: lisää `'bell'`, `'medallion'`, `'candelabra'`

---

## 2. SPRITES (`js/sprites.js`)

Lisää `ITEM_SHAPES` ja `ITEM_SIZE` (`[w, h]` + `.w`/`.h` kuten `crown`) 4 uudelle esineelle:
- `cauldron` (`[40, 38]`): pyöreä kolmijalkainen valurautapata sangan ja niittien kanssa.
- `bell` (`[36, 40]`): klassinen kello kaarevalla helmalla, koristeraidoilla, ripustuslenkillä ja kielellä.
- `medallion` (`[32, 36]`): koristeellinen kaulariipus ripustuslenkillä, kohoreunalla ja keskikuviolla.
- `candelabra` (`[46, 44]`): 3-haarainen kynttiläkruunu kaarevine oksineen, kynttiläkuppeineen ja jalustoineen.

---

## 3. TECH (`js/techniques.js`) – Uusi vaihe `cast` ("Valaminen")

Rekisteröidään `S.forgeKit.register('cast', CAST)`:
- `label: 'Valaminen'`, `short: 'Valu'`, `station: 'forge'`, `needsHeat: false`.
- `K.scoreWeight('cast', 0.32, { beauty: 0.70, durability: 0.65 })`.
- Virheet `K.flawPenalty`:
  - `'Ilmakuplia valussa'` (10, 7)
  - `'Kylmäsauma valussa'` (12, 8)
  - `'Vajaa valu'` (14, 6)
  - `'Ylivuoto valussa'` (7, 2)
- Kaksi alivaihetta:
  1. **`pour` (Kaato upokkaasta savimuottiin)**:
     - Pelialueella näkyy kallistettava hehkuva upokas ylhäällä ja halkaistu savimuotti alhaalla (ontelo piirretään `shapeInfo()`:n mukaan esineen muotoon + valkoinen/vihreä 100 % täyttöviiva!).
     - Pidä **hiirtä tai Välilyöntiä** pohjassa → upokkaan kallistus (`tilt` 0..1) nousee (`+0.85/s`), päästäessä irti laskee (`-1.05/s`).
     - Virtausnopeus `flow = clamp((tilt - 0.12) / 0.88, 0, 1)`.
     - Vihreä ihannevirtaus: `0.42..0.64`.
       - Liian nopea (`flow > 0.68`): roiskeita, kerryttää `bubbleT`; kun `bubbleT > 0.7` → `addFlaw('Ilmakuplia valussa')`.
       - Liian hidas (`flow > 0.02 && flow < 0.36`, kun kaato alkanut): sula jäähtyy kanavassa, kerryttää `coldT`; kun `coldT > 0.9` → `addFlaw('Kylmäsauma valussa')`.
     - Täyttöaste `fill` nousee nopeudella `flow * fillRate * dt` (noin 5–7 s täyttymiseen vihreällä vauhdilla).
     - Kun `fill >= 1.07`: `addFlaw('Ylivuoto valussa')`, hehkuvia ylivuotoroiskeita.
     - Kaato päättyy automaattisesti kun `fill >= 0.95 && tilt < 0.08` (tai `fill >= 1.15`), tai pelaaja painaa `Enter` kun `fill >= 0.5` (`fill < 0.92` → `addFlaw('Vajaa valu')`).
  2. **`break` (Savimuotin murtaminen)**:
     - 2 klikkausta / Välilyöntiä murtamaan savimuotti (`sfx('moldBreak')`, savimuruset `burst`, `shake(2)`), paljastaa hehkuvan valetun esineen!
- Pisteytys 0..100: yhdistää vihreän virtauksen osuuden (`60 %`) ja täyttötarkkuuden (`40 %`, `|fill - 1.0| <= 0.02` = täydet 100 täyttöpisteet). Kutsuu `K.endPhase('cast', score, notes)`.

---

## 4. FORGE & CORE (`js/forge.js`, `js/core.js`)
- `js/forge.js`: `SHORT.cast = 'Valu'`.
- `js/core.js`: `TUT_STEPS.forge_cast` (selkeä ohje upokkaan kallistuksesta, vihreästä virtausnopeudesta ja täyttöviivasta).

## 5. SHOP, AUDIO & INDEX (`js/shop.js`, `js/audio.js`, `index.html`)
- `js/shop.js`: `STAGE_NAMES.cast = 'Valaminen'`.
- `js/audio.js`: `SFX.pour` (sulan metallin matala solina/kohina) ja `SFX.moldBreak` (saven murtuminen).
- `index.html`: päivitä skriptien query `?v=5`.
