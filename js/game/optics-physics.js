(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class OpticsPhysics {
    constructor(w, h) {
      this.w = w;
      this.h = h;
      this.size = w * h;

      // Persistent typed arrays for smooth 60fps simulation
      this.temp = new Float32Array(this.size);
      this.tempNext = new Float32Array(this.size);
      this.displacement = new Float32Array(this.size);
      this.speckle = new Float32Array(this.size);
      this.baseCompliance = new Float32Array(this.size);
      this.crackStep = new Float32Array(this.size);
      this.defectTint = new Float32Array(this.size);

      this.piezoPulses = [];
      this.peakTempC = Fresco.CONSTANTS.AMBIENT_TEMP_C;
      this.overheatTimer = 0;

      this._buildSpeckle();
    }

    _buildSpeckle() {
      // Deterministic micro-speckle pattern representing rough lime plaster
      let seed = 133742;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      for (let i = 0; i < this.size; i++) {
        this.speckle[i] = (rand() - 0.5) * Math.PI * 1.45;
      }
    }

    loadSpecimen(specimen) {
      this.temp.fill(0);
      this.tempNext.fill(0);
      this.displacement.fill(0);
      this.baseCompliance.fill(0.06); // intact bonded plaster expands minimally
      this.crackStep.fill(0);
      this.defectTint.fill(0);
      this.piezoPulses = [];
      this.overheatTimer = 0;

      // Gentle pre-warm seed so interferogram shows intriguing initial structure on first launch
      for (let y = 0; y < this.h; y++) {
        const v = y / (this.h - 1);
        for (let x = 0; x < this.w; x++) {
          const u = x / (this.w - 1);
          const idx = y * this.w + x;

          // Subtle background wall curvature
          this.temp[idx] = 1.6 * Math.exp(-(((u - 0.5) ** 2) / 0.22 + ((v - 0.5) ** 2) / 0.28));

          for (const d of specimen.defects) {
            if (d.type === 'detachment' || d.type === 'void') {
              const dx = u - d.u;
              const dy = v - d.v;
              const ca = Math.cos(d.angle || 0);
              const sa = Math.sin(d.angle || 0);
              const lx = (dx * ca + dy * sa) / d.rx;
              const ly = (-dx * sa + dy * ca) / d.ry;
              const r2 = lx * lx + ly * ly;
              if (r2 < 2.2) {
                const shape = Math.exp(-r2 * (d.type === 'void' ? 2.5 : 1.75));
                const amp = (d.type === 'void' ? 1.55 : 1.0) * d.strength;
                this.baseCompliance[idx] += shape * amp;
                this.defectTint[idx] = Math.min(1, this.defectTint[idx] + shape);
              }
            } else if (d.type === 'crack') {
              const x1 = d.u;
              const y1 = d.v;
              const x2 = d.u2;
              const y2 = d.v2;
              const vx = x2 - x1;
              const vy = y2 - y1;
              const segLen2 = vx * vx + vy * vy || 1e-6;
              const t = Fresco.Easing.clamp(((u - x1) * vx + (v - y1) * vy) / segLen2, 0, 1);
              const px = x1 + t * vx;
              const py = y1 + t * vy;
              const dist = Math.hypot(u - px, v - py);
              if (dist < 0.1) {
                // Signed perpendicular side creates crisp phase discontinuity step!
                const cross = (u - x1) * vy - (v - y1) * vx;
                const sign = cross >= 0 ? 1 : -1;
                const endFade = Math.sin(t * Math.PI);
                const falloff = Math.exp(-(dist * dist) / 0.0018);
                const sharp = 1 / (1 + Math.exp(-sign * (dist / 0.004)));
                this.crackStep[idx] += (sharp - 0.5) * 1.65 * falloff * endFade * d.strength;
                this.baseCompliance[idx] += falloff * endFade * 0.25 * d.strength;
                this.defectTint[idx] = Math.min(1, this.defectTint[idx] + falloff * endFade * 0.8);
              }
            }
          }
        }
      }
    }

    applyHeat(u, v, intensity01, dt) {
      const cx = u * (this.w - 1);
      const cy = v * (this.h - 1);
      const radius = 28;
      const r2Max = radius * radius;
      const gain = (11.5 * intensity01) * dt;

      const x0 = Math.max(0, Math.floor(cx - radius));
      const x1 = Math.min(this.w - 1, Math.ceil(cx + radius));
      const y0 = Math.max(0, Math.floor(cy - radius));
      const y1 = Math.min(this.h - 1, Math.ceil(cy + radius));

      for (let y = y0; y <= y1; y++) {
        const dy = y - cy;
        const row = y * this.w;
        for (let x = x0; x <= x1; x++) {
          const dx = x - cx;
          const r2 = dx * dx + dy * dy;
          if (r2 < r2Max) {
            const wgt = Math.exp(-r2 / (r2Max * 0.26));
            const idx = row + x;
            this.temp[idx] = Math.min(26, this.temp[idx] + gain * wgt);
          }
        }
      }
    }

    coolAll(factor = 0.25) {
      for (let i = 0; i < this.size; i++) {
        this.temp[i] *= factor;
      }
    }

    triggerPiezoPulse(u, v) {
      this.piezoPulses.push({ u, v, age: 0, maxAge: 2.2 });
    }

    preWarmDemo() {
      // Gently warm whole mural so title background immediately displays luminous fringes
      for (let i = 0; i < this.size; i++) {
        this.temp[i] = Math.max(this.temp[i], 3.8);
      }
    }

    step(dt, elapsed, state) {
      const w = this.w;
      const h = this.h;
      const src = this.temp;
      const dst = this.tempNext;

      // Thermal diffusion + gentle convective cooling
      const diff = Math.min(0.22, dt * 1.9);
      const cool = Math.exp(-dt * 0.085);

      let maxT = 0;
      for (let y = 1; y < h - 1; y++) {
        const row = y * w;
        for (let x = 1; x < w - 1; x++) {
          const i = row + x;
          const avg = (src[i - 1] + src[i + 1] + src[i - w] + src[i + w]) * 0.25;
          const next = (src[i] + (avg - src[i]) * diff) * cool;
          dst[i] = next;
          if (next > maxT) maxT = next;
        }
      }

      // Copy edges softly
      for (let x = 0; x < w; x++) {
        dst[x] = src[x] * cool;
        dst[(h - 1) * w + x] = src[(h - 1) * w + x] * cool;
      }
      for (let y = 0; y < h; y++) {
        dst[y * w] = src[y * w] * cool;
        dst[y * w + (w - 1)] = src[y * w + (w - 1)] * cool;
      }

      // Swap buffers
      this.temp = dst;
      this.tempNext = src;

      this.peakTempC = Fresco.CONSTANTS.AMBIENT_TEMP_C + maxT;
      if (this.peakTempC > 38.5) {
        this.overheatTimer += dt;
      }

      // Update piezo acoustic pulses
      for (let i = this.piezoPulses.length - 1; i >= 0; i--) {
        this.piezoPulses[i].age += dt;
        if (this.piezoPulses[i].age > this.piezoPulses[i].maxAge) {
          this.piezoPulses.splice(i, 1);
        }
      }

      // Compute physical out-of-plane surface displacement w(x,y,t) in nanometers
      const driftAmp = state.ambientDrift ? (state.specimen.ambientDrift || 0.18) : 0;
      const driftWave = driftAmp * 95 * Math.sin(elapsed * 1.15);
      const disp = this.displacement;
      const comp = this.baseCompliance;
      const crack = this.crackStep;
      const tBuf = this.temp;

      const hasPulses = this.piezoPulses.length > 0;
      for (let y = 0; y < h; y++) {
        const v = y / (h - 1);
        const row = y * w;
        for (let x = 0; x < w; x++) {
          const u = x / (w - 1);
          const i = row + x;
          const localHeat = tBuf[i];
          // Thermal out-of-plane buckling in nanometers
          let nm = (localHeat * 145 * comp[i]) + (localHeat * 190 * crack[i]);

          // Gentle building micro-vibration
          if (driftAmp > 0) {
            nm += driftWave * (0.35 + comp[i] * 0.65) + Math.sin(u * 4 + elapsed * 0.7) * driftAmp * 40;
          }

          // Acoustic piezo resonance ring excites loose plaster
          if (hasPulses) {
            for (const p of this.piezoPulses) {
              const dist = Math.hypot(u - p.u, v - p.v);
              const waveFront = p.age * 0.42;
              const ring = Math.exp(-Math.pow((dist - waveFront) / 0.08, 2));
              const env = Math.exp(-p.age * 1.35);
              nm += Math.sin((dist - waveFront) * 42) * ring * env * (180 + 460 * comp[i]);
            }
          }

          disp[i] = nm;
        }
      }
    }

    getDisplacementNm(u, v) {
      const x = Math.round(Fresco.Easing.clamp(u, 0, 1) * (this.w - 1));
      const y = Math.round(Fresco.Easing.clamp(v, 0, 1) * (this.h - 1));
      return this.displacement[y * this.w + x] || 0;
    }

    getTempC(u, v) {
      const x = Math.round(Fresco.Easing.clamp(u, 0, 1) * (this.w - 1));
      const y = Math.round(Fresco.Easing.clamp(v, 0, 1) * (this.h - 1));
      return Fresco.CONSTANTS.AMBIENT_TEMP_C + (this.temp[y * this.w + x] || 0);
    }
  }

  Fresco.OpticsPhysics = OpticsPhysics;
})(window);
