# Küldetések és útközbeni események – megvalósítási terv

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Matricaalbum, képes küldetések, zebra, elágazás és járműfeladatok a meglévő játékba, vesztés nélkül.

**Architecture:** A szabályok a DOM-mentes `domain` rétegben élnek. A `RideSession` két új, opcionális együttműködőt kap: `MissionRunner` (mit gyűjtünk) és `RoadEventDirector` (mikor melyik `RoadEvent` fut). A jelenetek csak eseményt fordítanak hangra és mentésre, a rajzolás külön `render` fájlokban van.

**Tech Stack:** TypeScript 5 (strict), Canvas 2D, Vite 6, Vitest 3 + jsdom. Új függőség nincs.

**Spec:** `docs/2026-12-22-kuldetesek-design.md`

## Global Constraints

- Nincs vesztés, büntetés vagy csillagvesztés; minden esemény beavatkozás nélkül is továbbmegy.
- Nincs szöveg a gyerek képernyőin; érintési cél ≥ 80 px; nincs villogás.
- `src/domain` nem importál `render`, `scenes`, `services` vagy DOM elemet; véletlen csak a `rng.ts` `Rng`-jéből.
- Hangolható szám a `src/config/gameConfig.ts`-be kerül.
- A `Progress.version` **1 marad**: a `ProgressStore` minden más verziót eldob, vele a csillagokat és járműveket is.
- Hangcsúcs 0,12–0,35 (az `AudioService.test.ts` minden hangra ellenőrzi).
- Megjegyzések és commit-törzs a repó stílusában (magyar komment, angol commit-cím, a session attribúciós sorai).

## Review Focus

1. **Gyors, sok ujjas koppintás az akciógombon** → egy jutalom, a 3 lépéses feladat nem ugrik át lépést, és az autó nem vált sávot (Task 8, 9, 11).
2. **Régi mentés küldetésszint nélkül, vagy sérült szinttel** → csillag, jármű, menetszám megmarad, szint = 1 (Task 4).
3. **Háttérbe kerülés esemény közben** → a kacsák és az automatikus indulás ideje is áll, ugyanonnan folytatódik (Task 9).
4. **2 perces menet, senki nem nyúl a tablethez** → minden esemény lefut, a menet megérkezik (Task 12).
5. **Dudálás, amikor a szomszéd sávban küldetéstárgy van** → az autó nem áll rá a tárgyra (Task 5).

## TDD-kapu – minden task utolsó előtti lépése

A task addig nincs kész, amíg mind a négy igaz, a kimenetet elolvasva:

1. A task minden új tesztje **előbb elbukott**, a hiányzó működés miatt (nem elírás miatt).
2. `npx vitest run` → minden teszt zöld, nem csak az újak.
3. `npx tsc --noEmit` → nincs kimenet.
4. Refaktor zöld teszteken: ismétlés kiemelve, majd a 2–3. pont újra.

## Fájlok

| Fájl | Felelősség |
|---|---|
| `src/domain/stickers.ts` (a `gifts.ts` helyett) | 15 matrica, menet → matrica, album |
| `src/domain/items.ts` | tárgy: alak + szín, csalik |
| `src/domain/missions.ts` | szintek, `CollectMission`, `MissionRunner`, nehézség |
| `src/domain/events/RoadEvent.ts` | interfész, megállási lassulás |
| `src/domain/events/RoadEventDirector.ts` | menetrend, forgalom kiürítése, aktív esemény |
| `src/domain/events/{Crossing,Fork,Job}Event.ts` | egy-egy esemény állapotgépe |
| `src/render/{stickers,items,missionPanel}.ts`, `src/render/events.ts` | rajzolás |
| `src/scenes/AlbumScene.ts` | album |

## Ütemek (mindegyik végén kitelepíthető, tableten próbálható)

| Ütem | Task | Mit kap a gyerek |
|---|---|---|
| 0 | 1 | érintéses irányítás (**kész**) |
| A | 2–3 | matricaalbum |
| B | 4–6 | képes küldetés |
| C | 7–9 | zebra és lámpa |
| D | 10 | elágazás |
| E | 11–12 | járműfeladatok, végső ellenőrzés |

