import { carry } from '../scene/grip';
import { Vector3 } from 'three';
import { text } from '../core/i18n';
import { fill, type Game } from '../game/Game';
import { NEEDS } from '../game/needs';
import { HopControl, type Target } from '../game/HopControl';
import type { World } from '../game/World';
import { CAUSES, CURES, PICKS, fits, help, marks, type Cause, type Cure } from '../rules/cures';
import { ILLNESSES, PATIENTS, STAGES, diagnose, isNextStage, type PatientId, type Place, type Stage } from '../rules/signs';
import type { Actor } from '../scene/Actor';
import { Sickroom, boil } from '../scene/indoors';
import { Flame, Specks } from '../scene/Place';
import { prop } from '../scene/props';
import { chart } from '../ui/chart';
import { el } from '../ui/dom';

const t = text.visit;
const BED = { x: -1.05, z: -0.22 };
const DOC = [-0.2, -1.2] as const;
let room: Sickroom | null = null;

interface Cast { doc: Actor; maud: Actor; hob: Actor }

/** Where a place on a patient's body is, in the room. */
const spotAt = (p: Actor, place: Place, flask: Vector3): (() => Vector3) => () => {
  const b = (n: string, x: number, y: number, z: number): Vector3 => p.bone(n).getWorldPosition(new Vector3()).add(new Vector3(x, y, z));
  switch (place) {
    case 'forehead': return b('head', 0, 0.2, -0.24);
    case 'breath': return b('head', 0, 0.2, 0.02);
    case 'arm': return b('upperR', -0.05, 0.08, 0.1);
    case 'wrist': return b('handL', 0, 0.06, 0);
    case 'chest': return b('chest', 0, 0.22, 0.02);
    case 'flask': return flask;
  }
};

async function examine(g: Game, id: PatientId, p: Actor, c: Cast, shown: (place: Place) => void): Promise<void> {
  const { dir, world: w } = g, found = new Map<Place, string>(), notes = text.findings[id] as Partial<Record<Place, string>>;
  const flask = new Vector3(0.55, 0.72, 0.35);
  const draw = (): void => dir.panel(chart(t.patients[id], PATIENTS[id].places.map((pl) => ({ icon: pl, label: text.places[pl], found: found.get(pl)?.replace(/\. .*/, '') ?? null }))));
  draw();
  dir.goal(t.examine);
  while (found.size < PATIENTS[id].places.length) {
    const left = PATIENTS[id].places.filter((pl) => !found.has(pl));
    const place = (await dir.tap(left.map((pl) => ({ id: pl, label: text.places[pl], icon: pl, at: spotAt(p, pl, flask), ring: true })))) as Place;
    found.set(place, notes[place]!);
    c.doc.strike(place === 'flask' ? 'hold' : place === 'breath' ? 'stoop' : 'reach');
    shown(place);
    draw();
    const at = spotAt(p, place, flask)();
    w.shot(place === 'flask' ? [at.x - 0.15, at.y + 0.35, at.z + 1.35] : id === 'walter' ? [at.x + 0.25, at.y + 0.15, at.z + 1.35] : [at.x + 0.3, at.y + 0.95, at.z + 1.15], [at.x + 0.08, at.y - 0.02, at.z], 0.8);
    await dir.say(null, notes[place]!, undefined, at);
    // Step back whenever the flask comes before or after, or the next label could be behind the camera.
    if (PATIENTS[id].places.includes('flask') && found.size < PATIENTS[id].places.length && (place === 'flask' || !found.has('flask'))) w.shot([0.55, 1.55, 2.2], [-0.85, 0.85, -0.7], 0.9);
  }
  dir.goal('');
  c.doc.strike('stand');
}

/** Asks until the answer is right. Only the first answer counts. */
async function diagnosis(g: Game, id: PatientId): Promise<void> {
  const name = text.villagers[id];
  for (;;) {
    const pick = await g.dir.choose(fill(t.diagnose, { name }), ILLNESSES.map((i) => ({ id: i, label: text.illnesses[i].name, note: text.illnesses[i].signs, icon: i })));
    const ok = diagnose(id, pick as (typeof ILLNESSES)[number]);
    g.dir.mark(`dx-${id}`, ok);
    await g.dir.say(ok ? 'physician' : 'wisewoman', ok ? t.dxRight[id] : t.dxWrong[id]);
    if (ok) { g.dir.panel(); return; }
  }
}

