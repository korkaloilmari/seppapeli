# Sepän paja – laajennus 2: reseptit, uudet takomistavat, seokset, työkalut

Pohjana /home/sus/seppa/SPEC.md (yhä voimassa). Tämä dokumentti on sitova laajennuksen
osalta. Peli on jo julkaistu ja toimii: ÄLÄ riko olemassa olevaa toimintaa, ja vanhat
tallennukset (`seppa_save_v1`) pitää yhä ladata.

Käyttäjän päätökset:
- Reseptejä voi hankkia kolmella tavalla: reseptikauppa päivän lopussa, kiertelevä kauppias
  satunnaisina päivinä, ja asiakkaiden tuomat piirustukset (onnistunut työ opettaa reseptin).
- Resepti voi olla: uusi esine, uusi takomistapa (oma minipelivaihe), seosresepti (uusi
  materiaali), mestariversio (paranneltu, vaativampi versio vanhasta esineestä).
- Uudet esineet kaikista ryhmistä: arkiset työkalut, aseet, varusteet, koriste-esineet.
- Neljä uutta työkalupäivitystä: paremmat pihdit, kivihiili, öljyallas, taontamuotit.
- Ääniä ei vieläkään (S.audio on tynkä, kutsu silti normaalisti).

## Tiedostot ja omistajat

| Tiedosto | Omistaja |
|---|---|
| `js/data.js` | DATA |
| `js/sprites.js` | SPRITES |
| `js/forge.js` | FORGE |
| `js/techniques.js` (UUSI) + `index.html` (lisää yksi script-rivi forge.js:n jälkeen) | TECH |
| `js/shop.js` | SHOP |

core.js:ää ei muuteta. Latausjärjestys: core, data, audio, sprites, forge, **techniques**,
shop, main. techniques.js saa käyttää `S.forgeKit`iä latausvaiheessa (forge.js on ladattu).

---

## 1. Data (DATA omistaa, muut lukevat)

### 1.1 Reseptitila
`S.state.recipes` = taulukko tunnettuja reseptejä (item- ja materiaali-id:t sekaisin).
Oletus uudessa ja vanhassa pelissä: `['nails','horseshoe','axe','sword','iron','steel','bronze','silver']`
(vanhat esineet ja materiaalit ovat tunnettuja; niitä rajaa edelleen minRep).
SHOP lisää puuttuvan kentän `ensureState()`ssa vanhoihin tallennuksiin.

Apufunktiot `S.data`:ssa:
```js
knows(id) -> bool                 // S.state.recipes sisältää id:n
learn(id) -> bool                 // lisää jos puuttuu, palauttaa true jos uusi
stagesFor(itemId, matId, repair) -> ['material','heat',...]  // ks. 1.3
recipeList() -> [{id, kind:'item'|'material', name, price, minRep, source, desc, group}]
```

### 1.2 Uudet ITEMS-kentät (kaikille esineille, myös vanhoille)
```js
group: 'arki'|'ase'|'varuste'|'koriste',
recipe: null | { price, minRep, source: 'shop'|'merchant'|'blueprint', desc },  // null = tunnettu alusta
stages: null | [...],         // null = vanha oletusketju; muuten täsmällinen ketju (ks. 1.3)
masterOf: null | 'sword',     // mestariversio: mihin vanhaan perustuu
```
Kaikki muut kentät kuten ennen (`name, part, gen, basePrice, minRep, units, hits, grind,
time, shape, edge, wishes`). `shape` max 40×14.

Uudet esineet (id: nimi / part / gen; ryhmä; resepti):