---

### Task 1: A döntéses irányítás eltávolítása — KÉSZ (888dae9)

- [x] Tesztek átírva, 14 elbukott; megvalósítás; 155/155 zöld; `tsc` tiszta; kitelepítve.

**Produces:** `SteerIntent` a `src/domain/PlayerCar.ts`-ben; `InputProvider { start, stop, poll, clear }`; `AppContext.input: InputProvider | null`; `Settings { version, sound, music, rideSeconds }`.

---

### Task 2: Matricák a menet sorszámából

**Files:** Create `src/domain/stickers.ts`, `src/render/stickers.ts`, `tests/domain/stickers.test.ts` · Delete `src/domain/gifts.ts`, `src/render/gifts.ts` · Modify `src/scenes/ArrivalScene.ts`, `tests/scenes/hornGift.test.ts`, `scripts/snapshot.mjs`

**Produces:**
- `STICKERS: readonly StickerId[]` (15, a spec táblázata soronként), `stickerForRide(rideIndex: number): StickerId`, `ownedStickers(ridesCompleted: number): readonly StickerId[]`
- `drawGiftBox(c, cx, cy, lid)` (változatlan) és `drawSticker(c, id: StickerId, cx, cy, s?)`
- `ArrivalScene.sticker: StickerId`

- [ ] **1. Bukó teszt** – `tests/domain/stickers.test.ts`:

```ts
it('15 különböző matrica van', () => { expect(new Set(STICKERS).size).toBe(15); });
it('az első kör a célhoz illik', () => {
  expect([0, 1, 2, 3, 4].map(stickerForRide)).toEqual(['chick', 'shell', 'balloon', 'cookie', 'hedgehog']);
});
it('a második tanyai menet új matricát ad', () => { expect(stickerForRide(5)).toBe('cow'); });
it('15 menet után újrakezdi', () => { expect(stickerForRide(15)).toBe('chick'); });
it('az album a menetszámból számolódik és nem csordul túl', () => {
  expect(ownedStickers(0)).toEqual([]);
  expect(ownedStickers(6)).toEqual(STICKERS.slice(0, 6));
  expect(ownedStickers(40)).toEqual(STICKERS);
});
```

A `hornGift.test.ts`-ben az „every destination has its own gift” teszt helyett:

```ts
it('az érkezés a most befejezett menet matricáját adja', () => {
  const h = harness();
  h.app.progress.save({ ...h.app.progress.load(), ridesCompleted: 5 });
  h.app.nav.arrival({ stars: 2, destination: 'farm' });
  expect((h.app.scenes.current as ArrivalScene).sticker).toBe('cow');
});
```

- [ ] **2. Futtatás:** `npx vitest run tests/domain/stickers.test.ts tests/scenes/hornGift.test.ts` → FAIL, hiányzó modul.
- [ ] **3. Megvalósítás.** Az `ArrivalScene` a konstruktorban, a `ridesCompleted` növelése **előtti** értékkel számolja a matricát. Az 5 meglévő rajz átkerül; a 10 új kerek formákból, a `P` palettából, kb. 100×100 logikai px-ben készül.
- [ ] **4. TDD-kapu.**
- [ ] **5. Kép és commit.** Új képek: `arrival` `?dest=…` helyett `rides=0..14` paraméterrel (a `main.ts` debug-belépője olvassa), mind a 15 matricát megnézni. `git commit -m "feat: fifteen stickers derived from the ride count"`

---

### Task 3: Album képernyő

**Files:** Create `src/scenes/AlbumScene.ts`, `tests/scenes/album.test.ts` · Modify `src/scenes/AppContext.ts`, `src/scenes/GarageScene.ts`, `src/render/ui.ts`, `src/main.ts`, `scripts/snapshot.mjs`

**Consumes:** Task 2. **Produces:** `Nav.album(): void`; `GARAGE_LAYOUT.album = makeButton('album', 60, H - 92, 88)`; `Icon` + `'album'` (nyitott könyv); `ALBUM_LAYOUT.cells: Button[]` (15 cella, 3 oszlop × 5 sor); `AlbumScene.back`, `AlbumScene.zoomed: StickerId | null`

