import type { FxTier } from './Graphics';
import type { Quality } from './settings';

export type Level = Exclude<Quality, 'auto'>;

/** What each level costs: effects tier and the sharpest pixel ratio allowed. */
export const LEVELS: Record<Level, { tier: FxTier; pixelRatio: number }> = {
  low: { tier: 'low', pixelRatio: 1.25 },
  medium: { tier: 'high', pixelRatio: 1.25 },
  high: { tier: 'high', pixelRatio: 1.75 },
};

export interface Device { touch: boolean; ipad: boolean }

export function detectDevice(): Device {
  const ua = navigator.userAgent;
  return {
    touch: matchMedia('(pointer: coarse)').matches,
    ipad: /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1),
  };
}

export function startLevel(q: Quality, d: Device): Level {
  if (q !== 'auto') return q;
  return d.touch && !d.ipad ? 'low' : 'high';
}

/** Automatic mode only: steps down one level when frames stay slow, and never back up mid-game. */
export class Watchdog {
  private frames = 0;
  private time = 0;
  constructor(private readonly slowFrame = 1 / 45) {}

  reset(): void { this.frames = 0; this.time = 0; }

  /** Returns the level to use after this frame. */
  frame(dt: number, level: Level): Level {
    this.frames++;
    if (this.frames <= 40 || dt > 0.25) return level; // shaders compiling, or the tab was hidden
    this.time += dt;
    if (this.frames < 160) return level;
    const slow = this.time / (this.frames - 40) > this.slowFrame;
    this.reset();
    if (!slow) return level;
    return level === 'high' ? 'medium' : 'low';
  }
}
