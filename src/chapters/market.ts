import { carry } from '../scene/grip';
import { CatmullRomCurve3, ConeGeometry, Mesh, MeshBasicMaterial, RingGeometry, TubeGeometry, Vector3, type Object3D } from 'three';
import { text } from '../core/i18n';
import { NEEDS } from '../game/needs';
import { fill, type Game } from '../game/Game';
import { giver, meetingsOf, other, step, type Person } from '../rules/trails';
import type { Question } from '../rules/progress';
import type { Actor, Name } from '../scene/Actor';
import { Village } from '../scene/outdoors';
import { prop } from '../scene/props';
import { chart } from '../ui/chart';

const t = text.market;
type Errand = keyof typeof t.errands;
const ERRANDS: Errand[] = ['baker', 'shepherd', 'alewife', 'dog'];
const MODEL: Record<Exclude<Person, 'dog'>, Name> = { you: 'apprentice', smith: 'smith', shepherd: 'shepherd', clothseller: 'spinner', baker: 'baker', alewife: 'alewife' };
/** Where everyone stands: x, z and which way they face. */
const SPOT: Record<Person, [number, number, number]> = { you: [0.1, 1.7, 0.1], baker: [-2.75, -0.7, 0.75], shepherd: [-1.45, -2.3, 0.35], alewife: [0.35, -3.6, 0], clothseller: [2.9, -0.95, -0.7], smith: [2.05, -2.6, -0.45], dog: [1.45, 0.45, -0.5] };
const BY: Record<Errand, [number, number]> = { baker: [-1.75, 0.15], shepherd: [-0.75, -1.55], alewife: [0.1, -2.55], dog: [0.62, 0.75] };
let village: Village | null = null;
/** Where the flea stands when he visits somebody. */
const beside = (p: Person): [number, number] => [SPOT[p][0] + (SPOT[p][0] > 1 ? -0.62 : 0.62), SPOT[p][1] + 0.55];

