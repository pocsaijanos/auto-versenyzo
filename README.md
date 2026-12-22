# Autós játék 4 éveseknek

Nyugodt, felülnézetes autós webjáték (PWA). A gyerek a képernyő **bal vagy jobb felére koppintva** vált sávot, kikerüli a lassú
forgalmat, **csillagokat** gyűjt, és a csillagokkal **új járműveket** nyit ki. Minden felvett csillag kicsit gyorsít (összeadódik,
felső korláttal); ütközéskor az autó simán visszaáll az alapsebességre — vesztés nincs. Egy menet ~3 perc, és mindig egy célállomáson ér véget.

- **Küldetés:** felül képek mutatják, milyen tárgyból mennyit kell összeszedni; a nehézség a gyerekhez igazodik.
- **Útközbeni események:** zebra kacsacsaláddal (fék, indulás), elágazás megjegyzett képpel; tűzoltóval, busszal és kukásautóval saját feladat.
  Mind magától is továbbmegy.
- **Matricaalbum:** minden menet ad egy matricát (15 db), a garázsból nyílik.
- **Dudálás:** az előtted haladó lassabb autó félrehúzódik.

- Tervezési dokumentum: [`docs/2026-12-20-auto-jatek-design.md`](docs/2026-12-20-auto-jatek-design.md)
- Megvalósítási terv: [`docs/superpowers/plans/2026-12-20-auto-jatek.md`](docs/superpowers/plans/2026-12-20-auto-jatek.md)
- Küldetések és események: [specifikáció](docs/2026-12-22-kuldetesek-design.md), [terv](docs/superpowers/plans/2026-12-22-kuldetesek.md)
- Látványvázlat: [`mockups/latvany-vazlat.html`](mockups/latvany-vazlat.html)

## Architektúra röviden

TypeScript + Canvas 2D, keretrendszer nélkül, rétegezve:

| Réteg | Mappa | Felelősség | Böngészőfüggő? |
|---|---|---|---|
| Domain | `src/domain` | menetlogika, spawner-invariánsok, sávváltás, feloldás | nem (Vitest) |
| Bemenet | `src/input` | érintés-útválasztás, billentyű | vékony |
| Szolgáltatások | `src/services` | mentés (verziózott, hibatűrő), beállítások, hang, Wake Lock | vékony |
| Mag | `src/core` | játékciklus (dt ≤ 50 ms, háttérben szünet), jelenetkezelő | vékony |
| Rajzolás | `src/render` | viewport (DPR, letterbox), járművek, út, HUD | igen |
| Jelenetek | `src/scenes` | Start → Garázs (↔ Album) → Menet → Érkezés (→ Pihenő) / Szülői beállítások | igen |

Minden hangolható szám: [`src/config/gameConfig.ts`](src/config/gameConfig.ts).

## Fejlesztés

```bash
npm ci
npm test            # Vitest (domain, bemenet, szolgáltatások, jelenetfolyamat)
npm run dev         # https://localhost:5173 és https://<gép-IP>:5173 a helyi hálón
```

**Tabletes teszt:** a képernyő ébren tartása (Wake Lock) és az offline mód csak HTTPS-en működik. A `npm run dev` saját aláírású tanúsítvánnyal
indul; ugyanazon a wifin nyisd meg a `https://<gép-IP>:5173` címet, és fogadd el a tanúsítványt.
Asztali gépen a ←/→ billentyű vagy a képszél bal/jobb felére kattintás irányít.

Fejlesztői belépési pont jelenetekhez: `?scene=garage|ride|arrival|rest|settings|album&dest=beach&t=20&stars=30&rides=7`.
Küldetés: `&level=3&seed=5&collect=2`; esemény: `?event=crossing|fork|job&car=bus&eventT=8`; `&freeze` megállítja a képet.
A teljes lista: a `debugEntry` megjegyzése a [`src/main.ts`](src/main.ts) fájlban.

Vizuális ellenőrzés (Playwright kell hozzá, globálisan is elég):

```bash
npm run build && NODE_PATH=$(npm root -g) node scripts/snapshot.mjs   # → dist-snapshots/*.png
```

Opcionális konténeres fejlesztés: `docker compose -f docker-compose.dev.yml up` (bind mount + külön `node_modules` volume).
Natívan egyszerűbb és gyorsabb (fájlfigyelés, HMR).

## Éles üzem (Docker)

```bash
docker build -t auto-jatek .
docker run -d -p 8080:80 --name auto-jatek auto-jatek
```

- **Multi-stage build:** `node:22-alpine` buildel (`npm ci` cache-elhető rétegben), a futtató kép csak
  `nginx:alpine` + statikus fájlok — nincs benne Node és forráskód.
- **Cache-szabályok (`nginx.conf`):** `/assets/*` (hash-elt) → `immutable`, 1 év; `index.html`, `sw.js`,
  `workbox-*.js`, `manifest.webmanifest` → `no-cache` (különben a PWA-frissítés nem jut ki); ismeretlen út → `index.html`.
- **TLS:** nem a konténer dolga; tedd egy reverse proxy (Caddy/Traefik) mögé. HTTPS nélkül az offline mód és a képernyő ébren tartása nem működik.

## Szülőknek

- **Telepítés:** iOS Safari → Megosztás → *Főképernyőhöz adás*; Android Chrome → *Alkalmazás telepítése*.
  Így teljes képernyőn, címsor nélkül fut, és internet nélkül is működik.
- **Irányítás:** koppintás a képernyő bal felére: balra, jobb felére: jobbra. A kék gomb dudál. A jobb alsó gomb csak
  eseménynél látszik (fék, indulás, feladat).
- **Szülői beállítások:** a garázsban a jobb alsó fogaskereket **2 másodpercig nyomva tartva** (hang, zene,
  menethossz, haladás törlése).
- **Gyerekbiztosítás:** iOS *Irányított hozzáférés* (Beállítások → Kisegítő lehetőségek), Android *Képernyő
  rögzítése* — így a gyerek nem tud kilépni a játékból.
- 3 menet után a játék magától pihenőt javasol (az esti jelenetből a garázsba vezet a nagy gomb).
