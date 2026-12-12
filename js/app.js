/**
 * Open-LN-Cavity — Application Controller & UI Bindings
 */
(function (root) {
  'use strict';

  const I18n = root.OpenLNCavityI18n;
  const Physics = root.OpenLNCavityPhysics;
  const ChartsClass = root.OpenLNCavityCharts;

  const PARAM_SPECS = [
    { key: 'scanRangeLinewidths', decimals: 2 },
    { key: 'scanCenterLinewidths', decimals: 2 },
    { key: 'tFwd_ms', decimals: 1, resetsSweep: true },
    { key: 'tPlaneHigh_ms', decimals: 1, resetsSweep: true },
    { key: 'tBwd_ms', decimals: 1, resetsSweep: true },
    { key: 'tPlaneLow_ms', decimals: 1, resetsSweep: true },
    { key: 'displayPeriods', decimals: 0, integer: true, resetsSweep: true },
    { key: 'manualStep_pm', decimals: 2 },
    { key: 'manualSmoothCoeff', decimals: 2 },
    { key: 'spectrumHalfSpan_pm', decimals: 1 },
    { key: 'power_mW', decimals: 2 },
    { key: 'linewidth_pm', decimals: 2 },
    { key: 'couplingDepth', decimals: 2 },
    { key: 'lambda0_nm', decimals: 1 },
    { key: 'alphaTh_pmPerMw', decimals: 2 },
    { key: 'tauTh_ms', decimals: 2 },
    { key: 'alphaPr_pmPerMw', decimals: 2 },
    { key: 'tauPr_ms', decimals: 2 }
  ];

  class OpenLNCavityApp {
    constructor() {
      this.lang = 'zh';
      this.params = Physics.sanitizeParams(Physics.DEFAULT_PARAMS);
      this.params.displayPeriods = Math.max(1, Math.round(this.params.displayPeriods));

      this.running = true;
      this.lastFrameTs = null;
      this.traceHistoryCycles = 1.05;

      this.simBuffer = {
        displayMode: 'sweep', // 'sweep' (original fixed 2T sweep) or 'roll' (rolling oscilloscope)
        currentState: Physics.createInitialState(this.params),
        paramEpoch: 1,
        frameIndex: 0,
        windowStartMs: 0,
        cursorWindowMs: 0,
        currentSweep: [],
        prevSweep: [],
        rollHistory: [],
        spectrumTrace: []
      };

      const timeCanvas = document.getElementById('timeChartCanvas');
      const specCanvas = document.getElementById('spectrumCanvas');
      this.charts = new ChartsClass(timeCanvas, specCanvas);
      this.charts.onRequestRender = () => {
        this.charts.renderAll(this.simBuffer, this.params, Physics);
      };
      this.charts.onSpectrumCenterChange = (nextCenterPm) => {
        this.params.spectrumCenter_pm = nextCenterPm;
        this.params = Physics.sanitizeParams(this.params);
        this.charts.renderAll(this.simBuffer, this.params, Physics);
      };

      const verBadge = document.getElementById('appVersionBadge');
      if (verBadge && Physics.VERSION) {
        verBadge.textContent = `v${Physics.VERSION}`;
      }

      this._seedInitialPoint();
      this._initControls();
      this.setLanguage('zh');
      this._startLoop();
    }

    _t() {
      return I18n.getStrings(this.lang);
    }

    setLanguage(lang) {
      this.lang = lang === 'en' ? 'en' : 'zh';
      const tr = this._t();
      document.documentElement.setAttribute('lang', this.lang === 'en' ? 'en' : 'zh-CN');
      document.title = tr.pageTitle;

      document.querySelectorAll('[data-i18n]').forEach((el) => {
        const key = el.getAttribute('data-i18n');
        if (typeof tr[key] === 'string') el.textContent = tr[key];
      });
      document.querySelectorAll('[data-i18n-html]').forEach((el) => {
        const key = el.getAttribute('data-i18n-html');
        if (typeof tr[key] === 'string') el.innerHTML = tr[key];
      });
      document.querySelectorAll('[data-i18n-title]').forEach((el) => {
        const key = el.getAttribute('data-i18n-title');
        if (typeof tr[key] === 'string') el.setAttribute('title', tr[key]);
      });

      const btnZh = document.getElementById('btnLangZh');
      const btnEn = document.getElementById('btnLangEn');
      if (btnZh && btnEn) {
        btnZh.classList.toggle('active', this.lang === 'zh');
        btnEn.classList.toggle('active', this.lang === 'en');
      }

      const playBtn = document.getElementById('btnPlayPause');
      if (playBtn) {
        playBtn.textContent = this.running ? tr.btnPause : tr.btnResume;
      }

      const themeBtn = document.getElementById('btnTheme');
      if (themeBtn) {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        themeBtn.textContent = isDark ? tr.btnThemeLight : tr.btnThemeDark;
      }

      this._refreshPresetLabels();
      this._populateReferencesModal();
      this._updateDerivedBadges();
      this.charts.setLanguage(this.lang);
      this.charts.renderAll(this.simBuffer, this.params, Physics);
    }

    _seedInitialPoint() {
      const st = Physics.createInitialState(this.params);
      this.simBuffer.paramEpoch = (this.simBuffer.paramEpoch || 0) + 1;
      this.simBuffer.currentState = st;
      this.simBuffer.frameIndex = 0;
      this.simBuffer.windowStartMs = 0;
      this.simBuffer.cursorWindowMs = 0;
      this.simBuffer.currentSweep = [{ ...st, win_ms: 0, epoch: this.simBuffer.paramEpoch }];
      this.simBuffer.prevSweep = [];
      this.simBuffer.rollHistory = [{ ...st, win_ms: 0, epoch: this.simBuffer.paramEpoch }];
      this.simBuffer.spectrumTrace = [
        { t_ms: 0, x: st.laserDetuning_pm, y: st.transmission, phase: st.phase }
      ];
    }

    resetSimulation() {
      this.params.spectrumCenter_pm = 0.0;
      this.charts.resetYPanOffsets();
      this._seedInitialPoint();
      this.charts.renderAll(this.simBuffer, this.params, Physics);
    }

    _clearSweepOnTimingChange() {
      const metrics = Physics.getDerivedMetrics(this.params);
      const window_ms = metrics.window_ms;
      const t = this.simBuffer.currentState.t_ms;
      const frameIdx = Math.floor(t / window_ms);
      const win_ms = t - frameIdx * window_ms;
      const snap = Physics.buildSampleSnapshot(
        t,
        this.simBuffer.currentState.dLambdaTh_pm,
        this.simBuffer.currentState.dLambdaPr_pm,
        this.params,
        this.simBuffer.currentState.laserDetuning_pm
      );

      this.simBuffer.paramEpoch = (this.simBuffer.paramEpoch || 0) + 1;
      this.simBuffer.currentState = snap;
      this.simBuffer.frameIndex = frameIdx;
      this.simBuffer.windowStartMs = frameIdx * window_ms;
      this.simBuffer.cursorWindowMs = win_ms;
      this.simBuffer.prevSweep = [];
      this.simBuffer.currentSweep = [{ ...snap, win_ms, epoch: this.simBuffer.paramEpoch }];
      this.simBuffer.rollHistory = [{ ...snap, win_ms, epoch: this.simBuffer.paramEpoch }];
      this.simBuffer.spectrumTrace = [
        { t_ms: t, x: snap.laserDetuning_pm, y: snap.transmission, phase: snap.phase }
      ];
    }

    advanceBy(dt_ms) {
      const result = Physics.stepSimulation(this.simBuffer.currentState, dt_ms, this.params);
      const metrics = Physics.getDerivedMetrics(this.params);
      const window_ms = metrics.window_ms;
      const cycle_ms = metrics.cycle_ms;

      const winEps = 1e-12 * window_ms;
      for (let i = 0; i < result.samples.length; i++) {
        const s = result.samples[i];
        const fIdx = Math.floor((s.t_ms + winEps) / window_ms);
        const win_ms = Math.max(0.0, s.t_ms - fIdx * window_ms);

        if (fIdx !== this.simBuffer.frameIndex) {
          if (fIdx === this.simBuffer.frameIndex + 1) {
            this.simBuffer.prevSweep = this.simBuffer.currentSweep;
          } else {
            this.simBuffer.prevSweep = [];
          }
          this.simBuffer.currentSweep = [];
          this.simBuffer.frameIndex = fIdx;
          this.simBuffer.windowStartMs = fIdx * window_ms;
        }

        const tagged = { ...s, win_ms, epoch: this.simBuffer.paramEpoch };
        this.simBuffer.currentSweep.push(tagged);
        this.simBuffer.rollHistory.push(tagged);
        this.simBuffer.spectrumTrace.push({
          t_ms: s.t_ms,
          x: s.laserDetuning_pm,
          y: s.transmission,
          phase: s.phase,
          cycleReset: Boolean(s.cycleReset)
        });
      }

      this.simBuffer.currentState = result.state;
      this.simBuffer.cursorWindowMs =
        result.state.t_ms - this.simBuffer.frameIndex * window_ms;

      // Trim rollHistory to keep ~1.25 * window_ms for seamless Sweep <-> Roll switching
      const minRollTime = result.state.t_ms - 1.25 * window_ms;
      let rollCut = 0;
      const rh = this.simBuffer.rollHistory;
      while (rollCut < rh.length - 2 && rh[rollCut].t_ms < minRollTime) {
        rollCut++;
      }
      if (rollCut > 0) {
        this.simBuffer.rollHistory = rh.slice(rollCut);
      }

      // Trim XY spectrum trajectory:
      // In Keyboard Manual Mode, prune right where the alpha fade reaches 0 (disappears)
      const manualFadeSpanMs = Math.max(4.0, 3.2 * this.params.simSpeed_msPerSec);
      const minTraceTime = this.params.manualScanMode
        ? result.state.t_ms - manualFadeSpanMs
        : result.state.t_ms - this.traceHistoryCycles * cycle_ms;
      let cutIdx = 0;
      const tr = this.simBuffer.spectrumTrace;
      while (cutIdx < tr.length - 2 && tr[cutIdx].t_ms < minTraceTime) {
        cutIdx++;
      }
      if (cutIdx > 0) {
        this.simBuffer.spectrumTrace = tr.slice(cutIdx);
      }
    }

    _initControls() {
      // Play / Pause
      const playBtn = document.getElementById('btnPlayPause');
      playBtn.addEventListener('click', () => {
        this.running = !this.running;
        this.lastFrameTs = null;
        const tr = this._t();
        playBtn.textContent = this.running ? tr.btnPause : tr.btnResume;
        playBtn.classList.toggle('btn-primary', !this.running);
      });

      // Single step
      document.getElementById('btnStep').addEventListener('click', () => {
        if (this.running) {
          this.running = false;
          playBtn.textContent = this._t().btnResume;
          playBtn.classList.add('btn-primary');
        }
        const cycle_ms = Physics.getCyclePeriodMs(this.params);
        this.advanceBy(cycle_ms / 40.0);
        this.charts.renderAll(this.simBuffer, this.params, Physics);
      });

      // Reset
      document.getElementById('btnReset').addEventListener('click', () => {
        this.resetSimulation();
      });

      // Continuous Mode checkboxes (synced between top toolbar & scan section)
      const chkContTop = document.getElementById('chkContinuousTop');
      const chkContPanel = document.getElementById('chkContinuousPanel');
      const pillContTop = document.getElementById('pillContinuousTop');

      const syncContinuousUI = () => {
        const on = Boolean(this.params.continuousMode);
        chkContTop.checked = on;
        chkContPanel.checked = on;
        pillContTop.classList.toggle('active', on);
      };
      this._syncContinuousUI = syncContinuousUI;
      syncContinuousUI();

      const setContinuousMode = (enabled) => {
        this.params.continuousMode = Boolean(enabled);
        syncContinuousUI();
        this._updateDerivedBadges();
        this.charts.renderAll(this.simBuffer, this.params, Physics);
      };

      chkContTop.addEventListener('change', () => setContinuousMode(chkContTop.checked));
      chkContPanel.addEventListener('change', () => setContinuousMode(chkContPanel.checked));

      // Large 4x1 Window Display Mode Toggle: Sweep ('sweep') vs Roll ('roll')
      const btnModeSweep = document.getElementById('btnModeSweep');
      const btnModeRoll = document.getElementById('btnModeRoll');
      const setDisplayMode = (mode) => {
        this.simBuffer.displayMode = mode === 'roll' ? 'roll' : 'sweep';
        btnModeSweep.classList.toggle('active', this.simBuffer.displayMode === 'sweep');
        btnModeRoll.classList.toggle('active', this.simBuffer.displayMode === 'roll');
        this._updateDerivedBadges();
        this.charts.renderAll(this.simBuffer, this.params, Physics);
      };
      btnModeSweep.addEventListener('click', () => setDisplayMode('sweep'));
      btnModeRoll.addEventListener('click', () => setDisplayMode('roll'));

      // Laser Scan Control Mode: Auto Periodic Sweep vs Keyboard Left/Right Real-Time Tuning
      const btnScanAuto = document.getElementById('btnScanAuto');
      const btnScanManual = document.getElementById('btnScanManual');
      const manualTuneBox = document.getElementById('manualTuneBox');
      const manualDetInput = document.getElementById('num_manualDetuning_pm');

      const syncManualUI = () => {
        const isMan = Boolean(this.params.manualScanMode);
        btnScanAuto.classList.toggle('active', !isMan);
        btnScanManual.classList.toggle('active', isMan);
        manualTuneBox.classList.toggle('active-manual', isMan);
        manualDetInput.value = Number(this.params.manualDetuning_pm).toFixed(2);
      };
      this._syncManualUI = syncManualUI;

      const setManualScanMode = (enableManual) => {
        const nextManual = Boolean(enableManual);
        if (nextManual && !this.params.manualScanMode) {
          // Grab current instantaneous laser detuning smoothly without discontinuity
          this.params.manualDetuning_pm = this.simBuffer.currentState.laserDetuning_pm;
        }
        this.params.manualScanMode = nextManual;
        this.params = Physics.sanitizeParams(this.params);
        this.simBuffer.paramEpoch = (this.simBuffer.paramEpoch || 0) + 1;
        this.simBuffer.prevSweep = [];
        this.charts.resetYPanOffsets();
        this._applyInstantWavelengthUpdate();
        syncManualUI();
        this._updateDerivedBadges();
        this.charts.renderAll(this.simBuffer, this.params, Physics);
      };

      btnScanAuto.addEventListener('click', () => setManualScanMode(false));
      btnScanManual.addEventListener('click', () => setManualScanMode(true));

      const stepManualWavelength = (direction) => {
        if (!this.params.manualScanMode) {
          this.params.manualDetuning_pm = this.simBuffer.currentState.laserDetuning_pm;
          this.params.manualScanMode = true;
        }
        this.params.manualDetuning_pm += direction * this.params.manualStep_pm;
        this.params = Physics.sanitizeParams(this.params);
        this._applyInstantWavelengthUpdate();
        syncManualUI();
        this._updateDerivedBadges();
        this.charts.renderAll(this.simBuffer, this.params, Physics);
      };

      document.getElementById('btnStepLeft').addEventListener('click', () => stepManualWavelength(-1));
      document.getElementById('btnStepRight').addEventListener('click', () => stepManualWavelength(+1));
      document.getElementById('btnManualZero').addEventListener('click', () => {
        if (!this.params.manualScanMode) {
          this.params.manualScanMode = true;
        }
        this.params.manualDetuning_pm = 0.0;
        this._applyInstantWavelengthUpdate();
        syncManualUI();
        this._updateDerivedBadges();
        this.charts.renderAll(this.simBuffer, this.params, Physics);
      });

      manualDetInput.addEventListener('change', () => {
        const v = Number(manualDetInput.value);
        if (!Number.isFinite(v)) return;
        if (!this.params.manualScanMode) {
          this.params.manualScanMode = true;
        }
        this.params.manualDetuning_pm = v;
        this.params = Physics.sanitizeParams(this.params);
        this._applyInstantWavelengthUpdate();
        syncManualUI();
        this._updateDerivedBadges();
        this.charts.renderAll(this.simBuffer, this.params, Physics);
      });

      // Global Keyboard Left / Right Arrow Listener for Real-Time Wavelength Stepping
      window.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        const el = document.activeElement;
        if (el) {
          const tag = el.tagName;
          if (tag === 'TEXTAREA' || tag === 'SELECT') return;
          if (tag === 'INPUT' && (el.type === 'number' || el.type === 'text')) return;
          // If a range slider still had focus from a previous mouse drag, blur it so <- / -> controls wavelength
          if (tag === 'INPUT' && el.type === 'range') {
            el.blur();
          }
        }
        e.preventDefault();
        stepManualWavelength(e.key === 'ArrowLeft' ? -1 : +1);
      });

      syncManualUI();

      // Clear XY spectrum trace
      document.getElementById('btnClearTrace').addEventListener('click', () => {
        const st = this.simBuffer.currentState;
        this.simBuffer.spectrumTrace = [
          { t_ms: st.t_ms, x: st.laserDetuning_pm, y: st.transmission, phase: st.phase }
        ];
        this.charts.renderAll(this.simBuffer, this.params, Physics);
      });

      // Simulation speed slider
      const speedSlider = document.getElementById('simSpeedRange');
      const speedVal = document.getElementById('simSpeedVal');
      const syncSpeedUI = () => {
        speedSlider.value = this.params.simSpeed_msPerSec;
        speedVal.textContent = `${this.params.simSpeed_msPerSec.toFixed(1)} ms/s`;
      };
      syncSpeedUI();
      speedSlider.addEventListener('input', () => {
        this.params.simSpeed_msPerSec = Number(speedSlider.value);
        speedVal.textContent = `${this.params.simSpeed_msPerSec.toFixed(1)} ms/s`;
      });

      // Language switch (zh / en)
      document.getElementById('btnLangZh').addEventListener('click', () => this.setLanguage('zh'));
      document.getElementById('btnLangEn').addEventListener('click', () => this.setLanguage('en'));

      // Theme switch
      const themeBtn = document.getElementById('btnTheme');
      themeBtn.addEventListener('click', () => {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        const next = isDark ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        this.charts.setTheme(next);
        const tr = this._t();
        themeBtn.textContent = next === 'dark' ? tr.btnThemeLight : tr.btnThemeDark;
        this.charts.renderAll(this.simBuffer, this.params, Physics);
      });

      // CSV export
      document.getElementById('btnExportCsv').addEventListener('click', () => {
        this._exportCurrentSweepCsv();
      });

      // Model & References Modal
      const modal = document.getElementById('modelModal');
      document.getElementById('btnOpenModel').addEventListener('click', () => {
        modal.classList.add('open');
      });
      document.getElementById('btnCloseModel').addEventListener('click', () => {
        modal.classList.remove('open');
      });
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('open');
      });

      // Effect Toggles (Thermal & Photorefractive)
      const thCheck = document.getElementById('toggleThermal');
      const prCheck = document.getElementById('togglePr');
      const thCard = document.getElementById('cardThermal');
      const prCard = document.getElementById('cardPr');

      const syncEffectCards = () => {
        thCheck.checked = this.params.thermalEnabled;
        prCheck.checked = this.params.prEnabled;
        thCard.classList.toggle('active-th', this.params.thermalEnabled);
        prCard.classList.toggle('active-pr', this.params.prEnabled);
      };
      this._syncEffectCards = syncEffectCards;
      syncEffectCards();

      const applyEffectToggle = () => {
        this.params.thermalEnabled = thCheck.checked;
        this.params.prEnabled = prCheck.checked;
        if (!this.params.thermalEnabled) {
          this.simBuffer.currentState.dLambdaTh_pm = 0.0;
        }
        if (!this.params.prEnabled) {
          this.simBuffer.currentState.dLambdaPr_pm = 0.0;
        }
        this.simBuffer.paramEpoch = (this.simBuffer.paramEpoch || 0) + 1;
        this.simBuffer.prevSweep = [];
        this.charts.resetYPanOffsets();
        this.simBuffer.currentState = Physics.buildSampleSnapshot(
          this.simBuffer.currentState.t_ms,
          this.simBuffer.currentState.dLambdaTh_pm,
          this.simBuffer.currentState.dLambdaPr_pm,
          this.params,
          this.simBuffer.currentState.laserDetuning_pm
        );
        syncEffectCards();
        this._updateDerivedBadges();
        this.charts.renderAll(this.simBuffer, this.params, Physics);
      };

      thCheck.addEventListener('change', applyEffectToggle);
      prCheck.addEventListener('change', applyEffectToggle);
      thCard.addEventListener('click', (e) => {
        if (e.target !== thCheck) {
          thCheck.checked = !thCheck.checked;
          applyEffectToggle();
        }
      });
      prCard.addEventListener('click', (e) => {
        if (e.target !== prCheck) {
          prCheck.checked = !prCheck.checked;
          applyEffectToggle();
        }
      });

      // Preset selector
      const presetSelect = document.getElementById('presetSelect');
      const presetHint = document.getElementById('presetHint');
      Object.entries(Physics.PRESETS).forEach(([id, preset]) => {
        const opt = document.createElement('option');
        opt.value = id;
        opt.textContent = preset.name;
        presetSelect.appendChild(opt);
      });
      presetHint.textContent = Physics.PRESETS.default_coupled.description;

      presetSelect.addEventListener('change', () => {
        const chosen = Physics.PRESETS[presetSelect.value];
        if (!chosen) return;
        const manualSpectrumHalfSpan = this.params.spectrumHalfSpan_pm;
        const keepContinuous = this.params.continuousMode;
        const keepManualStep = this.params.manualStep_pm;
        const keepManualSmooth = this.params.manualSmoothCoeff;
        this.params = Physics.sanitizeParams({
          ...chosen.params,
          spectrumHalfSpan_pm: manualSpectrumHalfSpan,
          continuousMode: keepContinuous,
          manualStep_pm: keepManualStep,
          manualSmoothCoeff: keepManualSmooth,
          manualScanMode: false
        });
        this.params.displayPeriods = Math.max(1, Math.round(this.params.displayPeriods));
        presetHint.textContent =
          this.lang === 'en' ? chosen.description_en : chosen.description;
        this._syncAllInputsFromParams();
        syncSpeedUI();
        syncEffectCards();
        syncContinuousUI();
        syncManualUI();
        this._updateDerivedBadges();
        this.resetSimulation();
      });

      // Header shortcut input & manual 1-click fit button for top-right X-axis half-span
      const headerAxisInput = document.getElementById('header_spectrumHalfSpan_pm');
      headerAxisInput.addEventListener('change', () => {
        const v = Number(headerAxisInput.value);
        if (!Number.isFinite(v)) return;
        this.params.spectrumHalfSpan_pm = v;
        this.params = Physics.sanitizeParams(this.params);
        this._syncAllInputsFromParams();
        this.charts.renderAll(this.simBuffer, this.params, Physics);
      });

      document.getElementById('btnFitSpectrumX').addEventListener('click', () => {
        const b = Physics.estimateDetuningBounds(this.params);
        const maxNeeded = Math.max(
          Math.abs(b.laserMin_pm),
          Math.abs(b.laserMax_pm),
          2.5 * this.params.linewidth_pm
        );
        const fitted = Math.max(0.5, Math.ceil(maxNeeded * 1.22 * 2) / 2);
        this.params.spectrumHalfSpan_pm = fitted;
        this.params.spectrumCenter_pm = 0.0;
        this.params = Physics.sanitizeParams(this.params);
        this._syncAllInputsFromParams();
        this.charts.renderAll(this.simBuffer, this.params, Physics);
      });

      // Numeric + Range two-way bindings
      PARAM_SPECS.forEach((spec) => {
        const rangeEl = document.getElementById(`range_${spec.key}`);
        const numEl = document.getElementById(`num_${spec.key}`);
        if (!rangeEl || !numEl) return;

        const setVal = (rawVal) => {
          let v = Number(rawVal);
          if (!Number.isFinite(v)) return;
          if (spec.integer) v = Math.max(1, Math.round(v));
          this.params[spec.key] = v;
          this.params = Physics.sanitizeParams(this.params);
          if (spec.integer) {
            this.params[spec.key] = Math.max(1, Math.round(this.params[spec.key]));
          }
          const clean = this.params[spec.key];
          rangeEl.value = clean;
          numEl.value = clean.toFixed(spec.decimals);

          if (spec.resetsSweep) {
            this._clearSweepOnTimingChange();
          } else {
            if (spec.key !== 'spectrumHalfSpan_pm') {
              // Reset Y-axis scale epoch, pan offsets & stale ghost sweep when detailed parameters change
              this.simBuffer.paramEpoch = (this.simBuffer.paramEpoch || 0) + 1;
              this.simBuffer.prevSweep = [];
              this.charts.resetYPanOffsets();
            }
            this.simBuffer.currentState = Physics.buildSampleSnapshot(
              this.simBuffer.currentState.t_ms,
              this.simBuffer.currentState.dLambdaTh_pm,
              this.simBuffer.currentState.dLambdaPr_pm,
              this.params,
              this.simBuffer.currentState.laserDetuning_pm
            );
          }
          if (spec.key === 'spectrumHalfSpan_pm') {
            headerAxisInput.value = clean.toFixed(spec.decimals);
          }
          this._updateDerivedBadges();
          this.charts.renderAll(this.simBuffer, this.params, Physics);
        };

        rangeEl.addEventListener('input', () => setVal(rangeEl.value));
        numEl.addEventListener('change', () => setVal(numEl.value));
      });

      this._syncAllInputsFromParams();

      window.addEventListener('resize', () => {
        this.charts.renderAll(this.simBuffer, this.params, Physics);
      });
    }

    _applyInstantWavelengthUpdate() {
      const st = this.simBuffer.currentState;
      const metrics = Physics.getDerivedMetrics(this.params);
      const window_ms = metrics.window_ms;
      const winEps = 1e-12 * window_ms;
      const fIdx = Math.floor((st.t_ms + winEps) / window_ms);
      const win_ms = Math.max(0.0, st.t_ms - fIdx * window_ms);

      const tauL = Physics.getLaserSmoothTauMs(this.params);
      // When smoothing coefficient > 0 in manual mode, keep instantaneous laser wavelength continuous
      // so stepSimulation glides it smoothly toward manualDetuning_pm; jump immediately only if coeff == 0.
      const explicitLaserDet = this.params.manualScanMode
        ? tauL > 1e-6
          ? st.laserDetuning_pm
          : this.params.manualDetuning_pm
        : undefined;

      const updated = Physics.buildSampleSnapshot(
        st.t_ms,
        st.dLambdaTh_pm,
        st.dLambdaPr_pm,
        this.params,
        explicitLaserDet
      );
      this.simBuffer.currentState = updated;
      if (!this.params.manualScanMode || !(tauL > 1e-6)) {
        const tagged = { ...updated, win_ms, epoch: this.simBuffer.paramEpoch };
        this.simBuffer.currentSweep.push(tagged);
        this.simBuffer.rollHistory.push(tagged);
        this.simBuffer.spectrumTrace.push({
          t_ms: updated.t_ms,
          x: updated.laserDetuning_pm,
          y: updated.transmission,
          phase: updated.phase,
          cycleReset: false
        });
      }
    }

    _syncAllInputsFromParams() {
      PARAM_SPECS.forEach((spec) => {
        const rangeEl = document.getElementById(`range_${spec.key}`);
        const numEl = document.getElementById(`num_${spec.key}`);
        if (!rangeEl || !numEl) return;
        const val = this.params[spec.key];
        rangeEl.value = val;
        numEl.value = Number(val).toFixed(spec.decimals);
      });
      const headerAxisInput = document.getElementById('header_spectrumHalfSpan_pm');
      if (headerAxisInput) {
        headerAxisInput.value = Number(this.params.spectrumHalfSpan_pm).toFixed(1);
      }
      const manualDetInput = document.getElementById('num_manualDetuning_pm');
      if (manualDetInput) {
        manualDetInput.value = Number(this.params.manualDetuning_pm).toFixed(2);
      }
    }

    _refreshPresetLabels() {
      const presetSelect = document.getElementById('presetSelect');
      const presetHint = document.getElementById('presetHint');
      if (!presetSelect) return;
      Array.from(presetSelect.options).forEach((opt) => {
        const p = Physics.PRESETS[opt.value];
        if (p) {
          opt.textContent = this.lang === 'en' ? p.name_en : p.name;
        }
      });
      const currentPreset = Physics.PRESETS[presetSelect.value] || Physics.PRESETS.default_coupled;
      if (presetHint && currentPreset) {
        presetHint.textContent =
          this.lang === 'en' ? currentPreset.description_en : currentPreset.description;
      }
    }

    _updateDerivedBadges() {
      const tr = this._t();
      const m = Physics.getDerivedMetrics(this.params);
      const qStr = (m.loadedQ / 1e6).toFixed(2);
      document.getElementById('cavityMetaBadge').textContent =
        `Q_L = ${qStr}×10⁶ | Δν₀ = ${m.linewidth_MHz.toFixed(1)} MHz`;

      const stepLw = this.params.manualStep_pm / this.params.linewidth_pm;
      const stepBadge = document.getElementById('manualStepLwBadge');
      if (stepBadge) {
        stepBadge.textContent = `${this.params.manualStep_pm.toFixed(2)} pm (${stepLw.toFixed(2)} δλ₀)`;
      }

      const tauL = Physics.getLaserSmoothTauMs(this.params);
      const smoothBadge = document.getElementById('manualSmoothBadge');
      if (smoothBadge) {
        smoothBadge.textContent =
          tauL <= 1e-6
            ? tr.instantStep
            : `${this.params.manualSmoothCoeff.toFixed(2)} (τ_L = ${tauL.toFixed(1)} ms)`;
      }

      if (this.params.manualScanMode) {
        const detStr = `${this.params.manualDetuning_pm >= 0 ? '+' : ''}${this.params.manualDetuning_pm.toFixed(2)}`;
        document.getElementById('scanMetaBadge').textContent =
          tr.badgeManualScan(detStr, this.params.manualStep_pm.toFixed(2));
      } else {
        document.getElementById('scanMetaBadge').textContent =
          `[${m.minDetuning_pm >= 0 ? '+' : ''}${m.minDetuning_pm.toFixed(1)}, ${m.maxDetuning_pm >= 0 ? '+' : ''}${m.maxDetuning_pm.toFixed(1)}] pm · T = ${m.cycle_ms.toFixed(1)} ms`;
      }

      const viewTag = this.simBuffer.displayMode === 'roll' ? tr.badgeViewRoll : tr.badgeViewSweep;
      if (this.params.manualScanMode) {
        document.getElementById('timeWindowMeta').textContent =
          tr.badgeWindowManual(viewTag, m.window_ms.toFixed(1));
      } else {
        const modeTag = this.params.continuousMode ? tr.badgeContOn : tr.badgeContOff;
        document.getElementById('timeWindowMeta').textContent = tr.badgeWindowAuto(
          viewTag,
          modeTag,
          this.params.displayPeriods,
          m.window_ms.toFixed(1),
          this.params.tFwd_ms.toFixed(1),
          this.params.tPlaneHigh_ms.toFixed(1),
          this.params.tBwd_ms.toFixed(1),
          this.params.tPlaneLow_ms.toFixed(1)
        );
      }

      document.getElementById('spectrumMeta').textContent = tr.badgeSpecStatus(
        this.params.lambda0_nm.toFixed(1),
        this.params.thermalEnabled,
        this.params.prEnabled
      );
    }

    _populateReferencesModal() {
      const container = document.getElementById('refListContainer');
      if (!container) return;
      container.innerHTML = '';
      const isEn = this.lang === 'en';
      Physics.REFERENCES.forEach((ref) => {
        const div = document.createElement('div');
        div.className = 'ref-card';
        const tag = isEn ? ref.tag_en : ref.tag;
        const note = isEn ? ref.note_en : ref.note;
        div.innerHTML = `
          <span class="ref-tag">${tag}</span>
          <div class="ref-title">${ref.title}</div>
          <div class="ref-meta">${ref.authors} — <em>${ref.venue}</em> · DOI: <a href="${ref.url}" target="_blank" rel="noopener">${ref.doi}</a></div>
          <div class="ref-note">${note}</div>
        `;
        container.appendChild(div);
      });
    }

    _exportCurrentSweepCsv() {
      const samples =
        this.simBuffer.displayMode === 'roll'
          ? this.simBuffer.rollHistory
          : this.simBuffer.currentSweep;
      if (!samples.length) return;
      const lines = [
        't_ms,window_t_ms,phase,wavelength_nm,laser_detuning_pm,thermal_shift_pm,photorefractive_shift_pm,total_resonance_shift_pm,transmission'
      ];
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        lines.push(
          [
            s.t_ms.toFixed(5),
            s.win_ms.toFixed(5),
            s.phase,
            s.wavelength_nm.toFixed(7),
            s.laserDetuning_pm.toFixed(5),
            s.dLambdaTh_pm.toFixed(5),
            s.dLambdaPr_pm.toFixed(5),
            s.dLambdaRes_pm.toFixed(5),
            s.transmission.toFixed(6)
          ].join(',')
        );
      }
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Open-LN-Cavity_WGM_${Date.now()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    }

    _startLoop() {
      const tick = (ts) => {
        if (this.running) {
          if (this.lastFrameTs !== null) {
            // Clamp wall-clock delta so background tab resume doesn't jump wildly
            const wallDtSec = Math.min(0.06, Math.max(0.0, (ts - this.lastFrameTs) / 1000.0));
            const physDtMs = wallDtSec * this.params.simSpeed_msPerSec;
            if (physDtMs > 0) {
              this.advanceBy(physDtMs);
            }
          }
          this.lastFrameTs = ts;
        }
        this.charts.renderAll(this.simBuffer, this.params, Physics);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    root.openLNCavityApp = new OpenLNCavityApp();
  });
})(typeof globalThis !== 'undefined' ? globalThis : this);
