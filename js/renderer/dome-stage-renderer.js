(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  /**
   * Renders an atmospheric Renaissance architectural dome backdrop behind the
   * interactive fresco workbench and optical bench while keeping gameplay objects
   * crisp and high-contrast.
   *
   * Includes:
   * - Coffered vaulted dome architecture & sunlit oculus
   * - Plaster-mosaic decorative wall bands & floor apron
   * - Fluted stone columns, carved cornices & rosette accents
   * - Flanking wooden scaffolding platforms, braces, ladders & swaying ropes
   * - Multiple narrow flowing water ripple channels with caustic reflections
   * - Soft volumetric sunlight shafts, grounded shadows & drifting dust motes
   */
  class DomeStageRenderer {
    constructor() {
      this.ripples = [];
      for (let i = 0; i < 30; i++) {
        this.ripples.push({
          channel: i % 3, // 0 = left, 1 = center, 2 = right
          t: Math.random(),
          speed: 0.14 + Math.random() * 0.12,
          len: 0.25 + Math.random() * 0.35,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    _getChannels(w, h) {
      return [
        { tx: w * 0.32, bx: w * 0.21, tw: 14, bw: 28 },
        { tx: w * 0.5, bx: w * 0.5, tw: 18, bw: 36 },
        { tx: w * 0.68, bx: w * 0.79, tw: 14, bw: 28 }
      ];
    }

    getTileScreenPos(tile, w, h) {
      const floorTop = h * 0.8;
      const ch = this._getChannels(w, h)[tile.channel];
      const y = floorTop + (h - floorTop) * (tile.t * tile.t);
      const x = Fresco.Easing.lerp(ch.tx, ch.bx, tile.t) + (tile.shiftX || 0);
      const size = Math.max(16, Fresco.Easing.lerp(18, 28, tile.t));
      return { x, y, size };
    }

    hitTestTile(sx, sy, w, h, mosaicTiles) {
      if (!mosaicTiles) return null;
      for (let i = mosaicTiles.tiles.length - 1; i >= 0; i--) {
        const tile = mosaicTiles.tiles[i];
        const pos = this.getTileScreenPos(tile, w, h);
        if (Math.hypot(sx - pos.x, sy - pos.y) <= pos.size * 0.95) {
          return tile;
        }
      }
      return null;
    }

    draw(ctx, w, h, elapsed, accentHex, stageRect, mosaicTiles, rippleSim) {
      ctx.save();

      // 1. Warm Renaissance interior stone gradient (kept low-luminance behind stage for contrast)
      const wallGrad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.08,
        30,
        w * 0.5,
        h * 0.45,
        Math.max(w, h) * 0.85
      );
      wallGrad.addColorStop(0, '#3a2e23');
      wallGrad.addColorStop(0.28, '#231c16');
      wallGrad.addColorStop(0.66, '#141314');
      wallGrad.addColorStop(1, '#0b0c0f');
      ctx.fillStyle = wallGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. Coffered dome architecture & glowing oculus at top
      this._drawDomeVault(ctx, w, h, elapsed);

      // 3. Plaster-mosaic upper frieze & arched decorative recesses
      this._drawMosaicFrieze(ctx, w, h);

      // 4. Fluted stone columns framing left & right flanks
      this._drawColumns(ctx, w, h);

      // 5. Floor apron & multiple narrow flowing water ripple channels
      this._drawFloorAndChannels(ctx, w, h, elapsed, mosaicTiles, rippleSim);

      // 5b. Interactive adjustable mosaic tiles positioned along the narrow channels
      if (mosaicTiles) {
        this._drawMosaicTiles(ctx, w, h, elapsed, mosaicTiles);
      }

      // 6. Flanking wooden scaffolding platforms, ladders & cross-braces
      this._drawScaffolding(ctx, w, h, elapsed);

      // 7. Subtle soft darkening cradle directly behind the active fresco frame
      //    so interferogram fringes, pins, and HUD remain razor sharp
      if (stageRect) {
        const pad = 42;
        const gx = stageRect.x + stageRect.w * 0.5;
        const gy = stageRect.y + stageRect.h * 0.5;
        const shade = ctx.createRadialGradient(
          gx,
          gy,
          Math.min(stageRect.w, stageRect.h) * 0.25,
          gx,
          gy,
          Math.max(stageRect.w, stageRect.h) * 0.72 + pad
        );
        shade.addColorStop(0, 'rgba(10, 9, 8, 0.52)');
        shade.addColorStop(1, 'rgba(10, 9, 8, 0)');
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, w, h);
      }

      // 8. Soft volumetric sunlight shafts pouring from the dome oculus
      this._drawVolumetricLight(ctx, w, h, elapsed, accentHex);

      // 9. Edge architectural vignette for depth & framing
      const vig = ctx.createRadialGradient(
        w * 0.5,
        h * 0.48,
        Math.min(w, h) * 0.36,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.72
      );
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(1, 'rgba(6, 5, 5, 0.52)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, w, h);

      ctx.restore();
    }

    _drawDomeVault(ctx, w, h, elapsed) {
      const cx = w * 0.5;
      const horizonY = h * 0.26;
      const rx = Math.max(w * 0.62, 520);
      const ry = h * 0.3;

      ctx.save();
      // Vault arch rim
      ctx.strokeStyle = 'rgba(218, 186, 120, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, horizonY, rx, ry, 0, Math.PI, 0);
      ctx.stroke();

      // Radial coffer ribs converging to the oculus
      const ribCount = 12;
      ctx.strokeStyle = 'rgba(196, 160, 98, 0.14)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i <= ribCount; i++) {
        const ang = Math.PI + (Math.PI * i) / ribCount;
        const xOuter = cx + Math.cos(ang) * rx;
        const yOuter = horizonY + Math.sin(ang) * ry;
        const xInner = cx + Math.cos(ang) * 62;
        const yInner = h * 0.03 + Math.sin(ang) * 16;
        ctx.beginPath();
        ctx.moveTo(xInner, yInner);
        ctx.lineTo(xOuter, yOuter);
        ctx.stroke();
      }

      // Concentric coffer rings
      for (let r = 1; r <= 3; r++) {
        const f = r / 4;
        ctx.strokeStyle = `rgba(204, 168, 102, ${0.18 - r * 0.03})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(
          cx,
          Fresco.Easing.lerp(h * 0.03, horizonY, f),
          Fresco.Easing.lerp(62, rx, f),
          Fresco.Easing.lerp(18, ry, f),
          0,
          Math.PI,
          0
        );
        ctx.stroke();
      }

      // Sunlit oculus aperture
      const ocPulse = 0.92 + 0.08 * Math.sin(elapsed * 0.9);
      const ocGrad = ctx.createRadialGradient(cx, h * 0.02, 6, cx, h * 0.03, 98);
      ocGrad.addColorStop(0, `rgba(255, 244, 206, ${0.55 * ocPulse})`);
      ocGrad.addColorStop(0.5, `rgba(232, 192, 118, ${0.22 * ocPulse})`);
      ocGrad.addColorStop(1, 'rgba(232, 192, 118, 0)');
      ctx.fillStyle = ocGrad;
      ctx.beginPath();
      ctx.ellipse(cx, h * 0.03, 104, 34, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(242, 214, 148, 0.42)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(cx, h * 0.028, 56, 15, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }

    _drawMosaicFrieze(ctx, w, h) {
      const yTop = h * 0.24;
      const bandH = 22;

      ctx.save();
      // Carved stone cornice molding
      ctx.fillStyle = 'rgba(68, 54, 40, 0.55)';
      ctx.fillRect(0, yTop, w, bandH);
      ctx.strokeStyle = 'rgba(218, 184, 116, 0.26)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, yTop);
      ctx.lineTo(w, yTop);
      ctx.moveTo(0, yTop + bandH);
      ctx.lineTo(w, yTop + bandH);
      ctx.stroke();

      // Repeating plaster-mosaic geometric diamond & rosette motif
      const step = 36;
      for (let x = 18; x < w; x += step) {
        const isAlt = Math.floor(x / step) % 2 === 0;
        ctx.fillStyle = isAlt ? 'rgba(92, 148, 158, 0.28)' : 'rgba(182, 102, 72, 0.24)';
        ctx.beginPath();
        ctx.moveTo(x, yTop + 4);
        ctx.lineTo(x + 8, yTop + bandH * 0.5);
        ctx.lineTo(x, yTop + bandH - 4);
        ctx.lineTo(x - 8, yTop + bandH * 0.5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(240, 212, 142, 0.36)';
        ctx.beginPath();
        ctx.arc(x, yTop + bandH * 0.5, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawColumns(ctx, w, h) {
      const colPositions = [w * 0.045, w * 0.955];
      const colW = Math.max(24, Math.min(44, w * 0.04));
      const topY = h * 0.14;
      const botY = h * 0.88;

      ctx.save();
      for (const cx of colPositions) {
        const x = cx - colW * 0.5;
        // Cylindrical travertine shading
        const cg = ctx.createLinearGradient(x, 0, x + colW, 0);
        cg.addColorStop(0, '#1d1712');
        cg.addColorStop(0.28, '#4e3f30');
        cg.addColorStop(0.55, '#685540');
        cg.addColorStop(0.82, '#352a20');
        cg.addColorStop(1, '#14100d');
        ctx.fillStyle = cg;
        ctx.fillRect(x, topY, colW, botY - topY);

        // Vertical fluting grooves
        ctx.strokeStyle = 'rgba(16, 12, 8, 0.38)';
        ctx.lineWidth = 1;
        for (let f = 1; f < 5; f++) {
          const fx = x + (colW * f) / 5;
          ctx.beginPath();
          ctx.moveTo(fx, topY + 14);
          ctx.lineTo(fx, botY - 12);
          ctx.stroke();
        }

        // Decorative capital & base plinth
        ctx.fillStyle = '#5c4935';
        ctx.strokeStyle = 'rgba(232, 198, 126, 0.35)';
        ctx.lineWidth = 1;
        ctx.fillRect(x - 6, topY - 10, colW + 12, 14);
        ctx.strokeRect(x - 6, topY - 10, colW + 12, 14);

        ctx.fillRect(x - 6, botY - 4, colW + 12, 14);
        ctx.strokeRect(x - 6, botY - 4, colW + 12, 14);
      }
      ctx.restore();
    }

    _drawFloorAndChannels(ctx, w, h, elapsed, mosaicTiles, rippleSim) {
      const floorTop = h * 0.8;
      const floorH = h - floorTop;

      ctx.save();
      // Carved marble courtyard floor apron
      const fg = ctx.createLinearGradient(0, floorTop, 0, h);
      fg.addColorStop(0, '#1e1a16');
      fg.addColorStop(1, '#0e1114');
      ctx.fillStyle = fg;
      ctx.fillRect(0, floorTop, w, floorH);

      // Subtle floor stone slab perspective lines
      ctx.strokeStyle = 'rgba(218, 186, 120, 0.1)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 8; i++) {
        const bx = (w * i) / 8;
        const tx = w * 0.5 + (bx - w * 0.5) * 0.62;
        ctx.beginPath();
        ctx.moveTo(tx, floorTop);
        ctx.lineTo(bx, h);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, floorTop);
      ctx.lineTo(w, floorTop);
      ctx.stroke();

      // Three narrow flowing water ripple channels (left, center, right)
      const channels = this._getChannels(w, h);

      for (const ch of channels) {
        // Recessed stone channel border
        ctx.fillStyle = '#0e191c';
        ctx.beginPath();
        ctx.moveTo(ch.tx - ch.tw * 0.5 - 3, floorTop);
        ctx.lineTo(ch.tx + ch.tw * 0.5 + 3, floorTop);
        ctx.lineTo(ch.bx + ch.bw * 0.5 + 4, h);
        ctx.lineTo(ch.bx - ch.bw * 0.5 - 4, h);
        ctx.closePath();
        ctx.fill();

        // Reflective turquoise water surface
        const wg = ctx.createLinearGradient(0, floorTop, 0, h);
        wg.addColorStop(0, 'rgba(34, 98, 108, 0.65)');
        wg.addColorStop(0.55, 'rgba(42, 134, 142, 0.58)');
        wg.addColorStop(1, 'rgba(20, 74, 86, 0.78)');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.moveTo(ch.tx - ch.tw * 0.5, floorTop);
        ctx.lineTo(ch.tx + ch.tw * 0.5, floorTop);
        ctx.lineTo(ch.bx + ch.bw * 0.5, h);
        ctx.lineTo(ch.bx - ch.bw * 0.5, h);
        ctx.closePath();
        ctx.fill();

        // Gold lip highlights along channel edges
        ctx.strokeStyle = 'rgba(232, 198, 126, 0.34)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ch.tx - ch.tw * 0.5, floorTop);
        ctx.lineTo(ch.bx - ch.bw * 0.5, h);
        ctx.moveTo(ch.tx + ch.tw * 0.5, floorTop);
        ctx.lineTo(ch.bx + ch.bw * 0.5, h);
        ctx.stroke();
      }

      // Glowing designated channel entry points at the upstream edge
      for (let idx = 0; idx < channels.length; idx++) {
        const ch = channels[idx];
        const pulse = 0.72 + 0.28 * Math.sin(elapsed * 2.8 + idx * 1.4);
        const eg = ctx.createRadialGradient(ch.tx, floorTop + 2, 1, ch.tx, floorTop + 2, ch.tw * 1.15);
        eg.addColorStop(0, `rgba(176, 250, 240, ${(0.58 * pulse).toFixed(3)})`);
        eg.addColorStop(0.5, `rgba(92, 225, 198, ${(0.22 * pulse).toFixed(3)})`);
        eg.addColorStop(1, 'rgba(92, 225, 198, 0)');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(ch.tx, floorTop + 2, ch.tw * 1.15, 0, Math.PI * 2);
        ctx.fill();
      }

      // Interconnected cross-channel bridge conduits linking West ↔ Center ↔ East
      const bridgeTs = [0.44, 0.76];
      ctx.save();
      for (const bt of bridgeTs) {
        const by = floorTop + (h - floorTop) * (bt * bt);
        const x0 = Fresco.Easing.lerp(channels[0].tx, channels[0].bx, bt);
        const x2 = Fresco.Easing.lerp(channels[2].tx, channels[2].bx, bt);
        ctx.strokeStyle = 'rgba(42, 134, 142, 0.45)';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(x0, by);
        ctx.lineTo(x2, by);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(232, 198, 126, 0.32)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x0, by - 3);
        ctx.lineTo(x2, by - 3);
        ctx.moveTo(x0, by + 3);
        ctx.lineTo(x2, by + 3);
        ctx.stroke();
      }
      ctx.restore();

      // Animated flowing ripples driven by RippleSimulation (or fallback array)
      ctx.globalCompositeOperation = 'screen';
      const activeRipples = rippleSim ? rippleSim.ripples : this.ripples;
      for (const rp of activeRipples) {
        const ch = channels[rp.channel];
        if (!ch) continue;

        let t = rp.t;
        let dirOffset = rp.dirOffset || 0;
        let phaseOffset = rp.phaseOffset || 0;
        let strength = rp.strength !== undefined ? rp.strength : 1;
        let widthScale = rp.widthScale !== undefined ? rp.widthScale : (rp.len || 0.35);

        if (!rippleSim) {
          t = (rp.t + elapsed * rp.speed * 0.35) % 1;
          if (mosaicTiles) {
            const mod = mosaicTiles.sampleChannelMod(rp.channel, t);
            dirOffset = mod.dirOffset;
            phaseOffset = mod.phaseOffset;
            strength = mod.strengthMul;
          }
        }

        const y = floorTop + (h - floorTop) * (t * t);
        const cx = Fresco.Easing.lerp(ch.tx, ch.bx, t) + dirOffset;
        const halfW = Fresco.Easing.lerp(ch.tw, ch.bw, t) * 0.44 * widthScale * Math.min(1.65, 0.72 + strength * 0.32);
        const alpha = Math.min(0.9, Math.sin(Math.max(0, Math.min(1, t)) * Math.PI) * 0.42 * strength);
        const wobble = Math.sin(elapsed * 3.2 + rp.phase + phaseOffset) * (1.35 * Math.min(2.0, strength));
        const isReverse = rp.dir !== undefined && rp.dir < 0;

        ctx.strokeStyle = isReverse
          ? `rgba(255, 206, 132, ${alpha.toFixed(3)})`
          : t > 0.38
            ? `rgba(128, 244, 232, ${alpha.toFixed(3)})`
            : `rgba(255, 228, 160, ${(alpha * 0.92).toFixed(3)})`;
        ctx.lineWidth = (1 + t * 1.25) * Math.min(1.65, Math.max(0.7, strength * 0.85));
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx - halfW, y + wobble);
        ctx.quadraticCurveTo(cx, y - wobble, cx + halfW, y + wobble * 0.55);
        ctx.stroke();
      }

      // Destructive cancellation burst feedback rings
      if (rippleSim && rippleSim.cancelEvents) {
        for (const ev of rippleSim.cancelEvents) {
          const ch = channels[ev.channel];
          if (!ch) continue;
          const p = ev.age / ev.maxAge;
          const y = floorTop + (h - floorTop) * (ev.t * ev.t);
          const cx = Fresco.Easing.lerp(ch.tx, ch.bx, ev.t);
          const rad = (8 + p * 28) * (0.85 + ev.quality * 0.45);
          const alpha = (1 - p) * (0.65 + ev.quality * 0.3);

          ctx.strokeStyle = `rgba(126, 255, 224, ${alpha.toFixed(3)})`;
          ctx.lineWidth = 2.2 * (1 - p * 0.6);
          ctx.beginPath();
          ctx.ellipse(cx, y, rad, rad * 0.42, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 246, 204, ${(alpha * 0.6).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(cx, y, Math.max(1.5, 4.5 * (1 - p)), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }

    _drawMosaicTiles(ctx, w, h, elapsed, mosaicTiles) {
      const selected = mosaicTiles.getSelected();
      const effectColors = {
        direction: '#f0d693',
        phase: '#5ce1e6',
        strength: '#ffab4c'
      };

      ctx.save();
      for (const tile of mosaicTiles.tiles) {
        const pos = this.getTileScreenPos(tile, w, h);
        const isSel = selected && selected.id === tile.id;
        const color = effectColors[tile.effect] || '#f0d693';
        const rad = (tile.orientationDeg * Math.PI) / 180;

        ctx.save();
        ctx.translate(pos.x, pos.y);

        // Selection glow ring
        if (isSel) {
          const pulse = 1 + 0.14 * Math.sin(elapsed * 4.2);
          ctx.strokeStyle = '#fae3a0';
          ctx.lineWidth = 2;
          ctx.globalAlpha = 0.85;
          ctx.beginPath();
          ctx.arc(0, 0, pos.size * 0.86 * pulse, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        // Lime-plaster drying progress arc around each tile
        const plaster = tile.plaster !== undefined ? tile.plaster : 1;
        const arcColor = plaster <= 0
          ? 'rgba(130, 138, 150, 0.55)'
          : plaster <= 0.3
            ? '#ff5570'
            : plaster <= 0.55
              ? '#ffab4c'
              : '#5ce1c6';
        ctx.strokeStyle = arcColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, pos.size * 0.72, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.02, plaster));
        ctx.stroke();

        // Rotated ornate mosaic diamond/square tile
        ctx.rotate(rad);
        const hs = pos.size * 0.5;
        ctx.fillStyle = isSel ? '#2d261c' : '#1b2027';
        ctx.strokeStyle = isSel ? '#fae3a0' : color;
        ctx.lineWidth = isSel ? 2 : 1.4;
        ctx.fillRect(-hs, -hs, pos.size, pos.size);
        ctx.strokeRect(-hs, -hs, pos.size, pos.size);

        // Orientation directional notch inside tile
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(0, -hs + 2);
        ctx.lineTo(4, -hs + 8);
        ctx.lineTo(-4, -hs + 8);
        ctx.closePath();
        ctx.fill();

        // Center brass jewel
        ctx.beginPath();
        ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Subtle tile ID badge
        ctx.save();
        ctx.fillStyle = isSel ? '#fae3a0' : 'rgba(237, 230, 214, 0.75)';
        ctx.font = 'bold 8.5px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(tile.id, pos.x, pos.y + pos.size * 0.88 + 6);
        ctx.restore();
      }
      ctx.restore();
    }

    _drawScaffolding(ctx, w, h, elapsed) {
      // Subtle timber scaffolding towers hugging far left & right edges
      const towerW = Math.max(46, Math.min(78, w * 0.068));
      const topY = h * 0.18;
      const botY = h * 0.87;
      const sway = Math.sin(elapsed * 1.05) * 2.5;

      const drawTower = (xStart, side) => {
        ctx.save();
        ctx.strokeStyle = 'rgba(116, 78, 44, 0.62)';
        ctx.lineWidth = 3.5;

        const xInner = xStart + (side < 0 ? towerW : 0);
        const xOuter = xStart + (side < 0 ? 0 : towerW);

        // Vertical timber posts
        ctx.beginPath();
        ctx.moveTo(xOuter, topY);
        ctx.lineTo(xOuter, botY);
        ctx.moveTo(xInner, topY + 12);
        ctx.lineTo(xInner, botY);
        ctx.stroke();

        // Horizontal wooden plank platforms
        const levels = [0.34, 0.56, 0.76];
        for (const lv of levels) {
          const ly = h * lv;
          ctx.fillStyle = 'rgba(84, 54, 28, 0.72)';
          ctx.fillRect(Math.min(xOuter, xInner) - 4, ly - 3, towerW + 8, 6);
          ctx.strokeStyle = 'rgba(204, 158, 96, 0.25)';
          ctx.lineWidth = 1;
          ctx.strokeRect(Math.min(xOuter, xInner) - 4, ly - 3, towerW + 8, 6);
        }

        // Diagonal cross-braces
        ctx.strokeStyle = 'rgba(98, 64, 34, 0.52)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(xOuter, h * 0.34);
        ctx.lineTo(xInner, h * 0.56);
        ctx.moveTo(xInner, h * 0.34);
        ctx.lineTo(xOuter, h * 0.56);
        ctx.moveTo(xOuter, h * 0.56);
        ctx.lineTo(xInner, h * 0.76);
        ctx.stroke();

        // Gently swaying pulley rope
        const rx = xInner + (side < 0 ? 10 : -10);
        ctx.strokeStyle = 'rgba(218, 188, 134, 0.34)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(rx, topY + 16);
        ctx.quadraticCurveTo(rx + sway, h * 0.45, rx + sway * 1.4, h * 0.62);
        ctx.stroke();

        ctx.restore();
      };

      drawTower(6, -1);
      drawTower(w - towerW - 6, 1);
    }

    _drawVolumetricLight(ctx, w, h, elapsed, accentHex) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const ocX = w * 0.5;
      const ocY = h * 0.02;
      const drift = Math.sin(elapsed * 0.38) * 22;

      const beams = [
        { shift: -220 + drift * 0.6, topW: 16, botW: 120, alpha: 0.065 },
        { shift: drift * 0.85, topW: 24, botW: 165, alpha: 0.085 },
        { shift: 220 + drift * 0.6, topW: 16, botW: 120, alpha: 0.06 }
      ];

      for (const b of beams) {
        const g = ctx.createLinearGradient(ocX, ocY, ocX + b.shift, h * 0.9);
        g.addColorStop(0, `rgba(255, 238, 186, ${b.alpha * 1.6})`);
        g.addColorStop(0.55, `rgba(232, 194, 114, ${b.alpha * 0.65})`);
        g.addColorStop(1, 'rgba(232, 194, 114, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(ocX - b.topW, ocY);
        ctx.lineTo(ocX + b.topW, ocY);
        ctx.lineTo(ocX + b.shift + b.botW, h * 0.96);
        ctx.lineTo(ocX + b.shift - b.botW, h * 0.96);
        ctx.closePath();
        ctx.fill();
      }

      // Very subtle accent laser-bounce reflection along top edge
      const lg = ctx.createLinearGradient(0, 0, w, 0);
      lg.addColorStop(0, 'transparent');
      lg.addColorStop(0.5, `${accentHex}1c`);
      lg.addColorStop(1, 'transparent');
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, w, 2);

      ctx.restore();
    }
  }

  Fresco.DomeStageRenderer = DomeStageRenderer;
})(window);
