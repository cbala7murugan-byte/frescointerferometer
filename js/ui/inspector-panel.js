(function (global) {
  'use strict';

  const Fresco = (global.Fresco = global.Fresco || {});

  class InspectorPanel {
    constructor(onRemovePin) {
      this.onRemovePin = onRemovePin;
      this.listEl = document.getElementById('markers-list');
      this.countEl = document.getElementById('marker-count');
    }

    renderPins(state) {
      if (this.countEl) this.countEl.textContent = String(state.pins.length);
      if (!this.listEl) return;

      this.listEl.innerHTML = '';
      if (state.pins.length === 0) {
        const p = document.createElement('p');
        p.className = 'empty-note';
        p.textContent = 'No defects tagged yet. Use Detach, Crack, or Void pins.';
        this.listEl.appendChild(p);
        return;
      }

      for (const pin of state.pins) {
        const meta = Fresco.CONSTANTS.DEFECT_TYPES[pin.type];
        const row = document.createElement('div');
        row.className = 'marker-item';

        const info = document.createElement('div');
        info.className = 'marker-item-info';
        const dot = document.createElement('span');
        dot.className = `marker-dot ${pin.type}`;
        const label = document.createElement('span');
        label.textContent = `${meta.label} #${pin.id}`;
        info.appendChild(dot);
        info.appendChild(label);

        const del = document.createElement('button');
        del.className = 'marker-del';
        del.title = 'Remove pin';
        del.textContent = '×';
        del.addEventListener('click', () => this.onRemovePin(pin.id));

        row.appendChild(info);
        row.appendChild(del);
        this.listEl.appendChild(row);
      }
    }

    renderReport(specimen, result, frescoAssets) {
      const sealsRow = document.getElementById('report-seals');
      const scoreEl = document.getElementById('report-score');
      const statGrid = document.getElementById('report-stat-grid');
      const noteEl = document.getElementById('report-note');
      const canvas = document.getElementById('report-canvas');

      if (sealsRow) {
        sealsRow.innerHTML = '';
        for (let i = 1; i <= 3; i++) {
          const s = document.createElement('span');
          s.className = 'seal' + (i <= result.seals ? ' earned' : '');
          s.textContent = '★';
          sealsRow.appendChild(s);
        }
      }

      if (scoreEl) scoreEl.textContent = String(result.score);
      if (noteEl) noteEl.textContent = result.note;

      if (statGrid) {
        const stats = [
          ['RECALL', `${result.recallPct}%`],
          ['PRECISION', `${result.precisionPct}%`],
          ['ALIGNMENT', `${result.alignScore}%`],
          ['THERMAL CARE', `${result.thermalScore}%`],
          ['EXACT HITS', `${result.exactHits} / ${specimen.defects.length}`],
          ['FALSE ALARMS', `${result.falseAlarms}`]
        ];
        statGrid.innerHTML = stats
          .map(([k, v]) => `<div class="stat-box"><span>${k}</span><strong>${v}</strong></div>`)
          .join('');
      }

      if (canvas) {
        const ctx = canvas.getContext('2d');
        const w = canvas.width;
        const h = canvas.height;
        ctx.clearRect(0, 0, w, h);

        const img = frescoAssets.getImage(specimen.imageKey);
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, 0, 0, w, h);
        } else {
          ctx.fillStyle = specimen.palette.base;
          ctx.fillRect(0, 0, w, h);
        }

        // Dim overlay for crisp marker contrast
        ctx.fillStyle = 'rgba(10, 14, 19, 0.45)';
        ctx.fillRect(0, 0, w, h);

        // Draw ground-truth defects
        for (const d of specimen.defects) {
          const isMissed = result.missedDefects.includes(d);
          ctx.save();
          ctx.strokeStyle = isMissed ? '#ff5570' : '#3ce6a5';
          ctx.fillStyle = isMissed ? 'rgba(255, 85, 112, 0.22)' : 'rgba(60, 230, 165, 0.16)';
          ctx.lineWidth = 2.4;
          if (d.type === 'crack') {
            ctx.beginPath();
            ctx.moveTo(d.u * w, d.v * h);
            ctx.lineTo(d.u2 * w, d.v2 * h);
            ctx.stroke();
          } else {
            ctx.translate(d.u * w, d.v * h);
            ctx.rotate(d.angle || 0);
            ctx.beginPath();
            ctx.ellipse(0, 0, d.rx * w, d.ry * h, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }

        // Draw player pins with result color
        const colorMap = {
          hit: '#3ce6a5',
          partial: '#ffbc42',
          false: '#8d99a8'
        };
        for (const pr of result.pinResults) {
          const px = pr.pin.u * w;
          const py = pr.pin.v * h;
          ctx.save();
          ctx.fillStyle = colorMap[pr.status] || '#fff';
          ctx.strokeStyle = '#0c1016';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, py, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#0c1016';
          ctx.font = 'bold 9px Consolas, monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(pr.pin.id), px, py + 0.5);
          ctx.restore();
        }
      }
    }
  }

  Fresco.InspectorPanel = InspectorPanel;
})(window);
