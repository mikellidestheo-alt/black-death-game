import { describe, expect, it } from 'vitest';
import text from '../src/i18n/en.json';
import { LOST_PER_CHAPTER, TOTAL_LOST, VILLAGERS, lostBy, type Fate } from '../src/rules/candles';
import { CAUSES, CURES, fits, help, marks } from '../src/rules/cures';
import { CONSEQUENCES, OLD_WAGE, REASONS, STRIPS, lordPays, mostStrips } from '../src/rules/field';
import { DAYLIGHT, FEET_PER_SECOND, GRAVES, SAFE_DEPTH, dig, disturbed } from '../src/rules/pit';
import { CHAPTERS, QUESTIONS, answer, fresh, parseProgress, truths, unlocked, forget, questionsIn } from '../src/rules/progress';
import { ALL_FINDS, findsIn } from '../src/rules/finds';
import { LANES, STOPS, mapHeight, place } from '../src/rules/route';
import { ILLNESSES, PATIENTS, STAGES, diagnose, isNextStage } from '../src/rules/signs';
import { FIRST_CARRIER, MEETINGS, giver, step, type Person } from '../src/rules/trails';
import { ACTIONS, BEST_USE, VOICES } from '../src/rules/village';

describe('cures', () => {
  it('matches the plan', () => {
    const table = Object.fromEntries(CURES.map((c) => [c, [CAUSES.filter((x) => fits(c, x)).join(), help(c)]]));
    expect(table).toEqual({
      herbs: ['planets,air', 0], prayer: ['god', 0], bleeding: ['planets,poison', -1], chicken: ['poison', 0], toad: ['poison', 0],
      lancing: ['poison', 0], vinegar: ['poison', -1], apart: ['catching', 1],
    });
  });
  it('gives full marks for 1348 and none for helping', () => expect(marks(['chicken', 'toad', 'lancing'], 'poison')).toEqual({ agreed: 3, helped: 0 }));
  it('keeps the two marks apart', () => expect(marks(['bleeding', 'vinegar', 'apart'], 'poison')).toEqual({ agreed: 2, helped: -1 }));
  it('every cause has a cure that fits', () => { for (const c of CAUSES) expect(CURES.some((x) => fits(x, c))).toBe(true); });
});

describe('signs', () => {
  it('only accepts fever, boils, rash in that order', () => {
    expect(STAGES).toEqual(['fever', 'boils', 'rash']);
    expect(isNextStage([], 'fever')).toBe(true);
    expect(isNextStage([], 'boils')).toBe(false);
    expect(isNextStage(['fever'], 'rash')).toBe(false);
    expect(isNextStage(['fever', 'boils'], 'rash')).toBe(true);
  });
  it('gives each patient a different illness', () => {
    expect(diagnose('hob', 'bubonic') && diagnose('agnes', 'pneumonic') && diagnose('walter', 'cold')).toBe(true);
    expect(new Set(Object.values(PATIENTS).map((p) => p.illness)).size).toBe(ILLNESSES.length);
  });
});

describe('candles', () => {
  it('always loses ten different villagers, whatever is chosen', () => {
    const flags = ['weakened', 'apart', 'slowed', 'shallow'] as const;
    const ends = new Set<string>();
    for (let n = 0; n < 16; n++) {
      const f: Fate = Object.fromEntries(flags.map((k, i) => [k, !!(n & (1 << i))]));
      const all = lostBy(6, f);
      expect(all.map((x) => x.length)).toEqual([...LOST_PER_CHAPTER]);
      expect(new Set(all.flat()).size).toBe(TOTAL_LOST);
      ends.add(all.flat().sort().join());
    }
    expect(ends.size).toBeGreaterThan(4); // choices do change who
    expect(VILLAGERS.length).toBe(30);
  });
  it('never changes who was already lost', () => { const f = { weakened: true }; expect(lostBy(6, f).slice(0, 3)).toEqual(lostBy(3, f)); });
});

describe('market trail', () => {
  it('leads back to the cloth seller in four steps', () => {
    const path: Person[] = ['you'];
    for (let g = giver('you'); g; g = giver(g)) path.push(g);
    expect(path).toEqual(['you', 'dog', 'smith', 'shepherd', FIRST_CARRIER]);
  });
  it('runs forward in time', () => { const h = MEETINGS.filter((m) => m.hopped).map((m) => m.bell); expect(h).toEqual([...h].sort()); });
  it('explains each wrong tap', () => {
    expect(step('you', 'baker')).toBe('touch');
    expect(step('smith', 'dog')).toBe('later');
    expect(step('dog', 'baker')).toBe('none');
  });
});

