# Autós játék 4 éveseknek – tervezési dokumentum

Dátum: 2026-12-20 · Állapot: jóváhagyva (2026-12-20); látványirány: mockups/latvany-vazlat.html

> **Megjegyzés (2026-12-22):** ezt a dokumentumot a [küldetések és útközbeni események specifikációja](2026-12-22-kuldetesek-design.md) egészíti ki.
> A döntéses (billentéses) irányítás megszűnt, sávot csak érintés vagy billentyű vált (lásd 11.w).

## 1. Szándék és cél

Egy felülnézetes autós webjáték egy 4 éves gyereknek, amit a készülék (tablet/telefon)
döntésével irányít. A gyerek egy autót vezet egy többsávos úton, kikerüli a többi
járművet, csillagokat gyűjt, és a csillagokkal új járműveket old fel. Pár perces menetek
után célba érkezik.

A legfontosabb minőségi elvárás: **motiváló, de nem túlingerlő**. A játék nyugodt,
kiszámítható, sikerélményt ad, és természetes megállási pontokat kínál.

## 2. Célok, nem-célok, anti-célok

**Célok**
- Döntéssel irányítható, felülnézetes, 3 sávos autós játék.
- Nincs vesztés; ütközéskor csak rövid lassulás.
- Csillaggyűjtés → járművek feloldása → garázs.
- ~3 perces menetek, változó célállomásokkal.
- Telepíthető, offline működő PWA.

**Nem-célok**
- Backend, felhasználói fiók, szinkronizálás több eszköz között.
- Ranglista, többjátékos mód, reklám, vásárlás.
- Szövegolvasást igénylő UI (a gyerek nem olvas).
- Növekvő nehézség, szintek, időre menő kihívás.

**Anti-célok (ha ezek előfordulnak, a játék kudarc, még ha működik is)**
- Villogás, gyors színváltás, erős kontraszt, hirtelen hangos hang.
- Büntetés-érzet: game over, életvesztés, csillagvesztés, piros figyelmeztetés.
- A gyerek véletlenül kinavigál, beállításokba téved, vagy elakad egy képernyőn.
- Végtelen „még egy” hurok megállási pont nélkül.
- Túl pontos motoros koordinációt igénylő irányítás (frusztráció).

## 3. Játékmenet

### 3.1 Képernyők és folyamat

```
Indító ("Indulhat!" gomb, szenzor-engedély + kalibráció)
   └─► Garázs (jármű kiválasztása) ──► Menet ──► Megérkezés
                ▲                                  │
                └──────── "Garázs" ◄───────────────┤
                          "Még egy kör" ───────────┘ (vissza a Menetbe)
   Pihenő-javaslat: 3 egymást követő menet után a Megérkezés képernyő
   egy "Az autók is elfáradtak 🌙" jelenetet mutat (nem kötelező megállás,
   de a "Még egy kör" gomb itt kisebb/hátrébb kerül).
```

- **Indító:** egy nagy gomb. Megnyomásra: iOS-en `DeviceOrientationEvent.requestPermission()`,
  hang feloldása (AudioContext resume), Wake Lock kérése, döntés-nullpont kalibrálása
  (az aktuális tartás = semleges). Ha az engedélyt megtagadják vagy nincs szenzor:
  tartalék vezérlés (érintés a képernyő bal/jobb felén).
- **Garázs:** feloldott járművek nagy, koppintható kártyákon; zártak szürke sziluettként.
  Felül a következő feloldásig tartó csillagsáv. Nagy „indulás” gomb.
- **Menet:** lásd 3.2.
- **Megérkezés:** az autó beáll a célba, a menet csillagai egyesével átrepülnek a
  gyűjtősávba; ha új jármű nyílik, külön bemutató pillanat (lassú beúszás, halk dallam).
  Két nagy gomb: „Még egy kör” (▶) és „Garázs” (🏠) – ikonok, nem szöveg.

### 3.2 A menet

- **Út:** 3 sáv, függőleges, felfelé „haladunk” (az út lefelé görget). Álló tájolás.
- **Irányítás:** diszkrét sávváltás.
  - Döntés (gamma tengely, kalibrált nullponttól) > **küszöb** (javaslat: 12°) → egy sáv
    arra; az autó sima animációval (~250 ms, easing) átcsúszik.
  - Újabb sávváltáshoz a döntésnek vissza kell térnie a **holtsávba** (javaslat: < 6°)
    – hiszterézis, hogy ne ugráljon.
  - Szélső sávból kifelé döntés: nincs hatás (nincs fal-ütközés).
