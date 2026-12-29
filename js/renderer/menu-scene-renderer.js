(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  /**
   * Animated Renaissance Main Menu scene:
   * - Subtle mouse parallax over the grand dome painting (or procedural architectural fallback)
   * - Volumetric golden sunlight shafts descending from the dome oculus
   * - Animated flowing water channel ripples & shimmering caustics
   * - Swaying restoration scaffolding plumb-line & hanging lantern glow
   * - Drifting golden dust/pollen motes & subtle interferometric oculus rings
   */
  class MenuSceneRenderer {
    constructor(assets) {
      this.assets = assets;
      this.mx = 0;
      this.my = 0;
      this.targetMx = 0;
      this.targetMy = 0;

      this.motes = [];
      for (let i = 0; i < 62; i++) {
        this.motes.push({
          x: Math.random(),
          y: Math.random(),
          r: 0.9 + Math.random() * 2.5,
          vx: (Math.random() - 0.5) * 0.011,
          vy: 0.004 + Math.random() * 0.012,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.16 + Math.random() * 0.45
        });
      }

      this.ripples = [];
      for (let i = 0; i < 24; i++) {
        this.ripples.push({
          side: i % 2 === 0 ? -1 : 1,
          t: Math.random(),
          speed: 0.12 + Math.random() * 0.1,
          width: 0.25 + Math.random() * 0.35,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    setPointer(normX, normY) {
      this.targetMx = Fresco.Easing.clamp((normX - 0.5) * 2, -1, 1);
      this.targetMy = Fresco.Easing.clamp((normY - 0.5) * 2, -1, 1);
    }

    update(dt, reducedMotion) {
      const k = reducedMotion ? 0.04 : 0.07;
      this.mx = Fresco.Easing.lerp(this.mx, this.targetMx, k);
      this.my = Fresco.Easing.lerp(this.my, this.targetMy, k);

      const speedScale = reducedMotion ? 0.25 : 1;
      for (const m of this.motes) {
        m.x += m.vx * dt * speedScale;
        m.y += m.vy * dt * speedScale;
        m.phase += dt * 1.6 * speedScale;
        if (m.y > 1.04) {
          m.y = -0.03;
          m.x = Math.random();
        }
        if (m.x < -0.03) m.x = 1.03;
        if (m.x > 1.03) m.x = -0.03;
      }

      for (const rp of this.ripples) {
        rp.t = (rp.t + rp.speed * dt * speedScale) % 1;
      }
    }

    render(ctx, w, h, elapsed, reducedMotion) {
      const bg = this.assets.getImage('menuBg');
      const px = this.mx * (reducedMotion ? 4 : 14);
      const py = this.my * (reducedMotion ? 3 : 9);

      ctx.save();

      // 1. Background Renaissance Dome Painting with subtle parallax cover-fit
      if (bg && bg.complete && bg.naturalWidth > 0) {
        const overscan = 1.06;
        const imgAspect = bg.naturalWidth / bg.naturalHeight;
        const vpAspect = w / h;
        let dw;
        let dh;
        if (vpAspect > imgAspect) {
          dw = w * overscan;
          dh = dw / imgAspect;
        } else {
          dh = h * overscan;
          dw = dh * imgAspect;
        }
        const dx = (w - dw) * 0.5 - px;
        const dy = (h - dh) * 0.5 - py;
        ctx.drawImage(bg, dx, dy, dw, dh);
      } else {
        this._drawProceduralDomeHall(ctx, w, h, px, py);
      }

      // 2. Soft golden atmospheric warmth tint
      const atmos = ctx.createRadialGradient(w * 0.5 - px * 0.4, h * 0.16, 20, w * 0.5, h * 0.45, Math.max(w, h) * 0.78);
      atmos.addColorStop(0, 'rgba(255, 232, 174, 0.24)');
      atmos.addColorStop(0.38, 'rgba(204, 152, 74, 0.08)');
      atmos.addColorStop(1, 'rgba(10, 12, 16, 0.56)');
      ctx.fillStyle = atmos;
      ctx.fillRect(0, 0, w, h);

      // 3. Subtle interferometric concentric halo aligned with the painted dome oculus
      const ocX = w * 0.5 - px * 0.55;
      const ocY = h * 0.065 - py * 0.45;
      const pulse = reducedMotion ? 0 : Math.sin(elapsed * 1.1) * 0.06;
      ctx.save();
      ctx.strokeStyle = 'rgba(248, 224, 155, 0.30)';
      ctx.lineWidth = 1.25;
      for (let i = 1; i <= 4; i++) {
        const rx = (42 + i * 32) * (1 + pulse * (i % 2 === 0 ? 1 : -1));
        const ry = rx * 0.46;
        ctx.globalAlpha = 0.25 - i * 0.045;
        ctx.beginPath();
        ctx.ellipse(ocX, ocY, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // 4. Volumetric soft sunlight rays streaming diagonally from oculus
      this._drawSunbeams(ctx, w, h, ocX, ocY, elapsed, reducedMotion);

      // 5. Flowing water channel shimmer overlay along lower perspective channels
      this._drawWaterShimmer(ctx, w, h, px, py, elapsed);

      // 6. Subtle foreground column vignette framing left & right edges
      const leftVig = ctx.createLinearGradient(0, 0, w * 0.18, 0);
      leftVig.addColorStop(0, 'rgba(10, 9, 8, 0.55)');
      leftVig.addColorStop(1, 'rgba(10, 9, 8, 0)');
      ctx.fillStyle = leftVig;
      ctx.fillRect(0, 0, w * 0.18, h);

      const rightVig = ctx.createLinearGradient(w, 0, w * 0.82, 0);
      rightVig.addColorStop(0, 'rgba(10, 9, 8, 0.55)');
      rightVig.addColorStop(1, 'rgba(10, 9, 8, 0)');
      ctx.fillStyle = rightVig;
      ctx.fillRect(w * 0.82, 0, w * 0.18, h);

      // 7. Gentle swaying scaffold lantern sparks / sunlit dust motes
      for (const m of this.motes) {
        const twinkle = 0.55 + 0.45 * Math.sin(m.phase);
        const mx = m.x * w - px * (0.4 + m.r * 0.25);
        const my = m.y * h - py * 0.3;
        ctx.fillStyle = `rgba(255, 232, 168, ${(m.alpha * twinkle).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 8. Center legibility backdrop so title & buttons pop effortlessly
      const centerShade = ctx.createRadialGradient(w * 0.5, h * 0.52, 40, w * 0.5, h * 0.52, Math.min(w, h) * 0.55);
      centerShade.addColorStop(0, 'rgba(14, 13, 12, 0.46)');
      centerShade.addColorStop(0.65, 'rgba(12, 11, 10, 0.18)');
      centerShade.addColorStop(1, 'rgba(12, 11, 10, 0)');
      ctx.fillStyle = centerShade;
      ctx.fillRect(0, 0, w, h);

      ctx.restore();
    }

    _drawSunbeams(ctx, w, h, ocX, ocY, elapsed, reducedMotion) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const sway = reducedMotion ? 0 : Math.sin(elapsed * 0.35) * 28;
      const rays = [
        { spreadTop: 22, spreadBot: 170, shift: -240 + sway * 0.6, alpha: 0.13 },
        { spreadTop: 30, spreadBot: 210, shift: -70 + sway * 0.9, alpha: 0.16 },
        { spreadTop: 24, spreadBot: 185, shift: 110 + sway * 0.7, alpha: 0.14 },
        { spreadTop: 18, spreadBot: 150, shift: 270 + sway * 0.5, alpha: 0.10 }
      ];

      for (const ray of rays) {
        const shimmer = ray.alpha * (0.86 + 0.14 * Math.sin(elapsed * 0.8 + ray.shift * 0.02));
        const g = ctx.createLinearGradient(ocX, ocY, ocX + ray.shift, h * 0.95);
        g.addColorStop(0, `rgba(255, 236, 178, ${shimmer * 1.45})`);
        g.addColorStop(0.55, `rgba(235, 192, 108, ${shimmer * 0.65})`);
        g.addColorStop(1, 'rgba(235, 192, 108, 0)');

        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(ocX - ray.spreadTop, ocY - 20);
        ctx.lineTo(ocX + ray.spreadTop, ocY - 20);
        ctx.lineTo(ocX + ray.shift + ray.spreadBot, h);
        ctx.lineTo(ocX + ray.shift - ray.spreadBot, h);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    _drawWaterShimmer(ctx, w, h, px, py, elapsed) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const horizonY = h * 0.74 - py * 0.4;
      const bottomY = h * 1.01;

      for (const rp of this.ripples) {
        const t = rp.t;
        const y = horizonY + (bottomY - horizonY) * (t * t);
        // Tracks the painted symmetric marble channels fanning outward from ±0.16w to ±0.25w
        const sideOffset = (0.145 + t * 0.105) * w * rp.side;
        const cx = w * 0.5 + sideOffset - px * (0.45 + t * 0.45);
        const len = (10 + t * 34) * rp.width;
        const alpha = Math.sin(t * Math.PI) * 0.34;
        const wave = Math.sin(elapsed * 2.9 + rp.phase) * 2.2;

        ctx.strokeStyle = t > 0.38 ? `rgba(128, 240, 224, ${alpha})` : `rgba(255, 226, 158, ${alpha * 0.9})`;
        ctx.lineWidth = 1.1 + t * 1.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - len, y + wave);
        ctx.quadraticCurveTo(cx, y - wave, cx + len, y + wave * 0.55);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawProceduralDomeHall(ctx, w, h, px, py) {
      // Rich fallback architecture (dome, mosaic band, columns, scaffolding, water channels)
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#3a2d21');
      sky.addColorStop(0.32, '#281f18');
      sky.addColorStop(0.68, '#1a1a1c');
      sky.addColorStop(1, '#10191c');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Dome arch & oculus
      const cx = w * 0.5 - px * 0.5;
      const domeR = Math.min(w, h) * 0.58;
      ctx.fillStyle = '#473626';
      ctx.beginPath();
      ctx.arc(cx, h * 0.54, domeR, Math.PI, 0);
      ctx.fill();

      // Glowing oculus
      ctx.fillStyle = '#ffe9b2';
      ctx.beginPath();
      ctx.ellipse(cx, h * 0.14 - py * 0.4, 58, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      // Flowing water channels
      const drawChannel = (side) => {
        ctx.fillStyle = '#1b5059';
        ctx.beginPath();
        ctx.moveTo(cx + side * 46, h * 0.68);
        ctx.lineTo(cx + side * 95, h * 0.68);
        ctx.lineTo(cx + side * w * 0.44, h);
        ctx.lineTo(cx + side * w * 0.16, h);
        ctx.closePath();
        ctx.fill();
      };
      drawChannel(-1);
      drawChannel(1);

      // Decorative columns
      const colXs = [w * 0.12 - px, w * 0.25 - px * 0.7, w * 0.75 - px * 0.7, w * 0.88 - px];
      for (const x of colXs) {
        ctx.fillStyle = '#6c5a44';
        ctx.fillRect(x - 24, h * 0.24, 48, h * 0.76);
        ctx.fillStyle = 'rgba(255, 228, 178, 0.14)';
        ctx.fillRect(x - 16, h * 0.24, 10, h * 0.76);
      }

      // Wooden scaffolding beams
      ctx.strokeStyle = '#563922';
      ctx.lineWidth = 6;
      const sxL = w * 0.06 - px * 1.1;
      const sxR = w * 0.94 - px * 1.1;
      for (const sx of [sxL, sxR]) {
        ctx.beginPath();
        ctx.moveTo(sx, h * 0.18);
        ctx.lineTo(sx, h * 0.92);
        ctx.moveTo(sx + (sx < w * 0.5 ? 64 : -64), h * 0.18);
        ctx.lineTo(sx + (sx < w * 0.5 ? 64 : -64), h * 0.92);
        ctx.moveTo(sx, h * 0.42);
        ctx.lineTo(sx + (sx < w * 0.5 ? 64 : -64), h * 0.42);
        ctx.moveTo(sx, h * 0.66);
        ctx.lineTo(sx + (sx < w * 0.5 ? 64 : -64), h * 0.66);
        ctx.stroke();
      }
    }
  }

  Fresco.MenuSceneRenderer = MenuSceneRenderer;
})(window);
