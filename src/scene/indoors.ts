import {
  AdditiveBlending, BoxGeometry, BufferAttribute, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, ShaderMaterial, SphereGeometry, TorusGeometry, Vector3, type Object3D, type Scene,
} from 'three';
import type { Mood } from '../core/Graphics';
import { texturesReady } from '../core/surfaces';
import { UNIT } from './Actor';
import { Kit, blades, seeded, skin, worldUV, xf } from './build';
import { fitSun } from './look';
import { Flame, Place, Specks, setGlow, type TimeOfDay } from './Place';
import { prop } from './props';
import { ROOM, Room } from './Room';

/** The ploughman's one-room house: pictures 37, 38 and 39. */
export class Sickroom extends Place {
  readonly room: Room;
  readonly bed = prop('bed', -1.05, 0, -1.05, 0);
  readonly bedTop = 1.86 * UNIT;
  readonly blanket: Mesh;
  readonly stool = prop('stool', 0.55, 0, 0.35, 0.4);
  readonly table = prop('table', 1.55, 0, 0.55, -0.35, 0.92);
  readonly cloth: Mesh;
  readonly fire = new Flame(0.05, 2.2, 5, '#ff9a4a');
  readonly herbs: Group[] = [];
  private readonly steam = new Specks(18, new Vector3(0.25, 0.9, 0.25), new Vector3(0, 0.22, 0), '#cfdcd6', 0.22, 0.12);

  constructor(scene: Scene) {
    super();
    this.room = new Room(scene);
    scene.remove(this.room.group);
    this.group.add(this.room.group);
    this.blanket = cover();
    this.blanket.position.set(-1.05, 0, -1.05);
    const pillow = prop('pillow', -1.05, this.bedTop - 0.03, -1.82, 0, 1.0);
    this.group.add(this.bed, pillow, this.blanket, this.stool, this.table);
    // Hearth in the middle of the floor
    const r = seeded(6), k = new Kit();
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; k.box('stone', 0.24, 0.17, 0.17, Math.cos(a) * 0.46, 0.08, Math.sin(a) * 0.4, [0, -a + 1.57 + r() * 0.2, r() * 0.1], 0.9); }
    for (let i = 0; i < 6; i++) { const a = i * 1.1; k.beam(Math.cos(a) * 0.3, 0.05, Math.sin(a) * 0.26, -Math.cos(a) * 0.12, 0.13, -Math.sin(a) * 0.12, 0.07, 'dark'); }
    const hearth = k.build(); hearth.position.set(0.95, 0, -1.05);
    const pot = prop('cauldron', 0.95, 0.2, -1.05, 0.5, 0.62);
    this.fire.group.position.set(0.95, 0.15, -0.9); this.steam.points.position.set(0.95, 0.52, -1.05);
    const straw = blades(90, () => [(r() - 0.5) * 4.4, 0.005, (r() - 0.5) * 3.2, 0.6 + r() * 0.6], 0.17, '#d0ab5c', 'straw');
    this.group.add(hearth, pot, this.fire.group, this.steam.points, straw, prop('chest', 2.05, 0, -1.55, -0.35, 0.9), prop('jug', -2.2, 0, 0.45, 0, 1.1), prop('sack', -1.85, 0, 0.95, 0.4, 0.62), prop('broom', 2.42, 0, -0.55, 0.3), prop('bucket', 0.12, 0, -1.8, 0.5, 0.8), prop('bowl', 1.0, 2.56 * UNIT * 0.92 + 0.03, 0.36, 0, 0.7));
    for (const [x, z] of [[-1.9, -1.98], [-1.5, -2.02], [-0.35, -2.0], [1.75, -2.0], [2.15, -1.95]] as const) { const h = prop('herbs', x, 2.14, z, x * 3, 0.62); h.rotation.x = Math.PI; this.group.add(h); }
    this.cloth = spottedCloth(); this.cloth.visible = false; this.group.add(this.cloth);
  }
  setTime(t: TimeOfDay, scene: Scene): Mood {
    const m = this.room.setTime(t === 'day' ? 'day' : 'night');
    fitSun(this.room.sun, new Vector3(1.5, 3.1, -3.4), new Vector3(0, 0.6, 0), 4.2);
    scene.background = new Color(t === 'day' ? '#15100b' : '#0c1716'); scene.fog = new Fog(t === 'day' ? '#2b2119' : '#10201f', 7, 15);
    this.air = t === 'day' ? { top: '#3a2a1e', low: '#8a6a48', earth: '#3a281a', glow: '#e8f6ea', from: [0.7, 1.2, -2], size: 14 } : { top: '#16201f', low: '#2f4a48', earth: '#201812', glow: '#ff9a4a', from: [0.9, 0.2, 0.8], size: 10 };
    if (this.fire.light) this.fire.light.userData['power'] = t === 'day' ? 1.6 : 1.1;
    return m;
  }
  override update(dt: number): void { super.update(dt); this.room.still = this.still; this.room.update(dt); this.fire.update(dt); if (!this.still) this.steam.update(this.clock); }
}

