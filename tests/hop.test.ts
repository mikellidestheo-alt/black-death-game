import { describe, expect, it } from 'vitest';
import { aimAt, along, hopHeight, hopTime, landing, pointed } from '../src/rules/hop';

const room = { minX: -2, maxX: 2, minZ: -2, maxZ: 1 };

describe('hopping', () => {
  it('goes towards the place that was touched', () => {
    const a = aimAt({ x: 0, z: 0 }, { x: 1, z: 0 })!, p = landing({ x: 0, z: 0 }, a, room);
    expect(p.x).toBeCloseTo(1); expect(p.z).toBeCloseTo(0);
    expect(aimAt({ x: 0, z: 0 }, { x: 0, z: -1 })!.dirZ).toBeCloseTo(-1);
  });
  it('ignores a touch on the flea himself, and caps a long hop', () => {
    expect(aimAt({ x: 1, z: 1 }, { x: 1.05, z: 1 })).toBeNull();
    expect(aimAt({ x: 0, z: 0 }, { x: 50, z: 0 })!.power).toBe(1);
  });
  it('picks the place an arrow key points at', () => {
    const list = [{ x: -90, y: 10 }, { x: 5, y: -80 }, { x: 90, y: 0 }];
    expect([pointed(-1, 0, list), pointed(0, -1, list), pointed(1, 0, list), pointed(0, 1, list)]).toEqual([0, 1, 2, -1]);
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
