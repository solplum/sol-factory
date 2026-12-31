---
name: verify-sol-factory
description: Deterministic runtime and UI verifier skill for Sol Software Factory V4 (Launch, Doctor, Drive via Ego Browser control-ui + PTY control-cli, Evidence, and evidence-preserving Cleanup).
---

# Verify Sol Software Factory V4 (`verify-sol-factory`)

End-to-end verification harness for Sol Software Factory V4 covering the Blood sidecar daemon (`src-tauri/binaries/sol-factory-daemon-aarch64-apple-darwin`), React 19 UI (`apps/ui/package.json`), and Tauri 2 native shell (`src-tauri/src/cli_login.rs`).

Hard safety invariants:
- NEVER mutate `~/.gemini/`, `~/.agents/`, `~/.claude/` (`settings.json`), or the live `~/.sol-factory/` database.
- Always copy `~/.sol-factory` into an isolated temp directory (`/tmp/sol-v4-e2e-<pid>`) and pass `--data-dir` + `--token-stdin`.
- Use `ego-browser` (`ego-browser skill` -> `ego-browser nodejs`) for all `control-ui` driving and screenshots.

## Launch

Start an isolated V4 sidecar daemon on an ephemeral loopback port (`--port 0`) with token piped via `--token-stdin`, and serve the compiled frontend bundle (`apps/ui/dist`) on an ephemeral local HTTP port:

```text
SOL_E2E_DIR="/tmp/sol-v4-e2e-$$"
cp -R "$HOME/.sol-factory" "$SOL_E2E_DIR"
SOL_TOKEN="$(openssl rand -hex 32)"

# 1. Boot isolated Blood V4 daemon with stdin token handshake (PTY / pipe control-cli)
printf '%s\n' "$SOL_TOKEN" | \
  /Users/sol/workspace/sol-factory/src-tauri/binaries/sol-factory-daemon-aarch64-apple-darwin \
    --host 127.0.0.1 --port 0 --data-dir "$SOL_E2E_DIR" --token-stdin \
    > "$SOL_E2E_DIR/daemon.ready.jsonl" 2> "$SOL_E2E_DIR/daemon.stderr.log" &
DAEMON_PID=$!

# Read single readiness JSON line: {"ready":true,"host":"127.0.0.1","port":<port>,"protocolVersion":"1.0","pid":<pid>}
SOL_PORT="$(python3 -c 'import json,sys,time; p=sys.argv[1];
for _ in range(50):
  txt=open(p).read().strip()
  if txt: print(json.loads(txt.splitlines()[0])["port"]); break
  time.sleep(0.1)' "$SOL_E2E_DIR/daemon.ready.jsonl")"
export SOL_DAEMON_URL="http://127.0.0.1:${SOL_PORT}"
export SOL_DAEMON_TOKEN="$SOL_TOKEN"

# 2. Serve built React 19 UI connected via ?baseUrl=...&token=...
python3 -m http.server 14280 --bind 127.0.0.1 --directory /Users/sol/workspace/sol-factory/apps/ui/dist \
  > "$SOL_E2E_DIR/ui.http.log" 2>&1 &
UI_PID=$!
export SOL_UI_URL="http://127.0.0.1:14280/?baseUrl=$(python3 -c 'import urllib.parse,os; print(urllib.parse.quote(os.environ["SOL_DAEMON_URL"], safe=""))')&token=${SOL_DAEMON_TOKEN}"
```

## Doctor

Verify binary presence, zero legacy model hardcodes in production sources (`contracts/types.ts`, `daemon-blood/crates/runners/routing.blood`), built UI assets, and live `/v1/health` + auth fail-closed (`401`) when `SOL_DAEMON_URL` is active:

```sh
test -x src-tauri/binaries/sol-factory-daemon-aarch64-apple-darwin
test -f apps/ui/dist/index.html
! git grep -n -E 'gemini-2\.5|gpt-5\.4|claude-sonnet-4|zcode-default' -- 'daemon-blood/' 'apps/ui/src/' 'src-tauri/src/' ':!*test*' ':!*__tests__*'
if [ -n "${SOL_DAEMON_URL:-}" ] && [ -n "${SOL_DAEMON_TOKEN:-}" ]; then
  test "$(curl -s -o /dev/null -w '%{http_code}' "${SOL_DAEMON_URL}/v1/health")" = "401"
  curl -sf -H "Authorization: Bearer ${SOL_DAEMON_TOKEN}" "${SOL_DAEMON_URL}/v1/health" | grep -q '"ok":true'
fi
```

## Drive

Execute both `control-cli` (PTY stdin handshake + authenticated `/v1/*` API & WebSocket flows) and `control-ui` (`ego-browser` visual inspection across `zh-CN` / `en-US` and `dark` / `light` themes) mapped in `features/merge-train.md`, `features/memory-weave.md`, `features/engine-scheduler.md`, and `features/ai-judge.md`.

