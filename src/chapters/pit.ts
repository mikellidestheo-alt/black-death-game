import { text } from '../core/i18n';
import { NEEDS } from '../game/needs';
import { fill, type Game } from '../game/Game';
import { lostBy } from '../rules/candles';
import { FULL_DEPTH, GRAVES, daylight, dig, disturbed } from '../rules/pit';
import { UNIT } from '../scene/Actor';
import { gripTool } from '../scene/grip';
import { PitField } from '../scene/outdoors';
import { prop } from '../scene/props';
import { el } from '../ui/dom';

const t = text.pit;
/** A little shorter than the model, to suit an apprentice. */
const SPADE = 0.82;
let field: PitField | null = null;

/** The one chapter with no jokes and no rush of music. The flea stays silent until the end. */
export async function play(g: Game): Promise<void> {
  const { dir, world: w } = g;
  await dir.fade(() => dir.after(w.load(NEEDS[5]!)), `${text.chapters[4]!.when}. ${text.chapters[4]!.role}`);
  field?.group.removeFromParent();
  field = new PitField();
  const p = field;
  w.go(p, 'dusk'); w.play('the-pit'); w.sounds.loop('hill');
  const wat = w.person('apprentice').standUp().place(-1.7, 1.35, 0.4), master = w.person('oldman').standUp().place(-0.4, 1.75, -0.5);
  master.strike('folded', true).look(wat.bone('head')); wat.look(master.bone('head'));
  p.cart.position.set(9, 0, -2.6); p.spade.visible = false;
  const spade = prop('spade', 0, 0, 0, 0, SPADE), grip = gripTool(wat, spade, 4.95 * UNIT * SPADE), carry = (): void => grip(wat.pose === 'dig');
  w.add(spade);
  wat.strike('hold', true); w.onUpdate = carry;
  w.shot([-0.6, 1.7, 5.6], [-0.75, 0.95, 0.4], 0);
  await dir.say(null, t.open);
  await dir.say('gravedigger', t.master, master);

  const depths: number[] = [], names = lostBy(4, g.progress.fate)[3] ?? [];
  let dug = 0, dark = false;
  const shade = (): void => p.setLight(Math.max(0, daylight(dug)));
  for (let i = 0; i < GRAVES; i++) {
    const x = [-2.6, 0, 2.6][i]!, grave = p.graves[i]!;
    wat.standUp().place(x, 0.35, 0.75).strike('dig', true); spade.visible = true; wat.look(null);
    void master.walk(x + 1.75, -0.15, 1.3).then(() => master.turnTo(x, 0));
    w.shot([x + 0.55, 2.35, 4.0], [x + 0.3, 0.45, 0.1], 1.6);
    let depth = 0, holding = false, stop = false;
    const hold = el('button', { type: 'button', class: 'hold' }, t.hold), enough = el('button', { type: 'button', class: 'next' }, t.stop) as HTMLButtonElement;
    enough.disabled = true;
    const feet = el('strong', {}), bar = el('b'), sky = el('b');
    dir.panel(el('div', { class: 'chart' }, el('h3', {}, fill(t.graveOf, { n: i + 1 })), el('div', { class: 'meter' }, el('span', {}, `${t.depth}: `, feet), el('i', {}, bar)), el('div', { class: 'meter' }, el('span', {}, t.light), el('i', {}, sky))));
    dir.footer(...(i === 0 ? [el('p', { class: 'hint' }, t.aim)] : []), el('div', { class: 'pair' }, hold, enough));
    const down = (e: Event): void => { e.preventDefault(); holding = true; hold.classList.add('down'); }, up = (): void => { holding = false; hold.classList.remove('down'); };
    hold.addEventListener('pointerdown', (e) => { hold.setPointerCapture(e.pointerId); down(e); });
    for (const n of ['pointerup', 'pointercancel', 'blur', 'lostpointercapture']) hold.addEventListener(n, up);
    hold.addEventListener('contextmenu', (e) => e.preventDefault());
    hold.addEventListener('keydown', (e) => { if (e.code === 'Space' || e.code === 'Enter') down(e); }); hold.addEventListener('keyup', up);
    enough.addEventListener('click', () => { stop = true; });
    hold.focus({ preventScroll: true });
    let beat = 0;
    const draw = (): void => { feet.textContent = `${depth.toFixed(1)} ${t.feet}`; bar.style.transform = `scaleX(${depth / FULL_DEPTH})`; sky.style.transform = `scaleX(${daylight(dug)})`; };
    draw();
    w.onUpdate = (dt) => {
      const on = holding && !stop && depth < FULL_DEPTH && daylight(dug) > 0;
      wat.busy = on ? 'digging' : 'none';
      if (on) { depth = dig(depth, dt); dug += dt; p.setDepth(i, depth); shade(); draw(); beat -= dt; if (beat < 0) { beat = 1.4; w.sounds.play('spade'); } if (depth > 0.6) enough.disabled = false; }
      wat.root.position.y = grave.floor.position.y + 0.05; carry();
    };
    try { await dir.when(() => stop || depth >= FULL_DEPTH || daylight(dug) <= 0); } finally { w.onUpdate = null; wat.busy = 'none'; }
    dir.footer(); dir.panel();
    depths.push(depth);
    // The cart comes, and one wrapped body is laid down gently.
    wat.place(x - 0.15, -1.75, 0).strike('hatOff'); spade.visible = false;
    w.shot([x + 1.0, 2.0, 4.6], [x + 0.55, 0.55, -0.6], 1.6);
    p.cart.position.set(x + 6, 0, -2.7);
    const target = x + 2.9; let t0 = 0;
    w.onUpdate = (dt) => { t0 += dt; p.cart.position.x += (target - p.cart.position.x) * Math.min(1, dt * 1.4); };
    w.sounds.play('bell');
    if (i === 2) master.strike('hatOff');
    await dir.say(null, t.cart[i]!);
    grave.body.visible = true;
    const end = grave.body.position.y; let y = 0.75;
    w.onUpdate = (dt) => { y = Math.max(end, y - dt * 0.55); grave.body.position.y = y; };
    await dir.when(() => y <= end);
    w.onUpdate = null; w.sounds.play('thud');
    const who = names[i];
    await dir.say('gravedigger', fill(t.names, { names: who ? text.villagers[who] : '' }), master);
    grave.body.visible = false; grave.heap.visible = false; grave.cover.visible = true; w.sounds.play('spade');
    grave.floor.position.y = -0.04;
    if (daylight(dug) <= 0 && !dark) { dark = true; await dir.say(null, t.dark); }
    if (i === 0) await dir.card(t.gloves);
    if (dark && i < GRAVES - 1) { for (let j = i + 1; j < GRAVES; j++) { depths.push(0.5); p.graves[j]!.cover.visible = true; p.graves[j]!.floor.position.y = -0.04; } break; }
  }
  const bad = depths.map((d, i) => (disturbed(d) ? i : -1)).filter((i) => i >= 0);
  g.progress.fate.shallow = bad.length > 0;

  await dir.fade(() => w.setTime('night'), t.nightLine);
  await dir.fade(() => {
    w.setTime('dusk'); p.setLight(1.25); p.cart.visible = false; spade.visible = false;
    for (const i of bad) { p.graves[i]!.prints.visible = true; p.graves[i]!.cover.scale.set(1.05, 0.45, 0.9); }
    const x = [-2.6, 0, 2.6][bad[0] ?? 1]!;
    wat.standUp().place(x - 0.95, -0.9, 0.6).setFace('sad'); master.place(x + 1.1, -1.1, -0.5).strike('hatOff', true);
    w.shot([x + 0.35, 2.3, 4.6], [x + 0.1, 0.5, -0.2], 0);
  });
  await dir.say(null, bad.length ? t.morningBad : t.morningGood);
  const pick = await dir.choose(t.question, (['ghosts', 'animals', 'law'] as const).map((k) => ({ id: k, label: t.answers[k] })));
  dir.mark('depth', pick === 'animals');
  await dir.say(null, pick === 'animals' ? t.after.right : t.after.wrong);
  await dir.card(t.careCard);
  await dir.say('flea', t.end);
  spade.visible = false;
}
