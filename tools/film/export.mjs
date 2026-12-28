// Saves the game's village, churchyard and cornfield for Blender. Needs the dev server: node tools/film/export.mjs http://localhost:5173
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
const base = process.argv[2] ?? 'http://localhost:5173'; mkdirSync('art/film', { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=gl', '--no-sandbox'] });
const p = await b.newPage(); p.on('pageerror', (e) => console.log(e.message));
await p.goto(`${base}/?debug&fx=off`); await p.waitForFunction(() => window.__game, null, { timeout: 30000 });
for (const w of ['village', 'pit', 'corn']) {
  const r = await p.evaluate(async (n) => (await import('/tools/film/export.ts')).dump(n, window.__game.engine.renderer), w);
  writeFileSync(`art/film/${w}.glb`, Buffer.from(r.glb, 'base64')); writeFileSync(`art/film/${w}.json`, JSON.stringify(r.props));
  console.log(w, (r.glb.length * 0.75 / 1e6).toFixed(1), 'MB,', r.props.length, 'props');
}
writeFileSync('art/film/poses.json', JSON.stringify(await p.evaluate(async () => { const a = await import('/src/scene/Actor.ts'); return { ...a.POSES, together: a.TOGETHER }; })));
writeFileSync('art/film/places.json', JSON.stringify(await p.evaluate(async () => { const r = await import('/src/rules/route.ts'); const q = ([a, c]) => r.place(a, c, 1000); return { stops: r.STOPS.map((s) => ({ id: s.id, at: q([s.lon, s.lat]) })), lanes: r.LANES.map((l) => l.map(q)), height: r.mapHeight(1000) }; })));
await b.close();
