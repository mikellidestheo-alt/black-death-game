import { Vector3, type Object3D } from 'three';
import { text } from '../core/i18n';
import type { World } from '../game/World';
import type { Actor } from '../scene/Actor';
import { ALL_FINDS, type Find } from '../rules/finds';
import { answer, saveProgress, type Progress, type Question } from '../rules/progress';
import { el } from './dom';
import { icon } from './icons';

export interface Spot { id: string; label: string; at: Vector3 | Object3D | (() => Vector3); icon?: string; ring?: boolean }
export interface Option { id: string; label: string; note?: string; icon?: string }
export interface Card { title: string; text: string }
export type Speaker = keyof typeof text.people;
/** Thrown through a chapter when the player leaves it. */
export class Left extends Error {}

const SVG = 'http://www.w3.org/2000/svg';
const v = new Vector3();

/** Everything on top of the 3D picture: speech, labels, choices and history cards. All real buttons, so touch, mouse and keyboard work alike. */
export class Director {
  readonly root = el('div', { class: 'ui' });
  private readonly goalBox = el('p', { class: 'goal', role: 'status' });
  private readonly spotBox = el('div', { class: 'spots' });
  private readonly foot = el('div', { class: 'foot' });
  private readonly side = el('div', { class: 'side' });
  private readonly veil = el('div', { class: 'veil' });
  private readonly rejects = new Set<(e: Error) => void>();
  private live: { spot: Spot; node: HTMLElement; ring: HTMLElement | null; under: SVGPathElement; over: SVGPathElement }[] = [];
  private readonly twine = document.createElementNS(SVG, 'svg');
  private fixed: { at: Vector3; node: HTMLElement }[] = [];
  private glints: { id: Find; at: Vector3; node: HTMLElement }[] = [];
  private timers: { left: number; go: () => void }[] = [];
  private lastCard = '';
  progress!: Progress;

  constructor(readonly world: World, host: HTMLElement) {
    this.twine.setAttribute('class', 'twine'); this.twine.setAttribute('aria-hidden', 'true'); this.spotBox.append(this.twine);
    this.root.append(this.spotBox, this.goalBox, this.side, this.foot, this.veil);
    host.append(this.root);
    world.engine.each((dt) => this.update(dt));
  }

  /** Stops whatever the chapter was waiting for. */
  cancel(): void {
    const e = new Left('left');
    for (const r of [...this.rejects]) r(e);
    this.rejects.clear(); this.timers = [];
    this.foot.replaceChildren(); this.side.replaceChildren(); this.twine.replaceChildren(); this.spotBox.replaceChildren(this.twine); this.live = []; this.fixed = []; this.glints = [];
    this.goal(''); this.veil.classList.remove('on'); this.root.querySelectorAll('.card-back').forEach((n) => n.remove());
  }
  private until<T>(start: (done: (v: T) => void) => void): Promise<T> {
    return new Promise<T>((res, rej) => {
      const stop = (e: Error): void => rej(e);
      this.rejects.add(stop);
      start((x) => { this.rejects.delete(stop); res(x); });
    });
  }
  /** Waits in game time, so it pauses when the tab is hidden. */
  wait(secs: number): Promise<void> { return this.until((done) => { this.timers.push({ left: secs, go: () => done() }); }); }
  /** Lets a chapter wait for anything else and still be cancelled. */
  after<T>(p: Promise<T>): Promise<T> { return this.until((done) => { void p.then(done); }); }

  goal(t: string): void { this.goalBox.textContent = t; this.goalBox.classList.toggle('on', !!t); this.root.style.setProperty('--goal', t ? `${this.goalBox.offsetHeight}px` : '0px'); }

  async fade(change: () => void | Promise<void>, line = ''): Promise<void> {
    this.veil.textContent = line; this.veil.classList.add('on');
    await this.wait(line ? 1.1 : 0.45);
    await change();
    await this.after(this.world.engine.ready());
    await this.wait(line ? 0.35 : 0.12);
    this.veil.classList.remove('on');
  }

  private focus(b: HTMLElement | null | undefined): void { b?.focus({ preventScroll: true }); }

