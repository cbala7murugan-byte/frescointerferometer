(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class FrescoApp {
    constructor() {
      this.bus = new Fresco.EventBus();
      this.assets = new Fresco.AssetLoader();
      this.audio = new Fresco.AudioManager();
      this.levelManager = new Fresco.LevelManager();
      this.modals = new Fresco.ModalManager();
      this.hud = new Fresco.HUD();

      this.mainCanvas = document.getElementById('main-canvas');
      this.miniCanvas = document.getElementById('mini-ccd-canvas');
      this.viewport = new Fresco.Viewport(this.mainCanvas);
      this.input = new Fresco.InputManager(this.mainCanvas, this.bus);

      this.particles = new Fresco.ParticleSystem();
      this.beamAnimator = new Fresco.BeamAnimator();
      this.fringeAnimator = new Fresco.FringeAnimator();
      this.transitions = new Fresco.TransitionManager();

      this.state = new Fresco.GameState(this.levelManager.getCurrent());
      this.physics = new Fresco.OpticsPhysics(
        Fresco.CONSTANTS.FIELD_W,
        Fresco.CONSTANTS.FIELD_H
      );
      this.physics.loadSpecimen(this.state.specimen);
      this.physics.preWarmDemo();

      this.renderer = new Fresco.CanvasRenderer(
        this.mainCanvas,
        this.miniCanvas,
        this.viewport,
        this.assets,
        this.particles,
        this.beamAnimator,
        this.transitions
      );

      this.inspector = new Fresco.InspectorPanel((id) => this.removePinById(id));
      this.gallery = new Fresco.GalleryDrawer(this.levelManager, (id, fromTitle) => {
        this.loadSpecimen(id);
        this.modals.hide('gallery-modal');
        if (fromTitle) this.enterStudio('campaign');
      });

      this.controls = new Fresco.BenchControls({
        onSetView: (v) => this.setView(v),
        onSetTool: (t) => this.setTool(t),
        onSetWavelength: (wl) => this.setWavelength(wl),
        onSetPhase: (deg) => {
          this.state.phaseDeg = deg;
        },
        onPhaseStep: () => this.stepPhase(),
        onSetTiltX: (v) => {
          this.state.tiltX = v;
        },
        onSetTiltY: (v) => {
          this.state.tiltY = v;
        },
        onSetSpeckle: (v) => {
          this.state.speckleAmount = v;
        },
        onSetDrift: (flag) => {
          this.state.ambientDrift = flag;
          this.audio.play('click');
        },
        onSetHeat: (v) => {
          this.state.heatIntensity = v;
        },
        onCool: () => {
          this.physics.coolAll(0.18);
          this.audio.play('scan');
          this.modals.showToast('Plaster cooled toward ambient 21°C');
        },
        onAutoAlign: () => {
          this.state.autoAlignBench();
          this.audio.play('pinConfirm');
          this.modals.showToast('Interferometer optics auto-aligned (98–100% visibility)');
        },
        onClearPins: () => {
          this.state.pins = [];
          this.inspector.renderPins(this.state);
          this.hud.syncStatic(this.state);
          this.audio.play('pinRemove');
        },
        onSubmit: () => this.submitDiagnosis(),
        onToggleReveal: () => {
          this.state.revealTruth = !this.state.revealTruth;
          this.audio.play('click');
          this.modals.showToast(
            this.state.revealTruth ? 'Ground-truth defect overlay ON' : 'Ground-truth overlay OFF'
          );
        }
      });

      this.draggingSplit = false;
      this.engine = new Fresco.GameEngine(
        (dt, elapsed) => this.update(dt, elapsed),
        (dt, elapsed) => this.render(dt, elapsed)
      );

      this._bindUIEvents();
      this._bindCanvasEvents();
    }

    async init() {
      this.viewport.resize();
      window.addEventListener('resize', () => this.viewport.resize());

      this.gallery.render(this.state.specimen.id);
      this.controls.sync(this.state);
      this.inspector.renderPins(this.state);
      this.hud.syncStatic(this.state);

      await this.assets.loadAll();
      this.engine.start();
    }

    _bindUIEvents() {
      const unlockAudio = () => this.audio.unlock();
      document.addEventListener('pointerdown', unlockAudio, { once: true });

      document.getElementById('btn-start-campaign')?.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.play('scan');
        this.enterStudio('campaign');
      });

      document.getElementById('btn-start-sandbox')?.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.play('scan');
        this.enterStudio('sandbox');
      });

      document.getElementById('btn-gallery')?.addEventListener('click', () => {
        this.gallery.render(this.state.specimen.id);
        this.modals.show('gallery-modal');
        this.audio.play('click');
      });

      document.getElementById('btn-help')?.addEventListener('click', () => {
        this.modals.show('help-modal');
        this.audio.play('click');
      });

      document.getElementById('btn-audio')?.addEventListener('click', () => {
        this.audio.unlock();
        const muted = this.audio.toggleMute();
        const label = document.getElementById('audio-label');
        const glyph = document.getElementById('audio-glyph');
        if (label) label.textContent = muted ? 'Muted' : 'Sound';
        if (glyph) glyph.textContent = muted ? '✕' : '♫';
      });

      document.getElementById('btn-home')?.addEventListener('click', () => {
        this.state.titleActive = true;
        document.getElementById('title-overlay')?.classList.remove('hidden');
        this.physics.preWarmDemo();
        this.audio.play('click');
      });

      document.getElementById('btn-report-retry')?.addEventListener('click', () => {
        this.modals.hide('report-modal');
        this.loadSpecimen(this.state.specimen.id);
      });

      document.getElementById('btn-report-next')?.addEventListener('click', () => {
        this.modals.hide('report-modal');
        const nextSp = this.levelManager.next();
        this.loadSpecimen(nextSp.id);
      });
    }

    _bindCanvasEvents() {
      this.bus.on('pointer:down', (p) => {
        if (this.state.titleActive) return;

        if (this.state.view === Fresco.CONSTANTS.VIEWS.BENCH) {
          const hit = this.renderer.benchRenderer.hitTest(p.x, p.y, this.state);
          if (hit) {
            this.state.bench.dragging = hit;
            this.audio.play('click');
          }
          return;
        }

        // Split slider drag check
        if (this.state.view === Fresco.CONSTANTS.VIEWS.SPLIT) {
          const r = this.viewport.stageRect;
          const sx = r.x + r.w * this.state.splitRatio;
          if (Math.abs(p.x - sx) < 22 && p.y >= r.y - 10 && p.y <= r.y + r.h + 10) {
            this.draggingSplit = true;
            return;
          }
        }

        const norm = this.viewport.screenToNorm(p.x, p.y);
        if (!norm.inside) return;

        // Right-click always removes nearby pin
        if (p.button === 2 || this.state.tool === Fresco.CONSTANTS.TOOLS.ERASE) {
          const removed = this.state.removePinNear(norm.u, norm.v);
          if (removed) {
            this.inspector.renderPins(this.state);
            this.hud.syncStatic(this.state);
            this.audio.play('pinRemove');
          }
          return;
        }

        if (this.state.tool === Fresco.CONSTANTS.TOOLS.PIEZO) {
          this.physics.triggerPiezoPulse(norm.u, norm.v);
          this.particles.spawnRipple(norm.u, norm.v, this.state.wavelength.hex, 0.28);
          this.audio.play('piezo');
          return;
        }

        const pinMap = {
          'pin-detachment': 'detachment',
          'pin-crack': 'crack',
          'pin-void': 'void'
        };
        if (pinMap[this.state.tool]) {
          const type = pinMap[this.state.tool];
          this.state.addPin(type, norm.u, norm.v);
          const meta = Fresco.CONSTANTS.DEFECT_TYPES[type];
          this.particles.spawnPinBurst(norm.u, norm.v, meta.color);
          this.inspector.renderPins(this.state);
          this.hud.syncStatic(this.state);
          this.audio.play('pinConfirm');
          return;
        }

        if (this.state.tool === Fresco.CONSTANTS.TOOLS.THERMAL) {
          this.audio.play('thermal', 260);
        }
      });

      this.bus.on('pointer:move', (p) => {
        if (this.state.view === Fresco.CONSTANTS.VIEWS.BENCH && this.state.bench.dragging) {
          const br = this.renderer.benchRenderer.benchRect;
          const nx = Fresco.Easing.clamp((p.x - br.x) / br.w, 0.16, 0.88);
          const ny = Fresco.Easing.clamp((p.y - br.y) / br.h, 0.14, 0.82);
          const comp = this.state.bench[this.state.bench.dragging];
          comp.x = nx;
          comp.y = ny;
          this.state.recomputeAlignment();
          return;
        }

        if (this.draggingSplit) {
          const r = this.viewport.stageRect;
          this.state.splitRatio = Fresco.Easing.clamp((p.x - r.x) / r.w, 0.06, 0.94);
          return;
        }

        const norm = this.viewport.screenToNorm(p.x, p.y);
        this.state.cursor.u = norm.u;
        this.state.cursor.v = norm.v;
        this.state.cursor.insideStage = norm.inside;
      });

      this.bus.on('pointer:up', () => {
        this.state.bench.dragging = null;
        this.draggingSplit = false;
      });

      this.bus.on('pointer:wheel', (w) => {
        if (this.state.view === Fresco.CONSTANTS.VIEWS.BENCH) {
          const hit = this.renderer.benchRenderer.hitTest(w.x, w.y, this.state);
          if (hit) {
            this.state.bench[hit].angle += w.deltaY > 0 ? 0.05 : -0.05;
            this.state.recomputeAlignment();
          }
        }
      });

      this.bus.on('key:down', ({ key, event }) => {
        if (this.state.titleActive) {
          if (key === 'enter') this.enterStudio('campaign');
          return;
        }
        const views = Fresco.CONSTANTS.VIEWS;
        const tools = Fresco.CONSTANTS.TOOLS;
        if (key === '1') this.setView(views.VISIBLE);
        else if (key === '2') this.setView(views.FRINGE);
        else if (key === '3') this.setView(views.SPLIT);
        else if (key === '4') this.setView(views.PHASE);
        else if (key === '5') this.setView(views.BENCH);
        else if (key === 'q') this.setTool(tools.INSPECT);
        else if (key === 'w') this.setTool(tools.THERMAL);
        else if (key === 'e') this.setTool(tools.PIEZO);
        else if (key === 'a') this.setTool(tools.PIN_DETACHMENT);
        else if (key === 's') this.setTool(tools.PIN_CRACK);
        else if (key === 'd') this.setTool(tools.PIN_VOID);
        else if (key === 'x') this.setTool(tools.ERASE);
        else if (key === ' ') {
          event.preventDefault();
          this.stepPhase();
        }
      });
    }

    enterStudio(mode) {
      this.state.mode = mode;
      this.state.titleActive = false;
      document.getElementById('title-overlay')?.classList.add('hidden');
      this.controls.sync(this.state);
      this.hud.syncStatic(this.state);
      this.viewport.resize();
      if (mode === 'sandbox') {
        this.modals.showToast('Optical Sandbox ready — experiment freely or toggle ground truth.');
      } else {
        this.modals.showToast(`Loaded: ${this.state.specimen.title}. Sweep the Thermal Lamp to scan!`);
      }
    }

    loadSpecimen(id) {
      const sp = this.levelManager.selectById(id);
      this.state.resetForSpecimen(sp);
      this.physics.loadSpecimen(sp);
      this.physics.preWarmDemo();
      this.controls.sync(this.state);
      this.inspector.renderPins(this.state);
      this.hud.syncStatic(this.state);
      this.gallery.render(sp.id);
      this.transitions.flashView();
      this.audio.play('scan');
      this.modals.showToast(`Case loaded: ${sp.title}`);
    }

    setView(view) {
      if (this.state.view === view) return;
      this.state.view = view;
      this.transitions.flashView();
      this.controls.sync(this.state);
      this.hud.syncStatic(this.state);
      this.audio.play('click');
    }

    setTool(tool) {
      this.state.tool = tool;
      this.controls.sync(this.state);
      this.audio.play('click');
    }

    setWavelength(wlKey) {
      this.state.wavelengthKey = wlKey;
      this.controls.sync(this.state);
      this.audio.play('click');
      const wl = this.state.wavelength;
      this.modals.showToast(`${wl.name} (${wl.label})`);
    }

    stepPhase() {
      const from = this.state.phaseDeg;
      const to = from + 90;
      this.audio.play('click');
      this.fringeAnimator.triggerPhaseStep(from, to, (val) => {
        const wrapped = ((val % 360) + 360) % 360;
        this.state.phaseDeg = wrapped;
        if (this.controls.ctrlPhase) this.controls.ctrlPhase.value = String(Math.round(wrapped));
        if (this.controls.valPhase) this.controls.valPhase.textContent = `${Math.round(wrapped)}°`;
      });
    }

    removePinById(id) {
      const idx = this.state.pins.findIndex((p) => p.id === id);
      if (idx >= 0) {
        this.state.pins.splice(idx, 1);
        this.inspector.renderPins(this.state);
        this.hud.syncStatic(this.state);
        this.audio.play('pinRemove');
      }
    }

    submitDiagnosis() {
      const result = Fresco.DefectDetector.evaluate(
        this.state.specimen,
        this.state.pins,
        this.state.visibility,
        this.physics.overheatTimer
      );
      if (this.state.mode === 'campaign') {
        this.levelManager.recordResult(this.state.specimen.id, result.seals);
      }
      this.inspector.renderReport(this.state.specimen, result, this.assets);
      this.modals.show('report-modal');
      this.audio.play('complete');
    }

    update(dt, elapsed) {
      // Gentle continuous thermal heating when sweeping the Thermal Lamp
      if (
        !this.state.titleActive &&
        this.state.view !== Fresco.CONSTANTS.VIEWS.BENCH &&
        this.state.tool === Fresco.CONSTANTS.TOOLS.THERMAL &&
        this.input.pointer.down &&
        this.state.cursor.insideStage
      ) {
        this.physics.applyHeat(
          this.state.cursor.u,
          this.state.cursor.v,
          this.state.heatIntensity,
          dt
        );
      }

      // On title screen, maintain gentle living thermal wave motion
      if (this.state.titleActive) {
        const demoU = 0.5 + Math.cos(elapsed * 0.42) * 0.28;
        const demoV = 0.5 + Math.sin(elapsed * 0.58) * 0.22;
        this.physics.applyHeat(demoU, demoV, 0.36, dt);
      }

      this.physics.step(dt, elapsed, this.state);
      this.particles.update(dt);
      this.beamAnimator.update(dt);
      this.fringeAnimator.update(dt);
      this.transitions.update(dt);

      if (this.state.cursor.insideStage) {
        this.state.cursor.dispNm = this.physics.getDisplacementNm(
          this.state.cursor.u,
          this.state.cursor.v
        );
        this.state.cursor.tempC = this.physics.getTempC(
          this.state.cursor.u,
          this.state.cursor.v
        );
      }
    }

    render(_dt, elapsed) {
      this.renderer.render(this.state, this.physics, this.input.pointer, elapsed);
      this.hud.updateTelemetry(this.state, this.physics, performance.now());
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const app = new FrescoApp();
    global.frescoApp = app;
    app.init().catch((err) => console.error('[FrescoApp] Init error:', err));
  });
})(window);
