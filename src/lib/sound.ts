/**
 * Counterplay sound engine — every sound is synthesized in Web Audio.
 * No asset downloads, no licensing, instant load.
 */

export type SoundName =
  | "select"
  | "move"
  | "capture"
  | "castle"
  | "promote"
  | "check"
  | "illegal"
  | "start"
  | "win"
  | "lose"
  | "draw"
  | "tick";

interface ToneOpts {
  type?: OscillatorType;
  at?: number; // seconds from now
  dur?: number;
  vol?: number;
  glideTo?: number; // pitch glide target
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private muted = false;

  constructor() {
    if (typeof window !== "undefined") {
      try {
        this.muted = localStorage.getItem("cp:muted") === "1";
      } catch {
        // storage unavailable
      }
    }
  }

  get isMuted(): boolean {
    return this.muted;
  }

  toggleMuted(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem("cp:muted", this.muted ? "1" : "0");
    } catch {
      // storage unavailable
    }
    return this.muted;
  }

  private ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC = window.AudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    return this.ctx;
  }

  private tone(freq: number, opts: ToneOpts = {}): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const { type = "sine", at = 0, dur = 0.12, vol = 0.4, glideTo } = opts;
    const t0 = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private thud(freq: number, at = 0, dur = 0.1, vol = 0.5): void {
    // pitched knock with a fast pitch drop — the "wood on wood" body
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.4), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private noise(dur: number, at = 0, vol = 0.25, filterFreq = 1000): void {
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const t0 = ctx.currentTime + at;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  play(name: SoundName): void {
    if (this.muted) return;
    if (!this.ensure()) return;
    switch (name) {
      case "select":
        this.tone(760, { type: "triangle", dur: 0.05, vol: 0.1 });
        break;
      case "tick":
        this.tone(520, { type: "triangle", dur: 0.04, vol: 0.07 });
        break;
      case "move":
        this.thud(180, 0, 0.1, 0.5);
        this.noise(0.05, 0, 0.16, 1400);
        break;
      case "capture":
        this.thud(120, 0, 0.14, 0.65);
        this.noise(0.09, 0, 0.3, 700);
        this.tone(320, { type: "triangle", dur: 0.07, vol: 0.12 });
        break;
      case "castle":
        this.thud(190, 0, 0.09, 0.4);
        this.thud(150, 0.11, 0.1, 0.45);
        break;
      case "promote":
        this.tone(523, { type: "triangle", at: 0, dur: 0.1, vol: 0.2 });
        this.tone(659, { type: "triangle", at: 0.08, dur: 0.1, vol: 0.2 });
        this.tone(784, { type: "triangle", at: 0.16, dur: 0.12, vol: 0.2 });
        this.tone(1047, { type: "triangle", at: 0.24, dur: 0.25, vol: 0.22 });
        break;
      case "check":
        this.tone(660, { type: "triangle", dur: 0.1, vol: 0.24 });
        this.tone(988, { type: "triangle", at: 0.09, dur: 0.16, vol: 0.2 });
        break;
      case "illegal":
        this.tone(130, { type: "square", dur: 0.07, vol: 0.08 });
        break;
      case "start":
        this.tone(392, { type: "triangle", dur: 0.12, vol: 0.2 });
        this.tone(587, { type: "triangle", at: 0.11, dur: 0.18, vol: 0.2 });
        break;
      case "win":
        this.tone(523, { type: "triangle", at: 0, dur: 0.14, vol: 0.24 });
        this.tone(659, { type: "triangle", at: 0.13, dur: 0.14, vol: 0.24 });
        this.tone(784, { type: "triangle", at: 0.26, dur: 0.14, vol: 0.24 });
        this.tone(1047, { type: "triangle", at: 0.39, dur: 0.5, vol: 0.26 });
        this.tone(1319, { type: "sine", at: 0.52, dur: 0.45, vol: 0.14 });
        this.noise(0.5, 0.39, 0.05, 6000);
        break;
      case "lose":
        this.tone(392, { type: "sine", at: 0, dur: 0.22, vol: 0.22 });
        this.tone(311, { type: "sine", at: 0.2, dur: 0.24, vol: 0.22 });
        this.tone(262, { type: "sine", at: 0.42, dur: 0.5, vol: 0.22, glideTo: 240 });
        break;
      case "draw":
        this.tone(440, { type: "triangle", dur: 0.14, vol: 0.18 });
        this.tone(440, { type: "triangle", at: 0.18, dur: 0.2, vol: 0.16 });
        break;
    }
  }

  /** Route a chess.js SAN string + flags to the right sound. */
  playForMove(san: string, opts: { captured?: boolean; promotion?: boolean }): void {
    if (san.startsWith("O-O")) this.play("castle");
    else if (opts.promotion) this.play("promote");
    else if (opts.captured) this.play("capture");
    else this.play("move");
    if (san.includes("+")) this.play("check");
  }
}

export const sounds = new SoundEngine();
