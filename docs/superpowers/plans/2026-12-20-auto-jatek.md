# Autós játék 4 éveseknek – megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Döntéssel irányítható, felülnézetes, 3 sávos, vesztés nélküli autós PWA 4 éveseknek, csillaggyűjtéssel, járműfeloldással és ~3 perces, célba érkező menetekkel.

**Architecture:** Keretrendszer nélküli TypeScript + Canvas 2D. Szigorú rétegek: `domain/` (tiszta logika, nincs DOM) ← `scenes/` (állapotgép, összekötés) → `render/` (Canvas rajzolás) / `input/` / `services/` (böngésző API-k). A domain determinisztikus (seedelt RNG), Vitesttel tesztelt; a böngészőfüggő rétegek vékonyak, fake-ekkel tesztelve (jsdom).

**Tech Stack:** TypeScript 5 (strict), Vite 6, Vitest + jsdom, vite-plugin-pwa, @vitejs/plugin-basic-ssl, Docker (node:22-alpine → nginx:alpine).

**Spec:** `docs/2026-12-20-auto-jatek-design.md` (látványirány: `mockups/latvany-vazlat.html`)

Projektgyökér: `/home/user/auto-jatek` (minden útvonal ehhez képest).

## Global Constraints

- Nincs backend, nincs hálózati hívás futás közben; offline is teljes értékű.
- Nincs vesztés: nincs game over, nincs csillagvesztés, nincs piros figyelmeztetés.
- Nincs villogás; minden animáció ≥ 200 ms, easinggel. Egyszerre ≤ 5 jármű a képen.
- UI szöveg nélkül (ikonok); érintési célok ≥ 80 px (logikai koordinátában).
- Logikai vászon: 540×960, álló; DPR-skálázás, letterbox.
- 3 sáv; sávváltás animáció 250 ms.
- Döntés: küszöb 12° (érzékenység: alacsony 16° / közepes 12° / magas 9°), holtsáv = küszöb / 2.
- Ütközés: sebesség ×0,5, visszaállás 1,5 s alatt; 1 s sérthetetlenség.
- Menethossz: alap 180 s; választható 120 / 180 / 300 s. Tempó egy meneten belül állandó.
- Járművek sorrendben: car, fire, bus, tractor, ambulance, garbage, police, icecream. Feloldási költségek (egyenként): 5, 15, 25, 35, 45, 55, 65 → kumulált küszöbök: 5, 20, 45, 80, 125, 180, 245 összegyűjtött csillag. A csillag nem költődik el.
- Menetenként ~15–20 elérhető csillag.
- Célállomások körben: farm, beach, playground, grandma, forest.
- Pihenő-jelenet 3 egymást követő menet után (munkameneten belül számolva).
- Szülői menü: 2 s hosszú nyomás a fogaskeréken.
- Alapértelmezett beállítások: hang be, zene ki, 180 s, közepes érzékenység.
- delta time felső korlát: 50 ms.

## Review Focus

1. **Döntés a küszöb körül remegve** (gyerekkéz) → pontosan egy sávváltás, nem ugrálás oda-vissza. → Task 2 `does not re-trigger while tilt oscillates between deadzone and threshold`.
2. **Sérült / régi / hiányzó localStorage** → alapértelmezett haladás, nem fehér képernyő. → Task 5 `load returns defaults for corrupt JSON / unknown version`.
3. **Hosszú háttérbe kerülés után visszatérés** → nincs „ugrás”, a menet szünetel. → Task 8 `clamps dt to 50ms` + `pauses on hidden`.
4. **Szenzor-engedély megtagadva vagy nincs szenzor (asztali gép)** → a játék érintéssel/billentyűvel ugyanúgy játszható. → Task 7 `falls back to touch when permission denied`.
5. **Minden jármű feloldva** → a csillagsáv trófea-állapotba vált, nincs NaN/osztás nullával. → Task 5 `progressToNext returns complete when all unlocked`.

---

## Fájlstruktúra