- [ ] **1. Bukó teszt** (a `flow.test.ts` harness mintájára):

```ts
it('a garázs könyv gombja megnyitja az albumot, a vissza gomb visszavisz', …GarageScene → AlbumScene → GarageScene);
it('a könyv gomb nem fedi az indulás gombot', () => {
  expect(GARAGE_LAYOUT.album.x + GARAGE_LAYOUT.album.w).toBeLessThan(GARAGE_LAYOUT.play.x);
});
it('minden cella legalább 80 px és a képernyőn belül van', …w és h ≥ 80, x ≥ 0, x + w ≤ 540, y + h ≤ 960);
it('meglévő matricára koppintva megnő, hiányzóra nem', () => {
  // ridesCompleted: 2
  tap(cells[1]); expect(album.zoomed).toBe('shell');
  tap(cells[2]); expect(album.zoomed).toBe('shell');
});
```

- [ ] **2. Futtatás:** `npx vitest run tests/scenes/album.test.ts` → FAIL.
- [ ] **3. Megvalósítás.** Nagyítás 1 → 1,35, 250 ms, ease-out. Hiányzó matrica: `P.lock` színű kör.
- [ ] **4. TDD-kapu.**
- [ ] **5. Kép és commit.** `?scene=album&rides=7` és `rides=15`. `git commit -m "feat: sticker album reachable from the garage"` · **Ütem A: kitelepítés.**

---

### Task 4: Tárgyak, küldetések, igazodó nehézség

**Files:** Create `src/domain/items.ts`, `src/domain/missions.ts`, `tests/domain/missions.test.ts` · Modify `src/services/ProgressStore.ts`, `tests/services/ProgressStore.test.ts`, `src/config/gameConfig.ts`

**Produces:**
```ts
// items.ts
type Item = { shape: ItemShape; color: ItemColor };
sameItem(a: Item, b: Item): boolean;
// missions.ts
type MissionLevel = 1 | 2 | 3 | 4 | 5;
type MissionSkill = { level: MissionLevel; streak: 0 | 1 };
nextSkill(s: MissionSkill, wrong: number): MissionSkill;
class CollectMission { readonly target: Item; readonly need: number; have: number; wrong: number; get done(): boolean; }
class MissionRunner {
  constructor(rng: Rng, skill: MissionSkill);
  readonly current: CollectMission | null;   // két küldetés között null
  readonly skill: MissionSkill;
  update(dt: number): void;
  nextItem(): Item | null;                   // a spawner hívja
  collect(item: Item): 'match' | 'other' | 'complete';
}
// ProgressStore: Progress + { mission: MissionSkill }, alapérték { level: 1, streak: 0 }
```
CONFIG: `missionGapS: 8`, `missionRewardStars: 2`, `maxDistractorsInRow: 2`, `distractorChance: 0.4`.

- [ ] **1. Bukó teszt** – `missions.test.ts` (szint 1–5, 50 seed, ahol véletlen van):

```ts
it.each([[1, 1], [2, 3], [3, 3], [4, 4], [5, 5]])('szint %i: %i darab kell', …current!.need);
it('1–2. szinten nincs csali', …100 nextItem() mind sameItem(target));
it('3. szinten a csali más alakú; 4. szinten azonos alakú, más színű', …);
it('piros–zöld pár nem lehet azonos alakú cél és csali', …4–5. szint);
it('legfeljebb 2 csali jön egymás után', …leghosszabb csalisorozat ≤ 2);
it('rossz tárgy nem vesz el semmit', () => { expect(r.collect(other)).toBe('other'); expect(r.current!.have).toBe(0); expect(r.current!.wrong).toBe(1); });
it('kész küldetés után 8 s-ig nincs új, utána más céllal jön', …collect → 'complete', current null, nextItem() null; update(8.1) után új cél ≠ régi);
it('két küldetés között felvett tárgy hatástalan', …collect → 'other', skill változatlan);

expect(nextSkill({ level: 2, streak: 0 }, 1)).toEqual({ level: 2, streak: 1 });
expect(nextSkill({ level: 2, streak: 1 }, 0)).toEqual({ level: 3, streak: 0 });
expect(nextSkill({ level: 2, streak: 1 }, 2)).toEqual({ level: 2, streak: 0 });
expect(nextSkill({ level: 3, streak: 1 }, 3)).toEqual({ level: 2, streak: 0 });
expect(nextSkill({ level: 1, streak: 0 }, 9)).toEqual({ level: 1, streak: 0 });
expect(nextSkill({ level: 5, streak: 1 }, 0)).toEqual({ level: 5, streak: 0 });
```

