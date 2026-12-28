/** Hopping rules with no 3D code. Distances in metres, times in seconds. */
export interface Aim { dirX: number; dirZ: number; power: number }
export interface Point { x: number; z: number }
export interface Bounds { minX: number; maxX: number; minZ: number; maxZ: number }

export const HOP = { minDrag: 18, fullDrag: 190, minDistance: 0.35, maxDistance: 2.1, minHeight: 0.28, maxHeight: 0.95 } as const;

/** Turns a drag (pixels, screen y down) into a hop. Pull down to spring forwards; left goes left and right goes right (Theo, 28 December 2026). Null when too small. */
export function aimFromDrag(dx: number, dy: number): Aim | null {
  const len = Math.hypot(dx, dy);
  if (!Number.isFinite(len) || len < HOP.minDrag) return null;
  const power = Math.min(1, (len - HOP.minDrag) / (HOP.fullDrag - HOP.minDrag));
  return { dirX: dx / len, dirZ: -dy / len, power };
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
