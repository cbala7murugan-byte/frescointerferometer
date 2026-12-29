(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class GameState {
    constructor(specimen) {
      this.mode = 'campaign'; // 'campaign' | 'sandbox'
      this.view = Fresco.CONSTANTS.VIEWS.FRINGE;
      this.tool = Fresco.CONSTANTS.TOOLS.THERMAL;
      this.specimen = specimen;

      // Interferometer optical parameters
      this.wavelengthKey = '532';
      this.phaseDeg = 0;
      this.tiltX = 0;
      this.tiltY = 0;
      this.speckleAmount = 0.22;
      this.ambientDrift = true;
      this.heatIntensity = 0.65;
      this.splitRatio = 0.5;
      this.revealTruth = false;
      this.reducedMotion = false;
      this.masterVolume = 0.85;

      // Interactive Optical Bench state (normalized 0..1 inside bench coordinate space)
      this.bench = {
        laser: { x: 0.14, y: 0.54, angle: 0 },
        splitter: { x: 0.44, y: 0.54, angle: -Math.PI / 4 },
        refMirror: { x: 0.44, y: 0.22, angle: 0 },
        objMirror: { x: 0.78, y: 0.54, angle: Math.PI / 2 },
        ccd: { x: 0.44, y: 0.84, angle: 0 },
        dragging: null
      };

      this.visibility = 0.98;
      this.opdUm = 0;
      this.pins = [];
      this.nextPinId = 1;

      this.cursor = {
        u: 0.5,
        v: 0.5,
        insideStage: false,
        dispNm: 0,
        tempC: Fresco.CONSTANTS.AMBIENT_TEMP_C
      };

      this.titleActive = true;
    }

    get wavelength() {
      return Fresco.CONSTANTS.WAVELENGTHS[this.wavelengthKey] || Fresco.CONSTANTS.WAVELENGTHS['532'];
    }

    resetForSpecimen(specimen) {
      this.specimen = specimen;
      this.pins = [];
      this.nextPinId = 1;
      this.revealTruth = false;
    }

    autoAlignBench() {
      this.bench.splitter.x = 0.44;
      this.bench.splitter.y = 0.54;
      this.bench.splitter.angle = -Math.PI / 4;
      this.bench.refMirror.x = 0.44;
      this.bench.refMirror.y = 0.22;
      this.bench.refMirror.angle = 0;
      this.bench.objMirror.x = 0.78;
      this.bench.objMirror.y = 0.54;
      this.bench.objMirror.angle = Math.PI / 2;
      this.recomputeAlignment();
    }

    recomputeAlignment() {
      const b = this.bench;
      const dxSplit = Math.abs(b.splitter.x - 0.44) + Math.abs(b.splitter.y - 0.54);
      const refAlign = Math.abs(b.refMirror.x - b.splitter.x) * 2.1 + Math.abs(b.refMirror.angle) * 0.85;
      const objAlign = Math.abs(b.objMirror.y - b.splitter.y) * 2.1 + Math.abs(b.objMirror.angle - Math.PI / 2) * 0.85;

      // Optical Path Difference (OPD) in micrometers between reference and object arms
      const refLen = Math.hypot(b.refMirror.x - b.splitter.x, b.refMirror.y - b.splitter.y);
      const objLen = Math.hypot(b.objMirror.x - b.splitter.x, b.objMirror.y - b.splitter.y);
      this.opdUm = Math.abs(objLen - refLen) * 18.5;

      const misalign = dxSplit * 1.8 + refAlign + objAlign;
      const coherenceLoss = Math.min(0.45, this.opdUm * 0.03);
      this.visibility = Fresco.Easing.clamp(1.0 - misalign * 1.35 - coherenceLoss, 0.14, 1.0);
    }

    addPin(type, u, v) {
      const pin = {
        id: this.nextPinId++,
        type,
        u: Fresco.Easing.clamp(u, 0.02, 0.98),
        v: Fresco.Easing.clamp(v, 0.02, 0.98)
      };
      this.pins.push(pin);
      return pin;
    }

    removePinNear(u, v, radius = 0.048) {
      let bestIdx = -1;
      let bestD = radius;
      this.pins.forEach((p, i) => {
        const d = Math.hypot(p.u - u, p.v - v);
        if (d < bestD) {
          bestD = d;
          bestIdx = i;
        }
      });
      if (bestIdx >= 0) {
        return this.pins.splice(bestIdx, 1)[0];
      }
      return null;
    }
  }

  Fresco.GameState = GameState;
})(window);
