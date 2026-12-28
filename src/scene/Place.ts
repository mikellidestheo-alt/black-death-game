import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CanvasTexture, Color, DirectionalLight, Fog, Group, HemisphereLight, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PointLight, Points, PointsMaterial, ShaderMaterial, SphereGeometry, Vector2, Vector3, type Scene } from 'three';
import type { Mood } from '../core/Graphics';
import type { Air } from './air';
import { WIND, skin } from './build';
import { fitSun, type TimeOfDay } from './look';

export type { TimeOfDay };

export interface Light { sky: string; earth: string; fill: number; sun: string; power: number; from: [number, number, number]; key: string; keyPower: number; top: string; low: string; fog: [number, number]; stars: number; glow: number; mood: Mood }

const mood = (exposure: number, shadowTint: Mood['shadowTint'], highlightTint: Mood['highlightTint'], vignette: number, bloom: number): Mood => ({ exposure, shadowTint, highlightTint, vignette, bloom });
export const OUTDOOR: Record<TimeOfDay, Light> = {
  day: { sky: '#cfe4e6', earth: '#7a6a48', fill: 1.45, sun: '#ffe8c0', power: 3.9, from: [-6, 9, 6], key: '#ffe2b8', keyPower: 0.5, top: '#3f86b4', low: '#e9e0c2', fog: [22, 120], stars: 0, glow: 0.05, mood: mood(1.12, [0.95, 1, 1.04], [1.07, 1.02, 0.93], 0.2, 0.16) },
  night: { sky: '#3f7f86', earth: '#1d2a2a', fill: 1.15, sun: '#86d6d8', power: 1.5, from: [5, 8, -3], key: '#7fb8b8', keyPower: 0.55, top: '#0b1f27', low: '#2b6468', fog: [8, 58], stars: 1, glow: 2.4, mood: mood(1.18, [0.86, 1, 1.08], [1.1, 1, 0.86], 0.32, 0.36) },
  dusk: { sky: '#7f9296', earth: '#4a3526', fill: 1.0, sun: '#ff9f5a', power: 2.3, from: [7, 3.2, -8], key: '#a8bcc0', keyPower: 0.75, top: '#2d454d', low: '#e39a55', fog: [12, 70], stars: 0.15, glow: 0.9, mood: mood(1.08, [0.9, 0.98, 1.06], [1.1, 1, 0.88], 0.3, 0.26) },
};

/** Somewhere to stand: its own things and its own lights, with a day, dusk or night look. */
export abstract class Place {
  readonly group = new Group();
  protected clock = 0;
  still = false;
  /** What shiny things reflect here. */
  air: Air = { top: '#1a1512', low: '#4a3626', earth: '#1d1510', glow: '#ffb060', from: [0.4, 0.5, 0.6], size: 10 };
  /** Changes the light and returns the camera's look. */
  abstract setTime(t: TimeOfDay, scene: Scene): Mood;
  update(dt: number): void { if (!this.still) this.clock += dt; WIND.time.value = this.clock; }
}

/** Open air: sky dome, sun or moon, stars and glowing windows. */
export abstract class Outdoor extends Place {
  protected readonly hemi = new HemisphereLight();
  protected readonly sun = new DirectionalLight();
  protected readonly key = new DirectionalLight();
  private readonly dome: Mesh<SphereGeometry, ShaderMaterial>;
  private readonly stars: Points;
  protected centre = new Vector3(0, 0, -1);
  protected reach = 11;
  protected light: Light = OUTDOOR.day;

