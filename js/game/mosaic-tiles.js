(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  const ALIGNMENTS = ['aligned', 'diagonal', 'opposed'];

  /**
   * Manages adjustable Renaissance mosaic tiles positioned along the narrow
   * courtyard water channels with precise shift, rotation, alignment, and
   * preview-before-confirm support.
   */
  class MosaicTiles {
    constructor() {
      this.tiles = [
        { id: 'M1', label: 'West Deflector', channel: 0, t: 0.34, shiftX: 0, effect: 'direction', alignment: 'aligned', orientationDeg: 0, strength: 1.0, phaseDeg: 0, adjusted: false, plaster: 1.0, warned: false },
        { id: 'M2', label: 'West Phase Tile', channel: 0, t: 0.68, shiftX: 0, effect: 'phase', alignment: 'diagonal', orientationDeg: 90, strength: 1.0, phaseDeg: 90, adjusted: false, plaster: 1.0, warned: false },
        { id: 'M3', label: 'Center Amplifier', channel: 1, t: 0.36, shiftX: 0, effect: 'strength', alignment: 'aligned', orientationDeg: 45, strength: 1.35, phaseDeg: 0, adjusted: false, plaster: 1.0, warned: false },
        { id: 'M4', label: 'Center Phase Tile', channel: 1, t: 0.72, shiftX: 0, effect: 'phase', alignment: 'opposed', orientationDeg: 180, strength: 1.0, phaseDeg: 180, adjusted: false, plaster: 1.0, warned: false },
        { id: 'M5', label: 'East Deflector', channel: 2, t: 0.38, shiftX: 0, effect: 'direction', alignment: 'diagonal', orientationDeg: 315, strength: 1.0, phaseDeg: 0, adjusted: false, plaster: 1.0, warned: false },
        { id: 'M6', label: 'East Amplifier', channel: 2, t: 0.70, shiftX: 0, effect: 'strength', alignment: 'opposed', orientationDeg: 135, strength: 1.25, phaseDeg: 0, adjusted: false, plaster: 1.0, warned: false }
      ];
      this.selectedIndex = 0;
      this.preview = null; // Pending adjustment snapshot before confirm
      this.dryingRate = 0.008; // Easy default
    }

    resetPlasterForDifficulty(difficulty) {
      const rates = { Easy: 0.008, Medium: 0.014, Hard: 0.022 };
      this.dryingRate = rates[difficulty] || 0.01;
      for (const tile of this.tiles) {
        tile.plaster = 1.0;
        tile.warned = false;
      }
      this.preview = null;
    }

    updatePlaster(dt, onWarning) {
      for (const tile of this.tiles) {
        if (tile.plaster <= 0) continue;
        tile.plaster = Math.max(0, tile.plaster - this.dryingRate * dt);
        if (!tile.warned && tile.plaster <= 0.3 && tile.plaster > 0) {
          tile.warned = true;
          if (onWarning) onWarning(tile, 'warning');
        } else if (tile.plaster === 0 && !tile.lockedNotified) {
          tile.lockedNotified = true;
          if (onWarning) onWarning(tile, 'locked');
        }
      }
    }

    isTileLocked(tile) {
      const target = tile || this.getBaseSelected();
      return target.plaster <= 0;
    }

    getEffortFactor(tile) {
      const p = tile.plaster;
      if (p <= 0) return 0;
      if (p <= 0.55) return 0.5; // Partially dried plaster requires more adjustment effort
      return 1.0;
    }

    getPlasterLabel(tile) {
      const p = Math.round((tile.plaster ?? 1) * 100);
      if (p <= 0) return 'Dried (Locked)';
      if (p <= 30) return `Critical ${p}%`;
      if (p <= 55) return `Drying ${p}%`;
      return `Fresh ${p}%`;
    }

    getSelected() {
      const base = this.tiles[this.selectedIndex] || this.tiles[0];
      return this.preview ? this.preview : base;
    }

    getBaseSelected() {
      return this.tiles[this.selectedIndex] || this.tiles[0];
    }

    hasPreview() {
      return Boolean(this.preview);
    }

    _ensurePreview() {
      if (!this.preview) {
        const base = this.getBaseSelected();
        this.preview = { ...base };
      }
      return this.preview;
    }

    selectById(id) {
      const idx = this.tiles.findIndex((tile) => tile.id === id);
      if (idx >= 0) {
        this.cancelPreview();
        this.selectedIndex = idx;
      }
      return this.getSelected();
    }

    selectNext(step = 1) {
      this.cancelPreview();
      const n = this.tiles.length;
      this.selectedIndex = (this.selectedIndex + step + n) % n;
      return this.getSelected();
    }

    rotateSelected(deltaDeg = 45, asPreview = true) {
      const base = this.getBaseSelected();
      if (this.isTileLocked(base)) return base;
      const effort = this.getEffortFactor(base);
      const tile = asPreview ? this._ensurePreview() : base;
      tile.orientationDeg = ((tile.orientationDeg + deltaDeg * effort) % 360 + 360) % 360;
      tile.adjusted = true;
      if (tile.effect === 'phase') {
        tile.phaseDeg = Math.round(tile.orientationDeg);
      } else if (tile.effect === 'strength') {
        const norm = 0.5 + 0.5 * Math.cos((tile.orientationDeg * Math.PI) / 180);
        tile.strength = +(0.6 + norm * 1.3).toFixed(2);
      }
      return tile;
    }

    shiftLateral(deltaX, asPreview = true) {
      const base = this.getBaseSelected();
      if (this.isTileLocked(base)) return base;
      const effort = this.getEffortFactor(base);
      const tile = asPreview ? this._ensurePreview() : base;
      tile.shiftX = Math.max(-18, Math.min(18, +(tile.shiftX + deltaX * effort).toFixed(1)));
      tile.adjusted = true;
      return tile;
    }

    moveSelected(deltaT, asPreview = true) {
      const base = this.getBaseSelected();
      if (this.isTileLocked(base)) return base;
      const effort = this.getEffortFactor(base);
      const tile = asPreview ? this._ensurePreview() : base;
      tile.t = Math.max(0.18, Math.min(0.86, +(tile.t + deltaT * effort).toFixed(3)));
      tile.adjusted = true;
      return tile;
    }

    cycleAlignment(asPreview = true) {
      const base = this.getBaseSelected();
      if (this.isTileLocked(base)) return base;
      const tile = asPreview ? this._ensurePreview() : base;
      const nextIdx = (ALIGNMENTS.indexOf(tile.alignment) + 1) % ALIGNMENTS.length;
      tile.alignment = ALIGNMENTS[nextIdx];
      tile.adjusted = true;
      if (tile.alignment === 'aligned') {
        tile.phaseDeg = 0;
        tile.orientationDeg = 0;
      } else if (tile.alignment === 'diagonal') {
        tile.phaseDeg = 90;
        tile.orientationDeg = 45;
      } else {
        tile.phaseDeg = 180;
        tile.orientationDeg = 180;
      }
      return tile;
    }

    confirmPreview() {
      if (!this.preview) return this.getBaseSelected();
      this.tiles[this.selectedIndex] = { ...this.preview };
      this.preview = null;
      return this.getBaseSelected();
    }

    cancelPreview() {
      this.preview = null;
      return this.getBaseSelected();
    }

    getStateLabel(tile) {
      if (!tile) return 'Default';
      const prefix = this.preview ? 'Preview · ' : '';
      if (tile.effect === 'strength') {
        if (tile.strength >= 1.45) return `${prefix}Amplified`;
        if (tile.strength <= 0.85) return `${prefix}Dampened`;
        return `${prefix}${tile.adjusted ? 'Adjusted' : 'Balanced'}`;
      }
      if (tile.effect === 'phase') {
        return `${prefix}${tile.phaseDeg === 0 ? 'In-Phase' : `Shifted ${tile.phaseDeg}°`}`;
      }
      return `${prefix}${tile.alignment}`;
    }

    sampleChannelMod(channelIdx, rippleT) {
      let dirOffset = 0;
      let phaseOffset = 0;
      let strengthMul = 1.0;

      for (let i = 0; i < this.tiles.length; i++) {
        // Use live preview tile in place of committed tile so player sees exact effect
        const tile = (this.preview && i === this.selectedIndex) ? this.preview : this.tiles[i];
        if (tile.channel !== channelIdx) continue;
        const dist = Math.abs(rippleT - tile.t);
        if (dist > 0.22) continue;
        const influence = Math.exp(-(dist * dist) / 0.014);
        const rad = (tile.orientationDeg * Math.PI) / 180;

        dirOffset += tile.shiftX * 0.65 * influence;
        if (tile.effect === 'direction') {
          dirOffset += Math.sin(rad) * 14 * influence;
        } else if (tile.effect === 'phase') {
          phaseOffset += ((tile.phaseDeg * Math.PI) / 180) * influence;
        } else if (tile.effect === 'strength') {
          strengthMul *= 1 + (tile.strength - 1) * influence;
        }
      }

      return { dirOffset, phaseOffset, strengthMul };
    }
  }

  Fresco.MosaicTiles = MosaicTiles;
})(window);
