/** Finds the best place on the screen for a box of words. No 3D code and no page code, so it can be tested. Sizes in pixels. */
export interface Box { x: number; y: number; w: number; h: number }
/** Something the words should not cover, and how much it matters (a face matters more than a sleeve). */
export interface Keep extends Box { cost: number }
export interface Spot2 { x: number; y: number }

const STEP = 20;

export const overlap = (a: Box, b: Box): number => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
/** How far a point is from the edge of a box. Nought when it is inside. */
export const away = (p: Spot2, b: Box): number => Math.hypot(Math.max(b.x - p.x, 0, p.x - b.x - b.w), Math.max(b.y - p.y, 0, p.y - b.y - b.h));

export function costOf(b: Box, keep: readonly Keep[], near: Spot2, pull: number): number {
  let c = Math.max(0, away(near, b) - 30) * pull;
  for (const k of keep) { const o = overlap(b, k); if (o) c += k.cost * (0.15 + o / Math.max(1, Math.min(k.w * k.h, b.w * b.h))); }
  return c;
}

/** The cheapest place inside the area. If the box already sits somewhere nearly as good, it stays, so words never jitter while they are being read. */
export function placeBox(size: { w: number; h: number }, area: Box, keep: readonly Keep[], near: Spot2, pull: number, now: Spot2 | null = null): Spot2 {
  const maxX = Math.max(area.x, area.x + area.w - size.w), maxY = Math.max(area.y, area.y + area.h - size.h);
  let best: Spot2 = { x: area.x, y: maxY }, low = Infinity;
  const nx = Math.ceil((maxX - area.x) / STEP), ny = Math.ceil((maxY - area.y) / STEP);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
    const x = Math.min(maxX, area.x + i * STEP), y = Math.min(maxY, area.y + j * STEP), c = costOf({ x, y, ...size }, keep, near, pull);
    if (c < low) { low = c; best = { x, y }; }
  }
  if (now) {
    const held = { x: Math.min(maxX, Math.max(area.x, now.x)), y: Math.min(maxY, Math.max(area.y, now.y)) };
    if (costOf({ ...held, ...size }, keep, near, pull) <= low + 12) return held;
  }
  return best;
}
