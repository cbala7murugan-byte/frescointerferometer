(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class GameEngine {
    constructor(updateFn, renderFn) {
      this.updateFn = updateFn;
      this.renderFn = renderFn;
      this.running = false;
      this.rafId = 0;
      this.lastTime = 0;
      this.elapsed = 0;
      this.fps = 60;
      this._boundTick = this._tick.bind(this);
    }

    start() {
      if (this.running) return;
      this.running = true;
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame(this._boundTick);
    }

    stop() {
      this.running = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    }

    _tick(now) {
      if (!this.running) return;
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(Math.max(rawDt, 0.001), Fresco.CONSTANTS.MAX_DT);
      this.elapsed += dt;
      if (rawDt > 0) {
        this.fps = this.fps * 0.9 + (1 / rawDt) * 0.1;
      }

      this.updateFn(dt, this.elapsed);
      this.renderFn(dt, this.elapsed);

      this.rafId = requestAnimationFrame(this._boundTick);
    }
  }

  Fresco.GameEngine = GameEngine;
})(window);
