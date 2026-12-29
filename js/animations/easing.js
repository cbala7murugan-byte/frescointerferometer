(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  Fresco.Easing = {
    clamp(v, min, max) {
      return v < min ? min : v > max ? max : v;
    },
    lerp(a, b, t) {
      return a + (b - a) * t;
    },
    easeOutCubic(t) {
      const u = 1 - t;
      return 1 - u * u * u;
    },
    easeInOutQuad(t) {
      return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    },
    smoothstep(edge0, edge1, x) {
      const t = this.clamp((x - edge0) / (edge1 - edge0), 0, 1);
      return t * t * (3 - 2 * t);
    }
  };
})(window);
