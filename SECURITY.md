# 安全与隐私策略 / Security & Privacy Policy

## 报告安全或隐私问题 / Reporting a Vulnerability

- 请**不要**在公开 Issue 中粘贴包含敏感凭证、内网地址或未公开漏洞细节的内容。  
  Please **do not** post sensitive credentials, private network addresses, or undisclosed vulnerability details in public GitHub Issues.
- 请通过 GitHub 仓库的 **Private Vulnerability Reporting（Security Advisories）** 功能私密提交报告。  
  Please use GitHub's **Private Vulnerability Reporting (Security Advisories)** tab on the repository to report issues privately.

## 开源隐私基线 / Open-Source Privacy Baseline

本仓库通过 `npm run privacy-check`（`scripts/privacy-check.js`）及 GitHub Actions CI 自动执行以下隐私检查：
- 禁止出现任何内网私有 IPv4 地址（RFC 1918）；
- 禁止出现本地操作系统用户目录路径；
- 禁止出现硬编码密钥、Token 或私钥文件；
- 提交记录统一使用脱敏 GitHub `noreply` 邮箱，不暴露个人或机构真实邮箱。
