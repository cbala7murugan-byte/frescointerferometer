(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class GalleryDrawer {
    constructor(levelManager, onSelectSpecimen) {
      this.levelManager = levelManager;
      this.onSelectSpecimen = onSelectSpecimen;
      this.gridEl = document.getElementById('level-select-grid');
      this.summaryEl = document.getElementById('level-select-summary');
    }

    render(activeId, isSandbox = false) {
      if (this.summaryEl) {
        const s = this.levelManager.getSummary();
        this.summaryEl.textContent = isSandbox
          ? `Sandbox Mode · All ${s.totalLevels} Frescoes Open`
          : `Unlocked ${s.unlockedCount} / ${s.totalLevels} · Completed ${s.completedCount} / ${s.totalLevels} · Total Best ${s.totalBest}`;
      }

      if (!this.gridEl) return;
      this.gridEl.innerHTML = '';

      this.levelManager.specimens.forEach((sp, idx) => {
        const unlocked = isSandbox || this.levelManager.isUnlocked(idx);
        const completed = this.levelManager.isCompleted(sp.id);
        const bestScore = this.levelManager.getBestScore(sp.id);
        const seals = this.levelManager.getSeals(sp.id);
        const sealStr = '★'.repeat(seals) + '☆'.repeat(3 - seals);
        const diffClass = sp.difficulty.toLowerCase();

        const card = document.createElement('article');
        card.className = [
          'level-card',
          unlocked ? 'unlocked' : 'locked',
          completed ? 'completed' : '',
          sp.id === activeId && unlocked ? 'current' : ''
        ]
          .filter(Boolean)
          .join(' ');
        card.style.animationDelay = `${idx * 0.055}s`;

        const scoreMarkup = completed && bestScore !== null
          ? `<span class="best-score">Best: <strong>${bestScore}</strong> / 100</span>`
          : unlocked
            ? `<span class="best-score muted">Not completed yet</span>`
            : `<span class="best-score locked-hint">Complete Level ${idx} to unlock</span>`;

        const actionLabel = completed ? 'Replay Level' : unlocked ? 'Play Level' : 'Locked';

        card.innerHTML = `
          <div class="level-thumb">
            <img src="${sp.imageSrc}" alt="${sp.title}" />
            <span class="level-num">LVL ${sp.level}</span>
            <span class="diff-badge ${diffClass}">${sp.difficulty}</span>
            ${
              unlocked
                ? completed
                  ? `<span class="status-pill done">✓ Completed</span>`
                  : `<span class="status-pill open">Unlocked</span>`
                : `<div class="lock-overlay" aria-hidden="true">
                     <svg viewBox="0 0 24 24" class="lock-icon"><rect x="5" y="10" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="15" r="1.4" fill="currentColor"/></svg>
                     <span>LOCKED</span>
                   </div>`
            }
          </div>
          <div class="level-body">
            <div class="level-title-row">
              <h3>${sp.title}</h3>
              <span class="seals-mini" title="Best Gold Seals">${sealStr}</span>
            </div>
            <span class="level-sub">${sp.subtitle} · ${sp.era}</span>
            <p class="level-desc">${sp.description}</p>
            <div class="level-meta-footer">
              ${scoreMarkup}
              <button class="level-play-btn ${completed ? 'replay' : ''}" ${unlocked ? '' : 'disabled'}>
                ${actionLabel}
              </button>
            </div>
          </div>
        `;

        if (unlocked) {
          const btn = card.querySelector('.level-play-btn');
          const launch = () => this.onSelectSpecimen(sp.id);
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            launch();
          });
          card.addEventListener('click', launch);
        }

        this.gridEl.appendChild(card);
      });
    }
  }

  Fresco.GalleryDrawer = GalleryDrawer;
})(window);
