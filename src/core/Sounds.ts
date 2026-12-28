import LOOPS from './loops.json';

export type Sound = 'cough-bad' | 'owl' | 'hop' | 'land' | 'cough' | 'sneeze' | 'squelch' | 'bell' | 'rat' | 'chicken' | 'fire' | 'wind' | 'spade' | 'scratch' | 'knock' | 'coin' | 'tap' | 'right' | 'wrong' | 'candle' | 'rain' | 'reap' | 'dog' | 'splash' | 'page' | 'thud';
/** The background sounds. */
export type Bed = keyof typeof LOOPS;

/** Sounds that have a file in public/sounds/, and how loud each one is. The rest are made below from noise and simple tones. */
const FILES: Partial<Record<Sound, number>> = { cough: 0.8, 'cough-bad': 0.75, sneeze: 0.75, chicken: 0.6, dog: 0.55, rat: 0.4, bell: 0.7, spade: 0.6, knock: 0.85, coin: 0.5, reap: 0.55, owl: 0.3 };
const LOUD: Record<Bed, number> = { ship: 0.55, village: 0.42, fire: 0.42, hill: 0.55, night: 0.35, rain: 0.8 };

/** Every sound effect in the game. If a file cannot be loaded, the made version of that sound plays instead. */
export class Sounds {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private bed: { name: Bed; gain: GainNode; src: AudioBufferSourceNode } | null = null;
  private wantBed: Bed | null = null;
  private readonly files = new Map<string, Promise<AudioBuffer | null>>();
  private readonly ready = new Map<string, AudioBuffer>();
  private timer = 0;
  constructor(private on: boolean) {
    document.addEventListener('visibilitychange', () => { if (document.hidden) void this.ctx?.suspend(); else void this.ctx?.resume(); });
  }

  private file(name: string): Promise<AudioBuffer | null> {
    let f = this.files.get(name);
    if (!f) {
      f = fetch(`./sounds/${name}.mp3`).then((r) => { if (!r.ok) throw new Error(name); return r.arrayBuffer(); }).then((b) => this.ctx!.decodeAudioData(b)).then((b) => { this.ready.set(name, b); return b; }).catch(() => null);
      this.files.set(name, f);
    }
    return f;
  }

  /** Call from a tap or key press. */
  unlock(): void {
    if (this.ctx) return;
    this.ctx = new AudioContext();
    this.out = this.ctx.createGain(); this.out.gain.value = 0.5;
    const comp = this.ctx.createDynamicsCompressor(); this.out.connect(comp); comp.connect(this.ctx.destination);
    const n = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.noise = n;
    for (const s of Object.keys(FILES)) void this.file(s);
    if (this.wantBed) this.startBed(this.wantBed);
  }
  setOn(on: boolean): void { this.on = on; const b = this.wantBed; if (!on) this.stopBed(); else if (b) this.startBed(b); }

