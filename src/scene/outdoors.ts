import { BoxGeometry, Color, CylinderGeometry, Group, IcosahedronGeometry, InstancedMesh, MathUtils, Mesh, MeshStandardMaterial, Object3D, SphereGeometry, Vector3 } from 'three';
import { GRAVES } from '../rules/pit';
import { STRIPS } from '../rules/field';
import { Kit, blades, church, cottage, land, seeded, skin, xf } from './build';
import { Flame, OUTDOOR, Outdoor, Specks, type Light, type TimeOfDay } from './Place';
import { prop } from './props';

const s = MathUtils.smoothstep;
const wave = (x: number, z: number): number => Math.sin(x * 0.11 + 1.3) * Math.cos(z * 0.09) + 0.5 * Math.sin(x * 0.23 + z * 0.17);
type RGB = [number, number, number];
const lerp = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const GRASS: RGB = [0.24, 0.30, 0.10], GRASS2: RGB = [0.36, 0.38, 0.14], MUD: RGB = [0.27, 0.19, 0.11], CORN: RGB = [0.62, 0.46, 0.17], CHALK: RGB = [0.78, 0.76, 0.66];

/** Rolling Dorset downs with a patchwork of fields, starting beyond the flat middle. */
function downs(flat: number, path: (x: number, z: number) => number, tone: RGB = GRASS): Mesh {
  return land(150, 120, (x, z) => {
    const d = Math.hypot(x, z + 4), out = s(d, flat, flat + 45);
    const y = out * (6.5 + wave(x, z) * 4.5) + (d > 3 ? wave(x * 5, z * 5) * 0.04 : 0);
    const cell = Math.floor(x / 11 + Math.sin(z * 0.05)) * 7 + Math.floor(z / 9 + Math.sin(x * 0.07)) * 13, k = (((cell * 0.618) % 1) + 1) % 1;
    let c = lerp(tone, GRASS2, 0.5 + 0.5 * Math.sin(x * 1.7 + Math.sin(z * 2.1)) * Math.cos(z * 1.3));
    if (out > 0.12) c = lerp(c, k > 0.66 ? CORN : k > 0.4 ? GRASS2 : [0.20, 0.29, 0.12], 0.75);
    if (out > 0.75 && Math.sin(x * 0.3 + z * 0.41) > 0.93) c = CHALK;
    return { y: y - 0.02, c: lerp(c, MUD, path(x, z)) };
  }, 0.4);
}

/** The village square: cottages, church, well and, on market day, the stalls. */
export class Village extends Outdoor {
  readonly market = new Group();
  private readonly flames: Flame[] = [];
  private readonly smoke: Specks[] = [];

