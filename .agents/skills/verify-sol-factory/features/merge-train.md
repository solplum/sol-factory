# Feature Map: Pillar A — Merge Train & pstack 3-Tier Verification

## Preconditions
- Isolated V4 daemon running against a temporary `--data-dir` copy.
- Isolated temporary Git repository registered via `POST /v1/repos` with real `testCommand` and `lintCommand`, plus a factory created via `POST /v1/factories`.

## Interactive & CLI Drive Steps
1. **DAG Ordering & Sandbox Isolation**:
   - Create upstream and downstream cards (`dependsOnCardIds`), attach Git worktrees via `POST /v1/cards/:id/sandbox`, commit distinct changes on each card branch, and move to `needs_you`.
   - Call `POST /v1/factories/:id/merge-train/start` and verify `orderIndex` respects the DAG while the main repository working tree (`git status --porcelain` and `HEAD` SHA) remains untouched during verification.
2. **Intent Conflict Fork (`merge_intent_conflict`)**:
   - Submit two cards with contradicting edits or protected-boundary overlap.
   - Verify `POST /v1/factories/:id/merge-train/start` pauses the conflicting item (`status: "conflict_paused"`), sets batch `status: "paused_conflict"`, emits a 2-option `DecisionForkCard` (`kind: "merge_intent_conflict"`), and deletes zero code.
   - Resolve via `POST /v1/merge-train/:batchId/items/:itemId/resolve-conflict` (`option_a` or `option_b`).
3. **Merge Train Eviction & Atomic Landing Snapshot**:
   - Include one clean card and one broken card whose test fails across `MAX_REPAIR_ROUNDS = 2` fresh-context repair rounds.
   - Verify bad card is marked `status: "evicted"` (`repairRoundsUsed: 2`), train sandbox is rebuilt cleanly with remaining verified cards (`status: "partial_evicted"`), and `POST /v1/merge-train/:batchId/land` lands ONLY the clean card while writing `<data_dir>/snapshots/<batchId>/batch-snapshot.json`.
4. **Rigorous Able-to-Fail Mutation Counterexample**:
   - Run `POST /v1/factories/:id/merge-train/start` with `{"rigorOverride":"rigorous"}` on a card with a real failing-on-mutation test command.
   - Verify `ableToFailProofs[0].caughtFailure === true`, `exitCode !== 0`, and valid `flowchart LR` Mermaid diagram persisted to `card.ableToFailMermaid`.
5. **Ego Browser `control-ui`**:
   - Open Factory Board (`Needs You` column) and verify `Run Merge Train` / `Land Verified Train (N)` controls and per-card Merge Train batch/evicted badges in `zh-CN` and `en-US` (dark & light).

## Runnable Invariant Check

```sh
test -f daemon-blood/crates/git_ops/merge_train.blood
test -f daemon-blood/crates/prover/pstack_verifier.blood
if [ -n "${SOL_DAEMON_URL:-}" ] && [ -n "${SOL_DAEMON_TOKEN:-}" ]; then
  curl -sf -H "Authorization: Bearer ${SOL_DAEMON_TOKEN}" "${SOL_DAEMON_URL}/v1/morning-briefing?locale=en-US" | grep -q '"mergeTrainLandedBatches":'
fi
```
