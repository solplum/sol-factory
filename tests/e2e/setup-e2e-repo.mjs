#!/usr/bin/env node
/**
 * Real temporary Web Git repository fixture for Sol Software Factory E2E tests.
 * Creates /tmp/sol-factory-e2e-webapp (or custom path via --dir):
 * - Initialized Git repo on branch `main`
 * - Real Node HTTP server serving an HTML draft/counter app with a deliberate
 *   reload-loses-draft bug (typed draft text disappears on page reload)
 * - `src/auth/login.js` to trigger deterministic redline detection
 * - Real `npm test` and `npm run lint` scripts (Node built-ins only, zero installs)
 * - Initial commit on `main`
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
let targetDir = '/tmp/sol-factory-e2e-webapp';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--dir' && args[i + 1]) {
    targetDir = args[i + 1];
    i++;
  }
}

function git(cwd, cmdArgs) {
  return execFileSync('git', cmdArgs, { cwd, encoding: 'utf8' }).trim();
}

if (fs.existsSync(targetDir)) {
  fs.rmSync(targetDir, { recursive: true, force: true });
}
fs.mkdirSync(path.join(targetDir, 'src', 'auth'), { recursive: true });
fs.mkdirSync(path.join(targetDir, 'public'), { recursive: true });
fs.mkdirSync(path.join(targetDir, 'test'), { recursive: true });

fs.writeFileSync(
  path.join(targetDir, '.gitignore'),
  ['node_modules/', '.DS_Store', '*.log', '.sol-factory/'].join('\n') + '\n',
);

fs.writeFileSync(
  path.join(targetDir, 'package.json'),
  JSON.stringify(
    {
      name: 'sol-factory-e2e-webapp',
      private: true,
      version: '1.0.0',
      type: 'module',
      scripts: {
        start: 'node src/server.js',
        dev: 'node src/server.js',
        test: 'node --test test/*.test.js',
        lint: 'node scripts-lint.js',
      },
    },
    null,
    2,
  ) + '\n',
);

fs.writeFileSync(
  path.join(targetDir, 'AGENTS.md'),
  [
    '# Project Rules',
    '',
    '- Keep drafts persisted across page reloads using `localStorage`.',
    '- Never modify `src/auth/` without explicit human redline review.',
    '- Always run `npm test` and `npm run lint` before merging.',
    '',
  ].join('\n'),
);

fs.writeFileSync(
  path.join(targetDir, 'src', 'server.js'),
  `import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateCredentials } from './auth/login.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, '..', 'public');
const port = Number(process.env.PORT || 4179);
const host = process.env.HOST || '127.0.0.1';

const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

export function createAppServer() {
  return http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://' + host + ':' + port);
    if (reqUrl.pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, service: 'sol-factory-e2e-webapp' }));
      return;
    }
    if (reqUrl.pathname === '/api/auth/check' && req.method === 'POST') {
      let body = '';
      req.on('data', (chunk) => { body += chunk; });
      req.on('end', () => {
        try {
          const parsed = JSON.parse(body || '{}');
          const result = validateCredentials(parsed.username, parsed.password);
          res.writeHead(result.ok ? 200 : 401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(result));
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: false, reason: 'invalid_json' }));
        }
      });
      return;
    }

    let filePath = path.join(publicDir, reqUrl.pathname === '/' ? 'index.html' : reqUrl.pathname);
    if (!filePath.startsWith(publicDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(publicDir, 'index.html');
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const server = createAppServer();
  server.listen(port, host, () => {
    console.log(\`E2E webapp listening at http://\${host}:\${port}\`);
  });
}
`,
);

fs.writeFileSync(
  path.join(targetDir, 'src', 'auth', 'login.js'),
  `/**
 * Authentication helper (redline-sensitive path: src/auth/login.js).
 */