```
index.html                     egyetlen <canvas id="game">
vite.config.ts                 PWA + basic-ssl (csak dev), vitest config
src/main.ts                    összerakás (composition root)
src/config/gameConfig.ts       minden hangolható szám (Global Constraints értékei)
src/domain/rng.ts              seedelt RNG
src/domain/LaneSteering.ts     döntés → sávváltási szándék (hiszterézis)
src/domain/PlayerCar.ts        sáv, x-animáció, sebesség, ütközés-lassulás
src/domain/Spawner.ts          forgalom + csillag sorok, invariánsok
src/domain/RideSession.ts      egy menet aggregátuma: update(dt) → események
src/domain/vehicles.ts         VehicleId, katalógus, UnlockPolicy
src/domain/destinations.ts     célállomások
src/services/ProgressStore.ts  haladás (localStorage, verziózott)
src/services/SettingsStore.ts  beállítások
src/services/AudioService.ts   Web Audio, szintetizált puha hangok
src/services/WakeLockService.ts
src/input/InputProvider.ts     interfész + TiltInput, TouchInput, KeyboardInput
src/core/Game.ts               loop, dt clamp, visibility pause
src/core/SceneManager.ts       Scene interfész + váltás
src/render/Viewport.ts         DPR, letterbox, képernyő→logikai koordináta
src/render/shapes.ts           rr(), star()
src/render/vehicleSprites.ts   8 jármű rajzolója (a mockup alapján)
src/render/RideRenderer.ts     út, díszlet, forgalom, csillagok, HUD
src/render/ui.ts               gombok, kártyák, csillagsáv rajzolása + hit-test
src/scenes/*.ts                Start, Garage, Ride, Arrival, Rest, Settings
tests/**                       a src tükre
Dockerfile, nginx.conf, docker-compose.dev.yml, .dockerignore, README.md
```

---

### Task 1: Projektváz és konfiguráció

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`, `src/main.ts`, `src/config/gameConfig.ts`
- Test: `tests/config/gameConfig.test.ts`

**Interfaces:**
- Produces: `export const CONFIG` (readonly, `as const`) a következő kulcsokkal: `logicalWidth=540`, `logicalHeight=960`, `laneCount=3`, `roadX`, `roadWidth`, `laneChangeMs=250`, `sensitivityDeg={low:16,medium:12,high:9}`, `scrollSpeed` (px/s, kiinduló 135), `trafficSpeedFactor=0.45`, `bumpSpeedFactor=0.5`, `bumpRecoverS=1.5`, `invulnerableS=1`, `rideDurationsS=[120,180,300]`, `defaultRideS=180`, `unlockCosts=[5,15,25,35,45,55,65]`, `maxDtS=0.05`, `restAfterRides=3`, `maxVehiclesOnScreen=5`, `longPressMs=2000`, `minTouchTarget=80`.
- Scripts: `npm run dev` (vite --host), `npm run build` (tsc --noEmit && vite build), `npm test` (vitest run).

- [ ] **Step 1:** `git init`, `.gitignore` (`node_modules`, `dist`, `.vite`), `npm init`, dev-függőségek: `typescript vite vitest jsdom vite-plugin-pwa @vitejs/plugin-basic-ssl`. `tsconfig`: `strict`, `noUncheckedIndexedAccess`, `target ES2022`, `lib [ES2022, DOM]`. Vitest: `environment: 'jsdom'`.
- [ ] **Step 2: Failing test** `gameConfig.test.ts`: `sum(unlockCosts) === 245`; `rideDurationsS` tartalmazza `defaultRideS`-t; `sensitivityDeg.medium === 12`; `roadX + roadWidth <= logicalWidth`.
- [ ] **Step 3:** `npm test` → FAIL (modul nem létezik).
- [ ] **Step 4:** `gameConfig.ts` megírása; `index.html` egy teljes képernyős `<canvas id="game">`, `touch-action:none`, `overscroll-behavior:none`, háttér `#f4efe6`; `main.ts` egyelőre kitölti a vásznat a háttérszínnel.
- [ ] **Step 5:** `npm test` → PASS; `npm run build` → hiba nélkül.
- [ ] **Step 6:** Commit `chore: project scaffold and game config`.

### Task 2: RNG és döntés → sávváltás (LaneSteering)

**Files:**
- Create: `src/domain/rng.ts`, `src/domain/LaneSteering.ts`
- Test: `tests/domain/rng.test.ts`, `tests/domain/LaneSteering.test.ts`