describe('the pit and the field', () => {
  it('cannot dig every grave deep before dark', () => expect((SAFE_DEPTH / FEET_PER_SECOND) * GRAVES).toBeLessThan(DAYLIGHT));
  it('shallow graves are disturbed', () => { expect(disturbed(dig(0, 3))).toBe(true); expect(disturbed(dig(0, 9))).toBe(false); });
  it('can never bring in the whole harvest', () => expect(mostStrips()).toBeLessThan(STRIPS));
  it('pays more for the better reason, but never without limit', () => {
    expect(REASONS.map((r) => lordPays(6, r))).toEqual([5, 4, 3]);
    expect(lordPays(3, 'few')).toBe(3);
    expect(lordPays(1, 'brave')).toBe(OLD_WAGE);
  });
});

describe('map', () => {
  it('keeps every stop and lane inside the map, except the road from Asia', () => {
    const h = mapHeight(1000);
    for (const s of STOPS) { const [x, y] = place(s.lon, s.lat, 1000); expect(x > 0 && x < 1000 && y > 0 && y < h).toBe(true); }
    LANES.forEach((l, i) => expect(l.at(-1)).toEqual([STOPS[i]!.lon, STOPS[i]!.lat]));
  });
});

describe('progress', () => {
  it('counts only the first answer', () => { const p = fresh(); answer(p, 'order', false); answer(p, 'order', true); answer(p, 'route', true); expect(truths(p)).toBe(1); });
  it('unlocks one chapter at a time', () => { const p = fresh(); expect([1, 2].map((c) => unlocked(p, c))).toEqual([true, false]); p.done = 6; expect(unlocked(p, CHAPTERS)).toBe(true); });
  it('survives damaged saves', () => {
    for (const bad of [null, '', '{', '[]', 'null', '{"done":99,"truths":5,"wall":[1,"mercy"]}']) expect(parseProgress(bad).done).toBeLessThanOrEqual(6);
    expect(parseProgress('{"done":2,"truths":{"order":true,"hack":true},"fate":{"apart":true}}')).toEqual({ done: 2, truths: { order: true }, fate: { apart: true }, wall: [], finds: [] });
    expect(parseProgress('{"finds":["wool","gold",3]}').finds).toEqual(['wool']);
  });
  it('gives every question to exactly one chapter, and replaying clears only that chapter', () => {
    expect([1, 2, 3, 4, 5, 6].flatMap(questionsIn).sort()).toEqual([...QUESTIONS].sort());
    const p = fresh(); answer(p, 'route', true); answer(p, 'hunch-cure', true); p.finds.push('wine'); forget(p, 3);
    expect(p.truths).toEqual({ route: true }); expect(p.finds).toEqual(['wine']);
  });
});

describe('words', () => {
  it('has text for every rule', () => {
    for (const c of CURES) expect(text.cures[c].name && text.cures[c].verdict).toBeTruthy();
    for (const c of CAUSES) expect(text.causes[c].name).toBeTruthy();
    for (const v of VILLAGERS) expect(text.villagers[v]).toBeTruthy();
    for (const v of VOICES) { expect(Object.keys(text.voices[v].uses)).toContain(BEST_USE[v]); expect(text.voices[v].who).toBeTruthy(); }
    for (const a of ACTIONS) expect(text.actions[a].night).toBeTruthy();
    for (const c of CONSEQUENCES) expect(text.consequences[c].why).toBeTruthy();
    for (const s of STOPS) expect(text.stops[s.id].date).toBeTruthy();
    for (const p of Object.keys(PATIENTS) as (keyof typeof PATIENTS)[]) for (const q of PATIENTS[p].places) expect((text.findings[p] as Record<string, string>)[q]).toBeTruthy();
    expect(QUESTIONS.length).toBe(24);
    for (const f of ALL_FINDS) expect(text.finds.list[f].text).toBeTruthy();
    expect(findsIn(5)).toEqual([]);
  });
  it('has no blank or doubled-up text', () => {
    const walk = (o: unknown, at: string): void => { if (typeof o === 'string') { expect(o.trim(), at).toBe(o); expect(o.length, at).toBeGreaterThan(0); expect(/\s{2}|—/.test(o), at).toBe(false); } else for (const [k, v] of Object.entries(o as object)) walk(v, `${at}.${k}`); };
    walk(text, 'en');
  });
});
