import { MathUtils, Vector3, type Object3D, type WebGLRenderer } from 'three';
import { Rigged, type Pose } from './Rigged';
import hands from './hands.json';

export const PEOPLE = ['physician', 'impostor', 'hob', 'agnes', 'walter', 'wisewoman', 'apprentice', 'priest', 'lord', 'sailor', 'shepherd', 'baker', 'oldman', 'smith', 'alewife', 'spinner', 'oldwoman', 'fieldwoman', 'reaper'] as const;
export type Name = (typeof PEOPLE)[number];
export type Face = 'plain' | 'smug' | 'fear' | 'disgust' | 'sad' | 'cough';
export type PoseName = keyof typeof POSES;

/** Metres for each model unit. */
export const UNIT = 0.275;
const A = { upperL: [0, 0, -14], upperR: [0, 0, 14], lowerL: [-14, 0, 0], lowerR: [-14, 0, 0] } as const;

export const POSES = {
  stand: { ...A },
  talk: { ...A, upperR: [-4, 0, 14], lowerR: [-26, 8, 0], spine: [3, 0, 0] },
  hold: { ...A, upperR: [-34, 0, 12], lowerR: [-66, 20, 0] },
  reach: { ...A, upperR: [-66, 10, 8], lowerR: [-18, 0, 0], spine: [12, 0, 0], head: [6, 0, 0] },
  offer: { ...A, upperR: [-46, 0, 12], lowerR: [-34, 0, 0], handR: [0, 0, 0], spine: [4, 0, 0] },
  shake: { ...A, upperR: [-52, 6, 14], lowerR: [-30, 0, 0], spine: [6, 0, 0] },
  drink: { ...A, upperR: [-58, 22, 10], lowerR: [-104, 18, 0], head: [-14, 0, 0] },
  sniff: { ...A, upperR: [-44, 26, 14], lowerR: [-116, 22, 0], head: [6, 0, 0] },
  stoop: { ...A, spine: [30, 0, 0], chest: [14, 0, 0], head: [-8, 0, 0], upperR: [-58, 4, 10], lowerR: [-22, 0, 0], upperL: [-26, 0, -12], thighL: [-14, 0, 0], thighR: [-14, 0, 0], shinL: [20, 0, 0], shinR: [20, 0, 0] },
  pray: { ...A, head: [16, 0, 0], spine: [6, 0, 0] },
  folded: { ...A },
  point: { ...A, upperR: [-84, -8, -4], lowerR: [-6, 0, 0], chest: [0, 6, 0] },
  cower: { ...A, spine: [14, 0, 0], chest: [10, 0, 0], head: [4, 0, 0] },
  cough: { ...A, spine: [18, 0, 0], chest: [12, 0, 0], head: [10, 0, 0], upperR: [-44, 24, 14], lowerR: [-116, 24, 0] },
  lean: { ...A, spine: [16, 0, 0], head: [-8, 0, 0] },
  sit: { ...A, thighL: [-84, 6, 0], thighR: [-84, -6, 0], shinL: [82, 0, 0], shinR: [82, 0, 0], upperL: [-26, 0, -12], upperR: [-26, 0, 12], lowerL: [-46, -14, 0], lowerR: [-46, 14, 0], spine: [8, 0, 0] },
  rope: { ...A, thighL: [-84, 6, 0], thighR: [-84, -6, 0], shinL: [82, 0, 0], shinR: [82, 0, 0], upperL: [-30, 0, -12], upperR: [-30, 0, 12], lowerL: [-60, -30, 0], lowerR: [-60, 30, 0], spine: [12, 0, 0], head: [10, 0, 0] },
  itch: { ...A, thighL: [-84, 6, 0], thighR: [-84, -6, 0], shinL: [82, 0, 0], shinR: [82, 0, 0], upperL: [-62, 34, -10], lowerL: [-118, -34, 0], upperR: [-26, 0, 12], lowerR: [-46, 14, 0], spine: [8, 0, 0], head: [6, -12, -8] },
  lie: { upperL: [-6, 0, -12], upperR: [-6, 0, 12], lowerL: [-18, -14, 0], lowerR: [-18, 14, 0], head: [14, 0, 0], spine: [5, 0, 0] },
  liftArm: { upperR: [-16, 0, -122], lowerR: [-62, 0, -20], upperL: [-6, 0, -12], lowerL: [-18, -14, 0], head: [12, -30, 0], spine: [5, 0, 0] },
  dig: { spine: [22, 0, 0], chest: [8, 10, 0], upperL: [-46, -4, -4], upperR: [-20, 0, 16], lowerL: [-8, -20, 0], lowerR: [-88, 12, 0], thighR: [-26, 0, 0], shinR: [28, 0, 0], thighL: [4, 0, 0], shinL: [10, 0, 0] },
  hatOff: { ...A, head: [24, 0, 0], spine: [8, 0, 0] },
  cheer: { ...A, upperL: [-150, 0, 14], upperR: [-150, 0, -14], lowerL: [-20, 0, 0], lowerR: [-20, 0, 0] },
} satisfies Record<string, Pose>;