  constructor() {
    super();
    this.dome = new Mesh(new SphereGeometry(110, 32, 16), new ShaderMaterial({
      side: BackSide, depthWrite: false, fog: false,
      uniforms: { uTop: { value: new Color() }, uLow: { value: new Color() }, uSun: { value: new Vector3() }, uGlow: { value: new Color() }, uTime: { value: 0 }, uNight: { value: 0 }, uCloud: { value: 1 } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uTop; uniform vec3 uLow; uniform vec3 uSun; uniform vec3 uGlow; uniform float uTime; uniform float uNight; uniform float uCloud; varying vec3 vDir;
        float h(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        float fbm(vec2 p){ float a = 0.0, w = 0.5; for (int i = 0; i < 5; i++) { a += n(p) * w; p = mat2(1.6, 1.2, -1.2, 1.6) * p; w *= 0.5; } return a; }
        void main(){ vec3 d = normalize(vDir); float up = clamp(d.y, 0.0, 1.0), toSun = max(dot(d, uSun), 0.0);
          vec3 c = mix(uLow, uTop, pow(up, 0.42));
          c += uGlow * (pow(toSun, 8.0) * 0.16 + pow(toSun, 48.0) * 0.4);
          // Clouds, lit on the side that faces the sun or moon.
          vec2 p = d.xz / (up + 0.16) * 0.95 + uTime * 0.006; float a = fbm(p), b = fbm(p + uSun.xz * 0.16);
          float cover = smoothstep(0.44, 0.72, a) * smoothstep(0.0, 0.12, up) * uCloud, lit = clamp((a - b) * 3.2 + 0.55, 0.0, 1.0);
          c = mix(c, mix(mix(uTop, uLow, 0.45) * 0.86, uLow * 1.12 + uGlow * 0.14, lit), cover * 0.86);
          // The moon, with its darker seas and a ring of light.
          vec3 m = normalize(vec3(-0.36, 0.30, -0.88)); float r = acos(clamp(dot(d, m), -1.0, 1.0));
          float disc = smoothstep(0.036, 0.0335, r), sea = 0.78 + 0.22 * smoothstep(0.35, 0.6, fbm((d.xy - m.xy) * 34.0 + 7.0));
          c += uNight * (vec3(0.80, 0.96, 0.92) * (disc * sea * 0.62 * (1.0 - cover * 0.7) + exp(-r * 9.0) * 0.16 + exp(-r * 38.0) * 0.12));
          gl_FragColor = vec4(c, 1.0); }`,
    }));
    this.dome.name = 'sky';
    const p = new Float32Array(260 * 3);
    for (let i = 0; i < 260; i++) { const q = (n: number): number => { const h = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return h - Math.floor(h); }, a = q(1) * Math.PI * 2, y = 0.12 + q(2) * 0.88, r = Math.sqrt(1 - y * y); p.set([Math.cos(a) * r * 100, y * 100, Math.sin(a) * r * 100], i * 3); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(p, 3));
    this.stars = new Points(g, new PointsMaterial({ color: '#cfeeea', size: 1.6, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
    this.group.add(this.dome, this.stars, this.hemi, this.sun, this.sun.target, this.key, this.key.target);
  }

  setTime(t: TimeOfDay, scene: Scene): Mood {
    const l = (this.light = this.lights(t));
    this.hemi.color.set(l.sky); this.hemi.groundColor.set(l.earth); this.hemi.intensity = l.fill;
    this.sun.color.set(l.sun); this.sun.intensity = l.power;
    fitSun(this.sun, new Vector3(...l.from), this.centre, this.reach);
    this.key.color.set(l.key); this.key.intensity = l.keyPower; this.key.position.set(-3, 4, 9); this.key.target.position.copy(this.centre);
    const u = this.dome.material.uniforms;
    (u['uTop']!.value as Color).set(l.top); (u['uLow']!.value as Color).set(l.low); (u['uGlow']!.value as Color).set(l.sun); (u['uSun']!.value as Vector3).set(...l.from).normalize(); u['uNight']!.value = l.stars >= 1 ? 1 : 0; u['uCloud']!.value = l.stars >= 1 ? 0.55 : 1;
    this.stars.visible = l.stars > 0; (this.stars.material as PointsMaterial).opacity = l.stars * 0.8;
    skin('glow').emissiveIntensity = l.glow;
    this.air = { top: l.top, low: l.low, earth: l.earth, glow: l.sun, from: l.from };
    scene.background = new Color(l.low);
    scene.fog = new Fog(l.low, ...l.fog);
    return l.mood;
  }
  protected lights(t: TimeOfDay): Light { return OUTDOOR[t]; }
  override update(dt: number): void { super.update(dt); this.dome.material.uniforms['uTime']!.value = this.clock; }
}

/** A flame that flickers, with or without a real light behind it. */
export class Flame {
  readonly group = new Group();
  private readonly tongue: Mesh;
  private readonly halo: Points;
  readonly light: PointLight | null;
  private t = Math.random() * 9;
  constructor(size: number, power = 0, range = 7, color = '#ffae5e') {
    // A pointed flame with a soft glow round it, never a ball of light.
    this.tongue = new Mesh(new LatheGeometry([[0, -0.95], [0.62, -0.6], [0.8, -0.1], [0.55, 0.55], [0.22, 1.15], [0, 1.7]].map(([x, y]) => new Vector2(x! * size, y! * size)), 12), new MeshBasicMaterial({ color: '#ffc46e' }));
    // A point, not a sprite: the contact-shadow pass skips points but would draw a dark square for a sprite.
    this.halo = new Points(new BufferGeometry().setFromPoints([new Vector3()]), new PointsMaterial({ map: soft(), color, size: size * 9, transparent: true, opacity: 0.32, depthWrite: false, blending: AdditiveBlending }));
    this.group.add(this.tongue, this.halo);
    this.light = power ? new PointLight(color, power, range, 1.7) : null;
    if (this.light) { this.light.position.y = size * 2; this.light.userData['power'] = power; this.group.add(this.light); }
  }
  update(dt: number): void {
    this.t += dt;
    const f = 0.9 + 0.06 * Math.sin(this.t * 11) + 0.05 * Math.sin(this.t * 17.3 + 1);
    this.tongue.scale.set(0.72, 1.15 * f, 0.72);
    if (this.light) this.light.intensity = (this.light.userData['power'] as number) * f;
  }
}

let puff: CanvasTexture | null = null;
const soft = (): CanvasTexture => {
  if (puff) return puff;
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, 'rgba(255,255,255,1)'); f.addColorStop(0.5, 'rgba(255,255,255,.5)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 64, 64);
  return (puff = new CanvasTexture(c));
};

/** Little drifting specks: sparks, dust, rain or smoke. */
export class Specks {
  readonly points: Points;
  private readonly seed: Float32Array;
  constructor(private readonly n: number, private readonly box: Vector3, private readonly drift: Vector3, color: string, size: number, opacity = 0.7, glow = false) {
    this.seed = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) this.seed[i] = (i * 0.61803 + Math.sin(i * 12.9) * 0.5 + 1) % 1;
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
    this.points = new Points(g, new PointsMaterial({ map: soft(), color, size, transparent: true, opacity, depthWrite: false, ...(glow ? { blending: AdditiveBlending } : {}) }));
    this.points.frustumCulled = false;
  }
  update(t: number): void {
    const p = this.points.geometry.getAttribute('position') as BufferAttribute, s = this.seed, b = this.box, d = this.drift;
    const w = (v: number): number => ((v % 1) + 1) % 1;
    for (let i = 0; i < this.n; i++) {
      const a = s[i * 3]!, q = s[i * 3 + 1]!, c = s[i * 3 + 2]!;
      p.setXYZ(i, (w(a + (t * d.x) / b.x) - 0.5) * b.x + Math.sin(t + i) * 0.05, w(q + (t * d.y) / b.y) * b.y, (w(c + (t * d.z) / b.z) - 0.5) * b.z);
    }
    p.needsUpdate = true;
  }
}

/** One burst of dust that spreads along the floor and fades. */
export class Puff {
  readonly points: Points;
  private t = 1;
  private size = 1;
  constructor(private readonly n = 16) {
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
    this.points = new Points(g, new PointsMaterial({ map: soft(), color: '#d8c3a0', size: 0.2, transparent: true, opacity: 0, depthWrite: false }));
    this.points.frustumCulled = false; this.points.visible = false;
  }
  start(at: Vector3, size: number): void { this.points.position.copy(at); this.size = size; this.t = 0; this.points.visible = true; this.update(0); }
  update(dt: number): void {
    if (!this.points.visible) return;
    this.t = Math.min(1, this.t + dt / 0.6);
    const p = this.points.geometry.getAttribute('position') as BufferAttribute, out = 1 - (1 - this.t) ** 3, m = this.points.material as PointsMaterial;
    for (let i = 0; i < this.n; i++) { const a = i * 2.4, d = (0.08 + out * (0.3 + (i % 4) * 0.07)) * this.size; p.setXYZ(i, Math.cos(a) * d, 0.03 + out * (i % 3) * 0.07 * this.size, Math.sin(a) * d); }
    p.needsUpdate = true; m.opacity = 0.42 * (1 - this.t); m.size = (0.12 + out * 0.2) * this.size;
    if (this.t >= 1) this.points.visible = false;
  }
}

export function setGlow(v: number): void { (skin('glow') as MeshStandardMaterial).emissiveIntensity = v; }