| id | nimi | ryhmä | stages (ilman materiaalia/korjausta) | resepti |
|---|---|---|---|---|
| shovel | Lapion terä | arki | heat, hammer, shape, quench | shop, rep 0 |
| sickle | Sirppi | arki | heat, hammer, shape, quench, grind | shop, rep 5 |
| key | Avain | arki | heat, hammer, shape, engrave | shop, rep 10 |
| dagger | Tikari | ase | heat, hammer, shape, quench, grind | shop, rep 15 |
| spear | Keihäänkärki | ase | heat, hammer, weld, shape, quench, grind | shop, rep 20 |
| mace | Nuijan pää | ase | heat, hammer, shape, weld, quench | shop, rep 30 |
| candle | Kynttilänjalka | koriste | heat, hammer, shape, engrave | shop, rep 20 |
| hinge | Koristeltu sarana | koriste | heat, hammer, shape, rivet, engrave | blueprint, rep 25 |
| helmet | Kypärä | varuste | heat, dish, rivet, quench | shop, rep 35 |
| mail | Rengaspanssari | varuste | heat, hammer, rivet | shop, rep 40 |
| spurs | Kannukset | varuste | heat, hammer, shape, engrave | blueprint, rep 45 |
| ring | Sormus | koriste | heat, shape, engrave | blueprint, rep 50 |
| waraxe | Sotakirves (masterOf axe) | ase | heat, hammer, weld, shape, quench, grind | merchant, rep 40 |
| knightsword | Ritarin miekka (masterOf sword) | ase | heat, hammer, shape, quench, grind, engrave | merchant, rep 55 |
| tourneyhelm | Turnauskypärä (masterOf helmet) | varuste | heat, dish, rivet, quench, engrave | merchant, rep 65 |

Mestariversioilla korkeampi basePrice (~1.8–2.2× pohjasta), enemmän hits, tiukempi muoto.
Hinnat ja ajat (`time` sekunteina) tasapainossa vanhojen kanssa.

### 1.3 stagesFor(itemId, matId, repair)
- Uusi työ: `['material', ...item.stages]`, tai vanhoille esineille (stages null) vanha ketju
  `['material','heat','hammer','shape','quench']` + `'grind'` jos `item.grind`.
- Jos materiaalilla on `extraStages` (esim. damasko `['fold']`), ne lisätään heti `'heat'`in jälkeen.
  Huom: materiaalia ei tiedetä ennen materiaalivaihetta → FORGE kutsuu stagesForia uudelleen
  materiaalivaiheen jälkeen ja päivittää ketjun.
- Korjaus: `['heat','hammer','shape','quench']` suodatettuna niin, että vain esineen ketjussa
  olevat vaiheet jäävät (esim. kypärä: heat, rivet, quench; sormus: heat, shape). Korjauksessa
  ei hiontaa, kaiverrusta eikä foldia.

### 1.4 Seosmateriaalit (MATERIALS, samat kentät kuin vanhoilla + recipe, extraStages)
| id | nimi / elat | resepti | huom |
|---|---|---|---|
| damascus | Damaskoteräs / damaskoteräksestä | merchant, rep 50 | extraStages ['fold']; kova, sitkeä, kaunis aaltokuvio; kallis |
| whitebronze | Valkopronssi / valkopronssista | merchant, rep 35 | kaunis kuin hopea mutta halvempi, pehmeä, matala takomislämpö |
Vanhoille materiaaleille `recipe: null`, `extraStages: null`.
Lisää myös `weld: 0..1` jokaiselle materiaalille = takohitsauslämpö (aivan palamisrajan alla, esim. burn − 0.04).

### 1.5 UPGRADES – neljä uutta (sama muoto: levels[0..3] {cost, val, name})
| key | nimi | val-merkitys |
|---|---|---|
| tongs | Pihdit | jäähtymisen jakaja: 1 / 1.25 / 1.5 / 1.8 (metalli jäähtyy cool/val) |
| coal | Kivihiili | hiilten hiipumisen kerroin: 1 / 0.8 / 0.65 / 0.5 |
| oil | Öljyallas | 0 = ei öljyä; 1 / 2 / 3 = öljy käytössä, val = öljyn ikkunan leveyskerroin 1 / 1.3 / 1.6 (taso 0 val 0) |
| molds | Taontamuotit | muotoiluvaiheen aloitusaukkojen kerroin: 1 / 0.75 / 0.55 / 0.4 (pienempi = valmiimpi alku) |

### 1.6 CUSTOMERS ja LINES
- `CUSTOMERS[].items` laajennetaan uusilla esineillä tyypin mukaan (kyläläinen: lapio, sirppi,
  avain; talollinen: lapio, sirppi, kynttilänjalka; kauppias: avain, sarana, kynttilänjalka,
  sormus, tikari; vartija: keihäänkärki, nuija, kypärä, rengaspanssari, tikari; ritari:
  kypärä, rengaspanssari, kannukset, ritarin miekka, sotakirves, turnauskypärä; aatelinen:
  sormus, kannukset, ritarin miekka, turnauskypärä, kynttilänjalka).
