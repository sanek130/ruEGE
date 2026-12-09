// Скриншоты ключевых страниц для визуальной проверки (CI / локально).
// Использование: BASE_URL=http://localhost:3999 node tools/screenshots.mjs
// Браузеры: npx playwright install chromium
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const base = process.env.BASE_URL || 'http://localhost:3999';
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'artifacts', 'shots');
mkdirSync(out, { recursive: true });

const pages = [
  ['home', '/'],
  ['bank', '/bank'],
  ['trainer', '/trainer'],
  ['variants', '/variants'],
  ['theory', '/theory'],
  ['me-guest', '/me'],
  ['guide', '/guide'],
  ['stats-demo', '/me'],
];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1366, height: 860 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

for (const [name, url] of pages) {
  try {
    await page.goto(base + url, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(out, name + '.png'), fullPage: true });
    console.log('✓', name, url);
  } catch (e) {
    console.log('✗', name, url, '-', e.message.split('\n')[0]);
    errors.push(name + ': ' + e.message);
  }
}
// Мобильный вид главной
try {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + '/', { waitUntil: 'networkidle', timeout: 30000 });
  await page.screenshot({ path: path.join(out, 'home-mobile.png'), fullPage: true });
  console.log('✓ home-mobile');
} catch (e) { console.log('✗ home-mobile', e.message.split('\n')[0]); }

await browser.close();
if (errors.length) { console.log('\nОшибки консоли/страниц:'); errors.slice(0, 10).forEach((e) => console.log(' -', e.slice(0, 200))); }
console.log('\nСкриншоты: ' + out);
