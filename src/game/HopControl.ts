import { AdditiveBlending, Mesh, MeshBasicMaterial, RingGeometry, SphereGeometry, Vector3 } from 'three';
import { along, aimFromDrag, hopHeight, hopTime, landing, type Aim, type Bounds } from '../rules/hop';
import type { Flea } from '../scene/Flea';
import { softShadow } from '../scene/look';
import type { World } from './World';

/** Somewhere the flea can land. It may move, so its place is asked for each time. */
export interface Target { id: string; at: () => Vector3; r: number }
const DOTS = 9;

/** Drag back and let go to hop. The arrow keys and Space do the same, and labels call hopTo. */
export class HopControl {
  readonly pos = new Vector3(0, 0, 0.9);
  on: Target | null = null;
  /** Called whenever he lands. Null means the floor. */
  onLand: (t: Target | null) => void = () => undefined;
  frozen = false;
  /** How far the camera stands from him. */
  distance = 1.9;
  /** How high above him it looks. Lower keeps him clear of the words at the bottom. */
  lookAbove = 0.38;
  targets: Target[] = [];
  private heading = 0;
  private aim: Aim | null = null;
  private hop: { from: Vector3; to: Vector3; target: Target | null; height: number; time: number; t: number } | null = null;
  private drag: { id: number; x: number; y: number } | null = null;
  private keyAngle = 0;
  private keyPower = -1;
  private rest = 0;
  private readonly held = new Set<string>();
  private readonly dots: Mesh[] = [];
  private readonly ring: Mesh;
  private readonly shadow = softShadow(0.42, 0.36, 0.6);
  private readonly stop = new AbortController();

