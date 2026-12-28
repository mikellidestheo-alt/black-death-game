/** Thirty candles, ten of which go out whatever the player does. Choices change who and when, never how many. */
export const VILLAGERS = [
  'hob', 'agnes', 'walter', 'maud', 'simon', 'tom', 'joan', 'alice', 'adam', 'piers',
  'rafe', 'edith', 'emma', 'will', 'cecily', 'roger', 'isabel', 'gilbert', 'matilda', 'stephen',
  'lettice', 'hugh', 'margery', 'ralph', 'beatrice', 'geoffrey', 'christina', 'nicholas', 'sybil', 'robert',
] as const;
export type Villager = (typeof VILLAGERS)[number];
export const TOTAL_LOST = 10;
/** How many go out at the end of each chapter, 1 to 6. */
export const LOST_PER_CHAPTER = [0, 1, 2, 3, 3, 1] as const;

export interface Fate {
  /** Chapter 3: the cures weakened the patient. */
  weakened?: boolean;
  /** Chapter 3: the sick were kept apart. */
  apart?: boolean;
  /** Chapter 4: the village did things that slowed the fleas. */
  slowed?: boolean;
  /** Chapter 5: a grave was left too shallow. */
  shallow?: boolean;
}

/** Who is most at risk, chapter by chapter. Everyone needed later in the story is left off the list. */
function order(chapter: number, f: Fate): Villager[] {
  switch (chapter) {
    case 2: return ['alice'];
    case 3: return f.apart ? ['agnes', 'emma'] : f.weakened ? ['hob', 'agnes'] : ['agnes', 'piers'];
    case 4: return f.slowed ? ['stephen', 'cecily', 'rafe'] : ['joan', 'tom', 'edith'];
    case 5: return f.shallow ? ['hob', 'gilbert', 'margery'] : ['hob', 'ralph', 'sybil'];
    default: return ['matilda'];
  }
}
const SPARE: readonly Villager[] = ['nicholas', 'christina', 'geoffrey', 'beatrice'];

/** Everyone lost by the end of the given chapter, in order. Never counts anyone twice. */
export function lostBy(chapter: number, f: Fate): Villager[][] {
  const gone = new Set<Villager>();
  const out: Villager[][] = [];
  for (let c = 1; c <= Math.min(chapter, 6); c++) {
    const now: Villager[] = [];
    for (const v of [...order(c, f), ...SPARE]) {
      if (now.length === LOST_PER_CHAPTER[c - 1]) break;
      if (!gone.has(v)) { gone.add(v); now.push(v); }
    }
    out.push(now);
  }
  return out;
}
