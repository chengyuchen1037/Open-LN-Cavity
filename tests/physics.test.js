const test = require('node:test');
const assert = require('node:assert/strict');
const Physics = require('../js/physics.js');

test('Default parameters satisfy user specification (+/-3 linewidths, 2 periods, 4-stage cycle, both effects ON)', () => {
  const p = Physics.DEFAULT_PARAMS;
  assert.equal(p.scanRangeLinewidths, 3.0);
  assert.equal(p.displayPeriods, 2);
  assert.ok(p.tFwd_ms > 0);
  assert.ok(p.tPlaneHigh_ms > 0);
  assert.ok(p.tBwd_ms > 0);
  assert.ok(p.tPlaneLow_ms > 0);
  assert.equal(p.thermalEnabled, true);
  assert.equal(p.prEnabled, true);
  assert.ok(p.alphaTh_pmPerMw > 0, 'LN thermo-optic shift should be positive (red-shift)');
  assert.ok(p.alphaPr_pmPerMw < 0, 'LN photorefractive shift should be negative (blue-shift)');
});

test('4-stage laser scan follows FWD -> Plane (High) -> BWD -> Plane (Low) continuously', () => {
  const p = Physics.sanitizeParams({
    linewidth_pm: 2.0,
    scanRangeLinewidths: 3.0,
    scanCenterLinewidths: 0.0,
    tFwd_ms: 10.0,
    tPlaneHigh_ms: 4.0,
    tBwd_ms: 10.0,
    tPlaneLow_ms: 4.0
  });
  // Span is [-6 pm, +6 pm], T_cycle = 10 + 4 + 10 + 4 = 28 ms
  assert.equal(Physics.getCyclePeriodMs(p), 28.0);

  // 1) Start & middle of FWD [0, 10)
  const s0 = Physics.evaluateLaserScan(0.0, p);
  assert.equal(s0.phase, 'fwd');
  assert.ok(Math.abs(s0.detuning_pm - (-6.0)) < 1e-9);

  const sMidFwd = Physics.evaluateLaserScan(5.0, p);
  assert.equal(sMidFwd.phase, 'fwd');
  assert.ok(Math.abs(sMidFwd.detuning_pm - 0.0) < 1e-9);

  // 2) High Plane [10, 14)
  const sPlaneHighStart = Physics.evaluateLaserScan(10.0, p);
  assert.equal(sPlaneHighStart.phase, 'plane_high');
  assert.ok(Math.abs(sPlaneHighStart.detuning_pm - 6.0) < 1e-9);

  const sPlaneHighMid = Physics.evaluateLaserScan(12.5, p);
  assert.equal(sPlaneHighMid.phase, 'plane_high');
  assert.ok(Math.abs(sPlaneHighMid.detuning_pm - 6.0) < 1e-9);

  // 3) BWD [14, 24)
  const sMidBwd = Physics.evaluateLaserScan(19.0, p);
  assert.equal(sMidBwd.phase, 'bwd');
  assert.ok(Math.abs(sMidBwd.detuning_pm - 0.0) < 1e-9);

  // 4) Low Plane [24, 28)
  const sPlaneLowStart = Physics.evaluateLaserScan(24.0, p);
  assert.equal(sPlaneLowStart.phase, 'plane_low');
  assert.ok(Math.abs(sPlaneLowStart.detuning_pm - (-6.0)) < 1e-9);

  const sPlaneLowMid = Physics.evaluateLaserScan(26.5, p);
  assert.equal(sPlaneLowMid.phase, 'plane_low');
  assert.ok(Math.abs(sPlaneLowMid.detuning_pm - (-6.0)) < 1e-9);

  // Cycle wrap at T = 28.0 -> cycleIndex = 1, phase = 'fwd', detuning = -6.0 pm
  const sNextCycle = Physics.evaluateLaserScan(28.0, p);
  assert.equal(sNextCycle.cycleIndex, 1);
  assert.equal(sNextCycle.phase, 'fwd');
  assert.ok(Math.abs(sNextCycle.detuning_pm - (-6.0)) < 1e-9);
});