/** A sheepskin that lies over the legs of whoever is in bed and hangs down each side. */
function cover(): Mesh {
  const g = new PlaneGeometry(1, 1, 26, 26), p = g.getAttribute('position'), uv = g.getAttribute('uv') as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, v = p.getY(i) + 0.5; // u across the bed, v from waist to ankles
    const over = Math.max(0, Math.abs(u) - 0.8), x = Math.sign(u) * Math.min(Math.abs(u), 0.8 + over * 0.12) * 0.7;
    const mound = 1 - Math.min(1, Math.max(0, (Math.abs(x) - 0.33) / 0.14)), legs = mound * mound * (3 - 2 * mound);
    const lying = legs * (0.43 - v * 0.12 - 0.05 * Math.exp(-((x * 14) ** 2)) * v);
    const y = 1.92 * UNIT + 0.03 + lying - over * 1.8 + (Math.sin(u * 9 + v * 5) + Math.sin(v * 13 + u * 3)) * 0.011;
    p.setXYZ(i, x, y, 0.2 + v * 0.6); uv.setXY(i, u * 0.9, v * 1.1);
  }
  g.computeVertexNormals();
  const m = new Mesh(g, skin('wool').clone()); (m.material as MeshStandardMaterial).side = 2;
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** The only sign of blood in the game: a few dull spots on a cloth. */
function spottedCloth(): Mesh {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
  g.fillStyle = '#cdbf9f'; g.fillRect(0, 0, 128, 128);
  for (const [x, y, r] of [[50, 60, 9], [72, 52, 5], [64, 80, 6], [84, 74, 3], [40, 82, 3]] as const) { g.fillStyle = '#7c2a22'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace;
  const geo = new PlaneGeometry(0.24, 0.24, 8, 8).rotateX(-Math.PI / 2), p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * 40) * 0.008 + Math.cos(p.getZ(i) * 34) * 0.008);
  geo.computeVertexNormals();
  return new Mesh(geo, new MeshStandardMaterial({ map: t, roughness: 1, side: 2 }));
}

/** Inside the ship: ribs, cargo and one swinging lantern (picture 31). */
export class Hold extends Place {
  readonly lantern = new Group();
  private readonly flame = new Flame(0.05, 9, 11, '#ffb060');
  private readonly hemi = new HemisphereLight('#4f8f94', '#241a14', 0.95);
  private readonly moon = new DirectionalLight('#7fdcd8', 1.5);
  private readonly key = new DirectionalLight('#ffcf98', 0.55);
  private readonly dust = new Specks(60, new Vector3(6, 2.6, 5), new Vector3(0.03, 0.04, 0.02), '#ffd9a0', 0.022, 0.5, true);
  private readonly sway = new Group();
  static readonly BOUNDS = { minX: -2.1, maxX: 2.1, minZ: -1.5, maxZ: 1.5 };

