// Plays the flea test with real mouse, touch and keyboard input. Usage: node tools/shots/play-flea.mjs <base-url> <out-dir>
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const [base, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl', '--no-sandbox'] });
let bad = 0;
const check = (name, ok, extra = '') => { if (!ok) bad++; console.log(`${ok ? 'pass' : 'FAIL'}  ${name} ${extra}`); };
const open = async (name, width, height, touch, query = '') => {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') check(`${name} console`, /GPU stall|ReadPixels/.test(m.text()), m.text().slice(0, 200)); });
  page.on('pageerror', (e) => check(`${name} page error`, false, e.message));
  await page.goto(`${base}/?debug&shot${query}`);
  await page.waitForFunction(() => window.__game?.test, null, { timeout: 30000 });
  await page.waitForTimeout(900);
  return page;
};
const state = (p) => p.evaluate(() => ({ hops: __game.test.hops, p: __game.flea.root.position.toArray().map((v) => +v.toFixed(2)) }));

const landed = (p) => p.waitForFunction(() => !__game.test.hop, null, { timeout: 8000 });

const mouse = async () => {
  const p = await open('mouse', 1180, 820, false, '&fx=high');
  const a = await state(p);
  await p.mouse.move(590, 420); await p.mouse.down(); await p.mouse.move(500, 520, { steps: 5 }); await p.waitForTimeout(350);
  await p.screenshot({ path: `${out}/aim.png` });
  await p.mouse.up(); await p.waitForTimeout(260);
  const mid = await state(p);
  await p.screenshot({ path: `${out}/hop.png` });
  await p.waitForTimeout(1000);
  const b = await state(p);
  check('mouse drag hops the opposite way', b.hops === 1 && b.p[0] > a.p[0] && b.p[2] < a.p[2] && mid.p[1] > 0.05 && b.p[1] === 0, JSON.stringify([a, mid, b]));
  await p.mouse.click(300, 400); await p.waitForTimeout(300);
  check('a tap does not hop', (await state(p)).hops === 1);
  for (let i = 0; i < 4; i++) { await p.mouse.move(590, 300); await p.mouse.down(); await p.mouse.move(200, 300, { steps: 3 }); await p.mouse.up(); await p.waitForTimeout(100); await landed(p); }
  const wall = await state(p);
  check('stops at the wall', wall.hops === 5 && wall.p[0] <= 2.06, JSON.stringify(wall));
  // a second drag made in mid-air is kept until he lands
  for (let i = 0; i < 2; i++) { await p.mouse.move(590, 300); await p.mouse.down(); await p.mouse.move(700, 300, { steps: 3 }); await p.mouse.up(); }
  await p.waitForFunction(() => __game.test.hops === 7, null, { timeout: 8000 }).catch(() => undefined); await landed(p);
  check('a drag in mid-air is kept', (await state(p)).hops === 7);
  await p.getByRole('button', { name: 'Day' }).click(); await p.waitForTimeout(300);
  check('day button', await p.getByRole('button', { name: 'Night' }).isVisible());
  await p.close();
};
const keys = async () => {
  const p = await open('keys', 1180, 820, false, '&fx=high');
  await p.keyboard.down('ArrowRight'); await p.waitForTimeout(500); await p.keyboard.up('ArrowRight');
  await p.keyboard.down('Space'); await p.waitForTimeout(600); await p.keyboard.up('Space'); await p.waitForTimeout(1000);
  const s = await state(p);
  check('keyboard hop', s.hops === 1 && s.p[0] > 0.1, JSON.stringify(s));
  await p.getByRole('button', { name: 'Settings' }).click(); await p.waitForTimeout(200);
  await p.screenshot({ path: `${out}/settings.png` });
  await p.getByLabel('Music').click(); await p.getByLabel('Larger text').click();
  await p.getByRole('button', { name: 'Close' }).click();
  await p.reload(); await p.waitForFunction(() => window.__game?.test);
  const saved = await p.evaluate(() => [JSON.parse(localStorage.getItem('blackdeath.settings')), document.body.className]);
  check('settings are remembered', saved[0].music === false && saved[1].includes('large'), JSON.stringify(saved[0]));
  await p.close();
};
const touch = async (name, w, h, query = '') => {
  const p = await open(name, w, h, true, query);
  const c = await p.context().newCDPSession(p);
  const send = (type, x, y) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await send('touchStart', w / 2, h / 2); await send('touchMove', w / 2 + 40, h / 2 + 30); await send('touchMove', w / 2 + 80, h / 2 + 60); await p.waitForTimeout(150);
  await send('touchEnd'); await p.waitForTimeout(2300);
  const s = await state(p);
  check(`${name} touch hop`, s.hops === 1 && s.p[0] < -0.1, JSON.stringify(s.p));
  const small = await p.$$eval('button', (bs) => bs.filter((b) => b.offsetParent && (b.offsetWidth < 44 || b.offsetHeight < 44)).map((b) => b.textContent));
  check(`${name} tap targets`, small.length === 0, small.join());
  await p.screenshot({ path: `${out}/${name}.png` });
  await p.close();
};
await Promise.all([mouse(), keys()]);
await Promise.all([touch('ipad', 1180, 820), touch('ipad-tall', 820, 1180, '&time=day'), touch('phone', 844, 390), touch('phone-tall', 390, 844)]);
await browser.close();
console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
