import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

/** Surfaces for the empty room, drawn in code: colour plus a matching bump map. */
export interface Surface { map: CanvasTexture; bump: CanvasTexture }

type RGB = [number, number, number];

function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tiling value noise. */
function noise(seed: number, cells: number): (u: number, v: number) => number {
  const r = rng(seed);
  const g = Array.from({ length: cells * cells }, r);
  const s = (t: number) => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = (((u % 1) + 1) % 1) * cells, y = (((v % 1) + 1) % 1) * cells;
    const xi = Math.floor(x), yi = Math.floor(y), fx = s(x - xi), fy = s(y - yi);
    const at = (a: number, b: number) => g[(b % cells) * cells + (a % cells)]!;
    return (at(xi, yi) * (1 - fx) + at(xi + 1, yi) * fx) * (1 - fy) + (at(xi, yi + 1) * (1 - fx) + at(xi + 1, yi + 1) * fx) * fy;
  };
}

function paint(size: number, fn: (u: number, v: number) => [RGB, number]): Surface {
  const make = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c; };
  const a = make(), b = make();
  const ca = a.getContext('2d')!, cb = b.getContext('2d')!;
  const ia = ca.createImageData(size, size), ib = cb.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [c, h] = fn(x / size, y / size);
    const i = (y * size + x) * 4;
    ia.data[i] = c[0]; ia.data[i + 1] = c[1]; ia.data[i + 2] = c[2]; ia.data[i + 3] = 255;
    ib.data[i] = ib.data[i + 1] = ib.data[i + 2] = h * 255; ib.data[i + 3] = 255;
  }
  ca.putImageData(ia, 0, 0); cb.putImageData(ib, 0, 0);
  const tex = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = new CanvasTexture(c);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = SRGBColorSpace;
    return t;
  };
  return { map: tex(a, true), bump: tex(b, false) };
}

const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (t: number) => Math.min(1, Math.max(0, t));

export function plaster(): Surface {
  const n1 = noise(1, 5), n2 = noise(2, 17), n3 = noise(3, 90), n4 = noise(4, 9);
  return paint(512, (u, v) => {
    const h = n1(u, v) * 0.5 + n2(u, v) * 0.35 + n3(u, v) * 0.15;
    const crack = clamp(1 - Math.abs(n4(u + n2(u, v) * 0.07, v + n2(v, u) * 0.05) - 0.5) * 60) * clamp((n1(v, u) - 0.62) * 8);
    const damp = clamp((n1(u + 0.4, v + 0.2) - 0.6) * 2.2);
    let c = mix([150, 122, 88], [203, 176, 134], h);
    c = mix(c, [96, 74, 54], Math.max(crack * 0.8, damp * 0.6));
    return [c, clamp(h - crack * 0.5)];
  });
}

export function earth(): Surface {
  const n1 = noise(11, 6), n2 = noise(12, 24), n3 = noise(13, 110), n4 = noise(14, 14);
  return paint(512, (u, v) => {
    const h = n1(u, v) * 0.45 + n2(u, v) * 0.35 + n3(u, v) * 0.2;
    const stone = clamp((n4(u + n2(u, v) * 0.08, v) - 0.8) * 6);
    const c = mix(mix([74, 54, 38], [134, 102, 70], h), [150, 134, 112], stone * 0.25);
    return [c, clamp(h * 0.8 + stone * 0.3)];
  });
}

/** Grain runs along v. */
export function oak(): Surface {
  const n1 = noise(21, 4), n2 = noise(22, 40), n3 = noise(23, 12);
  return paint(512, (u, v) => {
    const wave = u * 9 + n1(u, v) * 1.6;
    const grain = 0.5 + 0.5 * Math.sin(wave * Math.PI * 2 + n3(u, v * 0.5) * 3);
    const fine = n2(u * 3, v * 0.25);
    const split = clamp(1 - Math.abs(n3(u * 2, v * 0.2) - 0.5) * 40);
    const h = grain * 0.45 + fine * 0.55;
    return [mix(mix([66, 40, 24], [128, 82, 48], h), [44, 28, 20], split * 0.7), clamp(h - split * 0.6)];
  });
}
