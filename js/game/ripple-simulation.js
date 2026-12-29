(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  /**
   * Dynamic water-ripple simulation with destructive interference cancellation.
   * Opposing waves travel from both ends of each narrow channel; when they meet,
   * their combined amplitude is computed via two-wave superposition:
   *   A_res = sqrt(A1^2 + A2^2 + 2 * A1 * A2 * cos(deltaPhase))
   * Stronger waves require tighter phase and amplitude alignment via the
   * adjustable mosaic tiles to cancel cleanly without residual ripples.
   */
  class RippleSimulation {
    constructor(channelCount = 3) {
      this.channelCount = channelCount;
      this.ripples = [];
      this.cancelEvents = [];
      this.maxRipples = 64;

      // Live puzzle telemetry
      this.totalEnergy = 0;
      this.cancelledCount = 0;
      this.lastCancelQuality = 0;

      // Alternating tide-current conditions: Ebb (outgoing) <-> Flood (incoming)
      this.tideState = 'Ebb';
      this.tideDuration = 14.0;
      this.tideTimer = 0;
      this.tideCountdown = this.tideDuration;
      this.tideCurrent = 0.09; // + outgoing (Ebb), - incoming (Flood)

      // Opposing emitters for each narrow channel (upstream + downstream)
      this.emitters = [
        { channel: 0, entryT: 0.02, dir: 1, interval: 1.15, timer: 0.1, baseStrength: 0.95, speed: 0.24 },
        { channel: 0, entryT: 0.98, dir: -1, interval: 1.15, timer: 0.15, baseStrength: 0.92, speed: 0.24 },
        { channel: 1, entryT: 0.02, dir: 1, interval: 0.95, timer: 0.35, baseStrength: 1.35, speed: 0.27 },
        { channel: 1, entryT: 0.98, dir: -1, interval: 0.95, timer: 0.38, baseStrength: 1.32, speed: 0.27 },
        { channel: 2, entryT: 0.02, dir: 1, interval: 1.25, timer: 0.55, baseStrength: 0.85, speed: 0.22 },
        { channel: 2, entryT: 0.98, dir: -1, interval: 1.25, timer: 0.58, baseStrength: 0.85, speed: 0.22 }
      ];

      this._seedInitialRipples();
    }

    _seedInitialRipples() {
      for (let ch = 0; ch < this.channelCount; ch++) {
        for (let k = 0; k < 3; k++) {
          const strength = 0.72 + (ch === 1 ? 0.38 : 0.12) + k * 0.1;
          this.emitRipple(ch, { t: 0.14 + k * 0.24, dir: 1, strength, speed: 0.22 + ch * 0.015 });
          this.emitRipple(ch, { t: 0.86 - k * 0.22, dir: -1, strength, speed: 0.22 + ch * 0.015 });
        }
      }
      this._recomputeEnergy();
    }

    emitRipple(channel, options = {}) {
      if (this.ripples.length >= this.maxRipples) {
        this.ripples.shift();
      }
      const emitter = this.emitters.find((e) => e.channel === channel) || this.emitters[0];
      const dir = options.dir !== undefined ? options.dir : emitter.dir;
      const t = options.t !== undefined ? options.t : (dir >= 0 ? 0.02 : 0.98);
      const strength = options.strength !== undefined ? options.strength : emitter.baseStrength;
      const speed = options.speed !== undefined ? options.speed : emitter.speed;

      this.ripples.push({
        channel,
        t,
        dir,
        speed,
        baseStrength: strength,
        strength,
        phase: options.phase !== undefined ? options.phase : Math.random() * Math.PI * 2,
        dirOffset: 0,
        phaseOffset: 0,
        widthScale: 0.42 + Math.min(0.45, strength * 0.25),
        age: 0,
        collided: false
      });
    }

    emitBurst(channel = null, strength = 1.45) {
      const targets = channel === null ? [0, 1, 2] : [channel];
      for (const ch of targets) {
        this.emitRipple(ch, { t: 0.02, dir: 1, strength, speed: 0.3 });
        this.emitRipple(ch, { t: 0.98, dir: -1, strength, speed: 0.3 });
      }
    }

    _resolveInterference() {
      const toRemove = new Set();

      for (let i = 0; i < this.ripples.length; i++) {
        if (toRemove.has(i)) continue;
        const a = this.ripples[i];
        if (a.collided) continue;

        for (let j = i + 1; j < this.ripples.length; j++) {
          if (toRemove.has(j)) continue;
          const b = this.ripples[j];
          if (b.collided || a.channel !== b.channel || a.dir === b.dir) continue;

          if (Math.abs(a.t - b.t) < 0.048) {
            const pA = a.phase + a.phaseOffset;
            const pB = b.phase + b.phaseOffset;
            const deltaPhase = pA - pB;

            // Two-wave superposition amplitude
            const a1 = a.strength;
            const a2 = b.strength;
            const combined = Math.sqrt(
              Math.max(0, a1 * a1 + a2 * a2 + 2 * a1 * a2 * Math.cos(deltaPhase))
            );
            const maxPossible = Math.max(0.01, a1 + a2);
            const ratio = combined / maxPossible; // 0 = perfect destructive cancel, 1 = constructive

            // Stronger ripples demand tighter alignment to cancel cleanly
            const peakAmp = Math.max(a1, a2);
            const threshold = Math.max(0.24, 0.56 - (peakAmp - 0.8) * 0.22);
            const meetT = (a.t + b.t) * 0.5;

            if (ratio <= threshold) {
              // Successful destructive cancellation!
              const quality = Math.max(0.25, 1 - ratio / threshold);
              this.cancelledCount++;
              this.lastCancelQuality = quality;
              this.cancelEvents.push({
                channel: a.channel,
                t: meetT,
                quality,
                age: 0,
                maxAge: 0.72
              });

              if (ratio < threshold * 0.55) {
                // Clean cancellation removes both opposing waves
                toRemove.add(i);
                toRemove.add(j);
              } else {
                // Slight residual ripple left behind
                a.strength = Math.max(0.22, combined * 0.5);
                a.baseStrength = a.strength;
                a.collided = true;
                toRemove.add(j);
              }
            } else {
              // Misaligned: leave stronger residual ripple moving forward
              a.strength = Math.min(2.1, combined * 0.72);
              a.baseStrength = a.strength;
              a.collided = true;
              toRemove.add(j);
            }
            break;
          }
        }
      }

      if (toRemove.size > 0) {
        this.ripples = this.ripples.filter((_, idx) => !toRemove.has(idx));
      }
    }

    _recomputeEnergy() {
      let sum = 0;
      const perChannel = [0, 0, 0];
      for (const rp of this.ripples) {
        const e = rp.strength * rp.strength;
        sum += e;
        if (rp.channel >= 0 && rp.channel < 3) perChannel[rp.channel] += e;
      }
      this.totalEnergy = +sum.toFixed(1);
      this.channelEnergy = perChannel.map((v) => +v.toFixed(1));

      // Overall puzzle completion % combines low residual energy + successful cancellations
      const baselineEnergy = 18.0;
      const energyControl = Math.max(0, Math.min(1, 1 - this.totalEnergy / baselineEnergy));
      const cancelProgress = Math.min(1, this.cancelledCount / 12);
      this.completionPct = Math.round((energyControl * 0.6 + cancelProgress * 0.4) * 100);
    }

    update(dt, _elapsed, mosaicTiles) {
      // 0. Alternate between Ebb (outgoing) and Flood (incoming) tide currents
      this.tideTimer += dt;
      if (this.tideTimer >= this.tideDuration) {
        this.tideTimer -= this.tideDuration;
        this.tideState = this.tideState === 'Ebb' ? 'Flood' : 'Ebb';
        this.tideCurrent = this.tideState === 'Ebb' ? 0.09 : -0.09;
      }
      this.tideCountdown = Math.max(0, +(this.tideDuration - this.tideTimer).toFixed(1));

      // 1. Spawn opposing waves at channel entry points
      for (const em of this.emitters) {
        em.timer += dt;
        if (em.timer >= em.interval) {
          em.timer -= em.interval;
          const jitter = 0.85 + Math.random() * 0.32;
          this.emitRipple(em.channel, {
            t: em.entryT,
            dir: em.dir,
            strength: em.baseStrength * jitter,
            speed: em.speed
          });
        }
      }

      // 2. Propagate ripples with tide current influence and mosaic tile modulation
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.age += dt;

        const mod = mosaicTiles
          ? mosaicTiles.sampleChannelMod(rp.channel, rp.t)
          : { dirOffset: 0, phaseOffset: 0, strengthMul: 1 };

        rp.dirOffset = Fresco.Easing.lerp(rp.dirOffset, mod.dirOffset, Math.min(1, dt * 8));
        rp.phaseOffset = mod.phaseOffset;
        rp.strength = Math.max(0.2, Math.min(2.2, rp.baseStrength * mod.strengthMul));
        rp.t += (rp.dir * rp.speed + this.tideCurrent) * dt;

        if (rp.t > 1.04 || rp.t < -0.04) {
          // Interconnected channel coupling: transfer attenuated wave to adjacent channel
          if (!rp.transferred && rp.strength > 0.55) {
            const nextCh = rp.channel === 1 ? (Math.random() < 0.5 ? 0 : 2) : 1;
            this.ripples.push({
              ...rp,
              channel: nextCh,
              t: rp.dir >= 0 ? 0.04 : 0.96,
              baseStrength: rp.baseStrength * 0.62,
              strength: rp.strength * 0.62,
              transferred: true,
              collided: false
            });
          }
          this.ripples.splice(i, 1);
        }
      }

      // 3. Resolve opposing wave interference & cancellation
      this._resolveInterference();

      // 4. Advance cancellation visual bursts
      for (let i = this.cancelEvents.length - 1; i >= 0; i--) {
        this.cancelEvents[i].age += dt;
        if (this.cancelEvents[i].age >= this.cancelEvents[i].maxAge) {
          this.cancelEvents.splice(i, 1);
        }
      }

      // 5. Track total destructive ripple energy
      this._recomputeEnergy();
    }
  }

  Fresco.RippleSimulation = RippleSimulation;
})(window);