`ProgressStore.test.ts`:

```ts
it.each([undefined, null, { level: 9, streak: 0 }, { level: 'x' }])('hiányzó/hibás küldetésszint (%j) nem törli a haladást', m => {
  // mentés: { version: 1, totalStars: 60, selected: 'bus', ridesCompleted: 7, mission: m }
  expect(store.load()).toEqual({ version: 1, totalStars: 60, selected: 'bus', ridesCompleted: 7, mission: { level: 1, streak: 0 } });
});
```

- [ ] **2. Futtatás:** `npx vitest run tests/domain/missions.test.ts tests/services/ProgressStore.test.ts` → FAIL.
- [ ] **3. Megvalósítás.** A meglévő `roundtrips` és a `flow.test.ts` mentett `Progress` objektumai megkapják a `mission` mezőt.
- [ ] **4. TDD-kapu.**
- [ ] **5. Commit:** `git commit -m "feat: collect missions with adaptive difficulty"`

---

### Task 5: Küldetéstárgyak az úton

**Files:** Modify `src/domain/entities.ts`, `src/domain/Spawner.ts`, `src/domain/RideSession.ts`, `src/config/gameConfig.ts` · Test `tests/domain/Spawner.test.ts`, `tests/domain/RideSession.test.ts`, `tests/domain/honkYield.test.ts`

**Consumes:** `MissionRunner` (Task 4). **Produces:**
- `Entity.kind: 'traffic' | 'star' | 'item'`, `Entity.item?: Item`
- `SpawnerOptions.items?: { nextItem(): Item | null }`; `RideOptions.missions?: MissionRunner`; `RideSession.missions: MissionRunner | null`
- `RideEvent` + `{ type: 'item'; result: 'match' | 'other'; have: number }` és `{ type: 'missionDone'; stars: number }`
- CONFIG `itemGapPx: 780`

- [ ] **1. Bukó teszt:**

```ts
// Spawner
it('tárgy soha nem kerül forgalom mögé', …a csillag-invariáns teszt mintájára, 50 seed, violations = 0);
it('tárgyakkal is marad 15–20 csillag 180 s alatt', …50 seed);
it('két tárgy között legalább itemGapPx út van', …);
it('nextItem() === null esetén nem jön tárgy', …);
// RideSession
it('a jó tárgy számít, és a menet jelzi', …events tartalmazza: { type: 'item', result: 'match', have: 1 });
it('a kész küldetés +2 csillag, gyorsítás nélkül', …starsCollected +2, player.speedFactor marad 1);
it('a rossz tárgy nem lassít és nem vesz el csillagot', …);
it('küldetés nélkül a menet változatlan', …nincs 'item' entitás);
// honkYield
it('nem húzódik olyan sávba, ahol fölötte küldetéstárgy van', …a csillagos teszt mintájára → lane 2);
```

- [ ] **2. Futtatás:** `npx vitest run tests/domain` → az új tesztek FAIL.
- [ ] **3. Megvalósítás.** Sorrend egy sorban: esedékes csillag → esedékes tárgy → forgalom. Felvétel a csillaggal azonos távolságon. A `yieldLane` csillagszűrője minden nem-forgalom elemre vonatkozzon.
- [ ] **4. TDD-kapu.**
- [ ] **5. Commit:** `git commit -m "feat: mission items spawn on the road"`

---

### Task 6: Küldetéspanel, hang, mentés

**Files:** Create `src/render/items.ts`, `src/render/missionPanel.ts`, `tests/scenes/mission.test.ts` · Modify `src/render/RideRenderer.ts`, `src/scenes/RideScene.ts`, `src/services/AudioService.ts`, `tests/services/AudioService.test.ts`, `scripts/snapshot.mjs`

