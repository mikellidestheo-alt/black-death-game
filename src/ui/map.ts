import { text } from '../core/i18n';
import type { Game } from '../game/Game';
import { LANES, STOPS, mapHeight, place } from '../rules/route';
import coast from '../scene/coast.json';
import { el } from './dom';

const NS = 'http://www.w3.org/2000/svg';
const node = (tag: string, a: Record<string, string | number>, words = ''): SVGElement => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); e.textContent = words; return e; };
const W = coast.width, H = mapHeight(W);
/** Which side of its dot each name sits on, so none covers the coast it belongs to. */
const NAMES: Record<string, [number, number, string]> = { steppe: [0, -20, 'middle'], sicily: [18, 30, 'start'], marseille: [16, -14, 'start'], gascony: [22, 8, 'start'], dorset: [-4, -20, 'middle'] };

/** Real coastline with the journey so far. The ship sails the newest leg while the player watches. */
export async function showMap(g: Game, stop: number): Promise<void> {
  const svg = node('svg', { viewBox: `0 0 ${W} ${H.toFixed(0)}`, role: 'img', 'aria-label': `${text.map.alt}: ${STOPS.slice(0, stop + 1).map((s) => text.stops[s.id].name).join(', ')}` });
  svg.append(node('rect', { width: W, height: H, fill: '#7fa39a' }), node('path', { d: coast.path, fill: '#e2cc97', stroke: '#7b5f3c', 'stroke-width': 1.6, 'stroke-linejoin': 'round' }));
  const line = (i: number): string => LANES[i]!.map(([a, b], n) => `${n ? 'L' : 'M'}${place(a, b, W).map((q) => q.toFixed(1)).join(' ')}`).join('');
  for (let i = 0; i < stop; i++) svg.append(node('path', { d: line(i), fill: 'none', stroke: '#8a2f1c', 'stroke-width': 5, 'stroke-dasharray': '2 11', 'stroke-linecap': 'round' }));
  const leg = node('path', { d: line(stop), fill: 'none', stroke: '#8a2f1c', 'stroke-width': 5, 'stroke-dasharray': '2 11', 'stroke-linecap': 'round', opacity: 0 }) as SVGPathElement;
  const done = node('path', { fill: 'none', stroke: '#8a2f1c', 'stroke-width': 5, 'stroke-dasharray': '2 11', 'stroke-linecap': 'round' });
  svg.append(leg, done);
  STOPS.slice(0, stop + 1).forEach((s, i) => {
    const [x, y] = place(s.lon, s.lat, W), [dx, dy, anchor] = NAMES[s.id]!;
    svg.append(node('circle', { cx: x, cy: y, r: i === stop ? 11 : 8, fill: '#8a2f1c', stroke: '#fff3d6', 'stroke-width': 3 }), node('text', { x: x + dx, y: y + dy, 'text-anchor': anchor, 'font-size': 27, 'font-weight': 700, fill: '#2a1a11', stroke: '#f0dfb4', 'stroke-width': 6, 'paint-order': 'stroke', 'font-family': 'Alegreya Sans, sans-serif' }, text.stops[s.id].name));
  });
  const ship = node('g', {});
  ship.append(node('path', { d: stop ? 'M-22 4h44l-8 14h-28zM-2 2v-30M2 -28c18 4 18 18 2 24z' : 'M-22 2c6-12 18-14 24-8l12-8 6 4-6 6v10l-3 8h-4l-1-7h-12l-2 7h-4l-1-8z', fill: '#4a2c1a', stroke: '#fff3d6', 'stroke-width': 2.4, 'stroke-linejoin': 'round' }));
  svg.append(ship);
  const s = text.stops[STOPS[stop]!.id], go = el('button', { type: 'button', class: 'big' }, text.ship.mapNext);
  const map = el('div', { class: 'map' }); map.append(svg);
  const screen = el('section', { class: 'screen solid', 'data-screen': 'map' }, el('div', { class: 'maptext' }, el('div', {}, el('h2', {}, `${s.name}. ${s.date}`), el('p', {}, s.line)), go), map);
  g.dir.root.append(screen); go.focus({ preventScroll: true });
  const long = leg.getTotalLength(), calm = g.world.settings.reducedMotion, t0 = performance.now();
  let on = true;
  const move = (now: number): void => {
    const k = calm ? 1 : Math.min(1, (now - t0) / 2600), at = leg.getPointAtLength(long * k), n = Math.max(2, Math.round(60 * k));
    ship.setAttribute('transform', `translate(${at.x} ${at.y - 12})`);
    done.setAttribute('d', Array.from({ length: n + 1 }, (_, i) => { const p = leg.getPointAtLength((long * k * i) / n); return `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`; }).join(''));
    if (k < 1 && on) requestAnimationFrame(move);
  };
  requestAnimationFrame(move);
  try { await g.dir.click(go); } finally { on = false; screen.remove(); }
}