  constructor(quiet = false) {
    super();
    this.reach = 10;
    this.group.add(downs(20, (x, z) => {
      const square = 1 - s(Math.hypot(x * 0.75, z + 1.5), 4.2, 7.2);
      const road = 1 - s(Math.abs(x - 2.2 - Math.sin(z * 0.16) * 1.6), 1.0, 2.0), lane = 1 - s(Math.abs(z + 5.6 + Math.sin(x * 0.2)), 0.8, 1.7);
      return Math.min(1, Math.max(square, Math.abs(x) < 24 ? lane * 0.9 : 0, z < 14 && z > -34 ? road * 0.9 : 0)) * (0.8 + 0.2 * Math.sin(x * 3 + z * 2));
    }));
    const k = new Kit();
    cottage(k, -8.2, -5.2, 0.62, 5.6, 4, 1);
    cottage(k, 8.8, -5.6, -0.6, 5.4, 3.9, 2);
    cottage(k, -10.5, -14, 0.3, 5, 3.6, 3);
    cottage(k, 11.5, -15.5, -0.35, 5.6, 4, 4);
    cottage(k, -15, -4, 1.2, 5, 3.6, 5);
    cottage(k, 5.6, -19.5, -0.1, 5, 3.6, 6);
    church(k, -2.6, -15.5, 0.35, 0.95);
    this.group.add(k.build());
    // Trees stand in groups; the wood is drawn as instances of rounded crowns.
    this.group.add(woods([[-19, -20, 8], [18, -22, 9], [-24, -8, 6], [23, -9, 7], [-6, -30, 8], [9, -31, 6], [26, 2, 5], [-25, 4, 5]]));
    this.group.add(prop('well', 3.4, 0, -7.6, 0.3), prop('fence', -5.2, 0, -8.6, 0.2), prop('fence', 6.9, 0, -9.4, -0.3), prop('fence', -10.6, 0, -1.2, 1.3), prop('fence', 11, 0, -1.4, -1.25));
    const r = seeded(9);
    this.group.add(blades(520, () => { const a = r() * 6.3, d = 5.5 + r() * 9, x = Math.cos(a) * d * 1.3, z = Math.sin(a) * d - 1.5; return [x, 0, Math.abs(x - 2.2) < 1.7 ? z - 40 : z, 0.6 + r() * 0.8]; }, 0.2, '#5d6b30'));
    if (!quiet) {
      const m = this.market;
      const add = (...o: Object3D[]): void => { m.add(...o); };
      add(prop('stall', -3.5, 0, -1.7, 0.62), prop('bread', -3.55, 0.85, -1.3, 0.6, 0.8), prop('apples', -4.05, 0.85, -0.9, 0.4, 0.7), prop('barrel', -5.0, 0, 0.5, 0), prop('baskets', -2.35, 0, -2.6, 0.5));
      add(prop('stall', 3.7, 0, -1.9, -0.6), prop('cloth', 3.35, 0.85, -1.35, -0.6, 0.85), prop('cheese', 4.4, 0.85, -0.95, -0.6, 0.7), prop('crate', 5.3, 0, 0.1, 0.4), prop('sack', 5.0, 0, 0.85, 0));
      add(prop('stall', 0.4, 0, -5.2, 0.05), prop('mug', 0.0, 0.86, -5.5, 1.2, 0.8), prop('mug', 0.45, 0.86, -5.45, 0.2, 0.8), prop('barrel', 1.75, 0, -4.6, 1), prop('jug', 0.9, 0.86, -5.5, 0, 0.6), prop('cart', -7, 0, 0.6, 2.2), prop('bale', 5.9, 0, -0.5, 0.5));
      const cols = new Group(); m.add(cols);
      const straw = blades(170, () => [(r() - 0.5) * 9, 0.01, -3.5 + r() * 5.6, 0.4 + r() * 0.5], 0.12, '#b8984e'); m.add(straw);
      for (const [x, y, z] of [[-3.1, 1.75, -0.9], [3.15, 1.75, -1.1], [0.4, 1.75, -4.8]] as const) { const l = prop('lantern', x, y - 0.75, z, 0, 0.6), f = new Flame(0.035, 1.6, 5); f.group.position.set(x, y - 0.56, z); this.flames.push(f); m.add(l, f.group); }
      this.group.add(m);
    }
    for (const [x, z] of [[-8.2, -5.2], [8.8, -5.6], [-10.5, -14]] as const) { const p = new Specks(16, new Vector3(0.7, 5, 0.7), new Vector3(0.02, 0.35, 0), '#9fb3ae', 0.55, 0.13); p.points.position.set(x, 4.4, z); this.smoke.push(p); this.group.add(p.points); }
  }
  override setTime(t: TimeOfDay, scene: Parameters<Outdoor['setTime']>[1]): ReturnType<Outdoor['setTime']> {
    for (const f of this.flames) if (f.light) f.light.userData['power'] = t === 'night' ? 2.6 : 0.25;
    return super.setTime(t, scene);
  }
  override update(dt: number): void { super.update(dt); for (const f of this.flames) f.update(dt); if (!this.still) for (const p of this.smoke) p.update(this.clock); }
}

