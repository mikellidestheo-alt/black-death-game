// Every building surface, painted by script at a size no phone would want to draw for itself.
// node tools/textures/paint.mjs   writes src/scene/surfaces/*.webp (colour, and -h for height)
import sharp from 'sharp';
import { statSync } from 'node:fs';

const SIZE = 1024;
/** fn gives a colour and a height for each point of a tile that repeats. */
function paint(fn) {
  const rgb = Buffer.alloc(SIZE * SIZE * 3), high = Buffer.alloc(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const [c, h] = fn(x / SIZE, y / SIZE), i = y * SIZE + x;
    for (let k = 0; k < 3; k++) rgb[i * 3 + k] = Math.min(255, Math.max(0, c[k]));
    high[i] = h * 255;
  }
  return { rgb, high };
}

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tiling value noise. */
function noise(seed, cells) {
  const r = rng(seed);
  const g = Array.from({ length: cells * cells }, r);
  const s = (t) => t * t * (3 - 2 * t);
  return (u, v) => {
    const x = (((u % 1) + 1) % 1) * cells, y = (((v % 1) + 1) % 1) * cells;
    const xi = Math.floor(x), yi = Math.floor(y), fx = s(x - xi), fy = s(y - yi);
    const at = (a, b) => g[(b % cells) * cells + (a % cells)];
    return (at(xi, yi) * (1 - fx) + at(xi + 1, yi) * fx) * (1 - fy) + (at(xi, yi + 1) * (1 - fx) + at(xi + 1, yi + 1) * fx) * fy;
  };
}

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (t) => Math.min(1, Math.max(0, t));

export function plaster() {
  const n1 = noise(1, 5), n2 = noise(2, 17), n3 = noise(3, 90), n4 = noise(4, 9);
  return paint((u, v) => {
    const h = n1(u, v) * 0.5 + n2(u, v) * 0.35 + n3(u, v) * 0.15;
    const crack = clamp(1 - Math.abs(n4(u + n2(u, v) * 0.07, v + n2(v, u) * 0.05) - 0.5) * 60) * clamp((n1(v, u) - 0.62) * 8);
    const damp = clamp((n1(u + 0.4, v + 0.2) - 0.6) * 2.2);
    let c = mix([150, 122, 88], [203, 176, 134], h);
    c = mix(c, [96, 74, 54], Math.max(crack * 0.8, damp * 0.6));
    return [c, clamp(h - crack * 0.5)];
  });
}

export function earth() {
  const n1 = noise(11, 6), n2 = noise(12, 24), n3 = noise(13, 110), n4 = noise(14, 14);
  return paint((u, v) => {
    const h = n1(u, v) * 0.45 + n2(u, v) * 0.35 + n3(u, v) * 0.2;
    const stone = clamp((n4(u + n2(u, v) * 0.08, v) - 0.8) * 6);
    const c = mix(mix([74, 54, 38], [134, 102, 70], h), [150, 134, 112], stone * 0.25);
    return [c, clamp(h * 0.8 + stone * 0.3)];
  });
}

/** Grain runs along v. */
export function oak() {
  const n1 = noise(21, 4), n2 = noise(22, 40), n3 = noise(23, 12);
  return paint((u, v) => {
    const wave = u * 9 + n1(u, v) * 1.6;
    const grain = 0.5 + 0.5 * Math.sin(wave * Math.PI * 2 + n3(u, v * 0.5) * 3);
    const fine = n2(u * 3, v * 0.25);
    const split = clamp(1 - Math.abs(n3(u * 2, v * 0.2) - 0.5) * 40);
    const h = grain * 0.45 + fine * 0.55;
    return [mix(mix([66, 40, 24], [128, 82, 48], h), [44, 28, 20], split * 0.7), clamp(h - split * 0.6)];
  });
}

