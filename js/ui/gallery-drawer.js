(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class GalleryDrawer {
    constructor(levelManager, onSelectSpecimen) {
      this.levelManager = levelManager;
      this.onSelectSpecimen = onSelectSpecimen;
      this.gridEl = document.getElementById('gallery-grid');
      this.quickEl = document.getElementById('title-quick-cases');
    }

    render(activeId) {
      if (this.quickEl) {
        this.quickEl.innerHTML = '';
        for (const sp of this.levelManager.specimens) {
          const btn = document.createElement('button');
          btn.className = 'quick-case-card';
          btn.innerHTML = `
            <img src="${sp.imageSrc}" alt="${sp.title}" />
            <div class="quick-case-label">${sp.title}</div>
          `;
          btn.addEventListener('click', () => this.onSelectSpecimen(sp.id, true));
          this.quickEl.appendChild(btn);
        }
      }

      if (this.gridEl) {
        this.gridEl.innerHTML = '';
        for (const sp of this.levelManager.specimens) {
          const seals = this.levelManager.getSeals(sp.id);
          const sealStr = '★'.repeat(seals) + '☆'.repeat(3 - seals);
          const card = document.createElement('div');
          card.className = 'gallery-card' + (sp.id === activeId ? ' active' : '');
          card.innerHTML = `
            <div class="gallery-thumb">
              <img src="${sp.imageSrc}" alt="${sp.title}" />
              <span class="gallery-badge">${sp.difficulty}</span>
            </div>
            <div class="gallery-info">
              <h3>${sp.title}</h3>
              <p>${sp.era} · ${sp.subtitle}</p>
              <p>${sp.description}</p>
              <div class="gallery-footer">
                <span class="seals-mini" title="Best Conservation Seals">${sealStr}</span>
                <button class="primary-btn" style="padding:5px 12px;font-size:11.5px">Load Case</button>
              </div>
            </div>
          `;
          card.querySelector('button').addEventListener('click', () => {
            this.onSelectSpecimen(sp.id, false);
          });
          this.gridEl.appendChild(card);
        }
      }
    }
  }

  Fresco.GalleryDrawer = GalleryDrawer;
})(window);
