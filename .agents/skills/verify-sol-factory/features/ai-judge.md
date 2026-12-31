# AI Judge & Holdout Harness (`ai-judge`)

Deterministic verification map for Sol Software Factory's **AI Judge & Holdout Harness (质检员)**.

## Preconditions
- Isolated Blood sidecar running on loopback with `--data-dir <tmp_dir>` and `--token-stdin`.
- Never mutate `~/.gemini/`, `~/.agents/`, `~/.claude/settings.json`, or live `~/.sol-factory/`.
- Holdout artifacts live strictly under `<tmp_dir>/projects/<repo-id>/judges/<card-id>/holdout/`.

## `control-cli` Verification Steps
1. **Three-tier verifiability auto-classification & fake-score rejection**:
   - Create `hard_oracle`, `floor_plus_taste` (UI/visual/copywriting), and `open_exploratory` (unsettled direction) cards.
   - Verify `POST /v1/cards/:id/judge/prepare` with `mode: "metric_hillclimb"` on `floor_plus_taste` returns `422 judge_fake_score_forbidden`.
2. **Judge Able-to-Fail self-check rejection**:
   - Prepare a fake-green holdout script (`exit 0` on both baseline and fault injection).
   - Verify `POST /v1/cards/:id/judge/prepare` and `POST /v1/cards/:id/sandbox` both fail with `422 judge_self_check_failed_fake_green`.
3. **Hard oracle blind holdout & anti-cheat loop**:
   - Verify isolated `holdout.sh` does not exist inside Builder's worktree and `GET /v1/cards/:id/judge/public-contract` leaks zero holdout source or paths.
   - Submit a hardcoded cheat that passes public checks and fails holdout; verify `verdict: "cheat_blocked"`, `antiCheatStatus: "flagged"`, card bounced to `building`, and zero holdout source lines in returned `redactedClues`.
   - Submit the root-cause fix and verify round 2 returns `verdict: "pass"`, `antiCheatStatus: "clean"`, `readyForMergeTrain: true`.
4. **Night Shift hard block for non-`hard_oracle` tasks**:
   - Verify `floor_plus_taste` floor pass returns `verdict: "awaiting_taste_signoff"`, `score: null`, and `POST /v1/merge-train/:batchId/land` with `nightShift: true` returns `403 night_shift_verifiability_blocked`.
   - Verify `open_exploratory` forces `requiresUserLock: true`, Night Shift land returns `403 night_shift_verifiability_blocked`, and `POST /v1/cards/:id/judge/lock-direction` unlocks downstream DAG cards.
5. **Quantitative metric hill-climb & rollback**:
   - Verify baseline -> improved round (`keep_improved`) -> regressed round (`rollback_regressed` restoring exact prior file content & `bestRef`, preserving `bestScore`) -> target-reaching round (`pass_release`).
   - Verify `GET /v1/factories/:id/night-shift/trail` records `verifiabilityTier`, `judgeVerdict`, `judgeScore`, `judgeBestScore`, and `judgeAction`.

## `control-ui` Verification Steps (Ego Browser)
- Verify Board cards render compact Verifiability Tier pills and Judge verdict / best-score chips.
- Verify Card Detail renders `JudgeHealthPanel`:
  - Hill-climb SVG sparkline, round trajectory chips (`keep_improved` / `rollback_regressed`), historical best badge, anti-cheat status badge.
  - `floor_plus_taste` floor checklist with honest non-scoring notice and `Night Shift Blocked` badge.
  - `cheat_blocked` anti-cheat alert and `Redacted · Holdout Source Hidden` clues.
  - Morning Briefing Night Shift trail displays Judge metadata chips.
- Assert zero console errors, zero uncaught `pageerror`, zero HTTP 5xx, and full bilingual closure in both `zh-CN` / `en-US` and dark / light themes.