**Interfaces:**
- Produces: `type Rng = () => number` (0 ≤ x < 1); `createRng(seed: number): Rng` (mulberry32).
- Produces: `type SteerIntent = -1 | 0 | 1`; `class LaneSteering { constructor(thresholdDeg: number); setThreshold(deg: number): void; update(tiltDeg: number): SteerIntent; reset(): void }` – `tiltDeg` már kalibrált (0 = semleges, + = jobbra).

Szabály: „armed” állapotban |tilt| ≥ küszöb → egyszer visszaad ±1-et és „disarmed” lesz; csak |tilt| < küszöb/2 esetén lesz újra „armed”.

- [ ] **Step 1: Failing tests:**
  - `createRng(42)` kétszer ugyanazt a sorozatot adja; minden érték `[0,1)`.
  - `returns 1 once when tilt crosses +threshold` (update(13) → 1, update(14) → 0).
  - `returns -1 for left tilt` (update(-12) → -1).
  - `does not re-trigger while tilt oscillates between deadzone and threshold` (13 → 1, 7, 11, 8, 13 → mind 0).
  - `re-arms after returning into deadzone` (13 → 1, 5 → 0, 13 → 1).
  - `ignores small tilts` (11.9 → 0).
  - `setThreshold(16)` után 13 → 0.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementáció.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(domain): seeded rng and tilt lane steering with hysteresis`.

### Task 3: PlayerCar (sáv, animáció, ütközés-lassulás)

**Files:**
- Create: `src/domain/PlayerCar.ts`
- Test: `tests/domain/PlayerCar.test.ts`

**Interfaces:**
- Consumes: `CONFIG`, `SteerIntent`.
- Produces: `class PlayerCar { lane: number; readonly x: number /* logikai px, a sávközép felé animál */; readonly speedFactor: number /* 0.5..1 */; readonly invulnerable: boolean; steer(intent: SteerIntent): void; bump(): boolean /* false ha sérthetetlen */; update(dt: number): void }` + `laneCenterX(lane: number): number` (export, `CONFIG.roadX/roadWidth`-ből).

x-animáció: easeOutCubic `laneChangeMs` alatt a régi x-ről az új sávközépre; animáció közbeni újabb steer az aktuális x-ről indul. Sebesség bump után 0,5-ről lineárisan 1-re `bumpRecoverS` alatt.

- [ ] **Step 1: Failing tests:** szélső sávból kifelé steer → sáv változatlan; steer(1) után 250 ms update → x === laneCenterX(2); 125 ms-nál x a két sávközép között; bump() → speedFactor 0.5 és true; azonnali második bump() → false; 1,5 s után speedFactor 1; 1 s után invulnerable false.
- [ ] **Step 2:** FAIL. **Step 3:** implementáció. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(domain): player car movement and bump recovery`.

### Task 4: Spawner (forgalom és csillagok invariánsokkal)

**Files:**
- Create: `src/domain/Spawner.ts`
- Test: `tests/domain/Spawner.test.ts`

**Interfaces:**
- Consumes: `Rng`, `CONFIG`, `VehicleId` (Task 5-ből – itt egyelőre `string` típusú `skin`).
- Produces:
  - `type Entity = { id: number; kind: 'traffic' | 'star'; lane: number; y: number; skin?: string; collected?: boolean }` (y logikai px, lefelé nő).
  - `class Spawner { constructor(rng: Rng, opts?: { rowGapPx?: number; starsPerRideTarget?: number }); stopped: boolean; update(dt: number, scrollPx: number, entities: Entity[]): Entity[] /* új entitások */ }`

Algoritmus (az implementátor nem tudná kitalálni):
- „Sorokban” spawnol a képernyő teteje fölött (y = -120), két sor között `rowGapPx` (alap 260) gördülés-távolság.
- Egy sorban **legfeljebb 1** forgalmi jármű (→ mindig ≥ 2 szabad sáv).
- Egy sor: ~55% forgalom, ~45% csillag (csillag sorba 1 csillag). Az arányt úgy hangold, hogy 180 s alatt 15–20 csillag jöjjön.
- Csillag nem kerülhet olyan sávba, ahol az előző sorban forgalom volt (nincs „csillag közvetlenül akadály előtt”, nincs kényszerválasztás).
- A képen lévő forgalmi járművek száma ≤ `maxVehiclesOnScreen`.
- `stopped = true` után nem spawnol.

