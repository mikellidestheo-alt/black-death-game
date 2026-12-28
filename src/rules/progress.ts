import type { Fate } from './candles';
import { ALL_FINDS, type Find } from './finds';

export type Topic = 'spread' | 'signs' | 'causes' | 'sources' | 'consequences';
export interface Progress {
  /** Highest chapter finished, 0 to 6. */
  done: number;
  /** Truths worked out first time, out of the questions met. Keyed so replaying never counts twice. */
  truths: Record<string, boolean>;
  fate: Fate;
  /** Words scratched on the church wall. */
  wall: string[];
  /** Hidden things found. Playing again keeps them. */
  finds: Find[];
}
export const CHAPTERS = 6;
/** Every question that counts towards the truth score. */
export const QUESTIONS = [
  'route', 'trail1', 'trail2', 'trail3', 'trail4', 'pattern', 'order', 'dx-hob', 'dx-agnes', 'dx-walter', 'impostor', 'hunch-cure',
  'use-god', 'use-planets', 'use-air', 'use-catching', 'hunch-plan', 'depth',
  'term-harvest', 'term-empty', 'term-wages', 'term-law', 'term-revolt', 'term-serfdom',
] as const;
export type Question = (typeof QUESTIONS)[number];

/** Which questions belong to which chapter. */
const OWN: Record<number, RegExp> = { 1: /^route$/, 2: /^(trail|pattern)/, 3: /^(order|dx|impostor|hunch-cure)/, 4: /^(use|hunch-plan)/, 5: /^depth$/, 6: /^term/ };
export const questionsIn = (chapter: number): Question[] => QUESTIONS.filter((q) => OWN[chapter]!.test(q));
/** Playing a chapter again gives its questions a fresh start. */
export function forget(p: Progress, chapter: number): void { for (const q of questionsIn(chapter)) delete p.truths[q]; }

export const fresh = (): Progress => ({ done: 0, truths: {}, fate: {}, wall: [], finds: [] });
export const truths = (p: Progress): number => QUESTIONS.filter((q) => p.truths[q]).length;
/** Only the first answer counts, until the chapter is played again. */
export function answer(p: Progress, q: Question, right: boolean): void { if (!(q in p.truths)) p.truths[q] = right; }
export const unlocked = (p: Progress, chapter: number): boolean => chapter >= 1 && chapter <= Math.min(CHAPTERS, p.done + 1);

/** Reads a save, dropping anything damaged. */
export function parseProgress(raw: string | null): Progress {
  const p = fresh();
  if (!raw) return p;
  try {
    const s = JSON.parse(raw) as Partial<Progress> | null;
    if (!s || typeof s !== 'object') return p;
    if (Number.isInteger(s.done)) p.done = Math.min(CHAPTERS, Math.max(0, s.done!));
    for (const q of QUESTIONS) if (typeof s.truths?.[q] === 'boolean') p.truths[q] = s.truths[q]!;
    for (const k of ['weakened', 'apart', 'slowed', 'shallow'] as const) if (typeof s.fate?.[k] === 'boolean') p.fate[k] = s.fate[k];
    if (Array.isArray(s.wall)) p.wall = s.wall.filter((w): w is string => typeof w === 'string').slice(0, 3);
    if (Array.isArray(s.finds)) p.finds = ALL_FINDS.filter((f) => s.finds!.includes(f));
  } catch { /* damaged save: start again */ }
  return p;
}
const KEY = 'blackdeath.progress';
export function loadProgress(): Progress { try { return parseProgress(localStorage.getItem(KEY)); } catch { return fresh(); } }
export function saveProgress(p: Progress): void { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private browsing */ } }
