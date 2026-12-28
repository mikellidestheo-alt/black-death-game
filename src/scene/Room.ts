import {
  AdditiveBlending, BoxGeometry, BufferAttribute, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, Fog, Group,
  HemisphereLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, PointLight, ShaderMaterial, type Scene,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Mood } from '../core/Graphics';
import { earth, oak, plaster, type Surface } from './textures';

export type TimeOfDay = 'day' | 'night';

/** Room size in metres. The flea test and the sickroom share this shell. */
export const ROOM = { width: 5.2, depth: 4.4, height: 2.5 } as const;
const WINDOW = { x: 0.7, y: 1.5, w: 0.75, h: 0.75 };

const LIGHT: Record<TimeOfDay, {
  sky: string; ground: string; fill: number; sun: string; sunPower: number; key: string; keyPower: number; candle: number; shaft: string; shaftPower: number; window: string; back: string; mood: Mood;
}> = {
  day: {
    sky: '#cfe6df', ground: '#6b4a30', fill: 1.15, sun: '#fff0cf', sunPower: 3.4, key: '#ffe2b8', keyPower: 1.5, candle: 1.6, shaft: '#d8f2e6', shaftPower: 0.2, window: '#c9f0e6', back: '#2b2119',
    mood: { exposure: 1.05, shadowTint: [0.95, 0.99, 1.05], highlightTint: [1.06, 1.02, 0.94], vignette: 0.24, bloom: 0.2 },
  },
  night: {
    sky: '#3f8286', ground: '#1f2a2c', fill: 1.0, sun: '#7fd6d6', sunPower: 1.7, key: '#ffb873', keyPower: 0.55, candle: 4.6, shaft: '#6fcfcb', shaftPower: 0.26, window: '#7ddcd6', back: '#10201f',
    mood: { exposure: 1.2, shadowTint: [0.86, 1.0, 1.08], highlightTint: [1.1, 1.0, 0.86], vignette: 0.34, bloom: 0.34 },
  },
};

function standard(s: Surface, rough: number, bump: number, tint = '#ffffff'): MeshStandardMaterial {
  return new MeshStandardMaterial({ map: s.map, bumpMap: s.bump, bumpScale: bump, roughness: rough, color: tint });
}

/** Rewrites a geometry's UVs so textures keep their real size on every piece. */
function worldUV(g: BoxGeometry | PlaneGeometry, su: number, sv: number): void {
  const uv = g.getAttribute('uv') as BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
}

/** An empty timber-framed room with one light rig that can be set to day or night. */
export class Room {
  readonly group = new Group();
  private readonly hemi = new HemisphereLight();
  private readonly sun = new DirectionalLight();
  private readonly key = new DirectionalLight();
  private readonly candle = new PointLight('#ffae5e', 1, 9, 1.8);
  private readonly shaft: ShaderMaterial;
  private readonly pane = new MeshBasicMaterial();
  private readonly flame: Mesh;
  private candlePower = 1;
  private time = 0;
  still = false;

  constructor(private readonly scene: Scene) {
    const wall = standard(plaster(), 0.95, 1.4);
    const wood = standard(oak(), 0.8, 1.6);
    const floor = standard(earth(), 1, 2.2);
    const { width: W, depth: D, height: H } = ROOM;

    const add = (g: BoxGeometry | PlaneGeometry | CylinderGeometry, m: MeshStandardMaterial, x: number, y: number, z: number): Mesh => {
      const mesh = new Mesh(g, m);
      mesh.position.set(x, y, z);
      this.group.add(mesh);
      return mesh;
    };
    const panel = (w: number, h: number, scale: number, cx = 0, cy = 0): PlaneGeometry => {
      const g = new PlaneGeometry(w, h);
      const uv = g.getAttribute('uv') as BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, ((uv.getX(i) - 0.5) * w + cx) * scale, ((uv.getY(i) - 0.5) * h + cy) * scale);
      return g;
    };

    // Floor is bigger than the room so the open front never shows an edge.
    add(panel(12, 12, 0.55), floor, 0, 0, 2).rotation.x = -Math.PI / 2;

