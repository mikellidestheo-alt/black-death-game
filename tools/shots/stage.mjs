// Sets up a scene by script on the dev server and photographs it. node tools/shots/stage.mjs <base> <out.jpg prefix> <WxH> <setup.js> name=px,py,pz,lx,ly,lz ...
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const [base, out, size, setup, ...cams] = process.argv.slice(2), [width, height] = size.split('x').map(Number);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width, height } });
page.on('console', (m) => { if (['error', 'warning', 'log'].includes(m.type()) && !/GPU stall|vite/.test(m.text())) console.log(m.type(), m.text().slice(0, 400)); });
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await page.goto(`${base}/?debug&shot&fx=high`);
await page.waitForFunction(() => window.__game && document.querySelector('.title'), null, { timeout: 40000 });
await page.evaluate(() => { document.querySelectorAll('.screen,.corner,.stats').forEach((e) => e.remove()); });
const r = await page.evaluate(`(async () => { const { world: w, engine, dir } = window.__game; ${readFileSync(setup, 'utf8')} })()`); if (r !== undefined) console.log(JSON.stringify(r));
for (const c of cams) { const [name, v] = c.split('='), n = v.split(',').map(Number); await page.evaluate((n) => window.__game.world.shot(n.slice(0, 3), n.slice(3), 0), n); await page.waitForTimeout(1100); await page.screenshot({ path: `${out}${name}.jpg`, type: 'jpeg', quality: 85 }); }
console.log(JSON.stringify(await page.evaluate(() => window.__game.engine.last)));
await browser.close();
