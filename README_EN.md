# Open-LN-Cavity

[简体中文](./README.md) | **English**

[![License: MIT](https://img.shields.io/badge/License-MIT-D97757.svg)](./LICENSE)
[![Runtime: Zero-Dependency Web](https://img.shields.io/badge/Runtime-HTML5%20Canvas%20%7C%20Vanilla%20JS-2E6F95.svg)](./index.html)
[![Tests: Node Test Runner](https://img.shields.io/badge/Tests-Node.js%20Built--in-3D7A5A.svg)](./tests/physics.test.js)

![Open-LN-Cavity Overview](./assets/social-preview.png)

**Open-LN-Cavity** is a zero-dependency, 60 FPS interactive simulator for **whispering-gallery-mode (WGM) mode-scanning nonlinear dynamics in lithium niobate ($\text{LiNbO}_3$, LN) optical microcavities**. It couples the **photothermal / thermo-optic effect** (Carmon et al., *Opt. Express* 2004) with the **photorefractive space-charge effect** (Sun et al., *Opt. Express* 2017), featuring one-click **Chinese / English bilingual switching**, independent nonlinearity toggles, periodic trapezoidal scanning, real-time smooth keyboard wavelength tuning, and dual **Sweep / Roll** oscilloscope views.

---

## Key Features

- **Left $4 \times 1$ Synchronized Time-Domain Figure**:
  1. **Laser Wavelength Detuning** $\Delta\lambda_L(t) = \lambda_L(t) - \lambda_0$ (4-stage periodic cycle **`FWD` → `Plane` (high hold) → `BWD` → `Plane` (low hold)**, default span **$\pm 3\,\delta\lambda_0$**, overlaid with a purple dashed reference of the real-time shifted cavity resonance $\Delta\lambda_{\text{res}}(t)$);
  2. **Thermal Resonance Shift** $\Delta\lambda_{\text{th}}(t)$ (thermo-optic red-shift, with live estimated $\Delta T$ readout);
  3. **Space-Charge Resonance Shift** $\Delta\lambda_{\text{PR}}(t)$ (photorefractive Pockels blue-shift);
  4. **Real-Time Normalized Transmission** $T(t)$.
  - Shares a single real-time horizontal axis (default **2 full scan cycles**) with a continuous **current-time vertical cursor**, freely switchable between **`Sweep Mode`** and **`Roll Mode`**, plus per-subplot **constant-span Y-axis pan thumbwheels** (mouse wheel, drag, or double-click reset).
- **Top-Right Real-Time Microcavity Transmission Spectrum Window**:
  - Defaults to center at the **cold-cavity resonance** $\lambda_0$ ($\Delta\lambda = 0$) with a purely manual X-axis span and a **constant-span horizontal X-axis pan thumbwheel** (scroll mouse wheel or drag the knurled thumbwheel to shift the X window left/right without changing its span; double-click to re-center);
  - Simultaneously renders the **dashed cold Lorentzian lineshape** (with FWHM caliper $\delta\lambda_0$), **solid shifted real-time Lorentzian** (superposition of thermal + photorefractive shifts), **vertical current laser wavelength line**, and **live $(X=\Delta\lambda_L,\, Y=T)$ transmission trajectory**.
- **Smooth Keyboard `←` / `→` Wavelength Tuning & Continuous Mode**:
  - Real-time wavelength control via `←` and `→` arrow keys with configurable **step size** $\Delta\lambda_{\text{step}}$ and **smoothing coefficient** (first-order exponential response $\tau_L$), paired with an oscilloscope phosphor **fade-to-zero trajectory** in the spectrum window;
  - **Continuous Mode** checkbox: carries over end-of-cycle thermal and space-charge states into the next scan cycle when enabled, or resets to the cold state `(0, 0)` at each cycle boundary when unchecked;
  - Deterministic comparison-principle Y-axis bounds reset immediately upon parameter changes so high-power spikes and self-pulsing oscillations never clip.
- **Bilingual (`中文 | EN`) & Dual Theme**:
  - Instant in-app switching between Chinese (default) and English across all controls, presets, equations modal, and Canvas labels, plus Warm-Ivory Light and Dark-Room themes.

---

## Physical Model & Governing Equations

### 1. Adiabatic Intracavity Field Approximation
In high-$Q$ $\text{LiNbO}_3$ microresonators, the photon lifetime $\tau_{\text{ph}} = Q/\omega_0 \sim \text{ns}$ is orders of magnitude shorter than the thermal relaxation time $\tau_{\text{th}} \sim 0.1\text{–}1\text{ ms}$, photorefractive relaxation time $\tau_{\text{PR}} \sim 3\text{–}30\text{ ms}$, and laser scanning period. Intracavity power therefore tracks the instantaneous Lorentzian resonance profile adiabatically.

### 2. Coupled Differential Equations
For cold-cavity resonance wavelength $\lambda_0$, loaded FWHM linewidth $\delta\lambda_0 = \lambda_0 / Q_L$, coupling extinction depth $\eta_c \in (0, 1]$, and pump power $P_{\text{in}}$:

$$\Delta\lambda_{\text{res}}(t) = s_{\text{th}}\,\Delta\lambda_{\text{th}}(t) + s_{\text{PR}}\,\Delta\lambda_{\text{PR}}(t), \qquad s_{\text{th}}, s_{\text{PR}} \in \{0, 1\}$$

$$\mathcal{L}(t) = \frac{(\delta\lambda_0 / 2)^2}{\left[\Delta\lambda_L(t) - \Delta\lambda_{\text{res}}(t)\right]^2 + (\delta\lambda_0 / 2)^2}, \qquad T(t) = 1 - \eta_c\,\mathcal{L}(t)$$

$$P_{\text{coupled}}(t) = P_{\text{in}}\,[1 - T(t)] = \eta_c P_{\text{in}}\,\mathcal{L}(t)$$

- **Thermo-Optic Dynamics** (Carmon et al., *Opt. Express* 2004; $\frac{dn}{dT} > 0$ in LN $\implies \alpha_{\text{th}} > 0$, **red-shift**):
  $$\frac{d(\Delta\lambda_{\text{th}})}{dt} = \frac{-\Delta\lambda_{\text{th}}(t) + \alpha_{\text{th}}\,P_{\text{coupled}}(t)}{\tau_{\text{th}}}$$
- **Photorefractive Space-Charge Dynamics** (Sun et al., *Opt. Express* 2017; space-charge Pockels index drop $\Delta n_{\text{PR}} < 0 \implies \alpha_{\text{PR}} < 0$, **blue-shift**):
  $$\frac{d(\Delta\lambda_{\text{PR}})}{dt} = \frac{-\Delta\lambda_{\text{PR}}(t) + \alpha_{\text{PR}}\,P_{\text{coupled}}(t)}{\tau_{\text{PR}}}$$
- **Keyboard Mode Smooth Laser Transition** (configurable smoothing coefficient $k_s \ge 0$, $\tau_L = 4.0\,k_s\text{ [ms]}$):
  $$\tau_L \frac{d(\Delta\lambda_L)}{dt} = \Delta\lambda_{\text{target}} - \Delta\lambda_L(t)$$

Equations are integrated via **adaptive sub-stepped 4th-order Runge-Kutta (RK4)** to resolve narrow thermally compressed dips and sharp bistable jumps without aliasing.

### 3. Model Assumptions & Limitations
The model assumes a spatially averaged lumped cavity temperature and a single dominant photorefractive relaxation rate. At very high intracavity optical intensities, intensity-enhanced photoconductivity in $\text{LiNbO}_3$ can shorten $\tau_{\text{PR}}$ dynamically (Savchenkov 2006 PRB; Jiang 2017 OL), which can be explored by lowering $\tau_{\text{PR}}$ in the parameter panel.

---

## Core Literature References

1. **T. Carmon, L. Yang, and K. J. Vahala**, *"Dynamical thermal behavior and thermal self-stability of microcavities"*, **Optics Express** 12(20), 4742–4750 (2004). DOI: [10.1364/OPEX.12.004742](https://doi.org/10.1364/OPEX.12.004742)
2. **X. Sun, H. Liang, R. Luo, W. C. Jiang, X.-C. Zhang, and Q. Lin**, *"Nonlinear optical oscillation dynamics in high-Q lithium niobate microresonators"*, **Optics Express** 25(12), 13504–13516 (2017). DOI: [10.1364/OE.25.013504](https://doi.org/10.1364/OE.25.013504)
3. **H. Jiang, R. Luo, H. Liang, X. Chen, Y. Chen, and Q. Lin**, *"Fast response of photorefraction in lithium niobate microresonators"*, **Optics Letters** 42(17), 3267–3270 (2017). DOI: [10.1364/OL.42.003267](https://doi.org/10.1364/OL.42.003267)
4. **A. A. Savchenkov, A. B. Matsko, D. Strekalov, V. S. Ilchenko, and L. Maleki**, *"Enhancement of photorefraction in whispering gallery mode resonators"*, **Physical Review B** 74, 245119 (2006). DOI: [10.1103/PhysRevB.74.245119](https://doi.org/10.1103/PhysRevB.74.245119)
5. **Y. Xu, M. Shen, J. Lu, J. B. Surya, A. Al Sayem, and H. X. Tang**, *"Mitigating photorefractive effect in thin-film lithium niobate microring resonators"*, **Optics Express** 29(4), 5497–5504 (2021). DOI: [10.1364/OE.418877](https://doi.org/10.1364/OE.418877)

---

## Quick Start

### 1. Launch Simulator
Zero build step or external packages required:
- **Direct Open**: Double-click `index.html` in any modern web browser (Chrome, Edge, Firefox, Safari).
- **Local HTTP Server**:
  ```bash
  git clone https://github.com/chengyuchen1037/Open-LN-Cavity.git
  cd Open-LN-Cavity
  python -m http.server 8080
  # Open http://localhost:8080
  ```

### 2. Run Unit Tests & Privacy Check
Requires Node.js `>= 18` (uses built-in `node:test` only):
```bash
npm test
npm run privacy-check
```

---

## License

Released under the [MIT License](./LICENSE). See [CITATION.cff](./CITATION.cff) if you use **Open-LN-Cavity** in academic research or teaching.
