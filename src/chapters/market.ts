import { CatmullRomCurve3, Mesh, MeshBasicMaterial, SphereGeometry, TubeGeometry, Vector3, type Object3D } from 'three';
import { text } from '../core/i18n';
import { NEEDS } from '../game/needs';
import { fill, type Game } from '../game/Game';
import { MEETINGS, giver, step, type Person } from '../rules/trails';
import type { Question } from '../rules/progress';
import type { Actor, Name } from '../scene/Actor';
import { Village } from '../scene/outdoors';
import { prop } from '../scene/props';
import { chart } from '../ui/chart';
import { el } from '../ui/dom';

const t = text.market;
type Errand = keyof typeof t.errands;
const ERRANDS: Errand[] = ['baker', 'shepherd', 'alewife', 'dog'];
const MODEL: Record<Exclude<Person, 'dog'>, Name> = { you: 'apprentice', smith: 'smith', shepherd: 'shepherd', clothseller: 'spinner', baker: 'baker', alewife: 'alewife' };
/** Where everyone stands: x, z and which way they face. */
const SPOT: Record<Person, [number, number, number]> = { you: [0.1, 1.7, 0.1], baker: [-2.75, -0.7, 0.75], shepherd: [-1.45, -2.3, 0.35], alewife: [0.35, -3.6, 0], clothseller: [2.9, -0.95, -0.7], smith: [2.05, -2.6, -0.45], dog: [1.45, 0.45, -0.5] };
const BY: Record<Errand, [number, number]> = { baker: [-1.75, 0.15], shepherd: [-0.75, -1.55], alewife: [0.1, -2.55], dog: [0.62, 0.75] };
let village: Village | null = null;

