import type { WebGLRenderer } from 'three';
import { Rigged } from './Rigged';

export type BeastName = 'rat' | 'chicken' | 'toad' | 'toad-dried' | 'dog';
const SIZE: Record<BeastName, { unit: number; foot: [number, number] }> = {
  rat: { unit: 0.15, foot: [0.5, 1] }, chicken: { unit: 0.1, foot: [0.5, 0.6] }, toad: { unit: 0.07, foot: [0.35, 0.35] }, 'toad-dried': { unit: 0.07, foot: [0.3, 0.3] }, dog: { unit: 0.165, foot: [0.7, 0.8] },
};

/** An animal. mood changes what it does; nothing here ever hurts one. */
export class Beast extends Rigged {
  mood: 'idle' | 'sleep' | 'scratch' | 'happy' | 'cross' = 'idle';
  private blinkIn = 2;
  static async load(name: BeastName, renderer: WebGLRenderer): Promise<Beast> { return new Beast(name, await Rigged.fetch(name, renderer)); }
  private constructor(readonly name: BeastName, g: Awaited<ReturnType<typeof Rigged.fetch>>) { super(g, SIZE[name].unit, SIZE[name].foot); }

  override update(dt: number): void {
    const t = this.t, m = this.mood;
    this.blinkIn -= dt;
    if (this.blinkIn < 0) this.blinkIn = 1.5 + Math.random() * 4;
    const lid = m === 'sleep' ? 62 : this.blinkIn < 0.14 ? 60 : 0;
    this.nudge('lidL', lid); this.nudge('lidR', lid);
    const slow = Math.sin(t * (m === 'sleep' ? 1.5 : 2.6));
    if (this.name === 'rat') {
      this.nudge('body', slow * 0.8); this.nudge('tail1', 0, Math.sin(t * 0.9) * 8); this.nudge('tail2', 0, Math.sin(t * 0.9 - 0.8) * 14); this.nudge('tail3', 0, Math.sin(t * 0.9 - 1.6) * 20);
      if (m === 'sleep') { this.nudge('head', 12 + slow * 1.5, 14); this.nudge('earL', 0, 0, 10); }
      else { this.nudge('head', Math.sin(t * 7) * 2, Math.sin(t * 0.8) * 16); this.nudge('jaw', Math.max(0, Math.sin(t * 13)) * 5); this.nudge('earL', Math.sin(t * 2.2) * 8); }
    } else if (this.name === 'chicken') {
      const peck = Math.sin(t * 0.7) > 0.7 ? Math.max(0, Math.sin(t * 8)) : 0;
      this.nudge('neck', peck * 34 + Math.sin(t * 2) * 3, Math.round(Math.sin(t * 0.9) * 1.6) * 16); this.nudge('head', peck * 24, Math.round(Math.sin(t * 1.3) * 1.6) * 14);
      const flap = m === 'cross' ? Math.sin(t * 26) * 30 - 26 : Math.sin(t * 0.5) > 0.96 ? Math.sin(t * 26) * 24 - 20 : 0;
      this.nudge('wingL', 0, 0, -flap); this.nudge('wingR', 0, 0, flap); this.nudge('jaw', m === 'cross' ? Math.max(0, Math.sin(t * 9)) * 22 : 0);
    } else if (this.name === 'dog') {
      const wag = m === 'happy' ? Math.sin(t * 13) * 26 : Math.sin(t * 2) * 6;
      this.nudge('tail', 0, wag); this.nudge('body', slow * 1.2);
      if (m === 'scratch') { this.nudge('hindL', -58 + Math.sin(t * 26) * 14, 0, 26); this.nudge('head', 10, 26, 24 + Math.sin(t * 26) * 3); this.nudge('jaw', 12); }
      else { this.nudge('head', m === 'happy' ? -10 : 0, Math.sin(t * 0.9) * 14, m === 'happy' ? Math.sin(t * 2) * 8 : 0); this.nudge('jaw', m === 'happy' ? 14 + Math.sin(t * 9) * 5 : 0); }
      this.nudge('earL', Math.sin(t * 1.7) * 5); this.nudge('earR', Math.sin(t * 1.9) * 5);
    } else if (this.name === 'toad') { this.nudge('jaw', Math.sin(t * 7) * 3 + 2); this.nudge('body', slow * 1.2); }
    super.update(dt);
  }
}
