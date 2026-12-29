(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class BenchControls {
    constructor(callbacks) {
      this.cb = callbacks;
      this.viewTabs = Array.from(document.querySelectorAll('.view-tab'));
      this.toolBtns = Array.from(document.querySelectorAll('.tool-btn'));
      this.wlBtns = Array.from(document.querySelectorAll('.wl-btn'));

      this.ctrlPhase = document.getElementById('ctrl-phase');
      this.valPhase = document.getElementById('val-phase');
      this.ctrlTiltX = document.getElementById('ctrl-tiltx');
      this.valTiltX = document.getElementById('val-tiltx');
      this.ctrlTiltY = document.getElementById('ctrl-tilty');
      this.valTiltY = document.getElementById('val-tilty');
      this.ctrlSpeckle = document.getElementById('ctrl-speckle');
      this.valSpeckle = document.getElementById('val-speckle');
      this.ctrlDrift = document.getElementById('ctrl-drift');
      this.ctrlHeat = document.getElementById('ctrl-heat');
      this.valHeat = document.getElementById('val-heat');

      this._bind();
    }

    _bind() {
      this.viewTabs.forEach((btn) => {
        btn.addEventListener('click', () => this.cb.onSetView(btn.dataset.view));
      });

      this.toolBtns.forEach((btn) => {
        btn.addEventListener('click', () => this.cb.onSetTool(btn.dataset.tool));
      });

      this.wlBtns.forEach((btn) => {
        btn.addEventListener('click', () => this.cb.onSetWavelength(btn.dataset.wl));
      });

      this.ctrlPhase && this.ctrlPhase.addEventListener('input', (e) => {
        const deg = parseFloat(e.target.value);
        this.valPhase.textContent = `${Math.round(deg)}°`;
        this.cb.onSetPhase(deg);
      });

      document.getElementById('btn-phase-step')?.addEventListener('click', () => {
        this.cb.onPhaseStep();
      });

      this.ctrlTiltX && this.ctrlTiltX.addEventListener('input', (e) => {
        const v = parseFloat(e.target.value);
        this.valTiltX.textContent = v.toFixed(1);
        this.cb.onSetTiltX(v);
      });

      this.ctrlTiltY && this.ctrlTiltY.addEventListener('input', (e) => {
        const v = parseFloat(e.target.value);
        this.valTiltY.textContent = v.toFixed(1);
        this.cb.onSetTiltY(v);
      });

      this.ctrlSpeckle && this.ctrlSpeckle.addEventListener('input', (e) => {
        const v = parseFloat(e.target.value);
        this.valSpeckle.textContent = `${Math.round(v)}%`;
        this.cb.onSetSpeckle(v / 100);
      });

      this.ctrlDrift && this.ctrlDrift.addEventListener('change', (e) => {
        this.cb.onSetDrift(e.target.checked);
      });

      this.ctrlHeat && this.ctrlHeat.addEventListener('input', (e) => {
        const v = parseFloat(e.target.value);
        this.valHeat.textContent = `${Math.round(v)}%`;
        this.cb.onSetHeat(v / 100);
      });

      document.getElementById('btn-cool')?.addEventListener('click', () => this.cb.onCool());
      document.getElementById('btn-auto-align')?.addEventListener('click', () => this.cb.onAutoAlign());
      document.getElementById('btn-clear-pins')?.addEventListener('click', () => this.cb.onClearPins());
      document.getElementById('btn-submit')?.addEventListener('click', () => this.cb.onSubmit());
      document.getElementById('btn-reveal')?.addEventListener('click', () => this.cb.onToggleReveal());
    }

    sync(state) {
      this.viewTabs.forEach((b) => b.classList.toggle('active', b.dataset.view === state.view));
      this.toolBtns.forEach((b) => b.classList.toggle('active', b.dataset.tool === state.tool));
      this.wlBtns.forEach((b) => b.classList.toggle('active', b.dataset.wl === state.wavelengthKey));

      if (this.ctrlPhase) this.ctrlPhase.value = String(Math.round(state.phaseDeg));
      if (this.valPhase) this.valPhase.textContent = `${Math.round(state.phaseDeg)}°`;
      if (this.ctrlTiltX) this.ctrlTiltX.value = String(state.tiltX);
      if (this.valTiltX) this.valTiltX.textContent = state.tiltX.toFixed(1);
      if (this.ctrlTiltY) this.ctrlTiltY.value = String(state.tiltY);
      if (this.valTiltY) this.valTiltY.textContent = state.tiltY.toFixed(1);
      if (this.ctrlSpeckle) this.ctrlSpeckle.value = String(Math.round(state.speckleAmount * 100));
      if (this.valSpeckle) this.valSpeckle.textContent = `${Math.round(state.speckleAmount * 100)}%`;
      if (this.ctrlDrift) this.ctrlDrift.checked = state.ambientDrift;
      if (this.ctrlHeat) this.ctrlHeat.value = String(Math.round(state.heatIntensity * 100));
      if (this.valHeat) this.valHeat.textContent = `${Math.round(state.heatIntensity * 100)}%`;

      const revealBtn = document.getElementById('btn-reveal');
      const submitBtn = document.getElementById('btn-submit');
      if (revealBtn) revealBtn.classList.toggle('hidden', state.mode !== 'sandbox');
      if (submitBtn) {
        submitBtn.textContent = state.mode === 'sandbox' ? 'Score Current Pins' : 'Submit Diagnosis';
      }
    }
  }

  Fresco.BenchControls = BenchControls;
})(window);
