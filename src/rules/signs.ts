export type Illness = 'bubonic' | 'pneumonic' | 'cold';
export type Place = 'forehead' | 'wrist' | 'arm' | 'chest' | 'breath' | 'flask';
export type PatientId = 'hob' | 'agnes' | 'walter';

export const ILLNESSES: readonly Illness[] = ['bubonic', 'pneumonic', 'cold'];
export const PATIENTS: Record<PatientId, { illness: Illness; places: readonly Place[] }> = {
  hob: { illness: 'bubonic', places: ['forehead', 'wrist', 'arm', 'chest', 'breath', 'flask'] },
  agnes: { illness: 'pneumonic', places: ['forehead', 'arm', 'breath'] },
  walter: { illness: 'cold', places: ['forehead', 'arm', 'breath'] },
};

/** The order the bubonic plague showed itself, as in the plan: fever and aches, boils, then rash. */
export const STAGES = ['fever', 'boils', 'rash'] as const;
export type Stage = (typeof STAGES)[number];

/** True when this is the next sign in the right order. */
export const isNextStage = (done: readonly Stage[], pick: Stage): boolean => STAGES[done.length] === pick;
export const diagnose = (p: PatientId, guess: Illness): boolean => PATIENTS[p].illness === guess;
