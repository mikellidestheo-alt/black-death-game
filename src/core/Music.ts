export type Track = 'village-day' | 'flea-night' | 'the-pit';

/** Loop points sit inside the silence at each end of the files (seconds). */
const LOOP: Record<Track, [number, number]> = {
  'village-day': [0, 119.6],
  'flea-night': [0, 116.4],
  'the-pit': [2.25, 148.1],
};
const VOLUME = 0.32; // the tracks are mastered loud; this leaves room for sound effects
const FADE = 1.5;

/** One track at a time, looped without a gap and crossfaded. Starts only after a tap, as browsers require. */
export class Music {
  private ctx: AudioContext | null = null;
  private current: { track: Track; gain: GainNode; src: AudioBufferSourceNode } | null = null;
  private wanted: Track | null = null;
  private readonly buffers = new Map<Track, Promise<AudioBuffer>>();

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
    const ctx = this.ctx;
    if (!ctx || !this.on || this.current?.track === track) return;
    let pending = this.buffers.get(track);
    if (!pending) {
      pending = fetch(`./music/${track}.mp3`).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b));
      this.buffers.set(track, pending);
    }
    let buffer: AudioBuffer;
    try { buffer = await pending; } catch { this.buffers.delete(track); return; }
    if (this.wanted !== track || !this.on || (this.current as { track: Track } | null)?.track === track) return;
    this.stop();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(VOLUME, ctx.currentTime + FADE);
    gain.connect(ctx.destination);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    [src.loopStart, src.loopEnd] = LOOP[track];
    src.connect(gain);
    src.start(0, LOOP[track][0]);
    this.current = { track, gain, src };
    // An unpacked track fills about 50 MB, so only the one being played is kept. The download itself stays saved.
    for (const k of this.buffers.keys()) if (k !== track) this.buffers.delete(k);
  }

  private stop(): void {
    const c = this.current;
    if (!c || !this.ctx) return;
    const t = this.ctx.currentTime;
    c.gain.gain.cancelScheduledValues(t);
    c.gain.gain.setValueAtTime(c.gain.gain.value, t);
    c.gain.gain.linearRampToValueAtTime(0, t + FADE);
    c.src.stop(t + FADE + 0.05);
    this.current = null;
  }
}
