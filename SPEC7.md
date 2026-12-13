# Sepän paja (Tao & Tingi) – laajennus 7: Tilauskeskustelu ja taktinen tinkiminen

Pohjana `SPEC.md`–`SPEC6.md`. Vanhat tallennukset toimivat yhä. Kaikki pelaajalle näkyvä
teksti suomeksi, fontin merkistössä (ASCII + ÄÖÅäöå… · ° ×; EI `–` eikä `„”`).

## Tiedostot ja omistajat

| Tiedosto | Omistaja | Sisältö |
|---|---|---|
| `js/data.js` | DATA | `LINES.talk` (käyttötarkoitus-repliikit toiveittain, budjettirepliikit, kylähuhut, myyntipuheiden vastaukset: työnjälki, metalli, bluffi, lepyttely) |
| `js/shop.js` | SHOP | Tilauskeskustelupaneeli (`order`-vaihe), salainen toive +18 % bonus, taktinen myyntipuhepaneeli (`haggle`-vaihe) |

---

## 1. DATA (`js/data.js`)

Lisää `LINES.talk` (kaikki kentät taulukoita vaihtoehtoja):
```js
talk: {
  purpose: {
    light:     [...],   // esim. "Kannan tätä mukanani pitkät päivät, kevyt olisi kullanarvoinen."
    sharp:     [...],   // esim. "Lähden susimetsään - terän on leikattava kerralla!"
    durable:   [...],   // esim. "Tämä joutuu kovaan käyttöön, kestävyys on kaikkein tärkeintä."
    beautiful: [...],   // esim. "Tulee juhlapöytään ja vieraiden nähtäväksi - kauneus ratkaisee."
    fast:      [...],   // esim. "Kärryt odottavat jo portilla, kiire on kova!"
    none:      [...],   // jos ei salaista toivetta: "Ihan arkikäyttöön vain, peruslaatu riittää."
  },
  budget: {
    high: [...],        // budget >= 1.25: "Rahasta ei ole pulaa, jos työ on mestarillista."
    mid:  [...],        // 0.95..1.24: "Maksan reilun hinnan kunnon työstä."
    low:  [...],        // < 0.95: "Pussi on ohut, joten pidä kulut kurissa."
  },
  rumor: {
    general:  [...],    // 6-8 elävää keskiaikaista kylähuhua
    merchant: [...],    // vinkki huomisesta kauppiaasta (pv 2, 4, 6, 8)
    special:  [...],    // vinkki huomisesta erikoisvieraasta (pv 1, 3, 5, 7)
    king:     [...],    // vinkki huomisesta kuninkaasta (pv 9)
  },
  pitch: {
    craftOk:   [...],   // laatu/toiveet oikeasti hyvät
    craftFail: [...],   // laatu heikko, ei vakuuta
    matOk:     [...],   // arvokas metalli / pitkä työketju
    matFail:   [...],   // tavallinen halpa rautatyö
    bluffOk:   [...],   // bluffi menee läpi
    bluffFail: [...],   // asiakas huomaa bluffin ja suuttuu
    calmOk:    [...],   // lepyttely toimii
  },
}
```

---

## 2. SHOP (`js/shop.js`)

### 2.1 Salainen toive tilauksiin (`genOrder`)
- Tavallisille tilauksille (`!repair`, ei erikoishahmo/kuningas) arvotaan 65 % todennäköisyydellä
  `o.secretWish` (jokin esineen `wishes`-listan toive, joka ei ole sama kuin näkyvä `o.wish`),
  sekä `o.secretRevealed = false`, `o.asked = { purpose: false, budget: false, rumor: false }`.
- Jos pelaaja paljastaa salaisen toiveen keskustelemalla (`o.secretRevealed = true`), se näytetään
  tilauskortissa kultaisena (`'Salainen: ' + wishLabel`) ja välitetään `order.wishes`-taulukossa
  myös forgelle!
