/**
 * Post-processing for the whole game (Babylon version of the template's 3d-visual-polish skill).
 * high: 4x MSAA, ambient occlusion (SSAO2), bloom, ACES tone mapping, colour grade, vignette, grain.
 * low:  4x MSAA, tone mapping, colour grade, vignette (no AO, no bloom, no grain).
 * off:  nothing (the original look).
 * `?fx=off|low|high` in the URL wins. Otherwise phones and Android tablets get low; iPad and PC get high,
 * and high steps down to low if the first seconds are slow.
 */
import {
  ColorCurves,
  Color4,
  DefaultRenderingPipeline,
  ImageProcessingConfiguration,
  SSAO2RenderingPipeline,
  type Camera,
  type Scene,
} from '@babylonjs/core';

export type FxTier = 'off' | 'low' | 'high';

export function detectTier(): { tier: FxTier; locked: boolean } {
  const param = new URLSearchParams(location.search).get('fx');
  if (param === 'off' || param === 'low' || param === 'high') return { tier: param, locked: true };
  const touch = window.matchMedia('(pointer: coarse)').matches;
  // iPadOS Safari reports itself as a Mac with touch points; current iPads take the full set.
  const ipad = /iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return { tier: touch && !ipad ? 'low' : 'high', locked: false };
}

interface Grade {
  exposure: number;
  bloom: number;
  /** Hue (degrees) and saturation of the tint pushed into shadows / highlights. */
  shadowHue: number;
  highlightHue: number;
  tintSat: number;
}

/** Candle-lit night needs a lift; daylight stays close to neutral; dusk is warm. Keyed by hour like Atmosphere. */
const GRADES: { hour: number; g: Grade }[] = [
  { hour: 0, g: { exposure: 1.65, bloom: 0.3, shadowHue: 225, highlightHue: 35, tintSat: 15 } },
  { hour: 5, g: { exposure: 1.6, bloom: 0.28, shadowHue: 225, highlightHue: 35, tintSat: 14 } },
  { hour: 7, g: { exposure: 1.3, bloom: 0.2, shadowHue: 220, highlightHue: 38, tintSat: 14 } },
  { hour: 10, g: { exposure: 1.05, bloom: 0.14, shadowHue: 215, highlightHue: 42, tintSat: 12 } },
  { hour: 15, g: { exposure: 1.05, bloom: 0.14, shadowHue: 215, highlightHue: 42, tintSat: 12 } },
  { hour: 18, g: { exposure: 1.35, bloom: 0.2, shadowHue: 230, highlightHue: 28, tintSat: 14 } },
  { hour: 20, g: { exposure: 1.6, bloom: 0.28, shadowHue: 225, highlightHue: 32, tintSat: 15 } },
  { hour: 24, g: { exposure: 1.65, bloom: 0.3, shadowHue: 225, highlightHue: 35, tintSat: 15 } },
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function gradeForHour(hour: number): Grade {
  let i = 0;
  while (i < GRADES.length - 2 && GRADES[i + 1]!.hour <= hour) i++;
  const a = GRADES[i]!;
  const b = GRADES[i + 1]!;
  const t = (hour - a.hour) / Math.max(0.0001, b.hour - a.hour);
  return {
    exposure: lerp(a.g.exposure, b.g.exposure, t),
    bloom: lerp(a.g.bloom, b.g.bloom, t),
    shadowHue: lerp(a.g.shadowHue, b.g.shadowHue, t),
    highlightHue: lerp(a.g.highlightHue, b.g.highlightHue, t),
    tintSat: lerp(a.g.tintSat, b.g.tintSat, t),
  };
}

export class Graphics {
  tier: FxTier;
  private readonly locked: boolean;
  private pipeline: DefaultRenderingPipeline | null = null;
  private ssao: SSAO2RenderingPipeline | null = null;
  private hour = 2;
  private frames = 0;
  private slow = 0;

  constructor(
    private readonly scene: Scene,
    private readonly camera: Camera,
  ) {
    const d = detectTier();
    this.tier = d.tier;
    this.locked = d.locked;
    this.build();
  }

  /** Called every frame with the frame time in seconds: steps high down to low if the first seconds are slow. */
  update(dt: number): void {
    if (this.locked || this.tier !== 'high') return;
    this.frames++;
    if (this.frames > 60 && this.frames <= 240) this.slow += dt;
    if (this.frames === 240 && this.slow / 180 > 1 / 36) this.setTier('low');
  }

  setTier(tier: FxTier): void {
    if (tier === this.tier) return;
    this.tier = tier;
    this.build();
  }

  setHour(hour: number): void {
    this.hour = hour;
    this.applyGrade();
  }

  private build(): void {
    this.ssao?.dispose();
    this.pipeline?.dispose();
    this.ssao = this.pipeline = null;
    if (this.tier === 'off') return;
    const high = this.tier === 'high';

    const p = new DefaultRenderingPipeline('fx', true, this.scene, [this.camera]);
    p.samples = 4;
    p.fxaaEnabled = false;
    p.bloomEnabled = high;
    p.bloomThreshold = 0.88;
    p.bloomKernel = 48;
    p.bloomScale = 0.5;
    p.grainEnabled = high;
    p.grain.intensity = 4;
    p.grain.animated = true;
    p.imageProcessingEnabled = true;
    const ip = p.imageProcessing;
    ip.toneMappingEnabled = true;
    ip.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
    ip.vignetteEnabled = true;
    ip.vignetteWeight = 1.6;
    ip.vignetteStretch = 0.5;
    ip.vignetteColor = new Color4(0, 0, 0, 0);
    ip.colorCurvesEnabled = true;
    ip.colorCurves = new ColorCurves();
    this.pipeline = p;

    if (high) {
      const s = new SSAO2RenderingPipeline('ao', this.scene, { ssaoRatio: 0.5, blurRatio: 1 }, [this.camera]);
      s.radius = 1.6;
      s.totalStrength = 0.55;
      s.base = 0.45;
      s.samples = 10;
      s.maxZ = 40;
      s.minZAspect = 0.2;
      s.expensiveBlur = false;
      this.ssao = s;
    }
    this.applyGrade();
  }

  private applyGrade(): void {
    const p = this.pipeline;
    if (!p) return;
    const g = gradeForHour(this.hour);
    p.imageProcessing.exposure = g.exposure;
    p.bloomWeight = g.bloom;
    const c = p.imageProcessing.colorCurves;
    if (c) {
      c.shadowsHue = g.shadowHue;
      c.shadowsSaturation = g.tintSat;
      c.highlightsHue = g.highlightHue;
      c.highlightsSaturation = g.tintSat;
      c.globalSaturation = 8;
    }
  }

  dispose(): void {
    this.ssao?.dispose();
    this.pipeline?.dispose();
    this.ssao = this.pipeline = null;
  }
}
