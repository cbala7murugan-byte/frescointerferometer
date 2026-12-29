(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class LevelManager {
    constructor() {
      this.specimens = Fresco.SPECIMENS;
      this.currentIndex = 0;
      this.bestSeals = this._loadProgress();
    }

    _loadProgress() {
      try {
        const raw = localStorage.getItem('fresco_interferometer_seals_v1');
        return raw ? JSON.parse(raw) : {};
      } catch (_) {
        return {};
      }
    }

    _saveProgress() {
      try {
        localStorage.setItem('fresco_interferometer_seals_v1', JSON.stringify(this.bestSeals));
      } catch (_) {}
    }

    getCurrent() {
      return this.specimens[this.currentIndex] || this.specimens[0];
    }

    selectById(id) {
      const idx = this.specimens.findIndex((s) => s.id === id);
      if (idx >= 0) this.currentIndex = idx;
      return this.getCurrent();
    }

    next() {
      this.currentIndex = (this.currentIndex + 1) % this.specimens.length;
      return this.getCurrent();
    }

    recordResult(specimenId, seals) {
      const prev = this.bestSeals[specimenId] || 0;
      if (seals > prev) {
        this.bestSeals[specimenId] = seals;
        this._saveProgress();
      }
    }

    getSeals(specimenId) {
      return this.bestSeals[specimenId] || 0;
    }
  }

  Fresco.LevelManager = LevelManager;
})(window);
