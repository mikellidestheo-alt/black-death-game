/** Hopping rules with no 3D code. Distances in metres, times in seconds. */
export interface Aim { dirX: number; dirZ: number; power: number }
export interface Point { x: number; z: number }
export interface Bounds { minX: number; maxX: number; minZ: number; maxZ: number }

export const HOP = { minDistance: 0.35, maxDistance: 2.1, minHeight: 0.28, maxHeight: 0.95 } as const;

/** A hop towards the place the player touched. Too far away means the longest hop that way. Null when he is already there. */
export function aimAt(from: Point, to: Point): Aim | null {
  const dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz);
  if (!Number.isFinite(d) || d < 0.12) return null;
  return { dirX: dx / d, dirZ: dz / d, power: Math.min(1, Math.max(0, (d - HOP.minDistance) / (HOP.maxDistance - HOP.minDistance))) };
}

/** Which of these places lies the way an arrow key points. Offsets are on the screen, y down. -1 when none does. */
export function pointed(dx: number, dy: number, list: readonly { x: number; y: number }[]): number {
  let best = -1, high = 0.45;
  list.forEach((p, i) => { const c = (p.x * dx + p.y * dy) / (Math.hypot(p.x, p.y) * Math.hypot(dx, dy) || 1); if (c > high) { high = c; best = i; } });
  return best;
}

export function landing(from: Point, aim: Aim, b: Bounds): Point {
  const d = HOP.minDistance + (HOP.maxDistance - HOP.minDistance) * aim.power;
  return {
    x: Math.min(b.maxX, Math.max(b.minX, from.x + aim.dirX * d)),
    z: Math.min(b.maxZ, Math.max(b.minZ, from.z + aim.dirZ * d)),
  };
}

export function hopHeight(power: number): number {
  return HOP.minHeight + (HOP.maxHeight - HOP.minHeight) * power;
}

export function hopTime(power: number): number {
  return 0.42 + 0.3 * power;
}

/** Position along the hop, t from 0 to 1. Height is an even arc that starts and ends on the floor. */
export function along(from: Point, to: Point, height: number, t: number): { x: number; y: number; z: number } {
  const k = Math.min(1, Math.max(0, t));
  return { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k, y: 4 * height * k * (1 - k) };
}
