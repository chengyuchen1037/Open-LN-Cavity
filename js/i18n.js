/**
 * Open-LN-Cavity — Bilingual Internationalization Module (zh-CN / en)
 * Default language: Chinese ('zh'), seamlessly switchable to English ('en').
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.OpenLNCavityI18n = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DICT = {
    zh: {
      pageTitle: 'Open-LN-Cavity — 铌酸锂 (LN) WGM 微腔模式扫频非线性动力学交互仿真',
      brandBadge: 'LiNbO₃ WGM 微腔扫频仿真',
      brandSubtitle: '光热效应 (Carmon 2004 OE) + 光折变空间电荷效应 (Sun 2017 OE) 耦合动力学',

      btnPause: '⏸ 暂停仿真',
      btnResume: '▶ 继续仿真',
      btnStep: '⏭ 单步',
      btnStepTitle: '单步推进 1/40 周期',
      btnReset: '↺ 重置初态',
      continuousShort: '持续模式',
      continuousTopTitle: '勾选后每个扫描周期结束时不重置，直接延续上一周期末的热与电荷积累状态；取消勾选则每周期末归零',
      speedLabel: '演示速率',
      speedTitle: '调节实时演示的物理时间推进速率',
      btnExportCsv: '⬇ 导出 CSV',
      btnModel: '📖 模型与文献',
      btnThemeDark: '☾ 暗室深色',
      btnThemeLight: '☀ 暖米浅色',

      leftPanelTitle: '时域多通道同步演化图 (4×1 共享时间横轴)',
      modeSweep: '扫描模式',
      modeSweepTitle: '固定 N 周期时间轴，竖线从左向右扫掠刷新',
      modeRoll: 'Roll 模式',
      modeRollTitle: '示波器滚动模式：竖线锚定右侧，实时波形连续向左滚动',

      rightTopTitle: '实时微腔透射谱状态 (中心: 冷腔 λ₀)',
      xAxisPrefix: 'X轴 ±',
      xAxisTitle: '手动设定右上小窗 X 轴对称范围 [-Δλ, +Δλ]（不会自动改变）',
      btnFitX: '适配X轴',
      btnFitXTitle: '按当前参数最大失谐量手动一键适配右上小窗 X 轴',
      btnClearTrace: '清空轨迹',

      rightBottomTitle: '物理效应开关与任意参数配置',
      rightBottomMeta: '支持滑块调节或直接输入任意数值',

      thName: '光热效应 (Thermo-Optic)',
      thDesc: '2004 OE · 吸收升温致红移 (+Δλ_th)',
      prName: '光折变效应 (Photorefractive)',
      prDesc: 'LN 空间电荷电光致蓝移 (−Δλ_PR)',
      presetLabel: '典型预设：',

      secScanTitle: '激光波长控制（自动周期扫频 / 键盘 ← → 实时调谐）',
      btnScanAuto: '自动周期扫频 (FWD-Plane-BWD-Plane)',
      btnScanManual: '键盘 ← / → 实时控制波长',
      manualStepLabelHtml: '按键 <span class="kbd-chip">←</span> / <span class="kbd-chip">→</span> 单次点击步长 Δλ_step',
      manualSmoothLabel: '键盘波长变化平滑系数 (0 = 瞬时阶跃)',
      instantStep: '0.00 (瞬时阶跃)',
      btnStepLeft: '← 减步长',
      btnStepLeftTitle: '减小激光目标波长 (快捷键 ←)',
      targetDetLabel: '目标 Δλ_L',
      targetDetTitle: '键盘模式下的目标激光波长失谐量',
      btnStepRight: '加步长 →',
      btnStepRightTitle: '增加激光目标波长 (快捷键 →)',
      btnManualZero: '归零 λ₀',
      btnManualZeroTitle: '目标波长回到冷腔中心 λ₀ (Δλ_L = 0)',

      continuousRowHtml: '<strong>持续模式</strong>：扫描周期结束后，下一周期初态接着上一周期的热与电荷积累继续演化',

      lblScanRange: '扫频范围 (±N 个线宽)',
      lblScanCenter: '扫频中心偏置',
      lblTFwd: '正扫时长 FWD (线性增加)',
      lblTPlaneHigh: '正扫后平直 Plane (高波长保持)',
      lblTBwd: '反扫时长 BWD (线性减少)',
      lblTPlaneLow: '反扫后平直 Plane (低波长保持)',
      lblDisplayPeriods: '共享时间横轴显示周期数',
      unitPeriods: '周期',
      lblSpectrumHalfSpan: '右上小窗 X 轴范围 (±Δλ)',

      secCavityTitle: 'LN 微腔本征与耦合参数',
      lblPower: '输入激光功率 P_in',
      lblLinewidth: '冷腔线宽 FWHM δλ₀',
      lblCoupling: '耦合消光深度 η_c',
      lblLambda0: '冷腔中心波长 λ₀',

      secDynTitle: '光热与光折变动力学参数',
      lblAlphaTh: '光热漂移系数 α_th (>0 红移)',
      lblTauTh: '热弛豫时间 τ_th',
      lblAlphaPr: '光折变系数 α_PR (<0 蓝移)',
      lblTauPr: '电荷弛豫时间 τ_PR',

      modalTitle: 'LN WGM 微腔耦合动力学模型与核心参考文献',
      btnCloseModal: '✕ 关闭',
      modalSec1Title: '1. 准静态光场假设与耦合微分方程组',
      modalSec1Body:
        '高 Q 铌酸锂微腔光子寿命 τ_ph = Q/ω₀ (~ns) 远小于热弛豫时间 τ_th (~0.1–1 ms)、光折变空间电荷弛豫时间 τ_PR (~5–50 ms) 及激光扫频时间尺度，因此腔内耦合光功率瞬时跟随洛伦兹谐振包络：',
      modalEqBox:
        '有效谐振波长总漂移： Δλ_res(t) = s_th · Δλ_th(t) + s_PR · Δλ_PR(t)    (s_th, s_PR ∈ {0, 1})\n' +
        '洛伦兹谐振因子：     L(t) = (δλ₀ / 2)² / [ (Δλ_L(t) − Δλ_res(t))² + (δλ₀ / 2)² ]\n' +
        '实时归一化透过率：   T(t) = 1 − η_c · L(t),    入腔耗散耦合功率 P_coupled(t) = η_c · P_in · L(t)\n\n' +
        '光热动力学 (2004 OE)：      d(Δλ_th)/dt = [ −Δλ_th(t) + α_th · P_coupled(t) ] / τ_th    (LN: α_th > 0, 红移)\n' +
        '光折变电荷动力学 (2017 OE)： d(Δλ_PR)/dt = [ −Δλ_PR(t) + α_PR · P_coupled(t) ] / τ_PR    (LN: α_PR < 0, 蓝移)',
      modalSec2Title: '2. 简化假设与适用边界',
      modalSec2Body:
        '模型采用空间平均集总温度与单一主导空间电荷弛豫时间近似（Sun et al. 2017 OE）。在极高腔内光强下，LN 光电导率可随光强进一步增大（使有效 τ_PR 随入腔功率缩短，参见 Savchenkov 2006 PRB 与 Jiang 2017 OL），可通过调小 τ_PR 模拟高光强快光折变情形。',
      modalSec3Title: '3. 核心参考文献（含已核验 DOI）',

      // Dynamic Badges
      badgeManualScan: (det, step) => `键盘调谐 Δλ_L = ${det} pm · 步长 ${step} pm`,
      badgeViewRoll: 'Roll滚动',
      badgeViewSweep: '扫描模式',
      badgeContOn: '持续模式',
      badgeContOff: '单周期归零',
      badgeWindowManual: (view, win) => `${view} · 键盘 ←/→ 实时控波长 | 窗口跨度 ${win} ms`,
      badgeWindowAuto: (view, mode, n, win, f, ph, b, pl) =>
        `${view} · ${mode} | ${n} 周期 (${win} ms) | FWD ${f} → Plane ${ph} → BWD ${b} → Plane ${pl} ms`,
      badgeSpecStatus: (l0, thOn, prOn) =>
        `λ₀=${l0}nm | ${thOn ? '热ON' : '热OFF'}·${prOn ? '光折变ON' : '光折变OFF'}`,

      // Canvas Strings
      row1Title: '① 激光波长失谐 Δλ_L(t)',
      row1OverlayHint: '（紫虚线: 实时腔谐振位置 Δλ_res）',
      row2Title: '② 温度失谐量 Δλ_th(t) [光热效应]',
      row3Title: '③ 电荷积累失谐量 Δλ_PR(t) [光折变效应]',
      row4Title: '④ 实时归一化透过率 T(t)',
      offText: '已关闭 (OFF)',
      thDisabledPill: '光热效应已关闭 (Δλ_th = 0)',
      prDisabledPill: '光折变效应已关闭 (Δλ_PR = 0)',
      yAxisShift: (u) => `失谐 (${u})`,
      yAxisTrans: '透过率 T',
      phaseManual: '⌨ 键盘实时调谐 (←/→)',
      phaseFwd: '↗ 正扫 FWD',
      phasePlaneHigh: '━ 平直 Plane (高)',
      phaseBwd: '↘ 反扫 BWD',
      phasePlaneLow: '━ 平直 Plane (低)',
      cursorRollBadge: (t, ph) => `当前 t = ${t} ms [Roll 滚动] · ${ph}`,
      cursorSweepBadge: (t, tw, ph) => `当前 t = ${t} ms (窗口 ${tw} ms) · ${ph}`,
      xAxisRollTitle: (win, n) =>
        `共享实时滚动时间轴 t (ms) [Roll 模式]  —  窗口跨度: ${win} ms (${n} 周期宽度)`,
      xAxisSweepTitle: (n, win, cyc) =>
        `共享实时时间横轴 Δt (ms) [扫描模式]  —  时间范围: ${n} 个扫描周期 (${win} ms, 单周期 T = ${cyc} ms)`,
      coldCenterLabel: '冷腔中心 λ₀',
      specXAxisTitle: (res) => `波长失谐 Δλ = λ − λ₀ (pm)  |  实时谐振中心 Δλ_res = ${res} pm`,
      legCold: '冷腔洛伦兹',
      legHot: '实时谐振谱(热+光折变)',
      legFwd: '正扫 FWD',
      legBwd: '反扫 BWD',
      wheelReset: '↺0',
      wheelXLabel: 'X滚轮',
      wheelHintRight: '滚轮/拖拽平移 X 轴（范围不变，双击归零）',
      wheelHintLeft: '滚轮/拖拽右侧拨轮平移各子图 Y 轴（范围不变）'
    },

    en: {
      pageTitle: 'Open-LN-Cavity — Interactive LiNbO₃ WGM Microcavity Mode-Scanning Simulator',
      brandBadge: 'LiNbO₃ WGM Mode-Scan Simulator',
      brandSubtitle: 'Coupled Thermo-Optic (Carmon 2004 OE) & Photorefractive (Sun 2017 OE) Dynamics',

      btnPause: '⏸ Pause',
      btnResume: '▶ Resume',
      btnStep: '⏭ Step',
      btnStepTitle: 'Advance by 1/40 scan cycle',
      btnReset: '↺ Reset',
      continuousShort: 'Continuous',
      continuousTopTitle: 'When checked, carry over end-of-cycle thermal & space-charge states into the next cycle; uncheck to reset at each cycle end',
      speedLabel: 'Sim Speed',
      speedTitle: 'Adjust simulated physics milliseconds per wall-clock second',
      btnExportCsv: '⬇ Export CSV',
      btnModel: '📖 Model & Refs',
      btnThemeDark: '☾ Dark Theme',
      btnThemeLight: '☀ Light Theme',

      leftPanelTitle: 'Synchronized Time-Domain Evolution (4×1 Shared Time Axis)',
      modeSweep: 'Sweep Mode',
      modeSweepTitle: 'Fixed N-cycle time window with sweeping current-time vertical cursor',
      modeRoll: 'Roll Mode',
      modeRollTitle: 'Oscilloscope roll mode: cursor anchored on the right, waveforms scroll continuously left',

      rightTopTitle: 'Real-Time WGM Transmission Spectrum (Center: Cold λ₀)',
      xAxisPrefix: 'X-Span ±',
      xAxisTitle: 'Manually set fixed symmetric X-axis range [-Δλ, +Δλ] (never auto-changes)',
      btnFitX: 'Fit X',
      btnFitXTitle: 'Manually fit X-axis once to current scan & shift envelope',
      btnClearTrace: 'Clear Trace',

      rightBottomTitle: 'Nonlinear Effect Switches & Parameter Configuration',
      rightBottomMeta: 'Adjust via sliders or type arbitrary values',

      thName: 'Thermo-Optic Effect',
      thDesc: '2004 OE · Photothermal Red-Shift (+Δλ_th)',
      prName: 'Photorefractive Effect',
      prDesc: 'LN Space-Charge Blue-Shift (−Δλ_PR)',
      presetLabel: 'Presets:',

      secScanTitle: 'Laser Wavelength Control (Periodic Sweep / Keyboard ← → Tuning)',
      btnScanAuto: 'Periodic Sweep (FWD-Plane-BWD-Plane)',
      btnScanManual: 'Keyboard ← / → Live Tuning',
      manualStepLabelHtml: 'Key <span class="kbd-chip">←</span> / <span class="kbd-chip">→</span> Step Size Δλ_step',
      manualSmoothLabel: 'Wavelength Smoothing Coeff (0 = Instant Step)',
      instantStep: '0.00 (Instant)',
      btnStepLeft: '← −Step',
      btnStepLeftTitle: 'Decrease target laser wavelength (Shortcut: ←)',
      targetDetLabel: 'Target Δλ_L',
      targetDetTitle: 'Target laser wavelength detuning in keyboard mode',
      btnStepRight: '+Step →',
      btnStepRightTitle: 'Increase target laser wavelength (Shortcut: →)',
      btnManualZero: 'Zero λ₀',
      btnManualZeroTitle: 'Return target wavelength to cold resonance λ₀ (Δλ_L = 0)',

      continuousRowHtml: '<strong>Continuous Mode</strong>: Carry over thermal & space-charge states across scan cycles',

      lblScanRange: 'Scan Span (±N Linewidths)',
      lblScanCenter: 'Scan Center Offset',
      lblTFwd: 'FWD Duration (Linear Up)',
      lblTPlaneHigh: 'High Plane Duration (Hold)',
      lblTBwd: 'BWD Duration (Linear Down)',
      lblTPlaneLow: 'Low Plane Duration (Hold)',
      lblDisplayPeriods: 'Displayed Scan Cycles',
      unitPeriods: 'cycles',
      lblSpectrumHalfSpan: 'Spectrum Window X-Span (±Δλ)',

      secCavityTitle: 'LN Microcavity & Coupling Parameters',
      lblPower: 'Input Laser Power P_in',
      lblLinewidth: 'Cold Linewidth FWHM δλ₀',
      lblCoupling: 'Coupling Extinction Depth η_c',
      lblLambda0: 'Cold Resonance Wavelength λ₀',

      secDynTitle: 'Thermo-Optic & Photorefractive Coefficients',
      lblAlphaTh: 'Thermo-Optic Coeff α_th (>0 Red)',
      lblTauTh: 'Thermal Relaxation τ_th',
      lblAlphaPr: 'Photorefractive Coeff α_PR (<0 Blue)',
      lblTauPr: 'Space-Charge Relaxation τ_PR',

      modalTitle: 'LN WGM Coupled Dynamical Model & Key References',
      btnCloseModal: '✕ Close',
      modalSec1Title: '1. Adiabatic Intracavity Field Approximation & Coupled ODEs',
      modalSec1Body:
        'In high-Q LiNbO₃ microcavities, the photon lifetime τ_ph = Q/ω₀ (~ns) is orders of magnitude shorter than the thermal relaxation time τ_th (~0.1–1 ms), photorefractive space-charge relaxation time τ_PR (~5–50 ms), and laser scan period. The intracavity power therefore follows the instantaneous Lorentzian envelope:',
      modalEqBox:
        'Effective Resonance Shift:  Δλ_res(t) = s_th · Δλ_th(t) + s_PR · Δλ_PR(t)    (s_th, s_PR ∈ {0, 1})\n' +
        'Lorentzian Factor:          L(t) = (δλ₀ / 2)² / [ (Δλ_L(t) − Δλ_res(t))² + (δλ₀ / 2)² ]\n' +
        'Normalized Transmission:    T(t) = 1 − η_c · L(t),    Coupled Power P_coupled(t) = η_c · P_in · L(t)\n\n' +
        'Thermo-Optic ODE (2004 OE):    d(Δλ_th)/dt = [ −Δλ_th(t) + α_th · P_coupled(t) ] / τ_th    (LN: α_th > 0, red-shift)\n' +
        'Photorefractive ODE (2017 OE): d(Δλ_PR)/dt = [ −Δλ_PR(t) + α_PR · P_coupled(t) ] / τ_PR    (LN: α_PR < 0, blue-shift)',
      modalSec2Title: '2. Simplifying Assumptions & Scope',
      modalSec2Body:
        'The model employs a lumped spatially averaged cavity temperature and a single dominant space-charge relaxation timescale (Sun et al. 2017 OE). Under very high intracavity intensity, photoconductivity in LiNbO₃ increases with optical intensity (shortening effective τ_PR; see Savchenkov 2006 PRB & Jiang 2017 OL), which can be emulated by reducing τ_PR.',
      modalSec3Title: '3. Verified Literature References (with DOIs)',

      // Dynamic Badges
      badgeManualScan: (det, step) => `Manual Δλ_L = ${det} pm · Step ${step} pm`,
      badgeViewRoll: 'Roll',
      badgeViewSweep: 'Sweep',
      badgeContOn: 'Continuous',
      badgeContOff: 'Single-Cycle Reset',
      badgeWindowManual: (view, win) => `${view} · Keyboard ←/→ Tuning | Span ${win} ms`,
      badgeWindowAuto: (view, mode, n, win, f, ph, b, pl) =>
        `${view} · ${mode} | ${n} Cycles (${win} ms) | FWD ${f} → Plane ${ph} → BWD ${b} → Plane ${pl} ms`,
      badgeSpecStatus: (l0, thOn, prOn) =>
        `λ₀=${l0}nm | ${thOn ? 'TH:ON' : 'TH:OFF'}·${prOn ? 'PR:ON' : 'PR:OFF'}`,

      // Canvas Strings
      row1Title: '① Laser Detuning Δλ_L(t)',
      row1OverlayHint: '(Purple dashed: Shifted resonance Δλ_res)',
      row2Title: '② Thermal Shift Δλ_th(t) [Thermo-Optic]',
      row3Title: '③ Space-Charge Shift Δλ_PR(t) [Photorefractive]',
      row4Title: '④ Normalized Transmission T(t)',
      offText: 'DISABLED (OFF)',
      thDisabledPill: 'Thermo-Optic Disabled (Δλ_th = 0)',
      prDisabledPill: 'Photorefractive Disabled (Δλ_PR = 0)',
      yAxisShift: (u) => `Shift (${u})`,
      yAxisTrans: 'Trans. T',
      phaseManual: '⌨ Keyboard Tuning (←/→)',
      phaseFwd: '↗ FWD Scan',
      phasePlaneHigh: '━ High Plane',
      phaseBwd: '↘ BWD Scan',
      phasePlaneLow: '━ Low Plane',
      cursorRollBadge: (t, ph) => `t = ${t} ms [Roll Mode] · ${ph}`,
      cursorSweepBadge: (t, tw, ph) => `t = ${t} ms (Win ${tw} ms) · ${ph}`,
      xAxisRollTitle: (win, n) =>
        `Shared Rolling Time Axis t (ms) [Roll Mode]  —  Span: ${win} ms (${n}-Cycle Width)`,
      xAxisSweepTitle: (n, win, cyc) =>
        `Shared Real-Time Axis Δt (ms) [Sweep Mode]  —  Span: ${n} Scan Cycles (${win} ms, T = ${cyc} ms)`,
      coldCenterLabel: 'Cold Center λ₀',
      specXAxisTitle: (res) => `Wavelength Detuning Δλ = λ − λ₀ (pm)  |  Resonance Shift Δλ_res = ${res} pm`,
      legCold: 'Cold Lorentzian',
      legHot: 'Shifted (TH+PR)',
      legFwd: 'FWD Trace',
      legBwd: 'BWD Trace',
      wheelReset: '↺0',
      wheelXLabel: 'X-Pan',
      wheelHintRight: 'Scroll/drag wheel to pan X-axis (constant span, dbl-click reset)',
      wheelHintLeft: 'Scroll/drag right thumbwheels to pan each Y-axis (constant span)'
    }
  };

  function getStrings(lang) {
    return DICT[lang === 'en' ? 'en' : 'zh'];
  }

  return {
    DICT,
    getStrings
  };
});
