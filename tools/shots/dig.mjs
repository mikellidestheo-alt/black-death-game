// Close pictures of the digging in Chapter 5. node tools/shots/dig.mjs <base-url> <out-dir>
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
const [base, out] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl', '--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1180, height: 820 } }); p.setDefaultTimeout(20000); let bad = 0; p.on('pageerror', (e) => { bad++; console.log(e.message); });
await p.goto(`${base}/?debug&shot&chapter=5`);
const pic = (n) => p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 85 });
const cam = (dx, dy, dz) => p.evaluate(([x, y, z]) => { const w = window.__game.world, r = w.cast.get('apprentice').root.position; w.shot([r.x + x, r.y + y, r.z + z], [r.x, r.y + 0.75, r.z + 0.2], 0); }, [dx, dy, dz]);
await p.waitForSelector('.say'); await p.waitForTimeout(500); await cam(0.3, 1.1, 2.3); await p.waitForTimeout(300); await pic('rest');
for (let i = 0; i < 2; i++) { await p.click('.say .next'); await p.waitForTimeout(300); }
await p.waitForSelector('.hold'); await p.waitForTimeout(1900); await pic('game');
const h = await p.locator('.hold').boundingBox(); await p.mouse.move(h.x + 40, h.y + 20); await p.mouse.down();
const views = [[0.2, 0.9, 1.7], [1.4, 0.8, 1.0], [-1.4, 0.9, 1.0]];
for (const [i, v] of views.entries()) { await cam(...v); await p.waitForTimeout(350); await pic(`dig${i}a`); await p.waitForTimeout(650); await pic(`dig${i}b`); }
await p.mouse.up(); console.log(bad ? `${bad} problems` : 'no problems'); await b.close();