test('Cold cavity Lorentzian has exact FWHM = linewidth_pm and zero dynamical shift when effects OFF', () => {
  const p = Physics.sanitizeParams({
    ...Physics.DEFAULT_PARAMS,
    thermalEnabled: false,
    prEnabled: false,
    linewidth_pm: 2.0,
    couplingDepth: 0.90
  });

  assert.ok(Math.abs(Physics.evaluateTransmission(0.0, 0.0, p.linewidth_pm, p.couplingDepth) - 0.10) < 1e-12);
  assert.ok(Math.abs(Physics.evaluateTransmission(1.0, 0.0, p.linewidth_pm, p.couplingDepth) - 0.55) < 1e-12);
  assert.ok(Math.abs(Physics.evaluateTransmission(-1.0, 0.0, p.linewidth_pm, p.couplingDepth) - 0.55) < 1e-12);

  const st = Physics.createInitialState(p);
  const res = Physics.stepSimulation(st, 28.0, p);
  assert.equal(res.state.dLambdaTh_pm, 0.0);
  assert.equal(res.state.dLambdaPr_pm, 0.0);
  assert.equal(res.state.dLambdaRes_pm, 0.0);
});

test('Carmon 2004 OE pure thermal effect yields positive red-shift and FWD/BWD hysteresis asymmetry', () => {
  const p = Physics.sanitizeParams(Physics.PRESETS.thermal_2004.params);
  const st0 = Physics.createInitialState(p);
  const { samples } = Physics.stepSimulation(st0, 28.0, p, { maxRecordedSamples: 1400 });

  let minTransFwdDetuning = null;
  let minTransFwd = 1.0;
  let minTransBwdDetuning = null;
  let minTransBwd = 1.0;

  for (const s of samples) {
    assert.ok(s.dLambdaTh_pm >= -1e-9, 'Thermal shift must stay non-negative for alpha_th > 0');
    assert.equal(s.dLambdaPr_pm, 0.0, 'PR shift must remain 0 when prEnabled is false');
    if (s.phase === 'fwd' && s.transmission < minTransFwd) {
      minTransFwd = s.transmission;
      minTransFwdDetuning = s.laserDetuning_pm;
    }
    if (s.phase === 'bwd' && s.transmission < minTransBwd) {
      minTransBwd = s.transmission;
      minTransBwdDetuning = s.laserDetuning_pm;
    }
  }

  assert.ok(minTransFwdDetuning > 0.8, `Expected thermal red-shifted dip on FWD scan, got ${minTransFwdDetuning}`);
  assert.ok(
    minTransFwdDetuning > minTransBwdDetuning + 0.3,
    `Expected hysteretic asymmetry (FWD dip ${minTransFwdDetuning} > BWD dip ${minTransBwdDetuning})`
  );
});

test('LN photorefractive effect yields negative blue-shift and space-charge memory across both Plane plateaus', () => {
  const p = Physics.sanitizeParams(Physics.PRESETS.photorefractive_only.params);
  const st0 = Physics.createInitialState(p);
  const { samples } = Physics.stepSimulation(st0, 28.0, p, { maxRecordedSamples: 1400 });

  let minPr = 0;
  let planeHighEndPr = 0;
  let planeLowEndPr = 0;
  for (const s of samples) {
    assert.equal(s.dLambdaTh_pm, 0.0);
    assert.ok(s.dLambdaPr_pm <= 1e-9, 'PR shift must be non-positive (blue-shift) for alpha_PR < 0');
    if (s.dLambdaPr_pm < minPr) minPr = s.dLambdaPr_pm;
    if (s.phase === 'plane_high') planeHighEndPr = s.dLambdaPr_pm;
    if (s.phase === 'plane_low') planeLowEndPr = s.dLambdaPr_pm;
  }

  assert.ok(minPr < -0.2, `Expected appreciable negative PR shift, got ${minPr}`);
  assert.ok(planeHighEndPr < -0.05, `Expected charge memory retained across high Plane, got ${planeHighEndPr}`);
  assert.ok(planeLowEndPr < -0.05, `Expected charge memory retained across low Plane, got ${planeLowEndPr}`);
});

test('Sun 2017 OE coupled self-pulsing preset produces bounded oscillatory dynamics during Plane plateau', () => {
  const p = Physics.sanitizeParams(Physics.PRESETS.self_pulsing_2017.params);
  const st = Physics.createInitialState(p);
  const { samples, state } = Physics.stepSimulation(st, 32.0, p, { maxRecordedSamples: 1600 });

  assert.ok(Number.isFinite(state.transmission));
  assert.ok(state.transmission >= 0 && state.transmission <= 1.0);

  const holdSamples = samples.filter((s) => s.phase === 'plane_high');
  let pulseCount = 0;
  let inDip = false;
  for (const s of holdSamples) {
    if (!inDip && s.transmission < 0.35) {
      inDip = true;
    } else if (inDip && s.transmission > 0.80) {
      pulseCount++;
      inDip = false;
    }
  }
  assert.ok(pulseCount >= 3, `Expected >= 3 regenerative self-pulsing cycles during Plane plateau, got ${pulseCount}`);
});

