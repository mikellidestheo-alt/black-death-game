import { RepeatWrapping, SRGBColorSpace, Texture } from 'three';

/** Pictures of wood, stone, thatch and so on, painted ahead of time by tools/textures/paint.mjs. */
export type SurfaceName = 'plaster' | 'earth' | 'oak' | 'thatch' | 'stone' | 'ground' | 'boards' | 'wool';
export interface Surface { map: Texture; bump: Texture }

const files = import.meta.glob<string>('../scene/surfaces/*.webp', { eager: true, query: '?url', import: 'default' });
const made = new Map<string, Texture>();
let waiting: Promise<unknown>[] = [];

/** Starts one picture loading. The texture can be used at once and fills in when the picture arrives. */
export function picture(name: string, colour: boolean): Texture {
  let t = made.get(name);
  if (t) return t;
  t = new Texture();
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  if (colour) t.colorSpace = SRGBColorSpace;
  made.set(name, t);
  const img = new Image(), into = t;
  img.src = files[`../scene/surfaces/${name}.webp`]!;
  waiting.push(img.decode().then(() => { into.image = img; into.needsUpdate = true; }));
  return t;
}
export const surface = (name: SurfaceName): Surface => ({ map: picture(name, true), bump: picture(`${name}-h`, false) });

/** Waits for every picture asked for so far. */
export async function texturesReady(): Promise<void> { const now = waiting; waiting = []; await Promise.all(now); }
