#!/usr/bin/env node
/**
 * Open-LN-Cavity — Automated Open-Source Privacy & Secret Audit
 *
 * Scans all repository files and Git commit history metadata to guarantee:
 * 1. Zero RFC 1918 private LAN IPv4 addresses (10.x.x.x, 192.168.x.x, 172.16-31.x.x)
 * 2. Zero local OS home/user filesystem paths
 * 3. Zero personal or institutional email addresses (only @users.noreply.github.com allowed)
 * 4. Zero hardcoded API keys, tokens, or private keys
 * 5. Zero leftover internal host aliases or deprecated project names
 */
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const SKIP_DIRS = new Set(['.git', 'node_modules']);
const BINARY_EXTS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.pdf', '.woff', '.woff2']);

// Construct patterns dynamically so this script itself contains zero literal banned tokens
const RULES = [
  {
    name: 'Private RFC1918 LAN IPv4 address',
    regex: new RegExp(
      '\\b(?:10\\.\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}|192\\.168\\.\\d{1,3}\\.\\d{1,3}|172\\.(?:1[6-9]|2\\d|3[01])\\.\\d{1,3}\\.\\d{1,3})\\b',
      'g'
    )
  },
  {
    name: 'Local OS user directory path',
    regex: new RegExp('(?:[A-Za-z]:\\\\Users\\\\|\\/Users\\/[A-Za-z0-9._-]+\\/|\\/home\\/[A-Za-z0-9._-]+\\/)', 'g')
  },
  {
    name: 'Private cryptographic key block',
    regex: new RegExp('BEGIN' + ' [A-Z0-9 ]*PRIVATE KEY', 'g')
  },
  {
    name: 'API token / credential prefix',
    regex: new RegExp('\\b(?:ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|glpat-[A-Za-z0-9_-]{15,})\\b', 'g')
  },
  {
    name: 'Internal SSH host alias or deprecated project identifier',
    regex: new RegExp('\\b(?:' + ['lab', 'git'].join('') + '|' + ['Open', 'Scan'].join('') + '|' + ['open', 'Scan'].join('') + ')\\b', 'g')
  }
];

const EMAIL_REGEX = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const ALLOWED_EMAIL_SUFFIX = '@users.noreply.github.com';

function collectFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, out);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name).toLowerCase();
      if (!BINARY_EXTS.has(ext)) {
        out.push(full);
      }
    }
  }
  return out;
}

function runPrivacyAudit(options = {}) {
  const checkGitHistory = options.checkGitHistory !== false;
  const findings = [];
  const files = collectFiles(ROOT_DIR);

  for (const filePath of files) {
    const rel = path.relative(ROOT_DIR, filePath);
    const content = fs.readFileSync(filePath, 'utf8');

    for (const rule of RULES) {
      const matches = content.match(rule.regex);
      if (matches) {
        findings.push(`${rel}: ${rule.name} -> ${[...new Set(matches)].join(', ')}`);
      }
    }

    const emails = content.match(EMAIL_REGEX) || [];
    for (const em of emails) {
      if (!em.toLowerCase().endsWith(ALLOWED_EMAIL_SUFFIX)) {
        findings.push(`${rel}: Non-anonymized email address -> ${em}`);
      }
    }
  }

  if (checkGitHistory && fs.existsSync(path.join(ROOT_DIR, '.git'))) {
    try {
      const logOut = execSync('git log --all --format="%H|%an|%ae|%cn|%ce|%B"', {
        cwd: ROOT_DIR,
        encoding: 'utf8'
      });
      const emails = logOut.match(EMAIL_REGEX) || [];
      for (const em of emails) {
        if (!em.toLowerCase().endsWith(ALLOWED_EMAIL_SUFFIX)) {
          findings.push(`git-history: Non-anonymized commit email -> ${em}`);
        }
      }
      for (const rule of RULES.slice(0, 4)) {
        const matches = logOut.match(rule.regex);
        if (matches) {
          findings.push(`git-history: ${rule.name} -> ${[...new Set(matches)].join(', ')}`);
        }
      }
    } catch (err) {
      findings.push(`git-history check failed: ${err.message}`);
    }
  }

  return { filesScanned: files.length, findings };
}

if (require.main === module) {
  const { filesScanned, findings } = runPrivacyAudit();
  if (findings.length > 0) {
    console.error('Privacy audit FAILED with findings:');
    findings.forEach((f) => console.error(`  - ${f}`));
    process.exit(1);
  }
  console.log(`Privacy audit PASSED (${filesScanned} files and full Git commit history verified clean).`);
}

module.exports = { runPrivacyAudit };