/** Puts one cure on show beside the bed. */
function lay(w: World, cure: Cure, i: number): { at: Vector3; stop: () => void } {
  const at = [new Vector3(-0.3, 0, 0.35), new Vector3(0.3, 0, 0.05), new Vector3(0.85, 0, 0.5)][i]!;
  const top = new Vector3(at.x, 0.6, at.z);
  const none = (): void => undefined;
  switch (cure) {
    case 'chicken': { const b = w.beast('chicken'); b.place(-0.98, -0.62, 0.5, (room?.bedTop ?? 0.5) + 0.26); b.mood = 'idle'; w.sounds.play('chicken'); return { at: new Vector3(-0.95, 1.12, -0.62), stop: none }; }
    case 'toad': { const b = w.beast('toad-dried'); b.place(-0.82, -1.14, 0.8, (room?.bedTop ?? 0.5) + 0.27); w.sounds.play('squelch'); return { at: new Vector3(-0.78, 1.0, -1.12), stop: none }; }
    case 'herbs': {
      const b = prop('brazier', at.x, 0, at.z, 0, 0.9), f = new Flame(0.05, 1.2, 3), s = new Specks(24, new Vector3(0.4, 1.4, 0.4), new Vector3(0, 0.3, 0), '#cfd8cc', 0.3, 0.14);
      f.group.position.set(at.x, 0.3, at.z); s.points.position.set(at.x, 0.4, at.z); w.add(b, f.group, s.points);
      let c = 0; const was = w.onUpdate; w.onUpdate = (dt) => { was?.(dt); f.update(dt); c += dt; s.update(c); }; w.sounds.loop('fire');
      return { at: top.setY(0.95), stop: none };
    }
    case 'prayer': w.add(prop('cross', at.x, 0.47, at.z, -0.3, 0.7), prop('stool', at.x, 0, at.z, 0.4, 0.95)); return { at: top.setY(0.95), stop: none };
    case 'bleeding': w.add(prop('bleeding_bowl', at.x, 0.47, at.z, 0.2, 0.55), prop('stool', at.x, 0, at.z, 0.9, 0.95)); return { at: top, stop: none };
    case 'lancing': w.add(prop('knife', at.x, 0.47, at.z, 0.6, 0.8), prop('stool', at.x, 0, at.z, 0.1, 0.95)); w.sounds.play('squelch'); return { at: top, stop: none };
    case 'vinegar': w.add(prop('vinegar', at.x, 0.47, at.z, 0.2, 0.6), prop('stool', at.x, 0, at.z, 1.3, 0.95)); return { at: top.setY(0.95), stop: none };
    case 'apart': { const b = prop('broom', at.x, 0, at.z, 0.2, 1); w.add(b); return { at: top.setY(1.0), stop: none }; }
  }
}

