// Vizuális ellenőrzés: a buildelt játék jeleneteiről képet készít a dist-snapshots/ mappába.
// Használat: npm run build && NODE_PATH=$(npm root -g) node scripts/snapshot.mjs
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';

// A Playwrightot nem tesszük függőséggé; globális telepítés is elég (NODE_PATH-on keresztül).
const { chromium } = createRequire(import.meta.url)('playwright');

const root = new URL('../dist/', import.meta.url).pathname;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^(\.\.[/\\])+/, '');
  try { const body = await readFile(join(root, path === '/' ? 'index.html' : path)); res.writeHead(200, { 'content-type': types[extname(path)] ?? 'text/html' }); res.end(body); }
  catch { res.writeHead(404); res.end(); }
}).listen(4317);

const shots = [
  ['start', ''],
  ['garage', '?scene=garage&stars=50&car=bus'],
  ['garage-all', '?scene=garage&stars=300'],
  ...['farm', 'beach', 'playground', 'grandma', 'forest'].map(d => [`ride-${d}`, `?scene=ride&dest=${d}&t=25`]),
  ['ride-maxspeed', '?scene=ride&dest=farm&t=2&boost=7'],
  ['ride-honk-blink', '?scene=ride&dest=farm&t=1&honk=3&freeze'],
  ['ride-honk-yield', '?scene=ride&dest=farm&t=1&honk=30&freeze'],
  ...[1, 3, 5].flatMap(l => [
    [`mission-${l}-intro`, `?scene=ride&level=${l}&seed=3&t=1&freeze`],
    [`mission-${l}-mid`, `?scene=ride&level=${l}&seed=3&t=4&collect=${l === 1 ? 0 : l - 2 || 1}&wait=0.5&freeze`],
    [`mission-${l}-done`, `?scene=ride&level=${l}&seed=3&t=4&collect=${l === 1 ? 1 : l}&wait=0.5&freeze`],
    [`mission-${l}-item`, `?scene=ride&level=${l}&seed=3&t=4&item&freeze`],
  ]),
  ['ride-arriving', '?scene=ride&dest=grandma&t=190'],
  // zebra: közeledés fékkel és fékezve, várakozás félúton, zöld, távozás
  ['crossing-approach', '?event=crossing&eventT=5&freeze'],
  ['crossing-braked', '?event=crossing&eventT=6&brake&freeze'],
  ['crossing-waiting', '?event=crossing&eventT=11.8&freeze'],
  ['crossing-ready', '?event=crossing&eventT=14.8&freeze'],
  ['crossing-leaving', '?event=crossing&eventT=19.3&freeze'],
  ['crossing-leaving-right', '?event=crossing&eventT=19.7&right&freeze'], // a jobb sávban induló autó a kacsák mellett
  // elágazás: bemutatott kép, semmi, közeledő táblák, sziget mellett balra és jobbra, a sziget vége
  ['fork-show', '?event=fork&eventT=1.2&freeze'],
  ['fork-hide', '?event=fork&eventT=3.5&freeze'],
  ['fork-signs', '?event=fork&eventT=8.5&freeze'],
  ['fork-middle', '?event=fork&eventT=11.2&freeze'], // középen maradt: az autó magától balra ment
  ['fork-left', '?event=fork&eventT=12.3&left&freeze'], // seed 1: a bal a jó
  ['fork-right', '?event=fork&eventT=12.3&right&freeze'],
  ['fork-beside', '?event=fork&eventT=13.6&right&freeze'],
  ['fork-end', '?event=fork&eventT=15&left&freeze'],
  // járműfeladatok: közeledés, állás az első lépés előtt, a 2. lépés közepe, kész
  ...['fire', 'bus', 'garbage'].flatMap(car => [['approach', 'eventT=7.5'], ['ready', 'eventT=11.3'], ['step2', 'eventT=11.15&steps=2'], ['done', 'eventT=12.4&steps=3']]
    .map(([name, q]) => [`job-${car}-${name}`, `?event=job&car=${car}&${q}&freeze`])),
  ['arrival-unlock', '?scene=arrival&stars=2&got=6&t=4&dest=beach'],
  ['arrival-gift-closed', '?scene=arrival&stars=10&got=3&t=2.6&dest=farm'],
  ...Array.from({ length: 15 }, (_, n) => [`arrival-sticker-${String(n).padStart(2, '0')}`, `?scene=arrival&stars=10&got=3&t=6&rides=${n}`]),
  ['arrival-buttons', '?scene=arrival&stars=10&got=3&t=6&dest=farm'],
  ['rest', '?scene=rest'],
  ['settings', '?scene=settings'],
  ['album-7', '?scene=album&rides=7&freeze'],
  ['album-15', '?scene=album&rides=15&freeze'],
  ['album-zoom-corner', '?scene=album&rides=15&zoom=0'],
  ['album-zoom-balloon', '?scene=album&rides=15&zoom=2'],
  ['album-zoom-kite', '?scene=album&rides=15&zoom=12'],
  ['album-zoom-mid', '?scene=album&rides=15&zoom=7'],
];
await mkdir(new URL('../dist-snapshots/', import.meta.url), { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 405, height: 720 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', e => errors.push(e.message));
for (const [name, q] of shots) {
  await page.goto(`http://localhost:4317/${q}`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: new URL(`../dist-snapshots/${name}.png`, import.meta.url).pathname });
}
await page.setViewportSize({ width: 720, height: 405 });
await page.goto('http://localhost:4317/'); await page.waitForTimeout(200);
await page.screenshot({ path: new URL('../dist-snapshots/landscape.png', import.meta.url).pathname });
await browser.close(); server.close();
console.log(errors.length ? 'page errors:\n' + errors.join('\n') : `ok, ${shots.length + 1} snapshots`);