export async function play(g: Game): Promise<void> {
  const { dir, world: w } = g;
  await dir.fade(() => dir.after(w.load(NEEDS[2]!)), `${text.chapters[1]!.when}. ${text.chapters[1]!.role}`);
  village ??= new Village();
  w.go(village, 'day'); w.play('village-day'); w.sounds.loop('village');
  const who = new Map<Person, Actor>();
  for (const [p, n] of Object.entries(MODEL) as [Exclude<Person, 'dog'>, Name][]) who.set(p, w.person(n).standUp().place(...SPOT[p]));
  const dog = w.beast('dog').place(...SPOT.dog), wat = who.get('you')!;
  dog.mood = 'idle';
  const head = (p: Person): Vector3 => p === 'dog' ? dog.root.position.clone().add(new Vector3(0, 0.75, 0)) : who.get(p)!.bone('head').getWorldPosition(new Vector3()).add(new Vector3(0, 0.55, 0));
  const wide = (secs: number): void => w.shot([0.35, 2.6, 7.5], [0.35, 1.6, -1.2], secs);
  who.get('clothseller')!.strike('folded'); who.get('smith')!.strike('talk').look(who.get('clothseller')!.bone('head'));
  wide(0);

  // Four ordinary errands
  await dir.say(null, t.day);
  const seen = dir.finds({ bread: [-3.75, 1.05, -1.1], smoke: [-7.2, 3.1, -4.4] });
  const left = new Set(ERRANDS);
  while (left.size) {
    dir.panel(chart(t.todo, ERRANDS.map((e) => ({ icon: 'tick', label: t.errands[e], found: left.has(e) ? null : t.errands[e] })), t.prompt));
    const pick = (await dir.tap([...left].map((e) => ({ id: e, label: t.errands[e], at: () => head(e) })))) as Errand;
    left.delete(pick);
    const [x, z] = BY[pick], them = pick === 'dog' ? null : who.get(pick)!, target = new Vector3(SPOT[pick][0], 0, SPOT[pick][1]);
    const mid = new Vector3((x + target.x) / 2, 0, (z + target.z) / 2);
    dir.panel();
    w.shot([mid.x + 0.7, 1.55, mid.z + 3.1], [mid.x, pick === 'dog' ? 0.75 : 1.05, mid.z], 1.6);
    wat.strike('stand');
    await dir.after(wat.walk(x, z, 1.9));
    wat.turnTo(target.x, target.z);
    let held: Object3D | null = null;
    if (them) { them.turnTo(x, z); them.look(wat.bone('head')); wat.look(them.bone('head')); }
    if (pick === 'baker') { held = prop('bread', 0, 0, 0, 0, 0.5 / 0.275); carry(them!, held, [0, 0.05, -0.22]); them!.strike('offer'); wat.strike('offer'); }
    else if (pick === 'shepherd') { them!.strike('shake'); wat.strike('shake'); }
    else if (pick === 'alewife') { held = prop('mug', 0, 0, 0, 0, 0.8 / 0.275); held.rotation.y = Math.PI; carry(wat, held, [0.21, 0.15, 0]); wat.strike('drink'); }
    else { wat.strike('stoop'); wat.look(dog.root); dog.mood = 'happy'; w.sounds.play('dog'); }
    await dir.say(pick === 'dog' ? null : pick, t.lines[pick], them ?? undefined);
    if (pick === 'dog') { dog.mood = 'scratch'; w.sounds.play('scratch'); wat.busy = 'scratching'; await dir.wait(1.1); wat.busy = 'none'; dog.mood = 'idle'; }
    held?.removeFromParent(); them?.strike('stand'); them?.look(null); wat.strike('stand').look(null);
    wide(1.2);
  }
  dir.panel();
  await dir.say(null, t.lines.over);
  seen();

  // The same square, the flea's way
  const f = w.flea();
  await dir.fade(() => {
    w.setTime('night'); w.play('flea-night');
    for (const [p, a] of who) { a.place(...SPOT[p]); a.strike('stand', true); a.look(null); }
    f.root.scale.setScalar(1.05); f.root.position.set(-1.35, 0, 1.75); f.root.rotation.y = 0.35; f.setFace('smug'); f.play('idle');
    w.shot([0.75, 3.3, 7.6], [0.75, 1.6, -0.8], 0);
  }, text.ui.dark);
  await dir.say('flea', t.night);
  // One carrier at a time. Only that person's meetings are drawn, and the hops run from the giver towards them.
  const gold = new MeshBasicMaterial({ color: '#ffc45e', fog: false, toneMapped: false }), path = new MeshBasicMaterial({ color: '#c97a2e', transparent: true, opacity: 0.8, fog: false }), thin = new MeshBasicMaterial({ color: '#bfe6df', transparent: true, opacity: 0.6, fog: false });
  const old = path.clone(); old.opacity = 0.35;
  const dart = new ConeGeometry(0.075, 0.2, 7).rotateX(Math.PI / 2), lamp = new Mesh(new RingGeometry(0.42, 0.52, 44), new MeshBasicMaterial({ color: '#ffcf7a', transparent: true, opacity: 0.95, depthWrite: false, fog: false }));
  lamp.rotation.x = -Math.PI / 2; w.add(lamp);
  const spot = (p: Person): Vector3 => new Vector3(SPOT[p][0], 0.03, SPOT[p][1]);
  const curve = (a: Person, b: Person, high: number): CatmullRomCurve3 => {
    const p = head(a).setY(a === 'dog' ? 0.55 : 1.05), q = head(b).setY(b === 'dog' ? 0.55 : 1.05), mid = p.clone().add(q).multiplyScalar(0.5); mid.y += high;
    return new CatmullRomCurve3([p, p.clone().lerp(mid, 0.5).setY(mid.y * 0.62 + p.y * 0.38 + 0.12), mid, q.clone().lerp(mid, 0.5).setY(mid.y * 0.62 + q.y * 0.38 + 0.12), q]);
  };
  let clock = 0, flow: { line: CatmullRomCurve3; darts: Mesh[] } | null = null;
  w.onUpdate = (dt) => {
    clock += w.settings.reducedMotion ? 0 : dt; lamp.scale.setScalar(1 + 0.08 * Math.sin(clock * 4.5));
    flow?.darts.forEach((d, i) => { const k = (i / flow!.darts.length + clock * 0.2) % 1; flow!.line.getPointAt(k, d.position); d.lookAt(d.position.clone().add(flow!.line.getTangentAt(k))); d.position.y += Math.abs(Math.sin(k * Math.PI * 6)) * 0.12; d.scale.setScalar(Math.min(1, k * 8, (1 - k) * 8)); });
  };
  const label = (p: Person): string => (p === 'you' ? text.ui.you : text.people[p]), short = (p: Person): string => label(p).split(/,| who| the /)[0]!;
  const inside = (p: Person): string => (label(p).toLowerCase().startsWith('the') ? label(p).toLowerCase() : short(p));
  const chain: Person[] = ['you'];
  const ledger = (): void => dir.panel(chart(t.trail, [...chain.map((p) => ({ icon: 'tick', label: '', found: short(p) as string | null })), ...(giver(chain.at(-1)!) ? [{ icon: 'tick', label: fill(t.trailAsk, { name: inside(chain.at(-1)!).toLowerCase() === 'you' ? 'you' : inside(chain.at(-1)!) }), found: null }] : [])], t.trailHead));
  ledger();
  await dir.say('flea', t.sight);
  await dir.turn('answer', t.turn);
  const known: Object3D[] = [];

  let now: Person = 'you';
  for (let n = 1; giver(now); n++) {
    const want: Person = giver(now)!, line = curve(want, now, 0.95), extra: Object3D[] = [], signs: { text: string; at: Vector3; kind?: string }[] = [{ text: fill(t.here, { name: short(now) }), at: spot(now).setY(-0.02), kind: 'me' }];
    lamp.position.copy(spot(now));
    const darts = Array.from({ length: 6 }, () => new Mesh(dart, gold)); flow = { line, darts };
    const rail = new Mesh(new TubeGeometry(line, 30, 0.012, 6), path); extra.push(...darts);
    const others: Person[] = [want];
    for (const m of meetingsOf(now)) if (!m.hopped && !chain.includes(other(m, now))) {
      const p = other(m, now), c = curve(p, now, 0.3); others.push(p);
      extra.push(new Mesh(new TubeGeometry(c, 30, 0.009, 6), thin)); signs.push({ text: t.touched, at: c.getPointAt(0.42).add(new Vector3(0, 0.1, 0)) });
    }
    // Always at least three people to choose from.
    for (const p of ['baker', 'alewife', 'shepherd', 'clothseller', 'smith'] as Person[]) if (others.length < 3 && !others.includes(p) && !chain.includes(p)) others.push(p);
    w.add(rail, ...extra);
    const quiet = dir.tags(signs);
    let tries = 0;
    try {
      for (;;) {
        dir.goal(n === 1 ? t.find : fill(t.find2, { name: inside(now) }), 'look');
        const pick = (await dir.tap(others.map((p) => ({ id: p, label: short(p), at: () => head(p), kind: tries && p === want ? 'safe' : '' })))) as Person;
        dir.goal('');
        const r = step(now, pick);
        if (!tries++) dir.mark(`trail${n}` as Question, r === 'right'); else dir.stamp(r === 'right');
        if (r === 'right') break;
        f.setFace('bored'); await dir.say('flea', t.wrong[r]);
      }
    } finally { quiet(); for (const o of extra) o.removeFromParent(); flow = null; }
    known.push(rail); rail.material = old;
    f.setFace('delight'); chain.push(want); ledger(); lamp.position.copy(spot(want));
    await dir.after(w.hopFlea(...beside(want)));
    await dir.say('flea', t.right[want as keyof typeof t.right]);
    now = want;
  }
  // Then the whole journey again, the right way round: from the bale to you.
  dir.goal(t.whole, 'leap');
  for (const p of [...chain].reverse().slice(1)) { lamp.position.copy(spot(p)); await dir.after(w.hopFlea(...beside(p))); await dir.wait(0.25); }
  await dir.wait(0.5);
  dir.goal(''); lamp.visible = false; for (const o of known) o.removeFromParent();
  dir.panel(); f.setFace('smug'); f.root.position.set(SPOT.clothseller[0] - 0.62, 0, SPOT.clothseller[1] + 0.55);
  w.shot([1.7, 2.5, 5.6], [1.9, 0.15, -0.9], 1.6);
  await dir.question('pattern', t.question, (['hands', 'close', 'bad'] as const).map((k) => ({ id: k, label: t.answers[k] })), 'close', (id) => t.after[id as keyof typeof t.after]);
  await dir.card(t.card);
}
