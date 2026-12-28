// Pictures of the scratching game, and proof that a miss and a hit both work. node tools/shots/scratch.mjs <base-url> <out-dir> [WxH]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const [base, out, size = '1180x820'] = process.argv.slice(2), [width, height] = size.split('x').map(Number); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width, height } }); p.setDefaultTimeout(12000); let bad = 0; p.on('pageerror', (e) => { bad++; console.log(e.message); });
const ok = (n, v) => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n); }, pic = (n) => p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 80 });
await p.goto(`${base}/?debug&shot&pace=2&chapter=1`);
const goal = () => p.textContent('.goal'), flea = () => p.evaluate(() => window.__game.world.fleaNow.root.position.toArray());
const next = () => p.evaluate(() => [...document.querySelectorAll('.say .next, .card-back .next, .screen button, .map button, button.next')].find((b) => b.offsetWidth)?.click());
// Aiming: hold, slide, see the arc, let go.
await p.waitForSelector('.spot[data-id=bale]'); const a0 = await flea();
await p.mouse.move(width * 0.7, height * 0.6); await p.mouse.down(); await p.mouse.move(width * 0.75, height * 0.55, { steps: 4 }); await p.waitForTimeout(200); await pic('aim'); await p.mouse.up(); await p.waitForTimeout(900);
const a1 = await flea(); ok(`hold and slide hops to the right (${a0[0].toFixed(2)} to ${a1[0].toFixed(2)})`, a1[0] > a0[0] + 0.15);
await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(900); const a2 = await flea(); ok('left arrow hops left', a2[0] < a1[0] - 0.15);
if (!(await p.isVisible('.say'))) await p.click('.spot[data-id=bale]');
for (let i = 0; i < 150 && !(await p.isVisible('.spot.danger')); i++) { await p.evaluate(() => { const s = document.querySelector('.spot'); if (s && !document.querySelector('.say')) s.click(); }); await next(); await p.waitForTimeout(150); }
ok('three marks: two hands, one safe', (await p.locator('.spot.danger').count()) === 2 && (await p.locator('.spot.safe').count()) === 1);
await p.waitForTimeout(500); await pic('warn');
await p.waitForFunction(() => window.__game.world.cast.get('sailor').busy === 'scratching'); await p.waitForTimeout(60); await pic('hit1'); await p.waitForTimeout(220); await pic('hit2');
await p.waitForSelector('.say'); ok('staying put gets him flicked', /Flicked/.test(await p.textContent('.say'))); await next();
await p.waitForSelector('.spot.danger'); await p.locator('.spot.danger').first().click(); await p.waitForSelector('.say'); ok('hopping to a hand gets him flicked', /Flicked/.test(await p.textContent('.say'))); await next();
await p.waitForSelector('.spot.safe'); await p.click('.spot.safe'); await p.waitForFunction(() => window.__game.world.cast.get('sailor').busy === 'scratching'); await p.waitForTimeout(200); await pic('dodge'); ok('the safe place counts', /1 of 4/.test(await goal()));
await p.waitForSelector('.spot.danger'); await pic('again');
console.log(bad ? `${bad} problems` : 'no problems'); await b.close();
