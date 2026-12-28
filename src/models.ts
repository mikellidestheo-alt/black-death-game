import { CircleGeometry, Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Engine } from './core/Engine';
import { text } from './core/i18n';
import { FACES, Flea, type Face } from './scene/Flea';
import './styles/main.css';
import { el } from './ui/dom';

/** Developer page: turn a model round, play each animation, try each face. */
async function start(): Promise<void> {
  const stage = document.getElementById('stage')!;
  const engine = new Engine(stage, 'high');
  const { scene, camera } = engine;
  scene.background = new Color('#7d7d7d');
  const sun = new DirectionalLight('#fff1dc', 2.6);
  sun.position.set(-2, 3, 3);
  const back = new DirectionalLight('#bfe8e6', 1.4);
  back.position.set(2, 2, -3);
  const floor = new Mesh(new CircleGeometry(1.2, 48), new MeshStandardMaterial({ color: '#777777', roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  scene.add(new HemisphereLight('#e8f0f0', '#80705c', 1.3), sun, back, floor);
  camera.position.set(0, 0.42, 1.35);
  const orbit = new OrbitControls(camera, engine.renderer.domElement);
  orbit.target.set(0, 0.31, 0);
  orbit.enableDamping = true;

  const tools = el('div', { class: 'tools' });
  document.body.append(tools);
  let flea: Flea;
  try {
    flea = await Flea.load(engine.renderer);
  } catch {
    tools.append(text.models.missing);
    return;
  }
  scene.add(flea.root);
  flea.setFace('smug');
  const pick = (label: string, options: readonly string[], value: string, fn: (v: string) => void): void => {
    const s = el('select', { 'aria-label': label });
    for (const o of options) s.append(el('option', { value: o }, o));
    s.value = value;
    s.addEventListener('change', () => fn(s.value));
    tools.append(s);
  };
  pick(text.models.animation, flea.animationNames, 'idle', (v) => flea.play(v));
  pick(text.models.face, FACES, 'smug', (v) => flea.setFace(v as Face));
  document.body.append(el('p', { class: 'stats' }, `${Math.round(flea.triangles).toLocaleString('en-GB')} ${text.models.triangles}`));
  engine.gfx.prepareScene(scene);
  back.castShadow = false;
  engine.gfx.setMood('neutral');
  engine.each((dt) => { orbit.update(); flea.update(dt); });
  engine.start();
  if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { __game: { engine, flea, orbit } });
}

void start();
