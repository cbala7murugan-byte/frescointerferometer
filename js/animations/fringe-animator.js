(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class FringeAnimator {
    constructor() {
      this.shimmerPhase = 0;
      this.phaseTween = null;
    }

    triggerPhaseStep(fromRad, toRad, onUpdate) {
      this.phaseTween = {
        from: fromRad,
        to: toRad,
        elapsed: 0,
        duration: 0.28,
        onUpdate
      };
    }

    update(dt) {
      this.shimmerPhase += dt * 1.4;
      if (this.phaseTween) {
        const tw = this.phaseTween;
        tw.elapsed += dt;
        const t = Math.min(1, tw.elapsed / tw.duration);
        const eased = Fresco.Easing.easeOutCubic(t);
        const val = Fresco.Easing.lerp(tw.from, tw.to, eased);
        tw.onUpdate(val);
        if (t >= 1) this.phaseTween = null;
      }
    }
  }

  Fresco.FringeAnimator = FringeAnimator;
})(window);
