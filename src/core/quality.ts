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

/** How sharp the 3D picture may be, as a share of the level's own sharpness. The words on top always stay sharp. */
export const SHARPNESS = [1, 0.86, 0.74, 0.64] as const;

/** Automatic mode only: keeps the game smooth. A slow device first gets a slightly softer picture, then a lighter level. */
export class Watchdog {
  private frames = 0;
  private time = 0;
  /** Which step of SHARPNESS is in use. */
  step = 0;
  constructor(private readonly slowFrame = 1 / 50) {}

  /** A new scene may be lighter than the last, so it starts one step sharper. */
  fresh(): void { this.clear(); this.step = Math.max(0, this.step - 1); }
  reset(): void { this.clear(); this.step = 0; }
  private clear(): void { this.frames = 0; this.time = 0; }

  /** Returns the level to use after this frame. */
  frame(dt: number, level: Level): Level {
    this.frames++;
    if (this.frames <= 15 || dt > 0.25) return level; // the first frames of a scene, or the tab was hidden
    this.time += dt;
    if (this.frames < 60) return level;
    const slow = this.time / (this.frames - 15) > this.slowFrame;
    this.clear();
    if (!slow) return level;
    if (this.step < SHARPNESS.length - 1) { this.step++; return level; }
    if (level === 'low') return level;
    this.step = 1;
    return level === 'high' ? 'medium' : 'low';
  }
}
