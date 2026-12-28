// Plays the game by script with real taps, clicks or keys, checking every button on the way.
// node tools/shots/play.mjs <base-url> <out-dir> <WxH> <chapter|all> [shots] [wrong] [keys] [fx=off] [pace=N] [set=key:value]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const [base, out, size, chapter, ...flags] = process.argv.slice(2);
const has = (f) => flags.includes(f), val = (k, d) => flags.find((f) => f.startsWith(`${k}=`))?.slice(k.length + 1) ?? d;
const [width, height] = size.split('x').map(Number), touch = width !== 1180 && !has('keys'), pace = Number(val('pace', 3));
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--ignore-gpu-blocklist', '--disable-accelerated-video-decode', '--enable-gpu', '--use-angle=gl', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch });
const page = await ctx.newPage(), problems = new Set(), seen = [];
page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && !/GPU stall|GL Driver/.test(m.text()))) problems.add(`console ${m.type()}: ${m.text().slice(0, 260)}`); });
page.on('pageerror', (e) => problems.add(`page error: ${e.message} ${e.stack?.split('\n')[1] ?? ''}`));
page.on('requestfailed', (r) => { if (!/ERR_ABORTED/.test(r.failure()?.errorText ?? '')) problems.add(`failed: ${r.url()}`); });
const RIGHT = /^(route|trade|dog|smith|shepherd|clothseller|close|fever|boils|beak|animals|few)$/;
const start = chapter === 'all' ? 1 : Number(chapter);
await page.addInitScript(([n, all, extra]) => { if (!localStorage.getItem('t')) { localStorage.setItem('t', '1'); if (!all) localStorage.setItem('blackdeath.progress', JSON.stringify({ done: n - 1, truths: {}, fate: {}, wall: [], finds: [] })); localStorage.setItem('blackdeath.settings', JSON.stringify({ graphics: 'high', ...(extra ? { [extra.split(':')[0]]: extra.split(':')[1] === 'true' } : {}) })); } }, [start, chapter === 'all', val('set', '')]);
// Counts the recorded sounds as they play, by their length in seconds.
await page.addInitScript(() => { const start = AudioBufferSourceNode.prototype.start; window.__heard = {}; AudioBufferSourceNode.prototype.start = function (...a) { const d = this.buffer?.duration; if (d && d !== 2 && d < 20) { const k = `${d.toFixed(2)}${this.loop ? ' background' : ''}`; window.__heard[k] = (window.__heard[k] ?? 0) + 1; } return start.apply(this, a); }; });
await page.goto(`${base}/?debug&shot&pace=${pace}&fx=${val('fx', 'high')}${chapter === 'all' ? '' : `&chapter=${start}`}`);
await page.waitForFunction(() => window.__game, null, { timeout: 30000 });
let step = 0, still = 0, last = '', peak = { t: 0, c: 0, at: '' }, taps = 0;
const deadline = Date.now() + Number(val('secs', 540)) * 1000;
const state = () => page.evaluate(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && s.visibility !== 'hidden' && Number(s.opacity) > 0.05; };
  const box = (e, i) => { const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, top = document.elementFromPoint(x, y); return { i, id: e.dataset.id ?? '', text: e.textContent.trim().slice(0, 40) || e.getAttribute('aria-label'), cls: e.className, x, y, w: Math.round(r.width), h: Math.round(r.height), off: r.x < -1 || r.y < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1, covered: !(top && (top === e || e.contains(top) || top.contains(e))) }; };
  const g = window.__game, back = document.querySelector('.card-back'), scr = [...document.querySelectorAll('.screen')].at(-1), root = back ?? scr ?? document.querySelector('.ui');
  const buttons = [...root.querySelectorAll('button')].filter((b) => !b.disabled && vis(b)).map(box);
  const last = g.engine.last;
  return { ch: g.game.chapter, veil: !!document.querySelector('.veil.on') || !!document.querySelector('.loading:not(.done)'), buttons, screen: scr?.dataset.screen ?? (scr?.classList.contains('title') ? 'title' : ''), say: document.querySelector('.say')?.textContent ?? '', prompt: document.querySelector('.prompt')?.textContent ?? back?.querySelector('h2')?.textContent ?? '', goal: document.querySelector('.goal')?.textContent, hop: !!g.hop, tri: last.triangles, calls: last.calls, wide: document.documentElement.scrollWidth > innerWidth };
});
const press = async (b) => { taps++; if (has('keys')) { await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.focus(), [b.x, b.y]); await page.keyboard.press('Enter'); } else if (touch) await page.touchscreen.tap(b.x, b.y); else await page.mouse.click(b.x, b.y); };
const count = new Map(), hidden = []; let scratched = 0;
let wrongs = new Set(), finished = false; const stamps = [];
while (Date.now() < deadline) {
  const s = await state();
  if (s.tri > peak.t) peak = { t: s.tri, c: Math.max(peak.c, s.calls), at: `ch${s.ch} ${s.say.slice(0, 40)}` }; peak.c = Math.max(peak.c, s.calls);
  if (s.wide) problems.add('page is wider than the screen');
  if (chapter !== 'all' && s.screen === 'candles' && step) { if (has('shots')) await page.screenshot({ path: `${out}/${String(++step).padStart(2, '0')}-candles.jpg`, quality: 82, type: 'jpeg' }); finished = true; break; }
  if (chapter === 'all' && s.screen === 'title' && step > 5) { finished = true; break; }
  const key = JSON.stringify([s.ch, s.say, s.prompt, s.goal, s.buttons.map((b) => b.text)]);
  if (s.veil || !s.buttons.length) { await page.waitForTimeout(80); if (key === last && ++still > 600) { problems.add(`stuck: ${key.slice(0, 200)}`); break; } last = key; continue; }
  const fresh = key !== last; still = fresh ? 0 : still + 1; last = key;
  if (still > 400) { problems.add(`stuck: ${key.slice(0, 300)}`); break; }
  if (fresh) {
    await page.waitForTimeout(has('shots') ? 700 : 260);
    const again = await state();
    for (const b of again.buttons) { const what = `ch${s.ch} "${b.text}"`; if (b.w < 43.5 || b.h < 43.5) problems.add(`small ${b.w}x${b.h}: ${what}`); if (b.off) problems.add(`off screen: ${what} (${s.prompt || s.say})`); if (b.covered && !b.off) problems.add(`covered: ${what} (${s.prompt || s.say.slice(0, 40)})`); }
    if (has('shots')) await page.screenshot({ path: `${out}/${String(++step).padStart(2, '0')}.jpg`, quality: 82, type: 'jpeg' }); else step++;
    // Do the words cover anybody? Share of each face and body behind the box.
    if (s.say || s.prompt) { const h = await page.evaluate(() => { const b = document.querySelector('.float > *')?.getBoundingClientRect(); if (!b) return null; const share = (k) => { const o = Math.max(0, Math.min(b.right, k.x + k.w) - Math.max(b.x, k.x)) * Math.max(0, Math.min(b.bottom, k.y + k.h) - Math.max(b.y, k.y)); return o / (k.w * k.h); }; const l = window.__game.world.seen().filter((x) => x.face.w > 8); return { ask: !!document.querySelector('.ask'), face: Math.max(0, ...l.map((x) => share(x.face))), body: Math.max(0, ...l.map((x) => share(x.body))) }; }); if (h) hidden.push({ ...h, at: `${String(step).padStart(2, '0')} ch${s.ch} ${(s.say || s.prompt).slice(0, 34)}` }); }
    const times = (count.get(key) ?? 0) + 1; count.set(key, times);
    if (times > 6) { problems.add(`going round in circles: ${key.slice(0, 200)}`); break; }
    seen.push(`${String(step).padStart(2, '0')} [${s.ch}] ${s.say || s.prompt || s.goal || s.screen} {${s.buttons.map((b) => b.id || b.text).join('|')}}`);
    s.buttons = again.buttons; if (!s.buttons.length) continue;
  }
  const B = s.buttons, opt = B.filter((b) => b.cls.includes('option')), spots = B.filter((b) => b.cls.includes('spot')), hold = B.find((b) => b.cls.includes('hold'));
  const glint = B.find((b) => b.cls.includes('glint'));
  if (glint && !has('nofinds')) { await press(glint); await page.waitForTimeout(110); continue; }
  if (hold) { await page.mouse.move(hold.x, hold.y); await page.mouse.down(); await page.waitForTimeout(Number(val('dig', 1700)) / pace); await page.mouse.up(); const stop = (await state()).buttons.find((b) => !b.cls.includes('hold')); if (stop) await press(stop); await page.waitForTimeout(120); continue; }
  let b;
  const wide = B.find((x) => x.cls.includes('wide'));
  if (wide) b = wide;
  else if (opt.length) {
    const dx = opt.some((o) => o.id === 'fever') ? 'fever' : /with Hob/.test(s.prompt) ? 'bubonic' : /Agnes/.test(s.prompt) ? 'pneumonic' : /Walter/.test(s.prompt) ? 'cold' : '';
    const right = opt.find((o) => o.id === dx) ?? opt.find((o) => RIGHT.test(o.id)) ?? opt[Math.floor(Math.random() * opt.length)];
    const bad = opt.find((o) => !RIGHT.test(o.id) && !wrongs.has(s.prompt + o.id));
    if (has('wrong') && bad) { b = bad; wrongs.add(s.prompt + bad.id); } else b = right;
    if ((await page.$('.option[aria-pressed]'))) { const free = await page.$$eval('.option[aria-pressed=false]', (l) => l.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })); b = free[Math.floor(Math.random() * free.length)]; }
  } else if (spots.length) { const trail = /gave you/.test(s.goal) ? 'dog' : /to the dog/.test(s.goal) ? 'smith' : /to Adam/.test(s.goal) ? 'shepherd' : /to Piers/.test(s.goal) ? 'clothseller' : '', r = spots.find((o) => o.id === trail); const pool = spots.some((o) => o.cls.includes('danger')) && (!has('wrong') || ++scratched > 3) ? spots.filter((o) => o.cls.includes('safe')) : spots; b = r && !has('wrong') ? r : pool[Math.floor(Math.random() * pool.length)]; wrongs.add(s.goal); if (has('wrong') && r && wrongs.has(s.goal + 1)) b = r; wrongs.add(s.goal + 1); }
  else b = B.find((x) => /next|big|home/.test(x.cls)) ?? B[0];
  await press(b).catch((e) => problems.add(e.message.slice(0, 120)));
  await page.waitForTimeout(110);
  // The order of the signs: the right pick must look right, even after a wrong one.
  if (b.id === 'boils') { const cls = await page.$$eval('.stamp', (l) => l.at(-1)?.className ?? 'none'); stamps.push(cls); if (!cls.includes('yes')) problems.add(`boils picked second is right, but the stamp was "${cls}"`); }
}
if (stamps.length) console.log('stamps for boils:', stamps.join(', '));
if (!finished) problems.add('did not reach the end');
if (!has('quiet')) console.log(seen.join('\n'));
console.log(`${size} ch ${chapter} ${flags.join(' ')}: ${finished ? 'FINISHED' : 'NOT FINISHED'} in ${taps} taps; most ${Math.round(peak.t / 1000)}k triangles (${peak.at}), ${peak.c} draw calls`);
for (const [n, l] of [['speech', hidden.filter((h) => !h.ask)], ['questions', hidden.filter((h) => h.ask)]]) { const f = l.filter((h) => h.face > 0.15).sort((a, b) => b.face - a.face); console.log(`  ${n}: ${l.length} boxes; ${f.length} cover part of a face, ${l.filter((h) => h.body > 0.5).length} cover over half a body${f.slice(0, 4).map((h) => `\n    ${Math.round(h.face * 100)}% ${h.at}`).join('')}`); }
console.log(problems.size ? [...problems].map((p) => `  ! ${p}`).join('\n') : '  no problems');
console.log('sounds heard (seconds: times)', JSON.stringify(await page.evaluate(() => window.__heard).catch(() => null)));
await browser.close();
