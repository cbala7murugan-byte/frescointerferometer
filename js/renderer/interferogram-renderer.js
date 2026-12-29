(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class InterferogramRenderer {
    constructor(w, h) {
      this.w = w;
      this.h = h;
      this.offscreen = document.createElement('canvas');
      this.offscreen.width = w;
      this.offscreen.height = h;
      this.offCtx = this.offscreen.getContext('2d');
      this.imageData = this.offCtx.createImageData(w, h);
      this.pixels = new Uint32Array(this.imageData.data.buffer);

      // Phase map offscreen canvas
      this.phaseCanvas = document.createElement('canvas');
      this.phaseCanvas.width = w;
      this.phaseCanvas.height = h;
      this.phaseCtx = this.phaseCanvas.getContext('2d');
      this.phaseData = this.phaseCtx.createImageData(w, h);
      this.phasePixels = new Uint32Array(this.phaseData.data.buffer);
    }

    _packABGR(r, g, b, a = 255) {
      return ((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
    }

    updateBuffers(physics, state, elapsed) {
      const w = this.w;
      const h = this.h;
      const disp = physics.displacement;
      const spk = physics.speckle;
      const tBuf = physics.temp;

      const wl = state.wavelength;
      const k = (4 * Math.PI) / wl.nm;
      const phi = (state.phaseDeg * Math.PI) / 180;
      const tiltX = state.tiltX * Math.PI * 2;
      const tiltY = state.tiltY * Math.PI * 2;
      const vis = state.visibility;
      const spkAmt = state.speckleAmount;

      const lr = wl.rgb[0];
      const lg = wl.rgb[1];
      const lb = wl.rgb[2];

      const fPx = this.pixels;
      const pPx = this.phasePixels;
      const twoPi = Math.PI * 2;
      const shimmer = Math.sin(elapsed * 2.1) * 0.04;

      for (let y = 0; y < h; y++) {
        const v = y / (h - 1);
        const tiltRow = (v - 0.5) * tiltY;
        const row = y * w;
        for (let x = 0; x < w; x++) {
          const u = x / (w - 1);
          const i = row + x;

          const basePhase = k * disp[i] + phi + (u - 0.5) * tiltX + tiltRow + shimmer;
          const totalPhase = basePhase + spk[i] * spkAmt * 1.15;

          // Authentic two-beam interference intensity 0..1
          const intensity = 0.5 * (1 + vis * Math.cos(totalPhase));
          // Slight gamma punch makes dark/bright fringe crests razor crisp
          const curved = Math.pow(intensity, 0.88);
          const heatGlow = Math.min(1, tBuf[i] / 18);

          // Blend laser tint + warm luminance + tiny background ambient floor
          const r = Math.min(255, Math.round((16 + curved * (lr * 0.72 + 56)) + heatGlow * 28));
          const g = Math.min(255, Math.round((18 + curved * (lg * 0.72 + 56)) + heatGlow * 10));
          const b = Math.min(255, Math.round((22 + curved * (lb * 0.72 + 56))));
          fPx[i] = this._packABGR(r, g, b, 255);

          // Wrapped phase map (-pi..pi mapped to 0..1)
          let wrapped = (basePhase % twoPi) / twoPi;
          if (wrapped < 0) wrapped += 1;

          // Elegant deep-indigo → teal → parchment-gold → crimson cyclic phase ramp
          const s = wrapped * 4;
          let pr = 0;
          let pg = 0;
          let pb = 0;
          if (s < 1) {
            pr = 24 + s * 26;
            pg = 34 + s * 162;
            pb = 74 + s * 110;
          } else if (s < 2) {
            const f = s - 1;
            pr = 50 + f * 188;
            pg = 196 + f * 22;
            pb = 184 - f * 58;
          } else if (s < 3) {
            const f = s - 2;
            pr = 238 + f * 10;
            pg = 218 - f * 124;
            pb = 126 - f * 18;
          } else {
            const f = s - 3;
            pr = 248 - f * 224;
            pg = 94 - f * 60;
            pb = 108 - f * 34;
          }
          pPx[i] = this._packABGR(Math.round(pr), Math.round(pg), Math.round(pb), 255);
        }
      }

      this.offCtx.putImageData(this.imageData, 0, 0);
      this.phaseCtx.putImageData(this.phaseData, 0, 0);
    }

    drawFringeLayer(ctx, rect, alpha = 1) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.offscreen, rect.x, rect.y, rect.w, rect.h);
      ctx.restore();
    }

    drawPhaseLayer(ctx, rect) {
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.phaseCanvas, rect.x, rect.y, rect.w, rect.h);
      ctx.restore();
    }

    drawMiniFeed(miniCanvas, state) {
      if (!miniCanvas) return;
      const mctx = miniCanvas.getContext('2d');
      const mw = miniCanvas.width;
      const mh = miniCanvas.height;
      mctx.clearRect(0, 0, mw, mh);
      const src = state.view === Fresco.CONSTANTS.VIEWS.PHASE ? this.phaseCanvas : this.offscreen;
      mctx.drawImage(src, 0, 0, mw, mh);

      // Subtle crosshair reticle
      mctx.save();
      mctx.strokeStyle = 'rgba(240, 214, 147, 0.35)';
      mctx.lineWidth = 1;
      mctx.beginPath();
      mctx.moveTo(mw * 0.5, 0);
      mctx.lineTo(mw * 0.5, mh);
      mctx.moveTo(0, mh * 0.5);
      mctx.lineTo(mw, mh * 0.5);
      mctx.stroke();

      // Tiny phase indicator bar
      mctx.fillStyle = state.wavelength.hex;
      mctx.globalAlpha = 0.85;
      const px = (state.phaseDeg / 360) * mw;
      mctx.fillRect(px - 2, mh - 4, 4, 4);
      mctx.restore();
    }
  }

  Fresco.InterferogramRenderer = InterferogramRenderer;
})(window);