  /** One line of speech. Tap anywhere, or press Enter, to go on. */
  async say(who: Speaker | null, words: string, actor?: Actor): Promise<void> {
    const next = el('button', { type: 'button', class: 'next seal', title: text.ui.next }, el('span', {}, text.ui.next));
    const box = el('div', { class: `say${who === 'flea' ? ' flea' : ''}` }, ...(who ? [el('strong', {}, text.people[who])] : []), el('p', {}, words), next);
    this.foot.replaceChildren(box);
    const was = actor?.busy;
    if (actor) { actor.busy = 'talking'; this.timers.push({ left: Math.min(6, words.length * 0.055), go: () => { if (actor.busy === 'talking') actor.busy = 'none'; } }); }
    if (who === 'flea') this.world.fleaNow?.play('talk');
    this.focus(next);
    const stage = this.world.engine.renderer.domElement;
    const born = performance.now();
    await this.until<void>((done) => {
      const go = (): void => { stage.removeEventListener('click', bg); done(); };
      const bg = (): void => { if (performance.now() - born > 350) go(); };
      next.addEventListener('click', go); stage.addEventListener('click', bg);
      this.rejects.add(() => stage.removeEventListener('click', bg));
    }).finally(() => { if (actor && actor.busy === 'talking') actor.busy = was === 'talking' ? 'none' : was ?? 'none'; if (who === 'flea') this.world.fleaNow?.play('idle'); box.remove(); });
    this.world.sounds.play('tap');
  }

  /** Small signs that only need to be read. They stay exactly on their spot. */
  tags(list: readonly { text: string; at: Vector3 }[]): () => void {
    const mine = list.map((t) => ({ at: t.at, node: el('span', { class: 'bell-tag' }, t.text) }));
    this.fixed.push(...mine); this.spotBox.prepend(...mine.map((m) => m.node));
    return () => { mine.forEach((m) => m.node.remove()); this.fixed = this.fixed.filter((x) => !mine.includes(x)); };
  }

  /** Labels fixed to things in the scene. Returns a way to take them away. */
  spots(list: readonly Spot[], pick: (id: string) => void, focus = true, kind = ''): { close(): void; drop(id: string): void } {
    const mine = list.map((spot) => {
      const node = el('button', { type: 'button', class: `spot ${kind}`, 'data-id': spot.id }, ...(spot.icon ? [icon(spot.icon, 22)] : []), el('span', {}, spot.label));
      node.addEventListener('click', () => { this.world.sounds.play('tap'); pick(spot.id); });
      // A tag that marks an exact place hangs beside it on twine, so it never covers what the player is looking at.
      const ring = spot.ring ? el('i', { class: 'ring', 'aria-hidden': 'true' }) : null, under = document.createElementNS(SVG, 'path'), over = document.createElementNS(SVG, 'path');
      under.setAttribute('class', 'under');
      if (ring) this.twine.append(under, over);
      return { spot, node, ring, under, over };
    });
    this.live.push(...mine); this.spotBox.append(...mine.flatMap((m) => (m.ring ? [m.ring, m.node] : [m.node]))); this.placeSpots();
    if (focus) this.focus(mine[0]?.node);
    const drop = (m: (typeof mine)[number]): void => { m.node.remove(); m.ring?.remove(); m.under.remove(); m.over.remove(); this.live = this.live.filter((x) => x !== m); };
    return { close: () => mine.forEach(drop), drop: (id) => mine.filter((m) => m.spot.id === id).forEach(drop) };
  }
  async tap(list: readonly Spot[], goal = ''): Promise<string> {
    if (goal) this.goal(goal);
    let h: { close(): void } | null = null;
    try { return await this.until<string>((done) => { h = this.spots(list, done); }); } finally { (h as { close(): void } | null)?.close(); if (goal) this.goal(''); }
  }