test('All DOM element IDs referenced in app.js exist in index.html', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const rootDir = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const app = fs.readFileSync(path.join(rootDir, 'js', 'app.js'), 'utf8');

  const idsInHtml = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  const directIds = [...app.matchAll(/getElementById\('([^']+)'\)/g)].map((m) => m[1]);
  const paramKeys = [...app.matchAll(/key:\s*'([^']+)'/g)].map((m) => m[1]);
  const expected = [...directIds, ...paramKeys.flatMap((k) => [`range_${k}`, `num_${k}`])];
  const missing = expected.filter((id) => !idsInHtml.has(id));

  assert.deepEqual(missing, [], `Missing DOM IDs in index.html: ${missing.join(', ')}`);
  assert.ok(expected.length >= 44, 'Should verify all interactive controls');
});

test('Top-right spectrum window X-axis is strictly manual (never auto-scaled by resonance shifts or scan span)', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const chartsSrc = fs.readFileSync(path.resolve(__dirname, '..', 'js', 'charts.js'), 'utf8');

  assert.equal(Physics.DEFAULT_PARAMS.spectrumHalfSpan_pm, 8.0);
  // Ensure old dynamic maxExcursion auto-scaling is completely gone from charts.js
  assert.ok(!chartsSrc.includes('maxExcursion'), 'Spectrum X-axis must not compute dynamic maxExcursion');
  assert.ok(chartsSrc.includes('params.spectrumHalfSpan_pm'), 'Spectrum X-axis must use manual spectrumHalfSpan_pm');
});

test('estimateDetuningBounds resets proportionally with laser power and strictly bounds all detuning trajectories (zero clipping)', () => {
  const lowPowerBounds = Physics.estimateDetuningBounds({
    ...Physics.DEFAULT_PARAMS,
    power_mW: 1.0
  });
  const highPowerBounds = Physics.estimateDetuningBounds({
    ...Physics.DEFAULT_PARAMS,
    power_mW: 12.0
  });

  // Increasing laser power immediately expands thermal & photorefractive detuning bounds
  assert.ok(highPowerBounds.thMax_pm > lowPowerBounds.thMax_pm * 5, 'Thermal axis bound must scale up when power increases');
  assert.ok(highPowerBounds.prMin_pm < lowPowerBounds.prMin_pm * 5, 'PR axis bound must scale up in magnitude when power increases');

  // Simulate multiple full cycles across high-power, self-pulsing, and single-effect cases
  const testCases = [
    { ...Physics.DEFAULT_PARAMS, power_mW: 12.0 },
    { ...Physics.PRESETS.thermal_2004.params, power_mW: 15.0 },
    { ...Physics.PRESETS.photorefractive_only.params, power_mW: 15.0 },
    { ...Physics.PRESETS.self_pulsing_2017.params, power_mW: 10.0 }
  ];

  for (const raw of testCases) {
    const p = Physics.sanitizeParams(raw);
    const b = Physics.estimateDetuningBounds(p);
    const T = Physics.getCyclePeriodMs(p);
    const { samples } = Physics.stepSimulation(Physics.createInitialState(p), 2 * T, p, {
      maxRecordedSamples: 2000
    });

    for (const s of samples) {
      assert.ok(
        s.dLambdaTh_pm >= b.thMin_pm - 1e-6 && s.dLambdaTh_pm <= b.thMax_pm + 1e-6,
        `Thermal shift ${s.dLambdaTh_pm} exceeded bounds [${b.thMin_pm}, ${b.thMax_pm}]`
      );
      assert.ok(
        s.dLambdaPr_pm >= b.prMin_pm - 1e-6 && s.dLambdaPr_pm <= b.prMax_pm + 1e-6,
        `PR shift ${s.dLambdaPr_pm} exceeded bounds [${b.prMin_pm}, ${b.prMax_pm}]`
      );
      assert.ok(
        s.dLambdaRes_pm >= b.resMin_pm - 1e-6 && s.dLambdaRes_pm <= b.resMax_pm + 1e-6,
        `Total resonance shift ${s.dLambdaRes_pm} exceeded bounds [${b.resMin_pm}, ${b.resMax_pm}]`
      );
      assert.ok(
        s.laserDetuning_pm >= b.laserMin_pm - 1e-6 && s.laserDetuning_pm <= b.laserMax_pm + 1e-6,
        `Laser detuning ${s.laserDetuning_pm} exceeded bounds [${b.laserMin_pm}, ${b.laserMax_pm}]`
      );
    }
  }
});