/** Poses that rest the hands together at the waist. Each person's own arm angles, fitted to their clothes, are in hands.json (tools/film/hands.py). */
export const TOGETHER: readonly PoseName[] = ['folded', 'pray', 'cower', 'lean', 'hatOff'];
const HANDS = hands as unknown as Record<Name, Pose>;

const at = new Vector3();
const here = new Vector3();

/** A person: stands, walks, talks, looks about, coughs and falls ill. */
export class Actor extends Rigged {
  pose: PoseName = 'stand';
  /** What they are doing on top of the pose. */
  busy: 'none' | 'talking' | 'coughing' | 'shivering' | 'digging' | 'scratching' | 'reaping' | 'ropework' = 'none';
  /** Which hands scratch. */
  scratch: 'L' | 'R' | 'both' = 'R';
  still = false;
  /** Keeps a hand closed on whatever it carries. Set by `carry` in grip.ts. */
  held: (() => void) | null = null;
  /** The hands rest on each other, so the arms must keep still. */
  private together = false;
  asleep = false;
  private target: { to: Vector3; speed: number; done: () => void } | null = null;
  private stride = 0;
  private gaze: Object3D | Vector3 | null = null;
  private yaw = 0;
  private pitch = 0;
  private blinkIn = 1 + Math.random() * 3;
  private face: Face = 'plain';

  static async load(name: Name, renderer: WebGLRenderer): Promise<Actor> { return new Actor(name, await Rigged.fetch(name, renderer)); }
  private constructor(readonly who: Name, g: Awaited<ReturnType<typeof Rigged.fetch>>) { super(g, UNIT, [1.0, 0.85]); this.setPose(POSES.stand, true); }

  strike(p: PoseName, now = false): this { this.pose = p; this.together = TOGETHER.includes(p); this.setPose(this.together ? { ...POSES[p], ...HANDS[this.who] } : POSES[p], now); return this; }
  setFace(f: Face): this { this.face = f; for (const n of ['smug', 'fear', 'disgust', 'sad', 'cough']) this.morph(n, n === f ? 1 : 0); return this; }
  look(o: Object3D | Vector3 | null): this { this.gaze = o; return this; }

  /** On their back, head away from the camera's usual side, at bed height. */
  lieAt(x: number, y: number, z: number): this {
    this.place(x, z, 0, y);
    this.body.rotation.x = -Math.PI / 2;
    this.shadow.visible = false;
    return this.strike('lie', true);
  }
  standUp(): this { this.scratch = 'R'; this.body.rotation.x = 0; this.body.position.set(0, 0, 0); this.shadow.visible = true; this.target = null; this.busy = 'none'; this.gaze = null; this.asleep = false; this.setFace('plain'); return this.strike('stand', true); }
  sitAt(x: number, z: number, facing: number, seat = 0.44): this { this.standUp().place(x, z, facing); this.body.position.y = seat - 1.98 * UNIT + 0.12; return this.strike('sit', true); }

  walk(x: number, z: number, speed = 1.35): Promise<void> {
    return new Promise((done) => { this.target?.done(); this.target = { to: new Vector3(x, this.root.position.y, z), speed, done }; });
  }
  turnTo(x: number, z: number): void { this.root.rotation.y = Math.atan2(x - this.root.position.x, z - this.root.position.z); }

