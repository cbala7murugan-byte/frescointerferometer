(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class CanvasRenderer {
    constructor(canvas, miniCanvas, viewport, assets, particles, beamAnimator, transitions) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.miniCanvas = miniCanvas;
      this.vp = viewport;
      this.assets = assets;
      this.particles = particles;
      this.transitions = transitions;

      this.frescoPainter = new Fresco.FrescoPainter(assets);
      this.interferogram = new Fresco.InterferogramRenderer(
        Fresco.CONSTANTS.FIELD_W,
        Fresco.CONSTANTS.FIELD_H
      );
      this.benchRenderer = new Fresco.OpticalBenchRenderer(assets, beamAnimator);
      this.menuScene = new Fresco.MenuSceneRenderer(assets);
    }

    render(state, physics, pointer, elapsed) {
      const ctx = this.ctx;
      const vp = this.vp;
      const dpr = vp.dpr;

      if (state.titleActive) {
        ctx.save();
        ctx.scale(dpr, dpr);
        this.menuScene.render(ctx, vp.width, vp.height, elapsed, state.reducedMotion);
        ctx.restore();
        return;
      }

      // Update offscreen interferogram & phase buffers
      this.interferogram.updateBuffers(physics, state, elapsed);
      this.interferogram.drawMiniFeed(this.miniCanvas, state);

      ctx.save();
      ctx.scale(dpr, dpr);

      // Background dark studio gradient
      const bgGrad = ctx.createRadialGradient(
        vp.width * 0.5,
        vp.height * 0.45,
        60,
        vp.width * 0.5,
        vp.height * 0.5,
        Math.max(vp.width, vp.height) * 0.72
      );
      bgGrad.addColorStop(0, '#161c26');
      bgGrad.addColorStop(1, '#080b0f');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, vp.width, vp.height);

      // Subtle architectural blueprint grid
      ctx.strokeStyle = 'rgba(200, 162, 88, 0.04)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < vp.width; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, vp.height);
        ctx.stroke();
      }
      for (let gy = 0; gy < vp.height; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(vp.width, gy);
        ctx.stroke();
      }

      if (state.view === Fresco.CONSTANTS.VIEWS.BENCH) {
        this.benchRenderer.draw(ctx, vp, state, this.interferogram.offscreen);
      } else {
        this._drawFrescoStage(ctx, vp.stageRect, state, pointer, elapsed);
      }

      // Ambient drifting gold dust motes
      this.particles.drawAmbientDust(ctx, vp.width, vp.height, state.wavelength.hex);

      // View switch laser flash
      this.transitions.drawOverlay(ctx, vp.width, vp.height, state.wavelength.hex);

      ctx.restore();
    }

    _drawFrescoStage(ctx, rect, state, pointer, elapsed) {
      this.frescoPainter.drawFrame(ctx, rect);

      if (state.view === Fresco.CONSTANTS.VIEWS.VISIBLE) {
        this.frescoPainter.drawFresco(ctx, rect, state.specimen);
      } else if (state.view === Fresco.CONSTANTS.VIEWS.FRINGE) {
        this.frescoPainter.drawFresco(ctx, rect, state.specimen);
        // Composite live laser interferogram over fresco so surface artistry remains faintly legible
        this.interferogram.drawFringeLayer(ctx, rect, 0.84);
      } else if (state.view === Fresco.CONSTANTS.VIEWS.PHASE) {
        this.interferogram.drawPhaseLayer(ctx, rect);
      } else if (state.view === Fresco.CONSTANTS.VIEWS.SPLIT) {
        const splitX = rect.x + rect.w * state.splitRatio;
        // Left: Visible fresco
        ctx.save();
        ctx.beginPath();
        ctx.rect(rect.x, rect.y, splitX - rect.x, rect.h);
        ctx.clip();
        this.frescoPainter.drawFresco(ctx, rect, state.specimen);
        ctx.restore();

        // Right: Live interferogram
        ctx.save();
        ctx.beginPath();
        ctx.rect(splitX, rect.y, rect.x + rect.w - splitX, rect.h);
        ctx.clip();
        this.frescoPainter.drawFresco(ctx, rect, state.specimen);
        this.interferogram.drawFringeLayer(ctx, rect, 0.88);
        ctx.restore();

        // Brass / laser vertical curtain divider
        ctx.save();
        ctx.strokeStyle = '#f0d693';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(splitX, rect.y - 6);
        ctx.lineTo(splitX, rect.y + rect.h + 6);
        ctx.stroke();

        // Drag knob
        const ky = rect.y + rect.h * 0.5;
        ctx.fillStyle = '#141a23';
        ctx.strokeStyle = '#f0d693';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(splitX, ky, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f0d693';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⇆', splitX, ky + 0.5);

        // Side labels
        ctx.font = 'bold 9.5px Consolas, monospace';
        ctx.fillStyle = 'rgba(240, 214, 147, 0.85)';
        ctx.textAlign = 'left';
        ctx.fillText('VISIBLE FRESCO', rect.x + 12, rect.y + 18);
        ctx.textAlign = 'right';
        ctx.fillText('INTERFEROGRAM', rect.x + rect.w - 12, rect.y + 18);
        ctx.restore();
      }

      // Stage ripples & pin sparks
      this.particles.drawStageEffects(ctx, rect);

      // Subtle scanline sweep shimmer during title screen or interferogram view
      if (state.titleActive || state.view === Fresco.CONSTANTS.VIEWS.FRINGE) {
        const sweepY = rect.y + ((elapsed * 38) % rect.h);
        const sg = ctx.createLinearGradient(0, sweepY - 14, 0, sweepY + 14);
        sg.addColorStop(0, 'transparent');
        sg.addColorStop(0.5, `${state.wavelength.hex}24`);
        sg.addColorStop(1, 'transparent');
        ctx.fillStyle = sg;
        ctx.fillRect(rect.x, sweepY - 14, rect.w, 28);
      }

      // Optional ground truth overlay (Sandbox toggle)
      if (state.revealTruth) {
        this._drawTruthOverlay(ctx, rect, state.specimen);
      }

      // Placed diagnostic pins
      this._drawPins(ctx, rect, state.pins, elapsed);

      // Active tool reticle inside fresco stage
      if (!state.titleActive && pointer.inside && state.cursor.insideStage) {
        this._drawToolCursor(ctx, rect, state, pointer);
      }
    }

    _drawTruthOverlay(ctx, rect, specimen) {
      ctx.save();
      for (const d of specimen.defects) {
        const meta = Fresco.CONSTANTS.DEFECT_TYPES[d.type];
        ctx.strokeStyle = meta.color;
        ctx.fillStyle = `${meta.color}22`;
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        if (d.type === 'crack') {
          ctx.beginPath();
          ctx.moveTo(rect.x + d.u * rect.w, rect.y + d.v * rect.h);
          ctx.lineTo(rect.x + d.u2 * rect.w, rect.y + d.v2 * rect.h);
          ctx.stroke();
        } else {
          ctx.save();
          ctx.translate(rect.x + d.u * rect.w, rect.y + d.v * rect.h);
          ctx.rotate(d.angle || 0);
          ctx.beginPath();
          ctx.ellipse(0, 0, d.rx * rect.w, d.ry * rect.h, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
      ctx.restore();
    }

    _drawPins(ctx, rect, pins, elapsed) {
      for (const pin of pins) {
        const meta = Fresco.CONSTANTS.DEFECT_TYPES[pin.type];
        const px = rect.x + pin.u * rect.w;
        const py = rect.y + pin.v * rect.h;
        const sprite = this.assets.getSprite(meta.sprite);

        ctx.save();
        // Gentle pulsing aura
        const pulse = 1 + 0.14 * Math.sin(elapsed * 3.4 + pin.id);
        ctx.strokeStyle = meta.color;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px, py, 16 * pulse, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = 1;
        if (sprite && sprite.complete && sprite.naturalWidth > 0) {
          ctx.drawImage(sprite, px - 15, py - 15, 30, 30);
        } else {
          ctx.fillStyle = meta.color;
          ctx.beginPath();
          ctx.arc(px, py, 8, 0, Math.PI * 2);
          ctx.fill();
        }

        // Small pin ID pill
        ctx.fillStyle = '#0c1016';
        ctx.beginPath();
        ctx.arc(px + 11, py - 11, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = meta.color;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#ede6d6';
        ctx.font = 'bold 9px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(pin.id), px + 11, py - 10.5);
        ctx.restore();
      }
    }

    _drawToolCursor(ctx, rect, state, pointer) {
      const x = pointer.x;
      const y = pointer.y;
      ctx.save();

      if (state.tool === Fresco.CONSTANTS.TOOLS.THERMAL) {
        const rad = 46;
        const g = ctx.createRadialGradient(x, y, 4, x, y, rad);
        g.addColorStop(0, pointer.down ? 'rgba(255, 168, 72, 0.42)' : 'rgba(255, 168, 72, 0.16)');
        g.addColorStop(1, 'rgba(255, 110, 40, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = pointer.down ? '#ffbe55' : 'rgba(255, 171, 76, 0.6)';
        ctx.lineWidth = pointer.down ? 1.8 : 1.1;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(x, y, rad * 0.72, 0, Math.PI * 2);
        ctx.stroke();
      } else if (state.tool === Fresco.CONSTANTS.TOOLS.PIEZO) {
        ctx.strokeStyle = '#5ce1c6';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.stroke();
      } else if (state.tool === Fresco.CONSTANTS.TOOLS.INSPECT) {
        ctx.strokeStyle = 'rgba(240, 214, 147, 0.75)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(x - 14, y);
        ctx.lineTo(x + 14, y);
        ctx.moveTo(x, y - 14);
        ctx.lineTo(x, y + 14);
        ctx.stroke();
      } else if (state.tool === Fresco.CONSTANTS.TOOLS.ERASE) {
        ctx.strokeStyle = 'rgba(255, 85, 112, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x, y, 15, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  Fresco.CanvasRenderer = CanvasRenderer;
})(window);
