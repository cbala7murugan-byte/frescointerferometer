(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class DefectDetector {
    static distToDefect(u, v, defect) {
      if (defect.type === 'crack') {
        const vx = defect.u2 - defect.u;
        const vy = defect.v2 - defect.v;
        const len2 = vx * vx + vy * vy || 1e-6;
        const t = Fresco.Easing.clamp(((u - defect.u) * vx + (v - defect.v) * vy) / len2, 0, 1);
        const px = defect.u + t * vx;
        const py = defect.v + t * vy;
        return Math.hypot(u - px, v - py);
      }
      return Math.hypot(u - defect.u, v - defect.v);
    }

    static evaluate(specimen, pins, visibility, overheatTimer) {
      const defects = specimen.defects;
      const matchedDefects = new Set();
      const pinResults = [];
      let exactHits = 0;
      let typeMismatches = 0;
      let falseAlarms = 0;

      for (const pin of pins) {
        let bestIdx = -1;
        let bestDist = Infinity;

        defects.forEach((d, idx) => {
          if (matchedDefects.has(idx)) return;
          const dist = this.distToDefect(pin.u, pin.v, d);
          const threshold = d.type === 'crack' ? 0.088 : Math.max(0.085, (d.rx + d.ry) * 0.72);
          if (dist <= threshold && dist < bestDist) {
            bestDist = dist;
            bestIdx = idx;
          }
        });

        if (bestIdx >= 0) {
          matchedDefects.add(bestIdx);
          const defect = defects[bestIdx];
          if (defect.type === pin.type) {
            exactHits++;
            pinResults.push({ pin, status: 'hit', defect });
          } else {
            typeMismatches++;
            pinResults.push({ pin, status: 'partial', defect });
          }
        } else {
          falseAlarms++;
          pinResults.push({ pin, status: 'false', defect: null });
        }
      }

      const missedDefects = defects.filter((_, idx) => !matchedDefects.has(idx));
      const recall = defects.length ? (exactHits + typeMismatches * 0.55) / defects.length : 1;
      const precision = pins.length ? (exactHits + typeMismatches * 0.55) / pins.length : 0;
      const f1 = recall + precision > 0 ? (2 * recall * precision) / (recall + precision) : 0;

      const alignScore = Math.round(visibility * 100);
      const thermalScore = Math.round(Fresco.Easing.clamp(100 - overheatTimer * 16, 40, 100));

      // Weighted conservation grade out of 100
      const rawScore = f1 * 78 + (alignScore / 100) * 12 + (thermalScore / 100) * 10;
      const score = Math.round(Fresco.Easing.clamp(rawScore, 0, 100));

      let seals = 0;
      if (score >= 88) seals = 3;
      else if (score >= 68) seals = 2;
      else if (score >= 45) seals = 1;

      let note = 'Further interferometric sweeps recommended before plaster consolidation.';
      if (seals === 3) {
        note = 'Masterful diagnosis. Every critical void, detachment, and fissure was mapped with minimal thermal stress.';
      } else if (seals === 2) {
        note = 'Solid conservation survey. Double-check carrier tilt to distinguish deep voids from shallow detachments.';
      } else if (seals === 1) {
        note = 'Partial mapping achieved. Sweep the thermal lamp gently across shadowed borders and apply +π/2 phase stepping.';
      }

      return {
        score,
        seals,
        exactHits,
        typeMismatches,
        falseAlarms,
        missedDefects,
        pinResults,
        recallPct: Math.round(recall * 100),
        precisionPct: Math.round(precision * 100),
        alignScore,
        thermalScore,
        note
      };
    }
  }

  Fresco.DefectDetector = DefectDetector;
})(window);
