// Checks that every sound file loads and plays, that backgrounds swap cleanly, and that muting works.
// node tools/shots/sounds.mjs <base-url of a built game>
import { chromium } from 'playwright-core';
const base = process.argv[2], bad = [];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--ignore-gpu-blocklist', '--disable-accelerated-video-decode', '--enable-gpu', '--use-angle=gl', '--no-sandbox', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 700, height: 500 } })).newPage();
page.on('console', (m) => { if (m.type() === 'error') bad.push(m.text().slice(0, 200)); }); page.on('pageerror', (e) => bad.push(e.message));
await page.addInitScript(() => {
  window.__live = new Set(); const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a) { window.__last = this.buffer?.duration; window.__live.add(this); this.addEventListener('ended', () => window.__live.delete(this)); return start.apply(this, a); };
});
await page.goto(`${base}/?debug&fx=off`); await page.waitForSelector('.title .big', { timeout: 40000 });
await page.mouse.click(5, 5); await page.waitForTimeout(2500);
const got = await page.evaluate(async () => {
  const s = window.__game.world.sounds, wait = (t) => new Promise((r) => setTimeout(r, t)), out = [];
  const beds = () => [...window.__live].filter((n) => n.loop && n.buffer.duration < 20).map((n) => +n.buffer.duration.toFixed(1));
  for (const n of ['cough', 'cough-bad', 'sneeze', 'chicken', 'dog', 'rat', 'bell', 'spade', 'knock', 'coin', 'reap', 'owl']) { window.__last = 0; s.play(n); out.push([n, +(window.__last || 0).toFixed(2), s.ready.has(n)]); }
  for (const n of ['ship', 'village', 'fire', 'hill', 'night', 'rain']) { s.loop(n); await wait(1500); out.push([n, beds().join('+'), s.ready.has(n) && beds().length === 1]); }
  s.loop('ship'); s.loop('fire'); s.loop('ship'); await wait(1600); out.push(['quick changes leave one background', beds().join('+'), beds().length === 1]);
  s.setOn(false); await wait(1300); out.push(['muted', beds().length, beds().length === 0]); window.__last = 0; s.play('cough'); out.push(['no cough when muted', window.__last, window.__last === 0]);
  s.setOn(true); await wait(600); out.push(['back on', beds().length, beds().length === 1]);
  window.__last = 0; s.often('cough', 0.2, 0.3); await wait(500); const a = window.__last; s.loop(null); window.__last = 0; await wait(1300); out.push(['repeats, then stops with the scene', +a.toFixed(2), a > 0 && window.__last === 0 && !beds().length]);
  return out;
});
for (const [n, v, yes] of got) console.log(`${yes ? 'ok  ' : 'FAIL'} ${n} ${v}`);
console.log(bad.length ? `FAIL console: ${bad.join(' | ')}` : 'ok   no errors in the console');
await browser.close();