- Uusi `CUSTOMERS[].blueprintChance` (0.06–0.15).
- LINES lisäkentät (taulukot): `blueprint` ({item} = part: "Toin piirustuksen..."),
  `learned` ({item} = name), `merchantGreet`, `merchantPitch`, `merchantBye`, `merchantNoMoney`.

---

## 2. FORGE: ketjun yleistys + S.forgeKit

### 2.1 Ketju
`F.phases = S.data.stagesFor(itemId, null, repair)` enterissä; materiaalivaiheen jälkeen
`F.phases = S.data.stagesFor(itemId, F.matId, repair)` ja jatketaan oikeasta kohdasta.
Fallback jos stagesFor puuttuu: nykyinen kovakoodattu ketju. Vaihe-id jota PH:ssa ei ole →
ohitetaan turvallisesti (console.warn kerran), ei kaadu.
Ilman `hammer`-vaihetta (esim. sormus) muotoilun aloitusmöhkäle tehdään oletusvenytyksellä.
Ilman `shape`-vaihetta (kypärä, rengaspanssari) shape-pisteitä ei ole (null).

### 2.2 Tilaus
order voi sisältää `blueprint: true` (asiakkaan piirustus): esine ei ole tunnettu, mutta
forge sallii sen normaalisti. Näytä tilauskortissa "Asiakkaan piirustus".

### 2.3 Päivitykset forgessa
- tongs: kaikki metallin jäähtyminen (myös uudet vaiheet `kit.cool`in kautta) jaetaan `uv('tongs')`:lla.
- coal: hiilten hiipumistermi kerrotaan `uv('coal')`:lla.
- oil: jos `S.state.upgrades.oil >= 1`, karkaisuvaiheessa valitaan Vesi / Öljy (näppäin 1/2 ennen upotusta).
  Öljy: ikkuna leveämpi (× val), halkeamariski puolitettu, ei Sammutushalkeamaa ellei rajusti yli,
  mutta saavutettava kovuus × 0.85 (hardMod). Piirrä öljy tummana kellertävänä nesteenä
  saman altaan päälle (vaihda väri; ei tarvitse uutta spriteä) ja savua höyryn sijaan.
- molds: makeBlob-aukkojen osuus kerrotaan `uv('molds')`:lla.

### 2.4 S.forgeKit (julkinen rajapinta techniques.js:lle) – FORGE toteuttaa TÄSMÄLLEEN
```js
S.forgeKit = {
  F, PH,
  register(key, def),        // PH[key] = def; def.key = key
  endPhase(key, score, notes),   // päättää vaiheen, näyttää välipaneelin, jatkaa ketjua
  addFlaw(name, x, y), hasFlaw(name),
  flawPenalty(name, qualityPen, durabilityPen),   // rekisteröi uuden virheen sakot
  scoreWeight(key, weight, affects),  // affects: {durability:0..1, beauty:0..1, sharpness:0..1, weight:-1..1}
                                       // buildResult käyttää näitä tuntemattomille pisteavaimille
  cool(dt, mult=1),          // F.h -= mat.cool * mult * dt / uv('tongs'), rajattu 0..1
  enterReheat(), exitReheat(),
  clicked(), held(), key(code), keyHeld(code), mouseIn(x,y,w,h),
  btn(id,x,y,w,h,label,opts), txt(s,x,y,opts), label(s,y,color), rightPanel(title),
  drawGauge(opts), heatCol(h), metalCol(shade), metalColFor(matId,h,shade),
  sfx(name,opts), burst(x,y,n,opts), spawn(opts), shake(a), floatT(s,x,y,c),
  uv(key), stn(station), clamp, lerp, rnd,
  AREA: { x:52, y:40, w:412, h:260 },   // pelialue
  PANEL: { x:472, y:40, w:160, h:260 }, // oikea paneeli; napit tyypillisesti (480,270,142,22)
};
```
F:n kentät joita techniques.js saa lukea: `F.item, F.itemId, F.mat, F.matId, F.h, F.t, F.units,
F.repair, F.flaws, F.scores, F.reheat, F.uiOn, F.order`. Kirjoittaa saa vain `F.h`:ta (lämmitys/jäähtyminen).

