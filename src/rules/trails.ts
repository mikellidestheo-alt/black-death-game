/** Market day as a web of meetings. A flea crossed on some of them; most were only a touch. */
export type Person = 'you' | 'dog' | 'smith' | 'shepherd' | 'clothseller' | 'baker' | 'alewife';
export interface Meeting { a: Person; b: Person; bell: number; hopped: boolean }

export const MEETINGS: readonly Meeting[] = [
  { a: 'clothseller', b: 'shepherd', bell: 1, hopped: true },
  { a: 'you', b: 'baker', bell: 2, hopped: false },
  { a: 'shepherd', b: 'smith', bell: 3, hopped: true },
  { a: 'you', b: 'shepherd', bell: 4, hopped: false },
  { a: 'smith', b: 'dog', bell: 5, hopped: true },
  { a: 'you', b: 'alewife', bell: 6, hopped: false },
  { a: 'dog', b: 'you', bell: 7, hopped: true },
];
export const FIRST_CARRIER: Person = 'clothseller';

export const meetingsOf = (p: Person): Meeting[] => MEETINGS.filter((m) => m.a === p || m.b === p);
export const other = (m: Meeting, p: Person): Person => (m.a === p ? m.b : m.a);

/** Who gave the flea to this person: the last hop towards them before the bell when they passed it on. */
export function giver(p: Person): Person | null {
  const m = MEETINGS.find((x) => x.hopped && x.b === p);
  return m ? m.a : null;
}

/** Judges one step backwards along the trail. */
export function step(from: Person, to: Person): 'right' | 'touch' | 'later' | 'none' {
  const m = MEETINGS.find((x) => (x.a === from && x.b === to) || (x.a === to && x.b === from));
  if (!m) return 'none';
  if (!m.hopped) return 'touch';
  return m.b === from ? 'right' : 'later';
}
