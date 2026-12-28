// The sweeping baker in Chapter 4, close up. node tools/shots/sweep.mjs <base-url> <out-dir>
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const [base, out] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1180, height: 820 } }); p.on('pageerror', (e) => console.log(e.message));
await p.goto(`${base}/?debug&shot&pace=5&chapter=4`); await p.waitForFunction(() => window.__game);
const end = Date.now() + 50000; let seen = false;
while (Date.now() < end && !(seen = await p.evaluate(() => window.__game.world.time === 'night' && window.__game.world.cast.get('baker')?.busy === 'digging' && window.__game.world.cast.get('baker').root.visible && !document.querySelector('.veil.on')))) {
  await p.evaluate(() => { const q = (s) => [...document.querySelectorAll(s)].find((x) => x.offsetWidth && !x.disabled), picks = [...document.querySelectorAll('.option[aria-pressed]')]; if (picks.length) { for (const id of ['clean', 'pray']) { const o = picks.find((x) => x.dataset.id === id); if (o.getAttribute('aria-pressed') === 'false') o.click(); } q('button.wide')?.click(); } else (q('.option') ?? q('.card-back .next') ?? q('.say .next') ?? q('.spot'))?.click(); });
  await p.waitForTimeout(120);
}
await p.evaluate(() => { window.__game.engine.pace = 1; });
for (let i = 0; i < 2; i++) { await p.waitForTimeout(600); await p.screenshot({ path: `${out}/sweep${i}.jpg`, type: 'jpeg', quality: 85 }); }
console.log(seen ? 'no problems' : 'did not reach the sweeping'); await b.close();
