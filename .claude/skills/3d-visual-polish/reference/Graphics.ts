import {
  ACESFilmicToneMapping,
  Box3,
  DirectionalLight,
  HalfFloatType,
  InstancedMesh,
  Material,
  Mesh,
  MeshBasicMaterial,
  NoToneMapping,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  PointLight,
  Scene,
  Sphere,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  type Color,
  type ToneMapping,
  type WebGLRenderer,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

/**
 * off  = the original renderer, untouched (?fx=off).
 * low  = tone mapping, MSAA, colour grade, and (if shadows are managed here) sun shadows. Phones by default.
 * high = low plus ambient occlusion, bloom and a shadow from the main lamp. Desktop and iPad by default.
 */
export type FxTier = 'off' | 'low' | 'high';

export interface GraphicsOptions {
  /** Starting tier. Ignored when the URL has ?fx=. Defaults to a device guess (see detectTier). */
  tier?: FxTier;
  /** true (default): this module turns on and fits shadows in prepareScene. false: the game already manages its own shadows. */
  shadows?: boolean;
  /** true (default): when no ?fx= is given, step down from high to low if the first 150 frames are slow. false if the game has its own quality watchdog. */
  governor?: boolean;
  /**
   * ACESFilmicToneMapping (default) gives deep, moody contrast but drains saturation: right for dark, atmospheric
   * scenes. NeutralToneMapping keeps colours true: use it for bright, colourful, child-friendly palettes.
   */
  toneMapping?: ToneMapping;
}

/** A look: exposure plus a cool-shadow / warm-highlight split tone, vignette and bloom strength. */
export interface Mood {
  exposure: number;
  shadowTint: [number, number, number];
  highlightTint: [number, number, number];
  vignette: number;
  bloom: number;
}

/**
 * Starting presets. The first four were tuned by screenshot on Victorian Life (flat-shaded Lambert scenes lit by
 * ambient + sun + point lamps). The others are starting points. Always re-tune per game by looking at screenshots,
 * and add your own presets (one per level or room is normal).
 */
export const MOODS = {
  nightInterior: { exposure: 1.9, shadowTint: [0.9, 0.96, 1.12], highlightTint: [1.1, 1.0, 0.86], vignette: 0.34, bloom: 0.32 },
  daylightInterior: { exposure: 1.85, shadowTint: [0.95, 0.98, 1.05], highlightTint: [1.05, 1.02, 0.95], vignette: 0.2, bloom: 0.2 },
  smokyAmber: { exposure: 2.5, shadowTint: [0.96, 0.96, 1.02], highlightTint: [1.12, 1.02, 0.84], vignette: 0.3, bloom: 0.22 },
  coldStone: { exposure: 2.2, shadowTint: [0.92, 0.98, 1.1], highlightTint: [1.03, 1.02, 0.95], vignette: 0.3, bloom: 0.16 },
  outdoorDay: { exposure: 1.2, shadowTint: [0.95, 0.98, 1.06], highlightTint: [1.05, 1.02, 0.96], vignette: 0.18, bloom: 0.2 },
  neutral: { exposure: 1.0, shadowTint: [1, 1, 1], highlightTint: [1, 1, 1], vignette: 0.15, bloom: 0.15 },
} satisfies Record<string, Mood>;
export type MoodName = keyof typeof MOODS;

const GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uShadowTint: { value: new Vector3(1, 1, 1) },
    uHighlightTint: { value: new Vector3(1, 1, 1) },
    uVignette: { value: 0.4 },
    uGrain: { value: 0.01 },
    uTime: { value: 0 },
    uAspect: { value: 1 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    uniform float uVignette;
    uniform float uGrain;
    uniform float uTime;
    uniform float uAspect;
    varying vec2 vUv;

    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));

      // Split tone: cool the shadows, warm the highlights.
      c.rgb *= mix(uShadowTint, uHighlightTint, smoothstep(0.02, 0.7, l));

      // Soft vignette that keeps the centre of the screen clear.
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
      float v = smoothstep(0.95, 0.2, length(p));
      c.rgb *= mix(1.0 - uVignette, 1.0, v);

      // Fine grain: hides banding in the dark scenes and softens the clean CG look.
      float g = fract(sin(dot(vUv * 1000.0 + fract(uTime) * 91.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      c.rgb += g * uGrain * (0.6 + 0.4 * (1.0 - clamp(l, 0.0, 1.0)));

      gl_FragColor = c;
    }
  `,
};

/** ?fx=off|low|high wins; otherwise the tier passed in options; otherwise a device guess (phones low, iPad and desktop high). */
export function detectTier(fallback?: FxTier): { tier: FxTier; locked: boolean } {
  const param = new URLSearchParams(location.search).get('fx');
  if (param === 'off' || param === 'low' || param === 'high') return { tier: param, locked: true };
  if (fallback) return { tier: fallback, locked: false };
  const touch = window.matchMedia('(pointer: coarse)').matches;
  // iPadOS Safari reports itself as a Mac with touch points; current iPads can take the full set.
  const ipad = /iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return { tier: touch && !ipad ? 'low' : 'high', locked: false };
}

/** Big shell pieces (walls, ceilings, floors) must not cast shadows, or the sun cannot get indoors. */
const SHELL_SIZE = 5.5;
const box = new Box3();
const size = new Vector3();

function castsShadow(mesh: Mesh): boolean {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const m of mats as Material[]) {
    if (m instanceof MeshBasicMaterial) return false; // lamps, glass, sky
    if (m.transparent || m.alphaTest > 0 || m.side === 2 /* DoubleSide: walls */) return false;
  }
  const geom = mesh.geometry;
  if (!geom.boundingBox) geom.computeBoundingBox();
  box.copy(geom.boundingBox!);
  if (!(mesh instanceof InstancedMesh)) box.applyMatrix4(mesh.matrixWorld);
  box.getSize(size);
  return Math.max(size.x, size.y, size.z) < SHELL_SIZE;
}

function receivesShadow(mesh: Mesh): boolean {
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  return !(mats as Material[]).some((m) => m instanceof MeshBasicMaterial || m.transparent);
}

type Cam = PerspectiveCamera | OrthographicCamera;

export class Graphics {
  tier: FxTier;
  private readonly locked: boolean;
  private readonly manageShadows: boolean;
  private readonly governor: boolean;
  private readonly toneMapping: ToneMapping;
  private composer: EffectComposer | null = null;
  private renderPass: RenderPass | null = null;
  private bloom: UnrealBloomPass | null = null;
  private ao: GTAOPass | null = null;
  private grade: ShaderPass | null = null;
  private frames = 0;
  private slowTime = 0;
  private time = 0;
  private pointShadowLight: PointLight | null = null;
  private size = { w: 1, h: 1, pr: 1 };
  private exposure = 1;
  private mood: Mood = MOODS.neutral;

  constructor(
    private readonly renderer: WebGLRenderer,
    private readonly scene: Scene,
    private readonly camera: Cam,
    options: GraphicsOptions = {},
  ) {
    const d = detectTier(options.tier);
    this.tier = d.tier;
    this.locked = d.locked;
    this.manageShadows = options.shadows ?? true;
    this.governor = options.governor ?? true;
    this.toneMapping = options.toneMapping ?? ACESFilmicToneMapping;
    this.build();
  }

  /** Changes tier at run time (for example from a quality setting). Ignored when the URL forces ?fx=. */
  setTier(tier: FxTier): void {
    if (this.locked || tier === this.tier) return;
    this.tier = tier;
    this.build();
    this.setMood(this.mood);
  }

  private build(): void {
    const r = this.renderer;
    this.composer?.dispose();
    this.composer = this.renderPass = this.bloom = this.ao = this.grade = null;
    if (this.tier === 'off') {
      r.toneMapping = NoToneMapping;
      return;
    }
    r.toneMapping = this.toneMapping;
    r.toneMappingExposure = this.exposure;
    if (this.manageShadows) {
      r.shadowMap.enabled = true;
      r.shadowMap.type = PCFShadowMap;
    }

    // Render to a multisampled half-float target (replaces the old antialias: false).
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
    const composer = new EffectComposer(r, target);
    this.renderPass = new RenderPass(this.scene, this.camera);
    composer.addPass(this.renderPass);
    if (this.tier === 'high') {
      // Contact darkening where walls meet floors and under furniture: the big win for flat-shaded boxes.
      this.ao = new GTAOPass(this.scene, this.camera, 1, 1);
      this.ao.updateGtaoMaterial({ radius: 0.5, distanceExponent: 1.6, thickness: 1.0, scale: 0.9, samples: 12 });
      composer.addPass(this.ao);
      this.bloom = new UnrealBloomPass(new Vector2(1, 1), 0.2, 0.4, 0.88);
      composer.addPass(this.bloom);
    }
    this.grade = new ShaderPass(GRADE_SHADER);
    composer.addPass(this.grade);
    composer.addPass(new OutputPass());
    this.composer = composer;
    composer.setPixelRatio(this.size.pr);
    composer.setSize(this.size.w, this.size.h);
    this.grade.uniforms['uAspect']!.value = this.size.w / this.size.h;
    this.frames = 0;
    this.slowTime = 0;
  }

  setSize(w: number, h: number, pixelRatio: number): void {
    this.size = { w, h, pr: pixelRatio };
    if (!this.composer) return;
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(w, h);
    if (this.grade) this.grade.uniforms['uAspect']!.value = w / h;
  }

  /** Sets the look (a preset name or your own Mood) and dims unlit textured surfaces in `scene` to match. */
  setMood(mood: MoodName | Mood, scene: Scene = this.scene): void {
    const m = typeof mood === 'string' ? MOODS[mood] : mood;
    this.mood = m;
    this.exposure = m.exposure;
    if (this.tier === 'off' || !this.grade) return;
    this.renderer.toneMappingExposure = m.exposure;
    this.compensateUnlit(m.exposure, scene);
    const u = this.grade.uniforms;
    (u['uShadowTint']!.value as Vector3).fromArray(m.shadowTint);
    (u['uHighlightTint']!.value as Vector3).fromArray(m.highlightTint);
    u['uVignette']!.value = m.vignette;
    if (this.bloom) this.bloom.strength = m.bloom;
  }

  /**
   * Unlit textured surfaces (signs, plaques, clocks, portraits) ignore the scene lights, so a higher exposure
   * would blow them out and bloom would wash the words. Scale them back so text stays readable.
   */
  private compensateUnlit(exposure: number, scene: Scene): void {
    const f = Math.min(1, Math.max(0.5, 1.5 / exposure));
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats as Material[]) {
        if (!(m instanceof MeshBasicMaterial) || !m.map || m.transparent) continue;
        const base = (m.userData['baseColor'] ??= m.color.clone()) as Color;
        m.color.copy(base).multiplyScalar(f);
      }
    });
  }

  /** Call after a level has loaded and its lights exist: turns on shadows for props and fits the sun's shadow camera. */
  prepareScene(scene: Scene): void {
    if (this.tier === 'off' || !this.manageShadows) return;
    scene.updateMatrixWorld(true);

    const bounds = new Box3();
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.castShadow = castsShadow(o);
      o.receiveShadow = receivesShadow(o);
      if (o.castShadow || o.receiveShadow) {
        o.geometry.boundingBox ?? o.geometry.computeBoundingBox();
        const b = o.geometry.boundingBox!.clone();
        if (!(o instanceof InstancedMesh)) b.applyMatrix4(o.matrixWorld);
        bounds.union(b);
      }
    });

    const sphere = bounds.getBoundingSphere(new Sphere());
    const radius = Math.min(Math.max(sphere.radius, 6), 40);
    const mapSize = this.tier === 'high' ? 2048 : 1024;

    const strong: PointLight[] = [];
    scene.traverse((o) => {
      if (o instanceof DirectionalLight) {
        const dir = o.position.clone().normalize();
        o.castShadow = true;
        o.shadow.mapSize.set(mapSize, mapSize);
        const cam = o.shadow.camera;
        cam.left = -radius; cam.right = radius; cam.top = radius; cam.bottom = -radius;
        cam.near = 0.5; cam.far = radius * 3;
        cam.updateProjectionMatrix();
        o.target.position.copy(sphere.center);
        o.position.copy(sphere.center).addScaledVector(dir, radius * 1.4);
        o.target.updateMatrixWorld();
        o.shadow.bias = -0.0006;
        o.shadow.normalBias = 0.04;
        o.shadow.radius = 2.5;
        if (!o.target.parent) scene.add(o.target);
      } else if (o instanceof PointLight && o.intensity > 5) {
        strong.push(o);
      }
    });

    // One point-light shadow is affordable on desktop when a single lamp lights the room.
    this.pointShadowLight = null;
    if (this.tier === 'high' && strong.length === 1) {
      const lamp = strong[0]!;
      lamp.castShadow = true;
      lamp.shadow.mapSize.set(1024, 1024);
      lamp.shadow.bias = -0.002;
      lamp.shadow.normalBias = 0.03;
      lamp.shadow.camera.near = 0.2;
      lamp.shadow.camera.far = 14;
      this.pointShadowLight = lamp;
    }
    this.frames = 0;
    this.slowTime = 0;
  }

  /** Draws a frame. Pass a different scene or camera when the game switches between rooms. */
  render(dt: number, scene: Scene = this.scene, camera: Cam = this.camera): void {
    const r = this.renderer;
    if (!this.composer || !this.renderPass || !this.grade) {
      r.clear();
      r.render(scene, camera);
      return;
    }
    this.renderPass.scene = scene;
    this.renderPass.camera = camera;
    if (this.ao) { this.ao.scene = scene; this.ao.camera = camera; }
    this.time += dt;
    this.grade.uniforms['uTime']!.value = this.time;
    this.composer.render(dt);
    this.govern(dt);
  }

  /** On a slow device (and no explicit ?fx=), step down from high to low once. */
  private govern(dt: number): void {
    if (this.locked || !this.governor || this.tier !== 'high') return;
    this.frames++;
    if (this.frames <= 30) return; // let shaders compile first
    this.slowTime += dt;
    if (this.frames < 150) return;
    const avg = this.slowTime / (this.frames - 30);
    if (avg > 1 / 38) {
      if (this.pointShadowLight) this.pointShadowLight.castShadow = false;
      this.setTier('low');
    }
    this.frames = -1e9; // judged once per level
  }

  dispose(): void {
    this.composer?.dispose();
    this.composer = null;
    this.renderer.toneMapping = NoToneMapping;
  }
}
