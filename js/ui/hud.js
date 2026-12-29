(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class HUD {
    constructor() {
      this.modeBadge = document.getElementById('mode-badge');
      this.caseName = document.getElementById('hud-case-name');
      this.caseMeta = document.getElementById('hud-case-meta');
      this.pinsPill = document.getElementById('hud-pins-pill');
      this.visEl = document.getElementById('hud-visibility');
      this.wlEl = document.getElementById('hud-wavelength');
      this.tempEl = document.getElementById('hud-temp');
      this.opdEl = document.getElementById('hud-opd');
      this.hintEl = document.getElementById('hud-hint');
      this.cursorEl = document.getElementById('hud-cursor');
      this.heatBar = document.getElementById('heat-safety-bar');
      this.heatStatus = document.getElementById('heat-status-label');
      this._lastTextUpdate = 0;
    }

    syncStatic(state) {
      const sp = state.specimen;
      if (this.modeBadge) {
        this.modeBadge.textContent = state.mode === 'sandbox' ? 'OPTICAL SANDBOX' : 'CAMPAIGN STUDIO';
      }
      if (this.caseName) this.caseName.textContent = `Level ${sp.level || 1} · ${sp.title}`;
      if (this.caseMeta) this.caseMeta.textContent = `${sp.subtitle} · ${sp.difficulty}`;
      if (this.pinsPill) {
        const total = sp.defects.length;
        this.pinsPill.textContent =
          state.mode === 'sandbox'
            ? `${state.pins.length} Pins`
            : `${state.pins.length} / ${total} Pins`;
      }
      if (this.hintEl) {
        this.hintEl.textContent = Fresco.CONSTANTS.VIEW_HINTS[state.view] || '';
      }
    }

    updateTelemetry(state, physics, nowMs) {
      if (nowMs - this._lastTextUpdate < 80) return;
      this._lastTextUpdate = nowMs;

      const visPct = Math.round(state.visibility * 100);
      if (this.visEl) {
        this.visEl.textContent = `${visPct}%`;
        this.visEl.className = 't-value ' + (visPct >= 85 ? 'accent-teal' : visPct >= 55 ? 'accent-warn' : 'accent-danger');
      }
      if (this.wlEl) this.wlEl.textContent = state.wavelength.label;
      if (this.opdEl) this.opdEl.textContent = `${state.opdUm.toFixed(2)} μm`;

      const tempC = physics.peakTempC;
      if (this.tempEl) {
        this.tempEl.textContent = `${tempC.toFixed(1)}°C`;
        this.tempEl.className = 't-value ' + (tempC >= 38 ? 'accent-danger' : tempC >= 33 ? 'accent-warn' : '');
      }

      if (this.heatBar) {
        const pct = Fresco.Easing.clamp(((tempC - 21) / 21) * 100, 4, 100);
        this.heatBar.style.width = `${pct.toFixed(1)}%`;
      }
      if (this.heatStatus) {
        if (tempC >= 38.5) {
          this.heatStatus.textContent = 'Thermal Stress!';
          this.heatStatus.style.color = '#ff5570';
        } else if (tempC >= 33) {
          this.heatStatus.textContent = 'Warming';
          this.heatStatus.style.color = '#ffab4c';
        } else {
          this.heatStatus.textContent = 'Nominal';
          this.heatStatus.style.color = '#5ce1c6';
        }
      }

      if (this.cursorEl) {
        if (state.cursor.insideStage && state.view !== Fresco.CONSTANTS.VIEWS.BENCH) {
          const xMm = Math.round(state.cursor.u * 1200);
          const yMm = Math.round(state.cursor.v * 740);
          const dz = Math.round(state.cursor.dispNm);
          const sign = dz >= 0 ? '+' : '';
          this.cursorEl.textContent = `x: ${xMm}mm  y: ${yMm}mm  |  Δz: ${sign}${dz} nm`;
        } else {
          this.cursorEl.textContent = 'x: —  y: —  |  Δz: 0 nm';
        }
      }
    }
  }

  Fresco.HUD = HUD;
})(window);