function woods(clumps: [number, number, number][]): Group {
  const g = new Group(), r = seeded(77), o = new Object3D();
  const spots: [number, number, number][] = [];
  for (const [x, z, n] of clumps) for (let i = 0; i < n; i++) spots.push([x + (r() - 0.5) * 9, z + (r() - 0.5) * 7, 0.8 + r() * 0.7]);
  const geo = new IcosahedronGeometry(1, 3), p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.13 * Math.sin(x * 7 + y * 5) * Math.cos(z * 6 - y * 4) + 0.06 * Math.sin(x * 17) * Math.sin(y * 15 + z * 13); p.setXYZ(i, x * n, y * n * 0.92, z * n); }
  geo.computeVertexNormals();
  const crowns = new InstancedMesh(geo, skin('leaf'), spots.length * 3), trunks = new InstancedMesh(new CylinderGeometry(0.1, 0.17, 2.4, 6), skin('bark'), spots.length), c = new Color();
  spots.forEach(([x, z, k], i) => {
    const y = s(Math.hypot(x, z + 4), 20, 65) * (6.5 + wave(x, z) * 4.5) - 0.2;
    o.rotation.set(0, r() * 6, 0); o.position.set(x, y + 1.2 * k, z); o.scale.setScalar(k); o.updateMatrix(); trunks.setMatrixAt(i, o.matrix);
    for (let j = 0; j < 3; j++) { o.position.set(x + (r() - 0.5) * 1.5 * k, y + (2.6 + r() * 1.3) * k, z + (r() - 0.5) * 1.5 * k); o.scale.setScalar((1.0 + r() * 0.6) * k); o.updateMatrix(); crowns.setMatrixAt(i * 3 + j, o.matrix); crowns.setColorAt(i * 3 + j, c.setHSL(0.24 + r() * 0.05, 0.3, 0.42 + r() * 0.25)); }
  });
  crowns.castShadow = crowns.receiveShadow = true;
  crowns.frustumCulled = trunks.frustumCulled = false;
  g.add(crowns, trunks);
  return g;
}

/** Open holes, heaps, crosses and the covered cart beside the churchyard. */
export class PitField extends Outdoor {
  readonly graves: { group: Group; floor: Mesh; heap: Mesh; body: Group; cover: Mesh; prints: Group }[] = [];
  readonly cart = prop('coveredcart', 4.6, 0, -2.4, -0.9);
  readonly spade = prop('spade', 0, 0, 0, 0);
  private readonly mist = new Specks(46, new Vector3(26, 0.9, 16), new Vector3(0.16, 0, 0.02), '#8fa8a6', 1.9, 0.07);
  static readonly HOLE = { w: 0.95, l: 2.1 };

