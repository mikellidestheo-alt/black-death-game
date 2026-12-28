import { Vector3 } from 'three';
import { text } from '../core/i18n';
import { NEEDS } from '../game/needs';
import type { Game } from '../game/Game';
import { HopControl, type Target } from '../game/HopControl';
import { Hold } from '../scene/indoors';
import { prop } from '../scene/props';
import { el } from '../ui/dom';
import { showMap } from '../ui/map';

const t = text.ship;
let hold: Hold | null = null;
/** Seconds of warning before the hand lands. */
const WARN = [5, 3.6, 3];
const DODGES = 3;
type Ride = 'left' | 'right' | 'hood';

export async function play(g: Game): Promise<void> {
  const { dir, world: w } = g;
  await dir.fade(() => dir.after(w.load(NEEDS[1]!)), text.chapters[0]!.role);
  hold ??= new Hold();
  w.go(hold, 'night'); w.play('flea-night'); w.sounds.loop('wind');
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
  w.onUpdate = (dt) => hop.update(dt);

  /** Waits for a landing on one target. Dragging, keys and the label all work. */
  const reach = async (id: string, label: string, goal: string, hint: boolean): Promise<void> => {
    const target = T[id]!; hop.targets = [target]; hop.frozen = false;
    dir.goal(goal);
    if (hint) dir.footer(el('p', { class: 'hint' }, matchMedia('(pointer: coarse)').matches ? t.hint : `${t.hint} ${t.hintKeys}`));
    const spots = dir.spots([{ id, label, at: () => target.at().add(new Vector3(0, 0.3, 0)) }], () => hop.hopTo(target), false);
    let there = false;
    hop.onLand = (x) => { if (x === target) there = true; };
    try { await dir.when(() => there); } finally { spots.close(); dir.goal(''); dir.footer(); hop.onLand = () => undefined; hop.frozen = true; }
  };

  try {
    // The Black Sea
    w.shot([0, 1.05, 2.9], [0, 0.45, 0.4], 0);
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
    await dir.fade(() => { w.person('sailor').sitAt(1.0, -0.6, -0.4); sailor.strike('sit', true); seat.visible = true; sack.visible = false; sailor.look(null); });
    await reach('sailor', t.labels.sailor, t.goals.marseille, false);
    f.setFace('delight'); await dir.say('flea', t.landed.marseille);
    f.setFace('fear');
    let here = 'left' as Ride, dodged = 0, missed = 0;
    const ways = ['left', 'hood', 'right'] as const;
    hop.targets = ways.map((k) => T[k]!); hop.put(0, 0, 0, T['left']);
    while (dodged < DODGES) {
      const from: Ride = here;
      sailor.setPose({ ...(await import('../scene/Actor')).POSES.sit, ...(from === 'right' ? { upperL: [-62, 34, -10], lowerL: [-118, -34, 0] } : from === 'left' ? { upperR: [-62, -34, 10], lowerR: [-118, 34, 0] } : { upperR: [-118, -6, 6], lowerR: [-104, 22, 0] }) });
      sailor.setFace('disgust');
      dir.goal(t.scratch); hop.frozen = false;
      const meter = el('b'), box = el('div', { class: 'chart' }, el('h3', {}, t.scratch), el('span', {}, `${t.dodgeCount}: ${dodged} ${text.ui.of} ${DODGES}`), el('div', { class: 'meter' }, el('i', {}, meter)));
      dir.panel(box);
      let landed: string | null = null, left = (WARN[dodged]! + missed * 1.5) * (w.settings.reducedMotion ? 1.6 : 1);
      const all = left, old: (dt: number) => void = w.onUpdate!;
      w.onUpdate = (dt) => { old(dt); left -= dt; meter.style.transform = `scaleX(${Math.max(0, left / all)})`; };
      hop.onLand = (x) => { landed = x?.id ?? 'floor'; };
      const spots = dir.spots(ways.filter((k) => k !== from).map((k) => ({ id: k, label: t.ride[k], at: () => T[k]!.at().add(new Vector3(k === 'left' ? 0.3 : k === 'right' ? -0.3 : 0, k === 'hood' ? 0.34 : 0.16, 0)) })), (id) => hop.hopTo(T[id]!), false, 'warn');
      try { await dir.when(() => left <= 0 || (landed !== null && !hop.busy)); if (hop.busy) await dir.when(() => !hop.busy); } finally { spots.close(); w.onUpdate = old; hop.frozen = true; dir.panel(); }
      const now = hop.on?.id as Ride | undefined;
      sailor.busy = 'scratching'; w.sounds.play('scratch');
      if (now && now !== from) {
        here = now; dodged++; f.setFace('delight'); dir.goal(`${t.dodgeCount}: ${dodged} ${text.ui.of} ${DODGES}`);
        await dir.wait(0.9);
      } else {
        missed++; f.play('recoil', 0.05, true); f.setFace('fear');
        if (!now || now === from) await dir.say('flea', t.hit);
        here = 'left'; hop.put(0, 0, 0, T['left']);
      }
      sailor.busy = 'none'; sailor.strike('sit'); sailor.setFace('plain'); f.setFace('fear');
      await dir.wait(0.5);
    }
    dir.goal(''); f.setFace('smug');
    await dir.say('flea', t.dodged);
    await showMap(g, 2);

    // Gascony: the rat has died, and the flea needs somebody warm
    await dir.fade(() => { rat.place(-0.55, 0.15, 0.7); rat.mood = 'sleep'; rat.skin.pale.value = 0.75; rat.speed = 0.0001; T['rat']!.at = () => new Vector3(-0.6, 0.2, 0.1); hop.put(0, 0, 0, T['rat']); sailor.busy = 'scratching'; f.setFace('disgust'); });
    const seen = dir.finds({ wine: [2.2, 0.75, -1.75], wool: [-1.35, 0.7, -2.0] });
    await reach('sailor', t.labels.sailor, t.goals.gascony, false);
    f.setFace('delight'); await dir.say('flea', t.landed.gascony);
    await showMap(g, 3);

    // Dorset
    await dir.fade(() => { w.hide(rat, sailor); seat.visible = false; going.visible = true; bale.visible = false; hop.put(-0.7, 0, 0.9); });
    await reach('shore', t.labels.shore, t.goals.dorset, false);
    f.setFace('smug'); await dir.say('flea', t.landed.dorset);
    await showMap(g, 4);
    seen(); w.onUpdate = null;
    f.play('gloat');
    w.shot([0.35, 1.25, 1.5], [0.05, 0.75, -0.95], 1.2);
    await dir.question('route', t.question, (['wind', 'trade', 'army'] as const).map((k) => ({ id: k, label: t.answers[k] })), 'trade', (id) => t.after[id as keyof typeof t.after]);
    await dir.card(t.card);
  } finally { hop.dispose(); rat.speed = 6; rat.skin.pale.value = 0; dir.panel(); }
}
