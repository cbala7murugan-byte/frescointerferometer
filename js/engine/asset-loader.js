(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class AssetLoader {
    constructor() {
      this.images = new Map();
      this.sprites = new Map();
      this.ready = false;
    }

    loadImage(map, key, src) {
      return new Promise((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          map.set(key, img);
          resolve(img);
        };
        img.onerror = () => {
          console.warn('[AssetLoader] Failed to load:', src);
          resolve(null);
        };
        img.src = src;
      });
    }

    async loadAll() {
      const imageManifest = {
        crest: 'images/crest-emblem.svg',
        benchBg: 'images/optical-bench-bg.svg',
        menuBg: 'images/menu-renaissance-bg.jpg',
        botanical: 'images/fresco-botanical.jpg',
        cloister: 'images/fresco-cloister.jpg',
        celestial: 'images/fresco-celestial.jpg',
        archway: 'images/fresco-archway.jpg',
        loggia: 'images/fresco-loggia.svg',
        hypogeum: 'images/fresco-hypogeum.jpg'
      };

      const spriteManifest = {
        laser: 'sprites/laser-emitter.svg',
        beamSplitter: 'sprites/beam-splitter.svg',
        mirrorRef: 'sprites/mirror-reference.svg',
        mirrorObj: 'sprites/mirror-object.svg',
        ccd: 'sprites/ccd-detector.svg',
        thermalLamp: 'sprites/thermal-lamp.svg',
        piezoShaker: 'sprites/piezo-shaker.svg',
        pinDetachment: 'sprites/pin-detachment.svg',
        pinCrack: 'sprites/pin-crack.svg',
        pinVoid: 'sprites/pin-void.svg'
      };

      const tasks = [];
      for (const [k, v] of Object.entries(imageManifest)) {
        tasks.push(this.loadImage(this.images, k, v));
      }
      for (const [k, v] of Object.entries(spriteManifest)) {
        tasks.push(this.loadImage(this.sprites, k, v));
      }

      await Promise.all(tasks);
      this.ready = true;
      return this;
    }

    getImage(key) {
      return this.images.get(key) || null;
    }

    getSprite(key) {
      return this.sprites.get(key) || null;
    }
  }

  Fresco.AssetLoader = AssetLoader;
})(window);
