# Autós játék 4 éveseknek

Nyugodt, felülnézetes autós webjáték (PWA). A gyerek a készülék **döntésével** vált sávot, kikerüli a lassú
forgalmat, **csillagokat** gyűjt, és a csillagokkal **új járműveket** nyit ki. Minden felvett csillag kicsit gyorsít (összeadódik,
felső korláttal); ütközéskor az autó simán visszaáll az alapsebességre — vesztés nincs. Egy menet ~3 perc, és mindig egy célállomáson ér véget.

- Tervezési dokumentum: [`docs/2026-12-20-auto-jatek-design.md`](docs/2026-12-20-auto-jatek-design.md)
- Megvalósítási terv: [`docs/superpowers/plans/2026-12-20-auto-jatek.md`](docs/superpowers/plans/2026-12-20-auto-jatek.md)
- Látványvázlat: [`mockups/latvany-vazlat.html`](mockups/latvany-vazlat.html) · Döntés-teszt: [`spikes/tilt-test/`](spikes/tilt-test/index.html)

## Architektúra röviden

TypeScript + Canvas 2D, keretrendszer nélkül, rétegezve:

| Réteg | Mappa | Felelősség | Böngészőfüggő? |
|---|---|---|---|
| Domain | `src/domain` | menetlogika, spawner-invariánsok, sávváltás hiszterézissel, feloldás | nem (Vitest) |
| Bemenet | `src/input` | döntés (gravitáció alapú, gamma tartalék), érintés, billentyű | vékony |
| Szolgáltatások | `src/services` | mentés (verziózott, hibatűrő), beállítások, hang, Wake Lock | vékony |
| Mag | `src/core` | játékciklus (dt ≤ 50 ms, háttérben szünet), jelenetkezelő | vékony |
| Rajzolás | `src/render` | viewport (DPR, letterbox), járművek, út, HUD | igen |
| Jelenetek | `src/scenes` | Start → Garázs → Menet → Érkezés (→ Pihenő) / Szülői beállítások | igen |

Minden hangolható szám: [`src/config/gameConfig.ts`](src/config/gameConfig.ts).

## Fejlesztés

```bash
npm ci
npm test            # Vitest (domain, bemenet, szolgáltatások, jelenetfolyamat)
npm run dev         # https://localhost:5173 és https://<gép-IP>:5173 a helyi hálón
```

**Telefonos teszt (döntés):** a mozgásérzékelő csak HTTPS-en működik. A `npm run dev` saját aláírású tanúsítvánnyal
indul; ugyanazon a wifin nyisd meg a `https://<gép-IP>:5173` címet, és fogadd el a tanúsítványt.
Asztali gépen a ←/→ billentyű vagy a képszél bal/jobb felére kattintás irányít.

Fejlesztői belépési pont jelenetekhez: `?scene=garage|ride|arrival|rest|settings&dest=beach&t=20&stars=30`.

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
- **TLS:** nem a konténer dolga; tedd egy reverse proxy (Caddy/Traefik) mögé. HTTPS nélkül a döntés nem működik.

## Szülőknek

- **Telepítés:** iOS Safari → Megosztás → *Főképernyőhöz adás*; Android Chrome → *Alkalmazás telepítése*.
  Így teljes képernyőn, címsor nélkül fut, és internet nélkül is működik.
- **Első indítás:** a nagy ▶ gombot a szülő nyomja meg — iOS ekkor kér engedélyt a mozgásérzékelőhöz. Utána
  jön a **kormány beállítása**: tartsd a tabletet úgy, ahogy a gyerek fogja, koppints, majd fordítsd jobbra,
  mint egy kormányt. A játék ezt a mozdulatot tanulja meg, így bármilyen készüléken és tartásban jó irányba
  kormányoz. Ha az engedélyt elutasítják, a játék a képernyő bal/jobb felének érintésével is játszható.
- **Szülői beállítások:** a garázsban a jobb alsó fogaskereket **2 másodpercig nyomva tartva** (hang, zene,
  menethossz, döntés-érzékenység, kormány beállítása, haladás törlése).
- **Ha a kormányzás rossz irányba vagy rossz mozdulatra reagál:** Szülői beállítások → *Kormány beállítása*.
- **Gyerekbiztosítás:** iOS *Irányított hozzáférés* (Beállítások → Kisegítő lehetőségek), Android *Képernyő
  rögzítése* — így a gyerek nem tud kilépni a játékból.
- 3 menet után a játék magától pihenőt javasol (az esti jelenetből a garázsba vezet a nagy gomb).