  constructor() {
    super();
    const k = new Kit(), L = 9;
    k.box('boards', 5.6, 0.12, L, 0, -0.06, 0, [0, 0, 0], 0.55);
    const a0 = 0.02, n = 9; // curved hull, plank by plank
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const t = (a0 + (i / n) * 1.0) * 1.45, u = ((i + 1) / n) * 1.45 + 0.03, R = 3.0;
      const x0 = 2.45 + Math.sin(t) * R * 0.28, y0 = (1 - Math.cos(t)) * R * 1.05, x1 = 2.45 + Math.sin(u) * R * 0.28, y1 = (1 - Math.cos(u)) * R * 1.05;
      const w = Math.hypot(x1 - x0, y1 - y0) + 0.02;
      k.add('boards', worldUV(new BoxGeometry(0.1, w, L), 0.4), xf(s * (x0 + x1) / 2, (y0 + y1) / 2 - 0.05, 0, 0, 0, -s * Math.atan2(x1 - x0, y1 - y0)));
    }
    for (let j = 0; j < 7; j++) { // ribs and deck beams
      const z = -3.9 + j * 1.3; let px = 2.42, py = 0;
      for (let i = 1; i <= 6; i++) { const t = (i / 6) * 1.42, x = 2.38 + Math.sin(t) * 0.8, y = (1 - Math.cos(t)) * 3.1; for (const s of [-1, 1]) k.beam(s * px, py, z, s * x, y, z, 0.2); px = x; py = y; }
      k.beam(-3.2, 2.68, z, 3.2, 2.68, z, 0.22);
      for (const s of [-1, 1]) k.beam(s * 3.0, 1.9, z, s * 2.1, 2.62, z, 0.14);
    }
    k.box('boards', 6.4, 0.1, 5.1, 0, 2.84, 2.2, [0, 0, 0], 0.45).box('boards', 2.7, 0.1, 5, -1.95, 2.84, -2.7, [0, 0, 0], 0.45).box('boards', 2.4, 0.1, 5, 2.1, 2.84, -2.7, [0, 0, 0], 0.45).box('boards', 6.4, 3.4, 0.12, 0, 1.4, -4.3, [0, 0, 0], 0.45);
    k.beam(0, -0.1, -3.2, 0, 2.9, -3.2, 0.34);
    this.sway.add(k.build());
    const add = (...o: Object3D[]): void => { this.sway.add(...o); };
    add(prop('crate', -2.05, 0, -2.3, 0.1), prop('crate', -2.0, 0.6, -2.35, 0.3, 0.85), prop('barrel', -1.3, 0, -2.7, 0), prop('bale', -2.0, 0, -1.4, 1.3), prop('sack', -1.35, 0, -2.0, 0, 0.9));
    add(prop('crate', 2.0, 0, -2.7, -0.2), prop('barrel', 2.2, 0, -1.75, 0), prop('barrel', 1.45, 0, -3.1, 0.5), prop('sack', 1.5, 0, -2.25, 1, 0.9), prop('sack', 2.3, 0, -1.05, 2, 0.8), prop('cloth', -2.05, 1.15, -2.3, 0.3, 0.9), prop('ropecoil', 1.95, 0.0, 1.2, 0, 1.15), prop('ropecoil', -2.15, 0, 1.1, 0.7, 1.0), prop('ropecoil', 2.1, 0.62, -2.7, 0, 0.7), prop('bale', 0.75, 0, -3.3, 0.1, 0.9), prop('sack', -1.75, 0, 0.5, 0.8, 0.8));
    const l = prop('lantern', 0, -1.0, 0, 0, 1.05); this.flame.group.position.y = -0.76;
    const cord = new Mesh(new CylinderGeometry(0.012, 0.012, 1.0, 5), skin('bark')); cord.position.y = 0.35; this.lantern.add(cord, l, this.flame.group); this.lantern.position.set(0.25, 2.62, -1.0);
    add(this.lantern);
    const hatch = new Mesh(new PlaneGeometry(1.1, 4), new MeshBasicMaterial({ color: '#6fd0cc' })); hatch.rotation.x = Math.PI / 2; hatch.position.set(0.1, 2.95, -2.6); add(hatch);
    this.dust.points.position.y = 0.2;
    this.moon.position.set(0.6, 4, -3.4); this.key.position.set(-1.6, 2.4, 4.5);
    this.group.add(this.sway, this.hemi, this.moon, this.moon.target, this.key, this.key.target, this.dust.points);
  }
  setTime(_t: TimeOfDay, scene: Scene): Mood {
    fitSun(this.moon, new Vector3(0.35, 3, -1.0), new Vector3(0, 0.5, -0.5), 4);
    scene.background = new Color('#0f1f20'); scene.fog = new Fog('#122626', 5, 13);
    return { exposure: 1.12, shadowTint: [0.86, 1, 1.08], highlightTint: [1.1, 1, 0.86], vignette: 0.36, bloom: 0.34 };
  }
  override update(dt: number): void {
    super.update(dt); this.flame.update(dt);
    if (this.still) return;
    this.lantern.rotation.z = Math.sin(this.clock * 1.1) * 0.17; this.lantern.rotation.x = Math.sin(this.clock * 0.7) * 0.05;
    this.dust.update(this.clock);
  }
}

