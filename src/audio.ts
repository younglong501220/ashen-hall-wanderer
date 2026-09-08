// Retro 8-bit Web Audio Synthesizer for Conan: Hall of Volta

class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled: boolean = true;

  public init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private playTone(freq: number, type: OscillatorType, duration: number, slideFreq: number | null = null, volume: number = 0.12) {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;

    try {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const t = this.ctx.currentTime;

      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);

      if (slideFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(10, slideFreq), t + duration);
      }

      gain.gain.setValueAtTime(volume, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(t);
      osc.stop(t + duration);
    } catch {
      // Audio might fail if context is locked or destroyed
    }
  }

  public jump() {
    this.playTone(180, 'square', 0.13, 360, 0.14);
  }

  public throw() {
    this.playTone(450, 'sawtooth', 0.11, 140, 0.12);
  }

  public hit() {
    this.playTone(110, 'triangle', 0.16, 40, 0.18);
  }

  public keyPickup() {
    this.playTone(400, 'square', 0.08, null, 0.14);
    setTimeout(() => this.playTone(600, 'square', 0.1, null, 0.14), 80);
    setTimeout(() => this.playTone(850, 'square', 0.16, null, 0.16), 160);
  }

  public fireball() {
    this.playTone(520, 'sine', 0.15, 200, 0.15);
  }

  public death() {
    this.playTone(260, 'sawtooth', 0.45, 45, 0.22);
  }

  public win() {
    this.playTone(320, 'square', 0.1, null, 0.15);
    setTimeout(() => this.playTone(420, 'square', 0.1, null, 0.15), 110);
    setTimeout(() => this.playTone(530, 'square', 0.1, null, 0.15), 220);
    setTimeout(() => this.playTone(700, 'square', 0.35, null, 0.18), 330);
  }

  public bossHit() {
    this.playTone(160, 'triangle', 0.22, 60, 0.2);
    setTimeout(() => this.playTone(280, 'sawtooth', 0.12, 100, 0.15), 60);
  }
}

export const sfx = new SoundEngine();
