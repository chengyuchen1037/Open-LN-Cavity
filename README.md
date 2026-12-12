# Open-LN-Cavity

**简体中文** | [English](./README_EN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-D97757.svg)](./LICENSE)
[![Runtime: Zero-Dependency Web](https://img.shields.io/badge/Runtime-HTML5%20Canvas%20%7C%20Vanilla%20JS-2E6F95.svg)](./index.html)
[![Tests: Node Test Runner](https://img.shields.io/badge/Tests-Node.js%20Built--in-3D7A5A.svg)](./tests/physics.test.js)

![Open-LN-Cavity Overview](./assets/social-preview.png)

**Open-LN-Cavity** 是一个零外部依赖、60 FPS 实时积分的**铌酸锂（$\text{LiNbO}_3$, LN）回音壁模式（WGM）微腔模式扫频非线性动力学交互仿真平台**。程序同时耦合了微腔**光热效应（Carmon et al., *Opt. Express* 2004）**与铌酸锂**光折变空间电荷效应（Sun et al., *Opt. Express* 2017）**，支持界面**中英双语一键切换**、各物理效应独立开关、周期扫频与键盘实时平滑调谐，以及示波器扫掠/滚动双视图模式。

---

## 核心特性

- **左侧 $4 \times 1$ 共享实时时间轴多通道视图**：
  1. **激光波长失谐** $\Delta\lambda_L(t) = \lambda_L(t) - \lambda_0$（完整周期遵循 **`FWD` 正扫 → `Plane` 高波长平直 → `BWD` 反扫 → `Plane` 低波长平直** 四段梯形波，默认扫频范围 **$\pm 3\,\delta\lambda_0$**；叠加实时腔模谐振波长紫虚线参考）；
  2. **温度失谐量** $\Delta\lambda_{\text{th}}(t)$（光热红移，实时换算等效温升 $\Delta T$）；
  3. **空间电荷失谐量** $\Delta\lambda_{\text{PR}}(t)$（光折变电光蓝移）；
  4. **实时归一化透过率** $T(t)$。
  - 四通道共享默认 **2 个扫描周期**的时间横轴与贯穿全图的**当前时刻竖线**；支持在 **`扫描模式`（Sweep）** 与 **`Roll 模式`（示波器连续滚动）** 之间无缝切换；每幅子图右侧均配有**定跨度 Y 轴平移滚轮**（支持鼠标滚轮滚动、拖拽刻度拨轮与双击归零，保持纵轴范围跨度不变）。
- **右上方实时微腔透射谱状态视窗**：
  - 横轴中心默认对准**冷腔谐振波长** $\lambda_0$（$\Delta\lambda = 0$），横轴跨度纯手动设定，并配有**定跨度 X 轴平移滚轮**（支持鼠标滚轮滚动或拖拽底部刻度拨轮左右平移观察窗，保持横轴显示范围不变，双击一键回中）；
  - 同屏绘制**冷腔洛伦兹虚线**（标注线宽 $\delta\lambda_0$）、**光热+光折变叠加后的实时洛伦兹实线**、**当前激光波长竖直线**以及实时 $(X=\Delta\lambda_L,\, Y=T)$ **透射谱轨迹**。
- **键盘 `←` / `→` 实时平滑调谐与持续模式**：
  - 支持键盘左右方向键实时控制目标波长，可自由设定**单次点击步长** $\Delta\lambda_{\text{step}}$ 与**波长平滑系数**（一阶指数过渡响应时间 $\tau_L$），且键盘模式下右上小窗轨迹随时间平滑渐变消隐；
  - 支持勾选**持续模式**：勾选后跨周期继承残余热量与空间电荷积累状态；取消勾选则在每周期末重置为冷腔初态 `(0, 0)`；
  - 参数修改时基于微分方程比较原理即时重置左侧失谐纵轴量程，确保大功率跳变或自脉动尖峰绝不超量程。
- **中英双语与双主题**：
  - 顶部工具栏支持 **`中文 | EN`** 实时无刷新切换（涵盖全部面板控件、预设、文献弹窗及 Canvas 图表文字），并提供暖米浅色与暗室深色两套配色。

---

## 物理模型与控制方程

### 1. 准静态腔内光场近似
高 $Q$ 铌酸锂微腔的光子寿命 $\tau_{\text{ph}} = Q/\omega_0 \sim \text{ns}$ 量级，远小于微腔热弛豫时间 $\tau_{\text{th}} \sim 0.1\text{–}1\text{ ms}$、光折变空间电荷弛豫时间 $\tau_{\text{PR}} \sim 3\text{–}30\text{ ms}$ 及激光扫频周期，因此腔内耦合耗散光功率瞬时跟随洛伦兹谐振包络。

### 2. 耦合常微分方程组
设冷腔中心波长为 $\lambda_0$，有载半高全宽（FWHM）线宽为 $\delta\lambda_0 = \lambda_0 / Q_L$，耦合消光深度为 $\eta_c \in (0, 1]$，输入泵浦功率为 $P_{\text{in}}$：

$$\Delta\lambda_{\text{res}}(t) = s_{\text{th}}\,\Delta\lambda_{\text{th}}(t) + s_{\text{PR}}\,\Delta\lambda_{\text{PR}}(t), \qquad s_{\text{th}}, s_{\text{PR}} \in \{0, 1\}$$

$$\mathcal{L}(t) = \frac{(\delta\lambda_0 / 2)^2}{\left[\Delta\lambda_L(t) - \Delta\lambda_{\text{res}}(t)\right]^2 + (\delta\lambda_0 / 2)^2}, \qquad T(t) = 1 - \eta_c\,\mathcal{L}(t)$$

$$P_{\text{coupled}}(t) = P_{\text{in}}\,[1 - T(t)] = \eta_c P_{\text{in}}\,\mathcal{L}(t)$$

- **光热效应演化**（Carmon et al., *Opt. Express* 2004；LN 中 $\frac{dn}{dT} > 0 \implies \alpha_{\text{th}} > 0$，吸热引起**红移**）：
  $$\frac{d(\Delta\lambda_{\text{th}})}{dt} = \frac{-\Delta\lambda_{\text{th}}(t) + \alpha_{\text{th}}\,P_{\text{coupled}}(t)}{\tau_{\text{th}}}$$
- **光折变空间电荷演化**（Sun et al., *Opt. Express* 2017；空间电荷场经线性电光效应使 $\Delta n_{\text{PR}} < 0 \implies \alpha_{\text{PR}} < 0$，引起**蓝移**）：
  $$\frac{d(\Delta\lambda_{\text{PR}})}{dt} = \frac{-\Delta\lambda_{\text{PR}}(t) + \alpha_{\text{PR}}\,P_{\text{coupled}}(t)}{\tau_{\text{PR}}}$$
- **键盘模式激光波长平滑过渡**（可调平滑系数 $k_s \ge 0$，$\tau_L = 4.0\,k_s\text{ [ms]}$）：
  $$\tau_L \frac{d(\Delta\lambda_L)}{dt} = \Delta\lambda_{\text{target}} - \Delta\lambda_L(t)$$

数值积分采用**自适应子步长四阶龙格-库塔法（Sub-stepped RK4）**，确保跨共振窄谷与双稳态跳变无混叠失真。

### 3. 模型局限性说明
本模型采用空间平均集总温度与单一主导空间电荷弛豫时间常数近似。在极高腔内循环光强下，铌酸锂光电导率随光强非线性增大（有效缩短 $\tau_{\text{PR}}$，参见 Savchenkov 2006 PRB 与 Jiang 2017 OL），可通过在面板中调小 $\tau_{\text{PR}}$ 模拟强光快光折变情形。

---

## 核心参考文献

1. **T. Carmon, L. Yang, and K. J. Vahala**, *"Dynamical thermal behavior and thermal self-stability of microcavities"*, **Optics Express** 12(20), 4742–4750 (2004). DOI: [10.1364/OPEX.12.004742](https://doi.org/10.1364/OPEX.12.004742)
2. **X. Sun, H. Liang, R. Luo, W. C. Jiang, X.-C. Zhang, and Q. Lin**, *"Nonlinear optical oscillation dynamics in high-Q lithium niobate microresonators"*, **Optics Express** 25(12), 13504–13516 (2017). DOI: [10.1364/OE.25.013504](https://doi.org/10.1364/OE.25.013504)
3. **H. Jiang, R. Luo, H. Liang, X. Chen, Y. Chen, and Q. Lin**, *"Fast response of photorefraction in lithium niobate microresonators"*, **Optics Letters** 42(17), 3267–3270 (2017). DOI: [10.1364/OL.42.003267](https://doi.org/10.1364/OL.42.003267)
4. **A. A. Savchenkov, A. B. Matsko, D. Strekalov, V. S. Ilchenko, and L. Maleki**, *"Enhancement of photorefraction in whispering gallery mode resonators"*, **Physical Review B** 74, 245119 (2006). DOI: [10.1103/PhysRevB.74.245119](https://doi.org/10.1103/PhysRevB.74.245119)
5. **Y. Xu, M. Shen, J. Lu, J. B. Surya, A. Al Sayem, and H. X. Tang**, *"Mitigating photorefractive effect in thin-film lithium niobate microring resonators"*, **Optics Express** 29(4), 5497–5504 (2021). DOI: [10.1364/OE.418877](https://doi.org/10.1364/OE.418877)

---

## 快速开始

### 1. 运行交互界面
项目无任何第三方构建或运行时依赖：
- **直接打开**：使用现代浏览器（Chrome / Edge / Firefox / Safari）直接双击打开 `index.html`。
- **本地静态服务器**：
  ```bash
  git clone https://github.com/chengyuchen1037/Open-LN-Cavity.git
  cd Open-LN-Cavity
  python -m http.server 8080
  # 浏览器访问 http://localhost:8080
  ```

### 2. 运行单元测试与隐私合规检查
需要 Node.js `>= 18`（仅使用内置 `node:test` 模块）：
```bash
npm test
npm run privacy-check
```

---

## 目录结构

```text
Open-LN-Cavity/
├── index.html                  # Web 交互仿真主页面 (含 Open Graph 社交卡片元数据)
├── assets/
│   └── social-preview.png      # 1280×640 GitHub 社交传播预览图 (Social Preview)
├── css/
│   └── styles.css              # 暖米浅色 / 暗室深色双主题样式
├── js/
│   ├── i18n.js                 # 中英双语国际化词典 (默认中文)
│   ├── physics.js              # LN 微腔热光+光折变耦合 RK4 动力学求解器
│   ├── charts.js               # HiDPI Canvas 双视窗渲染引擎 (Sweep / Roll)
│   └── app.js                  # 交互状态控制器、键盘调谐与 CSV 导出
├── scripts/
│   └── privacy-check.js        # 开源隐私、内网地址与敏感信息自动化审计脚本
├── tests/
│   └── physics.test.js         # 物理模型、坐标轴边界、双语与 DOM 完整性测试套件
├── README.md                   # 默认中文文档
├── README_EN.md                # 英文版文档 (English Documentation)
├── CITATION.cff                # GitHub 学术引用元数据
├── CONTRIBUTING.md             # 贡献指南
├── SECURITY.md                 # 安全策略
└── LICENSE                     # MIT 开源许可证
```

---

## 开源许可

本项目基于 [MIT License](./LICENSE) 开源发布。若本工具对您的科研教学有所帮助，欢迎参考 [CITATION.cff](./CITATION.cff) 引用。