- Luovutuksessa (`computeHaggle`): jos `o.secretRevealed && o.secretWish` ja `wishScore(o.secretWish, res, item) >= 0.7`,
  annetaan **+18 % bonus** tarjoukseen ja maksimihintaan (`h.secretBonus = true`), ja asiakas kehuu siitä!

### 2.2 Tilauskeskustelupaneeli (`drawTalkPanel`, `order`-vaiheessa normaaleille asiakkaille)
- Sijainti tiskillä vasemmalla: `x = 18, y = 268, w = 388, h = 76`, `S.panel(..., 'dark')`.
- Otsikko `'Keskustele asiakkaan kanssa'` + 3 nappia rinnakkain (`118 px` leveät):
  1. **`Mihin käyttöön?`** (`talk_purpose`): paljastaa `o.secretWish` (jos on → `o.secretRevealed = true`, `sfx('pickup')`, `floatT('Salainen toive!', ...)`), asiakas sanoo `LINES.talk.purpose[wish || 'none']`.
  2. **`Budjetti?`** (`talk_budget`): asiakas vastaa `LINES.talk.budget[high|mid|low]` + paljastaa pienen vihjeen tinkimishalukkuudesta (esim. `'Budjetti: Avokätinen / Kohtuullinen / Tiukka'`).
  3. **`Kylän uutiset?`** (`talk_rumor`): kertoo seuraavan päivän vihjeen (pv 9 → `king`, pv 2/4/6/8 → `merchant`, pv 1/3/5/7 → `special`, muuten `general`) ja rauhoittaa asiakasta hieman (`+8 %` kärsivällisyys).
- Jokainen nappi käytettävissä kerran per asiakas (`enabled: !o.asked[key]`).

### 2.3 Taktinen myyntipuhe (`drawPitchPanel`, `haggle`-vaiheessa)
- Sijainti tiskillä vasemmalla: `x = 18, y = 268, w = 388, h = 76`, `S.panel(..., 'dark')`.
- Otsikko `'Myyntipuhe (1 valtti / kauppa)'` (tai käytettynä `'Myyntipuhe käytetty: <nimi>'`).
- 4 nappia rinnakkain (`88 px` leveät, `enabled: !h.pitchUsed && !h.done`):
  1. **`Työnjälki`** (`pitch_craft`): jos `h.q >= 78` → `offer` & `ceiling` × 1.12, `mood = 'happy'`, `sfx('happy')`, `LINES.talk.pitch.craftOk`. Muuten `h.sat = Math.max(0, h.sat - 0.05)`, `LINES.talk.pitch.craftFail`.
  2. **`Metalli`** (`pitch_mat`): jos `mat.cost >= 6` (ei rauta) tai esineellä `>= 5` takomisvaihetta → `ceiling` × 1.10, `h.tough = Math.max(0.05, h.tough - 0.12)`, `sfx('click')`, `LINES.talk.pitch.matOk`. Muuten `LINES.talk.pitch.matFail`.
  3. **`Bluffi`** (`pitch_bluff`): onnistumistodennäköisyys `clamp(0.85 - h.tough * 0.75, 0.2, 0.8)`. Onnistuessa: `offer` & `ceiling` × 1.18, `sfx('happy')`, `LINES.talk.pitch.bluffOk`. Epäonnistuessa: `h.anger++`, `offer = Math.max(1, Math.round(offer * 0.88))`, `mood = 'angry'`, `sfx('angry')`, `S.shake(3)`, `LINES.talk.pitch.bluffFail`.
  4. **`Lepytele`** (`pitch_calm`): `mood = 'neutral'`, `h.anger = Math.max(0, h.anger - 1)`, `c.patience = Math.min(1, c.patience + 0.35)`, `offer = Math.max(1, Math.round(offer * 0.95))`, `addRep(1, 'kohteliaisuus')`, `sfx('happy')`, `LINES.talk.pitch.calmOk`.
