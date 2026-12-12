# Sepän paja – yhteinen rajapintasopimus

Selainpeli: pelaaja on keskiaikainen seppä. Asiakkaita tulee tiskille tilaamaan esineitä
(naulat, hevosenkenkä, kirves, miekka) erikoistoiveilla ja materiaalivaatimuksilla, tai
tuo esineen korjattavaksi. Pelaaja takoo esineen monivaiheisella minipeliketjulla,
luovuttaa sen, ja asiakkaan kanssa tingitään hinnasta VASTA kun tulos on nähty.
Päivät + maine: rahalla työkalupäivityksiä, maine avaa vaativampia asiakkaita.

- Kieli: KAIKKI pelaajalle näkyvä teksti suomeksi.
- Grafiikka: pikseligrafiikka, piirretty koodilla canvasille (fillRect). Ei kuvatiedostoja.
- Maailma: realistinen keskiaika, ei taikuutta.
- Laite: tietokone, hiiri + näppäimistö.
- Äänet: EI VIELÄ. `js/audio.js` on hiljainen tynkä samalla rajapinnalla; muut moduulit
  kutsuvat `S.audio.*`:a normaalisti, jotta äänet voi lisätä myöhemmin.
- Tallennus: localStorage (try/catch, peli toimii ilman).
- Painotus: takominen syvä ja monimutkainen, kauppa/valikot kevyempiä mutta hiottuja.

## Tiedostot ja omistajat

Kansio `/home/sus/seppa/`. Jokainen agentti kirjoittaa VAIN omat tiedostonsa.

| Tiedosto | Omistaja | Sisältö |
|---|---|---|
| `index.html`, `js/core.js`, `js/main.js` | CORE | canvas, silmukka, syöte, fontti, UI-apurit, partikkelit, tila, tallennus, käynnistys |
| `js/data.js`, `js/audio.js` | DATA | kaikki taulukot ja suomenkieliset repliikit; äänet |
| `js/sprites.js` | SPRITES | kaikki pikselitaide |
| `js/forge.js` | FORGE | takomisen minipelit (scene `forge`) |
| `js/shop.js` | SHOP | scenet `title`, `shop`, `dayEnd`, `upgrades`, HUD, asiakkaat, tinkiminen |

Skriptit ovat tavallisia (EI ES-moduuleja, jotta `file://` toimii), ladataan tässä
järjestyksessä: core.js, data.js, audio.js, sprites.js, forge.js, shop.js, main.js.
Kaikki elää globaalissa `window.S`-oliossa. Moduulit kutsuvat toisiaan vasta ajon aikana
(ei latausvaiheessa), joten järjestys ei muuten haittaa. Ei ulkoisia kirjastoja.
Ei `alert/confirm/prompt`. Moderni JS (ES2020) sallittu.

## Koordinaatit

Sisäinen resoluutio `S.W = 640`, `S.H = 360`. Canvas skaalataan kokonaislukukertoimella
ikkunaan (`image-rendering: pixelated`). Kaikki piirto sisäisissä koordinaateissa.
HUD-palkki varaa ylimmät 20 px (y 0–19) kaikissa pelinäkymissä paitsi `title`.

---

## CORE: `js/core.js`

```js
window.S = window.S || {};
S.W = 640; S.H = 360;
S.cv; S.ctx;                    // ctx.imageSmoothingEnabled = false
S.time = { t, dt };             // sekunteja; dt rajattu max 0.05
S.input = {
  x, y,                         // hiiri sisäisissä koordinaateissa
  down,                         // vasen nappi pohjassa
  pressed, released,            // tosi vain sen framen ajan
  rdown, rpressed,              // oikea nappi (contextmenu estetty)
  wheel,                        // tämän framen rullan delta
  keys: Set,                    // pohjassa olevat e.code-arvot
};
S.keyPressed(code) -> bool      // painettiin tällä framella, esim. 'Space','KeyM','Escape','Enter','Digit1'
S.scenes = {};                  // { name: { enter(params), exit(), update(dt), draw(ctx) } }
S.setScene(name, params)        // kutsuu vanhan exit() ja uuden enter(params)
S.scene                         // nykyisen scenen nimi
S.tickers = [];                 // fn(dt) – kutsutaan joka framella scenestä riippumatta
```

