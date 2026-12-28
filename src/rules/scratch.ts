/** The sailor's scratching hands. He scratches two places at once, and only the third is safe. */
export type Ride = 'left' | 'right' | 'hood';
export const RIDES: readonly Ride[] = ['left', 'hood', 'right'];
/** Seconds to get clear, a little less each time. */
export const WARN = [5, 4, 3.4, 2.8] as const;
export const DODGES = WARN.length;

/** The one safe place. Never where the flea is now, and not always the same way round. */
export function safePlace(here: Ride, before: Ride | null, chance: number): Ride {
  const free = RIDES.filter((r) => r !== here), fresh = free.filter((r) => r !== before);
  return fresh.length === 1 && chance < 0.65 ? fresh[0]! : free[Math.min(free.length - 1, Math.floor(chance * free.length))]!;
}
/** Every miss earns more time, so nobody gets stuck. */
export const timeFor = (dodged: number, missed: number, calm: boolean): number => (WARN[Math.min(dodged, DODGES - 1)]! + missed * 1.5) * (calm ? 1.6 : 1);
/** Which hand goes to which place. */
export function hands(danger: readonly Ride[]): { L: Ride | null; R: Ride | null } {
  const R = danger.includes('left') ? 'left' : danger.includes('hood') ? 'hood' : null;
  const L = danger.includes('right') ? 'right' : danger.includes('hood') && R !== 'hood' ? 'hood' : null;
  return { L, R };
}
