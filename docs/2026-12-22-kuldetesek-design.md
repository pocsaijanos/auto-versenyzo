# Küldetések és útközbeni események – specifikáció

Dátum: 2026-12-22 · Állapot: jóváhagyásra vár · Alap: `docs/2026-12-20-auto-jatek-design.md` (ami itt nem szerepel, abban változatlan)

## 1. Cél

A menetnek legyen kis célja és eseménye, a gyerek pedig közben gyakoroljon: figyelem, színek, számolás 1–5-ig,
várakozás, rövid emlékezet, bal-jobb. A játék **gyakoroltat**; külső fejlődési hatást nem ígér.

## 2. Közös szabályok

- Nincs vesztés, büntetés, visszaszámláló vagy csillagvesztés. Tévesztésre csak halk `tap` hang szól.
- Minden esemény **magától is továbbmegy**: a gyerek sehol nem akadhat el.
- Szöveg nincs, csak kép és hang. Érintési cél ≥ 80 px. Nincs villogás, minden átmenet lágy.
- Piros–zöld pár soha nem dönt el feladatot (színtévesztés): eltérő színű csali piros↔zöld nem lehet.
- Sávváltás: a képernyő bal/jobb fele. Az akciógomb és a duda érintése nem vált sávot.

## 3. Matricaalbum

- 15 matrica, célállomásonként 3. A `n`-edik menet (0-tól) a `STICKERS[n % 15]` matricát adja.
- Az album a `ridesCompleted` értékből **számolódik**, külön mentés nincs: a már megtett menetek matricái azonnal
  megjelennek, és nincs mit migrálni. 15 menet után ismétlődik, az album teli marad.
- Elérés: könyv gomb a garázs bal alsó sarkában. Hiányzó matrica: szürke kör. Meglévőre koppintva megnő és `tap` szól.

| Kör | tanya | tengerpart | játszótér | nagymama | erdő |
|---|---|---|---|---|---|
| 1 | chick | shell | balloon | cookie | hedgehog |
| 2 | cow | crab | ball | cat | owl |
| 3 | pig | sailboat | kite | teapot | squirrel |

## 4. Képes küldetés

- Tárgy = alak (`apple`, `balloon`, `flower`, `fish`) + szín (`red`, `yellow`, `blue`, `green`).
- Felül, a csillagsáv alatt annyi üres hely, ahány tárgy kell; találatkor betelik, és emelkedő hang „számol”.
- A tárgyak addig jönnek, amíg a küldetés kész; legfeljebb 2 csali jöhet egymás után.
- Kész küldetés: +2 csillag, 8 s szünet, majd új küldetés más tárggyal. A menet végén félbemaradt küldetésnek nincs hatása.

| Szint | Darab | Csali |
|---|---|---|
| 1 | 1 | nincs |
| 2 | 3 | nincs |
| 3 | 3 | más alak |
| 4 | 4 | ugyanaz az alak, más szín |
| 5 | 5 | vegyesen |

- **Igazodó nehézség** (felülírja az eredeti terv „nincs növekvő nehézség” pontját): két egymást követő küldetés ≤ 1
  tévesztéssel → egy szinttel fel; ≥ 3 tévesztés → egy szinttel le; más esetben marad. Mentve, 1–5 közé szorítva.

## 5. Útközbeni események

- 2 esemény menetenként, 5 perces menetben 3. Időpont a menethossz arányában: `[0.3, 0.62]`, ill. `[0.2, 0.42, 0.64]`.
- Ha a választott járműnek van feladata, az az első esemény. A többi helyen zebra és elágazás váltakozik; a kezdő a
  menet sorszámának paritása.
- Az esemény csak akkor jelenik meg, ha a forgalom kiürült. Alatta nincs új forgalom, csillag vagy tárgy.
- Esemény alatt a tempó legfeljebb az alapsebesség; utána a gyűjtött gyorsulás visszatér. Álláskor a menetóra is áll.
- Egyetlen **akciógomb** jobb alul (100 px), csak akkor látszik, ha van teendő; ikonja a teendőt mutatja.
  Gombos esemény alatt a helyére koppintás akkor sem vált sávot, ha a gomb épp nem látszik; elágazásnál nincs gomb,
  ott a koppintás sávot vált.
- Ha a menetidő esemény közben jár le, az érkezés megvárja az esemény végét.

**Zebra:** közeledéskor piros lámpa, gomb: fék. Fékezésre lágyabban lassul, és +1 csillag jár. Fék nélkül is megáll a
vonalnál. A kacsacsalád 4,5 s alatt átmegy (a gomb addig nem látszik, a koppintás hatástalan). Zöldnél a gomb: indulás;
4 s után magától indul.

**Elágazás:** 2,5 s-ig nagy képen látszik egy tárgy, majd eltűnik. A középső sávban zöld sziget jön, az út két szélén, a füvön
egy-egy tábla, az egyiken a látott tárggyal. A megjegyzett oldal +2 csillag; a másik is továbbvisz. Aki középen marad,
azt az autó magától balra viszi.

**Járműfeladat:** az autó megáll az út jobb szélén lévő helyszínnél, 3 koppintás oldja meg; 4 s tétlenség után egy lépés
magától megtörténik. +2 csillag.

| Jármű | Helyszín | Egy koppintás | Ikon |
|---|---|---|---|
| tűzoltó | tábortűz (nem ház ég) | kisebb láng | vízcsepp |
| busz | megálló 3 utassal | egy utas felszáll | ajtó |
| kukásautó | 3 kuka | egy kuka kiürül | kuka |

## 6. Nem cél

Szülői hangfelvétel, kétjátékos mód, új járművek, feladat a többi járműnek, útelágazás valódi úttérképpel.
