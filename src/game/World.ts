import { Object3D, PointLight, Vector3 } from 'three';
import type { Engine } from '../core/Engine';
import type { Music, Track } from '../core/Music';
import type { Settings } from '../core/settings';
import type { Sounds } from '../core/Sounds';
import { Actor, type Name } from '../scene/Actor';
import { Beast, type BeastName } from '../scene/Beast';
import { reflections } from '../scene/air';
import { Flea } from '../scene/Flea';
import { setLook, type TimeOfDay } from '../scene/look';
import { Puff, type Place } from '../scene/Place';
import { filesFor } from './needs';
import { loadSet, type SetName } from '../scene/props';

export type P3 = readonly [number, number, number];
export interface Needs { people?: readonly Name[]; beasts?: readonly BeastName[]; sets?: readonly SetName[]; flea?: boolean }

const ease = (t: number): number => t * t * (3 - 2 * t);

/** The place on show, everybody in it, and the camera. */
export class World {
  place: Place | null = null;
  time: TimeOfDay = 'day';
  private readonly people = new Map<Name, Promise<Actor>>();
  private readonly beasts = new Map<BeastName, Promise<Beast>>();
  private readonly cast = new Map<Name, Actor>();
  private readonly herd = new Map<BeastName, Beast>();
  private fleaLoad: Promise<Flea> | null = null;
  fleaNow: Flea | null = null;
  private readonly live = new Set<{ update(dt: number): void }>();
  private readonly extras: Object3D[] = [];
  private readonly from = { pos: new Vector3(), look: new Vector3() };
  private readonly to = { pos: new Vector3(0, 1.4, 5), look: new Vector3(0, 1, 0) };
  private readonly at = { pos: new Vector3(0, 1.4, 5), look: new Vector3(0, 1, 0) };
  private move = { t: 1, secs: 1 };
  private clock = 0;
  onUpdate: ((dt: number) => void) | null = null;
  /** Dust kicked up by a landing: one small cloud, used again and again. */
  private readonly dust = new Puff();
  private shake = 0;
  private leap: { from: Vector3; to: Vector3; t: number; secs: number; done: () => void } | null = null;
  /** A little warm light that stays with the flea, so his face can always be read. */
  private readonly lamp = new PointLight('#ffcf94', 0, 2.2, 1.6);

  constructor(readonly engine: Engine, readonly settings: Settings, readonly music: Music, readonly sounds: Sounds) {
    engine.scene.add(this.lamp, this.dust.points);
    engine.each((dt) => this.update(dt));
  }

  /** Loads only what a chapter needs. Anything already here is kept. */
  async load(n: Needs): Promise<void> {
    const r = this.engine.renderer;
    const once = <K, V>(m: Map<K, Promise<V>>, k: K, f: () => Promise<V>): Promise<V> => { let p = m.get(k); if (!p) { p = f(); p.catch(() => m.delete(k)); m.set(k, p); } return p; };
    await Promise.all([
      ...(n.people ?? []).map((p) => once(this.people, p, () => Actor.load(p, r)).then((a) => this.cast.set(p, a))),
      ...(n.beasts ?? []).map((b) => once(this.beasts, b, () => Beast.load(b, r)).then((a) => this.herd.set(b, a))),
      ...(n.sets ?? []).map((s) => loadSet(s, r)),
      ...(n.flea ? [this.loadFlea()] : []),
    ]);
  }
  /** Quietly downloads what a chapter will need, one file at a time, so it opens without a wait. */
  async fetchAhead(n: Needs): Promise<void> {
    for (const f of filesFor(n)) if (!this.fetched.has(f)) { this.fetched.add(f); try { await (await fetch(f, { priority: 'low' })).arrayBuffer(); } catch { this.fetched.delete(f); return; } }
  }
  private readonly fetched = new Set<string>(['./models/flea.glb']);
  private async loadFlea(): Promise<void> { this.fleaLoad ??= Flea.load(this.engine.renderer); try { this.fleaNow = await this.fleaLoad; } catch (e) { this.fleaLoad = null; throw e; } }

  /** Swaps the whole scene. Lights and people from the last place go with it. */
  go(place: Place, time: TimeOfDay): void {
    if (this.place !== place) { this.clear(); if (this.place) this.engine.scene.remove(this.place.group); this.place = place; this.engine.scene.add(place.group); }
    this.setTime(time);
  }
  setTime(t: TimeOfDay): void {
    this.time = t;
    setLook(t);
    if (!this.place) return;
    this.place.still = this.settings.reducedMotion;
    this.engine.gfx.setMood(this.place.setTime(t, this.engine.scene));
    this.engine.scene.environment = reflections(this.place.air, this.engine.renderer); this.engine.scene.environmentIntensity = 0.42;
  }
  private readonly kept = new Map<string, Object3D>();
  /** Something carried by a person: made once, shown again whenever it is asked for, put away by the next scene. */
  keep(key: string, make: () => Object3D): Object3D { let o = this.kept.get(key); if (!o) this.kept.set(key, (o = make())); o.visible = true; return o; }
  /** Clears people and props but keeps the place. */
  reset(): void { this.clear(); }
  private clear(): void {
    for (const o of this.kept.values()) { o.visible = false; o.removeFromParent(); }
    for (const o of this.extras) this.engine.scene.remove(o);
    this.extras.length = 0; this.live.clear(); this.onUpdate = null; this.leap = null;
  }
  add(...os: Object3D[]): void { for (const o of os) { this.engine.scene.add(o); this.extras.push(o); } }
  person(n: Name): Actor { const a = this.cast.get(n); if (!a) throw new Error(`${n} not loaded`); this.bring(a.root, a); a.still = this.settings.reducedMotion; return a; }
  beast(n: BeastName): Beast { const b = this.herd.get(n); if (!b) throw new Error(`${n} not loaded`); this.bring(b.root, b); return b; }
  flea(): Flea { const f = this.fleaNow; if (!f) throw new Error('flea not loaded'); this.bring(f.root, f); return f; }
  private bring(o: Object3D, u: { update(dt: number): void }): void { if (o.parent !== this.engine.scene) { this.add(o); } o.visible = true; this.live.add(u); }
  hide(...os: { root: Object3D }[]): void { for (const o of os) o.root.visible = false; }
  play(t: Track): void { void this.music.play(t); }

