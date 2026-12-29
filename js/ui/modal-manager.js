(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class ModalManager {
    constructor() {
      this._bindCloseButtons();
    }

    _bindCloseButtons() {
      document.querySelectorAll('[data-close]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.hide(btn.dataset.close);
        });
      });

      document.querySelectorAll('.modal-overlay').forEach((overlay) => {
        overlay.addEventListener('click', (ev) => {
          if (ev.target === overlay) {
            overlay.classList.add('hidden');
          }
        });
      });
    }

    show(id) {
      const el = document.getElementById(id);
      if (el) el.classList.remove('hidden');
    }

    hide(id) {
      const el = document.getElementById(id);
      if (el) el.classList.add('hidden');
    }

    showToast(message, durationMs = 2400) {
      const container = document.getElementById('toast-container');
      if (!container) return;
      const toast = document.createElement('div');
      toast.className = 'toast';
      toast.textContent = message;
      container.appendChild(toast);
      setTimeout(() => {
        toast.style.transition = 'opacity 0.28s ease, transform 0.28s ease';
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(-6px)';
        setTimeout(() => toast.remove(), 300);
      }, durationMs);
    }
  }

  Fresco.ModalManager = ModalManager;
})(window);