/** Inside the church: round pillars, tall windows, too many candles (picture 41). */
export class ChurchInside extends Place {
  private readonly hemi = new HemisphereLight('#4f8a90', '#2a2018', 1.0);
  private readonly moon = new DirectionalLight('#8fe0dc', 2.0);
  private readonly key = new DirectionalLight('#ffd2a0', 0.7);
  private readonly flames: Flame[] = [];
  /** Sunlight standing in the dusty air under the south windows. */
  private readonly rays = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { uColor: { value: new Color('#ffe3b0') }, uPower: { value: 0.2 }, uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uColor; uniform float uPower; uniform float uTime; varying vec2 vUv;
      void main(){ float side = smoothstep(0.0, 0.5, vUv.x) * smoothstep(1.0, 0.5, vUv.x), dust = 0.8 + 0.2 * sin(vUv.x * 17.0 + uTime * 0.25) * sin(vUv.y * 5.0 - uTime * 0.18);
        gl_FragColor = vec4(uColor, side * dust * smoothstep(0.0, 0.35, vUv.y) * (0.35 + 0.65 * vUv.y) * uPower); }`,
  });
  private readonly dust = new Specks(70, new Vector3(8, 4, 6), new Vector3(0.03, 0.03, 0.01), '#ffe2b0', 0.028, 0.5, true);
  constructor() {
    super();
    for (const z of [-4.2, -1]) for (const o of [-0.25, 0, 0.25]) {
      const g = new PlaneGeometry(1, 1), p = g.getAttribute('position');
      p.setXYZ(0, -5.1, 3.9, z - 0.42 + o); p.setXYZ(1, -5.1, 3.9, z + 0.42 + o); p.setXYZ(2, 0.6, 0.02, z - 1.5 + o * 1.6); p.setXYZ(3, 0.6, 0.02, z + 0.1 + o * 1.6);
      const m = new Mesh(g, this.rays); m.renderOrder = 2; this.group.add(m);
    }
    this.dust.points.position.set(-1, 0.3, -1.5); this.group.add(this.dust.points);
    const k = new Kit(), r = seeded(15);
    k.box('stone', 16, 0.1, 16, 0, -0.05, -1, [0, 0, 0], 0.5).box('stone', 14, 7, 0.4, 0, 3.4, -7.2, [0, 0, 0], 0.32).box('stone', 0.4, 7, 14, -5.4, 3.4, -1, [0, 0, 0], 0.32).box('stone', 0.4, 7, 14, 5.4, 3.4, -1, [0, 0, 0], 0.32);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const x = s * 3.1, z = -5 + i * 3.1;
      k.add('stone', worldUV(new CylinderGeometry(0.42, 0.46, 3, 16), 0.4), xf(x, 1.6, z)).box('stone', 1.2, 0.3, 1.2, x, 0.15, z).box('stone', 1.15, 0.24, 1.15, x, 3.1, z).box('stone', 0.95, 0.14, 0.95, x, 2.93, z);
      if (i < 2) for (let j = 0; j < 9; j++) { const t = ((j + 0.5) / 9) * Math.PI; k.box('stone', 0.75, 0.42, 0.62, x, 3.15 + Math.sin(t) * 1.35, z + 1.55 - Math.cos(t) * 1.4, [Math.PI / 2 - t, 0, 0], 0.5); }
      k.box('stone', 0.7, 2.2, 3.1, x, 5.7, z + 1.55, [0, 0, 0], 0.35);
    }
    for (const [x, z, ry] of [[-5.15, -4.2, 1.57], [-5.15, -1, 1.57], [5.15, -4.2, -1.57], [5.15, -1, -1.57], [-1.0, -6.97, 0], [1.0, -6.97, 0]] as const) {
      const keep = k.base.clone(); k.base.multiply(xf(x, 2.7, z, 0, ry, 0)); k.box('glow', 0.8, 2.2, 0.05, 0, 0, 0).add('glow', new CylinderGeometry(0.4, 0.4, 0.05, 16), xf(0, 1.1, 0, Math.PI / 2, 0, 0));
      for (let i = -2; i <= 2; i++) k.box('dark', 0.025, 2.6, 0.07, i * 0.17, 0.1, 0.01, [0, 0, 0.0]).box('dark', 0.85, 0.025, 0.07, 0, i * 0.42, 0.01);
      for (const s of [-1, 1]) k.box('stone', 0.16, 2.4, 0.3, s * 0.48, 0, 0.05).box('stone', 0.16, 0.7, 0.3, s * 0.3, 1.45, 0.05, [0, 0, s * 0.72]); k.box('stone', 1.15, 0.14, 0.4, 0, -1.2, 0.08); k.base.copy(keep);
    }
    for (let i = 0; i < 6; i++) k.beam(-5.3, 5.2, -6 + i * 2.2, 0, 7.4, -6 + i * 2.2, 0.24).beam(5.3, 5.2, -6 + i * 2.2, 0, 7.4, -6 + i * 2.2, 0.24).beam(-5.3, 5.2, -6 + i * 2.2, 5.3, 5.2, -6 + i * 2.2, 0.26);
    for (const s of [-1, 1]) k.box('boards', 6.4, 0.1, 15, s * 2.7, 6.6, -1, [0, 0, -s * 0.4], 0.4);
    k.box('oak', 1.9, 0.12, 0.8, 0, 1.0, -6.1).box('oak', 0.14, 1, 0.7, -0.8, 0.5, -6.1).box('oak', 0.14, 1, 0.7, 0.8, 0.5, -6.1).beam(0, 1.05, -6.3, 0, 2.2, -6.3, 0.1).beam(-0.35, 1.8, -6.3, 0.35, 1.8, -6.3, 0.1);
    this.group.add(k.build());
    const spots: [number, number, number, number][] = [[-0.65, 1.06, -6.05, 0], [0.65, 1.06, -6.05, 5], [-2.55, 0.3, 0.55, 5], [-2.8, 0.3, 0.75, 0], [2.6, 0.3, 0.6, 0], [2.6, 0.3, -2.5, 4], [-2.6, 0.3, -2.4, 0], [2.85, 0.3, 0.4, 0], [-2.45, 0.3, -5.5, 0]];
    for (const [x, y, z, p] of spots) { const f = new Flame(0.03, p, 6), h = 0.55 + r() * 0.3; f.group.position.set(x, y + 0.38 * h, z); this.flames.push(f); this.group.add(prop('candle', x, y, z, r() * 6, h), f.group); }
    this.group.add(blades(160, () => [(r() - 0.5) * 7, 0.01, -5 + r() * 7, 0.6 + r() * 0.6], 0.17, '#d0ab5c', 'straw'), prop('barrel', -4.4, 0, 0.6), prop('crate', 4.4, 0, 0.3, 0.3), prop('crate', 4.4, 0, -0.9, 0.1, 0.8), prop('baskets', -3.9, 0, -1.6, 0.3), prop('table', 4.4, 0, -3, 1.5, 0.8));
    this.group.add(this.hemi, this.moon, this.moon.target, this.key, this.key.target);
    this.key.position.set(-2, 3, 7);
  }
  setTime(t: TimeOfDay, scene: Scene): Mood {
    const day = t === 'day';
    fitSun(this.moon, new Vector3(-5, 5.4, 1.5), new Vector3(0, 0.8, -1.5), 5.5);
    this.moon.color.set(day ? '#ffe7bd' : '#8fe0dc'); this.moon.intensity = day ? 2.6 : 1.4; this.hemi.intensity = day ? 1.25 : 0.85;
    skin('glow').color.set(day ? '#8fc4bd' : '#2f6a70'); setGlow(day ? 0.12 : 0.06);
    this.air = { top: '#2a3434', low: '#5a6660', earth: '#2a221a', glow: day ? '#ffe7bd' : '#8fe0dc', from: [-5, 5.4, 1.5], size: 12 };
    this.rays.uniforms['uPower']!.value = day ? 0.12 : 0.08; (this.rays.uniforms['uColor']!.value as Color).set(day ? '#ffe3b0' : '#7fd0cc');
    scene.background = new Color('#122022'); scene.fog = new Fog('#182a2c', 8, 22);
    return { exposure: 1.1, shadowTint: [0.88, 1, 1.07], highlightTint: [1.1, 1.01, 0.88], vignette: 0.32, bloom: 0.3 };
  }
  override update(dt: number): void { super.update(dt); for (const f of this.flames) f.update(dt); if (this.still) return; this.rays.uniforms['uTime']!.value = this.clock; this.dust.update(this.clock); }
}

/** One patch of plaster, a candle and a nail (picture 44). Words are scratched into it. */
export class ChurchWall extends Place {
  private readonly hemi = new HemisphereLight('#4f8a90', '#2a2018', 0.75);
  private readonly side = new DirectionalLight('#7fc9c6', 0.7);
  private readonly flame = new Flame(0.035, 3.4, 5);
  private readonly canvas = document.createElement('canvas');
  private readonly bump = document.createElement('canvas');
  private readonly maps: CanvasTexture[] = [];
  private lines: string[] = [];
  private shown = 0;
  constructor() {
    super();
    const k = new Kit();
    k.box('stone', 1.1, 4, 0.5, -1.75, 1.4, 0.06, [0, 0, 0], 0.5).box('stone', 1.1, 4, 0.5, 1.75, 1.4, 0.06, [0, 0, 0], 0.5).box('stone', 4.6, 0.7, 0.5, 0, 2.55, 0.06, [0, 0, 0], 0.5).box('stone', 4.6, 0.55, 0.75, 0, 0.32, 0.16, [0, 0, 0], 0.5);
    k.beam(1.22, 0, 0.32, 1.26, 3, 0.32, 0.2);
    this.group.add(k.build());
    for (const c of [this.canvas, this.bump]) { c.width = 1024; c.height = 720; const t = new CanvasTexture(c); t.anisotropy = 8; this.maps.push(t); }
    this.maps[0]!.colorSpace = SRGBColorSpace;
    const wall = new Mesh(new PlaneGeometry(2.5, 1.76), new MeshStandardMaterial({ map: this.maps[0]!, bumpMap: this.maps[1]!, bumpScale: 6, roughness: 0.95 }));
    wall.position.set(0, 1.42, 0.16); wall.receiveShadow = true;
    this.flame.group.position.set(-0.92, 0.86, 0.55);
    const nail = new Mesh(new CylinderGeometry(0.012, 0.004, 0.22, 7), new MeshStandardMaterial({ color: '#6a5a50', roughness: 0.5 })); nail.rotation.set(0, 0.4, Math.PI / 2); nail.position.set(-0.3, 0.615, 0.45);
    const head = new Mesh(new SphereGeometry(0.02, 8, 6), nail.material); head.position.set(-0.4, 0.62, 0.5);
    this.side.position.set(4, 2.5, 3);
    this.group.add(wall, prop('candle', -0.92, 0.59, 0.55, 0.4, 0.82), this.flame.group, nail, head, this.hemi, this.side);
    this.draw();
    void texturesReady().then(() => this.draw());
  }
  setTime(_t: TimeOfDay, scene: Scene): Mood { scene.background = new Color('#101c1d'); scene.fog = new Fog('#101c1d', 4, 9); return { exposure: 1.15, shadowTint: [0.88, 1, 1.06], highlightTint: [1.1, 1, 0.86], vignette: 0.36, bloom: 0.24 }; }
  write(lines: string[], all = false): void { const before = this.lines.join('').length; this.lines = lines; this.shown = all ? 999 : before; this.draw(); }
  private draw(): void {
    const g = this.canvas.getContext('2d')!, b = this.bump.getContext('2d')!, img = skin('plaster');
    for (const [c, m] of [[g, img.map!], [b, img.bumpMap!]] as const) { c.globalAlpha = 1; const im = m.image as HTMLImageElement | null; if (im) for (let x = 0; x < 1024; x += 512) for (let y = 0; y < 720; y += 512) c.drawImage(im, x, y, 512, 512); }
    g.fillStyle = 'rgba(226,214,188,.42)'; g.fillRect(0, 0, 1024, 720);
    let left = this.shown;
    this.lines.forEach((l, i) => {
      const t = l.slice(0, Math.max(0, Math.floor(left))); left -= l.length;
      if (!t) return;
      const y = 210 + i * 150;
      for (const c of [g, b]) { c.font = "600 86px 'Grenze Gotisch', serif"; c.textAlign = 'left'; c.textBaseline = 'middle'; }
      const w = Math.min(1, 860 / g.measureText(l).width);
      for (const c of [g, b]) { c.save(); c.translate(90, y); c.scale(w, 1); c.rotate(-0.012 + i * 0.008); }
      g.fillStyle = 'rgba(255,246,222,.55)'; g.fillText(t, 2.5, 3); g.fillStyle = '#4a3524'; g.fillText(t, 0, 0); b.fillStyle = '#000'; b.fillText(t, 0, 0);
      g.restore(); b.restore();
    });
    for (const m of this.maps) m.needsUpdate = true;
  }
  override update(dt: number): void {
    super.update(dt); this.flame.update(dt);
    const total = this.lines.join('').length;
    if (this.shown < total) { const was = Math.floor(this.shown); this.shown += dt * 16; if (Math.floor(this.shown) !== was) this.draw(); }
  }
}

/** A swollen, glossy, ridiculous boil: picture 22's shapes, on a person instead of the flea. */
export function boil(size: number): Group {
  const g = new Group(), skinMat = new MeshStandardMaterial({ color: '#7c2630', roughness: 0.26 }), tip = new MeshStandardMaterial({ color: '#b8963e', roughness: 0.2 });
  const lump = (r: number, x: number, y: number, z: number, m: MeshStandardMaterial, flat = 0.72): void => { const s = new Mesh(new SphereGeometry(r, 18, 14), m); s.position.set(x, y, z); s.scale.z = flat; s.castShadow = true; g.add(s); };
  lump(size, 0, 0, 0, skinMat, 0.6); lump(size * 0.34, size * 0.08, size * 0.12, size * 0.56, tip); lump(size * 0.44, -size * 0.82, -size * 0.3, 0, skinMat); lump(size * 0.16, -size * 0.84, -size * 0.27, size * 0.27, tip); lump(size * 0.36, size * 0.7, -size * 0.55, 0, skinMat);
  const ring = new Mesh(new TorusGeometry(size * 0.98, size * 0.16, 8, 26), new MeshStandardMaterial({ color: '#7a2030', roughness: 0.35 })); ring.scale.z = 0.5; g.add(ring);
  return g;
}
export { ROOM };