  /** A landing: a puff of dust, and a small knock that reduced motion turns off. */
  land(at: Vector3, size: number): void { if (this.settings.reducedMotion) return; this.dust.start(at, size); this.shake = 0.035 * size; }
  /** Sends the flea in one hop to a place on the floor. */
  hopFlea(x: number, z: number): Promise<void> {
    const r = this.flea().root, to = new Vector3(x, 0, z), d = to.distanceTo(r.position);
    this.leap?.done();
    r.rotation.y = Math.atan2(to.x - r.position.x, to.z - r.position.z);
    this.fleaNow!.play('hop', 0.05); this.sounds.play('hop');
    return new Promise((done) => { this.leap = { from: r.position.clone(), to, t: 0, secs: 0.4 + d * 0.11, done }; });
  }
  private flight(dt: number): void {
    const l = this.leap, f = this.fleaNow; if (!l || !f) return;
    l.t = Math.min(1, l.t + dt / l.secs);
    f.root.position.lerpVectors(l.from, l.to, l.t); f.root.position.y += (0.5 + l.from.distanceTo(l.to) * 0.22) * 4 * l.t * (1 - l.t);
    if (l.t < 1) return;
    this.leap = null; f.root.rotation.y = Math.atan2(this.engine.camera.position.x - l.to.x, this.engine.camera.position.z - l.to.z);
    f.play('land', 0.04, true); this.sounds.play('land'); this.land(l.to, f.root.scale.x); l.done();
  }

  /** Moves the camera. On tall screens it steps back so the same things stay in view. */
  shot(pos: P3, look: P3, secs = 1.4): void {
    this.from.pos.copy(this.at.pos); this.from.look.copy(this.at.look);
    this.to.pos.set(...pos); this.to.look.set(...look);
    this.move = { t: secs <= 0 ? 1 : 0, secs: Math.max(0.01, this.settings.reducedMotion ? Math.min(secs, 0.01) : secs) };
    if (secs <= 0) { this.at.pos.copy(this.to.pos); this.at.look.copy(this.to.look); }
  }
  /** Keeps up with something that moves, such as the hopping flea. k is 0 to 1. */
  follow(pos: P3, look: P3, k: number): void {
    this.move.t = 1;
    this.at.pos.lerp(this.to.pos.set(...pos), k); this.at.look.lerp(this.to.look.set(...look), k);
    this.to.pos.copy(this.at.pos); this.to.look.copy(this.at.look);
  }
  /** Where a point in the scene is on the screen, in CSS pixels. Null when it is behind the camera. */
  onScreen(p: Vector3): { x: number; y: number } | null {
    const v = p.clone().project(this.engine.camera), c = this.engine.renderer.domElement;
    return v.z > 1 ? null : { x: (v.x * 0.5 + 0.5) * c.clientWidth, y: (-v.y * 0.5 + 0.5) * c.clientHeight };
  }

  private update(dt: number): void {
    this.clock += dt;
    this.place?.update(dt);
    for (const u of this.live) u.update(dt);
    this.onUpdate?.(dt);
    this.flight(dt); this.dust.update(dt);
    const f = this.fleaNow?.root, near = f?.visible && f.parent && this.time !== 'day';
    this.lamp.intensity = near ? 1.5 * f.scale.x ** 1.4 : 0;
    if (near) { this.lamp.position.copy(this.engine.camera.position).sub(f.position).setY(0).normalize().multiplyScalar(0.85 * f.scale.x).add(f.position); this.lamp.position.y += 0.75 * f.scale.x; this.lamp.position.x -= 0.25 * f.scale.x; }
    const m = this.move;
    m.t = Math.min(1, m.t + dt / m.secs);
    const k = ease(m.t), cam = this.engine.camera;
    this.at.pos.lerpVectors(this.from.pos, this.to.pos, m.t >= 1 ? 1 : k); this.at.look.lerpVectors(this.from.look, this.to.look, m.t >= 1 ? 1 : k);
    const wide = Math.tan((cam.fov * Math.PI) / 360) * cam.aspect;
    const back = Math.min(1.75, Math.max(1, 0.47 / wide));
    cam.position.copy(this.at.pos).sub(this.at.look).multiplyScalar(back).add(this.at.look);
    if (!this.settings.reducedMotion) { cam.position.x += Math.sin(this.clock * 0.31) * 0.03; cam.position.y += Math.sin(this.clock * 0.23) * 0.02; }
    if (this.shake > 0.0005) { cam.position.y -= this.shake * Math.cos(this.clock * 55); this.shake *= Math.exp(-dt * 11); }
    cam.lookAt(this.at.look);
    // On an upright screen the camera stands further back, so ignore anything (a post, a wall) that got between, and
    // lower the picture a little to leave the top for the notes.
    const c = this.engine.renderer.domElement, tall = cam.aspect < 0.75;
    cam.near = back > 1.02 ? Math.max(0.05, cam.position.distanceTo(this.at.look) * (1 - 1 / back) * 0.95) : 0.05;
    if (tall) cam.setViewOffset(c.clientWidth, c.clientHeight, 0, -c.clientHeight * 0.09, c.clientWidth, c.clientHeight); else if (cam.view?.enabled) cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }
}
