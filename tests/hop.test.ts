import { describe, expect, it } from 'vitest';
import { HOP, aimFromDrag, along, hopHeight, hopTime, landing } from '../src/rules/hop';

const room = { minX: -2, maxX: 2, minZ: -2, maxZ: 1 };

describe('hopping', () => {
  it('goes left for left, right for right, and forwards when pulled down', () => {
    const a = aimFromDrag(100, 0)!;
    expect(a.dirX).toBeCloseTo(1);
    expect(aimFromDrag(-100, 0)!.dirX).toBeCloseTo(-1);
    expect(a.dirZ).toBeCloseTo(0);
    expect(aimFromDrag(0, 100)!.dirZ).toBeCloseTo(-1);
  });
  it('ignores a tap or tiny drag', () => {
    expect(aimFromDrag(0, 0)).toBeNull();
    expect(aimFromDrag(HOP.minDrag - 1, 0)).toBeNull();
  });
  it('caps the power of a long drag', () => {
    expect(aimFromDrag(5000, 0)!.power).toBe(1);
    expect(aimFromDrag(HOP.fullDrag, 0)!.power).toBe(1);
  });
  it('never lands outside the room', () => {
    for (let i = 0; i < 64; i++) {
      const a = { dirX: Math.cos(i / 10), dirZ: Math.sin(i / 10), power: 1 };
      const p = landing({ x: 1.9, z: 0.9 }, a, room);
      expect(p.x).toBeGreaterThanOrEqual(room.minX);
      expect(p.x).toBeLessThanOrEqual(room.maxX);
      expect(p.z).toBeGreaterThanOrEqual(room.minZ);
      expect(p.z).toBeLessThanOrEqual(room.maxZ);
    }
  });
  it('leaves and meets the floor, and peaks in the middle', () => {
    const from = { x: 0, z: 0 }, to = { x: 1, z: -1 };
    expect(along(from, to, 0.5, 0)).toEqual({ x: 0, y: 0, z: 0 });
    expect(along(from, to, 0.5, 1).y).toBe(0);
    expect(along(from, to, 0.5, 0.5).y).toBeCloseTo(0.5);
    expect(along(from, to, 0.5, 3)).toEqual(along(from, to, 0.5, 1));
  });
  it('hops higher and longer with more power', () => {
    expect(hopHeight(1)).toBeGreaterThan(hopHeight(0));
    expect(hopTime(1)).toBeGreaterThan(hopTime(0));
  });
});
