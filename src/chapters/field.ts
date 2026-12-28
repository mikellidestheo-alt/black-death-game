import { carry } from '../scene/grip';
import { Vector3 } from 'three';
import { text } from '../core/i18n';
import { NEEDS } from '../game/needs';
import { fill, type Game } from '../game/Game';
import { CONSEQUENCES, CUT_SECONDS, DAY_SECONDS, REASONS, STRIPS, TERM, lordPays, mostStrips, type Reason } from '../rules/field';
import { ChurchWall } from '../scene/indoors';
import { CornField } from '../scene/outdoors';
import { prop } from '../scene/props';
import { el } from '../ui/dom';

const t = text.field;
let wall: ChurchWall | null = null;

export async function play(g: Game): Promise<void> {
  const { dir, world: w } = g;
  await dir.fade(() => dir.after(w.load(NEEDS[6]!)), `${text.chapters[5]!.when}. ${text.chapters[5]!.role}`);
  const f = new CornField();
  w.go(f, 'day'); w.play('village-day'); w.sounds.loop('village');
  const wat = w.person('apprentice').standUp().place(-0.9, 2.1, 0.3), will = w.person('reaper').standUp().place(0.75, 2.0, -0.35);
  const tool = (key: string) => w.keep(key, () => { const o = prop('sickle', 0, 0, 0, 0, 1 / 0.275); o.rotation.set(1.2, 0, 0); return o; });
  carry(wat, tool('sickle1'), [0, 0.1, 0]); carry(will, tool('sickle2'), [0, 0.1, 0]);
  wat.look(will.bone('head')); will.look(wat.bone('head'));
  w.shot([0, 1.9, 6.6], [0, 1.0, 0.4], 0);
  const seen = dir.finds({ sickle: [1.55, 0.75, 2.0], village: [10.0, 3.2, -13] });
  await dir.say(null, t.open);
  await dir.say('reaper', t.will, will);
  seen();
  wat.look(null); will.look(null);

  // Two people, twelve strips, one afternoon
  w.shot([0, 4.6, 6.3], [0, 0.35, -1.5], 1.4);
  let time = DAY_SECONDS, saved = 0, helped = 0, started = false, busy = false;
  const sky = el('b'), count = el('strong');
  dir.panel(el('div', { class: 'chart' }, el('span', {}, `${t.left}: `, count), el('div', { class: 'meter' }, el('span', {}, t.sky), el('i', {}, sky))));
  const show = (): void => { count.textContent = `${saved} ${text.ui.of} ${STRIPS}`; sky.style.transform = `scaleX(${Math.max(0, time / DAY_SECONDS)})`; };
  show(); dir.goal(t.hold);
  const bring = (i: number): void => { if (f.strips[i]!.state !== 'ripe') return; f.cut(i); spots.drop(String(i)); saved++; show(); w.sounds.play('reap'); };
  const cut = (i: number): void => {
    if (busy || time <= 0 || f.strips[i]!.state !== 'ripe') return;
    started = busy = true;
    const at = f.strips[i]!.centre;
    void wat.walk(at.x - 0.2, at.z + 1.0, 5); let left = CUT_SECONDS;
    w.sounds.play('reap');
    job = (dt) => { left -= dt; if (left < CUT_SECONDS * 0.6) wat.busy = 'reaping'; if (left <= 0) { job = null; wat.busy = 'none'; busy = false; bring(i); } };
  };
  let job: ((dt: number) => void) | null = null;
  const spots = dir.spots(f.strips.map((s, i) => ({ id: String(i), label: `${t.cut} ${i + 1}`, icon: 'sickle', at: s.centre.clone().add(new Vector3(0, 0.55, 0)) })), (id) => cut(Number(id)), true, 'small');
  void will.walk(f.strips[5]!.centre.x, f.strips[5]!.centre.z + 1, 2).then(() => { will.busy = 'reaping'; });
  const cap = mostStrips();
  w.onUpdate = (dt) => {
    job?.(dt);
    if (!started) return;
    time -= dt; show();
    if (helped < 2 && time < DAY_SECONDS * (helped ? 0.35 : 0.68) && saved < cap) { bring([5, 11][helped]!); helped++; }
  };
  try { await dir.when(() => (time <= 0 || saved >= cap) && !busy); } finally { spots.close(); w.onUpdate = null; }
  dir.goal(''); dir.panel(); will.busy = wat.busy = 'none';
  f.storm(); w.sounds.loop('rain');
  w.shot([0, 3.4, 6.9], [0, 0.6, -1.0], 2);
  await dir.say(null, fill(t.after, { n: saved }));
  const flea = w.flea(); flea.root.visible = true; flea.root.scale.setScalar(0.7); flea.root.position.set(-1.3, 0, 3.0); flea.root.rotation.y = 0.2; flea.setFace('neutral');
  w.shot([-0.8, 1.2, 5.6], [-0.95, 0.6, 1.4], 1.2);
  await dir.say('flea', t.fleaHarvest);

  // The lord needs them now
  const lord = w.person('lord');
  await dir.fade(() => {
    f.rain.points.visible = false; w.sounds.loop('village'); w.hide(flea);
    wat.standUp().place(-0.8, 2.0, 0.9); will.standUp().place(-1.75, 1.6, 0.9); lord.standUp().place(0.75, 1.95, -0.9).strike('point', true);
    lord.look(wat.bone('head')); wat.look(lord.bone('head')); will.look(lord.bone('head'));
    w.shot([-0.1, 1.6, 5.4], [-0.1, 1.05, 1.6], 0);
  });
  const again = dir.finds({ sickle: [-1.75, 0.75, 1.9], village: [1.5, 3.6, -25] });
  await dir.say('lord', t.lordAsks, lord);
  const asked = Number(await dir.choose(t.wage, (['3', '4', '6'] as const).map((k) => ({ id: k, label: t.wages[k], icon: 'coin' }))));
  const reason = (await dir.choose(t.reason, REASONS.map((r) => ({ id: r, label: t.reasons[r] })))) as Reason;
  await dir.say('you', `${t.reasons[reason]}.`, wat);
  const pays = lordPays(asked, reason);
  lord.setFace('disgust').strike('folded'); w.sounds.play('coin');
  await dir.say('lord', fill(pays >= asked ? t.lordSays.yes : t.lordSays.less, { n: pays }), lord);
  await dir.say('flea', t.lordWhy[reason]);
  wat.setFace('smug');
  await dir.say('flea', t.power);

  again();

  // And then the king's law
  const scroll = w.keep('scroll', () => { const o = prop('scroll', 0, 0, 0, 0, 0.9 / 0.275); o.rotation.set(-Math.PI / 2, 0, 0); return o; });
  carry(lord, scroll, [0, 0.02, 0]); lord.strike('hold').setFace('smug'); w.sounds.play('page');
  await dir.say('lord', t.law, lord);
  wat.setFace('sad');
  await dir.say('you', t.lawLine, wat);
  await dir.card(t.lawCard);
  scroll.visible = false; lord.strike('folded').setFace('plain');

  // What came quickly and what came later
  for (const c of CONSEQUENCES) {
    const pick = await dir.choose(`${t.sort} ${text.consequences[c].name}`, [{ id: 'short', label: t.short, icon: 'quick' }, { id: 'long', label: t.long, icon: 'slow' }]);
    const ok = pick === TERM[c];
    dir.mark(`term-${c}`, ok);
    await dir.say('flea', fill(ok ? t.sortRight : t.sortWrong, { why: text.consequences[c].why }));
  }

  // One line on the church wall
  await dir.fade(() => { wall ??= new ChurchWall(); w.go(wall, 'night'); wall.write([]); w.play('the-pit'); w.sounds.loop('fire'); w.shot([0.1, 1.5, 3.5], [0, 1.22, 0], 0); });
  await dir.say(null, t.wallOpen);
  const words: string[] = [];
  for (let i = 0; i < 3; i++) {
    const pick = await dir.choose(t.wallPrompt[i]!, t.wallWords[i]!.map((x, n) => ({ id: String(n), label: x })));
    words.push(t.wallWords[i]![Number(pick)]!);
    wall!.write([...words]); w.sounds.play('scratch');
    await dir.wait(1.6);
  }
  g.progress.wall = words; g.save();
  await dir.say('flea', t.wallDone);
  await dir.card(t.wallCard);
}