/** Straw laid down the slope (v), thousands of stalks one on top of another. */
export function thatch() {
  const n3 = noise(33, 10), n1 = noise(31, 5), r = rng(35), S = SIZE, col = new Float32Array(S * S * 3), hi = new Float32Array(S * S);
  for (let i = 0; i < S * S; i++) { col[i * 3] = 62; col[i * 3 + 1] = 46; col[i * 3 + 2] = 28; }
  const stalks = 26000;
  for (let i = 0; i < stalks; i++) {
    const layer = i / stalks, x0 = r() * S, y0 = r() * S, len = S * (0.10 + r() * 0.16), lean = (r() - 0.5) * 0.22, w = 0.8 + r() * 1.5, k = r();
    const old = clamp(n1(x0 / S, y0 / S) * 1.5 - 0.35), moss = clamp((n3(x0 / S, y0 / S) - 0.62) * 3);
    let c = mix(mix([128, 98, 54], [222, 188, 118], k), [112, 100, 80], old * 0.7); c = mix(c, [84, 96, 48], moss * 0.6);
    for (let q = 0; q < len; q++) {
      const t = q / len, x = x0 + lean * q + Math.sin(q * 0.02 + k * 6) * 1.5, y = y0 + q, end = 0.62 + 0.38 * Math.min(1, t * 5) * Math.min(1, (1 - t) * 8), dark = 0.5 + 0.5 * layer;
      for (let dx = -2; dx <= 2; dx++) { const cover = clamp(w + 0.5 - Math.abs(dx)); if (!cover) continue; const j = (((Math.floor(y) % S) + S) % S) * S + (((Math.floor(x + dx) % S) + S) % S), round = 1 - (dx / 2.6) ** 2 * 0.55;
        for (let m = 0; m < 3; m++) col[j * 3 + m] += (c[m] * dark * end * round - col[j * 3 + m]) * cover; hi[j] += ((0.25 + 0.75 * layer) * (0.6 + 0.4 * round) * (0.8 + 0.2 * end) - hi[j]) * cover; }
    }
  }
  return paint((u, v) => { const j = Math.floor(v * S) * S + Math.floor(u * S); return [[col[j * 3], col[j * 3 + 1], col[j * 3 + 2]], hi[j]]; });
}

/** Rough coursed stone with moss. */
export function stone() {
  const n1 = noise(41, 8), n2 = noise(42, 60), n3 = noise(43, 5), n4 = noise(45, 170), n5 = noise(46, 22);
  const r = rng(44), off = Array.from({ length: 8 }, r), tone = Array.from({ length: 64 }, r);
  return paint((u, v) => {
    const row = Math.floor(v * 8), x = u * 4 + off[row] + (n1(u, v) - 0.5) * 0.12, col = ((Math.floor(x) % 4) + 4) % 4;
    const fx = x - Math.floor(x), fy = v * 8 - row;
    const gap = Math.min(fx * 2, (1 - fx) * 2, fy, 1 - fy) + (n2(u, v) - 0.5) * 0.06;
    const face = clamp(gap * 9), moss = clamp((n3(u, v) - 0.58) * 3.4);
    const pit = clamp((n5(u, v) - 0.66) * 5), t = tone[row * 4 + col] * 0.5 + n2(u, v) * 0.2 + n4(u, v) * 0.18 + n5(u, v) * 0.12 - pit * 0.2;
    let c = mix(mix([92, 86, 78], [176, 164, 140], t), [150, 120, 88], clamp(tone[(row * 4 + col + 17) % 64] * 1.6 - 1) * 0.5);
    c = mix([58, 50, 42], c, face);
    return [mix(c, [72, 86, 48], moss * 0.6), clamp(face * 0.7 + n2(u, v) * 0.14 + n4(u, v) * 0.1 + n5(u, v) * 0.1 - pit * 0.12)];
  });
}