  constructor(private readonly world: World, private readonly flea: Flea, private readonly bounds: Bounds, readonly size = 0.7) {
    const mat = new MeshBasicMaterial({ color: '#ffcf7a', transparent: true, opacity: 0.85, depthWrite: false });
    for (let i = 0; i < DOTS; i++) { const d = new Mesh(new SphereGeometry(0.018, 8, 6), mat); d.visible = false; this.dots.push(d); }
    this.ring = new Mesh(new RingGeometry(0.13, 0.17, 32), new MeshBasicMaterial({ color: '#ffcf7a', transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, blending: AdditiveBlending }));
    this.ring.rotation.x = -Math.PI / 2; this.ring.visible = false;
    world.add(this.ring, this.shadow, ...this.dots);
    flea.root.scale.setScalar(size);
    const host = world.engine.renderer.domElement, o = { signal: this.stop.signal };
    host.addEventListener('pointerdown', (e) => { if (this.drag) return; this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; host.setPointerCapture(e.pointerId); }, o);
    host.addEventListener('pointermove', (e) => { if (this.drag?.id === e.pointerId) this.setAim(aimFromDrag(e.clientX - this.drag.x, e.clientY - this.drag.y)); }, o);
    const end = (e: PointerEvent, go: boolean): void => { if (this.drag?.id !== e.pointerId) return; this.drag = null; if (go) this.release(); else this.setAim(null); };
    host.addEventListener('pointerup', (e) => end(e, true), o); host.addEventListener('pointercancel', (e) => end(e, false), o);
    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLElement && e.target.closest('button, input, select, dialog') && !e.code.startsWith('Arrow')) return;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      this.held.add(e.code);
      if (e.code === 'Space' && this.keyPower < 0 && !this.hop) this.keyPower = 0;
    }, o);
    addEventListener('keyup', (e) => { this.held.delete(e.code); if (e.code === 'Space' && this.keyPower >= 0) { this.keyPower = -1; this.release(); } }, o);
    addEventListener('blur', () => { this.held.clear(); this.keyPower = -1; }, o);
  }
  dispose(): void { this.stop.abort(); this.ring.visible = this.shadow.visible = false; for (const d of this.dots) d.visible = false; this.flea.root.scale.setScalar(1); }
  put(x: number, y: number, z: number, on: Target | null = null): void { this.pos.set(x, y, z); this.on = on; this.hop = null; }
  get busy(): boolean { return !!this.hop; }

  /** Where a hop would end: on a target if it comes down near one, or else on the floor. */
  private end(a: Aim): { to: Vector3; target: Target | null } {
    const l = landing({ x: this.pos.x, z: this.pos.z }, a, this.bounds);
    let best: Target | null = null, near = Infinity;
    for (const t of this.targets) { const p = t.at(), d = Math.hypot(p.x - l.x, p.z - l.z); if (t !== this.on && d < t.r && d < near) { best = t; near = d; } }
    return best ? { to: best.at().clone(), target: best } : { to: new Vector3(l.x, 0, l.z), target: null };
  }
  private setAim(a: Aim | null): void {
    if (this.frozen) a = null;
    this.aim = a;
    if (a && !this.hop) { this.heading = this.keyAngle = Math.atan2(a.dirX, a.dirZ); this.flea.play('crouch'); } else if (!this.hop) this.flea.play('idle');
  }
  private release(): void {
    const a = this.aim; this.aim = null;
    if (this.hop || this.frozen) return;
    if (!a) { this.flea.play('idle'); return; }
    const e = this.end(a); this.launch(e.to, e.target, hopHeight(a.power), hopTime(a.power));
  }
  hopTo(t: Target): void { if (this.hop || this.frozen) return; const p = t.at(), d = Math.hypot(p.x - this.pos.x, p.z - this.pos.z), k = Math.min(1, d / 2); this.launch(p.clone(), t, hopHeight(k), hopTime(k)); }
  private launch(to: Vector3, target: Target | null, height: number, time: number): void {
    this.heading = this.keyAngle = Math.atan2(to.x - this.pos.x, to.z - this.pos.z);
    this.hop = { from: this.pos.clone(), to, target, height: height + Math.max(0, to.y - this.pos.y) * 0.35, time, t: 0 };
    this.on = null; this.flea.play('hop', 0.05); this.world.sounds.play('hop');
  }
  private drawArc(): void {
    const a = this.hop ? null : this.aim, e = a ? this.end(a) : null;
    this.ring.visible = !!e;
    if (e) { this.ring.position.set(e.to.x, e.to.y + 0.02, e.to.z); this.ring.scale.setScalar(e.target ? 1.9 : 1); }
    this.dots.forEach((d, i) => {
      d.visible = !!e; if (!e || !a) return;
      const k = (i + 1) / (DOTS + 1), p = along(this.pos, e.to, hopHeight(a.power), k);
      d.position.set(p.x, p.y + 0.08 + this.pos.y + (e.to.y - this.pos.y) * k, p.z);
    });
  }
  update(dt: number): void {
    const key = (k: string): number => (this.held.has(`Arrow${k}`) ? 1 : 0);
    const ax = key('Right') - key('Left'), az = key('Down') - key('Up'), turn = !this.frozen && (ax !== 0 || az !== 0);
    if (!this.hop && !this.drag && !this.frozen && (turn || this.keyPower >= 0)) {
      if (turn) { const w = Math.atan2(ax, az), d = Math.atan2(Math.sin(w - this.keyAngle), Math.cos(w - this.keyAngle)); this.keyAngle += Math.sign(d) * Math.min(Math.abs(d), dt * 4); }
      this.heading = this.keyAngle;
      if (this.keyPower >= 0) { this.keyPower = Math.min(1, this.keyPower + dt * 0.9); this.setAim({ dirX: Math.sin(this.keyAngle), dirZ: Math.cos(this.keyAngle), power: this.keyPower }); }
    }
    let lift = 0;
    const h = this.hop;
    if (h) {
      h.t += dt / h.time;
      const k = Math.min(1, h.t), p = along(h.from, h.to, h.height, k);
      if (h.target) h.to.copy(h.target.at());
      lift = p.y; this.pos.set(p.x, h.from.y + (h.to.y - h.from.y) * k, p.z);
      if (h.t >= 1) { this.hop = null; lift = 0; this.on = h.target; this.world.sounds.play('land'); this.world.land(this.pos, this.size); this.flea.play('land', 0.04, true); this.onLand(h.target); }
    } else if (this.on) this.pos.copy(this.on.at());
    this.drawArc();
    const cam = this.world.engine.camera, D = this.distance;
    this.rest = this.hop || this.aim || turn ? 0 : this.rest + dt;
    if (this.rest > 0.7) this.heading = this.keyAngle = Math.atan2(cam.position.x - this.pos.x, cam.position.z - this.pos.z);
    const r = this.flea.root; r.position.set(this.pos.x, this.pos.y + lift, this.pos.z);
    r.rotation.y += Math.atan2(Math.sin(this.heading - r.rotation.y), Math.cos(this.heading - r.rotation.y)) * Math.min(1, dt * 14);
    this.shadow.position.set(this.pos.x, this.pos.y + 0.012, this.pos.z); this.shadow.scale.setScalar(1 + lift * 0.6);
    // Leans towards the thing he has to reach, so it is never off the screen.
    const t = this.targets.length === 1 && this.targets[0] !== this.on ? this.targets[0]!.at() : this.pos;
    const mx = (this.pos.x + t.x) / 2, my = (this.pos.y + t.y) / 2, far = Math.hypot(t.x - this.pos.x, t.y - this.pos.y) * 0.45;
    this.world.follow([mx * 0.75, my * 0.75 + 0.95 + lift * 0.3, this.pos.z * 0.5 + D + far], [mx * 0.9, my * 0.9 + (this.targets.length === 1 ? 0.2 : this.lookAbove) + lift * 0.4, this.pos.z * 0.6 - 0.2], Math.min(1, dt * (this.hop ? 5 : 3)));
  }
}
