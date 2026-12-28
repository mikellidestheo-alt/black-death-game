import { BackSide, Color, Mesh, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3, type Texture, type WebGLRenderer } from 'three';

/** The light that arrives from all round: sky above, ground below, and a bright patch where the sun, moon or fire is. */
export interface Air { top: string; low: string; earth: string; glow: string; from: readonly [number, number, number]; size?: number }

const made = new Map<string, Texture>();
let tool: PMREMGenerator | null = null;

/** Turns that light into soft reflections, so wet boils, wax, iron and leather catch it. Made once for each look. */
export function reflections(air: Air, renderer: WebGLRenderer): Texture {
  const key = JSON.stringify(air);
  let t = made.get(key);
  if (t) return t;
  const mat = new ShaderMaterial({
    side: BackSide, depthWrite: false,
    uniforms: { uTop: { value: new Color(air.top) }, uLow: { value: new Color(air.low) }, uEarth: { value: new Color(air.earth) }, uGlow: { value: new Color(air.glow) }, uFrom: { value: new Vector3(...air.from).normalize() }, uSize: { value: air.size ?? 24 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uTop; uniform vec3 uLow; uniform vec3 uEarth; uniform vec3 uGlow; uniform vec3 uFrom; uniform float uSize; varying vec3 vDir;
      void main(){ vec3 d = normalize(vDir); vec3 c = d.y > 0.0 ? mix(uLow, uTop, pow(d.y, 0.5)) : mix(uLow, uEarth, min(1.0, -d.y * 4.0));
        gl_FragColor = vec4(c + uGlow * pow(max(dot(d, uFrom), 0.0), uSize) * 5.0, 1.0); }`,
  });
  const scene = new Scene(), ball = new Mesh(new SphereGeometry(5, 24, 16), mat);
  scene.add(ball);
  tool ??= new PMREMGenerator(renderer);
  t = tool.fromScene(scene, 0, 0.1, 20, { size: 64 }).texture;
  ball.geometry.dispose(); mat.dispose();
  made.set(key, t);
  return t;
}