Vaihe-olio (def), sama muoto kuin nykyiset PH.*:
```js
{ key, label, station /* drawWorkshopBG-asema */, help: [rivi1, rivi2],
  needsHeat: true|false,     // true: jos F.h < mat.heat.lo vaiheen alussa, forge aloittaa automaattisen pikakuumennuksen
  enter(), update(dt), draw(ctx), onReheat?() }
```
Scene hoitaa yhteisesti: taustan (station), himmennyksen, vaihepalkin, help-tekstin, HUDin,
välipaneelit, Esc-dialogin, ja reheat-tilan (kun `F.reheat` on tosi, scene ajaa ahjon
update/draw:n vaiheen sijaan; R-näppäin `enterReheat()` vaiheissa joissa needsHeat).
`F.uiOn` kertoo onko vaihe aktiivinen (ei dialogia/välipaneelia).

buildResult: vanhat painot ennallaan; tuntemattomat pisteavaimet painolla scoreWeight
(oletus 0.2) laatuun ja `affects`-osuudella attrs-arvoihin. result.scores sisältää kaikki avaimet.

---

## 3. TECH: js/techniques.js – viisi uutta vaihetta `S.forgeKit.register`illa

Jokainen syvä, hallittava ja palkitseva minipeli kuten nykyiset. Kaikki näkyvä teksti suomeksi
(fontin merkistö ASCII + ÄÖÅäöå…). Pisteet 0..100, uudet virheet flawPenaltyllä, painot scoreWeightillä.

- **weld – Takohitsaus** (station 'anvil', needsHeat): osat pitää kuumentaa hitsauslämpöön
  (`mat.weld`, kapea ikkuna aivan palamisrajan alla; pikakuumennus ahjossa), sirottele
  juoksute (booraksi) saumaan (klikkaa/vedä saumaa pitkin), ja lyö sauma kiinni nopeilla
  tarkoilla lyönneillä ennen kuin lämpö putoaa hitsausrajan alle (muutama sekunti!). Saumassa
  näkyvät kohdat joita ei ole vielä hitsattu. Virheet: "Kylmä sauma", "Kuonasulkeuma".
  affects: durability vahva.
- **fold – Taivutus ja kerrostus** (damaskoteräs; station 'anvil', needsHeat): toistuva sykli
  2–4 kertaa: taivuta tanko kaksinkerroin (vedä hiirellä kaari), hitsaa kerrokset (lyhyt
  hitsausrytmi), venytä. Kerrosmäärä kasvaa (2,4,8,16…) ja näkyy aaltokuviona. Liian monta
  sykliä kylmänä → delaminaatio. Virhe "Kerrokset irtoavat". affects: beauty + durability.
- **dish – Kupuntaonta** (kypärät; station 'anvil', needsHeat): pyöreä levy ylhäältä
  katsottuna, syvyyskartta väriliukuna. Lyö keskipisteen ympäri spiraalina ulkoa sisään;
  jokainen lyönti syventää lyöntikohtaa ja sen ympäristöä. Tavoiteprofiili (tasainen kupu)
  näytetään sivuprofiilina oikeassa paneelissa nykyisen profiilin rinnalla. Liian monta
  lyöntiä samaan kohtaan → ohentuma/repeämä. Virheet "Ohut kohta", "Kuhmurainen kupu".
  affects: durability + beauty.
- **rivet – Niittaus** (kypärät, sarana, rengaspanssari; station 'anvil', ei needsHeat –
  niitit kuumennetaan erikseen, näytä niitin oma pieni hehku): saumassa niittireiät; jokaiselle:
  aseta niitti (klikkaa reikää), sitten 2–3 ajoitettua lyöntiä niitin kannan muotoiluun
  (liian aikaisin/myöhään → vino tai löysä). Rengaspanssarille (itemId 'mail') eri tila:
  rivi renkaita, nopea rytmi – pujota rengas neljään naapuriin (klikkaa oikeat 4 renkaasta
  korostettuina) ja niittaa. Virheet "Löysä niitti", "Vino niitti". affects: durability.
- **engrave – Kaiverrus** (koriste-esineet, avain, kannukset, mestariversiot; station 'bench',
  ei needsHeat, kylmätyö): esineen pinnalla kuvio (köynnös, vaakuna, viivakuvio – valitse
  esineen mukaan, myös satunnaisuutta) katkoviivana; seuraa viivaa hiiri pohjassa tasaisella
  vauhdilla. Tarkkuus (etäisyys viivasta), tasaisuus, kattavuus. Lipsahdus (liian nopea
  liike) jättää naarmun. Virhe "Lipsahtanut kaiverrus". affects: beauty vahva.

Lisää `<script src="js/techniques.js"></script>` index.html:ään forge.js:n ja shop.js:n väliin.