Silmukka joka framella: tickers → scene.update → S.fx.update → piirto (scene.draw →
S.fx.draw → floatTexts) → nollaa pressed/released/wheel/keyPressed. Screen shake
siirtää koko piirtoa.

Piirtoapurit (kaikki pyöristävät koordinaatit kokonaisluvuiksi):
```js
S.rect(x, y, w, h, color)
S.text(str, x, y, opts) -> leveys   // opts: {color='#f4e9d8', align='left'|'center'|'right', scale=1|2|3, shadow=true}
S.textWidth(str, scale=1)
S.wrap(str, maxW, scale=1) -> [rivit]
S.LINE_H = 10                       // rivikorkeus scale 1:llä (scale 2: 20)
S.panel(x, y, w, h, style='wood')   // pikselikehyksinen paneeli; style 'wood'|'stone'|'paper'|'dark'
S.button(id, x, y, w, h, label, opts) -> bool   // immediate mode; opts {enabled=true, hotkey:'Digit1', small:false, active:false}
                                    // hover-ilme, painettu-ilme, palauttaa true klikatessa, soittaa S.audio.sfx('click')
S.bar(x, y, w, h, frac, color, bg='#1a1110')
S.hover(x, y, w, h) -> bool
```
Pikselifontti: oma bittikarttafontti 5×7, etäisyys 6 px/merkki scale 1:llä. Merkistö:
ASCII 32–126 + `ÄÖÅäöå` + `…`. Tuntematon merkki → `?`.

Apurit: `S.rand(a,b)`, `S.randi(a,b)` (molemmat mukaan), `S.pick(arr)`, `S.clamp(v,a,b)`,
`S.lerp(a,b,t)`, `S.fmtMoney(n) -> "12 mk"`.

Efektit:
```js
S.fx.spawn({x, y, vx=0, vy=0, life=0.6, color, size=1, gravity=0, drag=0})
S.fx.burst(x, y, n, opts)          // n kipinää satunnaisilla nopeuksilla
S.shake(amount)                    // px, vaimenee
S.floatText(str, x, y, color)      // nousee ja häviää ~1 s
```

Tila ja tallennus:
```js
S.newState() -> {
  version: 1, day: 1, money: 30, rep: 0,          // rep 0..100
  clock: 480,                                      // minuutteja keskiyöstä (08:00); päivä päättyy 1080 (18:00)
  upgrades: { hammer:0, bellows:0, anvil:0, quench:0, grind:0 },  // tasot 0..3
  stats: { served:0, earned:0, best:0, angry:0 },
  today: { earned:0, served:0, repStart:0, log:[] }, // log: {name, item, quality, paid}
}
S.state                            // nykyinen tila
S.save.load() -> state|null        // avain 'seppa_save_v1'
S.save.write()                     // tallentaa S.state
S.save.clear()
S.save.has() -> bool
```
Ensimmäinen käyttäjän klikkaus/näppäin kutsuu `S.audio.unlock()`. `KeyM` → `S.audio.toggleMute()`.

`js/main.js`: luo canvasin, käynnistää silmukan, `S.setScene('title')`.
`index.html`: tumma kivinen tausta, canvas keskellä kokonaislukuskaalauksella, alla
pieni ohjerivi (Hiiri: kaikki toiminnot · Välilyönti: palkeet/vasara · M: äänet).
`<title>Sepän paja</title>` + heti perään `<meta name="claude:search" content="...">`
(2–4 lausetta: pikseligrafiikkainen keskiaikainen seppäpeli selaimessa, asiakkaat tilaavat
esineitä, takominen minipeleinä, kauppa- ja käsityösimulaatio). Viewport-meta.

---

## DATA: `js/data.js`

`S.data = { MATERIALS, ITEMS, WISHES, CUSTOMERS, UPGRADES, REP_TIERS, LINES, fmt, wishScore, upgradeVal, repTier }`

