(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  /**
   * Dynamic water-ripple simulation for the three narrow Renaissance courtyard
   * channels. Continuously spawns waves at designated channel entry points,
   * supports forward/reverse/deflected directions, variable strengths, and
   * simultaneous wave propagation modulated by adjustable mosaic tiles.
   */
  class RippleSimulation {
    constructor(channelCount = 3) {
      this.channelCount = channelCount;
      this.ripples = [];
      this.maxRipples = 64;
      this.spawnTimer = 0;

      // Designated entry points for each narrow channel (t = 0 upstream, t = 1 downstream)
      this.emitters = [
        { channel: 0, entryT: 0.02, dir: 1, interval: 0.95, timer: 0.1, baseStrength: 0.95, speed: 0.24 },
        { channel: 1, entryT: 0.02, dir: 1, interval: 0.72, timer: 0.35, baseStrength: 1.25, speed: 0.28 },
        { channel: 2, entryT: 0.02, dir: 1, interval: 1.05, timer: 0.6, baseStrength: 0.85, speed: 0.22 }
      ];

      this._seedInitialRipples();
    }

    _seedInitialRipples() {
      // Pre-populate channels so visible wave propagation starts immediately on frame 1
      for (let ch = 0; ch < this.channelCount; ch++) {
        for (let k = 0; k < 7; k++) {
          const t = 0.08 + k * 0.13;
          const strength = 0.65 + (k % 3) * 0.32;
          this.ripples.push({
            channel: ch,
            t,
            dir: 1,
            speed: 0.19 + (ch === 1 ? 0.06 : 0.02) + (k % 2) * 0.03,
            baseStrength: strength,
            strength,
            phase: k * 0.85 + ch * 1.4,
            dirOffset: 0,
            phaseOffset: 0,
            widthScale: 0.45 + (k % 3) * 0.16,
            age: k * 0.4
          });
        }
      }
    }

    emitRipple(channel, options = {}) {
      if (this.ripples.length >= this.maxRipples) {
        this.ripples.shift();
      }
      const emitter = this.emitters[channel] || this.emitters[0];
      const dir = options.dir !== undefined ? options.dir : emitter.dir;
      const t = options.t !== undefined ? options.t : (dir >= 0 ? emitter.entryT : 0.98);
      const strength = options.strength !== undefined ? options.strength : emitter.baseStrength;
      const speed = options.speed !== undefined ? options.speed : emitter.speed;

      this.ripples.push({
        channel,
        t,
        dir,
        speed,
        baseStrength: strength,
        strength,
        phase: Math.random() * Math.PI * 2,
        dirOffset: 0,
        phaseOffset: 0,
        widthScale: 0.42 + Math.min(0.45, strength * 0.25),
        age: 0
      });
    }

    emitBurst(channel = null, strength = 1.45) {
      const targets = channel === null ? [0, 1, 2] : [channel];
      for (const ch of targets) {
        this.emitRipple(ch, { t: 0.02, dir: 1, strength, speed: 0.32 });
        this.emitRipple(ch, { t: 0.96, dir: -1, strength: strength * 0.72, speed: 0.24 });
      }
    }

    update(dt, elapsed, mosaicTiles) {
      // 1. Spawn continuous waves at designated channel entry points
      for (const em of this.emitters) {
        em.timer += dt;
        if (em.timer >= em.interval) {
          em.timer -= em.interval;
          const strengthJitter = 0.78 + Math.random() * 0.48;
          this.emitRipple(em.channel, {
            t: em.entryT,
            dir: em.dir,
            strength: em.baseStrength * strengthJitter,
            speed: em.speed * (0.9 + Math.random() * 0.22)
          });
        }
      }

      // 2. Continuously propagate every active ripple and apply mosaic tile modulation
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.age += dt;

        const mod = mosaicTiles
          ? mosaicTiles.sampleChannelMod(rp.channel, rp.t)
          : { dirOffset: 0, phaseOffset: 0, strengthMul: 1 };

        // Smooth directional deflection, phase shift, and strength attenuation/amplification
        rp.dirOffset = Fresco.Easing.lerp(rp.dirOffset, mod.dirOffset, Math.min(1, dt * 8));
        rp.phaseOffset = mod.phaseOffset;
        rp.strength = Math.max(0.25, Math.min(2.2, rp.baseStrength * mod.strengthMul));

        rp.t += rp.dir * rp.speed * dt;

        if (rp.t > 1.03 || rp.t < -0.03) {
          this.ripples.splice(i, 1);
        }
      }
    }
  }

  Fresco.RippleSimulation = RippleSimulation;
})(window);
