# Feature Verification Maps (`sol-factory` V4)

Each feature map defines preconditions, deterministic `control-cli` + `control-ui` verification steps, and objective assertions for Sol Software Factory V4:

1. `merge-train.md` — Pillar A: Isolated Merge Train sandbox, DAG topological ordering, semantic conflict vs `merge_intent_conflict` fork, 2-round repair budget & bad-card eviction, atomic landing with `<data_dir>/snapshots/<batchId>/`, rollback, and Rigorous Able-to-Fail Mermaid counterexample proof.
2. `memory-weave.md` — Pillar B: Isolated `<data_dir>/memory/memory.db` + markdown snapshots, `MAX_L0_GLOBAL = 12` cap, dual-source git-revert ghost-lesson filter, Blood hard-coded safety floor, 3-bucket routing (`auto_apply` / `require_approval` / `no_op`), and exact snapshot Undo.
3. `engine-scheduler.md` — Pillar C: Non-blocking `agy models` discovery, T1/T2/T3 capability tier pools, 4 horizontal task specialties + complementary Gatekeeper, read-only `cc-switch` (`~/.claude/settings.json`) tier guard & Night Shift fix, live auth probes, macOS `scutil --proxy` inheritance, and zero-pollution verifier skill drift classification.