```js
MATERIALS = {
  iron:   { id:'iron', name:'Rauta', elat:'raudasta', cost:3, minRep:0,
            colors:['#2b2b31','#5d5e66','#9a9ca6','#c9cbd2'],   // tumma→vaalea
            heat:{ lo:0.55, hi:0.78 },  // takomislämpö 0..1-asteikolla
            burn:0.93,                  // tämän yli metalli palaa
            cool:0.045,                 // jäähtymisnopeus /s ilmassa
            quench:{ temp:0.62, time:2.2 },  // ihanteellinen sammutuslämpö ja upotusaika (s)
            props:{ weight:1.0, hardness:0.45, toughness:0.65, beauty:0.25 }, value:1.0 },
  steel:  { ... 'Teräs','teräksestä', cost 7, minRep 15, hardness korkea ... },
  bronze: { ... 'Pronssi','pronssista', cost 6, minRep 10, kevyempi kuumentaa, kaunis ... },
  silver: { ... 'Hopea','hopeasta', cost 18, minRep 45, pehmeä, erittäin kaunis, value 2.2 ... },
}
ITEMS = {
  nails:     { id, name:'Naulat', part:'nauloja', gen:'naulojen', basePrice:5, minRep:0,
               units:{min:1,max:2,ideal:1}, hits:6, grind:false, time:40,   // pelimin. perustyöaika
               shape:[ '..##....##....##..', ... ],   // '#' = metallia; max 40 leveä, 14 korkea
               wishes:['durable','fast'] },
  horseshoe: { 'Hevosenkenkä','hevosenkengän','hevosenkengän', basePrice:12, minRep:0, units 1–3 ideal 2, hits 10, grind false },
  axe:       { 'Kirves','kirveen','kirveen', basePrice:25, minRep:8, units 2–4 ideal 3, hits 14, grind true },
  sword:     { 'Miekka','miekan','miekan', basePrice:55, minRep:25, units 3–6 ideal 4, hits 20, grind true },
}
WISHES = {
  light:     { id, label:'Kevyt',  attr:'weight',     want:'low'  },
  sharp:     { id, label:'Terävä', attr:'sharpness',  want:'high' },
  durable:   { id, label:'Kestävä',attr:'durability', want:'high' },
  beautiful: { id, label:'Kaunis', attr:'beauty',     want:'high' },
  fast:      { id, label:'Nopeasti', attr:null,       want:'time' },
}
wishScore(wishId, result, item) -> 0..1
  // want 'high': clamp((v-40)/50, 0, 1); 'low': clamp((60-v)/50, 0, 1);
  // 'time': clamp(1.5 - result.timeSpent / (item.time*1.2), 0, 1)
CUSTOMERS = [   // järjestyksessä mainevaatimuksen mukaan
  { id:'villager', name:'Kyläläinen', minRep:0,  items:['nails','horseshoe'], budget:1.0, patience:1.0,
    toughness:0.25, wishChance:0.2, matChance:0.05, repairChance:0.25,
    names:['Matti','Liisa', ...], style:'peasant' },
  { id:'farmer',   'Talollinen', minRep:5,  ... style:'farmer' },
  { id:'merchant', 'Kauppias',   minRep:15, ... style:'merchant' },
  { id:'guard',    'Vartija',    minRep:30, ... style:'guard' },
  { id:'knight',   'Ritari',     minRep:50, ... style:'knight' },
  { id:'noble',    'Aatelinen',  minRep:75, ... style:'noble' },
]
UPGRADES = {   // levels[0] = lähtötaso (ilmainen); val on kerroin
  hammer:  { name:'Vasara',      desc:'Leveämpi ajoitusikkuna vasaroidessa', levels:[{cost:0,val:1},{cost:40,val:1.2},{cost:110,val:1.4},{cost:260,val:1.65}] },
  bellows: { name:'Palkeet',     desc:'Ahjo kuumenee nopeammin',            ... },
  anvil:   { name:'Alasin',      desc:'Muotoilu tarkempaa ja tehokkaampaa', ... },
  quench:  { name:'Sammutusallas', desc:'Leveämpi karkaisuikkuna',          ... },
  grind:   { name:'Hiomakivi',   desc:'Hionta terävöittää nopeammin',       ... },
}
upgradeVal(key) -> S.data.UPGRADES[key].levels[S.state.upgrades[key]].val
REP_TIERS = [ {min:0,name:'Kylänseppä'}, {min:20,name:'Tunnettu seppä'}, {min:45,name:'Mestariseppä'}, {min:75,name:'Kuninkaan seppä'} ]
repTier(rep) -> tier-olio
LINES = {       // jokainen kenttä taulukko vaihtoehtoja; {placeholderit} korvataan fmt():llä
  greet, order /* {item} = ITEMS.name pienellä tai part */, orderMat /* {material} = elat */,
  wish: { light:[...], sharp:[...], durable:[...], beautiful:[...], fast:[...] },
  repair /* {item} gen-muodossa */, impatient, leaveAngry, decline,
  react: { great, good, ok, bad, awful },   // luovutuksessa laadun mukaan
  wrongMaterial,
  haggle: { offer /* {price} */, accept, counterOk /* {price} */, counterAngry, refuse, leave },
  dayStart, dayEnd,
}
fmt(str, vars) -> str             // '{price}' → vars.price
```
Tasapainota hinnat niin, että ensimmäinen päivitys on saatavilla päivän 1–2 aikana ja
miekka (rep 25) aukeaa noin päivänä 4–5.

