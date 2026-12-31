# Feature Map: Pillar C — Dynamic Engine Scheduler, `cc-switch`, Proxy & Verifier Drift

## Preconditions
- Isolated V4 daemon running on macOS with real `agy`, `codex`, `claude` binaries and read-only `~/.claude/` (`settings.json` via `cc-switch`).

## Interactive & CLI Drive Steps
1. **Non-Blocking Health & Async `agy models` Refresh**:
   - Time `GET /v1/health` and verify fast non-blocking response (`ok: true`, enriched `tierPools` and `proxy`) while `POST /v1/engines/refresh-models` refreshes and caches real `agy models` asynchronously in `model_discovery_cache`.
2. **Capability Tier Pools, Specialty Routing & Complementary Gatekeeper**:
   - Call `POST /v1/engines/resolve-route` across horizontal specialties (`ui_clean`, `long_horizon_debug`, `modeling_algo`, `mechanical_verify`) and `requireGatekeeper: true` (`authorEngine: "agy_headless"` vs `"codex"`), verifying real `--model` and `--effort` outputs and heterogeneous review selection.
   - Verify `cc-switch` tier mismatch guard prevents silent T1 Flagship routing to a T3/Flash model (`cc_switch_tier_mismatch` warning or `422` Fail-Fast when no T1 peer exists).
3. **Read-Only `cc-switch`, Live Auth Probes & macOS System Proxy**:
   - Verify `GET /v1/engines/discovery` reads `~/.claude/` (`settings.json`, `source: "cc_switch_third_party"`, `nightShiftAllowed: true` for third-party API endpoint) without modifying `settings.json` mtime/hash.
   - Call `POST /v1/engines/probe-auth` and verify live `agy usage`, `codex login status`, and `claude auth status` results.
   - Call `GET /v1/settings/proxy` and verify parity with `scutil --proxy`.
4. **Verifier Drift Classification & Zero-Pollution Scope**:
   - Call `POST /v1/repos/:id/verifier-skill/classify-drift` and verify deterministic `clean`, `doc_drift`, `harness_broken`, and `product_regression` classifications, plus `FactoryPrivate` vs `RepoInterop` behavior.
5. **Ego Browser `control-ui`**:
   - Open Settings -> Engines and verify ultra-restrained 3 tier cards (`T1` / `T2` / `T3`), `cc-switch` channel badge & auth probe status, macOS proxy mode card, and default-collapsed `Task Specialty Preferences` in `zh-CN` and `en-US` (dark & light).

## Runnable Invariant Check

```sh
test -f daemon-blood/crates/runners/discovery.blood
test -f daemon-blood/crates/runners/routing.blood
test -f src-tauri/src/cli_login.rs
if [ -n "${SOL_DAEMON_URL:-}" ] && [ -n "${SOL_DAEMON_TOKEN:-}" ]; then
  curl -sf -H "Authorization: Bearer ${SOL_DAEMON_TOKEN}" "${SOL_DAEMON_URL}/v1/engines/discovery" | grep -q '"engines":'
  curl -sf -H "Authorization: Bearer ${SOL_DAEMON_TOKEN}" "${SOL_DAEMON_URL}/v1/settings/tier-pools" | grep -q '"t1Flagship":'
fi
```
