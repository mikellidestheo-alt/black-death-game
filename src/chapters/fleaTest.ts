import { AdditiveBlending, CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry, SphereGeometry, Vector3 } from 'three';
import type { Engine } from '../core/Engine';
import { along, aimFromDrag, hopHeight, hopTime, landing, type Aim, type Point } from '../rules/hop';
import type { Flea } from '../scene/Flea';
import { ROOM } from '../scene/Room';

const BOUNDS = { minX: -ROOM.width / 2 + 0.55, maxX: ROOM.width / 2 - 0.55, minZ: -ROOM.depth / 2 + 0.6, maxZ: 1.35 };
const DOTS = 9;

/** A soft patch under him, so he stands on the floor even when real shadows are off. */
function softShadow(): Mesh {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const fade = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(0.45, 'rgba(0,0,0,.7)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 128, 128);
  const m = new Mesh(new PlaneGeometry(0.62, 0.52), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

/** Phase 2 test: drag back and let go to hop round the empty room. */
export class FleaTest {
  private pos: Point = { x: 0, z: 0.25 };
  private heading = 0;
  private aim: Aim | null = null;
  private hop: { from: Point; to: Point; height: number; time: number; t: number } | null = null;
  private drag: { id: number; x: number; y: number } | null = null;
  /** A drag let go in mid-air: used as soon as he lands. */
  private queued: Aim | null = null;
  private keyAngle = 0;
  private keyPower = -1;
  private readonly dots: Mesh[] = [];
  private readonly ring: Mesh;
  private readonly shadow: Mesh;
  private height = 0;
  private rest = 0;
  private readonly look = new Vector3(0, 0.42, 0.1);
  private readonly held = new Set<string>();
  hops = 0;
  onHop: () => void = () => undefined;

  constructor(private readonly engine: Engine, private readonly flea: Flea, host: HTMLElement) {
    const mat = new MeshBasicMaterial({ color: '#ffcf7a', transparent: true, opacity: 0.85, depthWrite: false });
    for (let i = 0; i < DOTS; i++) {
      const d = new Mesh(new SphereGeometry(0.018, 8, 6), mat);
      d.visible = false;
      this.dots.push(d);
      engine.scene.add(d);
    }
    this.ring = new Mesh(new RingGeometry(0.13, 0.17, 32), new MeshBasicMaterial({ color: '#ffcf7a', transparent: true, opacity: 0.8, depthWrite: false, blending: AdditiveBlending }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.012;
    this.ring.visible = false;
    this.shadow = softShadow();
    engine.scene.add(this.ring, this.shadow, flea.root);

    host.addEventListener('pointerdown', (e) => {
      if (this.drag) return;
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      host.setPointerCapture(e.pointerId);
    });
    host.addEventListener('pointermove', (e) => {
      if (this.drag?.id !== e.pointerId) return;
      this.setAim(aimFromDrag(e.clientX - this.drag.x, e.clientY - this.drag.y));
    });
    const end = (e: PointerEvent, go: boolean): void => {
      if (this.drag?.id !== e.pointerId) return;
      this.drag = null;
      if (go) this.release(); else this.setAim(null);
    };
    host.addEventListener('pointerup', (e) => end(e, true));
    host.addEventListener('pointercancel', (e) => end(e, false));
    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLElement && e.target.closest('button, input, select, dialog')) return;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      this.held.add(e.code);
      if (e.code === 'Space' && this.keyPower < 0 && !this.hop) this.keyPower = 0;
    });
    addEventListener('keyup', (e) => {
      this.held.delete(e.code);
      if (e.code === 'Space' && this.keyPower >= 0) { this.keyPower = -1; this.release(); }
    });
    addEventListener('blur', () => { this.held.clear(); this.keyPower = -1; });
    this.moveCamera(1);
  }

  private setAim(a: Aim | null): void {
    this.aim = a;
    if (a && !this.hop) { this.heading = Math.atan2(a.dirX, a.dirZ); this.keyAngle = this.heading; this.flea.play('crouch'); }
    else if (!this.hop) this.flea.play('idle');
    this.drawArc();
  }

  private release(): void {
    const a = this.aim;
    this.aim = null;
    this.drawArc();
    if (this.hop) { this.queued = a; return; }
    if (!a) { this.flea.play('idle'); return; }
    this.launch(a);
  }

  private launch(a: Aim): void {
    this.heading = this.keyAngle = Math.atan2(a.dirX, a.dirZ);
    this.hop = { from: { ...this.pos }, to: landing(this.pos, a, BOUNDS), height: hopHeight(a.power), time: hopTime(a.power), t: 0 };
    this.flea.play('hop', 0.05);
    this.hops++;
    this.onHop();
  }

  private drawArc(): void {
    const a = this.aim;
    this.ring.visible = !!a && !this.hop;
    const to = a ? landing(this.pos, a, BOUNDS) : this.pos;
    this.ring.position.set(to.x, 0.012, to.z);
    this.dots.forEach((d, i) => {
      d.visible = !!a && !this.hop;
      if (!a) return;
      const p = along(this.pos, to, hopHeight(a.power), (i + 1) / (DOTS + 1));
      d.position.set(p.x, p.y + 0.1, p.z);
    });
  }

  private moveCamera(k: number): void {
    const cam = this.engine.camera;
    const tall = cam.aspect < 1;
    const want = new Vector3(this.pos.x * 0.55, 0.62 + this.height * 0.35, this.pos.z * 0.62 + (tall ? 2.0 : 1.7) + this.height * 0.55);
    cam.position.lerp(want, k);
    this.look.lerp(new Vector3(this.pos.x * 0.8, 0.36 + this.height * 0.75, this.pos.z), k);
    cam.lookAt(this.look);
  }

  update(dt: number): void {
    const turn = (this.held.has('ArrowRight') ? 1 : 0) - (this.held.has('ArrowLeft') ? 1 : 0);
    if (!this.hop && !this.drag && (turn || this.keyPower >= 0)) {
      this.keyAngle += turn * dt * 2.6;
      this.heading = this.keyAngle;
      if (this.keyPower >= 0) {
        this.keyPower = Math.min(1, this.keyPower + dt * 0.9);
        this.setAim({ dirX: Math.sin(this.keyAngle), dirZ: Math.cos(this.keyAngle), power: this.keyPower });
      }
    }
    let y = 0;
    if (this.hop) {
      const h = this.hop;
      h.t += dt / h.time;
      const p = along(h.from, h.to, h.height, h.t);
      this.pos = { x: p.x, z: p.z };
      y = p.y;
      if (h.t >= 1) { 
        this.hop = null;
        y = 0;
        const next = this.queued;
        this.queued = null;
        if (next) this.launch(next);
        else if (this.aim) this.setAim(this.aim);
        else this.flea.play('land', 0.04, true);
      }
    }
    this.height = y;
    // After a hop he turns round to look at the player.
    this.rest = this.hop || this.aim || turn ? 0 : this.rest + dt;
    if (this.rest > 0.7) this.heading = this.keyAngle = Math.atan2(this.engine.camera.position.x - this.pos.x, this.engine.camera.position.z - this.pos.z);
    this.shadow.position.set(this.pos.x, 0.008, this.pos.z);
    this.shadow.scale.setScalar(1 + y * 0.6);
    (this.shadow.material as MeshBasicMaterial).opacity = 0.6 / (1 + y * 2.5);
    const r = this.flea.root;
    r.position.set(this.pos.x, y, this.pos.z);
    const diff = Math.atan2(Math.sin(this.heading - r.rotation.y), Math.cos(this.heading - r.rotation.y));
    r.rotation.y += diff * Math.min(1, dt * 14);
    this.moveCamera(Math.min(1, dt * (this.hop ? 7 : 3.5)));
  }
}
