import {
  BoxGeometry, BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, Euler, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, Vector3,
} from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { boards, earth, ground, oak, plaster, stone, thatch, wool, type Surface } from './textures';

export type Skin = 'oak' | 'plaster' | 'stone' | 'thatch' | 'boards' | 'earth' | 'lead' | 'leaf' | 'glow' | 'wool' | 'dark' | 'wax' | 'bark';
const made = new Map<string, MeshStandardMaterial>();
const surfaces = new Map<string, Surface>();
const surf = (n: string, f: () => Surface): Surface => { let s = surfaces.get(n); if (!s) surfaces.set(n, (s = f())); return s; };

/** Building materials, made once and shared by every scene. */
export function skin(n: Skin): MeshStandardMaterial {
  let m = made.get(n);
  if (m) return m;
  const mat = (s: Surface, bump: number, color = '#ffffff', roughness = 0.92): MeshStandardMaterial => new MeshStandardMaterial({ map: s.map, bumpMap: s.bump, bumpScale: bump, color, roughness });
  m = {
    oak: () => mat(surf('oak', oak), 1.6, '#e2cbb4', 0.85), bark: () => mat(surf('oak', oak), 3, '#a89a90'), plaster: () => mat(surf('plaster', plaster), 1.4, '#fff4e2'), stone: () => mat(surf('stone', stone), 2.6),
    thatch: () => mat(surf('thatch', thatch), 3.4), boards: () => mat(surf('boards', boards), 2), earth: () => mat(surf('earth', earth), 2.2), lead: () => mat(surf('boards', boards), 1.4, '#9fb0bd', 0.6),
    leaf: () => mat(surf('ground', ground), 3, '#4c6136'), wool: () => mat(surf('wool', wool), 3), dark: () => new MeshStandardMaterial({ color: '#241a15', roughness: 1 }),
    glow: () => new MeshStandardMaterial({ color: '#6a4a26', emissive: '#ffa545', emissiveIntensity: 0, roughness: 0.6 }), wax: () => new MeshStandardMaterial({ color: '#e9cf98', roughness: 0.5, emissive: '#7a3a10', emissiveIntensity: 0.6 }),
  }[n]();
  made.set(n, m);
  return m;
}
export const groundSkin = (): MeshStandardMaterial => { const s = surf('ground', ground); return new MeshStandardMaterial({ map: s.map, bumpMap: s.bump, bumpScale: 2.4, vertexColors: true, roughness: 1 }); };

const M = new Matrix4(), P = new Vector3(), Q = new Quaternion(), S = new Vector3(1, 1, 1), E3 = new Euler();
export const xf = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Matrix4 => M.clone().compose(P.set(x, y, z), Q.setFromEuler(E3.set(rx, ry, rz)), S);

/** Scales texture co-ordinates to real size by looking at which way each face points. */
export function worldUV(g: BufferGeometry, scale: number, alongLong = false): BufferGeometry {
  const f = g.index ? g.toNonIndexed() : g;
  const p = f.getAttribute('position'), uv = new BufferAttribute(new Float32Array(p.count * 2), 2);
  f.computeBoundingBox();
  const d = f.boundingBox!.getSize(new Vector3());
  const long = d.x >= d.y && d.x >= d.z ? 0 : d.y >= d.z ? 1 : 2;
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    const n = b.clone().sub(a).cross(c.clone().sub(a));
    const ax = Math.abs(n.x) > Math.abs(n.y) && Math.abs(n.x) > Math.abs(n.z) ? 0 : Math.abs(n.y) > Math.abs(n.z) ? 1 : 2;
    [a, b, c].forEach((v, k) => {
      const q = [v.x, v.y, v.z];
      let u = ax === 0 ? q[2]! : q[0]!, w = ax === 1 ? q[2]! : q[1]!;
      if (alongLong) { w = q[long]!; u = ax === long ? q[(long + 1) % 3]! : q[3 - ax - long]!; u *= 0.7; w *= 0.45; }
      uv.setXY(i + k, u * scale, w * scale);
    });
  }
  f.setAttribute('uv', uv);
  return f;
}

