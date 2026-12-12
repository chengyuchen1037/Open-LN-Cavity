/**
 * Open-LN-Cavity — HiDPI Scientific Canvas Renderer
 *
 * Renders:
 * 1. Main 4x1 vertically stacked time-domain figure sharing a real-time horizontal
 *    time axis (default: 2 laser scan periods) with a live current-time vertical line:
 *      Row 1: Laser wavelength detuning Delta_lambda_L(t) [pm]
 *      Row 2: Temperature-induced resonance shift Delta_lambda_th(t) [pm]
 *      Row 3: Space-charge (photorefractive) resonance shift Delta_lambda_PR(t) [pm]
 *      Row 4: Normalized cavity transmission T(t)
 * 2. Top-right real-time WGM microcavity transmission spectrum status window:
 *      - Centered strictly at cold-cavity resonance (Delta_lambda = 0)
 *      - Dashed curve: Cold-cavity Lorentzian lineshape (showing cold linewidth)
 *      - Solid curve: Real-time shifted Lorentzian lineshape (thermal + PR superposition)
 *      - Vertical line: Current laser wavelength position
 *      - XY Trajectory: Real-time generated transmission trace (X = Delta_lambda_L, Y = T)
 */
(function (root) {
  'use strict';

  const THEMES = {
    light: {
      canvasBg: '#FCFBF8',
      plotBg: '#FFFFFF',
      plotAltBg: '#FAF8F4',
      holdBand: 'rgba(197, 139, 42, 0.065)',
      downBand: 'rgba(46, 111, 149, 0.03)',
      border: '#DFDAD0',
      grid: '#EFECE5',
      zeroLine: '#C9C2B6',
      textPrimary: '#1F1E1D',
      textSecondary: '#6B6660',
      textMuted: '#948E86',
      cursorLine: '#D97757',
      cursorGlow: 'rgba(217, 119, 87, 0.18)',
      cursorBadgeBg: '#1F1E1D',
      cursorBadgeText: '#FAF9F6',
      laserStroke: '#6E4E32',
      laserPreview: 'rgba(110, 78, 50, 0.24)',
      resRefStroke: 'rgba(140, 110, 160, 0.55)',
      thermalStroke: '#D97757',
      thermalFill: 'rgba(217, 119, 87, 0.14)',
      prStroke: '#2E6F95',
      prFill: 'rgba(46, 111, 149, 0.14)',
      transStroke: '#1F1E1D',
      transFill: 'rgba(31, 30, 29, 0.055)',
      ghostAlpha: 0.18,
      coldLorentz: '#8C857B',
      hotLorentz: '#1F1E1D',
      hotLorentzFill: 'rgba(217, 119, 87, 0.07)',
      laserVertical: '#D97757',
      traceUp: '#D97757',
      traceHold: '#C58B2A',
      traceDown: '#2E6F95',
      disabledPillBg: '#F3F0EA',
      disabledPillText: '#7D776F'
    },
    dark: {
      canvasBg: '#1C1B1A',
      plotBg: '#232220',
      plotAltBg: '#201F1D',
      holdBand: 'rgba(224, 169, 74, 0.08)',
      downBand: 'rgba(88, 153, 196, 0.045)',
      border: '#3A3733',
      grid: '#2D2B28',
      zeroLine: '#4D4943',
      textPrimary: '#F2EFE9',
      textSecondary: '#A8A29A',
      textMuted: '#78736C',
      cursorLine: '#E28465',
      cursorGlow: 'rgba(226, 132, 101, 0.22)',
      cursorBadgeBg: '#E28465',
      cursorBadgeText: '#1C1B1A',
      laserStroke: '#D6B28E',
      laserPreview: 'rgba(214, 178, 142, 0.25)',
      resRefStroke: 'rgba(186, 156, 212, 0.55)',
      thermalStroke: '#E28465',
      thermalFill: 'rgba(226, 132, 101, 0.17)',
      prStroke: '#5899C4',
      prFill: 'rgba(88, 153, 196, 0.17)',
      transStroke: '#F2EFE9',
      transFill: 'rgba(242, 239, 233, 0.07)',
      ghostAlpha: 0.2,
      coldLorentz: '#8A847B',
      hotLorentz: '#F2EFE9',
      hotLorentzFill: 'rgba(226, 132, 101, 0.1)',
      laserVertical: '#E28465',
      traceUp: '#E28465',
      traceHold: '#E0A94A',
      traceDown: '#5899C4',
      disabledPillBg: '#2E2C29',
      disabledPillText: '#9E9890'
    }
  };

  const FONT_SANS = '"Inter", "Segoe UI", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';
  const FONT_MONO = '"JetBrains Mono", "Cascadia Mono", "Consolas", monospace';

  function setupHiDPICanvas(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(200, Math.floor(rect.width));
    const height = Math.max(160, Math.floor(rect.height));
    const targetW = Math.floor(width * dpr);
    const targetH = Math.floor(height * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, width, height, dpr };
  }

  function niceRange(minVal, maxVal, minSpan, includeZero) {
    let lo = minVal;
    let hi = maxVal;
    if (includeZero) {
      lo = Math.min(lo, 0);
      hi = Math.max(hi, 0);
    }
    let span = hi - lo;
    if (span < minSpan) {
      const mid = 0.5 * (hi + lo);
      lo = mid - 0.5 * minSpan;
      hi = mid + 0.5 * minSpan;
      if (includeZero) {
        if (lo > 0) lo = -0.1 * minSpan;
        if (hi < 0) hi = 0.1 * minSpan;
      }
      span = hi - lo;
    }
    const pad = 0.12 * span;
    return [lo - pad, hi + pad];
  }

  function generateTicks(min, max, count) {
    const span = max - min;
    if (!(span > 0)) return [min];
    const rawStep = span / Math.max(2, count);
    const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const norm = rawStep / mag;
    let step;
    if (norm < 1.5) step = 1 * mag;
    else if (norm < 3.2) step = 2 * mag;
    else if (norm < 7.0) step = 5 * mag;
    else step = 10 * mag;

    const start = Math.ceil(min / step) * step;
    const ticks = [];
    for (let v = start; v <= max + 1e-9 * step; v += step) {
      ticks.push(Math.abs(v) < 1e-10 ? 0 : Number(v.toPrecision(10)));
    }
    return ticks;
  }

  function formatNum(v, decimals) {
    if (Math.abs(v) < 1e-9) return (0).toFixed(decimals);
    return v.toFixed(decimals);
  }

  class OpenLNCavityCharts {
    constructor(timeCanvas, spectrumCanvas) {
      this.timeCanvas = timeCanvas;
      this.spectrumCanvas = spectrumCanvas;
      this.themeName = 'light';
      this.lang = 'zh';
      this.hoverTimeWindowMs = null;

      // Per-subplot Y-axis pan offsets (constant span) for the 4x1 figure
      this.yPanOffsets = [0.0, 0.0, 0.0, 0.0];
      this._yWheelBoxes = [];
      this._xWheelBox = null;
      this._activeDrag = null;

      // Callbacks wired by OpenLNCavityApp
      this.onSpectrumCenterChange = null;
      this.onRequestRender = null;

      this._bindInteractions();
    }

    setTheme(themeName) {
      this.themeName = THEMES[themeName] ? themeName : 'light';
    }

    setLanguage(lang) {
      this.lang = lang === 'en' ? 'en' : 'zh';
    }

    _t() {
      return root.OpenLNCavityI18n.getStrings(this.lang);
    }

    resetAxisSmoothing() {
      // Axis base spans are deterministically computed from estimateDetuningBounds
    }

    resetYPanOffsets() {
      this.yPanOffsets = [0.0, 0.0, 0.0, 0.0];
    }

    _hitBox(box, x, y) {
      return Boolean(box && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h);
    }

    _triggerRender() {
      if (typeof this.onRequestRender === 'function') {
        this.onRequestRender();
      }
    }

    _bindInteractions() {
      // 1) Left 4x1 Canvas: Hover crosshair + Per-subplot Y-axis constant-span pan wheel & drag
      if (this.timeCanvas) {
        this.timeCanvas.addEventListener('mousemove', (e) => {
          const rect = this.timeCanvas.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;

          if (this._activeDrag && this._activeDrag.kind === 'y') {
            const d = this._activeDrag;
            const dy = y - d.startY;
            // Dragging wheel upward (dy < 0) shifts axis window upward (+offset), span unchanged
            this.yPanOffsets[d.rowIdx] =
              d.startOffset - (dy / Math.max(24, d.wheelH)) * (0.9 * d.baseSpan);
            this._triggerRender();
            return;
          }

          let overWheel = false;
          let overReset = false;
          for (let i = 0; i < this._yWheelBoxes.length; i++) {
            const b = this._yWheelBoxes[i];
            if (!b) continue;
            if (this._hitBox(b.reset, x, y)) overReset = true;
            else if (this._hitBox(b.wheel, x, y)) overWheel = true;
          }
          this.timeCanvas.style.cursor = overReset
            ? 'pointer'
            : overWheel
            ? 'ns-resize'
            : 'default';

          if (this._lastTimeLayout) {
            const { left, plotW, window_ms } = this._lastTimeLayout;
            if (x >= left && x <= left + plotW) {
              this.hoverTimeWindowMs = ((x - left) / plotW) * window_ms;
            } else {
              this.hoverTimeWindowMs = null;
            }
          }
        });

        this.timeCanvas.addEventListener('mouseleave', () => {
          this.hoverTimeWindowMs = null;
          if (!this._activeDrag) {
            this.timeCanvas.style.cursor = 'default';
          }
        });

        this.timeCanvas.addEventListener(
          'wheel',
          (e) => {
            if (!this._yWheelBoxes.length) return;
            const rect = this.timeCanvas.getBoundingClientRect();
            const y = e.clientY - rect.top;
            for (let i = 0; i < this._yWheelBoxes.length; i++) {
              const b = this._yWheelBoxes[i];
              if (b && y >= b.yTop - 3 && y <= b.yBottom + 3) {
                e.preventDefault();
                const stepFrac = e.shiftKey ? 0.02 : 0.07;
                const dir = e.deltaY < 0 ? 1 : -1;
                this.yPanOffsets[i] += dir * stepFrac * b.baseSpan;
                this._triggerRender();
                return;
              }
            }
          },
          { passive: false }
        );

        this.timeCanvas.addEventListener('mousedown', (e) => {
          if (e.button !== 0) return;
          const rect = this.timeCanvas.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          for (let i = 0; i < this._yWheelBoxes.length; i++) {
            const b = this._yWheelBoxes[i];
            if (!b) continue;
            if (this._hitBox(b.reset, x, y)) {
              this.yPanOffsets[i] = 0.0;
              this._triggerRender();
              return;
            }
            if (this._hitBox(b.wheel, x, y)) {
              e.preventDefault();
              this._activeDrag = {
                kind: 'y',
                rowIdx: i,
                startY: y,
                startOffset: this.yPanOffsets[i],
                wheelH: b.wheel.h,
                baseSpan: b.baseSpan
              };
              return;
            }
          }
        });

        this.timeCanvas.addEventListener('dblclick', (e) => {
          const rect = this.timeCanvas.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          for (let i = 0; i < this._yWheelBoxes.length; i++) {
            const b = this._yWheelBoxes[i];
            if (b && this._hitBox(b.wheel, x, y)) {
              this.yPanOffsets[i] = 0.0;
              this._triggerRender();
              return;
            }
          }
        });
      }

      // 2) Right Spectrum Canvas: Horizontal X-axis constant-span pan wheel & drag
      if (this.spectrumCanvas) {
        this.spectrumCanvas.addEventListener(
          'wheel',
          (e) => {
            if (!this._xWheelBox || typeof this.onSpectrumCenterChange !== 'function') return;
            e.preventDefault();
            const rawDelta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
            if (rawDelta === 0) return;
            const dir = rawDelta > 0 ? 1 : -1;
            const stepFrac = e.shiftKey ? 0.02 : 0.07;
            const nextCenter = this._xWheelBox.xCenter + dir * stepFrac * this._xWheelBox.fullSpan;
            this.onSpectrumCenterChange(nextCenter);
          },
          { passive: false }
        );

        this.spectrumCanvas.addEventListener('mousemove', (e) => {
          const rect = this.spectrumCanvas.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;

          if (this._activeDrag && this._activeDrag.kind === 'x') {
            const d = this._activeDrag;
            const dx = x - d.startX;
            if (typeof this.onSpectrumCenterChange === 'function') {
              const nextCenter =
                d.startCenter + (dx / Math.max(40, d.wheelW)) * (0.9 * d.fullSpan);
              this.onSpectrumCenterChange(nextCenter);
            }
            return;
          }

          const xb = this._xWheelBox;
          if (!xb) return;
          if (this._hitBox(xb.reset, x, y)) {
            this.spectrumCanvas.style.cursor = 'pointer';
          } else if (this._hitBox(xb.wheel, x, y)) {
            this.spectrumCanvas.style.cursor = 'ew-resize';
          } else {
            this.spectrumCanvas.style.cursor = 'default';
          }
        });

        this.spectrumCanvas.addEventListener('mouseleave', () => {
          if (!this._activeDrag) {
            this.spectrumCanvas.style.cursor = 'default';
          }
        });

        this.spectrumCanvas.addEventListener('mousedown', (e) => {
          if (e.button !== 0 || !this._xWheelBox) return;
          const rect = this.spectrumCanvas.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          const xb = this._xWheelBox;

          if (this._hitBox(xb.reset, x, y)) {
            if (typeof this.onSpectrumCenterChange === 'function') {
              this.onSpectrumCenterChange(0.0);
            }
            return;
          }
          if (this._hitBox(xb.wheel, x, y)) {
            e.preventDefault();
            this._activeDrag = {
              kind: 'x',
              startX: x,
              startCenter: xb.xCenter,
              wheelW: xb.wheel.w,
              fullSpan: xb.fullSpan
            };
          }
        });

        this.spectrumCanvas.addEventListener('dblclick', (e) => {
          if (!this._xWheelBox || typeof this.onSpectrumCenterChange !== 'function') return;
          const rect = this.spectrumCanvas.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;
          if (this._hitBox(this._xWheelBox.wheel, x, y)) {
            this.onSpectrumCenterChange(0.0);
          }
        });
      }

      window.addEventListener('mousemove', (e) => {
        if (!this._activeDrag) return;
        if (this._activeDrag.kind === 'y' && this.timeCanvas) {
          const rect = this.timeCanvas.getBoundingClientRect();
          const y = e.clientY - rect.top;
          const d = this._activeDrag;
          this.yPanOffsets[d.rowIdx] =
            d.startOffset - ((y - d.startY) / Math.max(24, d.wheelH)) * (0.9 * d.baseSpan);
          this._triggerRender();
        } else if (this._activeDrag.kind === 'x' && this.spectrumCanvas) {
          const rect = this.spectrumCanvas.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const d = this._activeDrag;
          if (typeof this.onSpectrumCenterChange === 'function') {
            this.onSpectrumCenterChange(
              d.startCenter + ((x - d.startX) / Math.max(40, d.wheelW)) * (0.9 * d.fullSpan)
            );
          }
        }
      });

      window.addEventListener('mouseup', () => {
        this._activeDrag = null;
      });
    }

    renderAll(simBuffer, params, Physics) {
      this.renderStackedTimeChart(simBuffer, params, Physics);
      this.renderSpectrumWindow(simBuffer, params, Physics);
    }

    /**
     * Renders the 4x1 vertically stacked time-domain chart sharing a single
     * real-time horizontal axis over `displayPeriods` (default: 2) cycles.
     */
    renderStackedTimeChart(simBuffer, params, Physics) {
      const { ctx, width, height } = setupHiDPICanvas(this.timeCanvas);
      const theme = THEMES[this.themeName];
      const tr = this._t();
      const metrics = Physics.getDerivedMetrics(params);
      const window_ms = metrics.window_ms;
      const cycle_ms = metrics.cycle_ms;
      const state = simBuffer.currentState;

      ctx.fillStyle = theme.canvasBg;
      ctx.fillRect(0, 0, width, height);

      const left = 68;
      const right = 74;
      const top = 32;
      const bottom = 42;
      const gap = 14;
      const plotW = Math.max(120, width - left - right);
      const totalPlotH = Math.max(160, height - top - bottom - 3 * gap);
      const rowH = totalPlotH / 4;

      const isRoll = simBuffer.displayMode === 'roll';
      const rollAnchorRatio = 0.90;
      const tNow = state.t_ms;
      let tLeft = 0;
      let tRight = window_ms;
      if (isRoll) {
        if (tNow > rollAnchorRatio * window_ms) {
          tLeft = tNow - rollAnchorRatio * window_ms;
          tRight = tLeft + window_ms;
        }
      }

      this._lastTimeLayout = { left, plotW, window_ms, isRoll, tLeft };

      const mapX = (tWin) => left + (tWin / window_ms) * plotW;
      const mapAbsX = (tAbs) => left + ((tAbs - tLeft) / window_ms) * plotW;

      // Compute deterministic, zero-lag non-clipping Y ranges from current parameters
      const bounds = Physics.estimateDetuningBounds(params);
      let y1Lo = Math.min(bounds.laserMin_pm, state.laserDetuning_pm, state.dLambdaRes_pm);
      let y1Hi = Math.max(bounds.laserMax_pm, state.laserDetuning_pm, state.dLambdaRes_pm);
      let thLo = Math.min(bounds.thMin_pm, state.dLambdaTh_pm);
      let thHi = Math.max(bounds.thMax_pm, state.dLambdaTh_pm);
      let prLo = Math.min(bounds.prMin_pm, state.dLambdaPr_pm);
      let prHi = Math.max(bounds.prMax_pm, state.dLambdaPr_pm);

      const activeEpoch = simBuffer.paramEpoch || 0;
      const visibleList = isRoll ? (simBuffer.rollHistory || []) : simBuffer.currentSweep;
      for (let i = 0; i < visibleList.length; i++) {
        const s = visibleList[i];
        if (s.epoch !== activeEpoch) continue;
        if (isRoll && (s.t_ms < tLeft || s.t_ms > tRight)) continue;
        if (s.laserDetuning_pm < y1Lo) y1Lo = s.laserDetuning_pm;
        if (s.laserDetuning_pm > y1Hi) y1Hi = s.laserDetuning_pm;
        if (s.dLambdaRes_pm < y1Lo) y1Lo = s.dLambdaRes_pm;
        if (s.dLambdaRes_pm > y1Hi) y1Hi = s.dLambdaRes_pm;
        if (s.dLambdaTh_pm < thLo) thLo = s.dLambdaTh_pm;
        if (s.dLambdaTh_pm > thHi) thHi = s.dLambdaTh_pm;
        if (s.dLambdaPr_pm < prLo) prLo = s.dLambdaPr_pm;
        if (s.dLambdaPr_pm > prHi) prHi = s.dLambdaPr_pm;
      }

      const [b1Min, b1Max] = niceRange(y1Lo, y1Hi, 1.2 * params.linewidth_pm, true);
      const [b2Min, b2Max] = niceRange(thLo, thHi, 0.8 * params.linewidth_pm, true);
      const [b3Min, b3Max] = niceRange(prLo, prHi, 0.8 * params.linewidth_pm, true);
      const b4Min = -0.04;
      const b4Max = 1.06;

      // Apply per-subplot constant-span Y-axis pan offsets (yMax - yMin stays invariant!)
      const y1Min = b1Min + this.yPanOffsets[0];
      const y1Max = b1Max + this.yPanOffsets[0];
      const y2Min = b2Min + this.yPanOffsets[1];
      const y2Max = b2Max + this.yPanOffsets[1];
      const y3Min = b3Min + this.yPanOffsets[2];
      const y3Max = b3Max + this.yPanOffsets[2];
      const y4Min = b4Min + this.yPanOffsets[3];
      const y4Max = b4Max + this.yPanOffsets[3];
      const baseSpans = [b1Max - b1Min, b2Max - b2Min, b3Max - b3Min, b4Max - b4Min];
      this._yWheelBoxes = [];

      const rows = [
        {
          title: tr.row1Title,
          unit: 'pm',
          yMin: y1Min,
          yMax: y1Max,
          stroke: theme.laserStroke,
          fill: null,
          accessor: (s) => s.laserDetuning_pm,
          liveText: `λ_L = ${state.wavelength_nm.toFixed(5)} nm  (${state.laserDetuning_pm >= 0 ? '+' : ''}${state.laserDetuning_pm.toFixed(2)} pm | ${(state.laserDetuning_pm / params.linewidth_pm).toFixed(2)} δλ₀)`,
          showLwAxis: true,
          enabled: true
        },
        {
          title: tr.row2Title,
          unit: 'pm',
          yMin: y2Min,
          yMax: y2Max,
          stroke: theme.thermalStroke,
          fill: theme.thermalFill,
          accessor: (s) => s.dLambdaTh_pm,
          liveText: params.thermalEnabled
            ? `${state.dLambdaTh_pm >= 0 ? '+' : ''}${state.dLambdaTh_pm.toFixed(2)} pm  (${(state.dLambdaTh_pm / params.linewidth_pm).toFixed(2)} δλ₀ | ΔT ≈ ${state.estimatedDeltaT_mK.toFixed(1)} mK)`
            : tr.offText,
          showLwAxis: true,
          enabled: params.thermalEnabled
        },
        {
          title: tr.row3Title,
          unit: 'pm',
          yMin: y3Min,
          yMax: y3Max,
          stroke: theme.prStroke,
          fill: theme.prFill,
          accessor: (s) => s.dLambdaPr_pm,
          liveText: params.prEnabled
            ? `${state.dLambdaPr_pm >= 0 ? '+' : ''}${state.dLambdaPr_pm.toFixed(2)} pm  (${(state.dLambdaPr_pm / params.linewidth_pm).toFixed(2)} δλ₀)`
            : tr.offText,
          showLwAxis: true,
          enabled: params.prEnabled
        },
        {
          title: tr.row4Title,
          unit: 'T',
          yMin: y4Min,
          yMax: y4Max,
          stroke: theme.transStroke,
          fill: null,
          accessor: (s) => s.transmission,
          liveText: `T = ${state.transmission.toFixed(4)}  (${(state.transmission * 100).toFixed(1)}%)`,
          showLwAxis: false,
          enabled: true
        }
      ];

      const timeTicks = isRoll ? generateTicks(tLeft, tRight, 8) : generateTicks(0, window_ms, 8);
      const cursorWinMs = simBuffer.cursorWindowMs;
      const cursorX = isRoll ? mapAbsX(tNow) : mapX(cursorWinMs);

      // Draw each stacked subplot
      rows.forEach((row, idx) => {
        const yTop = top + idx * (rowH + gap);
        const yBottom = yTop + rowH;
        const mapY = (v) => yBottom - ((v - row.yMin) / (row.yMax - row.yMin)) * rowH;

        // Plot card background
        ctx.fillStyle = theme.plotBg;
        ctx.fillRect(left, yTop, plotW, rowH);

        // Draw 4-stage background bands (FWD -> Plane_High -> BWD -> Plane_Low) when in Auto Sweep mode
        if (!params.manualScanMode) {
          if (!isRoll) {
            const maxCycles = Math.ceil(window_ms / cycle_ms) + 1;
            for (let c = 0; c < maxCycles; c++) {
              const base = c * cycle_ms;
              const t1 = Math.min(window_ms, base + params.tFwd_ms);
              const t2 = Math.min(window_ms, base + params.tFwd_ms + params.tPlaneHigh_ms);
              const t3 = Math.min(window_ms, base + params.tFwd_ms + params.tPlaneHigh_ms + params.tBwd_ms);
              const t4 = Math.min(window_ms, base + cycle_ms);

              if (t2 > t1) {
                ctx.fillStyle = theme.holdBand;
                ctx.fillRect(mapX(t1), yTop, mapX(t2) - mapX(t1), rowH);
              }
              if (t3 > t2) {
                ctx.fillStyle = theme.downBand;
                ctx.fillRect(mapX(t2), yTop, mapX(t3) - mapX(t2), rowH);
              }
              if (t4 > t3) {
                ctx.fillStyle = theme.holdBand;
                ctx.fillRect(mapX(t3), yTop, mapX(t4) - mapX(t3), rowH);
              }

              if (idx === 0) {
                const segs = [
                  { a: Math.min(window_ms, base), b: t1, label: 'FWD' },
                  { a: t1, b: t2, label: 'Plane' },
                  { a: t2, b: t3, label: 'BWD' },
                  { a: t3, b: t4, label: 'Plane' }
                ];
                ctx.font = `10px ${FONT_MONO}`;
                ctx.fillStyle = theme.textMuted;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'bottom';
                segs.forEach((sg) => {
                  const wPx = mapX(sg.b) - mapX(sg.a);
                  if (wPx >= 28) {
                    ctx.fillText(sg.label, 0.5 * (mapX(sg.a) + mapX(sg.b)), yBottom - 3);
                  }
                });
              }
            }
          } else {
            const cStart = Math.floor(tLeft / cycle_ms);
            const cEnd = Math.ceil(tRight / cycle_ms);
            for (let c = cStart; c <= cEnd; c++) {
              const base = c * cycle_ms;
              const clampT = (tv) => Math.min(tRight, Math.max(tLeft, tv));
              const b0 = clampT(base);
              const t1 = clampT(base + params.tFwd_ms);
              const t2 = clampT(base + params.tFwd_ms + params.tPlaneHigh_ms);
              const t3 = clampT(base + params.tFwd_ms + params.tPlaneHigh_ms + params.tBwd_ms);
              const t4 = clampT(base + cycle_ms);

              if (t2 > t1) {
                ctx.fillStyle = theme.holdBand;
                ctx.fillRect(mapAbsX(t1), yTop, mapAbsX(t2) - mapAbsX(t1), rowH);
              }
              if (t3 > t2) {
                ctx.fillStyle = theme.downBand;
                ctx.fillRect(mapAbsX(t2), yTop, mapAbsX(t3) - mapAbsX(t2), rowH);
              }
              if (t4 > t3) {
                ctx.fillStyle = theme.holdBand;
                ctx.fillRect(mapAbsX(t3), yTop, mapAbsX(t4) - mapAbsX(t3), rowH);
              }

              if (idx === 0) {
                const segs = [
                  { a: b0, b: t1, label: 'FWD' },
                  { a: t1, b: t2, label: 'Plane' },
                  { a: t2, b: t3, label: 'BWD' },
                  { a: t3, b: t4, label: 'Plane' }
                ];
                ctx.font = `10px ${FONT_MONO}`;
                ctx.fillStyle = theme.textMuted;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'bottom';
                segs.forEach((sg) => {
                  const wPx = mapAbsX(sg.b) - mapAbsX(sg.a);
                  if (wPx >= 28) {
                    ctx.fillText(sg.label, 0.5 * (mapAbsX(sg.a) + mapAbsX(sg.b)), yBottom - 3);
                  }
                });
              }
            }
          }
        }

        // Horizontal grid lines & Y ticks
        const yTicks = idx === 3 ? [0, 0.25, 0.5, 0.75, 1.0] : generateTicks(row.yMin, row.yMax, 4);
        ctx.font = `11px ${FONT_MONO}`;
        ctx.textBaseline = 'middle';

        yTicks.forEach((tv) => {
          const py = mapY(tv);
          if (py < yTop - 1 || py > yBottom + 1) return;
          ctx.strokeStyle = Math.abs(tv) < 1e-9 && idx !== 3 ? theme.zeroLine : theme.grid;
          ctx.lineWidth = Math.abs(tv) < 1e-9 && idx !== 3 ? 1.15 : 1;
          ctx.beginPath();
          ctx.moveTo(left, py);
          ctx.lineTo(left + plotW, py);
          ctx.stroke();

          ctx.fillStyle = theme.textSecondary;
          ctx.textAlign = 'right';
          const dec = idx === 3 ? 2 : Math.abs(row.yMax - row.yMin) < 2 ? 2 : 1;
          ctx.fillText(formatNum(tv, dec), left - 7, py);

          if (row.showLwAxis) {
            ctx.fillStyle = theme.textMuted;
            ctx.textAlign = 'left';
            const lwMult = tv / params.linewidth_pm;
            ctx.fillText(`${formatNum(lwMult, 1)}δ`, left + plotW + 6, py);
          }
        });

        // Vertical time grid lines & cycle boundary lines
        timeTicks.forEach((tt) => {
          const px = isRoll ? mapAbsX(tt) : mapX(tt);
          ctx.strokeStyle = theme.grid;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px, yTop);
          ctx.lineTo(px, yBottom);
          ctx.stroke();
        });

        if (!params.manualScanMode) {
          if (!isRoll) {
            for (let c = 1; c * cycle_ms < window_ms - 1e-6; c++) {
              const cx = mapX(c * cycle_ms);
              ctx.save();
              ctx.setLineDash([4, 4]);
              ctx.strokeStyle = theme.zeroLine;
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.moveTo(cx, yTop);
              ctx.lineTo(cx, yBottom);
              ctx.stroke();
              ctx.restore();
            }
          } else {
            const cFirst = Math.max(1, Math.ceil(tLeft / cycle_ms));
            const cLast = Math.floor(tRight / cycle_ms);
            for (let c = cFirst; c <= cLast; c++) {
              const cx = mapAbsX(c * cycle_ms);
              if (cx <= left + 1 || cx >= left + plotW - 1) continue;
              ctx.save();
              ctx.setLineDash([4, 4]);
              ctx.strokeStyle = theme.zeroLine;
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.moveTo(cx, yTop);
              ctx.lineTo(cx, yBottom);
              ctx.stroke();
              ctx.restore();
            }
          }
        }

        // Clip inside subplot box for curves
        ctx.save();
        ctx.beginPath();
        ctx.rect(left, yTop, plotW, rowH);
        ctx.clip();

        if (!isRoll) {
          // SWEEP MODE: fixed [0, window_ms] time window with sweeping current-time vertical line
          if (idx === 0) {
            ctx.save();
            ctx.setLineDash([5, 4]);
            ctx.strokeStyle = theme.laserPreview;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            const startTw = params.manualScanMode ? cursorWinMs : 0;
            const tauL = Physics.getLaserSmoothTauMs(params);
            const previewSteps = 220;
            for (let k = 0; k <= previewSteps; k++) {
              const tw = startTw + (k / previewSteps) * (window_ms - startTw);
              const det = params.manualScanMode
                ? Physics.evolveManualLaserDetuning(
                    state.laserDetuning_pm,
                    params.manualDetuning_pm,
                    Math.max(0, tw - cursorWinMs),
                    tauL
                  )
                : Physics.evaluateLaserScan(simBuffer.windowStartMs + tw, params).detuning_pm;
              const px = mapX(tw);
              const py = mapY(det);
              if (k === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();
            ctx.restore();
          }

          if (simBuffer.prevSweep.length > 1) {
            ctx.save();
            ctx.globalAlpha = theme.ghostAlpha;
            this._drawTimePolyline(
              ctx,
              simBuffer.prevSweep,
              cursorWinMs,
              window_ms,
              (s) => s.win_ms,
              mapX,
              mapY,
              row.accessor,
              row.stroke,
              null,
              1.4
            );
            ctx.restore();
          }

          if (idx === 0 && simBuffer.currentSweep.length > 1) {
            ctx.save();
            ctx.setLineDash([3, 3]);
            this._drawTimePolyline(
              ctx,
              simBuffer.currentSweep,
              -1,
              cursorWinMs + 1e-6,
              (s) => s.win_ms,
              mapX,
              mapY,
              (s) => s.dLambdaRes_pm,
              theme.resRefStroke,
              null,
              1.35
            );
            ctx.restore();
          }

          if (simBuffer.currentSweep.length > 0) {
            const zeroY = idx === 3 ? mapY(1.0) : mapY(0.0);
            const fillStyle = idx === 3 ? theme.transFill : row.fill;
            this._drawTimePolyline(
              ctx,
              simBuffer.currentSweep,
              -1,
              cursorWinMs + 1e-6,
              (s) => s.win_ms,
              mapX,
              mapY,
              row.accessor,
              row.stroke,
              fillStyle,
              idx === 3 ? 1.9 : 2.0,
              zeroY
            );
          }
        } else {
          // ROLL MODE: sliding [tLeft, tRight] oscilloscope strip-chart window
          const rollSamples = simBuffer.rollHistory || [];

          if (idx === 0 && tRight > tNow + 1e-5) {
            ctx.save();
            ctx.setLineDash([5, 4]);
            ctx.strokeStyle = theme.laserPreview;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            const tauL = Physics.getLaserSmoothTauMs(params);
            const previewSteps = 60;
            for (let k = 0; k <= previewSteps; k++) {
              const ta = tNow + (k / previewSteps) * (tRight - tNow);
              const det = params.manualScanMode
                ? Physics.evolveManualLaserDetuning(
                    state.laserDetuning_pm,
                    params.manualDetuning_pm,
                    ta - tNow,
                    tauL
                  )
                : Physics.evaluateLaserScan(ta, params).detuning_pm;
              const px = mapAbsX(ta);
              const py = mapY(det);
              if (k === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();
            ctx.restore();
          }

          if (idx === 0 && rollSamples.length > 1) {
            ctx.save();
            ctx.setLineDash([3, 3]);
            this._drawTimePolyline(
              ctx,
              rollSamples,
              tLeft - 0.5,
              tNow + 1e-6,
              (s) => s.t_ms,
              mapAbsX,
              mapY,
              (s) => s.dLambdaRes_pm,
              theme.resRefStroke,
              null,
              1.35
            );
            ctx.restore();
          }

          if (rollSamples.length > 0) {
            const zeroY = idx === 3 ? mapY(1.0) : mapY(0.0);
            const fillStyle = idx === 3 ? theme.transFill : row.fill;
            this._drawTimePolyline(
              ctx,
              rollSamples,
              tLeft - 0.5,
              tNow + 1e-6,
              (s) => s.t_ms,
              mapAbsX,
              mapY,
              row.accessor,
              row.stroke,
              fillStyle,
              idx === 3 ? 1.9 : 2.0,
              zeroY
            );
          }
        }

        // Current-time marker dot on each subplot
        const currentVal = row.accessor(state);
        const dotY = mapY(currentVal);
        ctx.fillStyle = row.stroke;
        ctx.beginPath();
        ctx.arc(cursorX, dotY, 3.6, 0, Math.PI * 2);
        ctx.fill();

        // Disabled overlay pill when an effect is turned off
        if (!row.enabled) {
          const pillText = idx === 1 ? tr.thDisabledPill : tr.prDisabledPill;
          ctx.font = `500 11.5px ${FONT_SANS}`;
          const tw = ctx.measureText(pillText).width + 20;
          const px = left + plotW - tw - 10;
          const py = yTop + rowH - 26;
          ctx.fillStyle = theme.disabledPillBg;
          this._roundRect(ctx, px, py, tw, 20, 10);
          ctx.fill();
          ctx.fillStyle = theme.disabledPillText;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(pillText, px + tw / 2, py + 10);
        }

        ctx.restore(); // end clip

        // Subplot border
        ctx.strokeStyle = theme.border;
        ctx.lineWidth = 1;
        ctx.strokeRect(left, yTop, plotW, rowH);

        // Subplot header label & live numeric readout
        ctx.font = `600 12px ${FONT_SANS}`;
        ctx.fillStyle = theme.textPrimary;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(row.title, left + 8, yTop + 6);

        if (idx === 0) {
          // Legend hint for dashed cavity resonance overlay
          const titleW = ctx.measureText(row.title).width;
          ctx.font = `11px ${FONT_SANS}`;
          ctx.fillStyle = theme.textMuted;
          ctx.fillText(tr.row1OverlayHint, left + 14 + titleW, yTop + 7);
        }

        ctx.font = `11.5px ${FONT_MONO}`;
        ctx.fillStyle = row.enabled ? row.stroke : theme.textMuted;
        ctx.textAlign = 'right';
        ctx.fillText(row.liveText, left + plotW - 8, yTop + 6);

        // Left Y-axis unit badge
        ctx.save();
        ctx.font = `500 11px ${FONT_SANS}`;
        ctx.fillStyle = theme.textMuted;
        ctx.translate(15, yTop + rowH / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(idx === 3 ? tr.yAxisTrans : tr.yAxisShift(row.unit), 0, 0);
        ctx.restore();

        // Right-side vertical knurled Y-axis pan thumbwheel (constant span)
        const baseSpan = baseSpans[idx];
        const yOff = this.yPanOffsets[idx];
        const hasYOff = Math.abs(yOff) > 1e-6 * baseSpan;
        const wheelW = 13;
        const wheelH = Math.max(32, Math.min(64, rowH - (hasYOff ? 30 : 16)));
        const wheelX = left + plotW + 51;
        const wheelY = yTop + (hasYOff ? 18 : 8) + 0.5 * (rowH - (hasYOff ? 24 : 16) - wheelH);

        this._drawVerticalThumbwheel(
          ctx,
          wheelX,
          wheelY,
          wheelW,
          wheelH,
          yOff / Math.max(1e-9, baseSpan),
          hasYOff,
          theme
        );

        let resetBox = null;
        if (hasYOff) {
          const rx = wheelX - 5;
          const ry = yTop + 4;
          const rw = wheelW + 10;
          const rh = 14;
          ctx.fillStyle = theme.disabledPillBg;
          ctx.strokeStyle = theme.cursorLine;
          ctx.lineWidth = 1;
          this._roundRect(ctx, rx, ry, rw, rh, 4);
          ctx.fill();
          ctx.stroke();
          ctx.font = `600 9.5px ${FONT_MONO}`;
          ctx.fillStyle = theme.cursorLine;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(tr.wheelReset, rx + rw / 2, ry + rh / 2 + 0.5);
          resetBox = { x: rx, y: ry, w: rw, h: rh };
        }

        this._yWheelBoxes[idx] = {
          yTop,
          yBottom,
          baseSpan,
          wheel: { x: wheelX - 3, y: wheelY - 2, w: wheelW + 6, h: wheelH + 4 },
          reset: resetBox
        };
      });

      // Continuous current-time vertical line spanning all 4 stacked plots!
      const allTop = top;
      const allBottom = top + 4 * rowH + 3 * gap;

      ctx.save();
      ctx.strokeStyle = theme.cursorGlow;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cursorX, allTop);
      ctx.lineTo(cursorX, allBottom);
      ctx.stroke();

      ctx.strokeStyle = theme.cursorLine;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cursorX, allTop - 4);
      ctx.lineTo(cursorX, allBottom + 4);
      ctx.stroke();
      ctx.restore();

      // Top badge on the current-time vertical line
      const phaseLabel =
        state.phase === 'manual'
          ? tr.phaseManual
          : state.phase === 'fwd'
          ? tr.phaseFwd
          : state.phase === 'plane_high'
          ? tr.phasePlaneHigh
          : state.phase === 'bwd'
          ? tr.phaseBwd
          : tr.phasePlaneLow;
      const badgeText = isRoll
        ? tr.cursorRollBadge(state.t_ms.toFixed(2), phaseLabel)
        : tr.cursorSweepBadge(state.t_ms.toFixed(2), cursorWinMs.toFixed(2), phaseLabel);
      ctx.font = `500 11px ${FONT_MONO}`;
      const badgeW = ctx.measureText(badgeText).width + 16;
      const badgeX = Math.min(left + plotW - badgeW, Math.max(left, cursorX - badgeW / 2));
      const badgeY = 6;
      ctx.fillStyle = theme.cursorBadgeBg;
      this._roundRect(ctx, badgeX, badgeY, badgeW, 20, 5);
      ctx.fill();
      ctx.fillStyle = theme.cursorBadgeText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, badgeX + badgeW / 2, badgeY + 10);

      // Shared bottom X-axis ticks & labels
      const axisY = allBottom;
      ctx.font = `11px ${FONT_MONO}`;
      ctx.fillStyle = theme.textSecondary;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      timeTicks.forEach((tt) => {
        const px = isRoll ? mapAbsX(tt) : mapX(tt);
        if (px < left - 4 || px > left + plotW + 4) return;
        ctx.fillText(`${formatNum(tt, tt % 1 === 0 ? 0 : 1)}`, px, axisY + 6);
      });

      // Cycle markers on X-axis (in Auto Sweep mode)
      if (!params.manualScanMode) {
        if (!isRoll) {
          for (let c = 1; c <= Math.floor(window_ms / cycle_ms + 1e-6); c++) {
            const cx = mapX(c * cycle_ms);
            ctx.font = `600 10.5px ${FONT_SANS}`;
            ctx.fillStyle = theme.cursorLine;
            ctx.textAlign = c * cycle_ms >= window_ms - 1e-4 ? 'right' : 'center';
            ctx.fillText(`${c}T`, cx - (c * cycle_ms >= window_ms - 1e-4 ? 3 : 0), axisY + 20);
          }
        } else {
          const cFirst = Math.max(1, Math.ceil(tLeft / cycle_ms));
          const cLast = Math.floor(tRight / cycle_ms);
          for (let c = cFirst; c <= cLast; c++) {
            const cx = mapAbsX(c * cycle_ms);
            if (cx < left + 10 || cx > left + plotW - 10) continue;
            ctx.font = `600 10.5px ${FONT_SANS}`;
            ctx.fillStyle = theme.cursorLine;
            ctx.textAlign = 'center';
            ctx.fillText(`${c}T`, cx, axisY + 20);
          }
        }
      }

      ctx.font = `500 11.5px ${FONT_SANS}`;
      ctx.fillStyle = theme.textSecondary;
      ctx.textAlign = 'center';
      const xTitleText = isRoll
        ? tr.xAxisRollTitle(window_ms.toFixed(1), params.displayPeriods)
        : tr.xAxisSweepTitle(params.displayPeriods, window_ms.toFixed(1), cycle_ms.toFixed(1));
      ctx.fillText(xTitleText, left + plotW / 2, axisY + 23);

      // Optional hover inspection crosshair
      if (this.hoverTimeWindowMs !== null) {
        const hx = mapX(this.hoverTimeWindowMs);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = theme.textMuted;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx, allTop);
        ctx.lineTo(hx, allBottom);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawTimePolyline(ctx, samples, minTime, maxTime, timeAccessor, mapX, mapY, accessor, stroke, fill, lineWidth, baselineY) {
      let started = false;
      let firstX = 0;
      let lastX = 0;

      ctx.beginPath();
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const tVal = timeAccessor(s);
        if (tVal <= minTime || tVal > maxTime) continue;
        const px = mapX(tVal);
        const py = mapY(accessor(s));
        if (!started) {
          ctx.moveTo(px, py);
          firstX = px;
          started = true;
        } else {
          ctx.lineTo(px, py);
        }
        lastX = px;
      }

      if (!started) return;

      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.lineJoin = 'round';
      ctx.stroke();

      if (fill && typeof baselineY === 'number' && lastX > firstX) {
        ctx.lineTo(lastX, baselineY);
        ctx.lineTo(firstX, baselineY);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
      }
    }

    /**
     * Renders the top-right small window showing real-time microcavity transmission spectrum:
     *  - Center strictly at cold-cavity resonance (Delta_lambda = 0)
     *  - Dashed curve: Cold-cavity Lorentzian lineshape (width = cold linewidth)
     *  - Solid curve: Real-time shifted Lorentzian lineshape (center = thermal + PR shift)
     *  - Vertical line: Laser current wavelength position
     *  - Real-time XY trajectory: (X = real-time laser wavelength, Y = real-time transmission)
     */
    renderSpectrumWindow(simBuffer, params, Physics) {
      const { ctx, width, height } = setupHiDPICanvas(this.spectrumCanvas);
      const theme = THEMES[this.themeName];
      const tr = this._t();
      const state = simBuffer.currentState;
      const metrics = Physics.getDerivedMetrics(params);

      ctx.fillStyle = theme.canvasBg;
      ctx.fillRect(0, 0, width, height);

      const left = 48;
      const right = 18;
      const top = 36;
      const bottom = 58;
      const plotW = Math.max(120, width - left - right);
      const plotH = Math.max(100, height - top - bottom);

      // Fixed manual X-axis span (2 * spectrumHalfSpan_pm), horizontally pannable around spectrumCenter_pm.
      // Never auto-scales with resonance shifts, scan range, or cavity linewidth.
      const xHalfRange = Math.max(0.1, Number(params.spectrumHalfSpan_pm) || 8.0);
      const xCenter = Number(params.spectrumCenter_pm) || 0.0;
      const xMin = xCenter - xHalfRange;
      const xMax = xCenter + xHalfRange;
      const yMin = -0.04;
      const yMax = 1.08;

      const mapX = (dl) => left + ((dl - xMin) / (xMax - xMin)) * plotW;
      const mapY = (T) => top + plotH - ((T - yMin) / (yMax - yMin)) * plotH;

      // Background
      ctx.fillStyle = theme.plotBg;
      ctx.fillRect(left, top, plotW, plotH);

      // Scan range shaded subtle bracket [-span, +span], safely clamped to manual X-axis box
      const clampedScanL = Math.min(left + plotW, Math.max(left, mapX(metrics.minDetuning_pm)));
      const clampedScanR = Math.min(left + plotW, Math.max(left, mapX(metrics.maxDetuning_pm)));
      if (clampedScanR > clampedScanL) {
        ctx.fillStyle = theme.plotAltBg;
        ctx.fillRect(clampedScanL, top, clampedScanR - clampedScanL, plotH);
      }

      // Grid lines
      const xTicks = generateTicks(xMin, xMax, 6);
      const yTicks = [0, 0.25, 0.5, 0.75, 1.0];

      ctx.font = `10.5px ${FONT_MONO}`;
      yTicks.forEach((tv) => {
        const py = mapY(tv);
        ctx.strokeStyle = theme.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(left, py);
        ctx.lineTo(left + plotW, py);
        ctx.stroke();

        ctx.fillStyle = theme.textSecondary;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(tv.toFixed(2), left - 6, py);
      });

      xTicks.forEach((xv) => {
        const px = mapX(xv);
        if (px < left - 1 || px > left + plotW + 1) return;
        ctx.strokeStyle = Math.abs(xv) < 1e-9 ? theme.zeroLine : theme.grid;
        ctx.lineWidth = Math.abs(xv) < 1e-9 ? 1.25 : 1;
        ctx.beginPath();
        ctx.moveTo(px, top);
        ctx.lineTo(px, top + plotH);
        ctx.stroke();

        ctx.fillStyle = Math.abs(xv) < 1e-9 ? theme.textPrimary : theme.textSecondary;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const dec = xHalfRange < 1 ? 2 : xHalfRange < 5 ? 1 : 0;
        ctx.fillText(Math.abs(xv) < 1e-9 ? '0 (λ₀)' : `${xv > 0 ? '+' : ''}${formatNum(xv, dec)}`, px, top + plotH + 5);
      });

      // Center marker label at top (Delta_lambda = 0), guarded within plot horizontal bounds
      const centerTopX = mapX(0);
      if (centerTopX >= left + 26 && centerTopX <= left + plotW - 26) {
        ctx.font = `10px ${FONT_MONO}`;
        ctx.fillStyle = theme.textMuted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(tr.coldCenterLabel, centerTopX, top - 3);
      }

      // Clip inside plot area
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top, plotW, plotH);
      ctx.clip();

      const curveSamples = 320;

      // 1. Dashed Cold-Cavity Lorentzian Lineshape (centered at Delta_lambda = 0)
      ctx.save();
      ctx.setLineDash([6, 4]);
      ctx.strokeStyle = theme.coldLorentz;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i <= curveSamples; i++) {
        const dl = xMin + (i / curveSamples) * (xMax - xMin);
        const T_cold = Physics.evaluateTransmission(dl, 0.0, params.linewidth_pm, params.couplingDepth);
        const px = mapX(dl);
        const py = mapY(T_cold);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();

      // Cold FWHM linewidth caliper indicator at half-minimum
      const halfDipT = 1.0 - 0.5 * params.couplingDepth;
      const fwhmLeftX = mapX(-0.5 * params.linewidth_pm);
      const fwhmRightX = mapX(+0.5 * params.linewidth_pm);
      const fwhmY = mapY(halfDipT);
      if (fwhmRightX - fwhmLeftX >= 14) {
        ctx.save();
        ctx.strokeStyle = theme.coldLorentz;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(fwhmLeftX, fwhmY);
        ctx.lineTo(fwhmRightX, fwhmY);
        ctx.moveTo(fwhmLeftX, fwhmY - 3);
        ctx.lineTo(fwhmLeftX, fwhmY + 3);
        ctx.moveTo(fwhmRightX, fwhmY - 3);
        ctx.lineTo(fwhmRightX, fwhmY + 3);
        ctx.stroke();
        ctx.font = `10px ${FONT_MONO}`;
        ctx.fillStyle = theme.textMuted;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(`δλ₀=${params.linewidth_pm.toFixed(1)}pm`, 0.5 * (fwhmLeftX + fwhmRightX), fwhmY - 3);
        ctx.restore();
      }

      // 2. Solid Real-Time Shifted Lorentzian Lineshape (center = thermal + PR superposition)
      const resShift = state.dLambdaRes_pm;
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= curveSamples; i++) {
        const dl = xMin + (i / curveSamples) * (xMax - xMin);
        const T_hot = Physics.evaluateTransmission(dl, resShift, params.linewidth_pm, params.couplingDepth);
        const px = mapX(dl);
        const py = mapY(T_hot);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = theme.hotLorentz;
      ctx.lineWidth = 1.85;
      ctx.stroke();

      // Subtle shaded tint inside the shifted Lorentzian dip
      ctx.lineTo(mapX(xMax), mapY(1.0));
      ctx.lineTo(mapX(xMin), mapY(1.0));
      ctx.closePath();
      ctx.fillStyle = theme.hotLorentzFill;
      ctx.fill();
      ctx.restore();

      // Shifted resonance center vertical guide & shift vector from 0 -> Delta_lambda_res
      const zeroX = mapX(0);
      const resX = mapX(resShift);
      const dipBottomY = mapY(1.0 - params.couplingDepth);
      if (Math.abs(resX - zeroX) > 2) {
        ctx.save();
        ctx.setLineDash([2, 3]);
        ctx.strokeStyle = theme.textMuted;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(resX, dipBottomY);
        ctx.lineTo(resX, top + plotH);
        ctx.stroke();

        // Shift arrow near bottom showing net displacement from cold center
        const arrowY = top + plotH - 12;
        ctx.setLineDash([]);
        ctx.strokeStyle = resShift >= 0 ? theme.thermalStroke : theme.prStroke;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(zeroX, arrowY);
        ctx.lineTo(resX, arrowY);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Real-Time Generated Transmission Spectrum Trajectory (X = Delta_lambda_L, Y = T)
      const trace = simBuffer.spectrumTrace;
      if (trace.length > 1) {
        if (params.manualScanMode) {
          // Keyboard Manual Mode: gradually fade trajectory opacity & width to 0 (disappearing tail)
          const fadeSpanMs = Math.max(4.0, 3.2 * params.simSpeed_msPerSec);
          const NUM_BUCKETS = 28;
          ctx.save();
          ctx.strokeStyle = theme.traceUp;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'butt';

          let activeBucket = -1;
          let pathOpen = false;

          const flushBucket = (b) => {
            if (!pathOpen || b < 0) return;
            const norm = (b + 0.5) / NUM_BUCKETS;
            ctx.globalAlpha = Math.pow(norm, 1.5);
            ctx.lineWidth = 1.35 + 1.2 * norm;
            ctx.stroke();
            pathOpen = false;
          };

          for (let i = 1; i < trace.length; i++) {
            const prevPt = trace[i - 1];
            const pt = trace[i];
            if (pt.cycleReset) {
              flushBucket(activeBucket);
              activeBucket = -1;
              continue;
            }
            const age = Math.max(0.0, state.t_ms - pt.t_ms);
            const life = 1.0 - age / fadeSpanMs;
            if (life <= 0.01) {
              flushBucket(activeBucket);
              activeBucket = -1;
              continue;
            }
            const b = Math.min(NUM_BUCKETS - 1, Math.floor(life * NUM_BUCKETS));
            if (b !== activeBucket || !pathOpen) {
              flushBucket(activeBucket);
              activeBucket = b;
              ctx.beginPath();
              ctx.moveTo(mapX(prevPt.x), mapY(prevPt.y));
              pathOpen = true;
            }
            ctx.lineTo(mapX(pt.x), mapY(pt.y));
          }
          flushBucket(activeBucket);
          ctx.restore();
        } else {
          // Auto Periodic Sweep Mode: full-cycle phase-colored trajectory
          let segPhase = trace[0].phase;
          ctx.lineWidth = 2.4;
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(mapX(trace[0].x), mapY(trace[0].y));

          const colorForPhase = (ph) =>
            ph === 'fwd' ? theme.traceUp : ph === 'bwd' ? theme.traceDown : theme.traceHold;

          for (let i = 1; i < trace.length; i++) {
            const pt = trace[i];
            const px = mapX(pt.x);
            const py = mapY(pt.y);
            if (pt.cycleReset) {
              ctx.strokeStyle = colorForPhase(segPhase);
              ctx.stroke();
              segPhase = pt.phase;
              ctx.beginPath();
              ctx.moveTo(px, py);
              continue;
            }
            if (pt.phase !== segPhase) {
              ctx.strokeStyle = colorForPhase(segPhase);
              ctx.stroke();
              segPhase = pt.phase;
              ctx.beginPath();
              ctx.moveTo(mapX(trace[i - 1].x), mapY(trace[i - 1].y));
            }
            ctx.lineTo(px, py);
          }
          ctx.strokeStyle = colorForPhase(segPhase);
          ctx.stroke();
        }
      }

      // Optional subtle target wavelength guide in Keyboard Mode while smoothly gliding
      if (
        params.manualScanMode &&
        Math.abs(params.manualDetuning_pm - state.laserDetuning_pm) > 0.015
      ) {
        const targetX = mapX(params.manualDetuning_pm);
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.globalAlpha = 0.45;
        ctx.strokeStyle = theme.laserVertical;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(targetX, top);
        ctx.lineTo(targetX, top + plotH);
        ctx.stroke();
        ctx.restore();
      }

      // 4. Vertical Line Representing Current Laser Wavelength Position + Operating Point Dot
      const laserX = mapX(state.laserDetuning_pm);
      const laserY = mapY(state.transmission);

      ctx.save();
      ctx.strokeStyle = theme.cursorGlow;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(laserX, top);
      ctx.lineTo(laserX, top + plotH);
      ctx.stroke();

      ctx.strokeStyle = theme.laserVertical;
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.moveTo(laserX, top);
      ctx.lineTo(laserX, top + plotH);
      ctx.stroke();

      // Glowing operating point (X = real-time wavelength, Y = real-time transmission)
      ctx.fillStyle = theme.cursorGlow;
      ctx.beginPath();
      ctx.arc(laserX, laserY, 8.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = theme.laserVertical;
      ctx.strokeStyle = theme.plotBg;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(laserX, laserY, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.restore(); // end clip

      // Plot border
      ctx.strokeStyle = theme.border;
      ctx.lineWidth = 1;
      ctx.strokeRect(left, top, plotW, plotH);

      // Top inline legend inside spectrum header
      this._drawSpectrumLegend(ctx, left, 10, plotW, theme, tr);

      // Bottom X-axis title + Horizontal X-axis Constant-Span Knurled Pan Thumbwheel
      ctx.font = `500 10.5px ${FONT_SANS}`;
      ctx.fillStyle = theme.textSecondary;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(
        tr.specXAxisTitle(`${resShift >= 0 ? '+' : ''}${resShift.toFixed(2)}`),
        left + plotW / 2,
        top + plotH + 21
      );

      const fullSpan = 2 * xHalfRange;
      const hasXOff = Math.abs(xCenter) > 1e-5;
      const xWheelW = Math.min(132, Math.max(84, plotW * 0.34));
      const xWheelH = 13;
      const xWheelX = left + plotW / 2 - xWheelW / 2;
      const xWheelY = top + plotH + 39;

      this._drawHorizontalThumbwheel(
        ctx,
        xWheelX,
        xWheelY,
        xWheelW,
        xWheelH,
        xCenter / Math.max(1e-9, fullSpan),
        hasXOff,
        theme
      );

      ctx.font = `500 10px ${FONT_MONO}`;
      ctx.fillStyle = hasXOff ? theme.cursorLine : theme.textMuted;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      const centerTag = hasXOff
        ? `${xCenter >= 0 ? '+' : ''}${xCenter.toFixed(1)}pm`
        : tr.wheelXLabel;
      ctx.fillText(centerTag, xWheelX - 6, xWheelY + xWheelH / 2);

      let xResetBox = null;
      if (hasXOff) {
        const rx = xWheelX + xWheelW + 6;
        const ry = xWheelY - 0.5;
        const rw = 26;
        const rh = 14;
        ctx.fillStyle = theme.disabledPillBg;
        ctx.strokeStyle = theme.cursorLine;
        ctx.lineWidth = 1;
        this._roundRect(ctx, rx, ry, rw, rh, 4);
        ctx.fill();
        ctx.stroke();
        ctx.font = `600 9.5px ${FONT_MONO}`;
        ctx.fillStyle = theme.cursorLine;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tr.wheelReset, rx + rw / 2, ry + rh / 2 + 0.5);
        xResetBox = { x: rx, y: ry, w: rw, h: rh };
      }

      this._xWheelBox = {
        xCenter,
        fullSpan,
        wheel: { x: xWheelX - 3, y: xWheelY - 3, w: xWheelW + 6, h: xWheelH + 6 },
        reset: xResetBox
      };

      ctx.save();
      ctx.translate(13, top + plotH / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tr.yAxisTrans, 0, 0);
      ctx.restore();
    }

    _drawVerticalThumbwheel(ctx, x, y, w, h, normShift, active, theme) {
      ctx.save();
      ctx.fillStyle = theme.disabledPillBg;
      ctx.strokeStyle = active ? theme.cursorLine : theme.border;
      ctx.lineWidth = active ? 1.2 : 1.0;
      this._roundRect(ctx, x, y, w, h, 5);
      ctx.fill();
      ctx.stroke();

      // Clip inside capsule for rolling knurled grip grooves
      ctx.beginPath();
      this._roundRect(ctx, x + 1, y + 6, w - 2, h - 12, 3);
      ctx.clip();

      const spacing = 5;
      // Moving axis upward (+normShift) rolls ridges upward smoothly
      const phase = (((-normShift * 28) % spacing) + spacing) % spacing;
      ctx.strokeStyle = active ? theme.cursorLine : theme.zeroLine;
      ctx.lineWidth = 1.1;
      for (let gy = y + 6 + phase; gy <= y + h - 6; gy += spacing) {
        ctx.beginPath();
        ctx.moveTo(x + 3, gy);
        ctx.lineTo(x + w - 3, gy);
        ctx.stroke();
      }
      ctx.restore();

      // Top & bottom micro chevrons
      ctx.save();
      ctx.fillStyle = active ? theme.cursorLine : theme.textMuted;
      const cx = x + w / 2;
      ctx.beginPath();
      ctx.moveTo(cx, y + 2.2);
      ctx.lineTo(cx - 2.4, y + 5.2);
      ctx.lineTo(cx + 2.4, y + 5.2);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(cx, y + h - 2.2);
      ctx.lineTo(cx - 2.4, y + h - 5.2);
      ctx.lineTo(cx + 2.4, y + h - 5.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _drawHorizontalThumbwheel(ctx, x, y, w, h, normShift, active, theme) {
      ctx.save();
      ctx.fillStyle = theme.disabledPillBg;
      ctx.strokeStyle = active ? theme.cursorLine : theme.border;
      ctx.lineWidth = active ? 1.2 : 1.0;
      this._roundRect(ctx, x, y, w, h, 5);
      ctx.fill();
      ctx.stroke();

      // Clip inside capsule for rolling vertical grip grooves
      ctx.beginPath();
      this._roundRect(ctx, x + 7, y + 1, w - 14, h - 2, 3);
      ctx.clip();

      const spacing = 5.5;
      const phase = (((normShift * 36) % spacing) + spacing) % spacing;
      ctx.strokeStyle = active ? theme.cursorLine : theme.zeroLine;
      ctx.lineWidth = 1.1;
      for (let gx = x + 7 + phase; gx <= x + w - 7; gx += spacing) {
        ctx.beginPath();
        ctx.moveTo(gx, y + 2.8);
        ctx.lineTo(gx, y + h - 2.8);
        ctx.stroke();
      }
      ctx.restore();

      // Left & right micro chevrons
      ctx.save();
      ctx.fillStyle = active ? theme.cursorLine : theme.textMuted;
      const cy = y + h / 2;
      ctx.beginPath();
      ctx.moveTo(x + 2.5, cy);
      ctx.lineTo(x + 5.6, cy - 2.4);
      ctx.lineTo(x + 5.6, cy + 2.4);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(x + w - 2.5, cy);
      ctx.lineTo(x + w - 5.6, cy - 2.4);
      ctx.lineTo(x + w - 5.6, cy + 2.4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _drawSpectrumLegend(ctx, left, y, plotW, theme, tr) {
      ctx.save();
      ctx.font = `10.5px ${FONT_SANS}`;
      ctx.textBaseline = 'middle';

      const items = [
        { label: tr.legCold, color: theme.coldLorentz, dashed: true },
        { label: tr.legHot, color: theme.hotLorentz, dashed: false },
        { label: tr.legFwd, color: theme.traceUp, dashed: false, thick: true },
        { label: tr.legBwd, color: theme.traceDown, dashed: false, thick: true }
      ];

      let x = left;
      items.forEach((it) => {
        ctx.save();
        if (it.dashed) ctx.setLineDash([4, 3]);
        ctx.strokeStyle = it.color;
        ctx.lineWidth = it.thick ? 2.4 : 1.7;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 15, y);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = theme.textSecondary;
        ctx.textAlign = 'left';
        ctx.fillText(it.label, x + 19, y);
        x += 26 + ctx.measureText(it.label).width;
      });
      ctx.restore();
    }

    _roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
  }

  root.OpenLNCavityCharts = OpenLNCavityCharts;
})(typeof globalThis !== 'undefined' ? globalThis : this);