test('Continuous Mode carries over thermal and photorefractive states across cycles, while unchecked resets at cycle end', () => {
  // Use slow thermal & PR relaxation so both heat and charge remain clearly non-zero at cycle end
  const baseConfig = {
    ...Physics.DEFAULT_PARAMS,
    power_mW: 2.5,
    tauTh_ms: 12.0,
    tauPr_ms: 25.0,
    tFwd_ms: 8.0,
    tPlaneHigh_ms: 2.0,
    tBwd_ms: 8.0,
    tPlaneLow_ms: 2.0
  };
  const T = Physics.getCyclePeriodMs(Physics.sanitizeParams(baseConfig)); // 20.0 ms

  // 1) Continuous Mode ON: Cycle 2 starts with non-zero carried-over heat & charge and accumulates deeper
  const pCont = Physics.sanitizeParams({ ...baseConfig, continuousMode: true });
  const c1Cont = Physics.stepSimulation(Physics.createInitialState(pCont), T, pCont);
  assert.ok(c1Cont.state.dLambdaTh_pm > 0.15, `Expected residual heat carried over at T, got ${c1Cont.state.dLambdaTh_pm}`);
  assert.ok(c1Cont.state.dLambdaPr_pm < -0.25, `Expected residual charge carried over at T, got ${c1Cont.state.dLambdaPr_pm}`);

  const c2ContStart = Physics.stepSimulation(c1Cont.state, 0.05, pCont);
  assert.ok(
    Math.abs(c2ContStart.state.dLambdaTh_pm - c1Cont.state.dLambdaTh_pm) < 0.05,
    'Continuous mode Cycle 2 initial thermal state must continue from Cycle 1 end value'
  );
  assert.ok(
    Math.abs(c2ContStart.state.dLambdaPr_pm - c1Cont.state.dLambdaPr_pm) < 0.05,
    'Continuous mode Cycle 2 initial PR charge state must continue from Cycle 1 end value'
  );

  const c2ContEnd = Physics.stepSimulation(c2ContStart.state, T - 0.05, pCont);
  assert.ok(
    c2ContEnd.state.dLambdaPr_pm < c1Cont.state.dLambdaPr_pm - 0.05,
    'Continuous mode multi-cycle PR charge should accumulate further in Cycle 2'
  );

  // 2) Continuous Mode OFF: at cycle boundary T, both thermal and PR states reset cleanly to 0
  const pSingle = Physics.sanitizeParams({ ...baseConfig, continuousMode: false });
  let st = Physics.createInitialState(pSingle);
  const allSamples = [];
  // Step with irregular frame increments across 2.3 cycles to test IEEE-754 boundary robustness
  for (let k = 0; k < 46; k++) {
    const res = Physics.stepSimulation(st, 1.0, pSingle);
    allSamples.push(...res.samples);
    st = res.state;
  }

  for (let i = 1; i < allSamples.length; i++) {
    assert.ok(allSamples[i].t_ms >= allSamples[i - 1].t_ms, 'Sample timestamps must be strictly non-decreasing');
  }

  const resetSnaps = allSamples.filter((s) => s.cycleReset);
  assert.equal(resetSnaps.length, 2, 'Should trigger exact cold-state reset once at 1T and once at 2T');
  for (const rs of resetSnaps) {
    assert.equal(rs.dLambdaTh_pm, 0.0);
    assert.equal(rs.dLambdaPr_pm, 0.0);
  }
});