---

## 4. SPRITES

- `drawItem` kaikille 15 uudelle esineelle (sama allekirjoitus, keskitetty, scale 1 koko
  n. 24–66 px; mail renkaina, helmet sivukuvana, ring pienenä mutta luettavana – voi piirtää
  sisäisesti suurempana). Damaskolle aaltokuvio, valkopronssille vaalea kultainen sävy
  (värit tulevat MATERIALS[].colors, mutta damasko-kuvio piirretään erikseen kun materialId === 'damascus').
- `ITEM_SIZE` päivitettynä kaikille.
- `drawIcon` uudet: 'scroll' (resepti), 'book', 'pouch'.
- `drawTool` uudet: 'tongs' (jos ei ole), 'coal' (hiilisäkki), 'oil' (öljyastia), 'molds' (taontamuotti/tuurna).
- Uusi asiakastyyli `makeLook('traveler')`: kiertelevä kauppias – leveälierinen hattu, matkaviitta,
  reppu/laukku selässä, värikäs huivi.
- Pajan taustaan (drawShopBG) pieni lisä: jos `S.state.upgrades` sisältää oil ≥ 1 tai coal ≥ 1,
  näytä öljyastia / hiilisäkki pajassa (luettava ajonaikaisesti; välimuistin avaimeen tasot).

---

## 5. SHOP

- `ensureState()`: lisää `recipes` oletuksella (1.1) ja `merchant: {day:0}` jos puuttuu.
- Asiakkaan esinevalinta: vain tunnetut (`S.data.knows`) ja minRep-ehdon täyttävät.
  **Piirustustilaus**: `blueprintChance`lla asiakas tilaa esineen, jota ei tunneta mutta jonka
  `recipe.minRep <= rep + 10` (mieluiten source 'blueprint'); order.blueprint = true,
  repliikki LINES.blueprint, tilauskortissa "Piirustus". Luovutuksessa laatu ≥ 60 →
  `S.data.learn(item)`, juhlaefekti + "Opit reseptin: X!" (LINES.learned). Huono työ → ei opi.
- **Reseptikauppa**: uusi scene `recipes` (nappi dayEnd-ruudussa "Reseptit" Työkalujen viereen).
  Lista source 'shop' -resepteistä ryhmittäin (välilehdet: Arki / Aseet / Varusteet / Koriste),
  drawItem-kuva, nimi, kuvaus, takomisvaiheet lyhyesti (esim. "Ahjo · Vasarointi · Takohitsaus…"),
  hinta, vaadittu maine (lukittu jos ei riitä), Osta. Tunnetut merkitty "Osattu".
- **Kiertelevä kauppias**: päivän alussa (päivästä 3 alkaen, ~35 % todennäköisyys, ei kahtena
  päivänä peräkkäin) ensimmäinen vierailija on kauppias (`makeLook('traveler')`). Oma
  näkymä shop-scenessä: tarjoaa 2–3 satunnaista tuntematonta reseptiä source 'merchant'
  (mestariversiot, seokset) + mahdollisesti 1 'shop'-reseptin alennuksella. Lukitut maineen
  takia näytetään mutta ei myydä. Ostot → learn. Nappi "Hyvästi". LINES.merchant*.
- **Työkalut-näkymä**: 9 päivitystä ei mahdu nykyiseen 5 riviin → kaksi saraketta tai
  välilehdet (Takominen / Paja) tai vieritys. Uudet: tongs, coal, oil, molds.
- Opitun reseptin esineet alkavat näkyä tilauksissa heti seuraavasta asiakkaasta.

---

## Yleiset säännöt

- Kirjoita vain omat tiedostosi. Toisen moduulin funktioita kutsutaan vain tämän ja SPEC.md:n
  mukaan; lue toteutukset jos ne ovat jo olemassa. Puolustava koodi: jos jokin uusi kenttä
  tai funktio puuttuu, toimi järkevästi (fallback) äläkä kaadu.
- Kohdennetut muutokset olemassa oleviin tiedostoihin (Edit), ei uudelleenkirjoitusta.
- Ei ulkoisia resursseja, ei alert/confirm/prompt, ei uusia globaaleja (vain S.*).
- JS:ää ei voi ajaa (ei nodea eikä selainta, älä asenna/lataa mitään): lue koodisi huolellisesti
  läpi lopuksi. Raportoi tarkat rajapinnat ja poikkeamat.
