# 贡献指南 / Contributing to Open-LN-Cavity

感谢关注 **Open-LN-Cavity**！欢迎提交物理模型扩展、交互改进或文档完善。  
Thank you for your interest in **Open-LN-Cavity**! Contributions to physical models, UI/UX, and bilingual documentation are welcome.

---

## 开发与提交流程 / Development Workflow

1. **零构建依赖原则 / Zero-Build Philosophy**  
   核心仿真器保持纯原生 HTML5 Canvas + 模块化 JavaScript 实现，使任何用户直接双击 `index.html` 即可运行，请勿引入必须打包编译的前端重型依赖。  
   Keep the simulator directly runnable via `index.html` without mandatory bundlers or external runtime dependencies.

2. **中英双语同步 / Bilingual Consistency**  
   新增界面参数、预设或图表文字时，请同步更新 `js/i18n.js` 中的 `zh` 与 `en` 词条，以及 `README.md` 与 `README_EN.md`。  
   When adding new UI controls, presets, or Canvas labels, update both `zh` and `en` entries in `js/i18n.js` as well as `README.md` and `README_EN.md`.

3. **提交前验证 / Pre-PR Checks**  
   提交 Pull Request 前，请确保全部物理单元测试与隐私合规检查通过：  
   Run both unit tests and the privacy audit before opening a Pull Request:
   ```bash
   npm test
   npm run privacy-check
   ```

4. **科研严谨性 / Scientific Rigor**  
   新增非线性效应（如克尔效应、自由载流子色散、光电导非线性等）时，请在注释与文档中注明文献出处（含 DOI）、符号定义及适用近似条件，并在 `tests/physics.test.js` 中补充对应守恒律或极限解验证。