/** Collects many simple shapes and joins them into one mesh for each material. */
export class Kit {
  private readonly parts = new Map<Skin, BufferGeometry[]>();
  readonly base = new Matrix4();
  add(s: Skin, g: BufferGeometry, m?: Matrix4): this {
    let f = g.index ? g.toNonIndexed() : g;
    if (f === g) f = g.clone();
    if (m) f.applyMatrix4(m);
    f.applyMatrix4(this.base);
    for (const k of Object.keys(f.attributes)) if (!['position', 'normal', 'uv'].includes(k)) f.deleteAttribute(k);
    const l = this.parts.get(s); if (l) l.push(f); else this.parts.set(s, [f]);
    return this;
  }
  box(s: Skin, w: number, h: number, d: number, x: number, y: number, z: number, r: [number, number, number] = [0, 0, 0], uv = 0.5): this {
    return this.add(s, worldUV(new BoxGeometry(w, h, d), uv, s === 'oak' || s === 'bark'), xf(x, y, z, ...r));
  }
  /** A timber from one point to another. */
  beam(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w = 0.18, s: Skin = 'oak'): this {
    const a = new Vector3(ax, ay, az), b = new Vector3(bx, by, bz), d = b.clone().sub(a), l = d.length();
    const g = worldUV(new BoxGeometry(w, l, w), 1.2, true);
    const m = new Matrix4().compose(a.add(b).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()), new Vector3(1, 1, 1));
    return this.add(s, g, m);
  }
  build(): Group {
    const g = new Group();
    for (const [s, l] of this.parts) { const m = new Mesh(mergeGeometries(l), skin(s)); m.castShadow = s !== 'glow'; m.receiveShadow = true; m.name = s; g.add(m); }
    return g;
  }
}

export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** A thick, sagging thatched roof over a w by d house, ridge along x. hole leaves the rafters showing. */
function roof(k: Kit, w: number, d: number, eave: number, ridge: number, r: () => number, hole = false): void {
  const over = 0.45, nx = 18, ny = 9;
  for (const side of [1, -1]) {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    const at = (i: number, j: number, inner: number): [number, number, number] => {
      const u = i / nx, v = j / ny, x = (u - 0.5) * (w + over * 2);
      const sag = Math.sin(u * Math.PI) * 0.16 * (1 - v * 0.2), lump = inner ? 0 : (r() - 0.5) * 0.07;
      const z = side * (1 - v) * (d / 2 + over) * (1 + 0.05 * Math.sin(v * Math.PI));
      return [x, eave - 0.42 + (ridge - eave + 0.62) * v ** 0.93 - sag + lump - inner * 0.3, z];
    };
    for (const inner of [0, 1]) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { pos.push(...at(i, j, inner)); uv.push((i / nx) * (w + 1) * 0.5, (j / ny) * d * 0.45); }
    const row = nx + 1, layer = row * (ny + 1);
    const quad = (a: number, b: number, c: number, e: number): void => { if (side > 0) idx.push(a, b, c, a, c, e); else idx.push(a, c, b, a, e, c); };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      if (hole && side > 0 && i > 8 && i < 15 && j > 2 && j < 8 && !(i === 9 && j === 3)) continue;
      const a = j * row + i;
      quad(a, a + 1, a + row + 1, a + row); quad(layer + a, layer + a + row, layer + a + row + 1, layer + a + 1);
    }
    for (let i = 0; i < nx; i++) quad(i, layer + i, layer + i + 1, i + 1);
    for (let j = 0; j < ny; j++) { const a = j * row, b = a + nx; quad(a, a + row, layer + a + row, layer + a); quad(b, layer + b, layer + b + row, b + row); }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(idx); g.computeVertexNormals();
    k.add('thatch', g);
  }
  const rg = new CylinderGeometry(0.24, 0.24, w + over * 2, 9, 12); // the ridge roll
  const p = rg.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + (r() - 0.5) * 0.04);
  for (let i = 0; i < p.count; i++) { const u = p.getY(i) / (w + over * 2) + 0.5; p.setX(i, p.getX(i) + Math.sin(u * Math.PI) * 0.14); }
  rg.computeVertexNormals();
  k.add('thatch', rg, xf(0, ridge + 0.13, 0, 0, 0, Math.PI / 2));
  if (hole) for (let i = 0; i < 5; i++) { const x = -0.1 + i * 0.55; k.beam(x, eave - 0.3, d / 2 + 0.3, x, ridge, 0, 0.09); }
}

