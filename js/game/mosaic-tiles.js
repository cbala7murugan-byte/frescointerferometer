(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  /**
   * Manages adjustable Renaissance mosaic tiles seated along the three narrow
   * courtyard water channels. Each tile modulates the direction, phase, or
   * strength of ripples passing through its location.
   */
  class MosaicTiles {
    constructor() {
      this.tiles = [
        {
          id: 'M1',
          label: 'West Deflector',
          channel: 0,
          t: 0.34,
          effect: 'direction',
          orientationDeg: 0,
          strength: 1.0,
          phaseDeg: 0,
          adjusted: false
        },
        {
          id: 'M2',
          label: 'West Phase Tile',
          channel: 0,
          t: 0.68,
          effect: 'phase',
          orientationDeg: 90,
          strength: 1.0,
          phaseDeg: 90,
          adjusted: false
        },
        {
          id: 'M3',
          label: 'Center Amplifier',
          channel: 1,
          t: 0.36,
          effect: 'strength',
          orientationDeg: 45,
          strength: 1.35,
          phaseDeg: 0,
          adjusted: false
        },
        {
          id: 'M4',
          label: 'Center Phase Tile',
          channel: 1,
          t: 0.72,
          effect: 'phase',
          orientationDeg: 180,
          strength: 1.0,
          phaseDeg: 180,
          adjusted: false
        },
        {
          id: 'M5',
          label: 'East Deflector',
          channel: 2,
          t: 0.38,
          effect: 'direction',
          orientationDeg: 315,
          strength: 1.0,
          phaseDeg: 0,
          adjusted: false
        },
        {
          id: 'M6',
          label: 'East Amplifier',
          channel: 2,
          t: 0.70,
          effect: 'strength',
          orientationDeg: 135,
          strength: 1.25,
          phaseDeg: 0,
          adjusted: false
        }
      ];
      this.selectedIndex = 0;
    }

    getSelected() {
      return this.tiles[this.selectedIndex] || this.tiles[0];
    }

    selectById(id) {
      const idx = this.tiles.findIndex((tile) => tile.id === id);
      if (idx >= 0) this.selectedIndex = idx;
      return this.getSelected();
    }

    selectNext(step = 1) {
      const n = this.tiles.length;
      this.selectedIndex = (this.selectedIndex + step + n) % n;
      return this.getSelected();
    }

    rotateSelected(deltaDeg = 45) {
      const tile = this.getSelected();
      tile.orientationDeg = ((tile.orientationDeg + deltaDeg) % 360 + 360) % 360;
      tile.adjusted = true;
      if (tile.effect === 'phase') {
        tile.phaseDeg = tile.orientationDeg;
      } else if (tile.effect === 'strength') {
        // Strength scales smoothly between 0.6x and 1.9x based on tile angle
        const norm = 0.5 + 0.5 * Math.cos((tile.orientationDeg * Math.PI) / 180);
        tile.strength = +(0.6 + norm * 1.3).toFixed(2);
      }
      return tile;
    }

    moveSelected(deltaT) {
      const tile = this.getSelected();
      tile.t = Math.max(0.18, Math.min(0.86, +(tile.t + deltaT).toFixed(3)));
      tile.adjusted = true;
      return tile;
    }

    getStateLabel(tile) {
      if (!tile) return 'Default';
      if (tile.effect === 'strength') {
        if (tile.strength >= 1.45) return 'Amplified';
        if (tile.strength <= 0.85) return 'Dampened';
        return tile.adjusted ? 'Adjusted' : 'Balanced';
      }
      if (tile.effect === 'phase') {
        return tile.phaseDeg === 0 ? 'In-Phase' : `Shifted ${tile.phaseDeg}°`;
      }
      return tile.adjusted ? 'Angled' : 'Aligned';
    }

    sampleChannelMod(channelIdx, rippleT) {
      let dirOffset = 0;
      let phaseOffset = 0;
      let strengthMul = 1.0;

      for (const tile of this.tiles) {
        if (tile.channel !== channelIdx) continue;
        const dist = Math.abs(rippleT - tile.t);
        if (dist > 0.22) continue;
        const influence = Math.exp(-(dist * dist) / 0.014);
        const rad = (tile.orientationDeg * Math.PI) / 180;

        if (tile.effect === 'direction') {
          dirOffset += Math.sin(rad) * 14 * influence;
        } else if (tile.effect === 'phase') {
          phaseOffset += (tile.phaseDeg * Math.PI / 180) * influence;
        } else if (tile.effect === 'strength') {
          strengthMul *= 1 + (tile.strength - 1) * influence;
        }
      }

      return { dirOffset, phaseOffset, strengthMul };
    }
  }

  Fresco.MosaicTiles = MosaicTiles;
})(window);