**Consumes:** Task 4–5. **Produces:** `drawItem(c, item, cx, cy, s?, empty?)`; `drawMissionPanel(c, m: CollectMission, introT: number)`; `SoundName` + `'count1'…'count5'`, `'missionDone'`; `soundsFor(e: RideEvent): SoundName[]`

- [ ] **1. Bukó teszt:**

```ts
expect(soundsFor({ type: 'item', result: 'match', have: 3 })).toEqual(['count3']);
expect(soundsFor({ type: 'item', result: 'other', have: 3 })).toEqual(['tap']);
expect(soundsFor({ type: 'missionDone', stars: 2 })).toEqual(['missionDone']);
it('a count1…count5 hangjai emelkednek', …alapfrekvencia szigorúan nő);
it('kész küldetéskor elmenti a szintet, a csillagok érkezéskor íródnak', …progress.load().mission = runner.skill; totalStars változatlan);
it('a mentett szintről indul', …mission level 4 → session.missions!.current!.need === 4);
```

- [ ] **2. Futtatás:** `npx vitest run tests/scenes/mission.test.ts tests/services/AudioService.test.ts` → FAIL.
- [ ] **3. Megvalósítás.** `count1–5` = a meglévő `PENTA` öt hangja (szinusz, 0,3 s, csúcs 0,2). Panel: y = 84, magasság 64, helyenként 64 px, középre zárva. Az első küldetés 2,5 s-ig nagyban is látszik (y ≈ 340), aztán a panelbe húzódik; a menet közben nem áll meg.
- [ ] **4. TDD-kapu.**
- [ ] **5. Kép és commit.** Mind a 16 tárgy egy képen; `ride` képek 1., 3. és 5. szinten (`&level=N`). A 4 alak körvonalból, szín nélkül is megkülönböztethető legyen. `git commit -m "feat: mission panel, counting sounds, saved level"` · **Ütem B: kitelepítés.**

---

### Task 7: Eseménykeret

**Files:** Create `src/domain/events/RoadEvent.ts`, `src/domain/events/RoadEventDirector.ts`, `tests/domain/events/director.test.ts` · Modify `src/domain/RideSession.ts`, `src/domain/Spawner.ts`, `src/render/RideRenderer.ts` (a `speedFactor` helyett `effectiveSpeedFactor`)

**Produces:**
```ts
type RoadEventKind = 'crossing' | 'fork' | 'job';
type EventAction = 'brake' | 'go' | 'water' | 'door' | 'bin';
type EventCue = 'step' | 'go' | 'other';
type RoadEventOutcome = { type: 'reward'; stars: number } | { type: 'cue'; cue: EventCue };
interface RoadEvent {
  readonly kind: RoadEventKind;
  readonly y: number;                  // a helyszín logikai y-ja; EVENT_SPAWN_Y = -220-ról indul
  readonly done: boolean;
  readonly action: EventAction | null; // null: nincs gomb
  readonly speedLimit: number;         // 0..1; 0 = áll
  readonly maxScrollPx: number;        // ennyit gördülhet még a megállásig (különben Infinity)
  readonly blockedLane: number | null;
  readonly forcedLane: number | null;
  press(): void;
  update(dt: number, scrollPx: number, lane: number): RoadEventOutcome[];
}
stopLimit(distPx: number, rampPx: number): number;   // dist ≤ 0,5 → 0, különben clamp(dist / ramp, 0.1, 1)
eventPlan(durationS: number, rideIndex: number, vehicle: VehicleId): { atS: number; kind: RoadEventKind }[];
type JobVehicle = 'fire' | 'bus' | 'garbage';
hasJob(v: VehicleId): v is JobVehicle;                // RoadEvent.ts
class RoadEventDirector {
  constructor(plan, create: (kind: RoadEventKind) => RoadEvent);
  readonly active: RoadEvent | null;
  readonly hold: 'none' | 'traffic' | 'all';
  update(dt, scrollPx, elapsedS, lane, trafficClear: boolean): RoadEventOutcome[];
}
```
`SpawnSource.hold: 'none' | 'traffic' | 'all'`; `RideOptions.events?: RoadEventDirector`; `RideSession.action`, `.pressAction()`, `.roadEvent`, `.effectiveSpeedFactor`; `RideEvent` + `RoadEventOutcome`.

