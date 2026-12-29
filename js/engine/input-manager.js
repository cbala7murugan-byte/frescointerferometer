(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class InputManager {
    constructor(canvas, bus) {
      this.canvas = canvas;
      this.bus = bus;
      this.pointer = {
        x: 0,
        y: 0,
        down: false,
        button: 0,
        inside: false,
        lastX: 0,
        lastY: 0
      };
      this._bind();
    }

    _toLocal(ev) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: ev.clientX - rect.left,
        y: ev.clientY - rect.top
      };
    }

    _bind() {
      this.canvas.addEventListener('pointerdown', (ev) => {
        const pt = this._toLocal(ev);
        this.pointer.x = pt.x;
        this.pointer.y = pt.y;
        this.pointer.lastX = pt.x;
        this.pointer.lastY = pt.y;
        this.pointer.down = true;
        this.pointer.button = ev.button;
        this.pointer.inside = true;
        try {
          this.canvas.setPointerCapture(ev.pointerId);
        } catch (_) {}
        this.bus.emit('pointer:down', { ...this.pointer, shiftKey: ev.shiftKey });
      });

      this.canvas.addEventListener('pointermove', (ev) => {
        const pt = this._toLocal(ev);
        const dx = pt.x - this.pointer.x;
        const dy = pt.y - this.pointer.y;
        this.pointer.lastX = this.pointer.x;
        this.pointer.lastY = this.pointer.y;
        this.pointer.x = pt.x;
        this.pointer.y = pt.y;
        this.pointer.inside = true;
        this.bus.emit('pointer:move', { ...this.pointer, dx, dy });
      });

      const end = (ev) => {
        const pt = this._toLocal(ev);
        this.pointer.x = pt.x;
        this.pointer.y = pt.y;
        const wasDown = this.pointer.down;
        const btn = this.pointer.button;
        this.pointer.down = false;
        if (wasDown) {
          this.bus.emit('pointer:up', { ...this.pointer, button: btn });
        }
      };

      this.canvas.addEventListener('pointerup', end);
      this.canvas.addEventListener('pointercancel', end);
      this.canvas.addEventListener('pointerleave', () => {
        this.pointer.inside = false;
        this.bus.emit('pointer:leave', {});
      });

      this.canvas.addEventListener('contextmenu', (ev) => {
        ev.preventDefault();
      });

      this.canvas.addEventListener(
        'wheel',
        (ev) => {
          ev.preventDefault();
          const pt = this._toLocal(ev);
          this.bus.emit('pointer:wheel', { x: pt.x, y: pt.y, deltaY: ev.deltaY });
        },
        { passive: false }
      );

      global.addEventListener('keydown', (ev) => {
        if (ev.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ev.target.tagName)) {
          return;
        }
        this.bus.emit('key:down', { key: ev.key.toLowerCase(), code: ev.code, event: ev });
      });
    }
  }

  Fresco.InputManager = InputManager;
})(window);
