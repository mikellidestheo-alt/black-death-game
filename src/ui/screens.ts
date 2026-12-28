import { text } from '../core/i18n';
import { fill, type Game } from '../game/Game';
import { VILLAGERS, lostBy } from '../rules/candles';
import { CHAPTERS, QUESTIONS, fresh, unlocked } from '../rules/progress';
import type { Place } from '../scene/Place';
import { el } from './dom';
import { icon } from './icons';

let titlePlace: Place | null = null;

async function titleScene(g: Game): Promise<void> {
  const w = g.world;
  await g.dir.after(w.load({ flea: true, sets: ['house', 'market', 'burial', 'yard'] }));
  const { TitleScene } = await g.dir.after(import('../scene/outdoors'));
  titlePlace ??= new TitleScene();
  w.go(titlePlace, 'night');
  const f = w.flea(); f.root.scale.setScalar(1); f.root.position.set(1.12, 0.93, 2.06); f.root.rotation.y = -0.22; f.setFace('smug'); f.play('idle');
  w.play('flea-night'); w.sounds.loop('wind');
}
const button = (label: string, cls: string, go: () => void): HTMLButtonElement => { const b = el('button', { type: 'button', class: cls }, label); b.addEventListener('click', go); return b; };
const show = (g: Game, s: HTMLElement): void => { g.dir.root.append(s); s.querySelector<HTMLElement>('button:not(:disabled)')?.focus({ preventScroll: true }); };

export async function titleScreen(g: Game): Promise<void> {
  await titleScene(g);
  g.world.shot([0.55, 1.45, 5.6], [0.35, 1.12, 0], 0);
  const p = g.progress, next = Math.min(CHAPTERS, p.done + 1), [a, b] = text.title.split(': ') as [string, string];
  const start = button(p.done === 0 ? text.ui.start : p.done >= CHAPTERS ? text.ui.again : text.ui.carryOn, 'big', () => (p.done >= CHAPTERS ? g.chapters() : g.play(next)));
  show(g, el('section', { class: 'screen title' }, el('h1', {}, `${a}:`, el('span', {}, b)), el('div', { class: 'buttons' }, start, button(text.ui.chapters, 'quiet', () => g.chapters()), button(text.ui.credits, 'quiet', () => g.credits())), el('p', { class: 'turnme' }, text.ui.turn)));
}

/** Asks before anything that cannot be undone. */
export function sure(question: string, yes: string, no: string): Promise<boolean> {
  return new Promise((done) => {
    const stay = el('button', { type: 'button', class: 'stay' }, no), go = el('button', { type: 'button', class: 'go' }, yes);
    const d = el('dialog', { class: 'sure', 'aria-label': question }, el('p', {}, question), el('div', { class: 'buttons' }, stay, go));
    let ok = false;
    stay.addEventListener('click', () => d.close()); go.addEventListener('click', () => { ok = true; d.close(); });
    d.addEventListener('close', () => { d.remove(); done(ok); });
    document.body.append(d); d.showModal(); stay.focus();
  });
}

export async function chapterScreen(g: Game): Promise<void> {
  const p = g.progress;
  const cards = text.chapters.map((c, i) => {
    const n = i + 1, open = unlocked(p, n), done = p.done >= n;
    const b = el('button', { type: 'button', class: 'place', 'data-chapter': String(n) }, el('small', {}, `${text.ui.chapter} ${n}. ${c.when}`), el('b', {}, c.name), el('small', {}, c.role),
      el('span', { class: 'state' }, ...(done ? [icon('tick', 20), text.ui.done] : open ? [] : [icon('dash', 20), text.ui.locked])));
    b.disabled = !open; b.addEventListener('click', () => g.play(n));
    return b;
  });
  const row = el('div', { class: 'buttons' }, button(text.ui.back, 'quiet', () => g.title()));
  if (p.done >= CHAPTERS) row.append(button(text.ending.howmany.title === '' ? '' : text.candles.title, 'quiet', () => g.ending()));
  if (p.done > 0 || Object.keys(p.truths).length) row.append(button(text.ui.reset, 'quiet', () => { void sure(text.ui.resetSure, text.ui.yes, text.ui.no).then((ok) => { if (ok) { Object.assign(p, fresh()); g.save(); g.chapters(); } }); }));
  show(g, el('section', { class: 'screen solid' }, el('h2', {}, text.ui.chapters), el('div', { class: 'places' }, ...cards), el('p', {}, `${text.ui.truthsNow}: ${g.truths} ${text.ui.of} ${QUESTIONS.length}`), row));
}