- [ ] **1. Bukó teszt** (tesztbeli `FakeEvent`-tel):

```ts
expect(eventPlan(180, 0, 'car')).toEqual([{ atS: 54, kind: 'crossing' }, { atS: 111.6, kind: 'fork' }]);
expect(eventPlan(180, 1, 'car').map(e => e.kind)).toEqual(['fork', 'crossing']);
expect(eventPlan(180, 0, 'fire').map(e => e.kind)).toEqual(['job', 'crossing']);
expect(eventPlan(300, 0, 'bus').map(e => e.kind)).toEqual(['job', 'crossing', 'fork']);
it('előbb kiürül a forgalom, csak utána jelenik meg az esemény', …hold 'traffic', active null amíg trafficClear false);
it('hold traffic: csillag jön, autó nem; hold all: semmi', …Spawner);
it('esemény alatt legfeljebb alapsebesség, utána visszatér a gyorsulás', …speedFactor 2 → effective 1 → 2);
it('álláskor a scroll és az elapsedS sem nő', …speedLimit 0);
it('egy lépésben sem gördül túl a megállási ponton', …maxScrollPx 3, dt 0.05 → scroll 3);
it('blockedLane sávba nem lehet váltani; forcedLane odaviszi az autót', …);
it('a reward csillagot ad gyorsítás nélkül', …);
expect(hasJob('bus')).toBe(true); expect(hasJob('car')).toBe(false);
it('a menetidő lejárta után is megvárja a futó eseményt, csak utána jön az érkezés', …phase 'driving' marad, amíg active !== null);
it('events nélkül a menet változatlan', …a meglévő RideSession tesztek módosítás nélkül zöldek);
```

- [ ] **2. Futtatás:** `npx vitest run tests/domain/events` → FAIL.
- [ ] **3. Megvalósítás.** `trafficClear`: nincs forgalom `y < playerY + carHeight` helyen. Az `atS` lebegőpontos értékeit a teszt `toBeCloseTo`-val vesse össze.
- [ ] **4. TDD-kapu.**
- [ ] **5. Commit:** `git commit -m "feat: road event framework"`

---

### Task 8: Zebra – szabályok

**Files:** Create `src/domain/events/CrossingEvent.ts`, `tests/domain/events/CrossingEvent.test.ts` · Modify `src/config/gameConfig.ts`

**Consumes:** `RoadEvent`, `stopLimit` (Task 7). **Produces:** `class CrossingEvent implements RoadEvent` + `phase: 'approach' | 'waiting' | 'ready' | 'leaving'`, `crossProgress: number` (0..1, a kacsák útja), `braked: boolean`

CONFIG: `crossingStopY: 650`, `crossingWaitS: 4.5`, `eventAutoGoS: 4`, `rampPx: 200`, `brakeRampPx: 400`, `brakeRewardStars: 1`.

- [ ] **1. Bukó teszt:**

```ts
it('fék nélkül is pontosan a vonalnál áll meg', …phase 'waiting', y ≈ 650, reward nincs);
it('fékezésre hamarabb lassul, és egyszer +1 csillag jár', …5 press() → 1 reward; 300 px-re speedLimit 0.75, fék nélkül 1);
it('amíg a kacsák mennek, a koppintás hatástalan', …press() 2 s-nál → 'waiting' marad, action null);
it('4,5 s után zöld, a gomb: go', …phase 'ready', action 'go');
it('go-ra indul; 4 s után magától is', …két eset, phase 'leaving');
it('lágyan indul', …speedLimit az indulás pillanatában 0.2, 1 s múlva 1);
it('done, ha a zebra elhagyta a képernyőt', …y > 1110);
```

- [ ] **2. Futtatás:** `npx vitest run tests/domain/events/CrossingEvent.test.ts` → FAIL.
- [ ] **3. Megvalósítás.** A gomb közeledéskor `y > 0`-tól `'brake'`, fékezés után `null`.
- [ ] **4. TDD-kapu.**
- [ ] **5. Commit:** `git commit -m "feat: duck crossing rules"`