- [ ] **Step 1: Failing tests** (seed 1..50 ciklusban, 180 s szimuláció 1/60 s lépéssel, scroll = `CONFIG.scrollSpeed`):
  - `never more than one traffic per row`.
  - `star never in same lane as traffic of previous row`.
  - `on-screen traffic never exceeds 5`.
  - `spawns 15–20 stars per 180s ride` (minden seedre).
  - `spawns nothing after stopped`.
- [ ] **Step 2:** FAIL. **Step 3:** implementáció. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(domain): spawner with free-lane and fair-star invariants`.

### Task 5: Járművek, feloldás, haladás és beállítások tárolása

**Files:**
- Create: `src/domain/vehicles.ts`, `src/domain/destinations.ts`, `src/services/ProgressStore.ts`, `src/services/SettingsStore.ts`
- Test: `tests/domain/vehicles.test.ts`, `tests/services/ProgressStore.test.ts`, `tests/services/SettingsStore.test.ts`

**Interfaces:**
- Produces:
  - `type VehicleId = 'car'|'fire'|'bus'|'tractor'|'ambulance'|'garbage'|'police'|'icecream'`; `VEHICLES: readonly VehicleId[]` ebben a sorrendben.
  - `unlockedCount(totalStars: number): number` (1..8); `isUnlocked(id, totalStars): boolean`; `progressToNext(totalStars): { complete: true } | { complete: false; have: number; need: number; next: VehicleId }` (`have/need` a két kumulált küszöb közötti szakaszra).
  - `type DestinationId = 'farm'|'beach'|'playground'|'grandma'|'forest'`; `destinationFor(rideIndex: number): DestinationId`.
  - `type Progress = { version: 1; totalStars: number; selected: VehicleId; ridesCompleted: number }`; `class ProgressStore { constructor(storage: Storage, key?: string); load(): Progress; save(p: Progress): void; reset(): void }`.
  - `type Settings = { version: 1; sound: boolean; music: boolean; rideSeconds: 120|180|300; sensitivity: 'low'|'medium'|'high' }`; `SettingsStore` ugyanígy.
- `load` szabályai: hiányzó/hibás JSON/ismeretlen verzió/rossz típusú mező → alapértelmezés; `selected` nem feloldott járműre → `'car'`. `save` kivételt (QuotaExceeded, privát mód) elnyel.

- [ ] **Step 1: Failing tests:**
  - `unlockedCount(0)=1, (4)=1, (5)=2, (19)=2, (20)=3, (245)=8, (9999)=8`.
  - `progressToNext(7)` → `{complete:false, have:2, need:15, next:'bus'}`.
  - `progressToNext returns complete when all unlocked` (245).
  - `destinationFor(0)='farm', (5)='farm', (7)='playground'`.
  - `load returns defaults for corrupt JSON / unknown version` (`'{'`, `{"version":99}`, `{"version":1,"totalStars":"x"}`).
  - `load resets selected to car when it is locked`.
  - `save swallows storage errors` (fake Storage, ami `setItem`-ben dob).
  - roundtrip save→load.
- [ ] **Step 2:** FAIL. **Step 3:** implementáció. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: vehicle unlocks, destinations, progress and settings stores`.

### Task 6: RideSession (egy menet aggregátuma)

**Files:**
- Create: `src/domain/RideSession.ts`
- Test: `tests/domain/RideSession.test.ts`

**Interfaces:**
- Consumes: `PlayerCar`, `Spawner`, `Rng`, `Entity`, `VehicleId`, `DestinationId`, `CONFIG`.
- Produces:
  - `type RideEvent = { type: 'star' } | { type: 'bump' } | { type: 'arrived'; stars: number }`
  - `class RideSession { constructor(opts: { durationS: number; seed: number; vehicle: VehicleId; destination: DestinationId }); readonly player: PlayerCar; readonly entities: readonly Entity[]; readonly elapsedS: number; readonly progress: number /* 0..1 */; readonly scrollPx: number; readonly starsCollected: number; readonly phase: 'driving' | 'arriving' | 'arrived'; steer(i: SteerIntent): void; update(dt: number): RideEvent[] }`