## DATA: `js/audio.js`

```js
S.audio = {
  unlock(),                        // luo AudioContextin käyttäjäeleestä
  sfx(name, opts),                 // opts {vol=1, pitch=1}
  loop(name, on),                  // jatkuvat äänet: 'fire' (ahjon humina), 'bellows', 'grind'
  toggleMute(), muted,
}
```
sfx-nimet: `click, hammer, hammerPerfect, hammerMiss, clang, sizzle, bellows, coin, bell,
angry, happy, crack, grind, upgrade, dayEnd, pickup, error, whoosh`. Tuntematon nimi = hiljaisuus.
Kaikki kutsut turvallisia ennen unlockia (ei virheitä).

---

## SPRITES: `js/sprites.js`

Kaikki pikselitaide funktioina, raskaat osat välimuistiin offscreen-canvaksille.
Värit: lämmin, savuinen paja – hiilenmusta, kivenharmaa, tumma puu, ahjon oranssi hehku.

```js
S.spr = {
  heatColor(h) -> css            // 0..1: musta/tumma → tummanpunainen → kirsikka → oranssi → keltainen → valkoinen
  metalColor(materialId, h, shade=1) -> css  // materiaalin väri sekoitettuna hehkuun (h 0 = kylmä)
  drawShopBG(ctx, t),            // koko 640×360: kiviseinä, ikkuna, ovi, työkaluhylly, takana ahjon hehku, etualalla puutiski (y ~250→360)
  drawWorkshopBG(ctx, t, station),// pajan sisänäkymä: station 'forge'|'anvil'|'quench'|'grind'|'bench'
  makeLook(style) -> look,       // satunnainen ulkonäkö: {style, skin, hair, hairColor, beard, cloth, cloth2, hat, ...}
  drawCustomer(ctx, x, y, look, mood, t), // x = keskikohta, y = jalkojen kohta tiskin takana; n. 56×110 px; mood 'neutral'|'happy'|'angry'|'impatient'; hengitysanimaatio
  drawItem(ctx, itemId, materialId, x, y, opts),  // valmis esine keskitettynä (x,y); opts {scale=1, heat=0, quality=100, damaged=false}
  drawIngot(ctx, materialId, x, y, heat, units=1),
  drawTool(ctx, name, x, y, opts), // 'hammer','tongs','bellows','anvil','bucket','grindstone','forge'
  drawIcon(ctx, name, x, y),     // 9×9: 'coin','star','starEmpty','clock','heart','fire','water','hammer'
}
```
Tyylit (`style`): peasant, farmer, merchant, guard (kypärä, keihään kärki), knight
(haarniska, viitta), noble (hieno takki, hattu/koru). Jokaisesta useita satunnaisvariaatioita.

