// Draws every person in the game's own engine, front and side, in one pose. Needs npm run dev.  node tools/shots/lineup.mjs http://localhost:5173 <out.png> [pose] [pose ...]
import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
const [base, out, ...poses] = process.argv.slice(2); if (!poses.length) poses.push('folded');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl', '--no-sandbox'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log(e.message)); await p.goto(`${base}/?debug&fx=off`); await p.waitForFunction(() => window.__game, null, { timeout: 30000 });
const url = await p.evaluate(async (poses) => {
  const A = await import('/src/scene/Actor.ts'), dep = performance.getEntriesByType('resource').map((r) => r.name).find((n) => /deps\/three\.js/.test(n)), T = await import(dep);
  const r = new T.WebGLRenderer({ preserveDrawingBuffer: true, antialias: true }), cols = 7, all = poses.flatMap((q) => A.PEOPLE.map((n) => [n, q])), rows = Math.ceil(all.length / cols);
  r.setSize(2100, rows * 350); const s = new T.Scene(); s.background = new T.Color('#e8e4da'); s.add(new T.HemisphereLight('#ffffff', '#998877', 2.2)); const l = new T.DirectionalLight('#fff3e0', 2.2); l.position.set(3, 6, 8); s.add(l);
  for (const [i, [n, q]] of all.entries()) for (const k of [0, 1]) { const a = await A.Actor.load(n, r); a.place((i % cols) * 2.8 + k * 1.35, 0, k ? 1.35 : 0); a.root.position.y = -Math.floor(i / cols) * 2.35; a.strike(q, true); a.look(new T.Vector3(k ? 99 : a.root.position.x, a.root.position.y + 1.3, k ? 0 : 99)); a.still = true; for (let j = 0; j < 3; j++) a.update(0.02); s.add(a.root); }
  const w = cols * 2.8, h = rows * 2.35, c = new T.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0.1, 60); c.position.set(w / 2 - 0.75, 2.1 - h / 2 + 0.05, 20); r.render(s, c); return r.domElement.toDataURL('image/png');
}, poses);
writeFileSync(out, Buffer.from(url.split(',')[1], 'base64')); await b.close();