### 1. `control-cli` (PTY Handshake & Three-Pillar Runtime Probe)

```sh
if [ -n "${SOL_DAEMON_URL:-}" ] && [ -n "${SOL_DAEMON_TOKEN:-}" ]; then
  curl -sf -H "Authorization: Bearer ${SOL_DAEMON_TOKEN}" "${SOL_DAEMON_URL}/v1/dashboard" | grep -q '"repos":'
  curl -sf -H "Authorization: Bearer ${SOL_DAEMON_TOKEN}" "${SOL_DAEMON_URL}/v1/engines/discovery" | grep -q '"tierPools":'
  curl -sf -H "Authorization: Bearer ${SOL_DAEMON_TOKEN}" "${SOL_DAEMON_URL}/v1/settings/proxy" | grep -q '"noProxy":'
  curl -sf -H "Authorization: Bearer ${SOL_DAEMON_TOKEN}" "${SOL_DAEMON_URL}/v1/morning-briefing?locale=zh-CN" | grep -q '"mergeTrainLandedBatches":'
fi
```

### 2. `control-ui` (Ego Browser Live UI Verification)

Run `ego-browser skill` first, then drive the live React 19 UI in a dedicated `TaskSpace` across all four core V4 surfaces (Factory Board, Rule Steward, Morning Briefing, Settings -> Engines) in both `zh-CN` and `en-US`, and both dark and light themes:

```js
// Run via: ego-browser nodejs <<'EOF' ... EOF
const task = await createTaskSpace("verify-sol-factory-v4");
const page = task.page("p1");
await page.goto(SOL_UI_URL);
await page.waitForSelector('[data-testid="sidebar-nav-briefing"], button', { timeout: 10000 });
console.log(await page.snapshot());
// Capture full-window evidence screenshots to EVIDENCE_DIR (never inside ephemeral SOL_E2E_DIR!)
await page.screenshot({ path: `${EVIDENCE_DIR}/v4-board-zh-dark.png` });
```

Assert in every view:
- Zero console errors, zero uncaught `pageerror` exceptions, and zero HTTP 5xx responses.
- Bilingual closure: zero unexpected English residue in `zh-CN` and zero CJK leakage in `en-US`.
- Readable WCAG contrast in both dark and light themes.

## Evidence

Record objective L4/L5 verification artifacts in a persistent artifact directory outside `/tmp/` (for example `/Users/sol/.gemini/antigravity/brain/<conversation-id>/`):
- Raw readiness JSON line from `--token-stdin` startup and `<50ms` non-blocking `GET /v1/health` timing.
- Raw JSON transcripts for Legacy DB migration, Pillar A Merge Train (`merge_intent_conflict`, eviction, `<data_dir>/snapshots/<batchId>/`, `ableToFailMermaid`), Pillar B Memory Weave (`auto_apply` / `require_approval` / `no_op`, git-revert ghost-lesson filter, safety floor, isolated `<data_dir>/memory/memory.db`, and Undo restoration), and Pillar C Engine Scheduler (`agy models` cache, `resolve-route`, `cc-switch` read-only tier guard, `probe-auth`, `scutil --proxy`, and `classify-drift`).
- Before/after SHA-256 & mtime proof that `~/.gemini/`, `~/.agents/`, `~/.claude/` (`settings.json`), and `~/.sol-factory/` remain 100% untouched.
- Full-window Ego Browser PNG screenshots across `zh-CN` / `en-US` and `dark` / `light` modes.
- Report every intent-breaking defect with exact reproduction command and raw output snippet.

## Cleanup

Evidence-preserving teardown — close the Ego Browser `TaskSpace`, terminate temporary daemon and HTTP server processes, and delete ONLY `/tmp/sol-v4-e2e-*` temp sandboxes while preserving all saved screenshots and proof logs in the persistent evidence directory:

```text
# 1. Close Ego Browser TaskSpace cleanly
ego-browser nodejs <<'EOF'
const spaces = await listTaskSpaces();
if (spaces.some((s) => s.name === "verify-sol-factory-v4")) {
  const task = await useTaskSpace("verify-sol-factory-v4");
  await task.finish({ keep: [] });
}
EOF

# 2. Terminate temporary daemon & static UI server processes (never touch persistent evidence dir!)
[ -n "${UI_PID:-}" ] && kill "$UI_PID" 2>/dev/null || true
[ -n "${DAEMON_PID:-}" ] && kill "$DAEMON_PID" 2>/dev/null || true
[ -n "${SOL_E2E_DIR:-}" ] && rm -rf "$SOL_E2E_DIR"
```