/** A timber-framed cottage about w by d metres, door towards +z. */
export function cottage(k: Kit, x: number, z: number, turn: number, w = 5.4, d = 3.9, seed = 1, hole = false): void {
  const r = seeded(seed), keep = k.base.clone();
  k.base.multiply(xf(x, 0, z, 0, turn, 0));
  const h = 2.15, ridge = h + d * 0.62, door = -w * 0.18;
  k.box('stone', w + 0.14, 0.36, d + 0.14, 0, 0.18, 0);
  k.box('plaster', w - 0.06, h, d - 0.06, 0, h / 2, 0, [0, 0, 0], 0.3);
  for (const s of [-1, 1]) { // gable ends
    const g = new BufferGeometry();
    const X = s * (w / 2 - 0.03);
    g.setAttribute('position', new BufferAttribute(new Float32Array(s > 0 ? [X, h, d / 2, X, h, -d / 2, X, ridge, 0] : [X, h, -d / 2, X, h, d / 2, X, ridge, 0]), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, d * 0.3, 0, d * 0.15, (ridge - h) * 0.3]), 2)); g.computeVertexNormals();
    k.add('plaster', g);
    k.beam(X, h, d / 2, X, ridge, 0, 0.17).beam(X, h, -d / 2, X, ridge, 0, 0.17).beam(X, h, -d / 2, X, h, d / 2, 0.19).beam(X, 0.3, 0, X, ridge, 0, 0.16);
    k.beam(X, 0.35, d / 2 - 0.2, X, h, 0.1, 0.13).beam(X, 0.35, -d / 2 + 0.2, X, h, -0.1, 0.13);
  }
  for (const s of [-1, 1]) {
    const Z = s * (d / 2 - 0.02);
    k.beam(-w / 2, h, Z, w / 2, h, Z, 0.2).beam(-w / 2, 0.42, Z, w / 2, 0.42, Z, 0.17);
    for (let i = 0; i <= 5; i++) { const px = -w / 2 + (i * w) / 5; k.beam(px, 0.3, Z, px + (r() - 0.5) * 0.06, h, Z, i % 5 ? 0.15 : 0.22); }
    k.beam(-w / 2 + 0.1, 0.5, Z, -w / 2 + w / 5, h, Z, 0.13).beam(w / 2 - 0.1, 0.5, Z, w / 2 - w / 5, h, Z, 0.13);
  }
  const f = d / 2;
  k.box('dark', 0.95, 1.75, 0.1, door, 0.92, f + 0.0).box('boards', hole ? 0.3 : 0.85, 1.7, 0.08, door - (hole ? 0.4 : 0), 0.9, f + 0.05, [0, hole ? 1 : 0, 0], 0.9);
  k.beam(door - 0.52, 0, f + 0.05, door - 0.52, 1.85, f + 0.05, 0.16).beam(door + 0.52, 0, f + 0.05, door + 0.52, 1.85, f + 0.05, 0.16).beam(door - 0.66, 1.85, f + 0.05, door + 0.66, 1.85, f + 0.05, 0.18);
  for (const wx of [w * 0.24, -w * 0.42]) {
    k.box(hole ? 'dark' : 'glow', 0.6, 0.55, 0.06, wx, 1.35, f + 0.02);
    k.beam(wx - 0.36, 1.05, f + 0.05, wx + 0.36, 1.05, f + 0.05, 0.1).beam(wx - 0.36, 1.66, f + 0.05, wx + 0.36, 1.66, f + 0.05, 0.1).beam(wx, 1.05, f + 0.06, wx, 1.66, f + 0.06, 0.05).beam(wx - 0.33, 1.05, f + 0.05, wx - 0.33, 1.66, f + 0.05, 0.08).beam(wx + 0.33, 1.05, f + 0.05, wx + 0.33, 1.66, f + 0.05, 0.08);
  }
  roof(k, w, d, h, ridge, r, hole);
  k.base.copy(keep);
}

const lancet = (k: Kit, x: number, y: number, z: number, ry: number, s = 1): void => {
  const keep = k.base.clone();
  k.base.multiply(xf(x, y, z, 0, ry, 0));
  k.box('glow', 0.42 * s, 1.3 * s, 0.06, 0, 0, 0).add('glow', new CylinderGeometry(0.21 * s, 0.21 * s, 0.06, 12), xf(0, 0.65 * s, 0, Math.PI / 2, 0, 0));
  k.box('stone', 0.14, 1.4 * s, 0.16, -0.29 * s, 0, 0.02).box('stone', 0.14, 1.4 * s, 0.16, 0.29 * s, 0, 0.02).box('stone', 0.9 * s, 0.12, 0.24, 0, -0.72 * s, 0.03).box('dark', 0.03, 1.5 * s, 0.09, 0, 0.05, 0);
  for (const a of [-1, 1]) k.box('stone', 0.14, 0.45 * s, 0.16, a * 0.17 * s, 0.86 * s, 0.02, [0, 0, a * 0.75]);
  k.base.copy(keep);
};

