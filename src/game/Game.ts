import { text } from '../core/i18n';
import { saveProgress, truths, type Progress } from '../rules/progress';
import { Director, Left } from '../ui/Director';
import { candleScreen, chapterScreen, creditsScreen, endingScenes, titleScreen } from '../ui/screens';
import type { World } from './World';

export type Chapter = (g: Game) => Promise<void>;
const CHAPTERS: (() => Promise<{ play: Chapter }>)[] = [
  () => import('../chapters/ship'), () => import('../chapters/market'), () => import('../chapters/visit'), () => import('../chapters/blame'), () => import('../chapters/pit'), () => import('../chapters/field'),
];

/** Puts words into gaps such as {name}. */
export const fill = (s: string, v: Record<string, string | number>): string => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

/** Moves between the title, the chapters and the candles, and keeps the save up to date. */
export class Game {
  chapter = 0;
  onChapter: (n: number) => void = () => undefined;
  private run = 0;
  constructor(readonly world: World, readonly dir: Director, readonly progress: Progress) { dir.progress = progress; }
  save(): void { saveProgress(this.progress); }
  get truths(): number { return truths(this.progress); }

  /** Starts anything from anywhere, stopping whatever was going on. */
  private async begin(n: number, job: () => Promise<void>): Promise<void> {
    const run = ++this.run;
    this.dir.cancel();
    this.dir.root.querySelectorAll('.screen').forEach((s) => s.remove());
    this.chapter = n; this.onChapter(n);
    this.world.sounds.loop(null);
    try { await job(); } catch (e) {
      if (e instanceof Left || run !== this.run) return;
      console.error(e);
      this.failed();
    }
  }
  private failed(): void {
    this.dir.cancel();
    void this.dir.say(null, text.loadError).then(() => this.title(), () => undefined);
  }
  title(): void { void this.begin(0, () => titleScreen(this)); }
  chapters(): void { void this.begin(0, () => chapterScreen(this)); }
  credits(): void { void this.begin(0, () => creditsScreen(this)); }
  ending(): void { void this.begin(0, () => endingScenes(this)); }
  play(n: number): void {
    void this.begin(n, async () => {
      const mod = await CHAPTERS[n - 1]!();
      this.forget(n);
      await mod.play(this);
      this.progress.done = Math.max(this.progress.done, n);
      this.save();
      await candleScreen(this, n);
      if (n < CHAPTERS.length) this.play(n + 1); else this.ending();
    });
  }
  /** Playing a chapter again gives its questions a fresh start. */
  private forget(n: number): void {
    const own: Record<number, RegExp> = { 1: /^route$/, 2: /^(trail|pattern)/, 3: /^(order|dx|impostor)/, 4: /^use/, 5: /^depth$/, 6: /^term/ };
    for (const k of Object.keys(this.progress.truths)) if (own[n]!.test(k)) delete this.progress.truths[k];
  }
}