/** Pale ground: short turf and small stones, tinted by the vertex colours of whatever it covers. */
export function ground() {
  const n1 = noise(51, 8), n2 = noise(52, 40), n3 = noise(53, 200), r = rng(54), S = SIZE, turf = new Float32Array(S * S).fill(0.3);
  for (let i = 0; i < 30000; i++) { const x0 = r() * S, y0 = r() * S, a = r() * 6.3, len = 6 + r() * 20, k = 0.35 + 0.65 * r();
    for (let q = 0; q < len; q++) { const x = Math.floor(x0 + Math.cos(a) * q + S) % S, y = Math.floor(y0 + Math.sin(a) * q + S) % S; turf[y * S + x] = k * (0.55 + 0.45 * q / len); } }
  return paint((u, v) => { const t = turf[Math.floor(v * S) * S + Math.floor(u * S)], h = n1(u, v) * 0.25 + n2(u, v) * 0.25 + n3(u, v) * 0.15 + t * 0.35, g = 92 + h * 170; return [[g, g, g * 0.98], h]; });
}

/** Boards side by side along u, grain along v. */
export function boards() {
  const n2 = noise(62, 64), n3 = noise(63, 12), r = rng(64), tone = Array.from({ length: 6 }, r);
  return paint((u, v) => {
    const i = Math.floor(u * 6), f = u * 6 - i, gap = clamp(Math.min(f, 1 - f) * 16);
    const g = n2(u * 2, v * 0.12 + tone[i]) * 0.6 + n3(u, v * 0.3 + tone[i]) * 0.4;
    return [mix([26, 19, 15], mix([62, 42, 28], [134, 94, 58], g * 0.8 + tone[i] * 0.25), gap), clamp(gap * 0.7 + g * 0.3)];
  });
}

/** Sheepskin or coarse wool. */
export function wool() {
  const n1 = noise(71, 30), n2 = noise(72, 90), n3 = noise(73, 6);
  return paint((u, v) => { const h = n1(u, v) * 0.6 + n2(u, v) * 0.4; return [mix([92, 78, 60], [196, 180, 150], h * 0.8 + n3(u, v) * 0.2), h]; });
}

/** A spray of leaves on nothing, for the trees. */
function leaves() {
  const r = rng(91), all = [];
  for (let i = 0; i < 150; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * 205, x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d, w = 9 + r() * 9, l = w * (1.7 + r() * 0.5), g = 120 + i * 0.55 + r() * 40;
    all.push(`<g transform="translate(${x} ${y}) rotate(${r() * 360})"><path d="M0 ${-l}C${w} ${-l * 0.4} ${w} ${l * 0.5} 0 ${l}C${-w} ${l * 0.5} ${-w} ${-l * 0.4} 0 ${-l}z" fill="rgb(${g},${g},${g * 0.92})"/><path d="M0 ${-l}V${l}" stroke="rgb(${g * 0.72},${g * 0.72},${g * 0.66})" stroke-width="1.6"/></g>`); }
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512">${all.join('')}</svg>`);
}

const out = new URL('../../src/scene/surfaces/', import.meta.url).pathname;
await Promise.all(Object.entries({ plaster, earth, oak, thatch, stone, ground, boards, wool }).map(async ([name, make]) => {
  const { rgb, high } = make(), size = name === 'wool' || name === 'earth' ? 512 : SIZE;
  await sharp(rgb, { raw: { width: SIZE, height: SIZE, channels: 3 } }).resize(size).webp({ quality: name === 'thatch' || name === 'ground' ? 70 : 86, effort: 6 }).toFile(`${out}${name}.webp`);
  await sharp(high, { raw: { width: SIZE, height: SIZE, channels: 1 } }).resize(512).webp({ quality: 72, effort: 6 }).toFile(`${out}${name}-h.webp`);
  console.log(name, Math.round(statSync(`${out}${name}.webp`).size / 1024), Math.round(statSync(`${out}${name}-h.webp`).size / 1024), 'KB');
}));
await sharp(leaves()).webp({ quality: 70, alphaQuality: 80 }).toFile(`${out}leaves.webp`);
