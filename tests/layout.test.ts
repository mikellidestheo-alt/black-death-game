import { describe, expect, it } from 'vitest';
import { costOf, overlap, placeBox, type Keep } from '../src/rules/layout';
import { DODGES, RIDES, hands, safePlace, timeFor } from '../src/rules/scratch';

const area = { x: 14, y: 14, w: 1152, h: 780 }, size = { w: 480, h: 120 };
const face: Keep = { x: 520, y: 260, w: 120, h: 130, cost: 110 }, body: Keep = { x: 480, y: 260, w: 200, h: 460, cost: 45 };
describe('placing words', () => {
  it('leaves the speaker uncovered and stays close', () => {
    const p = placeBox(size, area, [face, body], { x: 580, y: 330 }, 0.07), b = { ...p, ...size };
    expect(overlap(b, face)).toBe(0); expect(overlap(b, body)).toBe(0);
    expect(Math.min(Math.abs(b.x + b.w - 480), Math.abs(b.x - 680), Math.abs(b.y + b.h - 260))).toBeLessThan(60);
  });
  it('always stays on the screen', () => {
    for (const x of [-200, 0, 600, 1400]) { const p = placeBox(size, area, [face], { x, y: 900 }, 0.07); expect(p.x).toBeGreaterThanOrEqual(14); expect(p.x + size.w).toBeLessThanOrEqual(1166); expect(p.y + size.h).toBeLessThanOrEqual(794); }
  });
  it('stays put unless somebody ends up behind it', () => {
    const now = { x: 20, y: 300 }, near = { x: 580, y: 330 };
    expect(placeBox(size, area, [face], near, 0.07, now)).toEqual(now);
    const moved = placeBox(size, area, [face, { x: 100, y: 280, w: 120, h: 140, cost: 110 }], near, 0.07, now);
    expect(costOf({ ...moved, ...size }, [{ x: 100, y: 280, w: 120, h: 140, cost: 110 }], near, 0)).toBe(0);
  });
});
describe('the scratching hands', () => {
  it('always leaves one safe place that is not where he stands, with a hand for each other place', () => {
    for (const here of RIDES) for (const before of [null, ...RIDES]) for (const c of [0, 0.3, 0.7, 0.99]) {
      const safe = safePlace(here, before, c); expect(safe).not.toBe(here);
      const h = hands(RIDES.filter((r) => r !== safe)); expect(new Set([h.L, h.R, safe]).size).toBe(3); expect(h.L && h.R).toBeTruthy();
    }
  });
  it('gets quicker, and gives more time after a miss', () => {
    for (let i = 1; i < DODGES; i++) expect(timeFor(i, 0, false)).toBeLessThan(timeFor(i - 1, 0, false));
    expect(timeFor(3, 1, false)).toBeGreaterThan(timeFor(3, 0, false)); expect(timeFor(0, 0, true)).toBeGreaterThan(timeFor(0, 0, false));
  });
});
