/** Chapter 4: the voices, how a historian can use each one, and what the village tries. */
export type Voice = 'god' | 'planets' | 'air' | 'catching';
export type Use = 'a' | 'b' | 'c';
export type Action = 'pray' | 'fires' | 'clean' | 'shut' | 'leave';

export const VOICES: readonly Voice[] = ['god', 'planets', 'air', 'catching'];
/** The most useful thing each source can tell us. */
export const BEST_USE: Record<Voice, Use> = { god: 'b', planets: 'a', air: 'c', catching: 'b' };
export const ACTIONS: readonly Action[] = ['pray', 'fires', 'clean', 'shut', 'leave'];
export const ACTION_PICKS = 2;
/** 1 slowed the fleas, 0 made no difference, -1 helped them. */
export const EFFECT: Record<Action, -1 | 0 | 1> = { pray: -1, fires: 0, clean: 1, shut: 1, leave: -1 };
