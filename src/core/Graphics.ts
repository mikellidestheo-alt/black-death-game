import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  Box3,
  DepthTexture,
  DirectionalLight,
  Fog,
  HalfFloatType,
  InstancedMesh,
  Material,
  Mesh,
  MeshBasicMaterial,
  NoBlending,
  NoToneMapping,
  OrthographicCamera,
  PCFShadowMap,
  PerspectiveCamera,
  PointLight,
  Scene,
  ShaderMaterial,
  Sphere,
  UnsignedIntType,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  type Color,
  type IUniform,
  type WebGLRenderer,
} from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

/**
 * off  = the original renderer, untouched (?fx=off).
 * low  = tone mapping, MSAA, bloom, colour grade, and (if shadows are managed here) sun shadows. Phones by default.
 * high = low plus ambient occlusion and a shadow from the main lamp. Desktop and iPad by default.
 *
 * The scene is drawn once. Contact shadows are worked out afterwards from its depth, at half size, and everything is
 * joined in one last pass. (The usual Three.js passes drew the whole scene twice and were most of the cost of a frame.)
 */
export type FxTier = 'off' | 'low' | 'high';

export interface GraphicsOptions {
  /** Starting tier. Ignored when the URL has ?fx=. Defaults to a device guess (see detectTier). */
  tier?: FxTier;
  /** true (default): this module turns on and fits shadows in prepareScene. false: the game already manages its own shadows. */
  shadows?: boolean;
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

const VERTEX = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }';
const pass = (uniforms: Record<string, IUniform>, fragmentShader: string, add = false): ShaderMaterial =>
  new ShaderMaterial({ uniforms, vertexShader: VERTEX, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false, blending: add ? AdditiveBlending : NoBlending });

/** Contact shadows from depth alone (after McGuire's Scalable Ambient Obscurance). Red is light, green and blue are distance. */
const AO = `
  uniform sampler2D tDepth; uniform vec4 uProj; uniform vec2 uNearFar; uniform vec2 uTexel; uniform float uRadius; varying vec2 vUv;
  float viewZ(vec2 uv){ float d = texture2D(tDepth, uv).r; return uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x)); }
  vec3 at(vec2 uv){ float z = viewZ(uv); return vec3((uv * 2.0 - 1.0 + uProj.zw) * z / uProj.xy, -z); }
  void main(){
    vec3 p = at(vUv); float z = -p.z;
    float far = clamp(z / 60.0, 0.0, 1.0); vec2 packed = vec2(floor(far * 255.0) / 255.0, fract(far * 255.0));
    if (z > 45.0) { gl_FragColor = vec4(1.0, packed, 1.0); return; }
    vec3 l = at(vUv - vec2(uTexel.x, 0.0)), r = at(vUv + vec2(uTexel.x, 0.0)), d = at(vUv - vec2(0.0, uTexel.y)), u = at(vUv + vec2(0.0, uTexel.y));
    vec3 dx = abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p, dy = abs(d.z - p.z) < abs(u.z - p.z) ? p - d : u - p;
    vec3 n = normalize(cross(dx, dy));
    float size = min(uRadius * uProj.y * 0.5 / z, 0.16), aspect = uTexel.x / uTexel.y, sum = 0.0;
    vec2 cell = mod(gl_FragCoord.xy, 4.0); float turn = (floor(cell.x) * 4.0 + floor(cell.y)) * 0.6180339 * 6.2831853;
    for (int i = 0; i < 9; i++) {
      float k = (float(i) + 0.5) / 9.0, a = turn + k * 6.2831853 * 5.0;
      vec3 v = at(vUv + vec2(cos(a) * aspect, sin(a)) * size * k) - p; float vv = dot(v, v), f = max(1.0 - vv / (uRadius * uRadius), 0.0);
      sum += f * f * f * max((dot(v, n) - 0.004 - z * 0.0022) / (0.004 + vv), 0.0);
    }
    gl_FragColor = vec4(clamp(1.0 - sum * uRadius * 0.23, 0.0, 1.0), packed, 1.0);
  }`;
/** Smooths the 4 x 4 grain away without smearing across edges. */
const AO_BLUR = `
  uniform sampler2D tMap; uniform vec2 uTexel; varying vec2 vUv;
  void main(){ vec4 c = texture2D(tMap, vUv); float z = c.g + c.b / 255.0, sum = 0.0, w = 0.0;
    for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) { vec4 s = texture2D(tMap, vUv + (vec2(x, y) + 0.5) * uTexel);
      float k = max(0.0, 1.0 - abs(s.g + s.b / 255.0 - z) / (z * 0.04 + 0.0012)) + 0.001; sum += s.r * k; w += k; }
    gl_FragColor = vec4(sum / w, c.g, c.b, 1.0); }`;
const DOWN = `
  uniform sampler2D tMap; uniform vec2 uTexel; uniform float uFirst; varying vec2 vUv;
  vec3 t(vec2 o){ return min(texture2D(tMap, vUv + o * uTexel).rgb, vec3(12.0)); }
  void main(){ vec3 c = t(vec2(0.0)) * 0.25 + (t(vec2(-1.0)) + t(vec2(1.0)) + t(vec2(-1.0, 1.0)) + t(vec2(1.0, -1.0))) * 0.1875;
    if (uFirst > 0.0) c *= smoothstep(0.82, 1.15, dot(c, vec3(0.2126, 0.7152, 0.0722)));
    gl_FragColor = vec4(c, 1.0); }`;
