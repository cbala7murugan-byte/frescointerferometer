(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class ParticleSystem {
    constructor() {
      this.dust = [];
      this.ripples = [];
      this.sparks = [];
      this._initDust(44);
    }

    _initDust(count) {
      for (let i = 0; i < count; i++) {
        this.dust.push({
          x: Math.random(),
          y: Math.random(),
          r: 0.7 + Math.random() * 1.9,
          vx: (Math.random() - 0.5) * 0.012,
          vy: -0.005 - Math.random() * 0.01,
          alpha: 0.14 + Math.random() * 0.32,
          twinklePhase: Math.random() * Math.PI * 2
        });
      }
    }

    spawnRipple(u, v, color = '#5ce1c6', maxRadius = 0.22) {
      this.ripples.push({
        u,
        v,
        r: 0.01,
        maxRadius,
        life: 0,
        duration: 0.95,
        color
      });
    }

    spawnPinBurst(u, v, color = '#f0d693') {
      for (let i = 0; i < 12; i++) {
        const ang = (Math.PI * 2 * i) / 12 + Math.random() * 0.25;
        const spd = 0.03 + Math.random() * 0.05;
        this.sparks.push({
          u,
          v,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0,
          duration: 0.45 + Math.random() * 0.25,
          color
        });
      }
    }

    update(dt) {
      for (const d of this.dust) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.twinklePhase += dt * 1.8;
        if (d.y < -0.02) {
          d.y = 1.02;
          d.x = Math.random();
        }
        if (d.x < -0.02) d.x = 1.02;
        if (d.x > 1.02) d.x = -0.02;
      }

      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const r = this.ripples[i];
        r.life += dt;
        const t = r.life / r.duration;
        if (t >= 1) {
          this.ripples.splice(i, 1);
        } else {
          r.r = r.maxRadius * Fresco.Easing.easeOutCubic(t);
        }
      }

      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.life += dt;
        if (s.life >= s.duration) {
          this.sparks.splice(i, 1);
        } else {
          s.u += s.vx * dt;
          s.v += s.vy * dt;
          s.vx *= 0.94;
          s.vy *= 0.94;
        }
      }
    }

    drawAmbientDust(ctx, w, h, accentHex) {
      ctx.save();
      for (const d of this.dust) {
        const a = d.alpha * (0.65 + 0.35 * Math.sin(d.twinklePhase));
        ctx.fillStyle = `rgba(240, 214, 147, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(d.x * w, d.y * h, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle ambient laser sweep aura along top edge
      const grad = ctx.createLinearGradient(0, 0, w, 0);
      grad.addColorStop(0, 'transparent');
      grad.addColorStop(0.5, `${accentHex}22`);
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, 3);
      ctx.restore();
    }

    drawStageEffects(ctx, rect) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(rect.x, rect.y, rect.w, rect.h);
      ctx.clip();

      for (const r of this.ripples) {
        const t = r.life / r.duration;
        const alpha = (1 - t) * 0.85;
        const cx = rect.x + r.u * rect.w;
        const cy = rect.y + r.v * rect.h;
        const rad = r.r * rect.w;
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 2.4 * (1 - t * 0.6);
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = alpha * 0.45;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, rad * 0.68, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (const s of this.sparks) {
        const t = s.life / s.duration;
        ctx.globalAlpha = 1 - t;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(rect.x + s.u * rect.w, rect.y + s.v * rect.h, 2.6 * (1 - t * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  Fresco.ParticleSystem = ParticleSystem;
})(window);