test('Manual keyboard wavelength mode steps laser detuning in real time without unwanted cycle resets and updates axis bounds', () => {
  let p = Physics.sanitizeParams({
    ...Physics.DEFAULT_PARAMS,
    manualScanMode: true,
    manualDetuning_pm: -1.0,
    manualStep_pm: 0.5,
    continuousMode: false // Even if continuousMode is false, manual mode must not reset at T_cycle
  });

  const scan0 = Physics.evaluateLaserScan(12.3, p);
  assert.equal(scan0.phase, 'manual');
  assert.equal(scan0.detuning_pm, -1.0);

  // Run past 1 full cycle T_cycle (28 ms -> 35 ms) at detuning = -1.0 pm
  let st = Physics.createInitialState(p);
  const res1 = Physics.stepSimulation(st, 35.0, p);
  assert.ok(!res1.samples.some((s) => s.cycleReset), 'Manual mode must not reset state at T_cycle');
  assert.ok(res1.state.dLambdaTh_pm > 0.2, 'Thermal shift should evolve live at manual wavelength');
  assert.ok(res1.state.dLambdaPr_pm < -0.2, 'PR shift should evolve live at manual wavelength');

  // Simulate pressing Right Arrow (->) 20 times: -1.0 + 20 * 0.5 = +9.0 pm (outside default +/-6 pm scan range)
  p = Physics.sanitizeParams({
    ...p,
    manualDetuning_pm: p.manualDetuning_pm + 20 * p.manualStep_pm
  });
  assert.equal(p.manualDetuning_pm, 9.0);
  const b = Physics.estimateDetuningBounds(p);
  assert.ok(b.laserMax_pm >= 9.0, 'Axis bounds must expand to include manual laser wavelength excursion');
});

test('Large 4x1 window preserves both Sweep mode and Roll mode toggle buttons in index.html & charts.js', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const html = fs.readFileSync(path.resolve(__dirname, '..', 'index.html'), 'utf8');
  const chartsSrc = fs.readFileSync(path.resolve(__dirname, '..', 'js', 'charts.js'), 'utf8');

  assert.ok(html.includes('id="btnModeSweep"'), 'Must retain original Sweep mode button');
  assert.ok(html.includes('id="btnModeRoll"'), 'Must provide Roll mode button');
  assert.ok(chartsSrc.includes("simBuffer.displayMode === 'roll'"), 'Charts renderer must support both sweep and roll modes');
});

test('Keyboard mode smooths laser wavelength transitions according to configurable manualSmoothCoeff', () => {
  // Start at 0.0 pm, step target to +4.0 pm
  const pSmooth = Physics.sanitizeParams({
    ...Physics.DEFAULT_PARAMS,
    manualScanMode: true,
    manualDetuning_pm: 0.0,
    manualSmoothCoeff: 0.5 // tau_L = 4.0 * 0.5 = 2.0 ms
  });
  const st0 = Physics.createInitialState(pSmooth);
  assert.equal(st0.laserDetuning_pm, 0.0);

  // Target changes to +4.0 pm while state.laserDetuning_pm is at 0.0 pm
  const pTarget = Physics.sanitizeParams({ ...pSmooth, manualDetuning_pm: 4.0 });
  const tauL = Physics.getLaserSmoothTauMs(pTarget);
  assert.equal(tauL, 2.0);

  // After dt = tau_L * ln(2), laser detuning must smoothly reach exact halfway (+2.0 pm)
  const tHalf = tauL * Math.LN2;
  const resHalf = Physics.stepSimulation(st0, tHalf, pTarget);
  assert.ok(
    Math.abs(resHalf.state.laserDetuning_pm - 2.0) < 1e-4,
    `Expected halfway smooth glide 2.0 pm at t_half, got ${resHalf.state.laserDetuning_pm}`
  );
  // Trajectory must be strictly monotonically increasing with no discontinuous jump from 0
  let prevDet = st0.laserDetuning_pm;
  for (const s of resHalf.samples) {
    assert.ok(s.laserDetuning_pm > prevDet && s.laserDetuning_pm <= 2.0001);
    prevDet = s.laserDetuning_pm;
  }

  // Larger smoothing coefficient (1.5 -> tau_L = 6.0 ms) moves slower over the same dt
  const pSlower = Physics.sanitizeParams({ ...pTarget, manualSmoothCoeff: 1.5 });
  const resSlower = Physics.stepSimulation(st0, tHalf, pSlower);
  assert.ok(resSlower.state.laserDetuning_pm < 1.0, 'Higher smoothing coeff should yield gentler transition');

  // Zero smoothing coefficient (0.0) jumps instantaneously to target
  const pInstant = Physics.sanitizeParams({ ...pTarget, manualSmoothCoeff: 0.0 });
  const resInstant = Physics.stepSimulation(st0, 0.01, pInstant);
  assert.equal(resInstant.state.laserDetuning_pm, 4.0);
});

