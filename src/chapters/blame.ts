import { Vector3 } from 'three';
import { text } from '../core/i18n';
import { NEEDS } from '../game/needs';
import { fill, type Game } from '../game/Game';
import type { World } from '../game/World';
import { ACTIONS, ACTION_PICKS, BEST_USE, EFFECT, VOICES, type Action, type Use, type Voice } from '../rules/village';
import { UNIT, type Name, type PoseName } from '../scene/Actor';
import { gripTool } from '../scene/grip';
import { ChurchInside } from '../scene/indoors';
import { Village } from '../scene/outdoors';
import { Flame, Specks } from '../scene/Place';
import { prop } from '../scene/props';
import type { Speaker } from '../ui/Director';
import { el } from '../ui/dom';
import { icon } from '../ui/icons';

const t = text.blame;
const VOICE: Record<Voice, { model: Name; who: Speaker; at: [number, number, number]; pose: PoseName }> = {
  god: { model: 'priest', who: 'priest', at: [-2.0, -1.0, 0.45], pose: 'pray' },
  planets: { model: 'physician', who: 'physician', at: [-0.68, -1.65, 0.15], pose: 'point' },
  air: { model: 'baker', who: 'baker', at: [0.72, -1.65, -0.15], pose: 'sniff' },
  catching: { model: 'wisewoman', who: 'wisewoman', at: [2.0, -1.0, -0.45], pose: 'folded' },
};
let church: ChurchInside | null = null;
let street: Village | null = null;

/** Shows what one plan really did, with whoever took part. */
function stage(w: World, a: Action): void {
  const f = w.flea(); f.root.visible = true; f.root.scale.setScalar(0.95); f.root.rotation.y = 0.25;
  const good = EFFECT[a] > 0; f.setFace(good ? 'fear' : EFFECT[a] < 0 ? 'delight' : 'smug');
  const p = (n: Name, x: number, z: number, turn: number, pose: PoseName) => w.person(n).standUp().place(x, z, turn).strike(pose, true);
  for (const n of ['priest', 'baker', 'wisewoman', 'oldwoman', 'reaper'] as const) w.hide(w.person(n));
  const all = (dt: (d: number) => void): void => { const was = w.onUpdate; w.onUpdate = (d) => { was?.(d); dt(d); }; };
  switch (a) {
    case 'pray': {
      p('priest', -0.6, 0.0, 1.35, 'pray'); p('oldwoman', -1.35, -0.12, 1.35, 'pray'); p('baker', -2.05, 0.05, 1.35, 'pray'); p('reaper', -2.75, -0.1, 1.35, 'pray');
      f.root.position.set(0.75, 0, 1.0); f.root.rotation.y = -0.3; w.sounds.play('bell'); w.shot([-0.3, 1.7, 5.0], [-0.75, 0.85, 0], 0); break;
    }
    case 'fires': {
      for (const [x, z] of [[-1.6, -0.6], [1.5, -0.9]] as const) { const b = prop('brazier', x, 0, z, 0, 1.3), l = new Flame(0.09, 4, 6, '#ff9440'), s = new Specks(26, new Vector3(0.6, 2.6, 0.6), new Vector3(0.05, 0.5, 0), '#9fb0aa', 0.5, 0.16); l.group.position.set(x, 0.42, z); s.points.position.set(x, 0.5, z); w.add(b, l.group, s.points); let c = 0; all((d) => { l.update(d); c += d; s.update(c); }); }
      p('baker', -0.2, -1.3, 0.1, 'folded'); f.root.position.set(0.5, 0, 1.0); f.root.rotation.y = -0.1; w.sounds.loop('fire'); w.shot([0.1, 1.6, 4.9], [0, 0.8, -0.3], 0); break;
    }
    case 'clean': {
      const b = p('baker', -0.9, -0.5, 0.7, 'dig'); b.busy = 'digging'; const broom = prop('broom', 0, 0, 0, 0, 0.9), grip = gripTool(b, broom, 4.7 * UNIT * 0.9); w.add(broom); all(() => grip(true));
      const r = w.beast('rat').place(1.4, -0.9, 1.5); all((d) => { r.root.position.x += d * 0.35; if (r.root.position.x > 6) r.root.visible = false; }); w.sounds.play('rat');
      f.root.position.set(0.55, 0, 1.1); w.shot([0.35, 1.5, 4.8], [0.1, 0.8, -0.2], 0); break;
    }
    case 'shut': {
      p('wisewoman', -5.9, -1.75, 2.75, 'offer'); w.add(prop('basket_big', -6.15, 0, -2.3, 0.4, 0.55), prop('jug', -6.6, 0, -2.2, 0, 0.8)); f.root.position.set(-4.75, 0, -1.1); f.root.rotation.y = 0.4; w.sounds.play('knock');
      w.shot([-4.6, 1.6, 2.4], [-5.7, 0.95, -2.4], 0); break;
    }
    case 'leave': {
      const c = prop('cart', 0.9, 0, -0.6, 1.3), s = prop('sack', 0.75, 0.75, -0.6, 0, 0.7), b = prop('bale', 1.2, 0.75, -0.6, 0.3, 0.6); w.add(c, s, b);
      const x = p('reaper', -0.9, 0.0, 1.5, 'stand'), y = p('oldwoman', -1.6, 0.35, 1.5, 'stand'); void x.walk(0.0, 0.1, 0.35); void y.walk(-0.75, 0.45, 0.35);
      f.root.position.set(1.15, 1.32, -0.45); f.root.scale.setScalar(0.7); f.root.rotation.y = 0.1; w.shot([0.6, 1.8, 4.9], [0.15, 0.95, -0.4], 0); break;
    }
  }
}

