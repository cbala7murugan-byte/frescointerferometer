(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class TransitionManager {
    constructor() {
      this.active = [];
      this.viewFlash = 0;
    }

    flashView() {
      this.viewFlash = 0.22;
    }

    update(dt) {
      if (this.viewFlash > 0) {
        this.viewFlash = Math.max(0, this.viewFlash - dt * 1.4);
      }
      for (let i = this.active.length - 1; i >= 0; i--) {
        const tr = this.active[i];
        tr.elapsed += dt;
        if (tr.elapsed >= tr.duration) {
          tr.onDone && tr.onDone();
          this.active.splice(i, 1);
        }
      }
    }

    drawOverlay(ctx, w, h, colorHex) {
      if (this.viewFlash <= 0.001) return;
      ctx.save();
      ctx.fillStyle = colorHex;
      ctx.globalAlpha = this.viewFlash * 0.22;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }
  }

  Fresco.TransitionManager = TransitionManager;
})(window);