/** The little church of picture 29: squat, mossy, with a battlemented tower. */
export function church(k: Kit, x: number, z: number, turn: number, size = 1): void {
  const keep = k.base.clone();
  k.base.multiply(xf(x, 0, z, 0, turn, 0)).multiply(new Matrix4().makeScale(size, size, size));
  k.box('stone', 5, 3.6, 9, 0, 1.8, -2, [0, 0, 0], 0.28);
  const g = new CylinderGeometry(0.01, 3.1, 3.0, 4, 1); g.rotateY(Math.PI / 4);
  for (const s of [-1, 1]) k.add('lead', worldUV(new BoxGeometry(3.95, 0.16, 9.7), 0.4), xf(s * 1.42, 4.72, -2, 0, 0, -s * 0.86));
  for (const zz of [2.45, -6.45]) { const t = new BufferGeometry(); t.setAttribute('position', new BufferAttribute(new Float32Array(zz > 0 ? [-2.5, 3.6, zz, 2.5, 3.6, zz, 0, 6.1, zz] : [2.5, 3.6, zz, -2.5, 3.6, zz, 0, 6.1, zz]), 3)); t.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1.4, 0, 0.7, 0.8]), 2)); t.computeVertexNormals(); k.add('stone', t); }
  k.box('stone', 2.9, 9.2, 2.9, -0.2, 4.6, -6.6, [0, 0, 0], 0.28).box('stone', 3.2, 0.24, 3.2, -0.2, 8.6, -6.6);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const o = -1.2 + i * 0.8; k.box('stone', 0.46, 0.6, 0.3, -0.2 + o, 9.4, -6.6 + s * 1.4).box('stone', 0.3, 0.6, 0.46, -0.2 + s * 1.4, 9.4, -6.6 + o); }
  for (const s of [-1, 1]) for (const zz of [1.9, -1, -3.8]) k.box('stone', 0.5, 2.6, 0.6, s * 2.65, 1.3, zz).box('stone', 0.4, 0.7, 0.5, s * 2.6, 2.7, zz, [0, 0, s * 0.5]);
  lancet(k, 0, 4.0, 2.5, 0, 0.9); lancet(k, -1.5, 3.0, 2.5, 0, 0.8); lancet(k, 1.5, 3.0, 2.5, 0, 0.8); lancet(k, -0.2, 7.4, -5.13, 0, 0.7);
  for (const s of [-1, 1]) for (const zz of [0.5, -2.4]) lancet(k, s * 2.5, 2.2, zz, s * Math.PI / 2, 1);
  // porch
  k.box('boards', 0.12, 2.1, 1.5, -1.05, 1.05, 3.2).box('boards', 0.12, 2.1, 1.5, 1.05, 1.05, 3.2).box('dark', 1.6, 2.2, 0.1, 0, 1.1, 2.55).box('boards', 1.35, 2.1, 0.1, 0, 1.05, 2.62, [0, 0, 0], 0.8);
  for (const s of [-1, 1]) k.add('lead', worldUV(new BoxGeometry(1.65, 0.12, 1.9), 0.5), xf(s * 0.6, 2.55, 3.2, 0, 0, -s * 0.8)).beam(s * 1.1, 0, 3.95, s * 1.05, 2.2, 3.95, 0.18).beam(s * 1.25, 2.05, 3.98, 0, 3.25, 3.98, 0.16);
  k.box('stone', 2.2, 0.14, 0.7, 0, 0.07, 4.2);
  k.base.copy(keep);
}