- **Forgalom:** lassú, ritka járművek ugyanabban az irányban, lassabban mint a játékos.
  **Invariáns:** a spawner soha nem zárja le mindhárom sávot ugyanabban a sorban; mindig
  marad elérhető szabad sáv, és két egymást követő akadály között van elég idő sávot váltani.
- **Ütközés:** a játékos sebessége ~50%-ra esik, majd ~1,5 s alatt simán visszaáll;
  kis rázkódás (pár px, lassú), halk „bump”. Az ütközött jármű áthalad (nincs egymásba
  ragadás); ütközés után ~1 s „sérthetetlenség”, hogy ne ismétlődjön.
- **Csillagok:** sávokban érkeznek; áthajtva felszedés, halk csilingelés, a csillag
  puha mozgással a felső sávba repül. Ütközés nem vesz el csillagot.
  Javaslat: menetenként ~15–20 csillag érhető el, a forgalom elrendezése nem kényszerít
  választásra csillag és ütközés között (csillag soha nincs közvetlenül akadály előtt).
- **Haladásjelző:** oldalt függőleges vonal, mini autó halad a célzászló felé.
- **Hossz:** alapból 180 s (szülői beállításban 120–300 s).
- **Tempó:** egy meneten belül állandó; nincs gyorsulás, nincs „hajrá”.
- **Szünet:** `visibilitychange` (háttérbe kerül) → automatikus szünet; visszatéréskor
  egy nagy ▶ gomb folytatja.

### 3.3 Célállomások

Menetenként váltakozó cél (sorban körbe): tanya, tengerpart, játszótér, nagymama háza,
erdő. A cél a menet végén megjelenik az út tetején, és az út széli díszletei (fák, homok,
mező) is hozzá igazodnak.

### 3.4 Járművek és feloldás

- 8 jármű, sorrendben: kisautó (alap), tűzoltóautó, busz, traktor, mentő, kukásautó,
  rendőrautó, fagyiskocsi.
- Feloldási költség (javaslat, könnyen hangolható konfigurációban):
  5, 15, 25, 35, 45, 55, 65 csillag (a 2. jármű már az első menetben megnyílik).
- A csillagsáv mindig a *következő* feloldásig mutat.
- Minden jármű csak kinézetben különbözik (játékmenet-hatása nincs).
- Ha minden feloldva: a csillagok tovább gyűlnek, a sáv helyén egy teli „trófea”
  jelenik meg (nincs több feloldandó; nem baj).

### 3.5 Szülői beállítások

- Elérés: a garázs egyik sarkában egy kis fogaskerék, **2 s hosszú nyomásra** nyílik.
- Tartalom: hang be/ki, zene be/ki, menethossz (2/3/5 perc), döntés-érzékenység
  (alacsony/közepes/magas → küszöb 16°/12°/9°), haladás nullázása (megerősítéssel).

## 4. Látvány és hang (ingerszegény irányelvek)

- Pasztell, alacsony telítettségű paletta; zöld/bézs környezet, szürkéskék út.
- Nincs villogás; minden animáció lassú easing-gel, ≥ 200 ms; nincs képernyőrázás
  az ütközés pár px-es autórázkódásán túl.
- Kevés egyidejű mozgó elem (≤ 5 jármű + csillagok a képen).
- Grafika: egyszerű, lekerekített formák, kódban/SVG-ben rajzolva (saját assetek,
  nem kell külső grafika). Jármű = felülnézeti sziluett + 1–2 jellemző részlet.
- Hang: halk, rövid, puha hangok (csilingelés, bump, érkezési dallam). Opcionális
  nyugodt háttérzene alacsony hangerőn. Alapértelmezés: hang be, zene ki.
- UI: nagy érintési célok (≥ 80 px), szöveg helyett ikonok.

## 5. Megközelítések

| | Megoldás | Előny | Hátrány |
|---|---|---|---|
| **A (választott)** | TypeScript + Canvas 2D, saját kis motor, Vite | kicsi, teljes kontroll, tiszta OOP rétegek, a logika böngésző nélkül tesztelhető | animációt, hangot magunknak kell írni (itt kevés) |
| B | Phaser 3 + TS | kész tween/hang/jelenet | ~1 MB, saját API, nehezebb a logikát leválasztani; túlméretezett |
| C | Angular + Canvas | ismerős keretrendszer | két paradigma, zónán kívüli loop, nagyobb csomag, nincs nyereség |

**Választás: A** – a felhasználó döntése. Indok: egyszerű játéklogika és szándékosan
visszafogott látvány mellett egy motor kevés hasznot ad, viszont a tiszta, rétegezett
OOP struktúra jól karbantartható és tesztelhető.

## 6. Architektúra (döntött keret)