  constructor() {
    super();
    this.reach = 9;
    const { w, l } = PitField.HOLE, xs = [-2.6, 0, 2.6].slice(0, GRAVES);
    this.group.add(downs(16, (x, z) => (1 - s(Math.hypot(x * 0.7, z), 3.6, 7)) * 0.95, [0.17, 0.21, 0.10]));
    const flat = this.group.children.at(-1)!; flat.position.y = -0.03;
    // The dug ground is a finer sheet with real holes.
    const g = land(12, 80, (x, z) => { if (xs.some((q) => Math.abs(x - q) < w / 2 && Math.abs(z) < l / 2)) return null; const e = s(Math.hypot(x, z * 1.1), 4.6, 5.9); return { y: 0.02 - e * 0.09 + wave(x * 9, z * 9) * 0.012, c: lerp([0.24, 0.17, 0.11], [0.19, 0.20, 0.10], e) }; });
    this.group.add(g); flat.position.y = -0.05;
    const under = flat as Mesh, pos = under.geometry.getAttribute('position'); // sinks the wide ground below the holes
    for (let i = 0; i < pos.count; i++) if (Math.hypot(pos.getX(i), pos.getZ(i)) < 5.6) pos.setY(i, -3);
    under.geometry.computeVertexNormals();
    const soil = new MeshStandardMaterial({ map: skin('earth').map, bumpMap: skin('earth').bumpMap, bumpScale: 3, color: '#8a705a', roughness: 1 });
    const lump = (sx: number, sy: number, sz: number, seed: number): Mesh => { const q = seeded(seed), geo = new SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), p = geo.getAttribute('position'); for (let i = 0; i < p.count; i++) { const n = 1 + (Math.sin(p.getX(i) * 9 + seed) * Math.cos(p.getZ(i) * 8) + q() * 0.4) * 0.1; p.setXYZ(i, p.getX(i) * n * sx, p.getY(i) * n * sy, p.getZ(i) * n * sz); } geo.computeVertexNormals(); const m = new Mesh(geo, soil); m.castShadow = m.receiveShadow = true; return m; };
    xs.forEach((x, i) => {
      const group = new Group(); group.position.set(x, 0, 0);
      const floor = new Mesh(new BoxGeometry(w + 0.3, 0.1, l + 0.3), soil); floor.receiveShadow = true;
      const walls = new Mesh(new BoxGeometry(w + 0.24, 2.2, l + 0.24), soil); (walls.material as MeshStandardMaterial).side = 2; walls.position.y = -1.1; walls.geometry.setIndex([...walls.geometry.index!.array].filter((_, n) => Math.floor(n / 6) !== 2)); walls.receiveShadow = true;
      const heap = lump(0.5, 0.42, 1.0, i + 3); heap.position.set(-1.05, 0, 0); heap.scale.setScalar(0.01);
      const body = prop('shroud', 0, 0, 0, 0, 1); body.visible = false;
      const cover = lump(w * 0.55, 0.3, l * 0.55, i + 9); cover.visible = false;
      const prints = pawPrints(i + 1); prints.visible = false;
      group.add(floor, walls, heap, body, cover, prints);
      this.group.add(group);
      this.graves.push({ group, floor, heap, body, cover, prints });
      this.setDepth(i, 0);
    });
    const k = new Kit();
    church(k, -17, -31, 0.5, 1.15);
    this.group.add(k.build(), this.cart, this.spade);
    this.group.add(woods([[14, -30, 6], [22, -22, 5], [-28, -24, 6]]));
    const bare = new Kit(); bareTree(bare, -6.8, -5.4, 6.4, 5); bareTree(bare, 11, -11, 5.4, 8); this.group.add(bare.build());
    const r = seeded(4);
    for (let i = 0; i < 13; i++) { const c = prop('graveCross', -7.6 + (i % 7) * 1.25 + r() * 0.3, 0, -4.6 - Math.floor(i / 7) * 1.7 - r() * 0.4, (r() - 0.5) * 0.5, 0.9 + r() * 0.25); c.rotation.z = (r() - 0.5) * 0.16; this.group.add(c); const h = lump(0.42, 0.16, 0.85, i + 20); h.position.set(c.position.x, 0, c.position.z + 0.95); this.group.add(h); }
    this.group.add(blades(380, () => { const a = r() * 6.3, d = 5.4 + r() * 7; return [Math.cos(a) * d * 1.2, -0.03, Math.sin(a) * d, 0.6 + r()]; }, 0.24, '#4d5730'), this.mist.points);
  }
  /** Feet down to a floor that sinks as you dig. */
  setDepth(i: number, feet: number): void {
    const g = this.graves[i]!; g.floor.position.y = -0.03 - feet * 0.3; g.body.position.y = g.floor.position.y + 0.06;
    g.heap.scale.setScalar(Math.max(0.01, Math.min(1, 0.35 + feet * 0.11) * (feet > 0.05 ? 1 : 0.01)));
  }
  protected override lights(t: TimeOfDay): Light { const l = OUTDOOR[t]; return t === 'night' ? { ...l, fog: [7, 46], fill: 0.9 } : { ...l, fog: [9, 60] }; }
  /** 1 is the start of the evening, 0 is dark. */
  setLight(v: number): void { this.sun.intensity = 0.25 + v * 2.1; this.hemi.intensity = 0.42 + v * 0.6; }
  override update(dt: number): void { super.update(dt); this.mist.update(this.clock); }
}

function bareTree(k: Kit, x: number, z: number, h: number, seed: number): void {
  const r = seeded(seed);
  const grow = (p: Vector3, d: Vector3, len: number, rad: number, depth: number): void => {
    let a = p.clone(), dir = d.clone();
    for (let i = 0; i < 4; i++) { const b = a.clone().addScaledVector(dir, len / 4); k.beam(a.x, a.y, a.z, b.x, b.y, b.z, rad * 2 * (1 - i * 0.12), 'bark'); a = b; dir = dir.clone().add(new Vector3(r() - 0.5, (r() - 0.4) * 0.6, r() - 0.5).multiplyScalar(0.7)).normalize(); }
    if (depth) for (let i = 0; i < 3; i++) { const t = r() * 6.3; grow(a, dir.clone().multiplyScalar(0.5).add(new Vector3(Math.cos(t), 0.2 + r() * 0.6, Math.sin(t))).normalize(), len * (0.55 + r() * 0.2), rad * 0.55, depth - 1); }
  };
  grow(new Vector3(x, -0.2, z), new Vector3(0.12, 1, 0), h * 0.42, h * 0.045, 3);
}

