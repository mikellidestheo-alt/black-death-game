import { text } from '../core/i18n';
import { forget, saveProgress, truths, type Progress } from '../rules/progress';
import { Director, Left } from '../ui/Director';
import { candleScreen, chapterScreen, creditsScreen, endingScenes, titleScreen } from '../ui/screens';
import { filmScreen } from '../ui/film';
import { NEEDS } from './needs';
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
  filmSeen = false;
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
  /** The opening film, then whatever comes next. */
  film(then: () => void): void { this.filmSeen = true; void this.begin(0, async () => { await filmScreen(this); then(); }); }
  /** A new player gets the film as soon as the page opens. Anyone with a game under way goes to the title. */
  open(): void {
    let skip = false; try { skip = !!sessionStorage.getItem('blackdeath.nofilm'); } catch { /* private browsing: the film plays */ }
    if (skip || this.progress.done || Object.keys(this.progress.truths).length || this.world.settings.reducedMotion) this.title(); else this.film(() => this.title());
  }
  play(n: number): void {
    void this.begin(n, async () => {
      const mod = await CHAPTERS[n - 1]!();
      forget(this.progress, n);
      setTimeout(() => { if (NEEDS[n + 1]) void this.world.fetchAhead(NEEDS[n + 1]!); }, 9000);
      await mod.play(this);
      this.progress.done = Math.max(this.progress.done, n);
      this.save();
      await candleScreen(this, n);
      if (n < CHAPTERS.length) this.play(n + 1); else this.ending();
    });
  }
}
