// Checks the full-screen button in a built game: node tools/shots/fullscreen.mjs http://localhost:4173 <out>
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const [base, out] = process.argv.slice(2); mkdirSync(out, { recursive: true }); let bad = 0; const ok = (n, v) => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n); };
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=gl', '--ignore-gpu-blocklist', '--disable-accelerated-video-decode', '--mute-audio'] });
await Promise.all(['1180x820', '844x390', '390x844'].map(async (size) => {
  const [width, height] = size.split('x').map(Number), p = await (await br.newContext({ viewport: { width, height }, hasTouch: true })).newPage(), say = (n, v) => ok(`${size} ${n}`, v), full = () => p.evaluate(() => !!document.fullscreenElement);
  p.on('pageerror', (e) => say(`error: ${e.message}`, false)); p.on('console', (m) => { if (m.type() === 'error') say(`console: ${m.text()}`, false); });
  await p.goto(`${base}/?debug`); await p.waitForSelector('.title .big'); await p.waitForTimeout(1200);
  const clash = () => p.evaluate(() => { const r = [...document.querySelectorAll('.corner, .home:not([hidden]), .goal.on')].map((e) => e.getBoundingClientRect()).filter((q) => q.width); return r.some((a, i) => r.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)); });
  if (width > 600) {
    const b = await p.locator('.fill').boundingBox(); say('button is at least 44px', b.width >= 44 && b.height >= 44);
    await p.tap('.fill'); await p.waitForTimeout(500); say('fills the screen', await full()); say('says how to leave', (await p.getAttribute('.fill', 'aria-label')) === 'Leave full screen');
    await p.focus('.fill'); await p.keyboard.press('Enter'); await p.waitForTimeout(500); say('leaves again from the keyboard', !(await full()));
  } else say('corner button is left out', !(await p.locator('.fill').isVisible()));
  await p.tap('.corner >> nth=0'); await p.waitForTimeout(300); await p.screenshot({ path: `${out}/${size}-settings.png` }); const box = p.locator('dialog.settings input').first();
  await box.click(); await p.waitForTimeout(500); say('the settings switch fills the screen', (await full()) && (await box.isChecked())); await box.click(); await p.waitForTimeout(500); say('and leaves', !(await full()) && !(await box.isChecked())); await p.keyboard.press('Escape');
  await p.evaluate(() => window.__game.game.play(1)); await p.waitForSelector('.goal.on', { timeout: 20000 }); await p.waitForTimeout(800); say('nothing overlaps in a chapter', !(await clash())); await p.screenshot({ path: `${out}/${size}-chapter.png` });
  await p.evaluate(() => window.__game.game.chapters()); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/${size}-chapters.png` });
}));
const p = await (await br.newContext()).newPage(); await p.addInitScript(() => Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false })); await p.addInitScript(() => Object.defineProperty(Document.prototype, 'webkitFullscreenEnabled', { get: () => false })); await p.goto(`${base}/?debug`); await p.waitForSelector('.title .big'); ok('left out where the browser cannot do it', (await p.locator('.fill').count()) === 0);
await br.close(); console.log(bad ? `${bad} problems` : 'all well'); process.exit(bad ? 1 : 0);
