/**
 * Reusable requestAnimationFrame-based game loop with clamped delta time,
 * pause/resume, and FPS tracking.
 */
export class GameLoop {
  constructor({ update, render, maxDt = 0.05 }) {
    this.update = update;
    this.render = render;
    this.maxDt = maxDt;

    this.rafId = null;
    this.running = false;
    this.paused = false;
    this.lastTime = 0;

    this.fps = 0;
    this._frameCount = 0;
    this._fpsTimer = 0;

    this._tick = this._tick.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this._tick);
  }

  pause() {
    if (!this.running || this.paused) return;
    this.paused = true;
  }

  resume() {
    if (!this.running || !this.paused) return;
    this.paused = false;
    this.lastTime = performance.now();
  }

  stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.running = false;
    this.paused = false;
    this.fps = 0;
    this._frameCount = 0;
    this._fpsTimer = 0;
  }

  _tick(now) {
    if (!this.running) return;

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0), this.maxDt);

    if (!this.paused) {
      this.update(dt);
    }

    this.render();

    this._frameCount += 1;
    this._fpsTimer += rawDt;
    if (this._fpsTimer >= 0.5) {
      this.fps = Math.round(this._frameCount / this._fpsTimer);
      this._frameCount = 0;
      this._fpsTimer = 0;
    }

    this.rafId = requestAnimationFrame(this._tick);
  }
}
