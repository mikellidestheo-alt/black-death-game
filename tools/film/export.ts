/**
 * For the opening film only: hands the game's own places to Blender. Run through tools/film/export.mjs.
 * Ground, buildings and plants are exported as shapes; props are listed by name and placed again from their originals.
 */
import { BufferAttribute, Color, CompressedTexture, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Points, ShaderMaterial, Sprite, Vector3, type BufferGeometry, type Object3D, type WebGLRenderer } from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { CornField, PitField, Village } from '../../src/scene/outdoors';
import { loadSet, type SetName } from '../../src/scene/props';

const plain = (m: MeshStandardMaterial): string => {
  const src = (m.map?.source.data as HTMLImageElement | undefined)?.src ?? '';
  return [/surfaces\/([a-z]+)/.exec(src)?.[1] ?? '', m.color.getHexString(), m.vertexColors ? 1 : 0, m.emissive?.getHexString() ?? '000000', m.roughness ?? 1].join('|');
};

/** One plain mesh out of many copies, with each copy's colour painted in. */
function bake(m: InstancedMesh): BufferGeometry {
  const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(), n = g.getAttribute('position').count, out = g.clone();
  const pos = new Float32Array(n * m.count * 3), nor = new Float32Array(n * m.count * 3), col = new Float32Array(n * m.count * 3), at = new Matrix4(), v = new Vector3(), c = new Color();
  const p = g.getAttribute('position'), q = g.getAttribute('normal'), was = g.getAttribute('color');
  for (let i = 0; i < m.count; i++) {
    m.getMatrixAt(i, at); if (m.instanceColor) m.getColorAt(i, c); else c.set('#ffffff');
    for (let k = 0; k < n; k++) {
      const o = (i * n + k) * 3;
      v.fromBufferAttribute(p, k).applyMatrix4(at).toArray(pos, o);
      if (q) v.fromBufferAttribute(q, k).transformDirection(at).toArray(nor, o);
      col[o] = c.r * (was?.getX(k) ?? 1); col[o + 1] = c.g * (was?.getY(k) ?? 1); col[o + 2] = c.b * (was?.getZ(k) ?? 1);
    }
  }
  for (const name of Object.keys(out.attributes)) out.deleteAttribute(name);
  out.setAttribute('position', new BufferAttribute(pos, 3)); if (q) out.setAttribute('normal', new BufferAttribute(nor, 3)); out.setAttribute('color', new BufferAttribute(col, 3));
  return out;
}

export async function dump(which: 'village' | 'pit' | 'corn', renderer: WebGLRenderer): Promise<{ glb: string; props: { name: string; m: number[] }[] }> {
  await Promise.all((['house', 'market', 'yard', 'burial', 'kit'] as SetName[]).map((s) => loadSet(s, renderer)));
  const place = which === 'village' ? new Village(true) : which === 'pit' ? new PitField() : new CornField();
  if (place instanceof PitField) place.graves.forEach((_, i) => place.setDepth(i, 5));
  const root = place.group, out = new Group(), props: { name: string; m: number[] }[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o: Object3D) => {
    let seen = true; for (let q: Object3D | null = o; q; q = q.parent) seen &&= q.visible;
    if (!seen || !(o instanceof Mesh) || o instanceof Points || o instanceof Sprite) return;
    const mat = (Array.isArray(o.material) ? o.material[0] : o.material) as MeshStandardMaterial;
    if (mat instanceof ShaderMaterial || (mat instanceof MeshBasicMaterial && !(o instanceof InstancedMesh))) return;
    if (mat.map instanceof CompressedTexture) { props.push({ name: o.name, m: o.matrixWorld.toArray() }); return; }
    const inst = o instanceof InstancedMesh, m = new Mesh(inst ? bake(o) : o.geometry, new MeshStandardMaterial({ name: inst ? plain(mat).replace(/\|0\|/, '|1|') : plain(mat), vertexColors: inst || mat.vertexColors }));
    m.name = `${o.name || o.type}-${out.children.length}`; m.applyMatrix4(o.matrixWorld); out.add(m);
  });
  const buf = await new GLTFExporter().parseAsync(out, { binary: true }) as ArrayBuffer, b = new Uint8Array(buf);
  let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return { glb: btoa(s), props };
}