Szabályok: scroll = `scrollSpeed × player.speedFactor × dt`; forgalom y-ja `scrollSpeed × (1 − trafficSpeedFactor) × speedFactor`-ral nő (lassabban jön, mint az út); ütközés = azonos sáv és függőleges átfedés a játékos téglalapjával (az x-animáció alatt a célsáv számít); ütközött jármű áthalad. Csillag felvétele: azonos sáv + átfedés. `elapsedS ≥ durationS` → `arriving`, spawner stop; amikor nincs forgalom a képen → `arrived` esemény egyszer.

- [ ] **Step 1: Failing tests:** (kézzel elhelyezett entitásokkal egy `__testInsert(e: Entity)` csak-teszt hookon keresztül, vagy injektált fake Spawnerrel – az implementátor választ)
  - csillag azonos sávban → `star` esemény, `starsCollected` 1, a csillag eltűnik.
  - forgalom azonos sávban → `bump`; sérthetetlenség alatt második nincs.
  - más sávban → semmi.
  - `durationS` után `arriving`, majd `arrived` pontosan egyszer, `stars` = összegyűjtött.
  - `progress` 0→1 monoton, max 1.
  - teljes 180 s szimuláció bármilyen steer nélkül is véget ér (nincs elakadás).
- [ ] **Step 2:** FAIL. **Step 3:** implementáció. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(domain): ride session aggregate`.

### Task 7: Bemenet (döntés, érintés, billentyűzet)

**Files:**
- Create: `src/input/InputProvider.ts`
- Test: `tests/input/InputProvider.test.ts`

**Interfaces:**
- Produces:
  - `interface InputProvider { start(): void; stop(): void; poll(): SteerIntent; calibrate(): void }`
  - `class TiltInput implements InputProvider { constructor(win: Window, steering: LaneSteering) }` – `deviceorientation` `gamma`-t használ; `calibrate()` az utolsó gamma = 0; fekvő tájolásnál (`screen.orientation.angle` 90/270) a `beta`-t használja előjelhelyesen.
  - `static async requestTiltPermission(win: Window): Promise<'granted'|'denied'|'unsupported'>` – iOS: `DeviceOrientationEvent.requestPermission`; ha nincs ilyen, de van `DeviceOrientationEvent` → `'granted'`; ha nincs esemény 1 s-on belül a start után → a hívó dönt fallbackről.
  - `class TouchInput` – pointerdown a vászon bal/jobb felén → egyszeri -1/+1.
  - `class KeyboardInput` – ←/→ egyszeri -1/+1.
  - `class CompositeInput implements InputProvider` – több provider, az első nem-nulla intent nyer.
  - `async function createInput(win, canvas, steering): Promise<{ input: InputProvider; tilt: boolean }>` – **falls back to touch (+keyboard) when permission denied / unsupported**; tilt esetén is hozzáadja a touch+keyboardot.
- `poll()` egy intentet egyszer ad vissza (sorba állítás nélkül; az utolsó nyer).

- [ ] **Step 1: Failing tests** (jsdom, kézzel dispatch-elt eventekkel): tilt gamma 15 → poll 1, aztán 0; calibrate 10-nél, majd gamma 22 → 1, gamma 20 → 0; touch a bal félen → -1; `createInput` denied → `tilt:false`, touch működik; unsupported ugyanígy.
- [ ] **Step 2:** FAIL. **Step 3:** implementáció. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(input): tilt, touch and keyboard input with fallback`.

### Task 8: Mag: játékciklus, jelenetkezelő, viewport

**Files:**
- Create: `src/core/Game.ts`, `src/core/SceneManager.ts`, `src/render/Viewport.ts`
- Test: `tests/core/Game.test.ts`, `tests/render/Viewport.test.ts`

