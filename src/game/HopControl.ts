import { AdditiveBlending, ConeGeometry, Mesh, MeshBasicMaterial, Plane, Raycaster, RingGeometry, SphereGeometry, Vector2, Vector3 } from 'three';
import { aimAt, along, hopHeight, hopTime, landing, pointed, type Bounds } from '../rules/hop';
import type { Flea } from '../scene/Flea';
import { softShadow } from '../scene/look';
import type { P3, World } from './World';

/** Somewhere the flea can land. It may move, so its place is asked for each time. */
export interface Target { id: string; at: () => Vector3; r: number }
interface End { to: Vector3; target: Target | null; power: number }
const DOTS = 9, BEACONS = 4, GOLD = '#ffcf7a';
/** A tap this close to a target (in pixels) counts as the target. */
const NEAR = 74;

/** Tap where he should land. Hold and slide to see the hop first, then let go. Arrow keys hop that way, and labels call hopTo. */
export class HopControl {
  readonly pos = new Vector3(0, 0, 0.9);
  on: Target | null = null;
  /** Called whenever he lands. Null means the floor. */
  onLand: (t: Target | null) => void = () => undefined;
  frozen = false;
  /** Only the marked places count, never the floor. */
  onlyTargets = false;
  /** A camera that stands still, instead of following him. */
  view: { pos: P3; look: P3 } | null = null;
  /** Hides the bobbing arrows when a chapter draws its own marks. */
  quiet = false;
  /** How far the camera stands from him. */
  distance = 1.9;
  /** How high above him it looks. Lower keeps him clear of the words at the bottom. */
  lookAbove = 0.38;
  targets: Target[] = [];
  private heading = 0;
  private aim: End | null = null;
  private hop: { from: Vector3; to: Vector3; target: Target | null; height: number; time: number; t: number } | null = null;
  private held: number | null = null;
  private rest = 0;
  private clock = 0;
  private readonly dots: Mesh[] = [];
  private readonly beacons: { ring: Mesh; arrow: Mesh }[] = [];
  private readonly ring: Mesh;
  /** A bright ring under him that says "you can move now". */
  private readonly halo: Mesh;
  private readonly shadow = softShadow(0.42, 0.36, 0.6);
  private readonly stop = new AbortController();
  private readonly ray = new Raycaster();
  private readonly floor = new Plane(new Vector3(0, 1, 0), 0);