  private options(prompt: string, list: readonly Option[], grid: boolean): { box: HTMLElement; buttons: HTMLButtonElement[] } {
    const buttons = list.map((o) => {
      const b = el('button', { type: 'button', class: 'option', 'data-id': o.id }, ...(o.icon ? [icon(o.icon)] : []), el('span', {}, o.label, ...(o.note ? [el('small', {}, o.note)] : [])));
      return b;
    });
    const box = el('div', { class: `ask${grid ? ' grid' : ''}`, role: 'group', 'aria-label': prompt }, el('p', { class: 'prompt' }, prompt), el('div', { class: 'options' }, ...buttons));
    this.foot.replaceChildren(box);
    this.focus(buttons[0]);
    return { box, buttons };
  }
  async choose(prompt: string, list: readonly Option[], grid = false): Promise<string> {
    const { box, buttons } = this.options(prompt, list, grid);
    const id = await this.until<string>((done) => buttons.forEach((b) => b.addEventListener('click', () => done(b.dataset['id']!)))).finally(() => box.remove());
    this.world.sounds.play('tap');
    return id;
  }
  /** Choose exactly n from a grid, then press the button. */
  async pick(prompt: string, list: readonly Option[], n: number, go: string, seen?: (ids: string[]) => void): Promise<string[]> {
    const { box, buttons } = this.options(prompt, list, true);
    const chosen: string[] = [];
    const ok = el('button', { type: 'button', class: 'next wide' }, go) as HTMLButtonElement;
    ok.disabled = true; box.append(ok);
    for (const b of buttons) {
      b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => {
        const id = b.dataset['id']!, i = chosen.indexOf(id);
        if (i >= 0) chosen.splice(i, 1); else { if (chosen.length === n) { const old = chosen.shift(); buttons.find((x) => x.dataset['id'] === old)?.setAttribute('aria-pressed', 'false'); } chosen.push(id); }
        b.setAttribute('aria-pressed', String(i < 0)); ok.disabled = chosen.length !== n; this.world.sounds.play('tap'); seen?.([...chosen]);
      });
    }
    await this.until<void>((done) => ok.addEventListener('click', () => done())).finally(() => box.remove());
    return chosen;
  }

  /** A question that counts. The first answer is remembered; every answer is explained. */
  async question(q: Question, prompt: string, list: readonly Option[], right: string, after: (id: string) => string, who: Speaker = 'flea'): Promise<string> {
    const id = await this.choose(prompt, list);
    this.mark(q, id === right);
    await this.say(who, after(id));
    return id;
  }
  /** A guess before the answer is shown. It is remembered quietly, and the stamp waits for the reveal. */
  async hunch(q: Question, prompt: string, list: readonly Option[], right: readonly string[]): Promise<() => void> {
    const ok = right.includes(await this.choose(prompt, list));
    return () => this.mark(q, ok);
  }
  mark(q: Question, right: boolean): void { answer(this.progress, q, right); this.stamp(right); }
  /** A big tick or cross with a word, never colour alone. */
  stamp(right: boolean): void {
    this.world.sounds.play(right ? 'right' : 'wrong');
    const s = el('div', { class: `stamp ${right ? 'yes' : 'no'}`, role: 'status' }, icon(right ? 'tick' : 'cross', 34), el('span', {}, right ? text.ui.right : text.ui.wrong));
    this.root.append(s);
    setTimeout(() => s.remove(), 1500);
  }

  /** A short piece of real history. */
  async card(c: Card, picture = '', alt = ''): Promise<void> {
    if (this.lastCard === c.title) return;
    this.lastCard = c.title;
    this.world.sounds.play('page');
    const close = el('button', { type: 'button', class: 'next' }, text.ui.continue);
    const body = el('div', { class: 'card', role: 'dialog', 'aria-modal': 'true', 'aria-label': c.title }, ...(picture ? [el('img', { src: `./images/${picture}`, alt })] : []), el('div', { class: 'words' }, el('span', { class: 'tag' }, icon('book', 20), text.ui.historyCard), el('h2', {}, c.title), el('p', {}, c.text), close));
    await this.modal(body, close);
  }
  /** Any panel that covers the scene until its button is pressed. */
  async modal(body: HTMLElement, close: HTMLElement): Promise<void> {
    const back = el('div', { class: 'card-back' }, body);
    this.root.append(back);
    this.focus(close);
    back.addEventListener('keydown', (e) => { if (e.key !== 'Tab') return; const f = [...back.querySelectorAll<HTMLElement>('button')]; const i = f.indexOf(document.activeElement as HTMLElement); e.preventDefault(); f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length]?.focus(); });
    await this.until<void>((done) => close.addEventListener('click', () => done())).finally(() => back.remove());
  }

  /** Hides small finds in the scene. They never block the story: tap one, or leave it. Returns a way to take them away. */
  finds(list: Partial<Record<Find, readonly [number, number, number]>>): () => void {
    const mine = (Object.entries(list) as [Find, readonly [number, number, number]][]).filter(([id]) => !this.progress.finds.includes(id)).map(([id, at]) => {
      const node = el('button', { type: 'button', class: 'glint', title: text.finds.look, 'aria-label': text.finds.look }, icon('look', 22));
      const g = { id, at: new Vector3(...at), node: node as HTMLElement };
      node.addEventListener('click', () => { this.glints = this.glints.filter((x) => x !== g); node.remove(); void this.found(id).catch(() => undefined); });
      return g;
    });
    this.glints.push(...mine); this.spotBox.prepend(...mine.map((m) => m.node));
    return () => { this.glints = this.glints.filter((x) => !mine.includes(x)); mine.forEach((m) => m.node.remove()); };
  }
  private async found(id: Find): Promise<void> {
    if (!this.progress.finds.includes(id)) { this.progress.finds.push(id); saveProgress(this.progress); }
    this.world.sounds.play('page');
    const c = text.finds.list[id], close = el('button', { type: 'button', class: 'next' }, text.ui.continue);
    await this.modal(el('div', { class: 'card', role: 'dialog', 'aria-modal': 'true', 'aria-label': c.title }, el('div', { class: 'words' }, el('span', { class: 'tag' }, icon('look', 20), `${text.finds.tag} ${this.progress.finds.length} ${text.ui.of} ${ALL_FINDS.length}`), el('h2', {}, c.title), el('p', {}, c.text), close)), close);
    this.focus(this.foot.querySelector<HTMLElement>('button') ?? this.spotBox.querySelector<HTMLElement>('.spot'));
  }

  panel(...nodes: HTMLElement[]): void { this.side.replaceChildren(...nodes); }
  footer(...nodes: HTMLElement[]): void { this.foot.replaceChildren(...nodes); }
  /** Waits for a click on something the chapter built itself. */
  click(b: HTMLElement): Promise<void> { return this.until((done) => b.addEventListener('click', () => done(), { once: true })); }
  /** Waits until a test comes true, checked every frame. */
  when(test: () => boolean): Promise<void> { return this.until((done) => { const t = { left: 0, go: (): void => { if (test()) done(); else { t.left = 0; this.timers.push(t); } } }; this.timers.push(t); }); }

  private update(dt: number): void {
    const now = this.timers; this.timers = [];
    for (const t of now) { t.left -= dt; if (t.left > 0) this.timers.push(t); else t.go(); }
    this.placeSpots();
  }
  /** A find shows only where nothing else is, so it can never be tapped by mistake. */
  private placeGlints(): void {
    if (!this.glints.length) return;
    const W = this.root.clientWidth, H = this.root.clientHeight;
    const busy = [...this.root.querySelectorAll('.foot > *, .side > *, .spot, .goal.on')].map((n) => n.getBoundingClientRect());
    for (const g of this.glints) {
      const p = this.world.onScreen(g.at), r = 30;
      const free = p && p.x > r && p.x < W - r && p.y > 70 + r && p.y < H - r && !busy.some((b) => p.x + r > b.left && p.x - r < b.right && p.y + r > b.top && p.y - r < b.bottom);
      g.node.style.visibility = free ? 'visible' : 'hidden';
      if (p) g.node.style.transform = `translate(${(p.x - 24).toFixed(1)}px, ${(p.y - 24).toFixed(1)}px)`;
    }
  }
  /** Follows the things in the scene, keeps labels on screen, and nudges them apart. */
  private placeSpots(): void {
    for (const f of this.fixed) { const p = this.world.onScreen(f.at); f.node.style.visibility = p ? 'visible' : 'hidden'; if (p) f.node.style.transform = `translate(${(p.x - f.node.offsetWidth / 2).toFixed(1)}px, ${(p.y - f.node.offsetHeight / 2).toFixed(1)}px)`; }
    this.placeGlints();
    if (!this.live.length) return;
    const panel = this.side.firstElementChild?.getBoundingClientRect();
    const W = this.root.clientWidth, H = this.root.clientHeight, boxes: { x: number; y: number; w: number; h: number; node: HTMLElement; tie: { x: number; y: number; ring: HTMLElement; paths: SVGPathElement[] } | null }[] = [];
    const floor = this.foot.firstElementChild ? this.foot.getBoundingClientRect().top - 6 : H - 14;
    for (const { spot, node, ring, under, over } of this.live) {
      if (spot.at instanceof Vector3) v.copy(spot.at); else if (typeof spot.at === 'function') v.copy(spot.at()); else spot.at.getWorldPosition(v);
      const p = this.world.onScreen(v), w = node.offsetWidth, h = node.offsetHeight;
      node.style.visibility = p ? 'visible' : 'hidden';
      if (ring) { ring.style.visibility = node.style.visibility; under.style.visibility = over.style.visibility = node.style.visibility; }
      if (!p) continue;
      const dx = ring ? (p.x > W / 2 ? 1 : -1) * (w / 2 + 34) : 0, dy = ring ? -26 : 0;
      boxes.push({ x: Math.min(W - w / 2 - 10, Math.max(w / 2 + 10, p.x + dx)), y: Math.min(floor - h / 2, Math.max(h / 2 + 66, p.y + dy)), w, h, node, tie: ring && { x: p.x, y: p.y, ring, paths: [under, over] } });
    }
    // Nothing may hide behind the ledger. Across the top of an upright phone it is a ceiling; at the side, tags move left of it.
    const across = panel && panel.left < 40, top = across ? panel.bottom + 8 : 62;
    const clear = (): void => { if (panel) for (const b of boxes) if (across) b.y = Math.max(b.y, top + b.h / 2); else if (b.x + b.w / 2 > panel.left - 6 && b.y - b.h / 2 < panel.bottom + 6) b.x = Math.max(b.w / 2 + 6, panel.left - 6 - b.w / 2); };
    clear(); boxes.sort((a, b) => a.y - b.y);
    for (let pass = 0; pass < 10; pass++, clear()) for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]!, b = boxes[j]!, dx = (a.w + b.w) / 2 + 6 - Math.abs(a.x - b.x), dy = (a.h + b.h) / 2 + 6 - Math.abs(a.y - b.y);
      if (dx <= 0 || dy <= 0) continue;
      const s = b.y >= a.y ? 1 : -1; a.y -= (s * dy) / 2; b.y += (s * dy) / 2;
      a.y = Math.max(a.h / 2 + top, a.y); b.y = Math.min(floor - b.h / 2, b.y);
    }
    for (const b of boxes) b.node.style.transform = `translate(${(b.x - b.w / 2).toFixed(1)}px, ${(b.y - b.h / 2).toFixed(1)}px)`;
    for (const { tie, ...b } of boxes) if (tie) {
      tie.ring.style.transform = `translate(${(tie.x - 13).toFixed(1)}px, ${(tie.y - 13).toFixed(1)}px)`;
      // The twine runs from the eyelet in the tag to the ring, with a little slack.
      const ex = b.x - b.w / 2 + 15, a = Math.atan2(b.y - tie.y, ex - tie.x), rx = tie.x + Math.cos(a) * 13, ry = tie.y + Math.sin(a) * 13;
      const d = `M${ex.toFixed(1)} ${b.y.toFixed(1)}Q${((ex + rx) / 2).toFixed(1)} ${((b.y + ry) / 2 + 9).toFixed(1)} ${rx.toFixed(1)} ${ry.toFixed(1)}`;
      for (const path of tie.paths) path.setAttribute('d', d);
    }
  }
}