**Interfaces:**
- Produces:
  - `interface Scene { enter?(): void; exit?(): void; update(dt: number): void; render(ctx: CanvasRenderingContext2D): void; onPointer?(x: number, y: number, type: 'down'|'up'): void; onPause?(): void }` (x,y logikai koordináta).
  - `class SceneManager { go(scene: Scene): void; readonly current: Scene | null }`
  - `class Game { constructor(deps: { raf: (cb: FrameRequestCallback) => number; now: () => number; doc: Document; viewport: Viewport; scenes: SceneManager }); start(): void; tick(nowMs: number): void /* teszthez publikus */ }` – `dt = min((now − last)/1000, CONFIG.maxDtS)`; `document.hidden` → nem hív update-et és egyszer `onPause()`-t hív.
  - `class Viewport { constructor(canvas: HTMLCanvasElement, win: Window); resize(): void; begin(ctx): void /* DPR + letterbox transzform */; toLogical(clientX: number, clientY: number): { x: number; y: number }; readonly isLandscape: boolean }`
- `main.ts`: pointer eventek → `viewport.toLogical` → `scenes.current.onPointer`.

- [ ] **Step 1: Failing tests:** `clamps dt to 50ms` (tick 0, majd 5000 → update dt 0.05); `pauses on hidden` (hidden=true → update nem hívódik, onPause egyszer); Viewport: 1080×1920 ablak, DPR 2 → `toLogical` a középpontra (270,480); 1000×1000 ablaknál letterbox, a sáv széle helyesen konvertál.
- [ ] **Step 2:** FAIL. **Step 3:** implementáció. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(core): game loop, scene manager, viewport`.

### Task 9: Rajzolás (járművek, út, HUD, díszletek)

**Files:**
- Create: `src/render/shapes.ts`, `src/render/vehicleSprites.ts`, `src/render/RideRenderer.ts`, `src/render/ui.ts`, `src/render/palette.ts`
- Test: `tests/render/ui.test.ts`; vizuális ellenőrzés: `scripts/snapshot.mjs` (Playwright, `?scene=` paraméterrel)

**Interfaces:**
- Consumes: `RideSession` (csak olvasás), `VehicleId`, `DestinationId`.
- Produces:
  - `drawVehicle(ctx, id: VehicleId, x: number, y: number, scale?: number, locked?: boolean): void` – a `mockups/latvany-vazlat.html` `drawVehicle`-jának portja, a mockup palettájával; a jellegzetes részletek (létra, fagyi, kereszt, csík, nagy kerék) **~1,5× nagyobbak**, mint a mockupban.
  - `class RideRenderer { render(ctx, session: RideSession, destination: DestinationId, shakePx: number): void }` – út + szaggatott sávvonal `scrollPx`-szel, díszlet célállomásonként (farm: zöld+kerítés, beach: homok+kagyló, playground: zöld+hinta-sziluett, grandma: zöld+virágok, forest: sötétebb zöld+fák), csillagsáv (menet közben a menet csillagai / 20), haladásjelző (jobb szél, zászló), `arriving` fázisban a cél sziluett felülről beúszik.
  - `type Button = { x: number; y: number; w: number; h: number; icon: 'play'|'garage'|'again'|'gear'|'back' }`; `drawButton(ctx, b)`, `hit(b, x, y): boolean`; `drawStarBar(ctx, fraction: number | 'trophy')`.
- Paletta a mockupból (`palette.ts`): grass `#cfe3c4`, road `#a9b4bf`, lane `#eef0f1`, star `#f5d37a`, panel `#fffaf2`, bg `#efe7d8`, ink `#5b5a57`, lock `#cfc8bb`.

- [ ] **Step 1: Failing tests:** `hit` határeseteken; minden ikonos gomb w,h ≥ 80.
- [ ] **Step 2:** FAIL. **Step 3:** implementáció. **Step 4:** PASS.
- [ ] **Step 5:** `scripts/snapshot.mjs` minden célállomásra és a garázsra képet készít `dist-snapshots/`-ba; szemmel ellenőrizd a mockup-hűséget, és hogy egyik elem sem villog/kontrasztos.
- [ ] **Step 6:** Commit `feat(render): vehicle sprites, road, scenery, HUD`.

### Task 10: Szolgáltatások (hang, Wake Lock)

**Files:**
- Create: `src/services/AudioService.ts`, `src/services/WakeLockService.ts`
- Test: `tests/services/AudioService.test.ts`, `tests/services/WakeLockService.test.ts`

