import type { Needs } from './World';

/** Everything each chapter shows, so it can be fetched while the one before is being played. */
export const NEEDS: readonly Needs[] = [
  { flea: true },
  { flea: true, people: ['sailor'], beasts: ['rat'], sets: ['market', 'burial'] },
  { flea: true, people: ['apprentice', 'smith', 'shepherd', 'spinner', 'baker', 'alewife'], beasts: ['dog'], sets: ['market', 'yard', 'house', 'burial', 'kit'] },
  { flea: true, people: ['physician', 'wisewoman', 'hob', 'lord', 'agnes', 'walter', 'impostor'], beasts: ['chicken', 'toad-dried', 'rat'], sets: ['house', 'kit', 'market'] },
  { flea: true, people: ['priest', 'physician', 'baker', 'wisewoman', 'oldwoman', 'reaper'], beasts: ['rat'], sets: ['house', 'kit', 'market', 'burial', 'yard'] },
  { flea: true, people: ['apprentice', 'oldman'], sets: ['house', 'burial', 'market', 'yard'] },
  { flea: true, people: ['apprentice', 'reaper', 'lord'], sets: ['house', 'market', 'yard', 'burial', 'kit'] },
];
/** The files behind a list of needs. */
export const filesFor = (n: Needs): string[] => [...(n.people ?? []), ...(n.beasts ?? []), ...(n.sets ?? []), ...(n.flea ? ['flea'] : [])].map((f) => `./models/${f}.glb`);
