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
      this.mosaicTiles = new Fresco.MosaicTiles();
      this.rippleSim = new Fresco.RippleSimulation(3);
      this.levelTimeLeft = 150; // Generous 2:30 time for Level 1 Easy
      this.tileMoves = 0;       // Tracks unnecessary movements for efficiency scoring
      this.liveScore = 0;
      this.tutorialStep = 0;
      this.tutorialActive = true;
      this.tutorialSteps = [
        'Select a mosaic tile along the narrow channel (click a tile or press Tab).',
        'Shift the tile left or right to line it up with the ripples (◄ / ► or Shift+←/→).',
        'Rotate or cycle alignment to oppose incoming waves (↻ / R or ◫ / T).',
        'Confirm your adjustment (✓ or Enter) to cancel destructive ripples before the plaster dries!'
      ];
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
      this.gallery = new Fresco.GalleryDrawer(this.levelManager, (id) => {
        const enforceLock = this.state.mode !== 'sandbox' || this.state.titleActive;
        const selected = this.levelManager.selectById(id, enforceLock);
        if (!selected) {
          this.modals.showToast('Complete the previous level to unlock this specimen.');
          return;
        }
        this.modals.hide('level-select-screen');
        this.loadSpecimen(id);
        if (this.state.titleActive) {
          this.enterStudio('campaign');
        }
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
      this._syncMosaicHUD();

      document.getElementById('btn-tutorial-skip')?.addEventListener('click', () => {
        this.tutorialActive = false;
        document.getElementById('tutorial-banner')?.classList.add('hidden');
        this.audio.play('click');
      });

      this._syncTutorialBanner();
      await this.assets.loadAll();
      this.engine.start();
    }

    _bindUIEvents() {
      const unlockAudio = () => this.audio.unlock();
      document.addEventListener('pointerdown', unlockAudio, { once: true });

      // Smooth mouse parallax for the Renaissance main menu scene
      document.addEventListener('pointermove', (ev) => {
        if (!this.state.titleActive || !this.renderer.menuScene) return;
        const w = window.innerWidth || 1;
        const h = window.innerHeight || 1;
        this.renderer.menuScene.setPointer(ev.clientX / w, ev.clientY / h);
      });

      // Subtle brass click chime on menu button hover
      document.querySelectorAll('.menu-btn').forEach((btn) => {
        btn.addEventListener('pointerenter', () => {
          this.audio.play('click', 90);
        });
      });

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

      // Main Menu: Level Selection (dedicated full-screen 6-level view)
      document.getElementById('btn-menu-levels')?.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.play('click');
        this.openLevelSelect(true);
      });

      document.getElementById('btn-levels-back')?.addEventListener('click', () => {
        this.audio.play('click');
        this.modals.hide('level-select-screen');
        if (this._levelsOpenedFromMenu) {
          this.state.titleActive = true;
          document.getElementById('app')?.classList.add('menu-active');
          document.getElementById('title-overlay')?.classList.remove('hidden', 'menu-exiting');
          this.viewport.resize();
        }
      });

      // Main Menu: How to Play
      document.getElementById('btn-menu-howto')?.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.play('click');
        this.modals.show('help-modal');
      });

      // Main Menu: Settings
      document.getElementById('btn-menu-settings')?.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.play('click');
        this._syncSettingsUI();
        this.modals.show('settings-modal');
      });

      // Main Menu: Exit
      document.getElementById('btn-menu-exit')?.addEventListener('click', () => {
        this.audio.unlock();
        this.audio.play('click');
        document.getElementById('exit-note')?.classList.add('hidden');
        this.modals.show('exit-modal');
      });

      document.getElementById('btn-exit-cancel')?.addEventListener('click', () => {
        this.audio.play('click');
        this.modals.hide('exit-modal');
      });

      document.getElementById('btn-exit-confirm')?.addEventListener('click', () => {
        this.audio.play('pinRemove');
        try {
          window.close();
        } catch (_) {}
        document.getElementById('exit-note')?.classList.remove('hidden');
      });

      // Settings modal controls
      this._bindSettingsControls();

      document.getElementById('btn-gallery')?.addEventListener('click', () => {
        this.openLevelSelect(false);
        this.audio.play('click');
      });

      document.getElementById('btn-help')?.addEventListener('click', () => {
        this.modals.show('help-modal');
        this.audio.play('click');
      });

      document.getElementById('btn-audio')?.addEventListener('click', () => {
        this.audio.unlock();
        const muted = this.audio.toggleMute();
        this._syncAudioIndicators(muted);
      });

      document.getElementById('btn-home')?.addEventListener('click', () => {
        this.state.titleActive = true;
        document.getElementById('app')?.classList.add('menu-active');
        const overlay = document.getElementById('title-overlay');
        overlay?.classList.remove('hidden', 'menu-exiting');
        this.viewport.resize();
        this.physics.preWarmDemo();
        this.audio.play('click');
      });

      document.getElementById('btn-report-retry')?.addEventListener('click', () => {
        this.modals.hide('report-modal');
        this.loadSpecimen(this.state.specimen.id);
      });

      document.getElementById('btn-report-next')?.addEventListener('click', () => {
        this.modals.hide('report-modal');
        if (this.levelManager.currentIndex >= this.levelManager.specimens.length - 1) {
          this.openLevelSelect(false);
          return;
        }
        const enforceLock = this.state.mode !== 'sandbox';
        const nextSp = this.levelManager.next(enforceLock);
        if (!nextSp) {
          this.modals.showToast('Score 45+ to unlock the next level, or retry this case!');
          this.openLevelSelect(false);
          return;
        }
        this.loadSpecimen(nextSp.id);
      });

      // Mosaic tile HUD buttons
      document.getElementById('btn-tile-prev')?.addEventListener('click', () => {
        this.mosaicTiles.selectNext(-1);
        this._advanceTutorial(0);
        this._syncMosaicHUD();
        this.audio.play('click');
      });
      document.getElementById('btn-tile-next')?.addEventListener('click', () => {
        this.mosaicTiles.selectNext(1);
        this._advanceTutorial(0);
        this._syncMosaicHUD();
        this.audio.play('click');
      });
      document.getElementById('btn-tile-rot')?.addEventListener('click', () => {
        const tile = this.mosaicTiles.rotateSelected(45, true);
        this.tileMoves++;
        this._advanceTutorial(2);
        this.rippleSim.emitRipple(tile.channel, { t: tile.t, dir: 1, strength: 1.35, speed: 0.32 });
        this._syncMosaicHUD();
        this.audio.play('click');
      });
      document.getElementById('btn-tile-left')?.addEventListener('click', () => {
        this.mosaicTiles.shiftLateral(-4, true);
        this.tileMoves++;
        this._advanceTutorial(1);
        this._syncMosaicHUD();
        this.audio.play('click');
      });
      document.getElementById('btn-tile-right')?.addEventListener('click', () => {
        this.mosaicTiles.shiftLateral(4, true);
        this.tileMoves++;
        this._advanceTutorial(1);
        this._syncMosaicHUD();
        this.audio.play('click');
      });
      document.getElementById('btn-tile-align')?.addEventListener('click', () => {
        this.mosaicTiles.cycleAlignment(true);
        this.tileMoves++;
        this._advanceTutorial(2);
        this._syncMosaicHUD();
        this.audio.play('click');
      });
      document.getElementById('btn-tile-confirm')?.addEventListener('click', () => {
        this.mosaicTiles.confirmPreview();
        this._advanceTutorial(3);
        this._syncMosaicHUD();
        this.audio.play('pinConfirm');
        this.modals.showToast('Mosaic tile adjustment confirmed.');
      });
      document.getElementById('btn-tile-cancel')?.addEventListener('click', () => {
        this.mosaicTiles.cancelPreview();
        this._syncMosaicHUD();
        this.audio.play('pinRemove');
      });
      document.getElementById('btn-tile-up')?.addEventListener('click', () => {
        this.mosaicTiles.moveSelected(-0.08, true);
        this._syncMosaicHUD();
        this.audio.play('click');
      });
      document.getElementById('btn-tile-down')?.addEventListener('click', () => {
        this.mosaicTiles.moveSelected(0.08, true);
        this._syncMosaicHUD();
        this.audio.play('click');
      });
    }

    _syncMosaicHUD() {
      const tile = this.mosaicTiles.getSelected();
      if (!tile) return;
      const set = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
      };
      set('mosaic-tile-id', tile.id);
      set('mosaic-tile-name', tile.label);
      set('mosaic-tile-effect', tile.effect);
      set('mosaic-channel-info', ['West', 'Center', 'East'][tile.channel] || 'West');
      set('mosaic-tile-angle', `${Math.round(tile.orientationDeg)}°`);
      set('mosaic-tile-pos', `${Math.round(tile.t * 100)}%`);
      set('mosaic-tile-state', this.mosaicTiles.getStateLabel(tile));
      set('ripple-energy', this.rippleSim.totalEnergy.toFixed(1));
      set('ripple-cancelled', String(this.rippleSim.cancelledCount));
      set('ripple-global-pct', `${this.rippleSim.completionPct || 0}%`);
      set('mosaic-plaster-state', this.mosaicTiles.getPlasterLabel(tile));
    }

    _syncAudioIndicators(muted) {
      const label = document.getElementById('audio-label');
      const glyph = document.getElementById('audio-glyph');
      if (label) label.textContent = muted ? 'Muted' : 'Sound';
      if (glyph) glyph.textContent = muted ? '✕' : '♫';
      const setMute = document.getElementById('set-mute');
      if (setMute) setMute.checked = muted;
    }

    _syncSettingsUI() {
      const volEl = document.getElementById('set-volume');
      const volVal = document.getElementById('set-volume-val');
      const muteEl = document.getElementById('set-mute');
      const wlEl = document.getElementById('set-wavelength');
      const spkEl = document.getElementById('set-speckle');
      const spkVal = document.getElementById('set-speckle-val');
      const driftEl = document.getElementById('set-drift');
      const rmEl = document.getElementById('set-reduced-motion');

      const volPct = Math.round(this.state.masterVolume * 100);
      if (volEl) volEl.value = String(volPct);
      if (volVal) volVal.textContent = `${volPct}%`;
      if (muteEl) muteEl.checked = this.audio.muted;
      if (wlEl) wlEl.value = this.state.wavelengthKey;
      const spkPct = Math.round(this.state.speckleAmount * 100);
      if (spkEl) spkEl.value = String(spkPct);
      if (spkVal) spkVal.textContent = `${spkPct}%`;
      if (driftEl) driftEl.checked = this.state.ambientDrift;
      if (rmEl) rmEl.checked = this.state.reducedMotion;
    }

    _bindSettingsControls() {
      this._loadSettings();

      document.getElementById('set-volume')?.addEventListener('input', (e) => {
        const pct = parseFloat(e.target.value);
        this.state.masterVolume = pct / 100;
        this.audio.setMasterVolume(this.state.masterVolume);
        const val = document.getElementById('set-volume-val');
        if (val) val.textContent = `${Math.round(pct)}%`;
        this._saveSettings();
      });

      document.getElementById('set-mute')?.addEventListener('change', (e) => {
        this.audio.setMuted(e.target.checked);
        this._syncAudioIndicators(e.target.checked);
        this._saveSettings();
      });

      document.getElementById('set-wavelength')?.addEventListener('change', (e) => {
        this.state.wavelengthKey = e.target.value;
        this.controls.sync(this.state);
        this._saveSettings();
      });

      document.getElementById('set-speckle')?.addEventListener('input', (e) => {
        const pct = parseFloat(e.target.value);
        this.state.speckleAmount = pct / 100;
        const val = document.getElementById('set-speckle-val');
        if (val) val.textContent = `${Math.round(pct)}%`;
        this.controls.sync(this.state);
        this._saveSettings();
      });

      document.getElementById('set-drift')?.addEventListener('change', (e) => {
        this.state.ambientDrift = e.target.checked;
        this.controls.sync(this.state);
        this._saveSettings();
      });

      document.getElementById('set-reduced-motion')?.addEventListener('change', (e) => {
        this.state.reducedMotion = e.target.checked;
        this._saveSettings();
      });

      document.getElementById('btn-reset-progress')?.addEventListener('click', () => {
        this.levelManager.resetProgress();
        this.loadSpecimen(this.levelManager.getCurrent().id);
        this.gallery.render(this.state.specimen.id, this.state.mode === 'sandbox' && !this.state.titleActive);
        this.audio.play('pinRemove');
        this.modals.showToast('Progress reset — Level 1 unlocked.');
      });
    }

    _loadSettings() {
      try {
        const raw = localStorage.getItem('fresco_interferometer_settings_v1');
        if (!raw) return;
        const s = JSON.parse(raw);
        if (typeof s.masterVolume === 'number') {
          this.state.masterVolume = s.masterVolume;
          this.audio.setMasterVolume(s.masterVolume);
        }
        if (typeof s.muted === 'boolean') {
          this.audio.setMuted(s.muted);
          this._syncAudioIndicators(s.muted);
        }
        if (s.wavelengthKey && Fresco.CONSTANTS.WAVELENGTHS[s.wavelengthKey]) {
          this.state.wavelengthKey = s.wavelengthKey;
        }
        if (typeof s.speckleAmount === 'number') {
          this.state.speckleAmount = s.speckleAmount;
        }
        if (typeof s.ambientDrift === 'boolean') {
          this.state.ambientDrift = s.ambientDrift;
        }
        if (typeof s.reducedMotion === 'boolean') {
          this.state.reducedMotion = s.reducedMotion;
        }
      } catch (_) {}
    }

    _saveSettings() {
      try {
        localStorage.setItem(
          'fresco_interferometer_settings_v1',
          JSON.stringify({
            masterVolume: this.state.masterVolume,
            muted: this.audio.muted,
            wavelengthKey: this.state.wavelengthKey,
            speckleAmount: this.state.speckleAmount,
            ambientDrift: this.state.ambientDrift,
            reducedMotion: this.state.reducedMotion
          })
        );
      } catch (_) {}
    }

    _bindCanvasEvents() {
      this.bus.on('pointer:down', (p) => {
        if (this.state.titleActive) return;

        // Check if player clicked an adjustable mosaic tile along the water channels
        const hitTile = this.renderer.domeStage.hitTestTile(
          p.x,
          p.y,
          this.viewport.width,
          this.viewport.height,
          this.mosaicTiles
        );
        if (hitTile) {
          const wasSelected = this.mosaicTiles.getSelected().id === hitTile.id;
          this.mosaicTiles.selectById(hitTile.id);
          if (wasSelected) {
            this.mosaicTiles.rotateSelected(45);
          }
          this.rippleSim.emitRipple(hitTile.channel, { t: hitTile.t, dir: 1, strength: 1.4, speed: 0.34 });
          this._syncMosaicHUD();
          this.audio.play('click');
          return;
        }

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
        } else if (key === '[' || key === 'tab') {
          if (key === 'tab') event.preventDefault();
          this.mosaicTiles.selectNext(key === '[' ? -1 : 1);
          this._syncMosaicHUD();
          this.audio.play('click');
        } else if (key === ']') {
          this.mosaicTiles.selectNext(1);
          this._syncMosaicHUD();
          this.audio.play('click');
        } else if (key === 'r' || key === 'arrowright') {
          if (event.shiftKey) {
            this.mosaicTiles.shiftLateral(4, true);
          } else {
            const tile = this.mosaicTiles.rotateSelected(45, true);
            this.rippleSim.emitRipple(tile.channel, { t: tile.t, dir: 1, strength: 1.35, speed: 0.32 });
          }
          this._syncMosaicHUD();
          this.audio.play('click');
        } else if (key === 'arrowleft') {
          if (event.shiftKey) {
            this.mosaicTiles.shiftLateral(-4, true);
          } else {
            const tile = this.mosaicTiles.rotateSelected(-45, true);
            this.rippleSim.emitRipple(tile.channel, { t: tile.t, dir: -1, strength: 1.2, speed: 0.28 });
          }
          this._syncMosaicHUD();
          this.audio.play('click');
        } else if (key === 't') {
          this.mosaicTiles.cycleAlignment(true);
          this._syncMosaicHUD();
          this.audio.play('click');
        } else if (key === 'enter' && this.mosaicTiles.hasPreview()) {
          this.mosaicTiles.confirmPreview();
          this._syncMosaicHUD();
          this.audio.play('pinConfirm');
        } else if (key === 'escape' && this.mosaicTiles.hasPreview()) {
          this.mosaicTiles.cancelPreview();
          this._syncMosaicHUD();
          this.audio.play('pinRemove');
        } else if (key === 'arrowup') {
          this.mosaicTiles.moveSelected(-0.08, true);
          this._syncMosaicHUD();
          this.audio.play('click');
        } else if (key === 'arrowdown') {
          this.mosaicTiles.moveSelected(0.08, true);
          this._syncMosaicHUD();
          this.audio.play('click');
        }
      });
    }

    enterStudio(mode) {
      this.state.mode = mode;
      const overlay = document.getElementById('title-overlay');
      const appEl = document.getElementById('app');
      if (overlay && !overlay.classList.contains('hidden')) {
        overlay.classList.add('menu-exiting');
        setTimeout(() => {
          this.state.titleActive = false;
          appEl?.classList.remove('menu-active');
          overlay.classList.add('hidden');
          overlay.classList.remove('menu-exiting');
          this.viewport.resize();
        }, this.state.reducedMotion ? 80 : 320);
      } else {
        this.state.titleActive = false;
        appEl?.classList.remove('menu-active');
        this.viewport.resize();
      }
      this.controls.sync(this.state);
      this.hud.syncStatic(this.state);
      this._syncTutorialBanner();
      if (mode === 'sandbox') {
        this.modals.showToast('Optical Sandbox ready — experiment freely or toggle ground truth.');
      } else {
        this.modals.showToast(`Loaded: ${this.state.specimen.title}. Sweep the Thermal Lamp to scan!`);
      }
    }

    openLevelSelect(fromMenu) {
      this._levelsOpenedFromMenu = Boolean(fromMenu);
      const isSandbox = this.state.mode === 'sandbox' && !this.state.titleActive;
      this.gallery.render(this.state.specimen.id, isSandbox);
      const backBtn = document.getElementById('btn-levels-back');
      if (backBtn) {
        backBtn.textContent = fromMenu ? '← Back to Menu' : '← Back to Studio';
      }
      this.modals.show('level-select-screen');
    }

    _syncTutorialBanner() {
      const banner = document.getElementById('tutorial-banner');
      if (!banner) return;
      const isLevel1 = this.state.specimen.level === 1 && !this.state.titleActive;
      if (!this.tutorialActive || !isLevel1) {
        banner.classList.add('hidden');
        return;
      }
      banner.classList.remove('hidden');
      const badge = document.getElementById('tutorial-step-badge');
      const txt = document.getElementById('tutorial-text');
      if (badge) badge.textContent = `STEP ${this.tutorialStep + 1}/4`;
      if (txt) txt.textContent = this.tutorialSteps[this.tutorialStep] || '';
    }

    _advanceTutorial(stepIndex) {
      if (!this.tutorialActive || this.state.specimen.level !== 1) return;
      if (stepIndex === this.tutorialStep) {
        this.tutorialStep++;
        if (this.tutorialStep >= this.tutorialSteps.length) {
          this.tutorialActive = false;
          this.modals.showToast('Tutorial complete! Cancel ripples before the plaster dries.', 3200);
        }
        this._syncTutorialBanner();
      }
    }

    loadSpecimen(id) {
      const sp = this.levelManager.selectById(id, false);
      this.state.resetForSpecimen(sp);
      this.mosaicTiles.resetPlasterForDifficulty(sp.difficulty);
      if (sp.level === 1) {
        // Calm water environment & extra adjustment time for Level 1 Easy
        this.levelTimeLeft = 150;
        this.mosaicTiles.dryingRate = 0.005;
        this.rippleSim.tideDuration = 18.0;
        this.tutorialStep = 0;
        this.tutorialActive = true;
      } else if (sp.level === 2) {
        // Level 2 Easy: two simultaneous channel targets, Ebb/Flood reversals, slightly tighter time
        this.levelTimeLeft = 125;
        this.mosaicTiles.dryingRate = 0.008;
        this.rippleSim.tideDuration = 12.0;
        this.rippleSim.emitBurst(0, 1.15);
        this.rippleSim.emitBurst(2, 1.15);
        this.modals.showToast('Level 2: Coordinate both West & East channels before the plaster dries!', 3400);
      } else if (sp.level === 3) {
        // Level 3 Medium: additional sources, faster ripples, stronger amplitudes across all 3 channels
        this.levelTimeLeft = 110;
        this.mosaicTiles.dryingRate = 0.014;
        this.rippleSim.tideDuration = 10.5;
        for (const em of this.rippleSim.emitters) {
          em.speed = Math.min(0.42, em.speed * 1.22);
          em.baseStrength = Math.min(1.65, em.baseStrength * 1.22);
        }
        this.rippleSim.emitBurst(null, 1.4);
        this.modals.showToast('Level 3 (Medium): Manage strong multi-channel interference!', 3600);
      } else if (sp.level === 4) {
        // Level 4 Medium: faster plaster drying, pre-dried priority sections, rapid direction shifts
        this.levelTimeLeft = 100;
        this.mosaicTiles.dryingRate = 0.018;
        this.rippleSim.tideDuration = 9.0;
        if (this.mosaicTiles.tiles[1]) this.mosaicTiles.tiles[1].plaster = 0.58;
        if (this.mosaicTiles.tiles[4]) this.mosaicTiles.tiles[4].plaster = 0.58;
        this.rippleSim.emitBurst(null, 1.45);
        this.modals.showToast('Level 4 (Medium): Prioritize drying tiles M2 & M5 before they lock!', 3800);
      } else {
        this.levelTimeLeft = sp.difficulty === 'Hard' ? 95 : sp.difficulty === 'Medium' ? 110 : 125;
        this.rippleSim.tideDuration = 14.0;
      }
      this.tileMoves = 0;
      this.liveScore = 0;
      this._syncTutorialBanner();
      this.physics.loadSpecimen(sp);
      this.physics.preWarmDemo();
      this.controls.sync(this.state);
      this.inspector.renderPins(this.state);
      this.hud.syncStatic(this.state);
      this.gallery.render(sp.id, this.state.mode === 'sandbox' && !this.state.titleActive);
      this.transitions.flashView();
      this.audio.play('scan');
      this.modals.showToast(`Level ${sp.level} loaded: ${sp.title}`);
    }

    setView(view) {
      if (this.state.view === view) return;
      this.state.view = view;
      this.transitions.flashView();
      this.controls.sync(this.state);
      this.hud.syncStatic(this.state);
      this._syncTutorialBanner();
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

      let progOutcome = { passed: result.score >= this.levelManager.passScore, unlockedNext: false, isNewBest: false, unlockedLevelName: null };
      if (this.state.mode === 'campaign') {
        progOutcome = this.levelManager.recordResult(
          this.state.specimen.id,
          result.score,
          result.seals
        );
      }

      this.inspector.renderReport(this.state.specimen, result, this.assets);

      const nextBtn = document.getElementById('btn-report-next');
      const isLastLevel = this.levelManager.currentIndex >= this.levelManager.specimens.length - 1;
      if (nextBtn) {
        if (isLastLevel) {
          nextBtn.textContent = 'Back to Levels';
        } else if (this.state.mode === 'sandbox' || this.levelManager.isUnlocked(this.levelManager.currentIndex + 1)) {
          nextBtn.textContent = 'Next Level →';
        } else {
          nextBtn.textContent = 'Score 45+ to Unlock';
        }
      }

      this.modals.show('report-modal');
      this.audio.play('complete');

      if (progOutcome.unlockedNext && progOutcome.unlockedLevelName) {
        this.modals.showToast(`Unlocked: ${progOutcome.unlockedLevelName}!`, 3600);
      } else if (progOutcome.isNewBest && this.state.mode === 'campaign') {
        this.modals.showToast(`New High Score: ${result.score} / 100!`, 2800);
      }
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

      // On title screen, animate the Renaissance rotunda atmosphere, sunbeams & flowing water
      if (this.state.titleActive) {
        this.renderer.menuScene.update(dt, this.state.reducedMotion);
        return;
      }

      // Countdown remaining time & compute live efficiency score
      if (!this.state.titleActive && this.levelTimeLeft > 0) {
        this.levelTimeLeft = Math.max(0, this.levelTimeLeft - dt);
      }
      const cancelPts = this.rippleSim.cancelledCount * 120;
      const accuracyPts = (this.rippleSim.completionPct || 0) * 6;
      const timeBonus = Math.round(this.levelTimeLeft * 3);
      const movePenalty = Math.max(0, this.tileMoves - 6) * 15;
      this.liveScore = Math.max(0, Math.round(cancelPts + accuracyPts + timeBonus - movePenalty));

      // Continuously update dynamic water ripples and lime-plaster drying timers
      this.rippleSim.update(dt, elapsed, this.mosaicTiles);
      this.mosaicTiles.updatePlaster(dt, (tile, status) => {
        if (status === 'warning') {
          this.modals.showToast(`Warning: ${tile.id} plaster drying (<30%)!`, 2600);
        } else if (status === 'locked') {
          this.modals.showToast(`${tile.id} plaster dried — tile locked!`, 3000);
        }
      });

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
      this.renderer.render(this.state, this.physics, this.input.pointer, elapsed, this.mosaicTiles, this.rippleSim);
      this.hud.updateTelemetry(this.state, this.physics, performance.now());
      const eEl = document.getElementById('ripple-energy');
      const cEl = document.getElementById('ripple-cancelled');
      const gEl = document.getElementById('ripple-global-pct');
      const tsEl = document.getElementById('tide-state');
      const tcEl = document.getElementById('tide-countdown');
      if (eEl) eEl.textContent = this.rippleSim.totalEnergy.toFixed(1);
      if (cEl) cEl.textContent = String(this.rippleSim.cancelledCount);
      if (gEl) gEl.textContent = `${this.rippleSim.completionPct || 0}%`;
      if (tsEl) tsEl.textContent = this.rippleSim.tideState;
      if (tcEl) tcEl.textContent = `${Math.ceil(this.rippleSim.tideCountdown)}s`;
      const pEl = document.getElementById('mosaic-plaster-state');
      if (pEl) pEl.textContent = this.mosaicTiles.getPlasterLabel(this.mosaicTiles.getSelected());
      const tEl = document.getElementById('hud-timer');
      if (tEl) {
        const secs = Math.ceil(this.levelTimeLeft);
        const mm = String(Math.floor(secs / 60)).padStart(2, '0');
        const ss = String(secs % 60).padStart(2, '0');
        tEl.textContent = `${mm}:${ss}`;
        tEl.className = 't-value ' + (secs <= 20 ? 'accent-danger' : 'accent-teal');
      }
      const sEl = document.getElementById('hud-score');
      if (sEl) sEl.textContent = String(this.liveScore);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    const app = new FrescoApp();
    global.frescoApp = app;
    app.init().catch((err) => console.error('[FrescoApp] Init error:', err));
  });
})(window);
