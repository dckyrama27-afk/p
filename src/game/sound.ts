class LibraryAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private musicEnabled = false;
  private musicInterval: number | null = null;
  private melodyStep = 0;

  private readonly MELODY_NOTES = [
    261.63, 329.63, 392.0, 493.88,
    349.23, 440.0, 523.25, 440.0,
    293.66, 349.23, 440.0, 523.25,
    392.0, 329.63, 293.66, 261.63,
  ];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext: typeof AudioContext}).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
  }

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  public setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    if (enabled) {
      this.startMusicLoop();
    } else {
      this.stopMusicLoop();
    }
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  private startMusicLoop() {
    if (typeof window === 'undefined' || this.musicInterval !== null) return;
    this.musicInterval = window.setInterval(() => {
      if (!this.musicEnabled) return;
      const freq = this.MELODY_NOTES[this.melodyStep % this.MELODY_NOTES.length];
      this.melodyStep += 1;
      this.playRawTone(freq, 0.34, 'triangle', 0.026, 0);
    }, 420);
  }

  private stopMusicLoop() {
    if (this.musicInterval !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  private playRawTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    endFreq?: number,
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    endFreq?: number,
  ) {
    if (!this.sfxEnabled) return;
    this.playRawTone(freq, duration, type, volume, delay, endFreq);
  }

  public playBookPickup() {
    this.playTone(340, 0.08, 'triangle', 0.08, 0, 520);
    this.playTone(540, 0.1, 'sine', 0.06, 0.06);
  }

  public playSaleChime() {
    this.playTone(587.33, 0.12, 'sine', 0.09, 0);
    this.playTone(880, 0.22, 'sine', 0.09, 0.09);
  }

  public playTidy() {
    this.playTone(420, 0.07, 'triangle', 0.07, 0);
    this.playTone(560, 0.07, 'triangle', 0.07, 0.06);
    this.playTone(700, 0.11, 'sine', 0.06, 0.12);
  }

  public playShush() {
    if (!this.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const duration = 0.22;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2600;
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.085, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();

    this.playTone(660, 0.12, 'sine', 0.05, 0.1);
  }

  public playCatchThief() {
    this.playTone(520, 0.09, 'square', 0.055, 0);
    this.playTone(780, 0.12, 'triangle', 0.08, 0.08);
    this.playTone(980, 0.18, 'sine', 0.08, 0.16);
  }

  public playAlertBad() {
    this.playTone(230, 0.18, 'sawtooth', 0.055, 0, 150);
    this.playTone(175, 0.22, 'triangle', 0.06, 0.12, 120);
  }

  public playShiftComplete() {
    this.playTone(523.25, 0.12, 'sine', 0.08, 0);
    this.playTone(659.25, 0.12, 'sine', 0.08, 0.1);
    this.playTone(783.99, 0.14, 'sine', 0.08, 0.2);
    this.playTone(1046.5, 0.32, 'sine', 0.09, 0.32);
  }
}

export const soundFX = new LibraryAudioEngine();
