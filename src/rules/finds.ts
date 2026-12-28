/** Small things hidden in the scenes. Each opens a short piece of real history. None in the pit, on purpose. */
export const FINDS = { wine: 1, wool: 1, bread: 2, smoke: 2, bed: 3, floor: 4, sickle: 6, village: 6 } as const;
export type Find = keyof typeof FINDS;
export const ALL_FINDS = Object.keys(FINDS) as Find[];
export const findsIn = (chapter: number): Find[] => ALL_FINDS.filter((f) => FINDS[f] === chapter);
