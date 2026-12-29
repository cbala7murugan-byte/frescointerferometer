(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class AudioManager {
    constructor() {
      this.muted = false;
      this.masterVolume = 0.85;
      this.unlocked = false;
      this.elements = new Map();
      this.lastPlayed = new Map();
      this.ctx = null;

      this._manifest = {
        click: { src: 'audio/optical-click.wav', vol: 0.45 },
        pinConfirm: { src: 'audio/pin-confirm.wav', vol: 0.42 },
        pinRemove: { src: 'audio/pin-miss.wav', vol: 0.35 },
        thermal: { src: 'audio/thermal-pulse.wav', vol: 0.25 },
        scan: { src: 'audio/scan-sweep.wav', vol: 0.35 },
        complete: { src: 'audio/level-complete.wav', vol: 0.5 },
        piezo: { src: 'audio/piezo-pulse.wav', vol: 0.45 },
        hum: { src: 'audio/laser-hum.wav', vol: 0.08, loop: true }
      };

      this._preload();
    }

    _preload() {
      for (const [key, cfg] of Object.entries(this._manifest)) {
        const audio = new Audio();
        audio.src = cfg.src;
        audio.preload = 'auto';
        audio.volume = cfg.vol;
        audio.loop = Boolean(cfg.loop);
        this.elements.set(key, audio);
      }
    }

    unlock() {
      if (this.unlocked) return;
      this.unlocked = true;
      try {
        const AC = global.AudioContext || global.webkitAudioContext;
        if (AC && !this.ctx) {
          this.ctx = new AC();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
      } catch (_) {
        // Silent fallback
      }
    }

    setMasterVolume(vol01) {
      this.masterVolume = Fresco.Easing ? Fresco.Easing.clamp(vol01, 0, 1) : Math.max(0, Math.min(1, vol01));
      const hum = this.elements.get('hum');
      if (hum) hum.volume = this._manifest.hum.vol * this.masterVolume;
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      if (this.muted) {
        const hum = this.elements.get('hum');
        if (hum) hum.pause();
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    play(name, minCooldownMs = 60) {
      if (this.muted || !this.unlocked || this.masterVolume <= 0.01) return;
      const now = performance.now();
      const prev = this.lastPlayed.get(name) || 0;
      if (now - prev < minCooldownMs) return;
      this.lastPlayed.set(name, now);

      const base = this.elements.get(name);
      if (!base) return;
      try {
        if (base.loop) {
          if (base.paused) base.play().catch(() => {});
          return;
        }
        const clone = base.cloneNode();
        clone.volume = Math.min(1, this._manifest[name].vol * this.masterVolume);
        clone.play().catch(() => this._synthFallback(name));
      } catch (_) {
        this._synthFallback(name);
      }
    }

    _synthFallback(name) {
      if (!this.ctx || this.muted) return;
      try {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const freqMap = {
          click: 1100,
          pinConfirm: 660,
          pinRemove: 280,
          thermal: 160,
          scan: 520,
          piezo: 240,
          complete: 784
        };
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freqMap[name] || 440, now);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.18);
      } catch (_) {}
    }
  }

  Fresco.AudioManager = AudioManager;
})(window);