    // Back wall in four pieces around the window.
    const { x: wx, y: wy, w: ww, h: wh } = WINDOW;
    const z = -D / 2;
    const left = wx - ww / 2 + W / 2, right = W / 2 - wx - ww / 2;
    add(panel(left, H, 0.3, -W / 2 + left / 2, H / 2), wall, -W / 2 + left / 2, H / 2, z);
    add(panel(right, H, 0.3, W / 2 - right / 2, H / 2), wall, W / 2 - right / 2, H / 2, z);
    add(panel(ww, wy - wh / 2, 0.3, wx, (wy - wh / 2) / 2), wall, wx, (wy - wh / 2) / 2, z);
    add(panel(ww, H - wy - wh / 2, 0.3, wx, (H + wy + wh / 2) / 2), wall, wx, (H + wy + wh / 2) / 2, z);
    add(panel(8, H, 0.3), wall, -W / 2, H / 2, 1.8).rotation.y = Math.PI / 2;
    add(panel(8, H, 0.3), wall, W / 2, H / 2, 1.8).rotation.y = -Math.PI / 2;

    const beam = (w: number, h: number, d: number, x: number, y: number, bz: number, roll = 0): void => {
      const g = new BoxGeometry(w, h, d, 1, 1, 1);
      const long = Math.max(w, h, d);
      worldUV(g, 0.35, long * 0.5);
      if (w === long) { // turn the grain along sideways beams
        const uv = g.getAttribute('uv') as BufferAttribute;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i) * 1.4);
      }
      add(g, wood, x, y, bz).rotation.z = roll;
    };
    for (const s of [-1, 1]) {
      beam(0.24, H, 0.24, s * (W / 2 - 0.08), H / 2, z + 0.1);
      beam(0.26, H, 0.26, s * (W / 2 - 0.09), H / 2, 1.1);
      beam(0.17, 1.05, 0.15, s * (W / 2 - 0.42), H - 0.5, z + 0.12, s * 0.75);
    }
    // Boarded loft floor above, with joists
    const loft = add(panel(W, 8, 0.4), standard(oak(), 0.95, 1.2, '#6f5a4a'), 0, H, 1.8);
    loft.rotation.x = Math.PI / 2;
    for (let i = 0; i < 5; i++) {
      const g = new BoxGeometry(0.13, 0.15, D + 0.4);
      worldUV(g, 0.4, 1.6);
      add(g, wood, -1.9 + i * 0.95, H - 0.08, 0.05);
    }
    beam(W, 0.24, 0.24, 0, H - 0.12, z + 0.11);
    beam(W, 0.26, 0.26, 0, H - 0.1, 1.1);
    beam(W, 0.16, 0.12, 0, 0.08, z + 0.07);
    beam(0.15, H - 0.2, 0.12, -0.75, H / 2 - 0.1, z + 0.05);
    // Window frame and shutters
    beam(ww + 0.34, 0.14, 0.18, wx, wy + wh / 2 + 0.06, z + 0.08);
    beam(ww + 0.34, 0.14, 0.2, wx, wy - wh / 2 - 0.06, z + 0.09);
    for (const s of [-1, 1]) {
      beam(0.13, wh + 0.1, 0.17, wx + s * (ww / 2 + 0.06), wy, z + 0.08);
      const g = new BoxGeometry(ww / 2, wh, 0.04);
      worldUV(g, 0.8, 0.5);
      const shutter = add(g, wood, wx + s * (ww / 2 + 0.17), wy, z + 0.27);
      shutter.rotation.y = s * -1.15;
    }
    const pane = new Mesh(new PlaneGeometry(ww, wh), this.pane);
    pane.position.set(wx, wy, z - 0.02);
    this.group.add(pane);

    // Light shaft: a soft box of air from the window to the floor.
    this.shaft = new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
      uniforms: { uColor: { value: new Color() }, uPower: { value: 0.2 }, uTime: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uColor; uniform float uPower; uniform float uTime; varying vec2 vUv;
        void main(){ float side = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x);
          float streak = 0.75 + 0.25 * sin(vUv.x * 21.0 + sin(uTime * 0.2) * 0.8);
          gl_FragColor = vec4(uColor, side * streak * pow(clamp(vUv.y, 0.0, 1.0), 1.3) * uPower); }`,
    });
    for (let i = 0; i < 3; i++) this.group.add(this.shaftSheet(-0.22 + i * 0.22));

    // Candle on a bracket, on the left as in the night picture.
    const wax = new MeshStandardMaterial({ color: '#e9cf98', roughness: 0.5, emissive: '#7a3a10', emissiveIntensity: 0.5 });
    add(new CylinderGeometry(0.035, 0.045, 0.16, 14), wax, -W / 2 + 0.24, 1.12, -0.9);
    beam(0.36, 0.05, 0.26, -W / 2 + 0.2, 1.015, -0.9);
    this.flame = new Mesh(new ConeGeometry(0.018, 0.075, 10), new MeshBasicMaterial({ color: '#ffd68a' }));
    this.flame.position.set(-W / 2 + 0.24, 1.24, -0.9);
    this.candle.position.set(-W / 2 + 0.42, 1.32, -0.75);

    this.sun.position.set(1.5, 3.1, -3.4);
    this.key.position.set(-2.4, 2.6, 3.2);
    this.merge(wood);
    this.group.add(this.flame, this.candle, this.hemi, this.sun, this.key, this.key.target);
    scene.add(this.group);
    scene.fog = new Fog('#000000', 7, 15);
  }

  /** Joins every timber into one mesh, so the frame costs one draw call instead of thirty. */
  private merge(material: MeshStandardMaterial): void {
    const parts = this.group.children.filter((o): o is Mesh => o instanceof Mesh && o.material === material);
    const joined = mergeGeometries(parts.map((m) => { m.updateMatrix(); return (m.geometry as BoxGeometry).applyMatrix4(m.matrix); }));
    this.group.remove(...parts);
    const timber = new Mesh(joined, material);
    timber.name = 'timber';
    this.group.add(timber);
  }

  private shaftSheet(offset: number): Mesh {
    // Top edge at the window, bottom edge on the floor towards the player.
    const { x, y, w, h } = WINDOW;
    const zb = -ROOM.depth / 2;
    const g = new PlaneGeometry(1, 1);
    const p = g.getAttribute('position') as BufferAttribute;
    const top = y + offset * h, end = zb + 1.9 + offset * 1.2;
    p.setXYZ(0, x - w / 2, top, zb + 0.05); p.setXYZ(1, x + w / 2, top, zb + 0.05);
    p.setXYZ(2, x - w / 2 - 1.15, 0.01, end); p.setXYZ(3, x + w / 2 - 0.7, 0.01, end);
    return new Mesh(g, this.shaft);
  }

  setTime(t: TimeOfDay): Mood {
    const l = LIGHT[t];
    this.hemi.color.set(l.sky); this.hemi.groundColor.set(l.ground); this.hemi.intensity = l.fill;
    this.sun.color.set(l.sun); this.sun.intensity = l.sunPower;
    this.key.color.set(l.key); this.key.intensity = l.keyPower;
    this.candlePower = l.candle; this.candle.intensity = l.candle;
    (this.shaft.uniforms['uColor']!.value as Color).set(l.shaft);
    this.shaft.uniforms['uPower']!.value = l.shaftPower;
    this.pane.color.set(l.window);
    this.scene.background = new Color(l.back);
    (this.scene.fog as Fog).color.set(l.back);
    return l.mood;
  }

  /** The front light only shapes faces; the window and candle make the shadows. */
  afterPrepare(): void {
    this.key.castShadow = false;
    const timber = this.group.getObjectByName('timber');
    if (timber) timber.castShadow = true;
  }

  update(dt: number): void {
    if (this.still) return;
    this.time += dt;
    const f = 0.92 + 0.05 * Math.sin(this.time * 11) + 0.05 * Math.sin(this.time * 17.3 + 1);
    this.candle.intensity = this.candlePower * f;
    this.flame.scale.set(1, 0.9 + f * 0.15, 1);
    this.shaft.uniforms['uTime']!.value = this.time;
  }
}
