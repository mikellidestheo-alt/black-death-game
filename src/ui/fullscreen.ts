import { text } from '../core/i18n';
import { el } from './dom';
import { icon } from './icons';

// Safari on older iPads knows these only by their first names.
type OldDoc = Document & { webkitFullscreenEnabled?: boolean; webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
type OldEl = HTMLElement & { webkitRequestFullscreen?: () => void };
const d = document as OldDoc, page = document.documentElement as OldEl;
const full = (): boolean => !!(d.fullscreenElement ?? d.webkitFullscreenElement);

/** False on iPhones, which only let videos fill the screen, and when the game already has the whole screen. */
export const canFill = (): boolean => !!(d.fullscreenEnabled || d.webkitFullscreenEnabled) && !matchMedia('(display-mode: standalone)').matches;

function flip(): void {
  if (full()) { if (d.exitFullscreen) void d.exitFullscreen().catch(() => undefined); else d.webkitExitFullscreen?.(); }
  else if (page.requestFullscreen) void page.requestFullscreen({ navigationUI: 'hide' }).catch(() => undefined);
  else page.webkitRequestFullscreen?.();
}
const watch = (fn: () => void): void => { for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, fn); fn(); };

/** The corner button. On upright phones, where the corner is full, the switch in the settings does the same job. */
export function fullscreenButton(host: HTMLElement): void {
  if (!canFill()) return;
  const b = el('button', { type: 'button', class: 'corner fill' });
  b.addEventListener('click', flip);
  watch(() => { b.replaceChildren(icon(full() ? 'shrink' : 'grow')); b.setAttribute('aria-label', full() ? text.ui.fullOff : text.ui.fullOn); });
  document.body.classList.add('can-fill');
  host.append(b);
}
export function fullscreenSwitch(): HTMLElement[] {
  if (!canFill()) return [];
  const input = el('input', { type: 'checkbox', role: 'switch' });
  input.addEventListener('change', flip); watch(() => { input.checked = full(); });
  return [el('label', { class: 'row' }, el('span', {}, text.settings.full), input)];
}