---

### Task 9: Zebra – látvány és akciógomb

**Files:** Create `src/render/events.ts`, `tests/scenes/actionButton.test.ts` · Modify `src/scenes/RideScene.ts`, `src/render/RideRenderer.ts`, `src/render/ui.ts`, `src/main.ts`, `scripts/snapshot.mjs`

**Consumes:** Task 7–8. **Produces:** `drawRoadEvent(c, e: RoadEvent)`; `RideScene.actionButton` (`W - 56, H - 110, 100`); `Icon` + `'brake'` (tenyér) és `'go'` (felfelé nyíl); `RideScene` összeállítja a `RoadEventDirector`-t az `eventPlan(…)` alapján; debug `?event=crossing|fork|job&eventT=S`

- [ ] **1. Bukó teszt:**

```ts
it('esemény nélkül a gomb helye sávot vált', …koppintás → lane 2);
it('látható gombnál a koppintás az eseményé, nem vált sávot', …pressAction 1×, lane változatlan);
it('a gomb nem ér össze a dudával és az úttal', …x ≥ 428);
it('esemény alatt a gomb helye akkor sem vált sávot, ha a gomb épp nem látszik', …fékezés után még 3 koppintás → lane változatlan);
it('szünetben a gomb nem működik, és a kacsák ideje is áll', …onPause(), run(10) → crossProgress változatlan);
expect(soundsFor({ type: 'cue', cue: 'go' })).toEqual(['boost']);   // step → 'tap', other → 'tap'
expect(soundsFor({ type: 'reward', stars: 1 })).toEqual(['chime']);
```

- [ ] **2. Futtatás:** `npx vitest run tests/scenes/actionButton.test.ts` → FAIL.
- [ ] **3. Megvalósítás.** Elágazás és feladat még nincs: a jelenet az `eventPlan` eredményéből csak a már létező fajtákat adja tovább (a szűrő a Task 11-ben megszűnik). Lámpa: egymás alatti két kör, mindig a megfelelő világít (hely is jelzi, nem csak szín). Kacsamama + 3 kiskacsa, `crossProgress` szerint balról jobbra.
- [ ] **4. TDD-kapu.**
- [ ] **5. Kép és commit.** Közeledés, várakozás félúton, zöld. `git commit -m "feat: duck crossing with traffic light and action button"` · **Ütem C: kitelepítés.**

---

### Task 10: Elágazás

**Files:** Create `src/domain/events/ForkEvent.ts`, `tests/domain/events/ForkEvent.test.ts` · Modify `src/render/events.ts`, `src/scenes/RideScene.ts`, `src/config/gameConfig.ts`, `scripts/snapshot.mjs`

**Consumes:** `RoadEvent` (Task 7), `Item`, `drawItem` (Task 4, 6). **Produces:** `class ForkEvent implements RoadEvent`, `constructor(rng: Rng)`, + `phase: 'show' | 'hide' | 'approach' | 'passed'`, `target: Item`, `signs: { left: Item; right: Item }`

CONFIG: `forkShowS: 2.5`, `forkHideS: 2`, `forkIslandPx: 420`, `forkRewardStars: 2`. A sziget `y − 420 … y`.

- [ ] **1. Bukó teszt:**

```ts
it('pontosan az egyik tábla a látott tárgy, a másik más alakú', …50 seed, mindkét oldal előfordul);
it('2,5 s-ig látszik, majd 2 s-ig semmi, utána jönnek a táblák', …phase);
it('show és hide alatt y nem mozdul, az autó közben halad', …y = -220, speedLimit 1);
it('a jó oldal +2 csillag, pontosan egyszer', …reward y ≥ 800-nál);
it('a rossz oldal is továbbvisz: other cue, reward nincs, done lesz', …);
it('középen maradva forcedLane = 0, mielőtt a sziget odaér', …y ≥ 650 és lane 1);
it('a sziget mellett a középső sáv zárt, utána szabad', …blockedLane 1 ha y ≥ 650 és y − 420 < 845, különben null);
```

