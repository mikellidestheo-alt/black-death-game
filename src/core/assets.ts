import type { WebGLRenderer } from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

let loader: GLTFLoader | null = null;

/** Loads a model. The decoders are bundled by Vite into this project, never from another site. */
export function loadModel(name: string, renderer: WebGLRenderer): Promise<GLTF> {
  if (!loader) {
    loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader.setKTX2Loader(new KTX2Loader().detectSupport(renderer));
  }
  return loader.loadAsync(`./models/${name}.glb`);
}
