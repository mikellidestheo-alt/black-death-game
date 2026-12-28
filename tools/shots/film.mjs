// Checks the opening film in a built game: node tools/shots/film.mjs http://localhost:4173 <out> [1180x820 844x390 …]
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync } from 'node:fs';
const [base, out, ...sizes] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const { captions, length } = JSON.parse(readFileSync('src/ui/film-times.json', 'utf8')), lines = JSON.parse(readFileSync('src/i18n/en.json', 'utf8')).film.lines;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=gl', '--ignore-gpu-blocklist', '--disable-accelerated-video-decode', '--mute-audio'] });
let bad = 0; const ok = (n, v) => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', n); };
ok('a caption time for every line', captions.length === lines.length && captions.every(([a, b], i) => b > a && b <= length && (!i || a >= captions[i - 1][1])));
await Promise.all((sizes.length ? sizes : ['1180x820', '844x390', '390x844']).map(async (size) => {
  const [width, height] = size.split('x').map(Number), ctx = await br.newContext({ viewport: { width, height }, hasTouch: true }), p = await ctx.newPage(), say = (n, v) => ok(`${size} ${n}`, v);
  p.on('pageerror', (e) => say(`error: ${e.message}`, false)); p.on('console', (m) => { if (m.type() === 'error') say(`console: ${m.text()}`, false); });
  if (size === '390x844') await p.addInitScript(() => localStorage.setItem('blackdeath.settings', JSON.stringify({ largeText: true })));
  await p.goto(`${base}/?debug&film`); await p.waitForSelector('.film video');
  await p.waitForSelector('.begin:not([hidden])', { timeout: 15000 }).then(() => say('opens on the film and asks for a tap', true), () => say('opens on the film and asks for a tap', false));
  await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/${size}-tap.png` }); await p.tap('.begin');
  const v = (f) => p.evaluate(`(() => { const v = document.querySelector('.film video'); return ${f}; })()`), at = async (t) => { await v(`v.currentTime = ${t}`); await p.waitForTimeout(900); };
  await p.waitForFunction(() => document.querySelector('.film video')?.currentTime > .3, null, { timeout: 15000 }).catch(() => 0); say('starts after the tap', await v('!v.paused && v.currentTime > .3'));
  say('with sound', await v('!v.muted'));
  await p.tap('.round >> nth=0'); say('pauses', await v('v.paused'));
  for (const i of [1, 6, 10, 16]) {
    await at((captions[i][0] + captions[i][1]) / 2); say(`caption ${i}`, (await p.textContent('.film .caption')) === lines[i]); await p.screenshot({ path: `${out}/${size}-${i}.png` });
    say(`fits ${i}`, await p.evaluate(() => { const c = document.querySelector('.film .caption').getBoundingClientRect(), bar = document.querySelector('.reelbar').getBoundingClientRect(); return c.left >= 0 && c.right <= innerWidth && c.bottom <= bar.top + 1 && bar.bottom <= innerHeight && document.documentElement.scrollHeight <= innerHeight; }));
  }
  say('buttons are big enough', await p.evaluate(() => [...document.querySelectorAll('.film button:not([hidden])')].every((b) => { const r = b.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; })));
  await p.tap('.round >> nth=1'); say('mutes', await v('v.muted')); await p.focus('.round >> nth=0'); await p.keyboard.press('Space'); await p.waitForTimeout(300); say('plays from the keyboard', await v('!v.paused'));
  await at(length - 1.2); await p.screenshot({ path: `${out}/${size}-end.png` }); await p.waitForSelector('.film', { state: 'detached', timeout: 8000 }).catch(() => 0);
  await p.waitForSelector('.title .big', { timeout: 20000 }).then(() => say('then the title', true), () => say('then the title', false)); await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/${size}-title.png` });
  await p.tap('.title .big'); await p.waitForFunction((t) => !document.querySelector('.film, .title') && document.body.innerText.includes(t), 'Hop onto the cloth', { timeout: 20000 }).then(() => say('then chapter 1, with no second showing', true), () => say('then chapter 1, with no second showing', false));
  await p.evaluate(() => window.__game.game.title()); await p.waitForSelector('.title .big'); await p.click('.title .quiet >> nth=2'); await p.waitForSelector('.film'); await p.keyboard.press('Escape');
  await p.waitForSelector('.title .big', { timeout: 9000 }).then(() => say('watched again, Escape leaves to the title', true), () => say('watched again, Escape leaves to the title', false));
  await p.route('**/intro.mp4', (r) => r.abort()); await p.waitForTimeout(300); await ctx.close();
}));
const visit = async (name, opts, prepare, check, b = br) => { const ctx = await b.newContext(opts), p = await ctx.newPage(); await prepare?.(p); await p.goto(base); ok(name, await check(p).then((v) => v !== false, () => false)); await ctx.close(); };
const title = (p) => p.waitForSelector('.title .big', { timeout: 20000 }), noFilm = async (p) => { await title(p); return !(await p.$('.film')); };
const free = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-angle=gl', '--ignore-gpu-blocklist', '--disable-accelerated-video-decode', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
await Promise.all([
  visit('where the browser allows sound, it starts by itself', {}, null, (p) => p.waitForFunction(() => { const v = document.querySelector('.film video'); return v && !v.paused && !v.muted && v.currentTime > 1 && document.querySelector('.begin').hidden; }, null, { timeout: 20000 }), free),
  visit('a film that will not load is passed over', { serviceWorkers: 'block' }, (p) => p.route('**/intro.mp4', (r) => r.abort()), title),
  visit('reduced motion goes straight to the title', { reducedMotion: 'reduce' }, null, noFilm),
  visit('a game under way goes straight to the title', {}, (p) => p.addInitScript(() => localStorage.setItem('blackdeath.progress', JSON.stringify({ done: 2, truths: {}, fate: {}, wall: [], finds: [] }))), noFilm),
]);
await free.close(); await br.close(); console.log(bad ? `${bad} problems` : 'all well'); process.exit(bad ? 1 : 0);
