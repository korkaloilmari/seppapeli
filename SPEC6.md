# Sepän paja – laajennus 6: Kahvan kiinnitys (hilt) ja Lämpösinistys (polish)

Pohjana `SPEC.md`–`SPEC5.md`. Vanhat tallennukset (`seppa_save_v1`) toimivat yhä ongelmitta.
Ei romurautaa.

## Tiedostot ja omistajat

| Tiedosto | Omistaja | Sisältö |
|---|---|---|
| `js/data.js` | DATA | `HILT_MATERIALS`, `STAGE_NAMES.hilt` & `.polish`, päivitetty `ITEMS[].stages` ja `time` |
| `js/techniques.js` | TECH | Uudet vaiheet `hilt` ("Kahvan kiinnitys") ja `polish` ("Lämpösinistys") `S.forgeKit.register`illa |
| `js/forge.js`, `js/core.js` | FORGE | `SHORT.hilt`/`polish`, `F.hiltMat`/`F.polishTint` tulokseen, `TUT_STEPS.forge_hilt`/`forge_polish` |
| `js/shop.js`, `js/audio.js` | SHOP_AUDIO | `STAGE_NAMES` fallback (`hilt`, `polish`), uudet SFX:t `woodHit` ja `polishSpark` |

---

## 1. DATA (`js/data.js`)

### 1.1 `HILT_MATERIALS` (viedään `S.data.HILT_MATERIALS`)
```js
const HILT_MATERIALS = [
  { id: 'oak',     name: 'Tammi',          cost: 0,  colors: ['#4a2e14', '#7a4e26', '#a8723c'], beauty: 0.45, durability: 0.85, desc: 'Vahva ja luotettava tammivarsi (ilmainen).' },
  { id: 'leather', name: 'Nahkakääre',     cost: 6,  colors: ['#3a1d14', '#6b3622', '#9a5436'], beauty: 0.72, durability: 0.78, desc: 'Pitävä ja tyylikäs nahkakääre (+kauneus).' },
  { id: 'bone',    name: 'Luu & messinki', cost: 14, colors: ['#8a806e', '#cfc4aa', '#f2ead8'], beauty: 0.96, durability: 0.70, desc: 'Hienostunut luukahva messinkirenkain (huippukauneus).' },
];
```

### 1.2 `STAGE_NAMES`
Lisää `hilt: 'Kahva'` ja `polish: 'Sinistys'`.

### 1.3 `ITEMS[].stages` & `time`
Lisää `hilt` ja `polish` seuraaville esineille (muut esineet ennallaan):
- `axe`: `['heat', 'hammer', 'shape', 'quench', 'grind', 'hilt']` (`time` +15)
- `sword`: `['heat', 'hammer', 'shape', 'quench', 'grind', 'hilt']` (`time` +15)
- `dagger`: `['heat', 'hammer', 'shape', 'quench', 'grind', 'hilt']` (`time` +15)
- `sickle`: `['heat', 'hammer', 'shape', 'quench', 'grind', 'hilt']` (`time` +15)
- `shovel`: `['heat', 'hammer', 'shape', 'quench', 'hilt']` (`time` +15)
- `mace`: `['heat', 'hammer', 'shape', 'weld', 'quench', 'hilt']` (`time` +15)
- `waraxe`: `['heat', 'hammer', 'weld', 'shape', 'quench', 'grind', 'hilt']` (`time` +15)
- `helmet`: `['heat', 'dish', 'rivet', 'quench', 'polish']` (`time` +18)
- `tourneyhelm`: `['heat', 'dish', 'rivet', 'quench', 'engrave', 'polish']` (`time` +18)
- `spurs`: `['heat', 'hammer', 'shape', 'engrave', 'polish']` (`time` +18)
- `knightsword`: `['heat', 'hammer', 'shape', 'quench', 'grind', 'engrave', 'polish', 'hilt']` (`time` +30)
- `marshalBlade`: `['heat', 'weld', 'shape', 'quench', 'grind', 'engrave', 'polish', 'hilt']` (`time` +30)

`REPAIR_STAGES` pysyy ennallaan (korjauksissa ei kahvaa eikä sinistystä).

---

## 2. TECH (`js/techniques.js`)

### 2.1 `hilt` – Kahvan kiinnitys
Rekisteröidään `S.forgeKit.register('hilt', HILT)`:
- `label: 'Kahvan kiinnitys'`, `short: 'Kahva'`, `station: 'bench'`, `needsHeat: false`.
- `K.scoreWeight('hilt', 0.18, { durability: 0.45, beauty: 0.55 })`.
- Virheet `K.flawPenalty`:
  - `'Löysä kahva'` (10, 8)
  - `'Vino varsi'` (8, 5)
  - `'Haljennut kahva'` (12, 7)
