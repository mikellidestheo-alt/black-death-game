// Checks the things around the game: screens, settings, leaving, starting again, and playing with no internet.
// node tools/shots/extras.mjs <base-url of a built game> <out-dir> <WxH> [large]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const [base, out, size, ...flags] = process.argv.slice(2), [width, height] = size.split('x').map(Number), touch = width !== 1180;
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--ignore-gpu-blocklist', '--disable-accelerated-video-decode', '--enable-gpu', '--use-angle=gl', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch }), page = await ctx.newPage(), bad = [];
page.on('console', (m) => { if (m.type() === 'error') bad.push(m.text().slice(0, 200)); }); page.on('pageerror', (e) => bad.push(e.message));
const ok = (name, yes, more = '') => console.log(`${yes ? 'ok  ' : 'FAIL'} ${name} ${more}`);
const snap = (n) => page.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 82 });
const click = (sel) => page.click(sel, { timeout: 15000 });
const fits = async (n) => { const w = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent && !b.closest('.settings')).map((b) => { const r = b.getBoundingClientRect(); return { t: b.textContent || b.ariaLabel, w: r.width, h: r.height, x: r.x, r: r.right }; }).filter((b) => b.w < 43.5 || b.h < 43.5 || b.x < -1 || b.r > innerWidth + 1)); ok(`${n}: buttons fit`, !w.length, JSON.stringify(w)); };
await page.addInitScript((large) => { if (!localStorage.getItem('t')) { localStorage.setItem('t', '1'); localStorage.setItem('blackdeath.progress', JSON.stringify({ done: 6, truths: {}, fate: {}, wall: ['We who are left', 'were few and afraid', 'but we are still here'] })); if (large) localStorage.setItem('blackdeath.settings', JSON.stringify({ largeText: true })); } }, flags.includes('large'));
await page.goto(`${base}/?debug`);
await page.waitForSelector('.title .big', { timeout: 30000 }); await page.waitForTimeout(1500);
await snap('title'); await fits('title');
await click('.title .quiet >> nth=1'); await page.waitForTimeout(400); await snap('credits'); await fits('credits'); await click('.screen .big');
await page.waitForSelector('.title'); await click('.title .quiet >> nth=0'); await page.waitForSelector('.places'); await page.waitForTimeout(400); await snap('chapters'); await fits('chapters');
await click('[aria-label*="ettings"]'); await page.waitForTimeout(500); await snap('settings'); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
await click('[data-chapter="4"]'); await page.waitForSelector('.say .next', { timeout: 30000 }); await click('button.home'); await page.waitForSelector('dialog.sure'); await snap('leave'); await click('dialog.sure .go');
await page.waitForSelector('.places', { timeout: 10000 }); ok('leaving a chapter goes back to the list', true);
// No internet
// Asked again each second: waitForFunction takes an unfinished answer as a yes.
const saved = async () => { const n = (await caches.keys())[0]; if (!n) return 0; const k = (await (await caches.open(n)).keys()).length; const want = (await (await fetch('./sw.js')).text()).match(/FILES = (\[.*?\]);/); return want && k >= JSON.parse(want[1]).length ? k : 0; };
let cached = 0; for (let i = 0; i < 40 && !(cached = await page.evaluate(saved)); i++) await page.waitForTimeout(1000);
ok('everything saved for offline play', cached > 0, `${cached} files`);
await ctx.setOffline(true); await page.reload(); await page.waitForSelector('.title .big', { timeout: 20000 }).then(() => ok('opens with no internet', true), () => ok('opens with no internet', false));
await click('.title .quiet >> nth=0'); await click('[data-chapter="6"]'); await page.waitForSelector('.say .next', { timeout: 20000 }).then(() => ok('a chapter starts with no internet', true), () => ok('a chapter starts with no internet', false));
await ctx.setOffline(false);
await click('button.home'); await click('dialog.sure .go'); await page.waitForSelector('.places'); await click('.screen .buttons button:last-child'); await click('dialog.sure .go'); await page.waitForTimeout(500);
ok('starting again locks the chapters', (await page.$$eval('.place:disabled', (l) => l.length)) === 5);
ok('no errors in the console', !bad.length, bad.join(' | '));
await browser.close();