**Interfaces:**
- Produces:
  - `class AudioService { constructor(ctxFactory: () => AudioContext | null); unlock(): Promise<void> /* user gesztusból */; setEnabled(sound: boolean, music: boolean): void; play(name: 'chime'|'bump'|'arrive'|'unlock'|'tap'): void; startMusic(): void; stopMusic(): void }` – minden hang oszcillátor + gain envelope (attack ≥ 20 ms, peak gain ≤ 0,15, szinusz/háromszög, nincs fűrész/négyszög); zene: lassú pentaton arpeggio, gain ≤ 0,05. Kikapcsolva / context nélkül no-op.
  - `class WakeLockService { constructor(nav: Navigator); acquire(): Promise<void>; release(): Promise<void> }` – támogatás hiányában no-op; `visibilitychange` visible-re újrakér, ha aktív volt.

- [ ] **Step 1: Failing tests** (fake AudioContext/Navigator): disabled → nem hoz létre oszcillátort; `play('chime')` gain csúcs ≤ 0.15; nincs `navigator.wakeLock` → acquire nem dob; acquire után hidden→visible → újra kér.
- [ ] **Step 2:** FAIL. **Step 3:** implementáció. **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat(services): gentle synthesized audio and wake lock`.

### Task 11: Jelenetek és a teljes folyamat

**Files:**
- Create: `src/scenes/StartScene.ts`, `GarageScene.ts`, `RideScene.ts`, `ArrivalScene.ts`, `RestScene.ts`, `SettingsScene.ts`, `src/scenes/AppContext.ts`; Modify: `src/main.ts`
- Test: `tests/scenes/flow.test.ts`

**Interfaces:**
- Consumes: minden korábbi.
- Produces: `type AppContext = { scenes: SceneManager; progress: ProgressStore; settings: SettingsStore; audio: AudioService; wakeLock: WakeLockService; input: InputProvider | null; steering: LaneSteering; session: { ridesThisSession: number }; rngSeed: () => number; makeInput: () => Promise<InputProvider> }`. Minden jelenet `constructor(app: AppContext)`.

Viselkedés:
- **Start:** egy nagy ▶. Tap → `audio.unlock()`, `makeInput()` (engedélykérés itt, gesztusban), `wakeLock.acquire()` → Garage.
- **Garage:** 2×4 kártya (`drawVehicle`, zárt = `locked`), tap feloldottra → `selected` mentése; csillagsáv `progressToNext`; ▶ → Ride; fogaskerék: 2 s nyomva tartás → Settings (rövid tap: semmi). Fekvő tájolásnál minden jelenet helyett egy „fordítsd el” ikon.
- **Ride:** enter: `steering.setThreshold(sensitivityDeg[settings])`, `input.calibrate()`, új `RideSession` (`durationS = settings.rideSeconds`, `destination = destinationFor(progress.ridesCompleted)`). update: `session.steer(input.poll())`, események → hang + bump esetén 300 ms-os, 3 px amplitúdójú lecsengő autórázkódás. `onPause` → szünet-overlay egy nagy ▶-val. `arrived` → Arrival.
- **Arrival:** `totalStars += stars`, `ridesCompleted++`, mentés; csillagok egyesével (300 ms/db) repülnek a sávba; ha `unlockedCount` nőtt → feloldási bemutató (jármű beúszik, `unlock` hang). Gombok: „again” (▶) és „garage” (🏠). `ridesThisSession++`; ha `ridesThisSession % restAfterRides === 0` → előbb Rest.
- **Rest:** holdas, sötétedő (nem fekete) jelenet; „garage” gomb nagy, „again” kicsi a sarokban.
- **Settings:** ikonos kapcsolók (hang, zene), 3 menethossz-gomb (1/2/3 pötty), 3 érzékenység-gomb, haladás nullázása (2 s nyomva tartás), vissza.
- Gombok: dupla tap védelem – egy jelenetváltás után 400 ms-ig input tiltva.

- [ ] **Step 1: Failing tests** (fake ctx/input/storage, `Game.tick` nélkül, közvetlen `update`/`onPointer` hívásokkal):
  - Start tap → Garage, `audio.unlock` és `makeInput` meghívva.
  - Garage zárt kártya tap → `selected` nem változik.
  - Fogaskerék 500 ms → nincs Settings; 2000 ms → Settings.
  - Ride 180 s szimulált update → Arrival; progress.totalStars nőtt a menet csillagaival; ridesCompleted +1.
  - 3. Arrival után Rest jön.
  - Jelenetváltás után 400 ms-on belüli tap hatástalan.
- [ ] **Step 2:** FAIL. **Step 3:** implementáció. **Step 4:** PASS.
- [ ] **Step 5:** `npm run dev`, asztali böngészőben billentyűvel végigjátszani egy menetet (rideSeconds 120), ellenőrizni a feloldási bemutatót.
- [ ] **Step 6:** Commit `feat(scenes): full game flow`.

### Task 12: PWA, Docker, dokumentáció

**Files:**
- Create: `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (a kisautó sprite-ból generálva: `scripts/make-icons.mjs`, Playwright canvas screenshot), `Dockerfile`, `nginx.conf`, `.dockerignore`, `docker-compose.dev.yml`, `README.md`
- Modify: `vite.config.ts`