test('Bilingual i18n dictionary (zh / en), HTML data-i18n bindings, and bilingual READMEs are 100% aligned', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const I18n = require('../js/i18n.js');

  const zhKeys = Object.keys(I18n.DICT.zh).sort();
  const enKeys = Object.keys(I18n.DICT.en).sort();
  assert.deepEqual(zhKeys, enKeys, 'Chinese and English i18n dictionaries must have identical keys');

  const rootDir = path.resolve(__dirname, '..');
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.ok(html.includes('Open-LN-Cavity'), 'index.html must display project name Open-LN-Cavity');

  const i18nAttrs = [
    ...html.matchAll(/data-i18n(?:-html|-title)?="([^"]+)"/g)
  ].map((m) => m[1]);
  assert.ok(i18nAttrs.length >= 45, 'index.html should bind all UI labels via data-i18n attributes');
  for (const key of i18nAttrs) {
    assert.equal(typeof I18n.DICT.zh[key], 'string', `Missing zh string for data-i18n="${key}"`);
    assert.equal(typeof I18n.DICT.en[key], 'string', `Missing en string for data-i18n="${key}"`);
  }

  for (const [id, preset] of Object.entries(Physics.PRESETS)) {
    assert.ok(preset.name && preset.name_en, `Preset ${id} must have zh & en names`);
    assert.ok(preset.description && preset.description_en, `Preset ${id} must have zh & en descriptions`);
  }
  for (const ref of Physics.REFERENCES) {
    assert.ok(ref.tag && ref.tag_en && ref.note && ref.note_en, `Reference ${ref.id} must have zh & en tags/notes`);
  }

  const readmeZh = fs.readFileSync(path.join(rootDir, 'README.md'), 'utf8');
  const readmeEn = fs.readFileSync(path.join(rootDir, 'README_EN.md'), 'utf8');
  assert.ok(readmeZh.includes('./README_EN.md'), 'Chinese README.md must link to README_EN.md');
  assert.ok(readmeEn.includes('./README.md'), 'English README_EN.md must link back to README.md');
});

test('Open-source privacy & brand rename audit passes across all repository files', () => {
  const { runPrivacyAudit } = require('../scripts/privacy-check.js');
  const res = runPrivacyAudit({ checkGitHistory: false });
  assert.deepEqual(res.findings, [], `Privacy audit failed:\n${res.findings.join('\n')}`);
});

test('v1.1.0 UI version badge and constant-span X/Y pan thumbwheels are synchronized across modules', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const rootDir = path.resolve(__dirname, '..');
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const chartsSrc = fs.readFileSync(path.join(rootDir, 'js', 'charts.js'), 'utf8');

  assert.equal(Physics.VERSION, '1.1.0');
  assert.equal(pkg.version, Physics.VERSION);
  assert.ok(html.includes(`>v${Physics.VERSION}<`), 'UI topbar must display current version badge v1.1.0');

  // Verify spectrumCenter_pm pans center while preserving spectrumHalfSpan_pm invariant
  const pPanned = Physics.sanitizeParams({
    ...Physics.DEFAULT_PARAMS,
    spectrumHalfSpan_pm: 8.0,
    spectrumCenter_pm: 5.5
  });
  assert.equal(pPanned.spectrumHalfSpan_pm, 8.0);
  assert.equal(pPanned.spectrumCenter_pm, 5.5);
  const xMin = pPanned.spectrumCenter_pm - pPanned.spectrumHalfSpan_pm;
  const xMax = pPanned.spectrumCenter_pm + pPanned.spectrumHalfSpan_pm;
  assert.ok(Math.abs(xMax - xMin - 16.0) < 1e-12, 'X-axis span must stay invariant during horizontal wheel pan');

  assert.ok(chartsSrc.includes('_drawHorizontalThumbwheel'), 'Spectrum chart must render horizontal X-axis pan wheel');
  assert.ok(chartsSrc.includes('_drawVerticalThumbwheel'), '4x1 chart must render vertical Y-axis pan wheels');
  assert.ok(chartsSrc.includes('this.yPanOffsets'), '4x1 chart must maintain per-subplot constant-span Y pan offsets');
});







