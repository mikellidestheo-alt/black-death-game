// Shrinks a Blender export for the game: Meshopt geometry and KTX2 textures (which stay small in the iPad's memory).
// Usage: node tools/export/compress.mjs in.glb out.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRTextureBasisu } from '@gltf-transform/extensions';
import { dedup, meshopt, prune, resample, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { execFile } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

const [input, output, normalSize = '2048'] = process.argv.slice(2);
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(input);
await doc.transform(dedup(), weld(), resample(), prune());

const root = doc.getRoot();
const normals = new Set(root.listMaterials().map((m) => m.getNormalTexture()));
const colours = new Set(root.listMaterials().map((m) => m.getBaseColorTexture()));
// Each picture is packed in its own process, so they run side by side.
const work = mkdtempSync(join(tmpdir(), 'ktx-'));
await Promise.all(root.listTextures().map(async (t, i) => {
  const kind = normals.has(t) ? 'normal' : colours.has(t) ? 'colour' : 'data';
  const from = join(work, `${i}.png`), to = join(work, `${i}.ktx2`);
  writeFileSync(from, t.getImage());
  await promisify(execFile)(process.execPath, [new URL('./ktx.mjs', import.meta.url).pathname, from, to, kind, normalSize], { maxBuffer: 1e8 });
  t.setImage(new Uint8Array(readFileSync(to))).setMimeType('image/ktx2');
}));
rmSync(work, { recursive: true });
doc.createExtension(KHRTextureBasisu).setRequired(true);
await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await io.write(output, doc);

let tris = 0;
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? 0) / 3;
console.log(`${output}: ${tris} triangles, ${(statSync(output).size / 1048576).toFixed(2)} MB (was ${(statSync(input).size / 1048576).toFixed(2)} MB)`);
console.log('animations:', root.listAnimations().map((a) => a.getName()).join(', '));
