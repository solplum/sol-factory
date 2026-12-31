# Feature Map: Pillar B — Cross-Project Memory Weaving Engine

## Preconditions
- Isolated V4 daemon running against `--data-dir <temp_copy>` with `~/.gemini/` and `~/.agents/` baseline checksums recorded.
- At least two same-stack repositories registered (plus a Git repository containing a real `git revert` commit for ghost-lesson filtering).

## Interactive & CLI Drive Steps
1. **Isolated 3-Tier Scope & L0 Cap (`MAX_L0_GLOBAL = 12`)**:
   - Seed L0/L1/L2 memory entries via `POST /v1/memory/entries` (`l0_global`, `l1_stack`, `l2_project`).
   - Verify isolated files exist ONLY under `<data_dir>/memory/memory.db`, `<data_dir>/memory/l0-global.md`, and `<data_dir>/memory/stacks/<tag>.md` (and `<data_dir>/projects/<repo-id>/rules.md` for clean repos).
   - Verify attempting to exceed 12 active L0 entries returns `422 l0_cap_reached`.
2. **Dual-Source Ghost-Lesson Filter, Safety Floor & 3-Bucket Routing**:
   - Seed candidate rules covering: (a) cross-repo same-stack corroborated rule or synonym duplicate (`auto_apply`), (b) L0 global promotion / conflict / first-time private repo export (`require_approval`), (c) rule linked to a `git revert` commit (`no_op` -> `reject_reverted` with `revertedCommitEvidence`) and unsafe rule violating Blood safety floor (`no_op` -> `reject_safety_floor`).
   - Call `POST /v1/memory/weave` (`{"trigger":"manual"}`) and assert `autoApplyCount > 0`, `requireApprovalCount > 0`, `noOpCount > 0`, `filteredRevertedCount >= 1`, and non-empty `snapshotPath`.
3. **Zero Home-Directory Pollution & 1-Click Snapshot Undo**:
   - Verify `~/.gemini/` and `~/.agents/` mtimes and SHA-256 digests are 100% identical to pre-weave baseline.
   - Call `POST /v1/memory/weave-runs/:runId/undo` and verify `reverted: true` plus exact restoration of `<data_dir>/memory/memory.db` entries and markdown files.
4. **Ego Browser `control-ui`**:
   - Open Rule Steward view and verify scope pills (`Project` / `Tech Stack` / `Global Floor`), `L0 全球底线 N / 12` quota pill, `Weave Memory` button, 3-bucket summary bar, and 1-click `Undo` button; open Morning Briefing and verify 1-line Auto-Weave summary in `zh-CN` and `en-US` (dark & light).

## Runnable Invariant Check

```sh
test -f daemon-blood/crates/domain/memory_weave.blood
test -f daemon-blood/crates/db/v4_memory_store.blood
if [ -n "${SOL_DAEMON_URL:-}" ] && [ -n "${SOL_DAEMON_TOKEN:-}" ]; then
  curl -sf -H "Authorization: Bearer ${SOL_DAEMON_TOKEN}" "${SOL_DAEMON_URL}/v1/memory/entries?scope=l0_global" | grep -q '^\['
  curl -sf -H "Authorization: Bearer ${SOL_DAEMON_TOKEN}" "${SOL_DAEMON_URL}/v1/memory/weave-runs" | grep -q '^\['
fi
```
