import { Group, Mesh, MeshStandardMaterial, type Object3D, type WebGLRenderer } from 'three';
import { loadModel } from '../core/assets';
import { UNIT } from './Actor';

export const SETS = {
  house: ['bed', 'pillow', 'stool', 'table', 'cauldron', 'bowl', 'jug', 'candle', 'broom', 'bucket', 'chest'],
  kit: ['tray', 'brazier', 'cross', 'bleeding_bowl', 'knife', 'vinegar', 'key', 'flask', 'herbs', 'bag', 'purse', 'basket_big'],
  market: ['stall', 'cart', 'barrel', 'bread', 'apples', 'baskets', 'cheese', 'mug', 'cloth', 'sack', 'crate', 'bale'],
  burial: ['coveredcart', 'spade', 'lantern', 'bell', 'graveCross', 'ropecoil', 'shroud'],
  yard: ['well', 'fence', 'sheaf', 'sickle', 'scroll'],
} as const;
export type SetName = keyof typeof SETS;
export type PropName = (typeof SETS)[SetName][number];

const store = new Map<string, Object3D>();
const pending = new Map<SetName, Promise<void>>();

export function loadSet(set: SetName, renderer: WebGLRenderer): Promise<void> {
  let p = pending.get(set);
  if (!p) {
    p = loadModel(set, renderer).then((g) => {
      for (const n of SETS[set]) { const o = g.scene.getObjectByName(n); if (!o) throw new Error(`${set}: no ${n}`); store.set(n, o); }
      g.scene.traverse((o) => { if (o instanceof Mesh && o.material instanceof MeshStandardMaterial) o.material.metalness = 0; });
    });
    p.catch(() => pending.delete(set));
    pending.set(set, p);
  }
  return p;
}

const NO_SHADOW: ReadonlySet<string> = new Set(['apples', 'cloth', 'bread', 'mug', 'herbs', 'lantern', 'sheaf']);

/** A fresh copy of a prop, sharing its shape and textures with every other copy. */
export function prop(name: PropName, x = 0, y = 0, z = 0, turn = 0, size = 1): Group {
  const o = store.get(name);
  if (!o) throw new Error(`prop not loaded: ${name}`);
  const g = new Group();
  const c = o.clone();
  // Small things on a table cost as much shadow work as a cottage and nobody can see it.
  const cast = !NO_SHADOW.has(name);
  c.traverse((m) => { if (m instanceof Mesh) { m.castShadow = cast; m.receiveShadow = true; } });
  const s = new Group();
  s.add(c); s.scale.setScalar(UNIT * size);
  g.add(s);
  g.position.set(x, y, z); g.rotation.y = turn;
  g.name = name;
  return g;
}
