#!/usr/bin/env node
/**
 * Hygiene check across daemon-blood/, src-tauri/, and apps/ui/.
 * Detects forbidden ~/.gemini reads/writes, OAuth credential scraping,
 * or obvious fake/mock data shortcuts in production code.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const TARGETS = [
  { dir: 'daemon-blood/crates', exts: ['.blood'] },
  { dir: 'src-tauri/src', exts: ['.rs'] },
  { dir: 'apps/ui/src', exts: ['.ts', '.tsx'] },
];

const RULES = [
  {
    id: 'forbidden_gemini_runtime_access',
    appliesTo: (rel) => rel.startsWith('daemon-blood/') || rel.startsWith('src-tauri/'),
    pattern: /\.gemini\b|\/\.gemini\//,
    severity: 'ERROR',
  },
  {
    id: 'oauth_credential_scraping',
    appliesTo: (rel) => !rel.includes('.test.') && !rel.includes('_test'),
    pattern: /(keychain_dump|sqlite.*cookies|oauth_token_file|scrape.*token|creds\.json|credentials\.json)/i,
    severity: 'ERROR',
  },
  {
    id: 'mock_data_in_prod',
    appliesTo: (rel) =>
      rel.startsWith('apps/ui/src/') &&
      !rel.includes('.test.') &&
      !rel.includes('__tests__') &&
      !rel.includes('/test/'),
    pattern: /\b(MOCK_CARDS|FAKE_CARDS|DEMO_CARDS|mockDashboard|fakeProof)\b/,
    severity: 'ERROR',
  },
  {
    id: 'force_push_ban',
    appliesTo: (rel) => rel.startsWith('daemon-blood/crates/git_ops/'),
    pattern: /"--force"|'-f'/,
    severity: 'WARN',
  },
];

function walk(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['node_modules', 'target', 'dist', '.git'].includes(entry.name)) continue;
      walk(full, exts, out);
    } else if (exts.some((e) => entry.name.endsWith(e))) {
      out.push(full);
    }
  }
  return out;
}

const findings = [];
let filesScanned = 0;

for (const target of TARGETS) {
  const files = walk(path.join(ROOT, target.dir), target.exts);
  for (const file of files) {
    filesScanned++;
    const rel = path.relative(ROOT, file);
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      for (const rule of RULES) {
        if (!rule.appliesTo(rel)) continue;
        if (rule.pattern.test(line)) {
          // Ignore comments explicitly stating the prohibition
          const trimmed = line.trim();
          const isComment =
            trimmed.startsWith('//') ||
            trimmed.startsWith('*') ||
            trimmed.startsWith('/*');
          if (isComment && /(never|ban|forbid|no |do not|don't|zero)/i.test(trimmed)) {
            continue;
          }
          // Permit read-only sensitive-path deny-list literals inside the redline scanner / sandbox policy
          if (
            rule.id === 'forbidden_gemini_runtime_access' &&
            (rel === 'daemon-blood/crates/git_ops/redline_scanner.blood' ||
              rel === 'daemon-blood/crates/git_ops/workspace_sandbox.blood') &&
            /"[^"]*\.gemini"/.test(trimmed) &&
            !/(Fs\.|read_text|read\(|write|open|remove|copy|list|stat)/i.test(trimmed)
          ) {
            continue;
          }
          findings.push({
            severity: rule.severity,
            rule: rule.id,
            file: rel,
            line: i + 1,
            snippet: trimmed.slice(0, 140),
          });
        }
      }
    }
  }
}

const errors = findings.filter((f) => f.severity === 'ERROR');
console.log(JSON.stringify({ filesScanned, errorCount: errors.length, warnCount: findings.length - errors.length, findings }, null, 2));
process.exit(errors.length > 0 ? 1 : 0);
