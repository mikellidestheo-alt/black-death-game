// Lists what is inside each model: triangles, meshes and the size of every picture. node tools/export/look.mjs [file.glb ...]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { readdirSync, statSync } from 'node:fs';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const files = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync('public/models').map((f) => `public/models/${f}`);
for (const f of files) {
  const r = (await io.read(f)).getRoot(); let tris = 0, prims = 0;
  for (const m of r.listMeshes()) for (const p of m.listPrimitives()) { prims++; tris += (p.getIndices()?.getCount() ?? 0) / 3; }
  console.log(`${f.split('/').pop()}: ${(statSync(f).size / 1024).toFixed(0)} KB, ${tris} tris, ${prims} prims, morphs ${Math.max(0, ...r.listMeshes().flatMap((m) => m.listPrimitives().map((p) => p.listTargets().length)))} | ${r.listTextures().map((t) => `${t.getSize()?.join('x')} ${(t.getImage().byteLength / 1024).toFixed(0)}K ${t.getMimeType().split('/')[1]}`).join(', ')}`);
}
