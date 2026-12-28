import { text } from '../core/i18n';
import type { Game } from '../game/Game';
import { el } from './dom';
import times from './film-times.json';
import { icon } from './icons';

/** The opening film. Ends when it finishes, is skipped, or cannot be loaded, so it can never block the game. */
export async function filmScreen(g: Game): Promise<void> {
  const w = g.world, t = text.film;
  const video = el('video', { src: './film/intro.mp4', poster: './film/poster.jpg', playsinline: '', preload: 'auto', 'aria-label': t.label });
  const words = el('p', { class: 'caption', hidden: '' });
  const skip = el('button', { type: 'button', class: 'big skip' }, t.skip), hold = el('button', { type: 'button', class: 'round' }), hush = el('button', { type: 'button', class: 'round' });
  const show = (b: HTMLButtonElement, name: string, label: string): void => { b.replaceChildren(icon(name)); b.setAttribute('aria-label', label); };
  const refresh = (): void => { show(hold, video.paused ? 'go' : 'pause', video.paused ? t.go : t.pause); show(hush, video.muted ? 'mute' : 'sound', video.muted ? t.sound : t.mute); };
  const caption = (): void => {
    const i = times.captions.findIndex(([a, b]) => video.currentTime >= a! && video.currentTime < b!), line = t.lines[i] ?? '';
    if (words.textContent !== line) { words.textContent = line; words.hidden = !line; }
  };
  const begin = el('button', { type: 'button', class: 'big begin', hidden: '' }, t.tap);
  // Browsers may refuse sound until the page has been touched. Then a button asks for the tap: never a silent film.
  const run = (): void => { void video.play().then(() => { begin.hidden = true; }, (e: unknown) => { refresh(); if ((e as DOMException).name === 'NotAllowedError') { begin.hidden = false; begin.focus({ preventScroll: true }); } }); };
  const toggle = (): void => { if (video.paused) run(); else video.pause(); };
  video.muted = !w.settings.sounds;
  const s = el('section', { class: 'screen film', 'data-screen': 'film' }, el('div', { class: 'reel' }, video, words, begin), el('div', { class: 'reelbar' }, hold, hush, skip));
  for (const e of ['play', 'pause', 'volumechange']) video.addEventListener(e, refresh);
  video.addEventListener('timeupdate', caption); video.addEventListener('click', toggle); hold.addEventListener('click', toggle); begin.addEventListener('click', run);
  hush.addEventListener('click', () => { video.muted = !video.muted; });
  const away = (): void => { if (document.hidden) video.pause(); };
  const over = new Promise<void>((done) => {
    video.addEventListener('ended', () => done()); video.addEventListener('error', () => done()); skip.addEventListener('click', () => done());
    s.addEventListener('keydown', (e) => { if (e.key === 'Escape') done(); });
  });
  // The 3D picture and its music rest while the film plays, so an iPad has only one thing to do.
  w.music.hush(); w.engine.rest(true); document.addEventListener('visibilitychange', away);
  refresh(); g.dir.root.append(s); hold.focus({ preventScroll: true });
  run();
  try { await g.dir.after(over); } finally { video.pause(); video.removeAttribute('src'); video.load(); s.remove(); w.engine.rest(false); document.removeEventListener('visibilitychange', away); }
}
