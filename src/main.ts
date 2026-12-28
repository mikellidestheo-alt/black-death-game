import './styles/main.css';
import { Engine } from './core/Engine';
import { text } from './core/i18n';
import { Music } from './core/Music';
import { loadSettings } from './core/settings';
import { Sounds } from './core/Sounds';
import { Game } from './game/Game';
import { NEEDS } from './game/needs';
import { World } from './game/World';
import { loadProgress } from './rules/progress';
import { Director } from './ui/Director';
import { el } from './ui/dom';
import { icon } from './ui/icons';
import { sure } from './ui/screens';
import { settingsPanel } from './ui/SettingsPanel';

const stage = document.getElementById('stage')!;
const loading = document.getElementById('loading')!;
const status = document.getElementById('status')!;
const params = new URLSearchParams(location.search);

function start(): void {
  status.textContent = text.loading;
  const settings = loadSettings(), music = new Music(settings.music), sounds = new Sounds(settings.sounds);
  let engine: Engine;
  try { engine = new Engine(stage, settings.graphics); } catch { let stopped = false; try { stopped = !!sessionStorage.getItem('blackdeath.nofilm'); } catch { /* private browsing */ } status.textContent = stopped ? text.pictureLost : text.noWebgl; return; }
  engine.gfx.prepareScene(engine.scene);
  const world = new World(engine, settings, music, sounds);
  const dir = new Director(world, document.body);
  const game = new Game(world, dir, loadProgress());
  const apply = (): void => { document.body.classList.toggle('large', settings.largeText); document.body.classList.toggle('calm', settings.reducedMotion); };
  apply();

  const home = el('button', { type: 'button', class: 'home', 'aria-label': text.ui.home }, icon('home'));
  home.hidden = true;
  home.addEventListener('click', () => { void sure(text.ui.leaveSure, text.ui.leave, text.ui.stay).then((ok) => { if (ok) game.chapters(); }); });
  document.body.append(home);
  game.onChapter = (n) => { home.hidden = n === 0; };
  settingsPanel(document.body, settings, (s, key) => {
    apply();
    if (key === 'graphics') { engine.setQuality(s.graphics); world.setTime(world.time); }
    if (key === 'reducedMotion') world.setTime(world.time);
    if (key === 'music') music.setOn(s.music);
    if (key === 'sounds') sounds.setOn(s.sounds);
  });
  const wake = (): void => { music.unlock(); sounds.unlock(); };
  addEventListener('pointerup', wake); addEventListener('keyup', wake);

  engine.start();
  // Some computers' graphics crash when a video starts. The browser then allows no 3D for about two minutes, so say so, and leave the film out next time.
  engine.renderer.domElement.addEventListener('webglcontextlost', () => {
    const film = !!dir.root.querySelector('.film');
    setTimeout(() => {
      if (!engine.renderer.getContext().isContextLost()) return;
      if (film) try { sessionStorage.setItem('blackdeath.nofilm', '1'); } catch { /* private browsing */ }
      music.hush(); sounds.loop(null); loading.classList.remove('done'); loading.classList.add('stopped'); document.body.append(loading); status.textContent = text.pictureLost;
    }, 2500);
  });
  world.load(NEEDS[0]!).catch((e: unknown) => { console.error(e); status.textContent = text.loadError; });
  const n = Number(params.get('chapter'));
  if (params.has('debug') && n) game.play(n); else if (params.has('debug') && !params.has('film')) game.title(); else game.open();
  {
    // The cover lifts when there is something behind it to see.
    const look = setInterval(() => { if (!dir.root.querySelector('.screen, .veil.on, .say')) return; clearInterval(look); setTimeout(() => { loading.classList.add('done'); setTimeout(() => { if (loading.classList.contains('done')) loading.remove(); }, 700); }, 120); }, 50);
  }

  if (params.has('debug')) {
    engine.pace = Number(params.get('pace')) || 1;
    const stats = el('p', { class: 'stats' });
    document.body.append(stats);
    setInterval(() => { stats.textContent = `${Math.round(engine.fps)} fps, ${engine.level}, ${Math.round(engine.last.triangles / 1000)}k, ${engine.last.calls} calls`; }, 500);
    Object.assign(window, { __game: { engine, world, dir, game, settings } });
  }
}
start();
if (import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
  // A second visit works with no internet. The big files wait until the first screen is up.
  void navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then((r) => { setTimeout(() => r.active?.postMessage('rest'), 6000); }).catch(() => undefined);
}
