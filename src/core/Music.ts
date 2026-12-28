export type Track = 'village-day' | 'flea-night' | 'the-pit' | 'sickroom';

/** How to play a file. Loop points sit inside the silence at each end (seconds). */
interface Sheet { file: string; loop: [number, number]; rate?: number; cut?: number; drone?: number }
const SHEETS: Record<Track, Sheet> = {
  'village-day': { file: 'village-day', loop: [0, 119.6] },
  'flea-night': { file: 'flea-night', loop: [0, 116.4] },
  'the-pit': { file: 'the-pit', loop: [2.25, 148.1] },
  // Theo's vielle elegy again, slower, three notes lower and muffled, over a low held note. Its home note, D, sinks to B.
  sickroom: { file: 'the-pit', loop: [2.25, 148.1], rate: 0.84, cut: 1000, drone: 73.42 * 0.84 },
};
const VOLUME = 0.32; // the tracks are mastered loud; this leaves room for sound effects
const FADE = 1.5;

/** One track at a time, looped without a gap and crossfaded. Starts only after a tap, as browsers require. */
export class Music {
  private ctx: AudioContext | null = null;
  private current: { track: Track; gain: GainNode; nodes: AudioScheduledSourceNode[] } | null = null;
  private wanted: Track | null = null;
  private readonly buffers = new Map<string, Promise<AudioBuffer>>();

  constructor(private on: boolean) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) void this.ctx?.suspend();
      else if (this.on) void this.ctx?.resume();
    });
  }

  /** Call from a tap or key press. */
  unlock(): void {
    if (!this.ctx) this.ctx = new AudioContext();
    if (this.on) void this.ctx.resume();
    if (this.wanted) void this.play(this.wanted);
  }

  setOn(on: boolean): void {
    this.on = on;
    if (!on) this.stop();
    else if (this.ctx) { void this.ctx.resume(); if (this.wanted) void this.play(this.wanted); }
  }

  async play(track: Track): Promise<void> {
    this.wanted = track;
    const ctx = this.ctx, sheet = SHEETS[track];
    if (!ctx || !this.on || this.current?.track === track) return;
    let pending = this.buffers.get(sheet.file);
    if (!pending) {
      pending = fetch(`./music/${sheet.file}.mp3`).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b));
      this.buffers.set(sheet.file, pending);
    }
    let buffer: AudioBuffer;
    try { buffer = await pending; } catch { this.buffers.delete(sheet.file); return; }
    if (this.wanted !== track || !this.on || (this.current as { track: Track } | null)?.track === track) return;
    this.stop();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(VOLUME, ctx.currentTime + FADE);
    gain.connect(ctx.destination);
    this.current = { track, gain, nodes: score(ctx, buffer, sheet, gain) };
    // An unpacked track fills about 50 MB, so only the one being played is kept. The download itself stays saved.
    for (const k of this.buffers.keys()) if (k !== sheet.file) this.buffers.delete(k);
  }

  /** Fades to silence until something else is asked for. */
  hush(): void { this.wanted = null; this.stop(); }

  private stop(): void {
    const c = this.current;
    if (!c || !this.ctx) return;
    const t = this.ctx.currentTime;
    c.gain.gain.cancelScheduledValues(t);
    c.gain.gain.setValueAtTime(c.gain.gain.value, t);
    c.gain.gain.linearRampToValueAtTime(0, t + FADE);
    for (const n of c.nodes) n.stop(t + FADE + 0.05);
    this.current = null;
  }
}

/** Builds and starts everything one track needs. Also used by the sound check, which has no speakers. */
export function score(ctx: BaseAudioContext, buffer: AudioBuffer, sheet: Sheet, out: AudioNode): AudioScheduledSourceNode[] {
  const src = ctx.createBufferSource(), nodes: AudioScheduledSourceNode[] = [src];
  src.buffer = buffer; src.loop = true; src.playbackRate.value = sheet.rate ?? 1;
  [src.loopStart, src.loopEnd] = sheet.loop;
  if (sheet.cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = sheet.cut; f.Q.value = 0.4; src.connect(f); f.connect(out); } else src.connect(out);
  if (sheet.drone) {
    // Low note, its octave and its fifth, slightly out of tune with each other, breathing slowly in and out.
    const bed = ctx.createGain(), swell = ctx.createOscillator(), depth = ctx.createGain();
    bed.gain.value = 0.45; swell.frequency.value = 0.07; depth.gain.value = 0.2; swell.connect(depth); depth.connect(bed.gain); bed.connect(out); nodes.push(swell);
    for (const [m, v, type] of [[1, 0.2, 'sine'], [2, 0.1, 'triangle'], [2.008, 0.08, 'triangle'], [3, 0.035, 'sine']] as const) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = sheet.drone * m; g.gain.value = v; o.connect(g); g.connect(bed); nodes.push(o);
    }
    for (const n of nodes.slice(1)) n.start();
  }
  src.start(0, sheet.loop[0]);
  return nodes;
}
export const sheetFor = (t: Track): Sheet => SHEETS[t];