export async function creditsScreen(g: Game): Promise<void> {
  const c = text.credits;
  show(g, el('section', { class: 'screen solid' }, el('h2', {}, c.title), el('p', {}, c.made), ...c.lines.map((l) => el('p', {}, l)), el('h2', {}, c.sources), el('p', {}, c.sourcesText), button(text.ui.back, 'big', () => g.title())));
}

function windowTile(name: string, out: boolean, now: boolean): HTMLElement {
  const svg = `<svg viewBox="0 0 40 46" aria-hidden="true"><path d="M4 44V18a16 16 0 0 1 32 0v26z" fill="${out ? '#1b3436' : '#e39a3c'}" stroke="#6b4a30" stroke-width="4"/><path d="M20 3v41M4 26h32" stroke="#6b4a30" stroke-width="2"/><rect x="16.5" y="31" width="7" height="12" rx="1.5" fill="${out ? '#8f9a92' : '#fff1cf'}"/>${out ? '<path d="M20 30c-3-3 3-5 0-9s2-5 0-8" fill="none" stroke="#a9b5ab" stroke-width="1.8" stroke-linecap="round"/>' : '<path class="lit" d="M20 17c4 5 5 8 5 10a5 5 0 0 1-10 0c0-2 1-5 5-10z" fill="#fff7df" stroke="#a4591c" stroke-width="1.6"/>'}</svg>`;
  const d = el('div', { class: `win${out ? ' out' : ''}${now ? ' new' : ''}`, role: 'img', 'aria-label': fill(out ? text.candles.altOut : text.candles.alt, { name }) });
  d.innerHTML = svg; d.append(el('span', {}, name));
  return d;
}
const names = (ids: readonly string[]): string => { const n = ids.map((v) => text.villagers[v as keyof typeof text.villagers]); return n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n.at(-1)!}`; };

/** The thirty windows, after each chapter. */
export async function candleScreen(g: Game, chapter: number, last = false): Promise<void> {
  const by = lostBy(chapter, g.progress.fate), gone = new Set(by.flat()), now = last ? [] : by.at(-1) ?? [], c = text.candles;
  if (now.length) g.world.sounds.play('candle');
  const line = last ? '' : !gone.size ? c.none : now.length === 1 ? fill(c.one, { names: names(now) }) : now.length ? fill(c.many, { n: now.length, names: names(now) }) : '';
  const go = el('button', { type: 'button', class: 'big' }, text.ui.candlesNext);
  const s = el('section', { class: 'screen solid', 'data-screen': 'candles' }, el('h2', {}, c.title), el('p', { role: 'status' }, chapter === 1 ? `${c.explain} ${line}` : line || c.explain), el('div', { class: 'candles' }, ...VILLAGERS.map((v) => windowTile(text.villagers[v], gone.has(v), now.includes(v)))),
    el('p', {}, `${fill(c.left, { n: VILLAGERS.length - gone.size })}. ${text.ui.truthsNow}: ${g.truths} ${text.ui.of} ${QUESTIONS.length}.`), go);
  show(g, s); go.focus({ preventScroll: true });
  await g.dir.click(go);
  s.remove();
}

export async function endingScenes(g: Game): Promise<void> {
  const { dir, world: w } = g, t = text.ending;
  await titleScene(g);
  w.shot([1.35, 1.35, 4.4], [1.0, 1.15, 0], 0);
  const f = w.flea(); f.setFace('neutral');
  await dir.say('flea', t.open);
  await candleScreen(g, CHAPTERS, true);
  await dir.say('flea', t.count);
  await dir.card(t.howmany);
  await dir.say('flea', t.why);
  await dir.card(t.name);
  await dir.say('flea', t.score);
  const n = g.truths, rank = n >= 18 ? 'high' : n >= 10 ? 'mid' : 'low';
  const s = el('section', { class: 'screen solid', 'data-screen': 'score' }, el('h2', {}, fill(t.truths, { n, all: QUESTIONS.length })), el('p', {}, t.ranks[rank]), el('p', {}, text.candles.chance));
  if (g.progress.wall.length) s.append(el('p', {}, `“${g.progress.wall.join(' ')}”`));
  const go = el('button', { type: 'button', class: 'big' }, text.ui.next); s.append(go);
  show(g, s); await dir.click(go); s.remove();
  f.setFace('smug');
  await dir.say('flea', t.bye);
  g.credits();
}