**Interfaces:** nincs új kód-interfész.

Döntött részletek:
- PWA manifest: `name: "Autós játék"`, `display: "standalone"` (fallback `fullscreen` nem kell), `orientation: "portrait"`, `background_color` és `theme_color`: `#f4efe6`; `registerType: 'autoUpdate'`; precache minden build asset.
- `basicSsl()` csak `command === 'serve'` esetén.
- **Dockerfile** (multi-stage): `node:22-alpine AS build` → `npm ci` (először csak `package*.json` másolása a cache-ért) → `npm run build`; `nginx:alpine` → `COPY --from=build /app/dist /usr/share/nginx/html`, `COPY nginx.conf`; nem-root nem szükséges a hivatalos képpel, de `EXPOSE 80`, `HEALTHCHECK` wget-tel.
- **nginx.conf:** `/assets/` → `Cache-Control: public, max-age=31536000, immutable`; `index.html`, `sw.js`, `workbox-*.js`, `manifest.webmanifest` → `no-cache`; `gzip on` js/css/svg/webmanifest-re; `try_files $uri /index.html`. TLS nem itt (reverse proxy).
- **docker-compose.dev.yml:** `node:22-alpine`, bind mount `.:/app`, névvel ellátott volume `node_modules`-ra, `npm ci && npm run dev`, port 5173. A README jelezze: natív `npm run dev` egyszerűbb; a konténeres dev csak opció.
- **README:** futtatás (dev/prod), tesztelés telefonon (azonos wifi, `https://<gép-IP>:5173`, a self-signed tanúsítvány elfogadása), telepítés kezdőképernyőre (iOS: Megosztás → Főképernyőhöz adás), szülői tipp: iOS Guided Access / Android képernyő-rögzítés; a szülői menü helye.

- [ ] **Step 1:** `npm run build` → `dist/` tartalmaz `manifest.webmanifest`-et és `sw.js`-t.
- [ ] **Step 2:** `docker build -t auto-jatek .` sikeres; `docker run -d -p 8080:80 auto-jatek`; `curl -sI localhost:8080/` → `Cache-Control: no-cache`; `curl -sI localhost:8080/assets/<egy fájl>` → `immutable`; `curl -s localhost:8080/valami` → index.html (SPA fallback). (Ha a környezetben nincs Docker démon, ezt a lépést jelöld „nem futtatva” megjegyzéssel, ne hagyd ki csendben.)
- [ ] **Step 3:** Playwright: a buildelt oldal offline módban (`context.setOffline(true)` második betöltésre) is betölt.
- [ ] **Step 4:** Commit `feat: PWA, docker build and docs`.

---

## Kézi elfogadási ellenőrzőlista (valódi eszközön, a végén)

- [ ] iOS Safari: engedélykérés a ▶-ra, döntés működik; megtagadásnál érintéssel játszható.
- [ ] Android Chrome: döntés működik, kalibráció ferdén tartva is jó.
- [ ] Menet közben nem alszik el a képernyő; háttérbe téve szünetel.
- [ ] Teljes menet → érkezés → feloldás → garázs; 3. menet után pihenő.
- [ ] Semmi nem villog, a hangok halkak.
