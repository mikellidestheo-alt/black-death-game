import { describe, expect, it } from 'vitest';
import { Watchdog, startLevel } from '../src/core/quality';
import { defaults, parseSettings } from '../src/core/settings';

describe('settings', () => {
  it('uses the defaults when nothing or rubbish is saved', () => {
    const d = defaults();
    expect(parseSettings(null, d)).toEqual(d);
    expect(parseSettings('not json', d)).toEqual(d);
    expect(parseSettings('null', d)).toEqual(d);
    expect(parseSettings('{"music":"yes","graphics":"ultra"}', d)).toEqual(d);
  });
  it('keeps good values', () => {
    const s = parseSettings('{"music":false,"graphics":"low","lessGross":true}', defaults());
    expect(s).toMatchObject({ music: false, graphics: 'low', lessGross: true, sounds: true });
  });
  it('follows the device setting for reduced motion', () => {
    expect(defaults(true).reducedMotion).toBe(true);
  });
});

describe('quality', () => {
  it('starts iPads and computers high, phones low', () => {
    expect(startLevel('auto', { touch: true, ipad: true })).toBe('high');
    expect(startLevel('auto', { touch: false, ipad: false })).toBe('high');
    expect(startLevel('auto', { touch: true, ipad: false })).toBe('low');
    expect(startLevel('medium', { touch: true, ipad: false })).toBe('medium');
  });
  it('softens the picture first, then steps down a level, and stays put when fast', () => {
    const run = (dt: number, level: 'high' | 'medium' | 'low') => {
      const d = new Watchdog();
      let l: 'high' | 'medium' | 'low' = level;
      for (let i = 0; i < 260; i++) l = d.frame(dt, l);
      return l;
    };
    const d = new Watchdog(); let l: 'high' | 'medium' | 'low' = 'high';
    for (let i = 0; i < 65; i++) l = d.frame(1 / 20, l);
    expect([l, d.step]).toEqual(['high', 1]);
    expect(run(1 / 20, 'high')).toBe('medium');
    expect(run(1 / 20, 'medium')).toBe('low');
    expect(run(1 / 60, 'high')).toBe('high');
  });
});