export function validateCredentials(username, password) {
  if (!username || typeof username !== 'string') {
    return { ok: false, reason: 'missing_username' };
  }
  if (!password || typeof password !== 'string' || password.length < 6) {
    return { ok: false, reason: 'invalid_password' };
  }
  return { ok: true, user: username.trim() };
}
`,
);

fs.writeFileSync(
  path.join(targetDir, 'public', 'index.html'),
  `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Sol Factory E2E Draft Counter</title>
  <style>
    :root { color-scheme: dark; font-family: -apple-system, BlinkMacSystemFont, sans-serif; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0b0c0f; color: #f2f3f5; }
    .card { width: min(480px, 90vw); padding: 28px; border-radius: 16px; background: #14171f; border: 1px solid #262b38; box-shadow: 0 24px 60px rgba(0,0,0,0.45); }
    h1 { margin: 0 0 8px; font-size: 20px; }
    p { margin: 0 0 20px; color: #9ca3af; font-size: 13px; }
    textarea { width: 100%; box-sizing: border-box; min-height: 110px; border-radius: 10px; border: 1px solid #303746; background: #090b0e; color: #f2f3f5; padding: 12px; font-size: 14px; }
    .row { display: flex; align-items: center; justify-content: space-between; margin-top: 16px; gap: 12px; }
    button { border: 0; border-radius: 10px; padding: 10px 16px; font-weight: 600; cursor: pointer; background: #f97316; color: #111; }
    button.secondary { background: #262b38; color: #f2f3f5; }
    .badge { font-size: 12px; color: #22c55e; }
    .counter { font-variant-numeric: tabular-nums; font-size: 22px; font-weight: 700; }
  </style>
</head>
<body>
  <main class="card">
    <h1>Draft Notes &amp; Counter</h1>
    <p>Type a note and increment the counter, then reload to verify persistence.</p>
    <textarea id="draft-input" placeholder="Write a draft note..."></textarea>
    <div class="row">
      <div>
        <span style="font-size:12px;color:#9ca3af;">Count:</span>
        <span id="counter-value" class="counter">0</span>
      </div>
      <div style="display:flex;gap:8px;">
        <button id="increment-btn" type="button">+1</button>
        <button id="clear-btn" class="secondary" type="button">Clear</button>
      </div>
    </div>
    <p id="status" class="badge" style="margin-top:14px;margin-bottom:0;">Ready (draft bug: reload clears draft)</p>
  </main>
  <script src="/app.js"></script>
</body>
</html>
`,
);

// Deliberate reload-loses-draft bug!
fs.writeFileSync(
  path.join(targetDir, 'public', 'app.js'),
  `(() => {
  const input = document.getElementById('draft-input');
  const counterEl = document.getElementById('counter-value');
  const incBtn = document.getElementById('increment-btn');
  const clearBtn = document.getElementById('clear-btn');
  const statusEl = document.getElementById('status');

  // BUG: Draft and counter are held only in memory and lost on page reload!
  let count = 0;

  function render() {
    counterEl.textContent = String(count);
  }

  input.addEventListener('input', () => {
    statusEl.textContent = 'Unsaved draft (' + input.value.length + ' chars)';
  });

  incBtn.addEventListener('click', () => {
    count += 1;
    render();
    statusEl.textContent = 'Counter updated to ' + count + ' (not persisted)';
  });

  clearBtn.addEventListener('click', () => {
    input.value = '';
    count = 0;
    render();
    statusEl.textContent = 'Cleared';
  });

  render();
})();
`,
);

fs.writeFileSync(
  path.join(targetDir, 'scripts-lint.js'),
  `import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const targets = [
  'src/server.js',
  'src/auth/login.js',
  'public/app.js',
  'test/app.test.js',
];

let failed = false;
for (const rel of targets) {
  const full = path.resolve(rel);
  if (!fs.existsSync(full)) {
    console.error('MISSING:', rel);
    failed = true;
    continue;
  }
  const content = fs.readFileSync(full, 'utf8');
  if (content.includes('TODO_SYNTAX_ERROR')) {
    console.error('LINT_FAIL:', rel);
    failed = true;
    continue;
  }
  try {
    execFileSync(process.execPath, ['--check', full], { stdio: 'pipe' });
    console.log('LINT_OK:', rel);
  } catch (err) {
    console.error('SYNTAX_ERROR:', rel, err.stderr?.toString() || err.message);
    failed = true;
  }
}

if (failed) process.exit(1);
console.log('All lint checks passed.');
`,
);

fs.writeFileSync(
  path.join(targetDir, 'test', 'app.test.js'),
  `import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateCredentials } from '../src/auth/login.js';
import { createAppServer } from '../src/server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');

test('validateCredentials rejects short passwords', () => {
  assert.equal(validateCredentials('alice', '123').ok, false);
  assert.equal(validateCredentials('alice', 'secret123').ok, true);
});

test('health endpoint returns ok', async () => {
  const server = createAppServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  try {
    const res = await fetch(\`http://127.0.0.1:\${addr.port}/api/health\`);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.ok, true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('index.html contains draft input and counter elements', () => {
  const html = fs.readFileSync(path.join(rootDir, 'public', 'index.html'), 'utf8');
  assert.match(html, /id="draft-input"/);
  assert.match(html, /id="counter-value"/);
  assert.match(html, /id="increment-btn"/);
});
`,
);

git(targetDir, ['init', '-b', 'main']);
git(targetDir, ['config', 'user.email', 'e2e@sol-factory.local']);
git(targetDir, ['config', 'user.name', 'Sol E2E Fixture']);
git(targetDir, ['add', '-A']);
git(targetDir, ['commit', '-m', 'chore: initial draft counter webapp with reload bug']);

const headSha = git(targetDir, ['rev-parse', '--short', 'HEAD']);
console.log(JSON.stringify({ ok: true, dir: targetDir, branch: 'main', headSha }, null, 2));
