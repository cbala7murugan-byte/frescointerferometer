(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class Viewport {
    constructor(canvas) {
      this.canvas = canvas;
      this.width = 960;
      this.height = 600;
      this.dpr = 1;
      this.stageRect = { x: 40, y: 60, w: 880, h: 480 };
      this.aspect = Fresco.CONSTANTS.FIELD_W / Fresco.CONSTANTS.FIELD_H;
    }

    resize() {
      const parent = this.canvas.parentElement;
      const w = parent ? parent.clientWidth : global.innerWidth;
      const h = parent ? parent.clientHeight : global.innerHeight;
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.width = Math.max(320, w);
      this.height = Math.max(240, h);
      this.canvas.width = Math.round(this.width * this.dpr);
      this.canvas.height = Math.round(this.height * this.dpr);
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;

      // Compute centered fresco painting frame avoiding top HUD and bottom bar
      const padX = Math.max(28, this.width * 0.05);
      const padTop = 64;
      const padBottom = 56;
      const availW = Math.max(200, this.width - padX * 2);
      const availH = Math.max(150, this.height - padTop - padBottom);

      let fw = availW;
      let fh = fw / this.aspect;
      if (fh > availH) {
        fh = availH;
        fw = fh * this.aspect;
      }

      this.stageRect = {
        x: Math.round((this.width - fw) * 0.5),
        y: Math.round(padTop + (availH - fh) * 0.5),
        w: Math.round(fw),
        h: Math.round(fh)
      };
    }

    screenToNorm(sx, sy) {
      const r = this.stageRect;
      return {
        u: (sx - r.x) / r.w,
        v: (sy - r.y) / r.h,
        inside: sx >= r.x && sx <= r.x + r.w && sy >= r.y && sy <= r.y + r.h
      };
    }

    normToScreen(u, v) {
      const r = this.stageRect;
      return {
        x: r.x + u * r.w,
        y: r.y + v * r.h
      };
    }
  }

  Fresco.Viewport = Viewport;
})(window);
