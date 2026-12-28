import { Object3D, Vector3 } from 'three';
import { text } from '../core/i18n';
import { NEEDS } from '../game/needs';
import type { Game } from '../game/Game';
import { HopControl, type Target } from '../game/HopControl';
import { DODGES, RIDES, hands, safePlace, timeFor, type Ride } from '../rules/scratch';
import { POSES } from '../scene/Actor';
import { Hold } from '../scene/indoors';
import { prop } from '../scene/props';
import type { Pose, Turn } from '../scene/Rigged';
import { Rope } from '../scene/Rope';
import { el } from '../ui/dom';
import { showMap } from '../ui/map';

const t = text.ship;
let hold: Hold | null = null;

/** Each arm raised to each place he can scratch. */
const ARM: Record<'L' | 'R', Partial<Record<Ride, Pose>>> = {
  R: { left: { upperR: [-62, -34, 10], lowerR: [-118, 34, 0] }, hood: { upperR: [-118, -6, 6], lowerR: [-104, 22, 0] } },
  L: { right: { upperL: [-62, 34, -10], lowerL: [-118, -34, 0] }, hood: { upperL: [-118, 6, -6], lowerL: [-104, -22, 0] } },
};
const mix = (a: Turn, b: Turn, k: number): Turn => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

export async function play(g: Game): Promise<void> {
  const { dir, world: w } = g;
  await dir.fade(() => dir.after(w.load(NEEDS[1]!)), text.chapters[0]!.role);
  hold ??= new Hold();
  w.go(hold, 'night'); w.play('flea-night'); w.sounds.loop('ship');
  const f = w.flea(), rat = w.beast('rat'), sailor = w.person('sailor');
  f.root.visible = true; f.setFace('smug');
  const bale = prop('bale', -0.95, 0, -0.35, 0.35), sack = prop('sack', 0.95, 0, -0.75, 0.6, 1.1), going = prop('bale', 0.05, 0, -0.95, -0.2);
  w.add(bale, sack, going); going.visible = false;
  rat.place(0.35, -0.35, 0.9); rat.mood = 'sleep'; rat.skin.pale.value = 0;
  sailor.standUp().sitAt(1.15, -0.55, -0.35); w.hide(sailor); sailor.skin.flush.value = 0;
  const seat = prop('crate', 1.2, 0, -0.75, -0.3, 0.82); w.add(seat); seat.visible = false;
  const hop = new HopControl(w, f, Hold.BOUNDS, 0.62);
  hop.put(-0.1, 0, 0.95);
  const bone = (n: string, x: number, y: number, z: number) => (): Vector3 => sailor.bone(n).getWorldPosition(new Vector3()).add(new Vector3(x, y, z));
  const T: Record<string, Target> = {
    bale: { id: 'bale', at: () => new Vector3(-0.95, 0.52, -0.35), r: 0.72 },
    rat: { id: 'rat', at: () => new Vector3(0.3, 0.2, -0.4), r: 0.7 },
    left: { id: 'left', at: bone('upperL', 0.04, 0.1, 0.04), r: 0.4 },
    right: { id: 'right', at: bone('upperR', -0.04, 0.1, 0.04), r: 0.4 },
    hood: { id: 'hood', at: bone('head', 0, 0.39, 0), r: 0.4 },
    sailor: { id: 'sailor', at: bone('upperL', 0.04, 0.1, 0.04), r: 0.8 },
    shore: { id: 'shore', at: () => new Vector3(0.05, 0.52, -0.95), r: 0.75 },
  };
  // The sailor mends a rope whenever his hands are free. It drops into his lap when he scratches.
  const rope = new Rope(8), gripL = new Object3D(), gripR = new Object3D(), v = new Vector3();
  w.add(rope.mesh); rope.mesh.visible = false;
  sailor.attach('handL', gripL, [1.3, 2.05, 0.35]); sailor.attach('handR', gripR, [-1.3, 2.05, 0.35]);
  let holdL = 1, holdR = 1, wantL = 1, wantR = 1;
  const lap = (side: 'L' | 'R'): Vector3 => sailor.bone(`shin${side}`).getWorldPosition(new Vector3()).add(v.set(side === 'L' ? 0.02 : -0.02, 0.13, -0.02));
  const drawRope = (dt: number): void => {
    if (!rope.mesh.visible) return;
    const k = Math.min(1, dt * 7); holdL += (wantL - holdL) * k; holdR += (wantR - holdR) * k;
    const kl = lap('L'), kr = lap('R'), a = kl.clone().lerp(gripL.getWorldPosition(new Vector3()), holdL), b = kr.clone().lerp(gripR.getWorldPosition(new Vector3()), holdR);
    const P = rope.points, gap = a.distanceTo(b), sag = Math.max(0.03, 0.2 - gap * 0.4);
    P[2]!.copy(a); P[4]!.copy(b); P[3]!.copy(a).lerp(b, 0.5).y -= sag;
    P[1]!.copy(a).lerp(kl, 0.55).add(v.set(0.05, -0.02, 0.05)); P[0]!.copy(kl).add(v.set(0.1, -0.24, 0.1));
    P[5]!.copy(b).lerp(kr, 0.55).add(v.set(-0.05, -0.02, 0.05)); P[6]!.copy(kr).add(v.set(-0.08, -0.26, 0.12)); P[7]!.set(kr.x - 0.2, 0.02, kr.z + 0.2);
    rope.update();
  };
  const work = (): void => { wantL = wantR = 1; sailor.speed = 6; sailor.strike('rope'); sailor.busy = 'ropework'; };
  w.onUpdate = (dt) => { hop.update(dt); drawRope(dt); };

  /** Waits for a landing on one target. Dragging, keys and the label all work. */
  const reach = async (id: string, label: string, goal: string, hint: boolean): Promise<void> => {
    const target = T[id]!; hop.targets = [target]; hop.frozen = false;
    dir.goal(goal, 'leap');
    if (hint) dir.footer(el('p', { class: 'hint' }, matchMedia('(pointer: coarse)').matches ? t.hint : `${t.hint} ${t.hintKeys}`));
    const spots = dir.spots([{ id, label, at: () => target.at().add(new Vector3(0, 0.3, 0)) }], () => hop.hopTo(target), false);
    let there = false;
    hop.onLand = (x) => { if (x === target) there = true; };
    try { await dir.when(() => there); } finally { spots.close(); dir.goal(''); dir.footer(); hop.onLand = () => undefined; hop.frozen = true; }
  };

  try {
    // The Black Sea
    w.shot([0, 1.05, 2.9], [0, 0.45, 0.4], 0);
    await dir.turn('hop', t.turnHop);
    await reach('bale', t.labels.bale, t.goals.steppe, true);
    f.setFace('delight'); await dir.say('flea', t.landed.steppe);
    f.setFace('smug'); await dir.say('flea', t.hello);
    await showMap(g, 0);

    // Sicily
    await reach('rat', t.labels.rat, t.goals.sicily, true);
    w.sounds.play('rat'); f.setFace('delight');
    await dir.say('flea', t.landed.sicily);
    await showMap(g, 1);

    // Marseille: the sailor, and his scratching hand
    await dir.fade(() => { w.person('sailor').sitAt(1.0, -0.6, -0.4); sailor.strike('rope', true); rope.mesh.visible = true; work(); seat.visible = true; sack.visible = false; sailor.look(null); });
    await reach('sailor', t.labels.sailor, t.goals.marseille, false);
    f.setFace('delight'); await dir.say('flea', t.landed.marseille);
    f.setFace('fear');
    let here: Ride = 'left', safe: Ride | null = null, dodged = 0, missed = 0;
    hop.targets = RIDES.map((k) => T[k]!); hop.put(0, 0, 0, T['left']); hop.onlyTargets = hop.quiet = true;
    hop.view = innerHeight <= 500 ? { pos: [0.4, 1.5, 2.6], look: [0.98, 1.36, -0.6] } : { pos: [0.4, 1.35, 2.15], look: [0.98, 1.12, -0.6] };
    await dir.turn('hop', t.turnDodge);
    // On a phone the marks stand further off, so his face and the flea stay clear.
    const wide = matchMedia('(max-height: 500px), (max-width: 600px)').matches ? 0.58 : 0.4;
    const mark = (k: Ride): Vector3 => T[k]!.at().add(new Vector3(k === 'left' ? wide : k === 'right' ? -wide : 0, k === 'hood' ? wide + 0.04 : 0.12, 0));
    while (dodged < DODGES) {
      const from: Ride = here, good: Ride = safePlace(from, safe, Math.random()), danger = RIDES.filter((k) => k !== good), hand = hands(danger);
      safe = good;
      // Both hands leave the rope and close in, one on each marked place.
      sailor.busy = 'none'; wantL = hand.L ? 0 : 1; wantR = hand.R ? 0 : 1; sailor.setFace('disgust'); sailor.speed = 9;
      const reachOut = (k: number): void => {
        const pose: Record<string, Turn> = { ...POSES.sit };
        for (const s of ['L', 'R'] as const) { const to = hand[s] && ARM[s][hand[s]]; if (to) for (const [n, turn] of Object.entries(to)) pose[n] = mix((POSES.sit as Pose)[n]!, turn, k); }
        sailor.setPose(pose);
      };
      dir.goal(`${t.scratch} (${dodged + 1} ${text.ui.of} ${DODGES})`, 'leap'); hop.frozen = false;
      let landed: string | null = null;
      const all = timeFor(dodged, missed, w.settings.reducedMotion), old: (dt: number) => void = w.onUpdate!;
      let left = all;
      const spots = dir.spots(RIDES.map((k) => danger.includes(k)
        ? { id: k, label: t.danger, icon: 'hand', kind: 'danger', at: () => mark(k) }
        : { id: k, label: t.safe, icon: 'leap', kind: 'safe', at: () => mark(k) }), (id) => hop.hopTo(T[id]!), false);
      const rings = [...dir.root.querySelectorAll<HTMLElement>('.spot.danger')];
      w.onUpdate = (dt) => { old(dt); left -= dt; const k = Math.max(0, left / all); for (const r of rings) r.style.setProperty('--left', `${(k * 100).toFixed(1)}%`); reachOut(0.3 + 0.5 * (1 - k)); };
      hop.onLand = (x) => { landed = x?.id ?? 'floor'; };
      try { await dir.when(() => left <= 0 || (landed !== null && !hop.busy)); if (hop.busy) await dir.when(() => !hop.busy); } finally { spots.close(); w.onUpdate = old; hop.frozen = true; }
      // Down come the hands.
      const now = hop.on?.id as Ride | undefined;
      sailor.speed = 22; reachOut(1); sailor.scratch = hand.L && hand.R ? 'both' : hand.L ? 'L' : 'R'; sailor.busy = 'scratching'; w.sounds.play('scratch');
      dir.goal('');
      if (now === good) {
        here = now; dodged++; f.setFace('delight'); w.sounds.play('right'); dir.goal(`${t.dodgeCount}: ${dodged} ${text.ui.of} ${DODGES}`, 'tick');
        await dir.wait(1);
      } else {
        missed++; f.setFace('fear'); await dir.wait(0.12); hop.fling(-0.15, 0.55); f.play('recoil', 0.05, true); w.sounds.play('thud');
        await dir.when(() => !hop.busy);
        await dir.say('flea', t.hit);
        here = 'left'; hop.put(0, 0, 0, T['left']);
      }
      work(); sailor.setFace('plain'); f.setFace('fear');
      await dir.wait(0.9);
    }
    hop.onlyTargets = hop.quiet = false; hop.view = null;
    dir.goal(''); f.setFace('smug');
    await dir.say('flea', t.dodged);
    await showMap(g, 2);

    // Gascony: the rat has died, and the flea needs somebody warm
    await dir.fade(() => { rat.place(-0.55, 0.15, 0.7); rat.mood = 'sleep'; rat.skin.pale.value = 0.75; rat.speed = 0.0001; T['rat']!.at = () => new Vector3(-0.6, 0.2, 0.1); hop.put(0, 0, 0, T['rat']); sailor.speed = 6; sailor.strike('itch', true); sailor.scratch = 'L'; sailor.busy = 'scratching'; wantL = 0; wantR = 1; f.setFace('disgust'); });
    const seen = dir.finds({ wine: [2.2, 0.75, -1.75], wool: [-1.35, 0.7, -2.0] });
    await reach('sailor', t.labels.sailor, t.goals.gascony, false);
    f.setFace('delight'); await dir.say('flea', t.landed.gascony);
    await showMap(g, 3);

    // Dorset
    await dir.fade(() => { w.hide(rat, sailor); rope.mesh.visible = false; seat.visible = false; going.visible = true; bale.visible = false; hop.put(-0.7, 0, 0.9); });
    await reach('shore', t.labels.shore, t.goals.dorset, false);
    f.setFace('smug'); await dir.say('flea', t.landed.dorset);
    await showMap(g, 4);
    seen(); w.onUpdate = null;
    f.play('gloat');
    w.shot([0.35, 1.25, 1.5], [0.05, 0.75, -0.95], 1.2);
    await dir.question('route', t.question, (['wind', 'trade', 'army'] as const).map((k) => ({ id: k, label: t.answers[k] })), 'trade', (id) => t.after[id as keyof typeof t.after]);
    await dir.card(t.card);
  } finally { hop.dispose(); sailor.speed = 6; gripL.parent?.removeFromParent(); gripR.parent?.removeFromParent(); rat.speed = 6; rat.skin.pale.value = 0; dir.panel(); }
}
