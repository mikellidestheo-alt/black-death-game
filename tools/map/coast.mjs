// Makes src/scene/coast.json from Natural Earth land (public domain), cut down to the part of the map the game shows.
import { readFileSync, writeFileSync } from 'node:fs';
import { feature } from 'topojson-client';
const MAP = { west: -13, east: 48, south: 30, north: 58 }, W = 1000, PAD = 4;
const topo = JSON.parse(readFileSync('node_modules/world-atlas/land-50m.json', 'utf8'));
const y = (lat) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const k = W / ((MAP.east - MAP.west) * (Math.PI / 180));
const place = ([lon, lat]) => [((lon - MAP.west) / (MAP.east - MAP.west)) * W, (y(MAP.north) - y(lat)) * k];
const box = [MAP.west - PAD, MAP.south - PAD, MAP.east + PAD, MAP.north + PAD];
function clip(ring) { // Sutherland–Hodgman against the box
  let pts = ring;
  for (const [axis, limit, keep] of [[0, box[0], 1], [0, box[2], -1], [1, box[1], 1], [1, box[3], -1]]) {
    const out = [], inside = (p) => (p[axis] - limit) * keep >= 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[(i + pts.length - 1) % pts.length], b = pts[i];
      if (inside(a) !== inside(b)) { const t = (limit - a[axis]) / (b[axis] - a[axis]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
      if (inside(b)) out.push(b);
    }
    pts = out; if (!pts.length) return [];
  }
  return pts;
}
const land = feature(topo, topo.objects.land), polys = (land.features ?? [land]).flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates));
let d = '';
for (const poly of polys) for (const ring of poly) {
  const p = clip(ring).map(place); if (p.length < 3) continue;
  const thin = [p[0]]; for (const q of p) { const l = thin.at(-1); if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 1.6) thin.push(q); }
  if (thin.length < 4) continue;
  d += 'M' + thin.map((q) => q.map((n) => Math.round(n * 10) / 10).join(' ')).join('L') + 'Z';
}
writeFileSync('src/scene/coast.json', JSON.stringify({ width: W, path: d }));
console.log(d.length, 'characters');