---

## FORGE: `js/forge.js` – scene `forge`

```js
S.scenes.forge = { enter({ order, onDone }), exit, update, draw }
```
Takomisketju (uusi esine), jokainen vaihe oma näkymä, yläosassa vaiheindikaattori:
1. **Materiaali** – valitse materiaali (vain `minRep <= S.state.rep`) ja harkkojen määrä
   (`item.units.min..max`). Kustannus `mat.cost * units` vähennetään `S.state.money`:sta
   kun vaihe vahvistetaan (ei jos rahat eivät riitä). Näytä tilauksen vaatimukset
   (materiaali, toive). Väärä materiaali tilaukseen nähden sallitaan (asiakas reagoi).
2. **Ahjo** – metallin lämpötila `h` 0..1 nousee palkeilla (pidä hiiri/välilyönti),
   laskee muuten. Pidä `h` välillä `mat.heat.lo..hi` tarpeeksi kauan. Yli `mat.burn` →
   palamisvirhe. Hiilet hiipuvat ja vaativat pumppausta; palkkien teho `upgradeVal('bellows')`.
3. **Vasarointi** – ajoitusminipeli alasimella: kohdemerkit työkappaleessa, kutistuva rengas,
   klikkaa oikeaan aikaan oikeaan kohtaan. `item.hits` lyöntiä. Metalli jäähtyy koko ajan;
   kylmän metallin lyönti → halkeamariski. "Takaisin ahjoon" -nappi kuumentaa uudelleen
   (maksaa aikaa). Ikkunan leveys `upgradeVal('hammer')`.
4. **Muotoilu** – `item.shape`-pohjakuvio haamuna, työkappale ruudukkona; pelaaja
   lyö hiirellä ruutuja ja eri vasaratyypit (tasainen / pena / sarvi) siirtävät metallia.
   Tarkkuus = vastaavuus pohjakuvioon. Metalli jäähtyy tässäkin. Teho `upgradeVal('anvil')`.
5. **Karkaisu** – odota että hehku laskee oikeaan sävyyn (`mat.quench.temp`), upota
   veteen (`sizzle`, höyry), pidä oikea aika (`mat.quench.time`). Liian kuuma/pitkä =
   hauras, liian lyhyt = pehmeä. Ikkuna `upgradeVal('quench')`.
6. **Hionta** (vain `item.grind`) – vedä terää hiomakiven yli tasaisella nopeudella
   koko terän pituudelta; terävyys ja kiilto. Teho `upgradeVal('grind')`.

Korjaustilaus (`order.repair`): ei materiaalivaihetta (materiaali `order.material`), ahjo
→ vasarointi (puolet lyönneistä) → muotoilu (pohjakuvio lähes valmiina, lommoja ja
puuttuvia kohtia) → karkaisu. Ei materiaalikustannusta.

Ylhäällä aina `S.hud(ctx)` (SHOP piirtää: rahat, kello, asiakkaan kärsivällisyys).
Vaiheiden välissä lyhyt arvio (esim. "Hyvä lämpö! 86"), lopussa yhteenvetoruutu
valmiista esineestä (`S.spr.drawItem`) ja numerot, nappi "Vie asiakkaalle".
Escape / nappi "Luovu työstä" → vahvistusdialogi → `onDone(null)`.

Lopuksi kutsutaan `onDone(result)` (forge EI vaihda sceneä itse; SHOPin callback vaihtaa):
```js
result = {
  item: 'sword', material: 'steel', units: 4, repair: false,
  quality: 0..100,                            // painotettu keskiarvo vaiheista ja virheistä
  scores: { heat, hammer, shape, quench, grind },  // 0..100; grind null jos ei hiontaa
  attrs:  { weight, sharpness, durability, beauty }, // 0..100
  flaws:  ['Palanut kohta', 'Hiushalkeama', ...],   // suomeksi, näytetään asiakkaalle
  timeSpent: sekunteja (todellinen aika forge-scenessä),
  cost: materiaalikulut,
}
```
attrs-suuntaviivat: weight ← units vs ideal + mat.weight; sharpness ← grind, quench,
hardness (ei-terille alhainen/merkityksetön); durability ← hammer, toughness, quench,
heat-virheet; beauty ← shape, grind, mat.beauty, flaws.

