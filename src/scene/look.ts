import { CanvasTexture, Color, Mesh, MeshBasicMaterial, PlaneGeometry, type DirectionalLight, type Object3D, type Vector3 } from 'three';

export type TimeOfDay = 'day' | 'night' | 'dusk';

/** Rim and fill light shared by everybody, so a change of time reaches the whole cast at once. */
export const LOOK = { rim: new Color('#ffe9c4'), rimPower: { value: 0.5 }, fill: { value: new Color('#4a4036') } };

export function setLook(t: TimeOfDay): void {
  LOOK.rim.set(t === 'day' ? '#ffe9c4' : t === 'dusk' ? '#ffc08a' : '#7fe0da');
  LOOK.rimPower.value = t === 'day' ? 0.45 : 0.75;
  LOOK.fill.value.set(t === 'day' ? '#403830' : t === 'dusk' ? '#5a4a40' : '#7a604a');
}

let blob: CanvasTexture | null = null;
/** A soft dark patch, so feet meet the ground even when real shadows are off. */
export function softShadow(w: number, d: number, opacity = 0.5): Mesh {
  if (!blob) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const fade = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(0.45, 'rgba(0,0,0,.7)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 128);
    blob = new CanvasTexture(c);
  }
  const m = new Mesh(new PlaneGeometry(w, d), new MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, opacity }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.012;
  return m;
}

/** Points a shadow-casting sun at one spot and keeps its shadow sharp there. */
export function fitSun(sun: DirectionalLight, from: Vector3, centre: Vector3, radius: number, size = 2048): void {
  sun.position.copy(centre).addScaledVector(from.clone().normalize(), radius * 2.4);
  sun.target.position.copy(centre);
  sun.castShadow = true;
  sun.shadow.mapSize.set(size, size);
  const c = sun.shadow.camera;
  c.left = c.bottom = -radius; c.right = c.top = radius; c.near = 0.1; c.far = radius * 5;
  c.updateProjectionMatrix();
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2.5;
}

export function shade(o: Object3D, cast = true, receive = true): void {
  o.traverse((m) => { if (m instanceof Mesh) { m.castShadow = cast; m.receiveShadow = receive; } });
}
