import {
  AnimationMixer, Color, Group, LoopOnce, Mesh, MeshStandardMaterial, Quaternion, Vector3, type AnimationAction, type Object3D, type WebGLRenderer,
} from 'three';
import { loadModel } from '../core/assets';

export const FACES = ['neutral', 'smug', 'delight', 'bored', 'fear', 'disgust'] as const;
export type Face = (typeof FACES)[number];

/** Blender's flea is about six units tall; this makes him 0.6 m for the test room. */
const SCALE = 0.1;
const UP = new Vector3(0, 1, 0);
const turn = new Quaternion();

/** Gives a character a bright edge so it never gets lost in the dark. */
export function addRim(m: MeshStandardMaterial, color: Color, power: { value: number }, fill: { value: Color }): void {
  m.onBeforeCompile = (s) => {
    s.uniforms['uRim'] = { value: color };
    s.uniforms['uRimPower'] = power;
    s.uniforms['uFill'] = fill;
    s.fragmentShader = `uniform vec3 uRim; uniform float uRimPower; uniform vec3 uFill;\n${s.fragmentShader}`.replace(
      '#include <opaque_fragment>',
      `vec3 rimN = normalize(mix(normal, nonPerturbedNormal, 0.75));
       float rimFace = saturate(dot(rimN, normalize(vViewPosition)));
       outgoingLight += uRim * pow(1.0 - rimFace, 4.0) * uRimPower * (0.2 + 0.8 * saturate(rimN.y + 0.2));
       outgoingLight += diffuseColor.rgb * uFill * rimFace;
       #include <opaque_fragment>`,
    );
  };
}

export class Flea {
  readonly root = new Group();
  readonly rimColor = new Color('#9fe8e0');
  readonly rimPower = { value: 0.5 };
  /** A little light from the player's side, so his face always reads. */
  readonly fill = { value: new Color('#000000') };
  private readonly eyes: { bone: Object3D; rest: Quaternion }[] = [];
  private gaze = 0;
  private gazeTo = 0;
  private glanceIn = 3;
  private readonly mixer: AnimationMixer;
  private readonly actions = new Map<string, AnimationAction>();
  private readonly meshes: Mesh[] = [];
  private playing = '';
  private face: Face = 'smug';
  private readonly weights = new Map<string, number>();
  private blinkIn = 2;
  private blink = 0;
  triangles = 0;

  static async load(renderer: WebGLRenderer): Promise<Flea> {
    return new Flea(await loadModel('flea', renderer));
  }

  private constructor(gltf: Awaited<ReturnType<typeof loadModel>>) {
    gltf.scene.scale.setScalar(SCALE);
    this.root.add(gltf.scene);
    this.mixer = new AnimationMixer(gltf.scene);
    for (const clip of gltf.animations) this.actions.set(clip.name, this.mixer.clipAction(clip));
    gltf.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
      this.meshes.push(o);
      this.triangles += (o.geometry.index?.count ?? o.geometry.getAttribute('position').count) / 3;
      if (o.material instanceof MeshStandardMaterial) addRim(o.material, this.rimColor, this.rimPower, this.fill);
    });
    for (const n of ['eyeL', 'eyeR']) {
      const bone = gltf.scene.getObjectByName(n);
      if (bone) this.eyes.push({ bone, rest: bone.quaternion.clone() });
    }
    this.play('idle', 0);
    this.mixer.addEventListener('finished', () => this.play('idle', 0.15));
  }

  get animationNames(): string[] { return [...this.actions.keys()]; }

  play(name: string, fade = 0.12, once = false): void {
    const next = this.actions.get(name);
    if (!next || this.playing === name) return;
    const old = this.actions.get(this.playing);
    next.reset();
    if (once) { next.setLoop(LoopOnce, 1); next.clampWhenFinished = true; }
    next.fadeIn(fade).play();
    old?.fadeOut(fade);
    this.playing = name;
  }

  setFace(f: Face): void { this.face = f; }

  update(dt: number): void {
    this.mixer.update(dt);
    // Quick glances; when suspicious he looks sideways and stays there.
    this.glanceIn -= dt;
    if (this.glanceIn < 0) { this.gazeTo = (Math.random() - 0.5) * 0.5; this.glanceIn = 1.2 + Math.random() * 2.5; }
    const target = this.face === 'disgust' ? 0.42 : this.gazeTo;
    this.gaze += (target - this.gaze) * Math.min(1, dt * 18);
    turn.setFromAxisAngle(UP, this.gaze);
    for (const e of this.eyes) e.bone.quaternion.copy(turn).multiply(e.rest);
    this.blinkIn -= dt;
    if (this.blinkIn < 0) { this.blink = 1; this.blinkIn = 2 + Math.random() * 3.5; }
    this.blink = Math.max(0, this.blink - dt * 6);
    for (const f of FACES) {
      const now = this.weights.get(f) ?? 0;
      this.weights.set(f, now + ((f === this.face ? 1 : 0) - now) * Math.min(1, dt * 12));
    }
    this.weights.set('blink', Math.sin(this.blink * Math.PI));
    for (const m of this.meshes) {
      const dict = m.morphTargetDictionary, inf = m.morphTargetInfluences;
      if (!dict || !inf) continue;
      for (const [k, v] of this.weights) if (dict[k] !== undefined) inf[dict[k]!] = v;
    }
  }
}