export async function play(g: Game): Promise<void> {
  const { dir, world: w } = g;
  await dir.fade(() => dir.after(w.load(NEEDS[2]!)), `${text.chapters[1]!.when}. ${text.chapters[1]!.role}`);
  village ??= new Village();
  w.go(village, 'day'); w.play('village-day'); w.sounds.loop('wind');
  const who = new Map<Person, Actor>();
  for (const [p, n] of Object.entries(MODEL) as [Exclude<Person, 'dog'>, Name][]) who.set(p, w.person(n).standUp().place(...SPOT[p]));
  const dog = w.beast('dog').place(...SPOT.dog), wat = who.get('you')!;
  dog.mood = 'idle';
  const head = (p: Person): Vector3 => p === 'dog' ? dog.root.position.clone().add(new Vector3(0, 0.75, 0)) : who.get(p)!.bone('head').getWorldPosition(new Vector3()).add(new Vector3(0, 0.55, 0));
  const wide = (secs: number): void => w.shot([0.1, 2.5, 7.0], [0.1, 0.9, -1.2], secs);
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
    if (pick === 'baker') { held = prop('bread', 0, 0, 0, 0, 0.5 / 0.275); them!.attach('handR', held, [-1.35, 2.2, 0.55]); them!.strike('offer'); wat.strike('offer'); }
    else if (pick === 'shepherd') { them!.strike('shake'); wat.strike('shake'); }
    else if (pick === 'alewife') { held = prop('mug', 0, 0, 0, 0, 0.8 / 0.275); wat.attach('handR', held, [-1.35, 2.2, 0.55]); wat.strike('drink'); }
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
  const movers: { line: CatmullRomCurve3; dots: Mesh[] }[] = [];
  await dir.fade(() => {
    w.setTime('night'); w.play('flea-night');
    for (const [p, a] of who) { a.place(...SPOT[p]); a.strike('stand', true); a.look(null); }
    f.root.scale.setScalar(1.05); f.root.position.set(-1.35, 0, 1.75); f.root.rotation.y = 0.35; f.setFace('smug'); f.play('idle');
    w.shot([0.75, 3.3, 6.9], [0.75, 0.75, -0.8], 0);
  }, text.ui.dark);
  await dir.say('flea', t.night);
  const hopMat = new MeshBasicMaterial({ color: '#ffc45e', fog: false, toneMapped: false }), hopLine = new MeshBasicMaterial({ color: '#c97a2e', transparent: true, opacity: 0.6, fog: false }), thin = new MeshBasicMaterial({ color: '#bfe6df', transparent: true, opacity: 0.75, fog: false });
  const ball = new SphereGeometry(0.055, 10, 8);
  const bells: { text: string; at: Vector3 }[] = [];
  for (const m of MEETINGS) {
    const a = head(m.a).setY(m.a === 'dog' ? 0.55 : 1.05), b = head(m.b).setY(m.b === 'dog' ? 0.55 : 1.05), mid = a.clone().add(b).multiplyScalar(0.5); mid.y += m.hopped ? 0.95 : 0.3;
    const line = new CatmullRomCurve3([a, a.clone().lerp(mid, 0.5).setY(mid.y * 0.62 + a.y * 0.38 + 0.12), mid, b.clone().lerp(mid, 0.5).setY(mid.y * 0.62 + b.y * 0.38 + 0.12), b]);
    w.add(new Mesh(new TubeGeometry(line, 30, m.hopped ? 0.016 : 0.009, 6), m.hopped ? hopLine : thin));
    bells.push({ text: String(m.bell), at: line.getPointAt(m.bell === 1 ? 0.27 : m.bell === 3 ? 0.24 : m.bell === 6 ? 0.36 : 0.5).add(new Vector3(0, 0.14, 0)) });
    if (m.hopped) { const dots = Array.from({ length: 7 }, () => new Mesh(ball, hopMat)); w.add(...dots); movers.push({ line, dots }); }
  }
  let clock = 0;
  w.onUpdate = (dt) => { clock += w.settings.reducedMotion ? 0 : dt; for (const m of movers) m.dots.forEach((d, i) => { const k = (i / 7 + clock * 0.16) % 1; m.line.getPointAt(k, d.position); d.position.y += Math.abs(Math.sin(k * 40)) * 0.05; d.scale.setScalar(0.6 + k * 0.8); }); };
  const key = (): HTMLElement => {
    const row = (svg: string, words: string): HTMLElement => { const i = el('span', { 'aria-hidden': 'true' }); i.innerHTML = svg; return el('li', {}, i, el('span', {}, words)); };
    return el('div', { class: 'chart' }, el('h3', {}, t.key), el('ul', {}, row('<svg width="24" height="14"><circle cx="4" cy="7" r="2.4" fill="#a4591c"/><circle cx="12" cy="7" r="3.2" fill="#a4591c"/><circle cx="20" cy="7" r="4" fill="#a4591c"/></svg>', t.hopLine), row('<svg width="24" height="14"><path d="M1 7h22" stroke="#3f7f78" stroke-width="2"/></svg>', t.touchLine), row('<svg width="24" height="24"><circle cx="12" cy="12" r="10" fill="#fff6df" stroke="#2a1a11" stroke-width="2"/><text x="12" y="17" text-anchor="middle" font-size="14" font-weight="700" fill="#2a1a11">3</text></svg>', t.bell)));
  };
  const quiet = dir.tags(bells);
  dir.panel(key());
  await dir.say('flea', t.sight);

  // Back along the trail, one carrier at a time
  let now: Person = 'you';
  const label = (p: Person): string => (p === 'you' ? text.ui.you : text.people[p]);
  for (let n = 1; giver(now); n++) {
    const want: Person = giver(now)!, others: Person[] = (Object.keys(SPOT) as Person[]).filter((p) => p !== now);
    let tries = 0;
    for (;;) {
      const pick = (await dir.tap(others.map((p) => ({ id: p, label: label(p).split(/,| who| the /)[0]!, at: () => head(p) })), n === 1 ? t.find : fill(t.find2, { name: label(now).toLowerCase().startsWith('the') ? label(now).toLowerCase() : label(now).split(',')[0]! }))) as Person;
      const r = step(now, pick);
      if (!tries++) dir.mark(`trail${n}` as Question, r === 'right'); else dir.stamp(r === 'right');
      if (r === 'right') break;
      f.setFace('bored'); await dir.say('flea', t.wrong[r]);
    }
    f.setFace('delight');
    await dir.after(w.hopFlea(SPOT[want][0] + (SPOT[want][0] > 1 ? -0.62 : 0.62), SPOT[want][1] + 0.55));
    await dir.say('flea', t.right[want as keyof typeof t.right]);
    now = want;
  }
  quiet(); dir.panel(); f.setFace('smug');
  w.shot([1.6, 2.0, 4.2], [2.0, 0.95, -0.9], 1.6);
  await dir.question('pattern', t.question, (['hands', 'close', 'bad'] as const).map((k) => ({ id: k, label: t.answers[k] })), 'close', (id) => t.after[id as keyof typeof t.after]);
  await dir.card(t.card);
}
