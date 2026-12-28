import { PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { Graphics } from './Graphics';
import { LEVELS, SHARPNESS, Watchdog, detectDevice, startLevel, type Level } from './quality';
import type { Quality } from './settings';
import { texturesReady } from './surfaces';

/** Renderer, camera, quality level and frame loop. Knows nothing about the game. */
export class Engine {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  /** Speeds up time for the play tests only. */
  pace = 1;
  readonly camera = new PerspectiveCamera(42, 1, 0.05, 170);
  readonly gfx: Graphics;
  level: Level;
  fps = 60;
  private quality: Quality;
  private readonly dog = new Watchdog();
  private readonly onFrame: ((dt: number) => void)[] = [];
  /** Triangles and draw calls in the previous frame. */
  last = { triangles: 0, calls: 0 };
  private then = 0;
  private tick = 0;
  private held = 0;
  private readonly shot = new URLSearchParams(location.search).has('shot');

  constructor(private readonly host: HTMLElement, quality: Quality) {
    this.quality = quality;
    this.level = startLevel(quality, detectDevice());
    this.renderer = new WebGLRenderer({ antialias: new URLSearchParams(location.search).get('fx') === 'off', powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.info.autoReset = false;
    host.append(this.renderer.domElement);
    this.gfx = new Graphics(this.renderer, this.scene, this.camera, { tier: LEVELS[this.level].tier });
    new ResizeObserver(() => this.resize()).observe(host);
    this.resize();
  }

  each(fn: (dt: number) => void): void { this.onFrame.push(fn); }

  start(): void {
    this.renderer.setAnimationLoop((now: number) => {
      const real = this.then ? (now - this.then) / 1000 : 1 / 60;
      this.then = now;
      this.fps += (1 / Math.max(real, 0.001) - this.fps) * 0.05;
      const dt = Math.min(real, 0.05);
      const r = this.renderer.info.render;
      this.last = { triangles: r.triangles, calls: r.calls };
      this.renderer.info.reset();
      for (let i = 0; i < this.pace; i++) for (const fn of this.onFrame) fn(dt);
      // Shadows are redrawn every other frame. Nobody can see the difference, and it halves their cost.
      this.renderer.shadowMap.autoUpdate = false; this.renderer.shadowMap.needsUpdate = this.tick++ % 2 === 0;
      if (this.held) return;
      this.gfx.render(dt);
      if (this.quality === 'auto' && !this.shot) {
        const step = this.dog.step, next = this.dog.frame(real, this.level);
        if (next !== this.level) this.setLevel(next); else if (step !== this.dog.step) this.sharpen();
      }
    });
  }

  /** Stops drawing while something covers the whole picture, such as the film. */
  rest(on: boolean): void { this.held += on ? 1 : -1; if (!on) this.dog.fresh(); }

  /** Gets a new scene ready while the screen is covered, then lets drawing go on. */
  async ready(): Promise<void> {
    this.held++;
    try { await texturesReady(); this.scene.updateMatrixWorld(true); await this.gfx.compile(); } finally { this.held--; }
    if (this.quality === 'auto' && !this.shot) { this.dog.fresh(); this.sharpen(); }
  }

  setQuality(q: Quality): void {
    this.quality = q;
    this.dog.reset();
    this.setLevel(startLevel(q, detectDevice()));
  }

  private setLevel(level: Level): void {
    this.level = level;
    this.gfx.setTier(LEVELS[level].tier);
    this.resize();
  }

  private get ratio(): number { return Math.min(devicePixelRatio, LEVELS[this.level].pixelRatio); }
  private sharpen(): void { this.gfx.setSize(Math.max(1, this.host.clientWidth), Math.max(1, this.host.clientHeight), this.ratio * SHARPNESS[this.dog.step]!); }

  private resize(): void {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    // Tall screens see less to the sides, so widen the view.
    this.camera.fov = w < h ? 58 : 42;
    // The words sit along the bottom, so the picture is moved up a little to clear them.
    this.camera.setViewOffset(w, h, 0, h * (w < h ? 0.11 : 0.07), w, h);
    this.camera.updateProjectionMatrix();
    this.sharpen();
  }
}
