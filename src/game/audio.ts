// Tiny chip-style synth. No audio files, so nothing to load.

export type Sfx =
  | "coin" | "bar" | "gem" | "stab" | "swing" | "throw" | "hit" | "kill" | "backstab" | "hurt"
  | "boom" | "fuse" | "alert" | "open" | "clear" | "over" | "pickup" | "crate" | "clang" | "empty" | "bolt" | "click";

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

const BASS = [45, 0, 45, 0, 48, 0, 45, 0, 43, 0, 43, 0, 40, 0, 43, 0];
const LEAD = [69, 72, 76, 72, 69, 72, 77, 76, 67, 71, 74, 71, 64, 67, 71, 67];

class Synth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private step = 0;
  private nextAt = 0;
  muted = false;

  /** Browsers only allow sound after a user gesture, so this is called from one. */
  unlock() {
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext();
      } catch {
        return;
      }
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      let v = 0;
      for (let i = 0; i < d.length; i++) {
        if (i % 5 === 0) v = Math.random() * 2 - 1;
        d[i] = v;
      }
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, to = freq, delay = 0) {
    const c = this.ctx;
    if (!c || !this.master) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private hiss(dur: number, vol: number, cutoff: number, to = cutoff) {
    const c = this.ctx;
    if (!c || !this.master || !this.noise) return;
    const t = c.currentTime;
    const s = c.createBufferSource();
    const f = c.createBiquadFilter();
    const g = c.createGain();
    s.buffer = this.noise;
    f.type = "lowpass";
    f.frequency.setValueAtTime(cutoff, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(this.master);
    s.start(t, Math.random() * 0.4);
    s.stop(t + dur);
  }

  play(name: Sfx) {
    if (this.muted || !this.ctx) return;
    switch (name) {
      case "coin": this.tone(988, 0.06, "square", 0.12); this.tone(1319, 0.14, "square", 0.12, 1319, 0.06); break;
      case "bar": this.tone(784, 0.06, "square", 0.14); this.tone(1047, 0.06, "square", 0.14, 1047, 0.06); this.tone(1568, 0.18, "square", 0.14, 1568, 0.12); break;
      case "gem": [76, 80, 83, 88].forEach((n, i) => this.tone(midi(n), 0.16, "square", 0.14, midi(n), i * 0.07)); break;
      case "stab": this.hiss(0.07, 0.3, 5000, 1500); break;
      case "swing": this.hiss(0.16, 0.35, 1200, 5000); break;
      case "throw": this.tone(500, 0.1, "triangle", 0.25, 1100); break;
      case "hit": this.hiss(0.09, 0.4, 2500, 400); this.tone(190, 0.09, "square", 0.18, 90); break;
      case "kill": this.hiss(0.2, 0.4, 2000, 200); this.tone(320, 0.22, "square", 0.18, 60); break;
      case "backstab": this.hiss(0.1, 0.4, 6000, 800); this.tone(1200, 0.2, "sawtooth", 0.1, 200); break;
      case "hurt": this.tone(260, 0.28, "sawtooth", 0.28, 70); this.hiss(0.12, 0.3, 1500); break;
      case "boom": this.hiss(0.6, 0.9, 2400, 60); this.tone(120, 0.45, "triangle", 0.7, 30); break;
      case "fuse": this.tone(700, 0.05, "square", 0.07); break;
      case "alert": this.tone(660, 0.07, "square", 0.16); this.tone(990, 0.16, "square", 0.16, 990, 0.08); break;
      case "open": [60, 64, 67, 72].forEach((n, i) => this.tone(midi(n), 0.25, "triangle", 0.3, midi(n), i * 0.09)); break;
      case "clear": [72, 76, 79, 84, 79, 84].forEach((n, i) => this.tone(midi(n), 0.18, "square", 0.14, midi(n), i * 0.1)); break;
      case "over": [64, 60, 57, 52].forEach((n, i) => this.tone(midi(n), 0.32, "square", 0.16, midi(n), i * 0.2)); break;
      case "pickup": this.tone(520, 0.12, "triangle", 0.3, 1040); break;
      case "crate": this.hiss(0.18, 0.5, 1400, 300); break;
      case "clang": this.tone(1800, 0.12, "square", 0.1, 1500); this.tone(2400, 0.16, "triangle", 0.15); break;
      case "empty": this.tone(150, 0.08, "square", 0.12, 120); break;
      case "bolt": this.tone(900, 0.12, "sawtooth", 0.1, 300); break;
      case "click": this.tone(620, 0.05, "square", 0.1, 820); break;
    }
  }

  /** Called every frame while playing. The lead line only joins during a chase. */
  music(danger: boolean) {
    const c = this.ctx;
    if (!c || this.muted) return;
    if (this.nextAt < c.currentTime - 0.3) this.nextAt = c.currentTime;
    while (this.nextAt < c.currentTime + 0.05) {
      const i = this.step % 16;
      const at = Math.max(0, this.nextAt - c.currentTime);
      if (BASS[i]) this.tone(midi(BASS[i]), 0.2, "triangle", 0.2, midi(BASS[i]), at);
      if (danger) this.tone(midi(LEAD[i]), 0.09, "square", 0.035, midi(LEAD[i]), at);
      else if (i % 8 === 4) this.tone(midi(LEAD[(this.step >> 2) % 16]), 0.3, "triangle", 0.06, midi(LEAD[(this.step >> 2) % 16]), at);
      this.nextAt += danger ? 0.125 : 0.19;
      this.step++;
    }
  }
}

export const synth = new Synth();