  override update(dt: number): void {
    const t = this.t;
    const calm = this.still ? 0.35 : 1;
    let walking = 0;
    if (this.target) {
      const { to, speed, done } = this.target;
      const p = this.root.position;
      const left = Math.hypot(to.x - p.x, to.z - p.z);
      const move = Math.min(left, speed * dt);
      if (left < 0.02) { this.target = null; done(); }
      else {
        p.x += ((to.x - p.x) / left) * move; p.z += ((to.z - p.z) / left) * move;
        const want = Math.atan2(to.x - p.x, to.z - p.z), r = this.root.rotation;
        if (left > 0.05) r.y += Math.atan2(Math.sin(want - r.y), Math.cos(want - r.y)) * Math.min(1, dt * 9);
        this.stride += dt * speed * 4.4;
        walking = Math.min(1, left * 4, speed);
      }
    }
    if (walking) {
      const s = Math.sin(this.stride), c = Math.cos(this.stride);
      this.nudge('thighL', s * 26 * walking); this.nudge('thighR', -s * 26 * walking);
      this.nudge('shinL', Math.max(0, c) * 38 * walking); this.nudge('shinR', Math.max(0, -c) * 38 * walking);
      this.nudge('upperL', -s * 20 * walking * (this.together ? 0.1 : 1)); this.nudge('upperR', s * 20 * walking * (this.pose === 'stand' ? 1 : this.together ? 0.1 : 0.2));
      this.nudge('spine', 4 * walking, s * 4, c * 2); this.nudge('hips', 0, -s * 4, 0);
      this.body.position.y = Math.abs(c) * 0.03 * walking;
    }
    // Breathing and small shifts of weight.
    this.nudge('chest', Math.sin(t * 1.6) * 1.3); this.nudge('spine', 0, Math.sin(t * 0.43) * 2 * calm, Math.sin(t * 0.61) * 1.2 * calm);
    if (!this.together) { this.nudge('upperL', Math.sin(t * 1.6) * 1.2, 0, -Math.sin(t * 0.8) * 1.2); this.nudge('upperR', Math.sin(t * 1.6) * 1.2, 0, Math.sin(t * 0.8) * 1.2); }

    let mouth = 0;
    if (this.busy === 'talking') {
      mouth = Math.max(0, Math.sin(t * 11) * 0.55 + Math.sin(t * 17.3) * 0.45) * 0.9;
      this.nudge('head', Math.sin(t * 3.1) * 4 * calm, Math.sin(t * 1.9) * 5 * calm, Math.sin(t * 2.3) * 2 * calm);
      if (!this.together) { this.nudge('lowerR', Math.sin(t * 2.7) * 10 * calm, Math.sin(t * 2.1) * 6 * calm); this.nudge('lowerL', Math.sin(t * 2.2 + 1) * 4 * calm); }
    } else if (this.busy === 'coughing') {
      const beat = (t * 0.45) % 1, on = beat < 0.42 ? Math.max(0, Math.sin(beat * 45)) : 0;
      this.nudge('spine', on * 12); this.nudge('head', on * 10); this.morph('cough', beat < 0.45 ? 1 : 0.15);
    } else if (this.busy === 'shivering') {
      this.nudge('chest', 0, Math.sin(t * 34) * 1.3 * calm); this.nudge('head', 0, Math.sin(t * 31) * 1.6 * calm);
    } else if (this.busy === 'digging') {
      const s = Math.sin(t * 4.4); this.nudge('spine', s * 9, s * 6); this.nudge('upperL', s * 10); this.nudge('lowerL', s * 7 - 7); this.nudge('upperR', -s * 5);
    } else if (this.busy === 'reaping') {
      const s = Math.sin(t * 5); this.nudge('chest', 8, s * 26); this.nudge('upperR', -20, s * 24); this.nudge('spine', 22);
    } else if (this.busy === 'scratching') {
      const s = Math.sin(t * 24); for (const k of ['L', 'R']) if (this.scratch === k || this.scratch === 'both') { this.nudge(`lower${k}`, s * 9); this.nudge(`hand${k}`, s * 14); }
    } else if (this.busy === 'ropework') {
      // Pulls the strands tight, eases off, and turns the rope over.
      const pull = Math.max(0, Math.sin(t * 2.1)) * calm, turn = Math.sin(t * 4.2) * calm;
      this.nudge('lowerL', turn * 5, pull * 24); this.nudge('lowerR', -turn * 5, -pull * 24); this.nudge('upperL', 0, 0, -pull * 9); this.nudge('upperR', 0, 0, pull * 9);
      this.nudge('handL', turn * 16); this.nudge('handR', -turn * 16); this.nudge('chest', -pull * 3);
    }
    this.morph('talk', mouth);
    if (this.busy !== 'coughing' && this.face !== 'cough') this.morph('cough', 0);
    this.blinkIn -= dt;
    if (this.blinkIn < 0) this.blinkIn = 2 + Math.random() * 4;
    this.morph('blink', this.asleep || this.blinkIn < 0.13 ? 1 : 0);

    // Head and eyes follow what they are looking at.
    let yaw = 0, pitch = 0;
    if (this.gaze) {
      if (this.gaze instanceof Vector3) at.copy(this.gaze); else this.gaze.getWorldPosition(at);
      this.bone('head').getWorldPosition(here);
      at.sub(here);
      const flat = Math.hypot(at.x, at.z);
      yaw = MathUtils.radToDeg(Math.atan2(at.x, at.z) - this.root.rotation.y);
      yaw = ((((yaw + 180) % 360) + 360) % 360) - 180;
      yaw = Math.abs(yaw) > 115 ? 0 : MathUtils.clamp(yaw, -68, 68);
      pitch = MathUtils.clamp(-MathUtils.radToDeg(Math.atan2(at.y, flat)), -28, 34);
      if (this.body.rotation.x) { yaw *= -0.5; pitch = 0; }
    } else { yaw = Math.sin(t * 0.37) * 8 * calm; }
    const k = 1 - Math.exp(-dt * 5);
    this.yaw += (yaw - this.yaw) * k; this.pitch += (pitch - this.pitch) * k;
    this.nudge('head', this.pitch * 0.7, this.yaw * 0.72);
    this.nudge('chest', 0, this.yaw * 0.12);
    const dart = Math.sin(t * 0.9) > 0.93 ? 9 : 0;
    this.nudge('eyeL', this.pitch * 0.3, this.yaw * 0.25 + dart); this.nudge('eyeR', this.pitch * 0.3, this.yaw * 0.25 + dart);
    super.update(dt);
    this.held?.();
  }
}
