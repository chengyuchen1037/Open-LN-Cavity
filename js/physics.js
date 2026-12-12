/**
 * Open-LN-Cavity — Lithium Niobate (LiNbO3) WGM Microcavity Mode-Scanning Physics Engine
 *
 * Coupled dynamical model based on:
 * [1] T. Carmon, L. Yang, and K. J. Vahala, "Dynamical thermal behavior and thermal
 *     self-stability of microcavities," Opt. Express 12(20), 4742-4750 (2004).
 *     DOI: 10.1364/OPEX.12.004742
 * [2] X. Sun, H. Liang, R. Luo, W. C. Jiang, X.-C. Zhang, and Q. Lin, "Nonlinear optical
 *     oscillation dynamics in high-Q lithium niobate microresonators," Opt. Express 25(12),
 *     13504-13516 (2017). DOI: 10.1364/OE.25.013504
 * [3] H. Jiang, R. Luo, H. Liang, X. Chen, Y. Chen, and Q. Lin, "Fast response of
 *     photorefraction in lithium niobate microresonators," Opt. Lett. 42(17),
 *     3267-3270 (2017). DOI: 10.1364/OL.42.003267
 * [4] A. A. Savchenkov et al., "Enhancement of photorefraction in whispering gallery
 *     mode resonators," Phys. Rev. B 74, 245119 (2006). DOI: 10.1103/PhysRevB.74.245119
 * [5] Y. Xu et al., "Mitigating photorefractive effect in thin-film lithium niobate
 *     microring resonators," Opt. Express 29(4), 5497-5504 (2021). DOI: 10.1364/OE.418877
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.OpenLNCavityPhysics = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const VERSION = '1.1.0';
  const SPEED_OF_LIGHT_NM_PER_S = 2.99792458e17;
  // Effective LN thermo-optic wavelength sensitivity near 1550 nm: ~34.1 pm/K
  const LN_THERMAL_SHIFT_PM_PER_K = 34.1;
  // Base smoothing relaxation timescale [ms] per unit smoothing coefficient in keyboard mode
  const LASER_SMOOTH_BASE_TAU_MS = 4.0;

  function getLaserSmoothTauMs(params) {
    const c = Math.max(0.0, Number(params.manualSmoothCoeff) || 0.0);
    return c * LASER_SMOOTH_BASE_TAU_MS;
  }

  function evolveManualLaserDetuning(currentDet_pm, targetDet_pm, dt_ms, tauLaser_ms) {
    if (!(tauLaser_ms > 1e-6) || !(dt_ms > 0)) return targetDet_pm;
    return targetDet_pm + (currentDet_pm - targetDet_pm) * Math.exp(-dt_ms / tauLaser_ms);
  }

  /**
   * Conventional default parameters for a high-Q telecom LN WGM microresonator.
   * - Scan range defaults to +/- 3 linewidths.
   * - Display time window defaults to 2 full wavelength scan cycles.
   * - One complete scan cycle is 4 stages:
   *     FWD (linear increase) -> Plane (high hold) -> BWD (linear decrease) -> Plane (low hold)
   */
  const DEFAULT_PARAMS = Object.freeze({
    lambda0_nm: 1550.0,            // Cold-cavity resonance wavelength [nm]
    linewidth_pm: 2.0,             // Loaded cold-cavity FWHM linewidth delta_lambda_0 [pm] (Q ~ 7.75e5)
    couplingDepth: 0.92,           // Resonance extinction depth eta_c in (0, 1]
    power_mW: 1.2,                 // Input pump laser power P_in [mW]

    // 4-stage periodic laser scan: FWD -> Plane (High) -> BWD -> Plane (Low)
    scanRangeLinewidths: 3.0,      // Half-span in units of cold linewidth (default: +/- 3 linewidths)
    scanCenterLinewidths: 0.0,     // Scan center offset relative to cold resonance (in linewidths)
    tFwd_ms: 10.0,                 // FWD linear wavelength increase duration [ms]
    tPlaneHigh_ms: 4.0,            // Plane after FWD (high-wavelength constant plateau) [ms]
    tBwd_ms: 10.0,                 // BWD linear wavelength decrease duration [ms]
    tPlaneLow_ms: 4.0,             // Plane after BWD (low-wavelength constant plateau) [ms]
    displayPeriods: 2,             // Shared time-axis span in scan periods (default: 2 cycles)
    continuousMode: true,          // Continuous mode: carry over thermal & PR state across scan cycles
    manualScanMode: false,         // Manual wavelength control mode (keyboard Left/Right arrows)
    manualDetuning_pm: 0.0,        // Target manual laser detuning Delta_lambda_target [pm]
    manualStep_pm: 0.25,           // Single keypress / click wavelength step size [pm]
    manualSmoothCoeff: 0.50,       // Wavelength smoothing coefficient (>= 0; tau_L = 4.0 * coeff [ms])
    spectrumHalfSpan_pm: 8.0,      // Manual fixed X-axis half-range (+/- pm) for top-right spectrum window
    spectrumCenter_pm: 0.0,        // Manual X-axis center pan offset [pm] (span stays 2 * spectrumHalfSpan_pm)

    // Thermo-optic effect (Carmon et al., 2004 OE): d(n)/dT > 0 in LN -> red-shift (> 0)
    thermalEnabled: true,
    alphaTh_pmPerMw: 2.4,          // Steady-state thermal shift per mW coupled power [pm/mW]
    tauTh_ms: 0.35,                // Thermal relaxation time constant [ms]

    // Photorefractive effect in LN (Sun et al., 2017 OE; Jiang et al., 2017 OL): blue-shift (< 0)
    prEnabled: true,
    alphaPr_pmPerMw: -2.8,         // Steady-state photorefractive shift per mW coupled power [pm/mW]
    tauPr_ms: 16.0,                // Space-charge relaxation time constant [ms] (~10-25 ms in LN WGM)

    // Playback rate: simulated physics milliseconds per wall-clock second
    simSpeed_msPerSec: 8.5
  });

  const PRESETS = Object.freeze({
    default_coupled: {
      name: '常规 LN 双效应耦合 (默认)',
      name_en: 'Coupled TO + PR Dynamics (Default)',
      description: '热光快红移 (τ_th = 0.35 ms) 与光折变慢蓝移 (τ_PR = 16.0 ms) 共同作用，±3 线宽四段式周期，持续模式下电荷跨周期累积。',
      description_en: 'Fast thermo-optic red-shift (τ_th = 0.35 ms) competing with slow photorefractive blue-shift (τ_PR = 16.0 ms) under ±3-linewidth 4-stage scanning.',
      params: { ...DEFAULT_PARAMS }
    },
    thermal_2004: {
      name: '纯光热双稳态 (Carmon 2004 OE)',
      name_en: 'Pure Thermo-Optic Bistability (Carmon 2004 OE)',
      description: '仅开启热效应：正扫 FWD 呈现三角形热展宽与陡跳，平直区 Plane 快速热弛豫，反扫 BWD 呈现热压缩窄透射谷。',
      description_en: 'Thermo-optic effect only: triangular thermal broadening and bistable jump during FWD scan, rapid relaxation on Plane, narrow compressed dip on BWD.',
      params: {
        ...DEFAULT_PARAMS,
        thermalEnabled: true,
        prEnabled: false,
        power_mW: 1.4,
        alphaTh_pmPerMw: 2.5,
        tauTh_ms: 0.35
      }
    },
    photorefractive_only: {
      name: '纯光折变空间电荷记忆 (Jiang 2017 OL)',
      name_en: 'Pure Photorefractive Charge Memory (Jiang 2017 OL)',
      description: '仅开启 LN 光折变蓝移：正扫 FWD 被逆向压缩，反扫 BWD 因同向蓝移而展宽，电荷在两端 Plane 平直区缓慢弛豫并跨周期积累。',
      description_en: 'LN photorefractive blue-shift only: compressed dip on FWD, broadened dip on BWD, with multi-cycle space-charge accumulation across Plane plateaus.',
      params: {
        ...DEFAULT_PARAMS,
        thermalEnabled: false,
        prEnabled: true,
        power_mW: 1.4,
        alphaPr_pmPerMw: -2.8,
        tauPr_ms: 9.0
      }
    },
    self_pulsing_2017: {
      name: '热-光折变自脉动再生振荡 (Sun 2017 OE)',
      name_en: 'Regenerative Self-Pulsing Oscillation (Sun 2017 OE)',
      description: '满足 Hopf 分岔极限环条件 (|α_PR| > α_th 且 τ_th ≪ τ_PR)：正扫进入高侧 Plane 平直区 (−0.8 pm) 时触发持续大振幅自脉动振荡。',
      description_en: 'Hopf limit-cycle regime (|α_PR| > α_th and τ_th ≪ τ_PR): holding on the high Plane plateau (−0.8 pm) triggers sustained regenerative pulsation.',
      params: {
        ...DEFAULT_PARAMS,
        thermalEnabled: true,
        prEnabled: true,
        power_mW: 6.0,
        scanRangeLinewidths: 1.2,
        scanCenterLinewidths: -1.6,
        tFwd_ms: 5.0,
        tPlaneHigh_ms: 18.0,
        tBwd_ms: 5.0,
        tPlaneLow_ms: 4.0,
        alphaTh_pmPerMw: 2.0,
        tauTh_ms: 0.25,
        alphaPr_pmPerMw: -4.0,
        tauPr_ms: 2.5,
        simSpeed_msPerSec: 6.0
      }
    },
    cold_cavity: {
      name: '理想冷腔线性基准',
      name_en: 'Linear Cold-Cavity Baseline',
      description: '关闭热效应与光折变效应，FWD 与 BWD 透射谱轨迹与冷腔洛伦兹虚线严格重合。',
      description_en: 'Both nonlinearities disabled: FWD and BWD transmission traces coincide identically with the cold Lorentzian lineshape.',
      params: {
        ...DEFAULT_PARAMS,
        thermalEnabled: false,
        prEnabled: false
      }
    }
  });

  const REFERENCES = Object.freeze([
    {
      id: 'Carmon2004',
      tag: '光热效应基础模型 (2004 OE)',
      tag_en: 'Thermo-Optic Dynamical Model (2004 OE)',
      authors: 'T. Carmon, L. Yang, and K. J. Vahala',
      title: 'Dynamical thermal behavior and thermal self-stability of microcavities',
      venue: 'Optics Express 12(20), 4742–4750 (2004)',
      doi: '10.1364/OPEX.12.004742',
      url: 'https://doi.org/10.1364/OPEX.12.004742',
      note: '建立高 Q 微腔集总热平衡微分方程，解释扫频非对称三角形热展宽、热压缩、光学双稳滞回及热自稳定锁定。',
      note_en: 'Establishes the lumped photothermal rate equation in high-Q microcavities, explaining asymmetric thermal line broadening, hysteresis, and thermal self-stability.'
    },
    {
      id: 'Sun2017',
      tag: 'LN 光热+光折变耦合动力学 (2017 OE)',
      tag_en: 'Coupled TO + PR Oscillation in LN (2017 OE)',
      authors: 'X. Sun, H. Liang, R. Luo, W. C. Jiang, X.-C. Zhang, and Q. Lin',
      title: 'Nonlinear optical oscillation dynamics in high-Q lithium niobate microresonators',
      venue: 'Optics Express 25(12), 13504–13516 (2017)',
      doi: '10.1364/OE.25.013504',
      url: 'https://doi.org/10.1364/OE.25.013504',
      note: '耦合 LN 微腔温度演化方程（热光红移）与空间电荷场演化方程（光折变电光蓝移），阐明双效应竞争与自脉动振荡。',
      note_en: 'Couples device temperature dynamics (thermo-optic red-shift) with space-charge electric field dynamics (photorefractive blue-shift) in high-Q LN microresonators.'
    },
    {
      id: 'Jiang2017',
      tag: 'LN 微腔快光折变响应实验 (2017 OL)',
      tag_en: 'Fast Photorefraction in LN Microresonators (2017 OL)',
      authors: 'H. Jiang, R. Luo, H. Liang, X. Chen, Y. Chen, and Q. Lin',
      title: 'Fast response of photorefraction in lithium niobate microresonators',
      venue: 'Optics Letters 42(17), 3267–3270 (2017)',
      doi: '10.1364/OL.42.003267',
      url: 'https://doi.org/10.1364/OL.42.003267',
      note: '实验测得微纳 LN 腔内光折变蓝移响应时间尺度达 ~10 ms 量级（较体材料快数个数量级），验证一阶弛豫规律。',
      note_en: 'Experimentally demonstrates ~10–20 ms photorefractive relaxation timescales in microscale LiNbO₃ resonators, orders of magnitude faster than bulk crystals.'
    },
    {
      id: 'Savchenkov2006',
      tag: 'WGM 谐振腔光折变增强理论 (2006 PRB)',
      tag_en: 'WGM Photorefractive Enhancement Theory (2006 PRB)',
      authors: 'A. A. Savchenkov, A. B. Matsko, D. Strekalov, V. S. Ilchenko, and L. Maleki',
      title: 'Enhancement of photorefraction in whispering gallery mode resonators',
      venue: 'Physical Review B 74, 245119 (2006)',
      doi: '10.1103/PhysRevB.74.245119',
      url: 'https://doi.org/10.1103/PhysRevB.74.245119',
      note: '理论分析晶体回音壁模式（WGM）微腔中循环场增强空间电荷场建立及线性电光折射率负向漂移的物理机制。',
      note_en: 'Theoretical formulation of intracavity space-charge buildup and Pockels negative index shift in crystalline WGM resonators.'
    },
    {
      id: 'Xu2021',
      tag: '薄膜 LN 微腔扫频光折变滞回与调控 (2021 OE)',
      tag_en: 'Photorefractive Hysteresis in Thin-Film LN (2021 OE)',
      authors: 'Y. Xu, M. Shen, J. Lu, J. B. Surya, A. Al Sayem, and H. X. Tang',
      title: 'Mitigating photorefractive effect in thin-film lithium niobate microring resonators',
      venue: 'Optics Express 29(4), 5497–5504 (2021)',
      doi: '10.1364/OE.418877',
      url: 'https://doi.org/10.1364/OE.418877',
      note: '系统表征薄膜铌酸锂微腔往返波长扫描中电荷积累导致的谐振蓝移、扫频速率依赖滞回与弛豫行为。',
      note_en: 'Characterizes scan-direction-dependent photorefractive hysteresis, blue-shift charge memory, and cladding mitigation in thin-film LN microrings.'
    }
  ]);

  function sanitizeParams(raw) {
    const p = { ...DEFAULT_PARAMS, ...(raw || {}) };
    p.lambda0_nm = clampNumber(p.lambda0_nm, 400, 3000, DEFAULT_PARAMS.lambda0_nm);
    p.linewidth_pm = clampNumber(p.linewidth_pm, 0.05, 100, DEFAULT_PARAMS.linewidth_pm);
    p.couplingDepth = clampNumber(p.couplingDepth, 0.01, 1.0, DEFAULT_PARAMS.couplingDepth);
    p.power_mW = clampNumber(p.power_mW, 0.0, 50.0, DEFAULT_PARAMS.power_mW);
    p.scanRangeLinewidths = clampNumber(p.scanRangeLinewidths, 0.1, 25.0, DEFAULT_PARAMS.scanRangeLinewidths);
    p.scanCenterLinewidths = clampNumber(p.scanCenterLinewidths, -20.0, 20.0, DEFAULT_PARAMS.scanCenterLinewidths);
    p.tFwd_ms = clampNumber(p.tFwd_ms, 0.05, 5000, DEFAULT_PARAMS.tFwd_ms);
    p.tPlaneHigh_ms = clampNumber(p.tPlaneHigh_ms, 0.0, 5000, DEFAULT_PARAMS.tPlaneHigh_ms);
    p.tBwd_ms = clampNumber(p.tBwd_ms, 0.05, 5000, DEFAULT_PARAMS.tBwd_ms);
    p.tPlaneLow_ms = clampNumber(p.tPlaneLow_ms, 0.0, 5000, DEFAULT_PARAMS.tPlaneLow_ms);
    p.displayPeriods = clampNumber(p.displayPeriods, 0.5, 10, DEFAULT_PARAMS.displayPeriods);
    p.continuousMode = Boolean(p.continuousMode);
    p.manualScanMode = Boolean(p.manualScanMode);
    p.manualDetuning_pm = clampNumber(p.manualDetuning_pm, -500.0, 500.0, DEFAULT_PARAMS.manualDetuning_pm);
    p.manualStep_pm = clampNumber(p.manualStep_pm, 0.001, 100.0, DEFAULT_PARAMS.manualStep_pm);
    p.manualSmoothCoeff = clampNumber(p.manualSmoothCoeff, 0.0, 20.0, DEFAULT_PARAMS.manualSmoothCoeff);
    p.spectrumHalfSpan_pm = clampNumber(p.spectrumHalfSpan_pm, 0.1, 500, DEFAULT_PARAMS.spectrumHalfSpan_pm);
    p.spectrumCenter_pm = clampNumber(p.spectrumCenter_pm, -2000, 2000, DEFAULT_PARAMS.spectrumCenter_pm);
    p.thermalEnabled = Boolean(p.thermalEnabled);
    p.alphaTh_pmPerMw = clampNumber(p.alphaTh_pmPerMw, -30.0, 30.0, DEFAULT_PARAMS.alphaTh_pmPerMw);
    p.tauTh_ms = clampNumber(p.tauTh_ms, 0.01, 5000, DEFAULT_PARAMS.tauTh_ms);
    p.prEnabled = Boolean(p.prEnabled);
    p.alphaPr_pmPerMw = clampNumber(p.alphaPr_pmPerMw, -30.0, 30.0, DEFAULT_PARAMS.alphaPr_pmPerMw);
    p.tauPr_ms = clampNumber(p.tauPr_ms, 0.02, 20000, DEFAULT_PARAMS.tauPr_ms);
    p.simSpeed_msPerSec = clampNumber(p.simSpeed_msPerSec, 0.1, 200, DEFAULT_PARAMS.simSpeed_msPerSec);
    return p;
  }

  function clampNumber(val, min, max, fallback) {
    const num = Number(val);
    if (!Number.isFinite(num)) return fallback;
    return Math.min(max, Math.max(min, num));
  }

  function getCyclePeriodMs(params) {
    return Math.max(
      1e-3,
      params.tFwd_ms + params.tPlaneHigh_ms + params.tBwd_ms + params.tPlaneLow_ms
    );
  }

  function getDerivedMetrics(params) {
    const lambda0_pm = params.lambda0_nm * 1000.0;
    const loadedQ = lambda0_pm / params.linewidth_pm;
    const linewidth_MHz =
      (SPEED_OF_LIGHT_NM_PER_S / (params.lambda0_nm * params.lambda0_nm)) *
      (params.linewidth_pm * 1e-3) *
      1e-6;
    const cycle_ms = getCyclePeriodMs(params);
    const window_ms = cycle_ms * params.displayPeriods;
    const halfSpan_pm = params.scanRangeLinewidths * params.linewidth_pm;
    const center_pm = params.scanCenterLinewidths * params.linewidth_pm;
    const fwdRate_pmPerMs = (2 * halfSpan_pm) / params.tFwd_ms;
    const bwdRate_pmPerMs = (2 * halfSpan_pm) / params.tBwd_ms;
    return {
      loadedQ,
      linewidth_MHz,
      cycle_ms,
      window_ms,
      halfSpan_pm,
      center_pm,
      minDetuning_pm: center_pm - halfSpan_pm,
      maxDetuning_pm: center_pm + halfSpan_pm,
      fwdRate_pmPerMs,
      bwdRate_pmPerMs
    };
  }

  /**
   * Evaluates laser wavelength detuning Delta_lambda_L(t) = lambda_L(t) - lambda_0
   * following the 4-stage trapezoidal periodic scan (FWD -> Plane -> BWD -> Plane):
   *   1. FWD (Forward scan):   minDetuning -> maxDetuning over [0, tFwd_ms)
   *   2. Plane (High plateau): stays at maxDetuning over [tFwd_ms, tFwd_ms + tPlaneHigh_ms)
   *   3. BWD (Backward scan):  maxDetuning -> minDetuning over [tFwd + tPlaneHigh, tFwd + tPlaneHigh + tBwd)
   *   4. Plane (Low plateau):  stays at minDetuning over [tFwd + tPlaneHigh + tBwd, T_cycle)
   */
  function evaluateLaserScan(t_ms, params) {
    const T = getCyclePeriodMs(params);
    const cycleIndex = Math.floor(t_ms / T);

    if (params.manualScanMode) {
      const detuning_pm = params.manualDetuning_pm;
      return {
        detuning_pm,
        wavelength_nm: params.lambda0_nm + detuning_pm * 1e-3,
        phase: 'manual',
        phaseProgress: 0.0,
        cycleTime_ms: ((t_ms % T) + T) % T,
        cycleIndex
      };
    }

    const u = ((t_ms % T) + T) % T;
    const halfSpan = params.scanRangeLinewidths * params.linewidth_pm;
    const center = params.scanCenterLinewidths * params.linewidth_pm;
    const minDet = center - halfSpan;
    const maxDet = center + halfSpan;
    const span = maxDet - minDet;

    const t1 = params.tFwd_ms;
    const t2 = t1 + params.tPlaneHigh_ms;
    const t3 = t2 + params.tBwd_ms;

    let detuning_pm;
    let phase;
    let phaseProgress;

    if (u < t1) {
      phase = 'fwd';
      phaseProgress = u / params.tFwd_ms;
      detuning_pm = minDet + span * phaseProgress;
    } else if (u < t2) {
      phase = 'plane_high';
      phaseProgress = params.tPlaneHigh_ms > 0 ? (u - t1) / params.tPlaneHigh_ms : 1.0;
      detuning_pm = maxDet;
    } else if (u < t3) {
      phase = 'bwd';
      phaseProgress = Math.min(1.0, Math.max(0.0, (u - t2) / params.tBwd_ms));
      detuning_pm = maxDet - span * phaseProgress;
    } else {
      phase = 'plane_low';
      phaseProgress = params.tPlaneLow_ms > 0 ? (u - t3) / params.tPlaneLow_ms : 1.0;
      detuning_pm = minDet;
    }

    return {
      detuning_pm,
      wavelength_nm: params.lambda0_nm + detuning_pm * 1e-3,
      phase,
      phaseProgress,
      cycleTime_ms: u,
      cycleIndex
    };
  }

  /**
   * Normalized Lorentzian resonance factor L in (0, 1].
   * FWHM linewidth is linewidth_pm (HWHM = linewidth_pm / 2).
   */
  function lorentzianFactor(detuning_pm, resonanceShift_pm, linewidth_pm) {
    const hwhm = 0.5 * linewidth_pm;
    const h2 = hwhm * hwhm;
    const diff = detuning_pm - resonanceShift_pm;
    return h2 / (diff * diff + h2);
  }

  /**
   * Normalized bus-waveguide transmission T in [1 - couplingDepth, 1].
   */
  function evaluateTransmission(detuning_pm, resonanceShift_pm, linewidth_pm, couplingDepth) {
    const L = lorentzianFactor(detuning_pm, resonanceShift_pm, linewidth_pm);
    return 1.0 - couplingDepth * L;
  }

  function getEffectiveResonanceShift(state, params) {
    const th = params.thermalEnabled ? state.dLambdaTh_pm : 0.0;
    const pr = params.prEnabled ? state.dLambdaPr_pm : 0.0;
    return th + pr;
  }

  /**
   * Time derivatives for coupled thermo-optic and photorefractive resonance shifts:
   *   d(Delta_lambda_th)/dt = -Delta_lambda_th / tau_th + (alpha_th * P_coupled) / tau_th
   *   d(Delta_lambda_PR)/dt = -Delta_lambda_PR / tau_PR + (alpha_PR * P_coupled) / tau_PR
   * where P_coupled(t) = eta_c * P_in * L(Delta_lambda_L(t) - Delta_lambda_res(t)).
   */
  function evaluateDerivatives(t_ms, dLambdaTh_pm, dLambdaPr_pm, params, explicitLaserDetuning_pm) {
    const effTh = params.thermalEnabled ? dLambdaTh_pm : 0.0;
    const effPr = params.prEnabled ? dLambdaPr_pm : 0.0;
    const totalShift = effTh + effPr;

    const scan = evaluateLaserScan(t_ms, params);
    const det_pm =
      typeof explicitLaserDetuning_pm === 'number' ? explicitLaserDetuning_pm : scan.detuning_pm;
    const L = lorentzianFactor(det_pm, totalShift, params.linewidth_pm);
    const coupledPower_mW = params.couplingDepth * params.power_mW * L;

    const dTh_dt = params.thermalEnabled
      ? (-effTh + params.alphaTh_pmPerMw * coupledPower_mW) / params.tauTh_ms
      : 0.0;

    const dPr_dt = params.prEnabled
      ? (-effPr + params.alphaPr_pmPerMw * coupledPower_mW) / params.tauPr_ms
      : 0.0;

    return { dTh_dt, dPr_dt, L, scan };
  }

  /**
   * Solves x = S * L(max(0, x + offset - limit)) for S > 0 via 28-step bisection.
   * Gives a strict mathematical comparison-principle upper bound on positive shift x.
   */
  function solvePositiveShiftBound(S, offset, limit, linewidth_pm) {
    if (!(S > 0)) return 0.0;
    if (S + offset <= limit) return S;
    let lo = Math.max(0.0, limit - offset);
    let hi = S;
    for (let iter = 0; iter < 28; iter++) {
      const mid = 0.5 * (lo + hi);
      const excess = Math.max(0.0, mid + offset - limit);
      const rhs = S * lorentzianFactor(excess, 0.0, linewidth_pm);
      if (mid <= rhs) lo = mid;
      else hi = mid;
    }
    return hi;
  }

  /**
   * Computes strict, tight physical bounds for all detuning axes directly from current
   * bottom-right parameters so axes reset immediately upon parameter change and
   * trajectories never exceed axis limits (zero clipping, zero mid-scan breathing).
   */
  function estimateDetuningBounds(rawParams) {
    const params = sanitizeParams(rawParams);
    const m = getDerivedMetrics(params);
    const lw = params.linewidth_pm;
    const maxCoupledPower = params.couplingDepth * params.power_mW;
    const effMinDet = params.manualScanMode
      ? Math.min(m.minDetuning_pm, params.manualDetuning_pm)
      : m.minDetuning_pm;
    const effMaxDet = params.manualScanMode
      ? Math.max(m.maxDetuning_pm, params.manualDetuning_pm)
      : m.maxDetuning_pm;

    const sTh = params.thermalEnabled ? params.alphaTh_pmPerMw * maxCoupledPower : 0.0;
    const sPr = params.prEnabled ? params.alphaPr_pmPerMw * maxCoupledPower : 0.0;

    // Thermal shift reachable bounds [thMin, thMax]
    const thMax = sTh > 0
      ? solvePositiveShiftBound(sTh, Math.min(0.0, sPr), effMaxDet, lw)
      : 0.0;
    const thMin = sTh < 0
      ? -solvePositiveShiftBound(-sTh, Math.min(0.0, -sPr), -effMinDet, lw)
      : 0.0;

    // Photorefractive shift reachable bounds [prMin, prMax]
    const prMax = sPr > 0
      ? solvePositiveShiftBound(sPr, Math.min(0.0, sTh), effMaxDet, lw)
      : 0.0;
    const prMin = sPr < 0
      ? -solvePositiveShiftBound(-sPr, Math.min(0.0, -sTh), -effMinDet, lw)
      : 0.0;

    // Net cavity resonance shift bounds [resMin, resMax] (safe under any tau_th / tau_PR relaxation ratio)
    const resMax = thMax + prMax;
    const resMin = thMin + prMin;

    return {
      laserMin_pm: Math.min(effMinDet, resMin),
      laserMax_pm: Math.max(effMaxDet, resMax),
      thMin_pm: thMin,
      thMax_pm: thMax,
      prMin_pm: prMin,
      prMax_pm: prMax,
      resMin_pm: resMin,
      resMax_pm: resMax
    };
  }

  function createInitialState(params) {
    const p = sanitizeParams(params);
    const scan = evaluateLaserScan(0, p);
    const T = evaluateTransmission(scan.detuning_pm, 0, p.linewidth_pm, p.couplingDepth);
    return {
      t_ms: 0.0,
      dLambdaTh_pm: 0.0,
      dLambdaPr_pm: 0.0,
      dLambdaRes_pm: 0.0,
      laserDetuning_pm: scan.detuning_pm,
      wavelength_nm: scan.wavelength_nm,
      transmission: T,
      lorentzian: 1.0 - (1.0 - T) / p.couplingDepth,
      phase: scan.phase,
      cycleIndex: 0,
      estimatedDeltaT_mK: 0.0
    };
  }

  function buildSampleSnapshot(t_ms, dLambdaTh_pm, dLambdaPr_pm, params, explicitLaserDetuning_pm) {
    const th = params.thermalEnabled ? dLambdaTh_pm : 0.0;
    const pr = params.prEnabled ? dLambdaPr_pm : 0.0;
    const res = th + pr;
    const scan = evaluateLaserScan(t_ms, params);
    const det_pm =
      params.manualScanMode && typeof explicitLaserDetuning_pm === 'number'
        ? explicitLaserDetuning_pm
        : scan.detuning_pm;
    const L = lorentzianFactor(det_pm, res, params.linewidth_pm);
    const T = 1.0 - params.couplingDepth * L;
    return {
      t_ms,
      dLambdaTh_pm: th,
      dLambdaPr_pm: pr,
      dLambdaRes_pm: res,
      laserDetuning_pm: det_pm,
      targetDetuning_pm: params.manualScanMode ? params.manualDetuning_pm : det_pm,
      wavelength_nm: params.lambda0_nm + det_pm * 1e-3,
      transmission: T,
      lorentzian: L,
      phase: scan.phase,
      cycleIndex: scan.cycleIndex,
      estimatedDeltaT_mK: (th / LN_THERMAL_SHIFT_PM_PER_K) * 1000.0
    };
  }

  function rk4SingleStep(t, h, yTh, yPr, yLaser, params) {
    if (params.manualScanMode) {
      const tauL = getLaserSmoothTauMs(params);
      const det0 = tauL > 1e-6 ? yLaser : params.manualDetuning_pm;
      const detHalf = evolveManualLaserDetuning(det0, params.manualDetuning_pm, 0.5 * h, tauL);
      const detEnd = evolveManualLaserDetuning(det0, params.manualDetuning_pm, h, tauL);

      const k1 = evaluateDerivatives(t, yTh, yPr, params, det0);
      const k2 = evaluateDerivatives(
        t + 0.5 * h,
        yTh + 0.5 * h * k1.dTh_dt,
        yPr + 0.5 * h * k1.dPr_dt,
        params,
        detHalf
      );
      const k3 = evaluateDerivatives(
        t + 0.5 * h,
        yTh + 0.5 * h * k2.dTh_dt,
        yPr + 0.5 * h * k2.dPr_dt,
        params,
        detHalf
      );
      const k4 = evaluateDerivatives(
        t + h,
        yTh + h * k3.dTh_dt,
        yPr + h * k3.dPr_dt,
        params,
        detEnd
      );

      const nextTh = params.thermalEnabled
        ? yTh + (h / 6.0) * (k1.dTh_dt + 2 * k2.dTh_dt + 2 * k3.dTh_dt + k4.dTh_dt)
        : 0.0;
      const nextPr = params.prEnabled
        ? yPr + (h / 6.0) * (k1.dPr_dt + 2 * k2.dPr_dt + 2 * k3.dPr_dt + k4.dPr_dt)
        : 0.0;
      return { yTh: nextTh, yPr: nextPr, yLaser: detEnd };
    }

    const k1 = evaluateDerivatives(t, yTh, yPr, params);
    const k2 = evaluateDerivatives(
      t + 0.5 * h,
      yTh + 0.5 * h * k1.dTh_dt,
      yPr + 0.5 * h * k1.dPr_dt,
      params
    );
    const k3 = evaluateDerivatives(
      t + 0.5 * h,
      yTh + 0.5 * h * k2.dTh_dt,
      yPr + 0.5 * h * k2.dPr_dt,
      params
    );
    const k4 = evaluateDerivatives(
      t + h,
      yTh + h * k3.dTh_dt,
      yPr + h * k3.dPr_dt,
      params
    );

    const nextTh = params.thermalEnabled
      ? yTh + (h / 6.0) * (k1.dTh_dt + 2 * k2.dTh_dt + 2 * k3.dTh_dt + k4.dTh_dt)
      : 0.0;
    const nextPr = params.prEnabled
      ? yPr + (h / 6.0) * (k1.dPr_dt + 2 * k2.dPr_dt + 2 * k3.dPr_dt + k4.dPr_dt)
      : 0.0;
    return {
      yTh: nextTh,
      yPr: nextPr,
      yLaser: evaluateLaserScan(t + h, params).detuning_pm
    };
  }

  /**
   * Advances simulation state by dt_ms using sub-stepped 4th-order Runge-Kutta (RK4).
   */
  function stepSimulation(prevState, dt_ms, rawParams, options) {
    const params = sanitizeParams(rawParams);
    const tauL = getLaserSmoothTauMs(params);
    const initLaser = params.manualScanMode
      ? tauL > 1e-6 && Number.isFinite(prevState.laserDetuning_pm)
        ? prevState.laserDetuning_pm
        : params.manualDetuning_pm
      : undefined;

    if (!(dt_ms > 0)) {
      const snap = buildSampleSnapshot(
        prevState.t_ms,
        params.thermalEnabled ? prevState.dLambdaTh_pm : 0.0,
        params.prEnabled ? prevState.dLambdaPr_pm : 0.0,
        params,
        initLaser
      );
      return { state: snap, samples: [snap] };
    }

    const cycle_ms = getCyclePeriodMs(params);
    const minTau = Math.min(
      params.thermalEnabled ? params.tauTh_ms : Infinity,
      params.prEnabled ? params.tauPr_ms : Infinity,
      params.manualScanMode && tauL > 1e-3 ? Math.max(0.05, tauL) : Infinity
    );
    const halfSpan = params.scanRangeLinewidths * params.linewidth_pm;
    const manualSlewRate =
      params.manualScanMode && tauL > 1e-6
        ? Math.abs(initLaser - params.manualDetuning_pm) / tauL
        : 0.0;
    const maxScanRate = Math.max(
      (2 * halfSpan) / params.tFwd_ms,
      (2 * halfSpan) / params.tBwd_ms,
      manualSlewRate
    );
    const transitStepLimit = params.linewidth_pm / Math.max(1e-6, 25.0 * maxScanRate);
    const tauStepLimit = Number.isFinite(minTau) ? 0.1 * minTau : Infinity;
    const cycleStepLimit = cycle_ms / 600.0;

    const targetStep = Math.min(transitStepLimit, tauStepLimit, cycleStepLimit, dt_ms);
    const maxSubsteps = (options && options.maxSubsteps) || 2500;
    const substeps = Math.min(maxSubsteps, Math.max(1, Math.ceil(dt_ms / Math.max(1e-6, targetStep))));
    const h = dt_ms / substeps;

    const maxRecordedSamples = (options && options.maxRecordedSamples) || 240;
    const recordStride = Math.max(1, Math.floor(substeps / maxRecordedSamples));

    let t = prevState.t_ms;
    let yTh = params.thermalEnabled ? prevState.dLambdaTh_pm : 0.0;
    let yPr = params.prEnabled ? prevState.dLambdaPr_pm : 0.0;
    let yLaser = params.manualScanMode ? initLaser : evaluateLaserScan(t, params).detuning_pm;
    const samples = [];

    const cycleEps = 1e-12 * cycle_ms;

    for (let i = 1; i <= substeps; i++) {
      const tNext = prevState.t_ms + i * h;
      const prevCycle = Math.floor((t + cycleEps) / cycle_ms);
      const nextCycle = Math.floor((tNext + cycleEps) / cycle_ms);

      if (!params.continuousMode && !params.manualScanMode && nextCycle > prevCycle) {
        const tBoundary = nextCycle * cycle_ms;
        const hBefore = Math.max(0.0, tBoundary - t);
        if (hBefore > 0) {
          const pre = rk4SingleStep(t, hBefore, yTh, yPr, yLaser, params);
          yTh = pre.yTh;
          yPr = pre.yPr;
          yLaser = pre.yLaser;
        }
        const tPreSnap = Math.max(t, tBoundary - 1e-5 * cycle_ms);
        if (tPreSnap < tBoundary - cycleEps) {
          samples.push(buildSampleSnapshot(tPreSnap, yTh, yPr, params));
        }

        yTh = 0.0;
        yPr = 0.0;
        const resetSnap = buildSampleSnapshot(tBoundary, 0.0, 0.0, params);
        resetSnap.cycleReset = true;
        samples.push(resetSnap);

        const hAfter = tNext - tBoundary;
        if (hAfter > cycleEps) {
          const post = rk4SingleStep(tBoundary, hAfter, yTh, yPr, yLaser, params);
          yTh = post.yTh;
          yPr = post.yPr;
          yLaser = post.yLaser;
          t = tNext;
          if (i % recordStride === 0 || i === substeps) {
            samples.push(buildSampleSnapshot(t, yTh, yPr, params));
          }
        } else {
          t = tBoundary;
        }
      } else {
        const stepRes = rk4SingleStep(t, tNext - t, yTh, yPr, yLaser, params);
        yTh = stepRes.yTh;
        yPr = stepRes.yPr;
        yLaser = stepRes.yLaser;
        t = tNext;

        if (i % recordStride === 0 || i === substeps) {
          samples.push(buildSampleSnapshot(t, yTh, yPr, params, yLaser));
        }
      }
    }

    const finalState = samples[samples.length - 1];
    return { state: finalState, samples };
  }

  return {
    VERSION,
    LN_THERMAL_SHIFT_PM_PER_K,
    LASER_SMOOTH_BASE_TAU_MS,
    DEFAULT_PARAMS,
    PRESETS,
    REFERENCES,
    sanitizeParams,
    getLaserSmoothTauMs,
    evolveManualLaserDetuning,
    getCyclePeriodMs,
    getDerivedMetrics,
    evaluateLaserScan,
    lorentzianFactor,
    evaluateTransmission,
    getEffectiveResonanceShift,
    evaluateDerivatives,
    estimateDetuningBounds,
    createInitialState,
    buildSampleSnapshot,
    stepSimulation
  };
});
