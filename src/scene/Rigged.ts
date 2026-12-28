import { Bone, Color, Euler, Group, MathUtils, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3, type WebGLRenderer } from 'three';
import { loadModel } from '../core/assets';
import { LOOK, softShadow } from './look';

/** Degrees about the model's own axes: x tips forward, y turns to its left, z leans to its right. */
export type Turn = readonly [number, number, number];
export type Pose = Readonly<Record<string, Turn>>;

interface Joint { bone: Object3D; rest: Quaternion; model: Quaternion; inverse: Quaternion; now: Vector3; want: Vector3; add: Vector3 }

const q = new Quaternion();
const e = new Euler();
const RAD = MathUtils.DEG2RAD;

export interface SkinLook { flush: { value: number }; rash: { value: number }; pale: { value: number } }

/** Bright edge, a little fill light, and (through the skin mask in the blue channel) fever, rash and pallor. */
function dress(m: MeshStandardMaterial, skin: SkinLook): void {
  m.metalness = 0;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uRim: { value: LOOK.rim }, uRimPower: LOOK.rimPower, uFill: LOOK.fill, uFlush: skin.flush, uRash: skin.rash, uPale: skin.pale });
    s.vertexShader = `varying vec3 vRest;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = `uniform vec3 uRim; uniform float uRimPower; uniform vec3 uFill; uniform float uFlush; uniform float uRash; uniform float uPale; varying vec3 vRest;
      float spotHash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float spots(vec3 p){ vec3 i = floor(p), f = fract(p); float d = 9.0;
        for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 g = vec3(x, y, z); float h = spotHash(i + g);
          vec3 o = g + vec3(h, fract(h * 17.0), fract(h * 41.0)) - f; d = min(d, dot(o, o) / (0.35 + h)); } return d; }
      ${s.fragmentShader}`
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        #ifdef USE_METALNESSMAP
          float skinMask = texelMetalness.b;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 0.62, 0.52), skinMask * uFlush);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.33))) * vec3(1.02, 1.08, 0.96), skinMask * uPale);
          if (uRash > 0.0) { float sp = spots(vRest * 15.0 + 0.6 * sin(vRest.yzx * 9.0));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.03, 0.05), skinMask * uRash * smoothstep(0.15, 0.03, sp) * 0.9);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.01, 0.03), skinMask * uRash * smoothstep(0.05, 0.015, sp)); }
          roughnessFactor = mix(roughnessFactor, 0.30, skinMask * uFlush * 0.8);
        #endif`)
      .replace('#include <opaque_fragment>', `vec3 rimN = normalize(mix(normal, nonPerturbedNormal, 0.75));
        float rimFace = saturate(dot(rimN, normalize(vViewPosition)));
        outgoingLight += uRim * pow(1.0 - rimFace, 4.0) * uRimPower * (0.2 + 0.8 * saturate(rimN.y + 0.2));
        outgoingLight += diffuseColor.rgb * uFill * rimFace;
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'dressed';
}

/** Anything with bones. Poses are written in the game's own code and blended, so every person can share them. */
export class Rigged {
  readonly root = new Group();
  /** The model itself, inside root, so it can lie down or lean without changing where it stands. */
  readonly body = new Group();
  readonly skin: SkinLook = { flush: { value: 0 }, rash: { value: 0 }, pale: { value: 0 } };
  readonly shadow: Mesh;
  protected readonly joints = new Map<string, Joint>();
  protected readonly meshes: Mesh[] = [];
  protected readonly morphs = new Map<string, { now: number; want: number }>();
  protected t = Math.random() * 20;
  triangles = 0;
  speed = 6;

  protected constructor(gltf: Awaited<ReturnType<typeof loadModel>>, scale: number, foot: [number, number]) {
    const scene = gltf.scene;
    scene.scale.setScalar(scale);
    this.body.add(scene);
    this.shadow = softShadow(...foot);
    this.root.add(this.body, this.shadow);
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (o instanceof Bone) {
        const model = o.getWorldQuaternion(new Quaternion());
        this.joints.set(o.name, { bone: o, rest: o.quaternion.clone(), model, inverse: model.clone().invert(), now: new Vector3(), want: new Vector3(), add: new Vector3() });
      }
      if (!(o instanceof Mesh)) return;
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      this.meshes.push(o);
      this.triangles += (o.geometry.index?.count ?? 0) / 3;
      if (o.material instanceof MeshStandardMaterial) dress(o.material, this.skin);
      for (const k of Object.keys(o.morphTargetDictionary ?? {})) this.morphs.set(k, { now: 0, want: 0 });
    });
  }

  protected static fetch(name: string, renderer: WebGLRenderer): ReturnType<typeof loadModel> { return loadModel(name, renderer); }

  /** Moves smoothly into a pose. Bones left out go back to rest. */
  setPose(p: Pose, now = false): void {
    for (const [name, j] of this.joints) { const v = p[name]; if (v) j.want.set(...v); else j.want.set(0, 0, 0); if (now) j.now.copy(j.want); }
  }

  /** Adds a turn for this frame only: breathing, shivers, steps. */
  protected nudge(name: string, x: number, y = 0, z = 0): void { const j = this.joints.get(name); if (j) { j.add.x += x; j.add.y += y; j.add.z += z; } }

  bone(name: string): Object3D { return this.joints.get(name)?.bone ?? this.body; }

  /** A direction in the resting model (x to its left, y up, z forward), as the bone itself sees it. */
  along(name: string, v: Vector3): Vector3 { const j = this.joints.get(name); return j ? v.applyQuaternion(j.inverse) : v; }

  /** Where every joint is in the scene. */
  bonesAt(): Vector3[] { return [...this.joints.values()].map((j) => j.bone.getWorldPosition(new Vector3())); }

  /** Fixes an object to a bone, placed by model units (one unit is 27.5 cm; y up, z forward). */
  attach(name: string, o: Object3D, at: [number, number, number], scale = 1): void {
    const bone = this.bone(name);
    const model = this.body.children[0]!;
    this.root.updateMatrixWorld(true);
    // Bones are at rest in their stored pose while loading, so measure against that.
    const saved = [...this.joints.values()].map((j) => j.bone.quaternion.clone());
    for (const j of this.joints.values()) j.bone.quaternion.copy(j.rest);
    model.updateMatrixWorld(true);
    const holder = new Object3D();
    holder.position.set(...at); holder.scale.setScalar(scale);
    model.add(holder); holder.updateMatrixWorld(true);
    bone.attach(holder);
    holder.add(o);
    [...this.joints.values()].forEach((j, i) => j.bone.quaternion.copy(saved[i]!));
  }

  morph(name: string, v: number): void { const m = this.morphs.get(name); if (m) m.want = v; }

  update(dt: number): void {
    this.t += dt;
    const k = 1 - Math.exp(-dt * this.speed);
    for (const j of this.joints.values()) {
      j.now.lerp(j.want, k);
      e.set((j.now.x + j.add.x) * RAD, (j.now.y + j.add.y) * RAD, (j.now.z + j.add.z) * RAD, 'YXZ');
      j.bone.quaternion.copy(j.rest).multiply(j.inverse).multiply(q.setFromEuler(e)).multiply(j.model);
      j.add.set(0, 0, 0);
    }
    const mk = 1 - Math.exp(-dt * 14);
    for (const m of this.morphs.values()) m.now += (m.want - m.now) * mk;
    for (const mesh of this.meshes) {
      const dict = mesh.morphTargetDictionary, inf = mesh.morphTargetInfluences;
      if (dict && inf) for (const [n, m] of this.morphs) if (dict[n] !== undefined) inf[dict[n]!] = m.now;
    }
  }

  place(x: number, z: number, facing = 0, y = 0): this { this.root.position.set(x, y, z); this.root.rotation.set(0, facing, 0); return this; }
  tint(c: string): void { for (const m of this.meshes) (m.material as MeshStandardMaterial).color = new Color(c); }
}
