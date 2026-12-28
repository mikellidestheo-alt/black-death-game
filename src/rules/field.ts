/** Chapter 6: the harvest, the wage and what came of it all. */
export const STRIPS = 12;
export const DAY_SECONDS = 26;
export const CUT_SECONDS = 2.1;
export const OLD_WAGE = 2;
/** The most strips one worker and one neighbour can bring in before the rain. Never all of them. */
export const mostStrips = (): number => Math.min(STRIPS - 4, Math.floor(DAY_SECONDS / CUT_SECONDS));

export type Reason = 'few' | 'neighbour' | 'brave';
export const REASONS: readonly Reason[] = ['few', 'neighbour', 'brave'];
const PUSH: Record<Reason, number> = { few: 2, neighbour: 1, brave: 0 };

/** The lord's answer to a wage and a reason: he yields up to a limit set by how good the reason is. */
export function lordPays(asked: number, reason: Reason): number {
  const limit = OLD_WAGE + 1 + PUSH[reason];
  return Math.max(OLD_WAGE, Math.min(asked, limit));
}

export type Consequence = 'harvest' | 'empty' | 'wages' | 'law' | 'revolt' | 'serfdom';
export const TERM: Record<Consequence, 'short' | 'long'> = { harvest: 'short', empty: 'short', wages: 'short', law: 'short', revolt: 'long', serfdom: 'long' };
export const CONSEQUENCES = Object.keys(TERM) as Consequence[];