- [ ] **2. Futtatás:** `npx vitest run tests/domain/events/ForkEvent.test.ts` → FAIL.
- [ ] **3. Megvalósítás.** `action` mindig `null`. Rajz: fűsziget a középső sávban lekerekített véggel, 90 px-es táblák a két szélső sáv felett.
- [ ] **4. TDD-kapu.**
- [ ] **5. Kép és commit.** Megmutatás, közeledő táblák, sziget mellett. `git commit -m "feat: fork with a remembered picture"` · **Ütem D: kitelepítés.**

---

### Task 11: Járműfeladatok

**Files:** Create `src/domain/events/JobEvent.ts`, `tests/domain/events/JobEvent.test.ts` · Modify `src/render/events.ts`, `src/render/ui.ts` (`'water'`, `'door'`, `'bin'` ikon), `src/scenes/RideScene.ts` (a Task 9 szűrője törlődik), `src/config/gameConfig.ts`, `scripts/snapshot.mjs`

**Consumes:** Task 7, 9. **Produces:** `class JobEvent implements RoadEvent`, `constructor(vehicle: JobVehicle)`, + `steps: 0 | 1 | 2 | 3`, `stepT: number`

CONFIG: `jobStopY: 760`, `jobSteps: 3`, `jobPressGapS: 0.5`, `jobAutoStepS: 4`, `jobRewardStars: 2`.

- [ ] **1. Bukó teszt:**

```ts
it.each([['fire', 'water'], ['bus', 'door'], ['garbage', 'bin']])('%s: a gomb %s', …megállás után);
it('megállás előtt nincs gomb, a koppintás nem számít', …);
it('három koppintás megoldja, +2 csillag egyszer', …);
it('10 koppintás 0,1 s alatt egy lépés', …steps === 1);
it('4 s tétlenség után egy lépés magától megtörténik', …12 s után steps === 3, reward jár);
it('a feladat után továbbindul és done lesz', …);
```

- [ ] **2. Futtatás:** `npx vitest run tests/domain/events/JobEvent.test.ts` → FAIL.
- [ ] **3. Megvalósítás.** Egy osztály, a járművek csak ikonban és rajzban térnek el. Helyszín a jobb oldali füvön, x ≈ 480. Lépésanimáció 0,5 s: vízív és kisebb láng / utas besétál / kuka megbillen.
- [ ] **4. TDD-kapu.**
- [ ] **5. Kép és commit.** 3 jármű × (megállás, 2. lépés). `git commit -m "feat: vehicle jobs for fire truck, bus and garbage truck"`

---

### Task 12: Teljes menetek és kiadás

**Files:** Create `tests/domain/fullRide.test.ts` · Modify `README.md`, `docs/2026-12-20-auto-jatek-design.md` (hivatkozás az új specre)

- [ ] **1. Regressziós teszt** minden menethosszra (120, 180, 300), 8 járműre, 5 seedre, küldetéssel és eseményekkel:

```ts
it('senki nem nyúl hozzá: minden esemény lefut, és egyszer megérkezik', …arrived 1×, lefutott események száma = eventPlan hossza);
it('véletlen koppintgatással is megérkezik, a csillagszám sosem csökken', …steer, honk, pressAction véletlenszerűen);
it('esemény alatt soha nincs forgalom az autó előtt', …violations = 0);
it('a menet legfeljebb 90 s-mal hosszabb a beállítottnál', …);
```

Ezek a meglévő működést védik, ezért elsőre zöldek lehetnek. A bukóképességüket egy szándékos, ideiglenes hibával igazoljuk (pl. `hold` mindig `'none'`), majd a hibát visszavonjuk.

- [ ] **2. Futtatás:** `npx vitest run tests/domain/fullRide.test.ts` → PASS; 60 s-nál lassabb ne legyen.
- [ ] **3. TDD-kapu.**
- [ ] **4. Dokumentáció, build, összes kép, commit:** `git commit -m "test: full rides with missions and events"` · **Ütem E: kitelepítés.**
- [ ] **5. Tabletes próba a gyerekkel.** Figyelni: érti-e a küldetést szó nélkül; megtalálja-e a fék gombot; sok-e a 2 esemény; nem hosszú-e a menet. Hangolás a `gameConfig.ts`-ben.
