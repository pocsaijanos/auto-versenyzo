// PWA ikonok generálása (a kisautó felülnézetből, a játék palettájával).
// Használat: NODE_PATH=$(npm root -g) node scripts/make-icons.mjs
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const html = (size, maskable) => `<!DOCTYPE html><body style="margin:0"><canvas id=c width=${size} height=${size}></canvas><script>
const c = document.getElementById('c').getContext('2d'), s = ${size};
c.fillStyle = '#cfe3c4'; c.fillRect(0, 0, s, s);
const pad = ${maskable ? 0.2 : 0.08} * s;
c.fillStyle = '#a9b4bf'; c.fillRect(pad + s * 0.12, 0, s - 2 * pad - s * 0.24, s);
c.save(); c.translate(s / 2, s / 2); const k = (s - 2 * pad) / 110; c.scale(k, k);
const rr = (x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
c.fillStyle = 'rgba(60,60,60,.12)'; rr(-17, -27, 40, 64, 12); c.fill();
c.fillStyle = '#6d6f73'; [[-23,-20],[16,-20],[-23,14],[16,14]].forEach(([x,y]) => { rr(x, y, 7, 14, 3); c.fill(); });
c.fillStyle = '#8fb8de'; rr(-20, -32, 40, 64, 12); c.fill();
c.fillStyle = '#d8e7ef'; rr(-14, -22, 28, 11, 5); c.fill(); rr(-13, 18, 26, 7, 4); c.fill();
c.restore();
</script>`;

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, maskable] of [['icon-192.png', 192, false], ['icon-512.png', 512, false], ['icon-maskable-512.png', 512, true], ['apple-touch-icon.png', 180, false]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(html(size, maskable));
  await page.locator('canvas').screenshot({ path: new URL(`../public/icons/${name}`, import.meta.url).pathname });
}
await browser.close();
console.log('icons ok');