/** A bare or leafy tree. */
export function tree(k: Kit, x: number, z: number, h: number, seed: number, leafy = true): void {
  const r = seeded(seed), keep = k.base.clone();
  k.base.multiply(xf(x, 0, z, 0, r() * 6, 0));
  const grow = (p: Vector3, d: Vector3, len: number, rad: number, depth: number): void => {
    let a = p.clone();
    for (let i = 0; i < 3; i++) {
      const b = a.clone().addScaledVector(d, len / 3);
      const g = new CylinderGeometry(rad * (1 - (i + 1) * 0.12), rad * (1 - i * 0.12) * 1.02, len / 3 + rad * 0.5, depth > 2 ? 9 : 5);
      const m = new Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d), new Vector3(1, 1, 1));
      k.add('bark', g, m);
      a = b; d = d.clone().add(new Vector3(r() - 0.5, (r() - 0.35) * 0.5, r() - 0.5).multiplyScalar(0.55)).normalize();
    }
    if (depth <= 0) return;
    const n = depth > 2 ? 4 : 3;
    for (let i = 0; i < n; i++) { const t = r() * 6.3, up = 0.25 + r() * 0.7; grow(a.clone(), d.clone().multiplyScalar(0.55).add(new Vector3(Math.cos(t), up, Math.sin(t))).normalize(), len * (0.55 + r() * 0.2), rad * 0.52, depth - 1); }
  };
  grow(new Vector3(0, -0.1, 0), new Vector3((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3).normalize(), h * 0.42, h * 0.055, leafy ? 1 : 3);
  if (leafy) for (let i = 0; i < 9; i++) {
    let g: BufferGeometry = mergeVertices(new IcosahedronGeometry(h * (0.17 + r() * 0.1), 2).deleteAttribute('normal').deleteAttribute('uv'));
    const p = g.getAttribute('position');
    for (let j = 0; j < p.count; j++) { const s = 0.78 + r() * 0.44; p.setXYZ(j, p.getX(j) * s, p.getY(j) * s * 0.85, p.getZ(j) * s); }
    g.computeVertexNormals(); g = worldUV(g, 0.9);
    const t = r() * 6.3, q = r() * h * 0.26;
    k.add('leaf', g, xf(Math.cos(t) * q, h * (0.55 + r() * 0.32), Math.sin(t) * q));
  }
  k.base.copy(keep);
}

/** Clumps of grass or standing corn, drawn as one instanced mesh. */
export function blades(count: number, spot: (i: number) => [number, number, number, number], tall: number, color: string, ears = false): InstancedMesh {
  const parts: BufferGeometry[] = [];
  const r = seeded(count + 7);
  for (let i = 0; i < (ears ? 7 : 6); i++) {
    const h = tall * (0.7 + r() * 0.45), lean = (r() - 0.5) * 0.35, t = r() * 6.3, d = r() * tall * (ears ? 0.16 : 0.22);
    const g = new ConeGeometry(tall * (ears ? 0.012 : 0.03), h, 3, 1, true).translate(0, h / 2, 0);
    parts.push(g.applyMatrix4(xf(Math.cos(t) * d, 0, Math.sin(t) * d, lean, r() * 6, lean)));
    if (ears) parts.push(new ConeGeometry(tall * 0.045, tall * 0.24, 5, 1, true).translate(0, h + tall * 0.04, 0).applyMatrix4(xf(Math.cos(t) * d, 0, Math.sin(t) * d, lean, r() * 6, lean)));
  }
  const m = new InstancedMesh(mergeGeometries(parts), new MeshStandardMaterial({ color, roughness: 0.95 }), count);
  const o = new Object3D();
  for (let i = 0; i < count; i++) { const [x, y, z, s] = spot(i); o.position.set(x, y, z); o.rotation.y = i * 2.4; o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
  m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
}

/** A square of ground with its own height and colour at every point. Return null from `at` to leave a hole. */
export function land(size: number, n: number, at: (x: number, z: number) => { y: number; c: [number, number, number] } | null, uv = 0.45): Mesh {
  const g = new PlaneGeometry(size, size, n, n).rotateX(-Math.PI / 2);
  const p = g.getAttribute('position'), u = g.getAttribute('uv') as BufferAttribute, col = new Float32Array(p.count * 3), gone = new Set<number>();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), v = at(x, z);
    if (!v) gone.add(i);
    p.setY(i, v?.y ?? 0); col.set(v?.c ?? [0.2, 0.15, 0.1], i * 3); u.setXY(i, x * uv, z * uv);
  }
  g.setAttribute('color', new BufferAttribute(col, 3));
  if (gone.size) { const old = g.index!.array, keep: number[] = []; for (let i = 0; i < old.length; i += 3) if (!gone.has(old[i]!) && !gone.has(old[i + 1]!) && !gone.has(old[i + 2]!)) keep.push(old[i]!, old[i + 1]!, old[i + 2]!); g.setIndex(keep); }
  g.computeVertexNormals();
  const m = new Mesh(g, groundSkin());
  m.receiveShadow = true;
  return m;
}