export async function play(g: Game): Promise<void> {
  const { dir, world: w } = g;
  await dir.fade(() => dir.after(w.load({ people: ['physician', 'wisewoman', 'hob', 'lord'], sets: NEEDS[3]!.sets!, flea: true })), `${text.chapters[2]!.when}. ${text.chapters[2]!.role}`);
  void w.load({ people: ['agnes', 'walter', 'impostor'], beasts: ['chicken', 'toad-dried', 'rat'] }).catch(() => undefined);
  room ??= new Sickroom(w.engine.scene);
  const r = room;
  const flask = prop('flask', 0.55, 0.47, 0.35, 0, 0.8); 
  r.blanket.visible = r.bed.visible = true; r.cloth.visible = false; r.table.visible = r.stool.visible = true;
  w.go(r, 'day'); w.add(flask); w.play('sickroom'); w.sounds.loop('fire');

  const doc = w.person('physician').standUp().place(0.35, 1.0, 0.5), maud = w.person('wisewoman').standUp().place(-1.98, -0.55, 1.2), lord = w.person('lord').standUp().place(1.5, 0.35, -0.6);
  const hob = w.person('hob').standUp().lieAt(BED.x, r.bedTop + 0.1, BED.z);
  const c: Cast = { doc, maud, hob };
  const gross = (): boolean => !w.settings.lessGross;
  const sores = (hob.root.userData['sores'] ??= (() => {
    const a = boil(0.36), b = boil(0.17), n = boil(0.2);
    a.rotation.set(0, -0.9, 0); b.rotation.set(0, -0.7, 0); hob.attach('chest', a, [-1.04, 3.5, 0.4]); hob.attach('chest', b, [-0.98, 2.98, 0.5]); n.rotation.y = -1; hob.attach('head', n, [-0.46, 4.4, 0.34]);
    return [a, b, n];
  })()) as ReturnType<typeof boil>[];
  for (const s of sores) s.visible = false;
  hob.skin.flush.value = 0.55; hob.skin.rash.value = 0; hob.skin.pale.value = 0; hob.setFace('sad'); hob.busy = 'shivering';
  maud.look(hob.bone('head')); doc.look(lord.bone('head')); lord.look(doc.bone('head')); doc.setFace('smug');

  // 1. The summons, the fee and the herbs
  w.shot([0.95, 1.45, 3.35], [0.75, 1.15, 0], 0);
  lord.strike('point');
  const seen = dir.finds({ bed: [-1.3, 0.5, 0.1] });
  await dir.say('lord', t.summonsLord, lord);
  lord.strike('offer');
  const purse = prop('purse', 0.98, 1.02, 0.72, 0.3, 0.8); w.add(purse);
  await dir.tap([{ id: 'fee', label: t.fee, at: purse }], t.steps.door);
  w.sounds.play('coin'); purse.visible = false; doc.strike('folded'); lord.strike('folded');
  await dir.say('physician', t.feeLine, doc);
  doc.look(maud.bone('head'));
  await dir.tap([{ id: 'herbs', label: t.herbs, icon: 'herbs', at: () => doc.bone('head').getWorldPosition(new Vector3()).add(new Vector3(0, 0.1, 0.2)) }], t.steps.door);
  const posy = prop('herbs', 0, 0, 0, 0, 2.2); posy.rotation.x = Math.PI; carry(doc, posy, [0, 0.45, 0]); doc.strike('sniff');
  await dir.say('physician', t.herbsLine, doc);
  void lord.walk(3.4, 1.6);
  void doc.walk(-0.1, 0.0, 1.5).then(() => doc.walk(DOC[0], DOC[1], 1.3)).then(() => doc.turnTo(-1.05, -1.5));
  w.shot([0.55, 1.55, 2.2], [-0.85, 0.85, -0.7], 1.8);
  maud.setFace('disgust'); maud.strike('folded');
  await dir.say('wisewoman', t.maud, maud);
  posy.removeFromParent(); doc.strike('stand'); w.hide(lord); doc.look(hob.bone('head')); doc.setFace('plain'); maud.setFace('plain');
  await dir.wait(0.3); doc.place(...DOC, 0); doc.turnTo(-1.05, -1.5);

  seen();

  // 2. Six places to check
  await examine(g, 'hob', hob, c, (place) => {
    if (place === 'arm') { hob.strike('liftArm'); w.sounds.play('squelch'); doc.setFace('disgust'); if (gross()) for (const s of sores) s.visible = true; }
    else { hob.strike('lie'); doc.setFace('plain'); }
    if (place === 'chest' && gross()) hob.skin.rash.value = 0.9;
    if (place === 'breath') { doc.setFace('disgust'); w.sounds.play('cough'); }
  });
  hob.strike('lie'); doc.setFace('plain');
  w.shot([0.55, 1.55, 2.2], [-0.85, 0.85, -0.7], 1);

  // 3. The order of the signs
  const done: Stage[] = [];
  let clean = true;
  while (done.length < STAGES.length) {
    const left = STAGES.filter((s) => !done.includes(s)).sort((a, b) => (a === 'fever' ? 1 : a === 'rash' ? -1 : 0) - (b === 'fever' ? 1 : b === 'rash' ? -1 : 0));
    if (left.length === 1) { done.push(left[0]!); break; }
    const pick = (await dir.choose(done.length ? t.order2 : t.order, left.map((s) => ({ id: s, label: text.stages[s], icon: s })))) as Stage;
    if (isNextStage(done, pick)) { done.push(pick); w.sounds.play('tap'); } else { clean = false; dir.stamp(false); await dir.say('wisewoman', t.orderHint, maud); }
  }
  dir.mark('order', clean, true);
  await dir.say('physician', t.orderRight, doc);
  await diagnosis(g, 'hob');

  // 4. Two more patients
  await dir.fade(async () => {
    flask.visible = false;
    await dir.after(w.load({ people: ['agnes', 'walter', 'impostor'], beasts: ['chicken', 'toad-dried', 'rat'] }));
    w.hide(hob); const a = w.person('agnes').standUp().lieAt(BED.x, r.bedTop + 0.1, BED.z); a.skin.flush.value = 0.6; a.setFace('cough'); a.busy = 'coughing';
    maud.place(-1.98, -0.55, 1.2).look(a.bone('head')); doc.look(a.bone('head'));
  }, t.house2);
  const agnes = w.person('agnes');
  w.sounds.play('cough-bad'); w.sounds.often('cough-bad', 9, 15, 0.45);
  await dir.say('wisewoman', t.agnes, maud);
  await examine(g, 'agnes', agnes, c, (place) => {
    agnes.strike(place === 'arm' ? 'liftArm' : 'lie');
    if (place === 'breath') { w.sounds.play('cough-bad'); if (gross()) { r.cloth.position.set(-0.62, r.bedTop + 0.27, -0.95); r.cloth.visible = true; } }
  });
  w.shot([0.55, 1.55, 2.2], [-0.85, 0.85, -0.7], 1);
  await diagnosis(g, 'agnes');
  await dir.fade(() => {
    r.cloth.visible = false; w.hide(agnes); agnes.busy = 'none'; w.sounds.often(null);
    const x = w.person('walter').sitAt(0.55, 0.35, 0.1); x.setFace('sad'); x.skin.flush.value = 0; r.stool.visible = true;
    doc.place(-0.35, 0.05, 0).turnTo(0.55, 0.35); doc.look(x.bone('head')); maud.look(x.bone('head'));
    w.shot([0.75, 1.35, 2.6], [0.25, 0.95, 0], 0);
  }, t.house3);
  const walter = w.person('walter');
  await dir.say('wisewoman', t.walter, maud);
  await examine(g, 'walter', walter, c, (place) => { if (place === 'breath') { w.sounds.play('sneeze'); walter.setFace('cough'); } });
  walter.setFace('sad');
  w.shot([0.75, 1.35, 2.6], [0.25, 0.95, 0], 1);
  await diagnosis(g, 'walter');
  await dir.card(t.physicianCard);

  // 5. Why has this happened?
  await dir.fade(() => {
    w.hide(walter); w.person('hob'); hob.lieAt(BED.x, r.bedTop + 0.1, BED.z); hob.busy = 'shivering'; hob.setFace('sad');
    doc.place(...DOC, 0).turnTo(-1.05, -1.5); doc.look(hob.bone('head')); maud.look(doc.bone('head'));
    w.shot([0.55, 1.55, 2.2], [-0.7, 0.9, -0.7], 0);
  });
  const cause = (await dir.choose(t.cause, CAUSES.map((k) => ({ id: k, label: text.causes[k].name, note: text.causes[k].note, icon: k })), true)) as Cause;
  await dir.say('physician', t.causeLine, doc);

  // 6. The impostor
  w.sounds.play('knock');
  await dir.say(null, t.knock);
  const fake = w.person('impostor').standUp().place(2.0, 1.5, -1.8);
  doc.look(fake.bone('head')); maud.look(fake.bone('head')); doc.setFace('disgust'); maud.setFace('fear');
  w.shot([1.15, 1.45, 3.7], [0.45, 1.05, 0.2], 1.2);
  await dir.after(fake.walk(0.95, 0.65, 1.1));
  fake.turnTo(0.4, 3); fake.look(doc.bone('head')); fake.strike('talk');
  await dir.say('impostor', t.impostorLine, fake);
  for (;;) {
    const a = await dir.choose(t.impostorAsk, (['herbs', 'beak', 'young'] as const).map((k) => ({ id: k, label: t.impostorAnswers[k] })));
    dir.mark('impostor', a === 'beak');
    if (a === 'beak') break;
    await dir.say('wisewoman', t.impostorWrong[a as 'herbs' | 'young'], maud);
  }
  await dir.say('flea', t.impostorFlea);
  await dir.card(t.beakCard, '47-card-beaked-doctor.webp', t.beakCard.title);
  void fake.walk(3.4, 1.7, 1.6);

  // 7. The tray
  doc.setFace('plain'); maud.setFace('plain'); doc.look(hob.bone('head')); maud.look(hob.bone('head'));
  w.shot([0.55, 1.7, 2.5], [-0.55, 0.65, -0.5], 1.2);
  const cures = (await dir.pick(t.tray, CURES.map((k) => ({ id: k, label: text.cures[k].name, icon: k })), PICKS, t.trayGo)) as Cure[];
  w.hide(fake);
  r.stool.visible = false;
  const laid = cures.map((k, i) => ({ cure: k, ...lay(w, k, i) }));
  doc.strike('pray'); maud.strike('folded'); maud.setFace('disgust');
  await dir.say('physician', t.treat, doc);
  const m = marks(cures, cause);
  g.progress.fate.weakened = m.helped < 0; g.progress.fate.apart = cures.includes('apart');

  // 8. That night
  await dir.fade(() => {
    w.setTime('night'); w.play('sickroom'); w.hide(doc, maud); hob.busy = 'none'; hob.asleep = true; hob.setFace('plain');
    hob.skin.pale.value = m.helped < 0 ? 0.6 : 0;
    const f = w.flea(); f.root.scale.setScalar(0.62); f.root.position.set(0.1, 0, 1.25); f.root.rotation.y = 0.35; f.setFace('smug');
    w.shot([1.0, 0.9, 3.5], [0.65, 0.62, 0.1], 0);
  }, text.ui.dark);
  const f = w.flea();
  await dir.say('flea', t.night);
  await dir.turn('answer', t.turnAnswer);
  const reveal = await dir.hunch('hunch-cure', t.hunch, [...cures.map((k) => ({ id: k as string, label: text.cures[k].name, icon: k })), { id: 'none', label: t.hunchNone, icon: 'dash' }], [cures.includes('apart') ? 'apart' : 'none']);
  // The flea goes to each cure himself, hop by hop. A label does it in one tap.
  const hop = new HopControl(w, f, { minX: -0.7, maxX: 1.4, minZ: 0.1, maxZ: 1.6 }, 0.62), was = w.onUpdate;
  hop.put(0.1, 0, 1.25); hop.distance = 2.5; hop.lookAbove = 0.24;
  w.onUpdate = (dt) => { was?.(dt); hop.update(dt); };
  const landAt = (l: (typeof laid)[number]): Vector3 => l.cure === 'chicken' || l.cure === 'toad' ? new Vector3(-0.68, r.bedTop + 0.02, l.cure === 'toad' ? -0.3 : -0.05) : new Vector3(l.at.x - 0.05, 0, l.at.z + 0.5);
  const left = new Map<string, Target>(laid.map((l) => [l.cure, { id: l.cure, at: () => landAt(l), r: 0.45 }]));
  await dir.turn('hop', t.turnHop);
  try {
    while (left.size) {
      hop.targets = [...left.values()]; hop.frozen = false; dir.panel(); dir.goal(`${t.nightTap} (${fill(t.cureCount, { n: laid.length - left.size, all: laid.length })})`, 'leap');
      dir.footer(el('p', { class: 'hint' }, matchMedia('(pointer: coarse)').matches ? text.ship.hint : `${text.ship.hint} ${text.ship.hintKeys}`));
      let pick = '';
      hop.onLand = (x) => { if (x) pick = x.id; };
      const spots = dir.spots(laid.filter((l) => left.has(l.cure)).map((l) => ({ id: l.cure, label: text.cures[l.cure].name, icon: l.cure, at: () => landAt(l).add(new Vector3(0, 0.44, 0)) })), (id) => hop.hopTo(left.get(id)!), false);
      try { await dir.when(() => !!pick); } finally { spots.close(); dir.footer(); dir.goal(''); hop.onLand = () => undefined; hop.frozen = true; }
      left.delete(pick);
      const k = pick as Cure, h = help(k);
      f.setFace(h > 0 ? 'fear' : h < 0 ? 'delight' : k === 'prayer' || k === 'toad' ? 'bored' : 'smug');
      dir.panel(chart(text.cures[k].name, [
        { icon: fits(k, cause) ? 'tick' : 'cross', label: '', found: fits(k, cause) ? t.fitYes : t.fitNo },
        { icon: h > 0 ? 'tick' : h < 0 ? 'cross' : 'dash', label: '', found: t.helpWords[String(h) as '-1' | '0' | '1'] },
      ], text.causes[cause].name));
      await dir.say('flea', text.cures[k].verdict);
    }
  } finally { w.onUpdate = was; hop.dispose(); f.root.scale.setScalar(0.62); }
  dir.panel(); reveal(); f.setFace('smug');
  await dir.say('flea', cures.includes('apart') ? t.hunchAfter.apart : t.hunchAfter.none);
  dir.goal(''); dir.panel();
  if (cures.includes('toad') || cures.includes('chicken')) { await dir.card(t.toadCard); await dir.say('flea', t.bill); }

  // 9. Two marks, kept apart
  const go = el('button', { type: 'button', class: 'next' }, text.ui.continue);
  const mark = (q: string, a: string): HTMLElement => el('div', { class: 'mark' }, q, el('strong', {}, a));
  await dir.modal(el('div', { class: 'card', role: 'dialog', 'aria-modal': 'true', 'aria-label': t.marksTitle }, el('div', { class: 'words' }, el('h2', {}, t.marksTitle),
    el('div', { class: 'marks' }, mark(t.mark1, fill(t.outOf, { n: m.agreed })), mark(t.mark2, m.helped < 0 ? t.helped.worse : m.helped > 0 ? t.helped.some : t.helped.none)), el('p', {}, t.marksWhy), go)), go);
  f.root.scale.setScalar(1);
}
