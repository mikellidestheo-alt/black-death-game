import { text } from '../core/i18n';
import { saveSettings, type Quality, type Settings } from '../core/settings';
import { el } from './dom';
import { fullscreenButton, fullscreenSwitch } from './fullscreen';

const GEAR = '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg>';

type Flag = 'music' | 'sounds' | 'largeText' | 'reducedMotion' | 'lessGross';

/** One corner button that opens every setting. */
export function settingsPanel(host: HTMLElement, s: Settings, changed: (s: Settings, key: keyof Settings) => void): void {
  const t = text.settings;
  const button = el('button', { class: 'corner', type: 'button', 'aria-label': t.open });
  button.innerHTML = GEAR;
  const dialog = el('dialog', { class: 'settings', 'aria-label': t.open });
  const set = (key: keyof Settings): void => { saveSettings(s); changed(s, key); };

  const toggle = (key: Flag, label: string, help?: string): HTMLElement => {
    const input = el('input', { type: 'checkbox', role: 'switch' });
    input.checked = s[key];
    input.addEventListener('change', () => { s[key] = input.checked; set(key); });
    const words = el('span', {}, label);
    if (help) words.append(el('small', {}, help));
    return el('label', { class: 'row' }, words, input);
  };

  const select = el('select');
  for (const q of ['auto', 'low', 'medium', 'high'] as Quality[]) select.append(el('option', { value: q }, t.graphicsOptions[q]));
  select.value = s.graphics;
  select.addEventListener('change', () => { s.graphics = select.value as Quality; set('graphics'); });

  const close = el('button', { type: 'button', class: 'plain' }, t.close);
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.append(
    el('h2', {}, t.open),
    ...fullscreenSwitch(), toggle('music', t.music), toggle('sounds', t.sounds), toggle('largeText', t.textSize),
    toggle('reducedMotion', t.reducedMotion), toggle('lessGross', t.lessGross, t.lessGrossHelp),
    el('label', { class: 'row' }, el('span', {}, t.graphics), select), close,
  );
  button.addEventListener('click', () => dialog.showModal());
  host.append(button, dialog);
  fullscreenButton(host);
}