export async function play(g: Game): Promise<void> {
  const { dir, world: w } = g;
  await dir.fade(() => dir.after(w.load(NEEDS[4]!)), `${text.chapters[3]!.when}. ${text.chapters[3]!.role}`);
  church ??= new ChurchInside();
  w.go(church, 'day'); w.play('village-day'); w.sounds.loop('fire');
  const actors = Object.fromEntries(VOICES.map((v) => [v, w.person(VOICE[v].model).standUp().place(...VOICE[v].at).strike('folded', true)])) as Record<Voice, ReturnType<World['person']>>;
  w.person('oldwoman').standUp().place(-3.0, -2.6, 0.5).strike('cower', true).setFace('fear'); w.person('reaper').standUp().place(3.1, -2.7, -0.5).strike('folded', true).setFace('sad');
  const head = (v: Voice): Vector3 => actors[v].bone('head').getWorldPosition(new Vector3()).add(new Vector3(0, 0.62, 0));
  const all = (secs: number): void => w.shot([0, 1.75, 4.5], [0, 1.15, -1.4], secs);
  all(0);
  await dir.say(null, t.open);
  const seen = dir.finds({ floor: [0, 0.2, -2.3] });
  const left = new Set(VOICES);
  while (left.size) {
    const v = (await dir.tap([...left].map((x) => ({ id: x, label: t.voiceNames[x], icon: x, at: () => head(x) })), t.prompt)) as Voice;
    left.delete(v);
    const c = VOICE[v], a = actors[v], s = text.voices[v];
    w.shot([c.at[0] * 0.72 + 0.35, 1.5, c.at[1] + 2.5], [c.at[0], 1.12, c.at[1]], 1.1);
    a.strike(c.pose); await dir.say(c.who, s.says, a); a.strike('folded');
    // The source card: who, when and why
    const go = el('button', { type: 'button', class: 'next' }, text.ui.continue);
    w.sounds.play('page');
    await dir.modal(el('div', { class: 'card', role: 'dialog', 'aria-modal': 'true', 'aria-label': t.card }, el('div', { class: 'words' }, el('span', { class: 'tag' }, icon('book', 20), text.ui.historyCard), el('h2', {}, t.card),
      el('dl', { class: 'facts' }, el('dt', {}, t.who), el('dd', {}, s.who), el('dt', {}, t.when), el('dd', {}, s.when), el('dt', {}, t.why), el('dd', {}, s.why)), go)), go);
    const best = BEST_USE[v];
    const pick = (await dir.choose(t.ask, (['a', 'b', 'c'] as const).map((k) => ({ id: k, label: s.uses[k] })))) as Use;
    dir.mark(`use-${v}`, pick === best);
    await dir.say('flea', pick === best ? t.useRight : fill(t.useWrong, { best: fill(t.bestIs, { use: `${s.uses[best][0]!.toLowerCase()}${s.uses[best].slice(1)}.` }) }));
    all(1.1);
    if (left.size === 1) { await dir.say('wisewoman', t.rumour, actors.catching); await dir.card(t.jewsCard); }
  }
  const plans = (await dir.pick(t.choose, ACTIONS.map((a) => ({ id: a, label: text.actions[a].name, icon: a })), ACTION_PICKS, t.go)) as Action[];
  g.progress.fate.slowed = plans.reduce((n, a) => n + EFFECT[a], 0) > 0;

  seen();
  const good = plans.filter((a) => EFFECT[a] > 0);
  const reveal = await dir.hunch('hunch-plan', t.hunch, [...plans.map((a) => ({ id: a as string, label: text.actions[a].name, icon: a })), { id: 'both', label: t.hunchBoth, icon: 'tick' }, { id: 'neither', label: t.hunchNeither, icon: 'dash' }], [good.length === 2 ? 'both' : good[0] ?? 'neither']);

  await dir.fade(() => { street ??= new Village(true); w.go(street, 'night'); w.play('flea-night'); w.sounds.loop('night'); stage(w, plans[0]!); }, text.ui.dark);
  await dir.say('flea', t.night);
  const tell = async (a: Action): Promise<void> => {
    dir.goal(text.actions[a].name);
    await dir.say('flea', text.actions[a].night);
    dir.goal('');
  };
  await tell(plans[0]!);
  w.flea().setFace('neutral');
  await dir.say('flea', t.marchers);
  await dir.card(t.flagCard, '48-card-flagellants.webp', t.flagCard.title);
  await dir.fade(() => { w.reset(); stage(w, plans[1]!); });
  await dir.say('flea', t.nightNext);
  await tell(plans[1]!);
  reveal();
  await dir.say('flea', t.hunchAfter[String(good.length) as '0' | '1' | '2']);
  w.flea().setFace('neutral');
  await dir.say('flea', t.catch);
  await dir.card(t.catsCard, '49-card-cats-dogs.webp', t.catsCard.title);
  w.flea().setFace('smug');
  await dir.say('flea', t.end);
}
