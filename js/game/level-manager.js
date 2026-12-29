(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  const STORAGE_KEY = 'fresco_interferometer_progress_v2';
  const PASS_SCORE = 45;

  class LevelManager {
    constructor() {
      this.specimens = Fresco.SPECIMENS;
      this.currentIndex = 0;
      this.passScore = PASS_SCORE;
      this.progress = this._loadProgress();
    }

    _defaultProgress() {
      return {
        unlockedCount: 1, // Level 1 unlocked initially
        scores: {},       // specimenId -> highest score (0..100)
        seals: {},        // specimenId -> best seals (0..3)
        completed: {}     // specimenId -> boolean
      };
    }

    _loadProgress() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          return {
            unlockedCount: Math.max(1, Math.min(this.specimens.length, parsed.unlockedCount || 1)),
            scores: parsed.scores || {},
            seals: parsed.seals || {},
            completed: parsed.completed || {}
          };
        }
      } catch (_) {}
      return this._defaultProgress();
    }

    _saveProgress() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
      } catch (_) {}
    }

    resetProgress() {
      this.progress = this._defaultProgress();
      this.currentIndex = 0;
      try {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem('fresco_interferometer_seals_v1');
      } catch (_) {}
    }

    getCurrent() {
      return this.specimens[this.currentIndex] || this.specimens[0];
    }

    getIndexById(id) {
      return this.specimens.findIndex((s) => s.id === id);
    }

    isUnlocked(indexOrId) {
      const idx = typeof indexOrId === 'number' ? indexOrId : this.getIndexById(indexOrId);
      if (idx < 0) return false;
      return idx < this.progress.unlockedCount;
    }

    isCompleted(specimenId) {
      return Boolean(this.progress.completed[specimenId]);
    }

    getBestScore(specimenId) {
      const val = this.progress.scores[specimenId];
      return typeof val === 'number' ? val : null;
    }

    getSeals(specimenId) {
      return this.progress.seals[specimenId] || 0;
    }

    getSummary() {
      const completedCount = this.specimens.filter((s) => this.isCompleted(s.id)).length;
      const totalBest = this.specimens.reduce((sum, s) => sum + (this.getBestScore(s.id) || 0), 0);
      return {
        unlockedCount: this.progress.unlockedCount,
        totalLevels: this.specimens.length,
        completedCount,
        totalBest
      };
    }

    selectById(id, enforceLock = false) {
      const idx = this.getIndexById(id);
      if (idx < 0) return this.getCurrent();
      if (enforceLock && !this.isUnlocked(idx)) return null;
      this.currentIndex = idx;
      return this.getCurrent();
    }

    next(enforceLock = true) {
      const nextIdx = this.currentIndex + 1;
      if (nextIdx >= this.specimens.length) return this.getCurrent();
      if (enforceLock && !this.isUnlocked(nextIdx)) return null;
      this.currentIndex = nextIdx;
      return this.getCurrent();
    }

    recordResult(specimenId, score, seals) {
      const idx = this.getIndexById(specimenId);
      const prevScore = this.progress.scores[specimenId];
      const prevSeals = this.progress.seals[specimenId] || 0;
      const passed = score >= this.passScore;

      let unlockedNext = false;
      let isNewBest = false;

      if (prevScore === undefined || score > prevScore) {
        this.progress.scores[specimenId] = score;
        isNewBest = true;
      }
      if (seals > prevSeals) {
        this.progress.seals[specimenId] = seals;
      }
      if (passed) {
        this.progress.completed[specimenId] = true;
        if (idx >= 0 && idx + 1 < this.specimens.length && this.progress.unlockedCount <= idx + 1) {
          this.progress.unlockedCount = idx + 2;
          unlockedNext = true;
        }
      }

      this._saveProgress();
      return {
        passed,
        unlockedNext,
        isNewBest,
        unlockedLevelName: unlockedNext ? this.specimens[idx + 1].title : null
      };
    }
  }

  Fresco.LevelManager = LevelManager;
})(window);
