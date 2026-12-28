import './styles/main.css';
import { FleaTest } from './chapters/fleaTest';
import { Engine } from './core/Engine';
import { text } from './core/i18n';
import { Music } from './core/Music';
import { loadSettings } from './core/settings';
import { FACES, Flea } from './scene/Flea';
import { Room, type TimeOfDay } from './scene/Room';
import { el } from './ui/dom';
import { settingsPanel } from './ui/SettingsPanel';

const stage = document.getElementById('stage')!;
const loading = document.getElementById('loading')!;
const status = document.getElementById('status')!;
const params = new URLSearchParams(location.search);

async function start(): Promise<void> {
  document.title = document.title || text.title;
  status.textContent = text.loading;
  const settings = loadSettings();
  const music = new Music(settings.music);
  let engine: Engine;
  try {
    engine = new Engine(stage, settings.graphics);
  } catch {
    status.textContent = text.noWebgl;
    return;
  }
  const room = new Room(engine.scene);
  const applySettings = (): void => {
    document.body.classList.toggle('large', settings.largeText);
    room.still = settings.reducedMotion;
  };
  applySettings();

  let time: TimeOfDay = params.get('time') === 'day' ? 'day' : 'night';
  let flea: Flea | null = null;
  let test: FleaTest | null = null;
  const light = (): void => {
    engine.gfx.setMood(room.setTime(time));
    if (flea) { flea.rimColor.set(time === 'night' ? '#7fe0da' : '#ffe9c4'); flea.rimPower.value = time === 'night' ? 0.8 : 0.5; flea.fill.value.set(time === 'night' ? '#8a6a4c' : '#4a4036'); }
    void music.play(time === 'night' ? 'flea-night' : 'village-day');
  };

  try {
    flea = await Flea.load(engine.renderer);
    test = new FleaTest(engine, flea, stage);
  } catch (e) {
    console.warn('Flea model not loaded', e);
    engine.camera.position.set(0, 0.95, 3.4);
    engine.camera.lookAt(0, 0.9, -1);
  }
  engine.gfx.prepareScene(engine.scene);
  room.afterPrepare();
  light();

  const tools = el('div', { class: 'tools' });
  const timeButton = el('button', { type: 'button' }, time === 'night' ? text.test.day : text.test.night);
  timeButton.addEventListener('click', () => {
    time = time === 'night' ? 'day' : 'night';
    timeButton.textContent = time === 'night' ? text.test.day : text.test.night;
    light();
  });
  tools.append(timeButton);
  if (flea) {
    const f = flea;
    let face = 1;
    const faceButton = el('button', { type: 'button', 'aria-label': text.test.faces }, text.test.face[FACES[face]!]);
    faceButton.addEventListener('click', () => {
      face = (face + 1) % FACES.length;
      f.setFace(FACES[face]!);
      faceButton.textContent = text.test.face[FACES[face]!];
    });
    tools.append(faceButton);
    const hint = el('p', { class: 'hint' }, matchMedia('(pointer: coarse)').matches ? text.test.hint : `${text.test.hint} ${text.test.hintKeys}`);
    document.body.append(hint);
    if (test) test.onHop = () => hint.classList.add('gone');
  }
  document.body.append(tools);
  settingsPanel(document.body, settings, (s, key) => {
    applySettings();
    if (key === 'graphics') { engine.setQuality(s.graphics); engine.gfx.prepareScene(engine.scene); room.afterPrepare(); light(); }
    if (key === 'music') music.setOn(s.music);
  });
  const stats = el('p', { class: 'stats' });
  document.body.append(stats);
  let tick = 0;
  addEventListener('pointerup', () => music.unlock());
  addEventListener('keyup', () => music.unlock());

  engine.each((dt) => {
    room.update(dt);
    test?.update(dt);
    flea?.update(dt);
    if ((tick += dt) > 0.5) {
      tick = 0;
      const i = engine.last;
      stats.textContent = `${Math.round(engine.fps)} fps, ${engine.level}, ${Math.round(i.triangles / 1000)}k, ${i.calls} calls`;
    }
  });
  engine.start();
  loading.classList.add('done');
  setTimeout(() => loading.remove(), 700);
  if (params.has('debug')) Object.assign(window, { __game: { engine, room, flea, test, setTime: (t: TimeOfDay) => { time = t; light(); } } });
}

start().catch((e: unknown) => {
  console.error(e);
  status.textContent = text.loadError;
});