  private tone(f0: number, f1: number, t: number, len: number, vol: number, type: OscillatorType = 'sine'): void {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain(), at = c.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + len);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + Math.min(0.012, len / 4)); g.gain.exponentialRampToValueAtTime(0.0008, at + len);
    o.connect(g); g.connect(this.out!); o.start(at); o.stop(at + len + 0.02);
  }
  private hiss(f0: number, f1: number, t: number, len: number, vol: number, q = 1, type: BiquadFilterType = 'bandpass', attack = 0.01): void {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), at = c.currentTime + t;
    s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), at + len);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(0.0008, at + len);
    s.connect(f); f.connect(g); g.connect(this.out!); s.start(at, Math.random()); s.stop(at + len + 0.02);
  }

  /** `vol` is for sounds that come from further away. */
  play(s: Sound, vol = 1): void {
    if (!this.on || !this.ctx || !this.out) return;
    const r = 0.94 + Math.random() * 0.12, rec = this.ready.get(s);
    if (rec) {
      const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
      src.buffer = rec; src.playbackRate.value = s === 'bell' ? 1 : r; g.gain.value = (FILES[s] ?? 0.6) * vol;
      src.connect(g); g.connect(this.out); src.start(); return;
    }
    switch (s) {
      case 'hop': this.tone(180 * r, 620 * r, 0, 0.2, 0.35, 'triangle'); this.hiss(900, 2600, 0, 0.12, 0.12); break;
      case 'land': this.tone(150 * r, 60, 0, 0.12, 0.45); this.hiss(500, 200, 0, 0.08, 0.2); break;
      case 'cough': case 'cough-bad': for (const t of [0, 0.3, 0.52]) { this.hiss(620 * r, 330, t, 0.2, 0.7, 1.6); this.tone(190 * r, 95, t, 0.15, 0.3, 'sawtooth'); } break;
      case 'sneeze': this.hiss(1400, 2600, 0, 0.35, 0.12, 2, 'bandpass', 0.25); this.hiss(3200, 900, 0.4, 0.4, 0.7, 0.8); this.tone(420, 160, 0.4, 0.2, 0.2, 'sawtooth'); break;
      case 'squelch': this.hiss(300, 1500, 0, 0.16, 0.5, 6); this.hiss(1300, 260, 0.13, 0.22, 0.55, 7); this.tone(120, 320, 0.05, 0.14, 0.2); break;
      case 'bell': for (const [m, v] of [[1, 0.4], [2.02, 0.22], [2.74, 0.16], [4.1, 0.08], [5.4, 0.05]] as const) this.tone(262 * m, 261 * m, 0, 2.6 / Math.sqrt(m), v); break;
      case 'rat': for (const t of [0, 0.09, 0.2]) this.tone(2700 * r, 3500 * r, t, 0.06, 0.14, 'triangle'); break;
      case 'chicken': for (const t of [0, 0.16, 0.3]) this.tone(520 * r, 760 * r, t, 0.09, 0.22, 'sawtooth'); this.tone(560, 1050, 0.46, 0.3, 0.26, 'sawtooth'); break;
      case 'dog': for (const t of [0, 0.24]) { this.tone(420 * r, 180, t, 0.13, 0.4, 'sawtooth'); this.hiss(900, 400, t, 0.1, 0.25); } break;
      case 'spade': this.hiss(2300, 700, 0, 0.16, 0.42, 1.2); this.tone(140, 60, 0.03, 0.12, 0.35); this.hiss(700, 300, 0.32, 0.22, 0.24); break;
      case 'scratch': for (let i = 0; i < 4; i++) this.hiss(2800 * r, 1700, i * 0.1, 0.075, 0.3, 2.2); break;
      case 'knock': for (const t of [0, 0.22, 0.44]) { this.tone(210, 90, t, 0.1, 0.7); this.hiss(900, 300, t, 0.05, 0.4); } break;
      case 'coin': for (const t of [0, 0.08, 0.19]) { this.tone(2900 * r, 2850 * r, t, 0.25, 0.14); this.tone(4300 * r, 4250, t, 0.2, 0.08); } break;
      case 'tap': this.tone(520, 380, 0, 0.05, 0.16, 'triangle'); break;
      case 'page': this.hiss(1800, 4200, 0, 0.18, 0.16, 0.8, 'bandpass', 0.06); break;
      case 'right': this.tone(392, 392, 0, 0.2, 0.2, 'triangle'); this.tone(523, 523, 0.11, 0.2, 0.2, 'triangle'); this.tone(659, 659, 0.22, 0.4, 0.2, 'triangle'); break;
      case 'wrong': this.tone(230, 196, 0, 0.22, 0.24, 'triangle'); this.tone(185, 155, 0.17, 0.3, 0.22, 'triangle'); break;
      case 'candle': this.hiss(2600, 500, 0, 0.5, 0.26, 0.8); break;
      case 'reap': this.hiss(1500, 5200, 0, 0.2, 0.4, 1.4, 'bandpass', 0.05); this.hiss(3000, 1200, 0.16, 0.24, 0.2); break;
      case 'splash': this.hiss(800, 2200, 0, 0.3, 0.24, 1.5); break;
      case 'thud': this.tone(90, 42, 0, 0.35, 0.6); this.hiss(300, 120, 0, 0.18, 0.3); break;
      default: break;
    }
  }

  /** A quiet background. Null stops it. Also ends anything started by `often`, and at night an owl calls now and then. */
  loop(name: Bed | null): void {
    this.wantBed = name;
    this.often(name === 'night' ? 'owl' : null, 16, 34);
    if (this.bed?.name === name) return;
    this.stopBed();
    if (name) this.startBed(name);
  }
  private startBed(name: Bed): void {
    if (!this.ctx || !this.on || this.bed?.name === name) return;
    void this.file(name).then((buf) => {
      const c = this.ctx!, made = buf ?? this.noise;
      if (!made || !this.on || this.wantBed !== name || this.bed?.name === name) return;
      this.stopBed();
      const src = c.createBufferSource(), g = c.createGain();
      src.buffer = made; src.loop = true;
      if (buf) { src.loopStart = 0.1; src.loopEnd = 0.1 + LOOPS[name]; src.connect(g); }
      else { const f = c.createBiquadFilter(); f.type = name === 'rain' ? 'highpass' : 'lowpass'; f.frequency.value = name === 'rain' ? 1400 : 420; src.connect(f); f.connect(g); }
      g.gain.setValueAtTime(0, c.currentTime); g.gain.linearRampToValueAtTime(buf ? LOUD[name] : 0.1, c.currentTime + 1.5);
      g.connect(this.out!); src.start();
      this.bed = { name, gain: g, src };
    });
  }
  /** Repeats a sound every so often, `min` to `max` seconds apart, until told null or the background changes. */
  often(s: Sound | null, min = 6, max = 10, vol = 1): void {
    clearTimeout(this.timer);
    if (!s) return;
    const next = (): void => { this.timer = window.setTimeout(() => { if (!document.hidden) this.play(s, vol); next(); }, (min + Math.random() * (max - min)) * 1000); };
    next();
  }
  private stopBed(): void {
    const b = this.bed, c = this.ctx;
    this.bed = null;
    if (!b || !c) return;
    b.gain.gain.cancelScheduledValues(c.currentTime); b.gain.gain.setValueAtTime(b.gain.gain.value, c.currentTime); b.gain.gain.linearRampToValueAtTime(0, c.currentTime + 0.8); b.src.stop(c.currentTime + 0.9);
  }
}
