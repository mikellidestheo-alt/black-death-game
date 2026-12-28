/** What people blamed, what they tried, and how the two marks are given. No 3D code here. */
export type Cause = 'god' | 'planets' | 'air' | 'poison' | 'catching';
export type Cure = 'herbs' | 'prayer' | 'bleeding' | 'chicken' | 'toad' | 'lancing' | 'vinegar' | 'apart';

export const CAUSES: readonly Cause[] = ['god', 'planets', 'air', 'poison', 'catching'];
export const CURES: readonly Cure[] = ['herbs', 'prayer', 'bleeding', 'chicken', 'toad', 'lancing', 'vinegar', 'apart'];
export const PICKS = 3;

const TABLE: Record<Cure, { fits: readonly Cause[]; help: -1 | 0 | 1 }> = {
  herbs: { fits: ['air', 'planets'], help: 0 },
  prayer: { fits: ['god'], help: 0 },
  bleeding: { fits: ['planets', 'poison'], help: -1 },
  chicken: { fits: ['poison'], help: 0 },
  toad: { fits: ['poison'], help: 0 },
  lancing: { fits: ['poison'], help: 0 },
  vinegar: { fits: ['poison'], help: -1 },
  apart: { fits: ['catching'], help: 1 },
};

export const fits = (cure: Cure, cause: Cause): boolean => TABLE[cure].fits.includes(cause);
export const help = (cure: Cure): -1 | 0 | 1 => TABLE[cure].help;

/** Two marks that are never added together: one for reasoning like 1348, one for what really helped. */
export function marks(cures: readonly Cure[], cause: Cause): { agreed: number; helped: number } {
  return {
    agreed: cures.filter((c) => fits(c, cause)).length,
    helped: cures.reduce((n, c) => n + help(c), 0),
  };
}
