// Takes screenshots of the built game. Usage: node tools/shots/shoot.mjs <base-url> <out-dir> <name|WxH|path|js?> ...
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const [base, out, ...jobs] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl', '--no-sandbox'] });
await Promise.all(jobs.map(async (job) => {
  const [name, size, path, js] = job.split('|');
  const [width, height] = size.split('x').map(Number);
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: size !== '1180x820' });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(name, m.type(), m.text().slice(0, 300)); });
  page.on('pageerror', (e) => console.log(name, 'PAGE ERROR', e.message));
  await page.goto(base + path);
  await page.waitForFunction(() => window.__game, null, { timeout: 45000 }).catch(() => console.log(name, 'no __game'));
  await page.waitForTimeout(1800);
  if (js) { console.log(name, JSON.stringify(await page.evaluate(js))); await page.waitForTimeout(900); }
  await page.screenshot({ path: `${out}/${name}.png` });
  await page.close();
}));
await browser.close();