/** A line of paw prints and scattered earth. Nothing else is ever shown. */
function pawPrints(seed: number): Group {
  const g = new Group(), r = seeded(seed + 50), dark = new MeshStandardMaterial({ color: '#33241a', roughness: 1 });
  const pad = new SphereGeometry(1, 8, 6);
  for (let i = 0; i < 13; i++) {
    const q = i / 12, x = 0.5 + q * 1.1 + (i % 2 ? 0.1 : -0.1), z = 1.1 - q * 2.3 + (r() - 0.5) * 0.1, print = new Group();
    for (const [px, pz, ps] of [[0, 0, 0.05], [-0.05, -0.065, 0.024], [-0.018, -0.085, 0.024], [0.018, -0.085, 0.024], [0.05, -0.065, 0.024]] as const) { const m = new Mesh(pad, dark); m.position.set(px, 0.035, pz); m.scale.set(ps, 0.012, ps); print.add(m); }
    print.position.set(x, 0, z); print.rotation.y = -0.45 + r() * 0.3; print.scale.setScalar(1.7); g.add(print);
  }
  for (let i = 0; i < 16; i++) { const m = new Mesh(pad, dark); m.position.set((r() - 0.5) * 1.7, 0.03, (r() - 0.5) * 2.4); m.scale.setScalar(0.03 + r() * 0.06); m.castShadow = true; g.add(m); }
  return g;
}

/** Ripe corn in twelve strips, a broken fence and two empty cottages. */
export class CornField extends Outdoor {
  readonly strips: { group: Group; corn: InstancedMesh; sheaves: Group; centre: Vector3; state: 'ripe' | 'cut' | 'rotten' }[] = [];
  readonly rain = new Specks(700, new Vector3(14, 7, 12), new Vector3(0.6, -9, 0), '#b9d0d0', 0.045, 0.6);
  private wet = 0;