  constructor(private readonly world: World, private readonly flea: Flea, private readonly bounds: Bounds, readonly size = 0.7) {
    const mat = new MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false });
    const circle = (r: number, w: number, opacity: number): Mesh => { const m = new Mesh(new RingGeometry(r, r + w, 36), new MeshBasicMaterial({ color: GOLD, transparent: true, opacity, depthWrite: false, depthTest: false, blending: AdditiveBlending })); m.rotation.x = -Math.PI / 2; m.visible = false; return m; };
    for (let i = 0; i < DOTS; i++) { const d = new Mesh(new SphereGeometry(0.02, 8, 6), mat); d.visible = false; this.dots.push(d); }
    for (let i = 0; i < BEACONS; i++) { const ring = circle(0.17, 0.03, 0.8), arrow = new Mesh(new ConeGeometry(0.06, 0.13, 4), mat); arrow.rotation.x = Math.PI; arrow.visible = false; this.beacons.push({ ring, arrow }); }
    this.ring = circle(0.13, 0.05, 1); this.halo = circle(0.24, 0.025, 0.8);
    world.add(this.ring, this.halo, this.shadow, ...this.dots, ...this.beacons.flatMap((b) => [b.ring, b.arrow]));
    flea.root.scale.setScalar(size);
    const host = world.engine.renderer.domElement, o = { signal: this.stop.signal };
    host.addEventListener('pointerdown', (e) => { if (this.held !== null || this.frozen) return; this.held = e.pointerId; host.setPointerCapture(e.pointerId); this.look(e); }, o);
    host.addEventListener('pointermove', (e) => { if (this.held === e.pointerId || (this.held === null && e.pointerType === 'mouse')) this.look(e); }, o);
    host.addEventListener('pointerleave', () => { if (this.held === null) this.setAim(null); }, o);
    const end = (e: PointerEvent, go: boolean): void => { if (this.held !== e.pointerId) return; if (go) this.look(e); this.held = null; if (go) this.release(); else this.setAim(null); };
    host.addEventListener('pointerup', (e) => end(e, true), o); host.addEventListener('pointercancel', (e) => end(e, false), o);
    addEventListener('keydown', (e) => {
      const arrow = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.code];
      if (e.target instanceof HTMLElement && e.target.closest('input, select, dialog, .card-back')) return;
      if (!arrow && !(e.code === 'Space' && !(e.target instanceof HTMLElement && e.target.closest('button')))) return;
      e.preventDefault();
      if (e.repeat || this.hop || this.frozen) return;
      this.key(arrow ?? null);
    }, o);
  }
  dispose(): void { this.stop.abort(); for (const m of [this.ring, this.halo, this.shadow, ...this.dots, ...this.beacons.flatMap((b) => [b.ring, b.arrow])]) m.visible = false; this.flea.root.scale.setScalar(1); }
  put(x: number, y: number, z: number, on: Target | null = null): void { this.pos.set(x, y, z); this.on = on; this.hop = null; }
  get busy(): boolean { return !!this.hop; }
  private get open(): Target[] { return this.targets.filter((t) => t !== this.on); }

  /** One press of an arrow: to the marked place that way, or else a short hop across the floor. Space goes to the nearest mark. */
  private key(a: [number, number] | null): void {
    const list = this.open, me = this.world.onScreen(this.pos);
    const offs = list.map((t) => { const p = this.world.onScreen(t.at()); return p && me ? { x: p.x - me.x, y: p.y - me.y } : { x: 0, y: 0 }; });
    const i = a ? pointed(a[0], a[1], offs) : offs.reduce((m, p, n) => (m < 0 || Math.hypot(p.x, p.y) < Math.hypot(offs[m]!.x, offs[m]!.y) ? n : m), -1);
    if (i >= 0) this.hopTo(list[i]!);
    else if (a && !this.onlyTargets) { this.aim = this.floorEnd(this.pos.x + a[0] * 0.9, this.pos.z + a[1] * 0.9); this.release(); }
  }
  private floorEnd(x: number, z: number): End | null {
    const a = aimAt(this.pos, { x, z }); if (!a) return null;
    const l = landing(this.pos, a, this.bounds);
    let best: Target | null = null, near = Infinity;
    for (const t of this.open) { const p = t.at(), d = Math.hypot(p.x - l.x, p.z - l.z); if (d < t.r * 0.6 && d < near) { best = t; near = d; } }
    return best ? { to: best.at().clone(), target: best, power: a.power } : { to: new Vector3(l.x, 0, l.z), target: null, power: a.power };
  }
  /** What the finger or mouse is pointing at: a marked place if one is close, or else that bit of floor. */
  private look(e: PointerEvent): void {
    if (this.frozen || this.hop) { this.aim = null; return; }
    const c = this.world.engine.renderer.domElement.getBoundingClientRect(), x = e.clientX - c.left, y = e.clientY - c.top;
    let best: Target | null = null, near = Infinity;
    for (const t of this.open) { const p = this.world.onScreen(t.at()), d = p ? Math.hypot(p.x - x, p.y - y) : Infinity; if (d < near) { best = t; near = d; } }
    if (best && (near < NEAR || this.onlyTargets)) { this.setAim(this.toTarget(best)); return; }
    this.ray.setFromCamera(new Vector2((x / c.width) * 2 - 1, 1 - (y / c.height) * 2), this.world.engine.camera);
    const hit = this.ray.ray.intersectPlane(this.floor, new Vector3());
    if (hit && hit.distanceTo(this.pos) < 9) { this.setAim(this.floorEnd(hit.x, hit.z)); return; }
    // Pointing at a wall or the sky still means "that way".
    const me = this.world.onScreen(this.pos); if (me) this.setAim(this.floorEnd(this.pos.x + (x - me.x) / 60, this.pos.z + (y - me.y) / 60));
  }
  private toTarget(t: Target): End { const p = t.at(); return { to: p.clone(), target: t, power: Math.min(1, Math.hypot(p.x - this.pos.x, p.z - this.pos.z) / 2) }; }
  private setAim(a: End | null): void {
    this.aim = this.frozen ? null : a;
    if (this.aim && this.held !== null && !this.hop) { this.heading = Math.atan2(this.aim.to.x - this.pos.x, this.aim.to.z - this.pos.z); this.flea.play('crouch'); } else if (!this.hop && !this.frozen) this.flea.play('idle');
  }
  private release(): void {
    const a = this.aim; this.aim = null;
    if (this.hop || this.frozen) return;
    if (!a) { this.flea.play('idle'); return; }
    this.launch(a.to, a.target, hopHeight(a.power), hopTime(a.power));
  }
  hopTo(t: Target): void { if (this.hop || this.frozen) return; this.aim = null; const a = this.toTarget(t); this.launch(a.to, t, hopHeight(a.power), hopTime(a.power)); }
  /** Knocked off by a hand: a long tumble to the floor. */
  fling(x: number, z: number): void { this.aim = null; this.held = null; this.launch(new Vector3(x, 0, z), null, 0.75, 0.75); }
  private launch(to: Vector3, target: Target | null, height: number, time: number): void {
    this.heading = Math.atan2(to.x - this.pos.x, to.z - this.pos.z);
    this.hop = { from: this.pos.clone(), to, target, height: height + Math.max(0, to.y - this.pos.y) * 0.35, time, t: 0 };
    this.on = null; this.flea.play('hop', 0.05); this.world.sounds.play('hop');
  }
  private draw(): void {
    const e = this.hop || this.frozen ? null : this.aim, still = this.world.settings.reducedMotion, beat = still ? 0.5 : 0.5 + 0.5 * Math.sin(this.clock * 4.5);
    this.ring.visible = !!e;
    if (e) { this.ring.position.set(e.to.x, e.to.y + 0.02, e.to.z); this.ring.scale.setScalar(e.target ? 1.7 : 1); }
    this.dots.forEach((d, i) => {
      d.visible = !!e; if (!e) return;
      const k = (i + 1) / (DOTS + 1), p = along(this.pos, e.to, hopHeight(e.power), k);
      d.position.set(p.x, p.y + 0.08 + this.pos.y + (e.to.y - this.pos.y) * k, p.z);
    });
    const open = this.frozen || this.quiet || this.hop ? [] : this.open;
    this.beacons.forEach(({ ring, arrow }, i) => {
      const t = open[i]; ring.visible = arrow.visible = !!t; if (!t) return;
      const p = t.at(); ring.position.set(p.x, p.y + 0.02, p.z); ring.scale.setScalar(0.9 + beat * 0.35);
      arrow.position.set(p.x, p.y + 0.2 + beat * 0.07, p.z); arrow.rotation.y = still ? 0 : this.clock * 1.6;
    });
    this.halo.visible = !this.frozen && !this.hop; this.halo.position.set(this.pos.x, this.pos.y + 0.02, this.pos.z); this.halo.scale.setScalar((0.94 + beat * 0.16) * (this.size / 0.62));
  }
  update(dt: number): void {
    this.clock += dt;
    let lift = 0;
    const h = this.hop;
    if (h) {
      h.t += dt / h.time;
      const k = Math.min(1, h.t), p = along(h.from, h.to, h.height, k);
      if (h.target) h.to.copy(h.target.at());
      lift = p.y; this.pos.set(p.x, h.from.y + (h.to.y - h.from.y) * k, p.z);
      if (h.t >= 1) { this.hop = null; lift = 0; this.on = h.target; this.world.sounds.play('land'); this.world.land(this.pos, this.size); this.flea.play('land', 0.04, true); this.onLand(h.target); }
    } else if (this.on) this.pos.copy(this.on.at());
    if (this.frozen) this.held = null;
    this.draw();
    const cam = this.world.engine.camera, D = this.distance;
    this.rest = this.hop || (this.aim && this.held !== null) ? 0 : this.rest + dt;
    if (this.rest > 0.7) this.heading = Math.atan2(cam.position.x - this.pos.x, cam.position.z - this.pos.z);
    const r = this.flea.root; r.position.set(this.pos.x, this.pos.y + lift, this.pos.z);
    r.rotation.y += Math.atan2(Math.sin(this.heading - r.rotation.y), Math.cos(this.heading - r.rotation.y)) * Math.min(1, dt * 14);
    this.shadow.position.set(this.pos.x, this.pos.y + 0.012, this.pos.z); this.shadow.scale.setScalar(1 + lift * 0.6);
    if (this.view) { this.world.follow(this.view.pos, this.view.look, Math.min(1, dt * 3)); return; }
    // Leans towards the thing he has to reach, so it is never off the screen.
    const t = this.targets.length === 1 && this.targets[0] !== this.on ? this.targets[0]!.at() : this.pos;
    const mx = (this.pos.x + t.x) / 2, my = (this.pos.y + t.y) / 2, far = Math.hypot(t.x - this.pos.x, t.y - this.pos.y) * 0.45;
    this.world.follow([mx * 0.75, my * 0.75 + 0.95 + lift * 0.3, this.pos.z * 0.5 + D + far], [mx * 0.9, my * 0.9 + (this.targets.length === 1 ? 0.2 : this.lookAbove) + lift * 0.4, this.pos.z * 0.6 - 0.2], Math.min(1, dt * (this.hop ? 5 : 3)));
  }
}
