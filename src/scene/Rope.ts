import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DynamicDrawUsage, Mesh, MeshStandardMaterial, Vector3 } from 'three';

const RINGS = 56, SIDES = 6, R = 0.017;
const p = new Vector3(), tan = new Vector3(), a = new Vector3(), b = new Vector3(), n = new Vector3();

/** A length of rope whose shape is redrawn every frame, so hands can really work it. */
export class Rope {
  readonly mesh: Mesh;
  private readonly curve: CatmullRomCurve3;
  private readonly pos: BufferAttribute;
  private readonly nor: BufferAttribute;
  /** Points along the rope, in the world. Move them, then call update. */
  readonly points: Vector3[];

  constructor(count: number) {
    this.points = Array.from({ length: count }, () => new Vector3());
    this.curve = new CatmullRomCurve3(this.points, false, 'centripetal');
    const verts = RINGS * SIDES, g = new BufferGeometry(), index: number[] = [], shade = new Float32Array(verts * 3), pale = new Color('#c9ab72'), dark = new Color('#7d6238');
    this.pos = new BufferAttribute(new Float32Array(verts * 3), 3).setUsage(DynamicDrawUsage); this.nor = new BufferAttribute(new Float32Array(verts * 3), 3).setUsage(DynamicDrawUsage);
    for (let i = 0; i < RINGS; i++) for (let j = 0; j < SIDES; j++) {
      ((i + j) % 3 ? pale : dark).toArray(shade, (i * SIDES + j) * 3); // the twist of the strands
      if (i < RINGS - 1) { const q = i * SIDES + j, r = i * SIDES + ((j + 1) % SIDES); index.push(q, q + SIDES, r, r, q + SIDES, r + SIDES); }
    }
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('color', new BufferAttribute(shade, 3)); g.setIndex(index);
    this.mesh = new Mesh(g, new MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    this.mesh.frustumCulled = false; this.mesh.castShadow = true;
  }
  update(): void {
    for (let i = 0; i < RINGS; i++) {
      const t = i / (RINGS - 1); this.curve.getPoint(t, p); this.curve.getTangent(t, tan);
      a.set(0.13, 0.2, 1).cross(tan).normalize(); b.crossVectors(tan, a);
      for (let j = 0; j < SIDES; j++) { const w = (j / SIDES) * Math.PI * 2, k = i * SIDES + j; n.copy(a).multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w)); this.nor.setXYZ(k, n.x, n.y, n.z); this.pos.setXYZ(k, p.x + n.x * R, p.y + n.y * R, p.z + n.z * R); }
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}