```
src/
  core/        Game (requestAnimationFrame loop, delta time, clamp), SceneManager, Scene (interfész)
  scenes/      StartScene, GarageScene, RideScene, ArrivalScene, RestScene
  domain/      LaneSystem, Spawner (szabad-sáv invariáns), CollisionSystem,
               PlayerCar, TrafficCar, Star, RideClock, VehicleCatalog, UnlockPolicy
  input/       InputProvider (interfész) → TiltInput, TouchInput, KeyboardInput (dev)
  services/    ProgressStore (localStorage, verziózott séma + migráció),
               SettingsStore, AudioService (Web Audio), WakeLockService
  render/      Renderer (Canvas 2D, DPR-kezelés), sprite-rajzolók járművenként
  config/      hangolható számok (sebességek, küszöbök, költségek, menethossz)
```

- A `domain/` réteg nem hivatkozik DOM-ra/Canvasra → Vitest unit tesztek (spawner-
  invariáns, sávváltás hiszterézise, feloldási logika, menetóra).
- Determinisztikus, seedelhető véletlengenerátor a spawnerben (tesztelhetőség).
- Vászon: álló, logikai felbontás (pl. 540×960) DPR-rel skálázva, letterbox.
- Tájolás: a manifestben `portrait`; ha a készülék fekvő, egy „fordítsd el” ikon.

## 7. Kiszolgálás és fejlesztési folyamat

- **PWA:** `vite-plugin-pwa` (manifest, service worker, offline precache, ikonok).
- **Dev:** `vite --host` + `@vitejs/plugin-basic-ssl` (HTTPS a helyi hálón, a
  döntés teszteléséhez valódi eszközön). Asztali gépen `KeyboardInput` (←/→).
- **Prod:** multi-stage Dockerfile:
  1. `node:22-alpine`: `npm ci && npm run build`
  2. `nginx:alpine`: csak `dist/`; hash-elt assetekre hosszú `Cache-Control: immutable`,
     `index.html`, `sw.js`, `manifest.webmanifest` → `no-cache`.
- TLS a reverse proxy (pl. Caddy/Traefik) feladata, nem az nginx konténeré.
- Dev-hez Docker nem kötelező; opcionálisan `docker-compose.dev.yml` bind mounttal.

## 8. Ismert buktatók (kezelendők)

- iOS szenzor-engedély csak user gesztusra → Indító képernyő.
- Kalibráció induláskor és minden menet elején (újra-nullázás).
- Holtsáv + hiszterézis a döntésen.
- Wake Lock menet közben; elengedés szünetben/háttérben.
- Hang csak gesztus után (AudioContext resume az Indítón).
- Delta time-alapú mozgás, delta felső korlát (pl. 50 ms) tab-visszatéréskor.
- localStorage sérült/régi séma → biztonságos alapértelmezés, nem összeomlás.
- Gyerekbiztosítás: PWA standalone mód; a böngészős „útmutatott hozzáférés”
  (iOS Guided Access / Android képernyő-rögzítés) használatát a szülőnek javasoljuk
  egy rövid README-ben.

## 9. A builderre bízott döntések

- Pontos paletta, formák, hangok elkészítése (a 4. pont irányelvei szerint).
- Sebességek, spawn-gyakoriság finomhangolása (config-ból).
- Tesztkeret részletei (Vitest javasolt), lint/format beállítások.
- Az nginx konfiguráció részletei a 7. pont szabályain belül.

## 10. Saját döntéseim (a felhasználó által nem kért, ellenőrizendő)

3 sáv · diszkrét sávváltás · 180 s alap menethossz · 8 jármű és a költségek ·
pihenő-javaslat 3 menet után · célállomások listája · szülői menü 2 s hosszú nyomással ·
hang alapból be, zene ki · tartalék érintéses vezérlés · kódban rajzolt grafika.

## 11. Változások a tableten végzett teszt után (2026-12-20)

- **Kormányzás:** a döntés a teszttableten rossz tengelyre reagált. A fix tengely helyett *betanított kormány*:
  a szülő megmutatja a semleges tartást és a „jobbra” mozdulatot (első indításkor, ill. Szülői beállítások →
  Kormány beállítása). A mérés a gravitáció elmozdulása a betanított irányba, a semlegesre merőlegesen — így a
  tengely és az előjel készüléktől, tájolástól és tartási módtól független. Az „Irány megfordítása” kapcsoló
  ezzel feleslegessé vált (a mentett érték kompatibilitás miatt megmarad).