const UP = `
  uniform sampler2D tMap; uniform vec2 uTexel; varying vec2 vUv;
  void main(){ vec3 c = vec3(0.0); for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) c += texture2D(tMap, vUv + vec2(x, y) * uTexel).rgb * (x == 0 ? 2.0 : 1.0) * (y == 0 ? 2.0 : 1.0);
    gl_FragColor = vec4(c / 16.0, 1.0); }`;
/** The last pass: contact shadows, glow, colour grade, tone mapping, vignette and grain together. */
const FINISH = `
  uniform sampler2D tMap; uniform sampler2D tAo; uniform sampler2D tBloom; uniform float uAo; uniform float uBloom; uniform vec2 uFog; uniform float uExposure;
  uniform vec3 uShadowTint; uniform vec3 uHighlightTint; uniform float uVignette; uniform float uGrain; uniform float uTime; uniform float uAspect; varying vec2 vUv;
  vec3 aces(vec3 c){ c *= uExposure / 0.6;
    c = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777) * c;
    c = (c * (c + 0.0245786) - 0.000090537) / (c * (0.983729 * c + 0.4329510) + 0.238081);
    return clamp(mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602) * c, 0.0, 1.0); }
  void main(){
    vec3 c = texture2D(tMap, vUv).rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    if (uAo > 0.0) { vec4 a = texture2D(tAo, vUv); float z = (a.g + a.b / 255.0) * 60.0;
      float ao = mix(a.r, 1.0, max(smoothstep(uFog.x, uFog.y * 0.7, z), smoothstep(0.7, 1.6, l))); c *= mix(vec3(1.0), mix(vec3(ao * ao, ao, ao), vec3(ao), 0.72), uAo); }
    c += texture2D(tBloom, vUv).rgb * uBloom;
    l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c *= mix(uShadowTint, uHighlightTint, smoothstep(0.02, 0.7, l));
    c *= mix(1.0 - uVignette, 1.0, smoothstep(0.95, 0.2, length((vUv - 0.5) * vec2(uAspect, 1.0))));
    float g = fract(sin(dot(vUv * 1000.0 + fract(uTime) * 91.0, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    c = aces(max(c, 0.0));
    c = mix(c * 12.92, 1.055 * pow(c, vec3(0.41666)) - 0.055, step(0.0031308, c));
    gl_FragColor = vec4(c + g * uGrain, 1.0); }`;

/** Everything the finishing passes need, made once for each quality tier. */
class Pipeline {
  readonly scene: WebGLRenderTarget;
  private readonly ao: [WebGLRenderTarget, WebGLRenderTarget] | null;
  private readonly glow: WebGLRenderTarget[];
  private readonly quad = new FullScreenQuad();
  private readonly aoPass = pass({ tDepth: { value: null }, uProj: { value: new Vector4() }, uNearFar: { value: new Vector2() }, uTexel: { value: new Vector2() }, uRadius: { value: 0.42 } }, AO);
  private readonly blurPass = pass({ tMap: { value: null }, uTexel: { value: new Vector2() } }, AO_BLUR);
  private readonly downPass = pass({ tMap: { value: null }, uTexel: { value: new Vector2() }, uFirst: { value: 0 } }, DOWN);
  private readonly upPass = pass({ tMap: { value: null }, uTexel: { value: new Vector2() } }, UP, true);
  readonly look = {
    tMap: { value: null as unknown }, tAo: { value: null as unknown }, tBloom: { value: null as unknown }, uAo: { value: 0 }, uBloom: { value: 0.2 }, uFog: { value: new Vector2(20, 90) }, uExposure: { value: 1 },
    uShadowTint: { value: new Vector3(1, 1, 1) }, uHighlightTint: { value: new Vector3(1, 1, 1) }, uVignette: { value: 0.3 }, uGrain: { value: 0.016 }, uTime: { value: 0 }, uAspect: { value: 1 },
  };
  private readonly finish = pass(this.look, FINISH);

