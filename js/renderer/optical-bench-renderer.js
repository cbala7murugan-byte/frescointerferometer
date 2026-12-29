(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class OpticalBenchRenderer {
    constructor(assets, beamAnimator) {
      this.assets = assets;
      this.beamAnimator = beamAnimator;
      this.benchRect = { x: 40, y: 70, w: 800, h: 460 };
    }

    computeRect(vp) {
      const padX = Math.max(28, vp.width * 0.05);
      const availW = vp.width - padX * 2;
      const availH = vp.height - 122;
      this.benchRect = {
        x: padX,
        y: 66,
        w: availW,
        h: availH
      };
      return this.benchRect;
    }

    toScreen(pt) {
      const r = this.benchRect;
      return {
        x: r.x + pt.x * r.w,
        y: r.y + pt.y * r.h
      };
    }

    hitTest(sx, sy, state) {
      const handles = ['splitter', 'refMirror', 'objMirror'];
      for (const id of handles) {
        const p = this.toScreen(state.bench[id]);
        if (Math.hypot(sx - p.x, sy - p.y) < 38) {
          return id;
        }
      }
      return null;
    }

    draw(ctx, vp, state, interferogramCanvas) {
      const r = this.computeRect(vp);
      const bg = this.assets.getImage('benchBg');
      const colorHex = state.wavelength.hex;
      const wlNm = state.wavelength.nm;

      ctx.save();
      // Draw breadboard background
      if (bg && bg.complete && bg.naturalWidth > 0) {
        ctx.drawImage(bg, r.x, r.y, r.w, r.h);
      } else {
        ctx.fillStyle = '#11161d';
        ctx.fillRect(r.x, r.y, r.w, r.h);
      }

      // Breadboard brass border
      ctx.strokeStyle = 'rgba(200, 162, 88, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(r.x, r.y, r.w, r.h);

      const laserP = this.toScreen(state.bench.laser);
      const splitP = this.toScreen(state.bench.splitter);
      const refP = this.toScreen(state.bench.refMirror);
      const objP = this.toScreen(state.bench.objMirror);
      const ccdP = this.toScreen(state.bench.ccd);

      // Subtle ideal alignment guide lines
      ctx.save();
      ctx.setLineDash([4, 6]);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
      ctx.lineWidth = 1;
      const idealSplit = this.toScreen({ x: 0.44, y: 0.54 });
      ctx.beginPath();
      ctx.moveTo(laserP.x, laserP.y);
      ctx.lineTo(this.toScreen({ x: 0.78, y: 0.54 }).x, idealSplit.y);
      ctx.moveTo(idealSplit.x, this.toScreen({ x: 0.44, y: 0.22 }).y);
      ctx.lineTo(ccdP.x, ccdP.y);
      ctx.stroke();
      ctx.restore();

      // Animated coherent laser beams (Michelson interferometer arms!)
      const vis = state.visibility;
      // 1. Laser → Beam Splitter
      this.beamAnimator.drawCoherentBeam(ctx, laserP.x + 36, laserP.y, splitP.x, splitP.y, colorHex, 1.0, wlNm);
      // 2. Beam Splitter → Reference Mirror (and reflected back)
      this.beamAnimator.drawCoherentBeam(ctx, splitP.x, splitP.y, refP.x, refP.y + 8, colorHex, 0.72, wlNm);
      // 3. Beam Splitter → Object Mirror / Fresco Sample
      this.beamAnimator.drawCoherentBeam(ctx, splitP.x, splitP.y, objP.x - 10, objP.y, colorHex, 0.72, wlNm);
      // 4. Combined Re-interference Arm → CCD Detector
      this.beamAnimator.drawCoherentBeam(ctx, splitP.x, splitP.y, ccdP.x, ccdP.y - 22, colorHex, 0.5 + vis * 0.5, wlNm);

      // Mini fresco target mounted behind object mirror
      const targetX = objP.x + 28;
      const targetY = objP.y - 54;
      if (targetX + 30 < r.x + r.w) {
        ctx.fillStyle = '#251e18';
        ctx.strokeStyle = 'rgba(200, 162, 88, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.fillRect(targetX, targetY, 16, 108);
        ctx.strokeRect(targetX, targetY, 16, 108);
      }

      // Draw optical component sprites
      this._drawSprite(ctx, 'laser', laserP.x, laserP.y, 104, 66, 0, 'LASER SOURCE', false);
      this._drawSprite(ctx, 'beamSplitter', splitP.x, splitP.y, 76, 76, state.bench.splitter.angle + Math.PI / 4, 'BEAM SPLITTER', true, state.bench.dragging === 'splitter');
      this._drawSprite(ctx, 'mirrorRef', refP.x, refP.y, 82, 42, state.bench.refMirror.angle, 'REFERENCE + PIEZO', true, state.bench.dragging === 'refMirror');
      this._drawSprite(ctx, 'mirrorObj', objP.x, objP.y, 82, 42, state.bench.objMirror.angle, 'FRESCO ARM', true, state.bench.dragging === 'objMirror');
      this._drawSprite(ctx, 'ccd', ccdP.x, ccdP.y, 82, 68, 0, 'CCD DETECTOR', false);

      // Live alignment status card inside bench bottom-right
      const boxW = 196;
      const boxH = 128;
      const bx = r.x + r.w - boxW - 18;
      const by = r.y + r.h - boxH - 18;
      ctx.fillStyle = 'rgba(10, 14, 19, 0.88)';
      ctx.strokeStyle = vis > 0.9 ? 'rgba(92, 225, 198, 0.65)' : 'rgba(200, 162, 88, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.fillRect(bx, by, boxW, boxH);
      ctx.strokeRect(bx, by, boxW, boxH);

      if (interferogramCanvas) {
        ctx.drawImage(interferogramCanvas, bx + 8, by + 24, boxW - 16, boxH - 32);
      }
      ctx.fillStyle = vis > 0.9 ? '#5ce1c6' : '#f0d693';
      ctx.font = 'bold 10px Consolas, monospace';
      ctx.fillText(`INTERFERENCE LOCK · ${Math.round(vis * 100)}%`, bx + 10, by + 15);

      ctx.fillStyle = 'rgba(237, 230, 214, 0.65)';
      ctx.font = '11px "Segoe UI", sans-serif';
      ctx.fillText('Drag the three highlighted optics to maximize visibility. Press "Align" for auto-calibration.', r.x + 18, r.y + 24);

      ctx.restore();
    }

    _drawSprite(ctx, key, x, y, w, h, rot, label, draggable, active) {
      const sprite = this.assets.getSprite(key);
      ctx.save();
      ctx.translate(x, y);

      if (draggable) {
        ctx.strokeStyle = active ? '#5ce1c6' : 'rgba(240, 214, 147, 0.35)';
        ctx.lineWidth = active ? 2 : 1.2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(w, h) * 0.52, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.rotate(rot);
      if (sprite && sprite.complete && sprite.naturalWidth > 0) {
        ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
      } else {
        ctx.fillStyle = '#2c3543';
        ctx.fillRect(-w * 0.4, -h * 0.4, w * 0.8, h * 0.8);
      }
      ctx.rotate(-rot);

      ctx.fillStyle = active ? '#5ce1c6' : 'rgba(237, 230, 214, 0.78)';
      ctx.font = 'bold 9.5px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(label, 0, Math.max(w, h) * 0.55 + 14);
      ctx.restore();
    }
  }

  Fresco.OpticalBenchRenderer = OpticalBenchRenderer;
})(window);
