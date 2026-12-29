/**
 * Procedural Web Audio synthesizer for Magma Rheostat.
 * Provides ambient volcanic drone music and crisp SFX with
 * separate Music and SFX enable/mute controls.
 */

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.musicEnabled = true;
    this.sfxEnabled = true;
    this.musicGain = null;
    this.sfxGain = null;
    this.musicOscs = [];
    this.musicRunning = false;
  }

  _ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.06 : 0;
      this.musicGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxEnabled ? 0.14 : 0;
      this.sfxGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMusicEnabled(enabled) {
    this.musicEnabled = Boolean(enabled);
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicEnabled ? 0.06 : 0, this.ctx.currentTime, 0.08);
    }
    if (this.musicEnabled && !this.musicRunning && this.ctx) {
      this.startMusic();
    }
  }

  setSfxEnabled(enabled) {
    this.sfxEnabled = Boolean(enabled);
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxEnabled ? 0.14 : 0, this.ctx.currentTime, 0.05);
    }
  }

  startMusic() {
    const ctx = this._ensureContext();
    if (!ctx || this.musicRunning) return;
    this.musicRunning = true;

    // Deep volcanic drone (low fifth + slow pulsing sub)
    const freqs = [55, 82.41];
    this.musicOscs = freqs.map((f, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      osc.type = idx === 0 ? "sawtooth" : "triangle";
      osc.frequency.value = f;
      filter.type = "lowpass";
      filter.frequency.value = idx === 0 ? 180 : 260;
      osc.connect(filter);
      filter.connect(this.musicGain);
      osc.start();
      return osc;
    });
  }

  _playTone(freq, duration, type = "square", slideTo = null) {
    if (!this.sfxEnabled) return;
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    env.gain.setValueAtTime(0.25, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration);
  }

  playValve() {
    this._playTone(220, 0.08, "square", 330);
  }

  playVent() {
    this._playTone(420, 0.22, "sawtooth", 110);
  }

  playHit() {
    this._playTone(150, 0.25, "sawtooth", 52);
  }

  playWin() {
    this._playTone(392, 0.14, "triangle");
    setTimeout(() => this._playTone(523.25, 0.16, "triangle"), 110);
    setTimeout(() => this._playTone(659.25, 0.28, "triangle"), 230);
  }
}