  constructor(high: boolean) {
    this.scene = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
    if (high) this.scene.depthTexture = new DepthTexture(1, 1, UnsignedIntType);
    const flat = (): WebGLRenderTarget => new WebGLRenderTarget(1, 1, { depthBuffer: false });
    this.ao = high ? [flat(), flat()] : null;
    this.glow = Array.from({ length: high ? 5 : 4 }, () => new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false }));
    this.look.uAo.value = high ? 1 : 0;
  }
  setSize(w: number, h: number): void {
    const part = (n: number): [number, number] => [Math.max(1, Math.round(w / n)), Math.max(1, Math.round(h / n))];
    this.scene.setSize(...part(1));
    this.ao?.forEach((t) => t.setSize(...part(2)));
    this.glow.forEach((t, i) => t.setSize(...part(2 ** (i + 2))));
    this.look.uAspect.value = w / h;
  }
  private draw(r: WebGLRenderer, m: ShaderMaterial, to: WebGLRenderTarget | null): void { this.quad.material = m; r.setRenderTarget(to); this.quad.render(r); }
  render(r: WebGLRenderer, camera: Cam): void {
    const u = (m: ShaderMaterial, k: string): IUniform => m.uniforms[k]!, texel = (m: ShaderMaterial, t: WebGLRenderTarget): void => { (u(m, 'uTexel').value as Vector2).set(1 / t.width, 1 / t.height); };
    if (this.ao) {
      const e = camera.projectionMatrix.elements;
      u(this.aoPass, 'tDepth').value = this.scene.depthTexture; (u(this.aoPass, 'uProj').value as Vector4).set(e[0]!, e[5]!, e[8]!, e[9]!);
      (u(this.aoPass, 'uNearFar').value as Vector2).set(camera.near, camera.far); texel(this.aoPass, this.ao[0]);
      this.draw(r, this.aoPass, this.ao[0]);
      u(this.blurPass, 'tMap').value = this.ao[0].texture; texel(this.blurPass, this.ao[0]);
      this.draw(r, this.blurPass, this.ao[1]);
      this.look.tAo.value = this.ao[1].texture;
    }
    let from = this.scene;
    for (const [i, to] of this.glow.entries()) { u(this.downPass, 'tMap').value = from.texture; texel(this.downPass, from); u(this.downPass, 'uFirst').value = i ? 0 : 1; this.draw(r, this.downPass, to); from = to; }
    for (let i = this.glow.length - 1; i > 0; i--) { u(this.upPass, 'tMap').value = this.glow[i]!.texture; texel(this.upPass, this.glow[i]!); this.draw(r, this.upPass, this.glow[i - 1]!); }
    this.look.tMap.value = this.scene.texture; this.look.tBloom.value = this.glow[0]!.texture;
    this.draw(r, this.finish, null);
  }
  dispose(): void {
    for (const t of [this.scene, ...(this.ao ?? []), ...this.glow]) t.dispose();
    this.scene.depthTexture?.dispose();
    for (const m of [this.aoPass, this.blurPass, this.downPass, this.upPass, this.finish]) m.dispose();
    this.quad.dispose();
  }
}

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
  private pipe: Pipeline | null = null;
  private time = 0;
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
    this.pipe?.dispose();
    this.pipe = null;
    if (this.tier === 'off') { r.toneMapping = NoToneMapping; return; }
    r.toneMapping = ACESFilmicToneMapping;
    if (this.manageShadows) { r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap; }
    this.pipe = new Pipeline(this.tier === 'high');
    this.setSize(this.size.w, this.size.h, this.size.pr);
  }

  /** pixelRatio is for the 3D picture only, so it can drop on a slow device without touching the words. */
  setSize(w: number, h: number, pixelRatio: number): void {
    this.size = { w, h, pr: pixelRatio };
    this.pipe?.setSize(w * pixelRatio, h * pixelRatio);
  }

  /** Prepares every material for the picture it will really be drawn into, without freezing the page. */
  async compile(): Promise<void> {
    const r = this.renderer;
    if (this.pipe) r.setRenderTarget(this.pipe.scene);
    const ready = r.compileAsync(this.scene, this.camera);
    r.setRenderTarget(null);
    await ready;
  }

  /** Sets the look (a preset name or your own Mood) and dims unlit textured surfaces in `scene` to match. */
  setMood(mood: MoodName | Mood, scene: Scene = this.scene): void {
    const m = typeof mood === 'string' ? MOODS[mood] : mood;
    this.mood = m;
    this.exposure = m.exposure;
    if (!this.pipe) return;
    this.compensateUnlit(this.exposure, scene);
    const u = this.pipe.look;
    u.uExposure.value = m.exposure; u.uShadowTint.value.fromArray(m.shadowTint); u.uHighlightTint.value.fromArray(m.highlightTint);
    u.uVignette.value = m.vignette; u.uBloom.value = m.bloom * 0.75;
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
    if (this.tier === 'high' && strong.length === 1) {
      const lamp = strong[0]!;
      lamp.castShadow = true;
      lamp.shadow.mapSize.set(1024, 1024);
      lamp.shadow.bias = -0.002;
      lamp.shadow.normalBias = 0.03;
      lamp.shadow.camera.near = 0.2;
      lamp.shadow.camera.far = 14;
    }
  }

  /** Draws a frame. Pass a different scene or camera when the game switches between rooms. */
  render(dt: number, scene: Scene = this.scene, camera: Cam = this.camera): void {
    const r = this.renderer;
    r.setRenderTarget(this.pipe?.scene ?? null);
    r.clear();
    r.render(scene, camera);
    if (!this.pipe) return;
    this.time += dt;
    this.pipe.look.uTime.value = this.time;
    if (scene.fog instanceof Fog) this.pipe.look.uFog.value.set(scene.fog.near, scene.fog.far);
    this.pipe.render(r, camera);
  }

  dispose(): void {
    this.pipe?.dispose();
    this.pipe = null;
    this.renderer.toneMapping = NoToneMapping;
  }
}
