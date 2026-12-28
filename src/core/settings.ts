export type Quality = 'auto' | 'low' | 'medium' | 'high';

export interface Settings {
  music: boolean;
  sounds: boolean;
  largeText: boolean;
  reducedMotion: boolean;
  lessGross: boolean;
  graphics: Quality;
}

const KEY = 'blackdeath.settings';
const QUALITIES: readonly Quality[] = ['auto', 'low', 'medium', 'high'];

export function defaults(prefersReducedMotion = false): Settings {
  return { music: true, sounds: true, largeText: false, reducedMotion: prefersReducedMotion, lessGross: false, graphics: 'auto' };
}

/** Reads saved settings, ignoring anything damaged or unknown. */
export function parseSettings(raw: string | null, base: Settings): Settings {
  if (!raw) return { ...base };
  try {
    const saved = JSON.parse(raw) as Record<string, unknown>;
    if (!saved || typeof saved !== 'object') return { ...base };
    const flag = (k: keyof Settings): boolean => (typeof saved[k] === 'boolean' ? (saved[k] as boolean) : (base[k] as boolean));
    return {
      music: flag('music'),
      sounds: flag('sounds'),
      largeText: flag('largeText'),
      reducedMotion: flag('reducedMotion'),
      lessGross: flag('lessGross'),
      graphics: QUALITIES.includes(saved['graphics'] as Quality) ? (saved['graphics'] as Quality) : base.graphics,
    };
  } catch {
    return { ...base };
  }
}

export function loadSettings(): Settings {
  const base = defaults(matchMedia('(prefers-reduced-motion: reduce)').matches);
  try {
    return parseSettings(localStorage.getItem(KEY), base);
  } catch {
    return base;
  }
}

export function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Private browsing: the choice simply lasts until the page closes.
  }
}
