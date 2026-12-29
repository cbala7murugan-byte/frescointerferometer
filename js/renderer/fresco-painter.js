(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class FrescoPainter {
    constructor(assets) {
      this.assets = assets;
    }

    drawFrame(ctx, rect) {
      ctx.save();
      // Soft drop shadow behind mounted fresco wall panel
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = 32;
      ctx.shadowOffsetY = 12;
      ctx.fillStyle = '#181410';
      ctx.fillRect(rect.x - 10, rect.y - 10, rect.w + 20, rect.h + 20);
      ctx.shadowColor = 'transparent';

      // Ornate thin brass conservation mounting border
      const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.w, rect.y + rect.h);
      grad.addColorStop(0, '#f0d693');
      grad.addColorStop(0.5, '#9d7a36');
      grad.addColorStop(1, '#e8c980');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2;
      ctx.strokeRect(rect.x - 4, rect.y - 4, rect.w + 8, rect.h + 8);

      // Subtle corner registration brackets
      const cLen = 14;
      ctx.strokeStyle = 'rgba(240, 214, 147, 0.75)';
      ctx.lineWidth = 2.2;
      const corners = [
        [rect.x - 10, rect.y - 10, 1, 1],
        [rect.x + rect.w + 10, rect.y - 10, -1, 1],
        [rect.x - 10, rect.y + rect.h + 10, 1, -1],
        [rect.x + rect.w + 10, rect.y + rect.h + 10, -1, -1]
      ];
      for (const [cx, cy, sx, sy] of corners) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + sy * cLen);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + sx * cLen, cy);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawFresco(ctx, rect, specimen) {
      const img = this.assets.getImage(specimen.imageKey);
      ctx.save();
      ctx.beginPath();
      ctx.rect(rect.x, rect.y, rect.w, rect.h);
      ctx.clip();

      if (img && img.complete && img.naturalWidth > 0) {
        // Cover-fit image cleanly inside fresco stage rect
        const imgAspect = img.naturalWidth / img.naturalHeight;
        const rectAspect = rect.w / rect.h;
        let dw = rect.w;
        let dh = rect.h;
        let dx = rect.x;
        let dy = rect.y;
        if (imgAspect > rectAspect) {
          dw = rect.h * imgAspect;
          dx = rect.x - (dw - rect.w) * 0.5;
        } else {
          dh = rect.w / imgAspect;
          dy = rect.y - (dh - rect.h) * 0.5;
        }
        ctx.drawImage(img, dx, dy, dw, dh);
      } else {
        // Graceful procedural plaster fallback
        const p = specimen.palette;
        const g = ctx.createRadialGradient(
          rect.x + rect.w * 0.5,
          rect.y + rect.h * 0.5,
          rect.w * 0.08,
          rect.x + rect.w * 0.5,
          rect.y + rect.h * 0.5,
          rect.w * 0.65
        );
        g.addColorStop(0, p.gold);
        g.addColorStop(0.5, p.base);
        g.addColorStop(1, p.secondary);
        ctx.fillStyle = g;
        ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
      }

      // Very subtle museum vignette for depth
      const vig = ctx.createRadialGradient(
        rect.x + rect.w * 0.5,
        rect.y + rect.h * 0.5,
        rect.w * 0.34,
        rect.x + rect.w * 0.5,
        rect.y + rect.h * 0.5,
        rect.w * 0.72
      );
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(12,10,8,0.28)');
      ctx.fillStyle = vig;
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

      ctx.restore();
    }
  }

  Fresco.FrescoPainter = FrescoPainter;
})(window);