- **Sebesség:** csillagonként +16% sebesség (eredetileg +8%, a felhasználó kérésére duplázva), összeadódva, legfeljebb 2× (eredetileg 1,6×, a felhasználó kérésére emelve); ütközéskor sima
  visszaállás az alapsebességre (a korábbi „félsebességre lassulás” helyett). Hangolás: `starSpeedStep`,
  `maxSpeedFactor`, `speedEaseS` a `gameConfig.ts`-ben.
- **Érzékenyebb döntés:** küszöbök 10° / 7° / 5° (korábban 16° / 12° / 9°), holtsáv = küszöb / 2.
- **Visszatérés középre ne váltson sávot:** (1) a viszonyítási alap a betanításkor rögzített semleges tartás,
  nem a menet indításának pillanata; amíg nincs kormányzás, a semleges lassan követi a testtartást;
  (2) visszalendülés-védelem: sávváltás után ellenkező irányú váltás csak ≥ 0,25 s középen pihenés után.

### 11.x Gyorsulásérzet és hang (tableteszt után)
- Csillagnál: rövid előrelendülés (max 16 px, 0,5 s), emelkedő „suhanás” hang a csilingelés mellé, gyorsabb sebességkövetés (speedEaseS 0,25).
- Sebességvonalak az úton és szélcsík az autó mögött; számuk/hosszuk/átlátszatlanságuk a sebességgel nő (alpha ≤ 0,4, villogás nélkül).
- Hang: hangerők 0,12–0,35 csúcs (zene 0,08); minden érintés-felengedés újraéleszti az AudioContextet (iOS „interrupted” állapot); `navigator.audioSession.type = 'playback'` (iOS némító kapcsoló).

### 11.y Dudálás és ajándék
- Dudálás a bal alsó, úton kívüli kék dudagombbal (ikon: gumilabdás duda), legfeljebb 0,6 s-onként, halvány hanghullám-ívekkel az autó előtt. A képernyő többi részén az érintés továbbra is sávot vált (bal/jobb fél) – döntéssel együtt is. Az érintéses kormányzást a menet-jelenet kezeli logikai koordinátákban (a korábbi, nyers canvas-eseményre figyelő TouchInput megszűnt).
- Érkezéskor a csillagok (és az esetleges új jármű) után ajándékdoboz jelenik meg; koppintásra – vagy 3 s után magától – kinyílik, és a célhoz illő meglepetés bújik elő (tanya: csibe, tengerpart: kagyló, játszótér: lufi, nagymama: süti, erdő: sün). A gombok ezután jelennek meg.

### 11.z Dudálásra félrehúzódó autó
- A dudagomb megnyomásakor (`RideSession.honk()`) a játékos sávjában, előtte legfeljebb `honkYieldRangePx` (360 px, kb. 4 autóhossz) távolságra lévő **legközelebbi** autó átsorol egy szomszéd sávba.
- Célsáv csak szabad lehet: nincs benne autó ±1,6 autóhossznyi távolságon belül, és nincs fölötte csillag (a csillag gyorsabban jön, átmenne rajta; így marad érvényes a „csillag csak forgalommentes sávba” invariáns). Ha mindkét szomszéd szabad, a tágasabb nyer; ha egyik sem, az autó marad (a dudaszó ettől még szól).
- A sáv logikailag azonnal vált (onnantól nincs ütközés), a rajz `yieldLaneChangeMs` (700 ms) alatt, lágy ki-be gyorsítással követi (`entityX`).
- Csak vezetés közben működik; a 0,6 s-os dudálási cooldown erre is vonatkozik.
- **Index:** a félrehúzódó autó a célsáv felőli oldalon elöl-hátul borostyán színnel villog (`blinkPeriodS` 0,5 s). Ha legalább `yieldSignalMinDistPx` (220 px) távolságra van, előbb `yieldSignalS` (0,6 s) ideig csak villog, és utána indul el; közelebbről villogva rögtön indul, nehogy a rajzon rácsússzon a játékosra. A villogás a sávváltás végén abbamarad. Egy már félreállt autó újra félreállhat, ha a játékos mögé sorol, és megint dudál.

### 11.w A döntéses irányítás megszűnt (2026-12-22, a felhasználó kérésére)
- Sávváltás csak érintéssel (a képernyő bal/jobb fele), asztali gépen ←/→ billentyűvel. A mozgásérzékelő-engedély, a kormány betanítása, az érzékenység-beállítás és a `spikes/tilt-test` törölve.
- A dokumentum korábbi, döntésre vonatkozó részei (2., 3.1, 3.2, 3.5, 7., 8. és 11. pont) történeti jellegűek.
- A régi beállítás-mentések betölthetők: a döntés-mezők kimaradnak, a hang, zene és menethossz megmarad.
