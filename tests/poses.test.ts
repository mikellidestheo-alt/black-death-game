import { describe, expect, it } from 'vitest';
import hands from '../src/scene/hands.json';
import { PEOPLE, POSES, TOGETHER } from '../src/scene/Actor';

describe('resting hands', () => {
  it('every person has their own, for both arms', () => {
    for (const n of PEOPLE) expect(Object.keys((hands as Record<string, object>)[n] ?? {}).sort(), n).toEqual(['handL', 'handR', 'lowerL', 'lowerR', 'upperL', 'upperR']);
  });
  it('nobody holds an arm out while standing or talking', () => {
    for (const p of ['stand', 'talk'] as const) for (const b of ['upperL', 'upperR', 'lowerL', 'lowerR'] as const) expect(Math.abs(POSES[p][b][0]), `${p} ${b}`).toBeLessThan(30);
    expect(TOGETHER).toContain('pray');
  });
});
