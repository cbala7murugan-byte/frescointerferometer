(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class BeamAnimator {
    constructor() {
      this.waveOffset = 0;
      this.scanProgress = 0;
    }

    update(dt) {
      this.waveOffset = (this.waveOffset + dt * 42) % 1000;
      this.scanProgress = (this.scanProgress + dt * 0.14) % 1;
    }

    drawCoherentBeam(ctx, x1, y1, x2, y2, colorHex, intensity = 1, wavelengthNm = 532) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy);
      if (len < 1) return;

      const angle = Math.atan2(dy, dx);
      ctx.save();
      ctx.translate(x1, y1);
      ctx.rotate(angle);

      // Outer atmospheric glow
      ctx.strokeStyle = colorHex;
      ctx.globalAlpha = 0.16 * intensity;
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len, 0);
      ctx.stroke();

      // Mid glow
      ctx.globalAlpha = 0.42 * intensity;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len, 0);
      ctx.stroke();

      // Bright core
      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = 0.85 * intensity;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len, 0);
      ctx.stroke();

      // Animated phase wave crest overlay
      const spatialPeriod = Math.max(12, wavelengthNm * 0.036);
      ctx.strokeStyle = colorHex;
      ctx.globalAlpha = 0.52 * intensity;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      const steps = Math.min(120, Math.floor(len / 3));
      for (let i = 0; i <= steps; i++) {
        const px = (i / steps) * len;
        const wy = Math.sin((px - this.waveOffset * 1.9) * (Math.PI * 2 / spatialPeriod)) * 4.5;
        if (i === 0) ctx.moveTo(px, wy);
        else ctx.lineTo(px, wy);
      }
      ctx.stroke();

      ctx.restore();
    }
  }

  Fresco.BeamAnimator = BeamAnimator;
})(window);