  constructor() {
    super();
    this.reach = 10;
    this.centre.set(0, 0, -2);
    this.group.add(downs(14, (x, z) => Math.max(1 - s(Math.abs(z - 2.2), 0.8, 1.7), 0.75 * (1 - s(Math.hypot(x * 0.6, z + 3), 4, 6))), [0.46, 0.38, 0.15]));
    const r = seeded(12), stubble = blades(420, () => [(r() - 0.5) * 11.4, 0, -6.4 + r() * 7, 0.7 + r() * 0.5], 0.13, '#b3924c'); this.group.add(stubble);
    for (let i = 0; i < STRIPS; i++) {
      const col = i % 6, row = Math.floor(i / 6), x = (col - 2.5) * 1.75, z = -0.9 - row * 2.7, group = new Group();
      group.position.set(x, 0, z);
      const corn = blades(46, () => [(r() - 0.5) * 1.35, 0, (r() - 0.5) * 2.0, 0.85 + r() * 0.3], 1.0, '#d3a44a', true); corn.castShadow = true;
      const sheaves = new Group(); for (const [sx, sz] of [[-0.32, 0.4], [0.3, 0.1], [-0.05, -0.55]] as const) sheaves.add(prop('sheaf', sx, 0, sz, r() * 3, 0.8));
      sheaves.visible = false; group.add(corn, sheaves); this.group.add(group);
      this.strips.push({ group, corn, sheaves, centre: new Vector3(x, 0.6, z), state: 'ripe' });
    }
    // More corn, further off, that nobody will reach.
    this.group.add(blades(900, () => { const a = (r() - 0.5) * 2.5; const d = 10 + r() * 14; return [Math.sin(a) * d, s(d, 14, 59) * 2 - 0.05, -2 - Math.cos(a) * d, 0.9 + r() * 0.4]; }, 1.05, '#c2963f', true));
    const k = new Kit();
    cottage(k, -10.5, -13, 0.5, 5.4, 3.9, 11, true); cottage(k, 10.6, -14, -0.45, 5.4, 3.9, 12, true); cottage(k, 1.5, -26, 0.1, 5, 3.6, 13, true);
    church(k, -7, -36, 0.4, 1);
    this.group.add(k.build(), woods([[20, -24, 6], [-22, -22, 6], [8, -36, 6]]));
    this.group.add(prop('fence', -5.4, 0, 3.0, 0.05), prop('cart', 6.6, 0, 1.6, -0.7), this.rain.points);
    this.rain.points.visible = false; this.rain.points.position.set(0, 0, 0);
  }
  protected override lights(t: TimeOfDay): Light { return t === 'day' ? { ...OUTDOOR.day, sun: '#ffdf9c', low: '#f3dca4', top: '#9db9a8', fog: [16, 80] } : OUTDOOR[t]; }
  cut(i: number): void { const q = this.strips[i]!; if (q.state !== 'ripe') return; q.state = 'cut'; q.corn.visible = false; q.sheaves.visible = true; }
  /** Rain falls and everything left standing goes brown and flat. */
  storm(): void { this.rain.points.visible = true; this.wet = 0.001; for (const q of this.strips) if (q.state === 'ripe') q.state = 'rotten'; }
  override update(dt: number): void {
    super.update(dt);
    if (!this.wet) return;
    this.rain.update(this.clock);
    this.wet = Math.min(1, this.wet + dt * 0.3);
    this.sun.intensity = 3.1 - this.wet * 2.5; this.hemi.intensity = 1.35 - this.wet * 0.45;
    for (const q of this.strips) if (q.state === 'rotten') { q.corn.scale.y = 1 - this.wet * 0.55; q.corn.rotation.z = this.wet * 0.12; (q.corn.material as MeshStandardMaterial).color.set('#d3a44a').lerp(new Color('#5a4a34'), this.wet); }
  }
}

/** Picture 45, live: the flea on a rail with a candle, a cottage and somebody at the door. */
export class TitleScene extends Outdoor {
  private readonly flames: Flame[] = [];
  private readonly mist = new Specks(40, new Vector3(24, 1.4, 14), new Vector3(0.12, 0, 0), '#6fa3a0', 2.4, 0.07);
  constructor() {
    super();
    this.centre.set(0, 0, 0); this.reach = 9;
    this.group.add(downs(12, (x, z) => (1 - s(Math.abs(x + 0.3 - (z + 2) * 0.12), 0.5, 1.4)) * 0.8, [0.15, 0.22, 0.13]));
    const k = new Kit(); cottage(k, 0.1, -7.4, 0.12, 5.8, 4, 21); cottage(k, 4.6, -9.4, -0.3, 4.6, 3.6, 22);
    bareTree(k, -6.4, -5.5, 6.8, 3); bareTree(k, -9.5, -10, 6, 6); bareTree(k, 9.2, -8, 6.4, 9);
    k.beam(-0.9, 0.62, 2.35, 3.6, 0.98, 1.75, 0.17, 'bark'); k.beam(2.9, -0.1, 1.85, 3.0, 1.7, 1.8, 0.15, 'bark');
    this.group.add(k.build(), woods([[-18, -22, 7], [17, -24, 7]]));
    const c = prop('candle', 0.42, 0.82, 2.17, 0, 0.62), f = new Flame(0.03, 2.2, 5); f.group.position.set(0.42, 1.07, 2.17);
    const g = new Flame(0.03, 1.8, 5); g.group.position.set(-0.62, 1.22, -4.35);
    this.flames.push(f, g);
    const r = seeded(31);
    this.group.add(c, f.group, g.group, blades(420, () => { const x = (r() - 0.5) * 16, z = 2.6 - r() * 8; return [x, 0, z, 0.9 + r() * 1.2]; }, 0.32, '#3f5a3a'), this.mist.points, prop('fence', -4.4, 0, -4.1, 0.2), prop('barrel', 1.6, 0, -4.8, 0));
  }
  override update(dt: number): void { super.update(dt); for (const f of this.flames) f.update(dt); if (!this.still) this.mist.update(this.clock); }
}
export { xf };