---

## SHOP: `js/shop.js` – scenet `title`, `shop`, `dayEnd`, `upgrades` + HUD

```js
S.hud(ctx)   // 20 px palkki: päivä, kello hh:mm, rahat, maine (tähdet 0..5 + arvonimi),
             // nykyisen asiakkaan kärsivällisyyspalkki jos asiakas odottaa
S.shop = { current }  // nykyinen asiakas/tilaus, muille moduuleille luettavaksi
```
- **title**: logo "SEPÄN PAJA" isolla, taustalla paja, napit Uusi peli / Jatka (jos tallennus).
- **shop**: `S.spr.drawShopBG`, asiakas tiskin takana, puhekupla. Vaiheet:
  saapuminen (`bell`) → tilaus (repliikit `LINES`, näytä tilauskortti: esine, materiaali,
  toive, korjaus) → "Otan työn" / "Kieltäydy" → `S.setScene('forge', {order, onDone})`
  → onDone palauttaa `shop`-sceneen luovutusvaiheeseen → asiakas reagoi laatuun ja
  puutteisiin → **tinkiminen**: asiakas tarjoaa hinnan (perushinta × materiaali.value ×
  laatu × toiveen täyttymys × kärsivällisyys × budjetti); pelaaja voi hyväksyä tai pyytää
  enemmän (+15 % / +35 %), asiakkaan `toughness` ja tyytyväisyys ratkaisee: hyväksyy,
  tekee vastatarjouksen, tai suuttuu (maksaa vähemmän tai lähtee, maine −).
  Sitten maine muuttuu laadun ja reiluuden mukaan, rahat `coin`-äänellä, seuraava asiakas.
- Kärsivällisyys (`S.tickers`) laskee hitaasti odottaessa ja takoessa; nollassa asiakas
  lähtee vihaisena (maine −). Pelikello etenee forgessa: pelimin = todellinen s × kerroin,
  noin 1 pelitunti ≈ 40 s. Päivä 08:00–18:00; kun aika ylittyy, nykyisen asiakkaan jälkeen
  → **dayEnd**.
- Asiakastyypit maineen mukaan (`CUSTOMERS.minRep`), esineet `ITEMS.minRep`.
- **dayEnd**: päivän yhteenveto (asiakkaat, tulot, maineen muutos, loki), automaattitallennus,
  napit "Työkalut" ja "Seuraava päivä".
- **upgrades**: 5 työkalua, taso, seuraava hinta, kuvaus, osta-nappi (`upgrade`-ääni).
- Escape shopissa → pieni valikko (Jatka / Tallenna ja lopeta otsikkoon).

---

## Yleiset säännöt kaikille agenteille

- Kirjoita vain omat tiedostosi. Toisen moduulin funktioita saa kutsua vain tämän
  dokumentin mukaan. Jos tarvitset jotain mitä tässä ei ole, toteuta se omaan tiedostoosi.
- Koodi kääreeseen `(() => { ... })();`, ei ylimääräisiä globaaleja (vain `S.*`).
- Ei ulkoisia resursseja. Ei konsolivirheitä. Ei `alert/confirm/prompt`.
- Kaikki pelaajalle näkyvä teksti suomeksi, fontin merkistön rajoissa.
- Laatu: tämä on hiottu peli – mehukkaat efektit (kipinät, shake, äänet, hehku),
  selkeä palaute, tasapainoiset numerot.
- JS:ää ei voi tässä ympäristössä ajaa: lue oma koodisi huolellisesti läpi ennen
  lopettamista (syntaksi, määrittelemättömät muuttujat, rajapinnan nimet).