- Kolme napakkaa alivaihetta:
  1. **Materiaalivalinta (`pick`)**: `Tammi` (0 mk), `Nahkakääre` (6 mk), `Luu & messinki` (14 mk). Näppäimet `1/2/3` tai klikkaus + `'Kiinnitä (Enter)'`. Veloittaa `cost` `S.state.money`:sta (jos varaa; `Tammi` aina ilmainen). Asettaa `F.hiltMat = mat.id`.
  2. **Suoristus (`align`)**: Terän/pään ruoto työpöydällä, kahva liikkuu hiirellä ja siinä on hienovarainen sivuttaisheilunta. Kohdista kahva vihreään keskilinjaan ja klikkaa / Välilyönti (≤ 4 px täydellinen, 4..10 px hyvä, > 10 px `'Vino varsi'`).
  3. **Kiilaus (`wedge`)**: 3 ajoitettua kiilalyöntiä kutistuvalla ajoitusrenkaalla (tiukka ikkuna: täydellinen `0.04 * uv('hammer')`, hyvä `0.095 * uv('hammer')`). Soittaa `woodHit` / `hammerPerfect`. Huonot lyönnit voivat aiheuttaa `'Löysä kahva'` (myöhässä/ohi) tai `'Haljennut kahva'` (liian aikaisin).
- Pisteet 0..100: `0.30 * alignScore + 0.62 * wedgeScore + 8 * mat.beauty` (tasan 100 vaatii täydellisen suoristuksen, 3/3 täydellistä kiilalyöntiä ja vähintään nahka-/luukahvan tai täydellisen toteutuksen). Kutsuu `K.endPhase('hilt', score, notes)`.

### 2.2 `polish` – Lämpösinistys & kiillotus
Rekisteröidään `S.forgeKit.register('polish', POLISH)`:
- `label: 'Lämpösinistys'`, `short: 'Sinistys'`, `station: 'bench'`, `needsHeat: false`.
- `K.scoreWeight('polish', 0.22, { beauty: 0.90, durability: 0.20 })`.
- Virheet `K.flawPenalty`:
  - `'Epätasainen sävy'` (8, 2)
  - `'Palanut sinistys'` (12, 4)
  - `'Samea pinta'` (7, 0)
- Kaksi visuaalisesti upeaa alivaihetta:
  1. **Kiillotus (`buff`)**: Esineen pinta on jaettu 10 vyöhykkeeseen; vedä kiillotusnahkaa hiiri pohjassa pinnan yli, kunnes kiilto on tasainen (≥ 95 % automaattisesti eteenpäin, tai `Enter` kun ≥ 50 %; epätasainen kiilto → `'Samea pinta'`).
  2. **Lämpösinistys (`temper`)**: Valitse tavoitesävy (`1: Oljenkulta` 0.38, `2: Violetti` 0.64, `3: Kuninkaansininen` 0.80 – oletus `Kuninkaansininen`). Pidä hiiri tai Välilyönti pohjassa → pinta kuumenee hitaasti pienen hiilipannun yllä ja vaihtaa realistista teräksen päästöväriä (hopea → oljenkulta → pronssi → violetti → syvä sininen → palanut harmaa `> 0.92`). Päästä irti täsmälleen kapeassa vihreässä ikkunassa (`±0.015` = 100 p, `±0.055` = hyvä, yli `0.92` = `'Palanut sinistys'`). Asettaa `F.polishTint = target.id`.
- Kutsuu `K.endPhase('polish', score, notes)` ja `polishSpark`-efektin onnistuessa.

---

## 3. FORGE & CORE (`js/forge.js`, `js/core.js`)
- `js/forge.js`:
  - Lisää `SHORT.hilt = 'Kahva'`, `SHORT.polish = 'Sinistys'`.
  - Nollaa `F.hiltMat = null; F.polishTint = null;` `enter()`:ssä.
  - Sisällytä `hiltMat: F.hiltMat, polishTint: F.polishTint` `buildResult()`-tulokseen.
- `js/core.js`:
  - Lisää `TUT_STEPS.forge_hilt` ja `TUT_STEPS.forge_polish` varalle.

## 4. SHOP & AUDIO (`js/shop.js`, `js/audio.js`)
- `js/shop.js`: lisää `hilt: 'Kahva'` ja `polish: 'Sinistys'` fallback-`STAGE_NAMES`:iin.
- `js/audio.js`: lisää `SFX.woodHit` (pehmeä puinen kiilakopahdus) ja `SFX.polishSpark` (kirkas hienovarainen kiiltokilahdus).
