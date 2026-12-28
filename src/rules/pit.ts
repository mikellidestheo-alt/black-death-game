/** Chapter 5: three graves, one evening. Depth is in feet, time in seconds of holding the spade. */
export const SAFE_DEPTH = 5;
export const FULL_DEPTH = 6;
export const DAYLIGHT = 30;
export const FEET_PER_SECOND = 0.62;
export const GRAVES = 3;

export const dig = (depth: number, dt: number): number => Math.min(FULL_DEPTH, depth + FEET_PER_SECOND * dt);
/** Animals disturb a grave that is too shallow. */
export const disturbed = (depth: number): boolean => depth < SAFE_DEPTH;
/** 1 in full evening light, 0 when it is dark. */
export const daylight = (dug: number): number => Math.max(0, 1 - dug / DAYLIGHT);
