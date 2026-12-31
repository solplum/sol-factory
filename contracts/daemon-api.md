# Sol Software Factory — Daemon Boundary Contract (`v1.0`)

Strict loopback boundary between the standalone **Blood Sidecar Daemon** (`sol-factory-daemon`) and the **Tauri 2 Native Shell** / **React 19 Frontend**.

## 1. Sidecar Launch & Auth Handshake

Tauri spawns:
```bash
sol-factory-daemon --host 127.0.0.1 --port 0 --data-dir ~/.sol-factory --token-stdin
```

1. Tauri writes a 32-byte random hex token followed by `\n` to stdin and closes stdin. The token is **never** passed via CLI flags or logged.
2. Daemon binds `127.0.0.1:<ephemeral_port>` (`tls.Disabled`), initializes `~/.sol-factory/factory.db`, cleans up orphaned runs/worktrees from any prior crash, and emits ONE JSON readiness line on stdout:
   ```json
   {"ready":true,"host":"127.0.0.1","port":51234,"protocolVersion":"1.0","pid":12345}
   ```
3. All `/v1/*` HTTP endpoints require `Authorization: Bearer <token>`.
4. `GET /v1/artifacts/:artifactId/stream` and `GET /v1/ws` also accept `?token=<token>` because WKWebView `<video>` and `WebSocket` cannot set custom `Authorization` headers.
5. Unauthorized requests return `401 Unauthorized` (fail-closed).

## 2. REST Endpoints (`/v1/...`)

### Health & Compliance
- `GET /v1/health` → `HealthResponse`
  - Includes real CLI discovery for `agy`, `codex`, `claude`, `zcode` (`binaryPath`, `version`, `available`, `authMode`, `complianceNote`, optional language-agnostic `complianceCode`).

### Dashboard / Factory Map
- `GET /v1/dashboard?repoId=<optional>` → `DashboardResponse`
  - `throughputSeries` contains the real last 7 local calendar days (`date` and `label` as ISO `YYYY-MM-DD`, `[today-6 .. today]`).
  - `mergedThisMonth` counts non-reverted merged cards in the current local `YYYY-MM`.

### Projects & Repos
- `POST /v1/projects/inspect` (`ProjectInspectRequest`) → `ProjectInspectResponse`
  - Strictly read-only inspection (never modifies the directory or runs `git init`).
  - Detects `workspaceKind` (`git_repo | mixed_workspace | plain_dir`), root `.git` presence directly without parent traversal, nested Git sub-repos (depth ≤ 2), and suggested commands.
- `GET /v1/repos` → `Repo[]`
- `POST /v1/repos` (`CreateRepoRequest`) → `Repo` (supports optional `workspaceKind` and `extraDirs`)
- `PATCH /v1/repos/:id` (`Partial<CreateRepoRequest>`) → `Repo`
- `DELETE /v1/repos/:id` → `{ ok: true }`

### Factories
- `GET /v1/factories?repoId=<optional>` → `Factory[]`
- `POST /v1/factories` (`CreateFactoryRequest`) → `Factory`
- `GET /v1/factories/:id` → `FactoryDetailResponse` (includes `factory`, `cards`, `activeRuns`, `memoryRules`, `repo`)
- `PATCH /v1/factories/:id` (`Partial<Factory>`) → `Factory`
- `POST /v1/factories/compile` (`{ prompt: string; repoId: string }`) → `CompiledFactorySpec`
- `POST /v1/factories/:id/start` → `Factory`
- `POST /v1/factories/:id/pause` → `Factory`
- `POST /v1/factories/:id/resume` → `Factory`
- `POST /v1/factories/:id/lead-message` (`{ text: string }`) → `{ ok: true; message: LeadMessage }`

### Cards & Approval Gates
- `GET /v1/factories/:id/cards` → `Card[]`
- `POST /v1/factories/:id/cards` (`CreateCardRequest`) → `Card`
- `GET /v1/cards/:id` → `CardDetailResponse` (card, artifacts, breaker report, diff patch from worktree or APFS sandbox, runs, audit events)
- `POST /v1/cards/:id/sandbox` (and legacy alias `POST /v1/cards/:id/worktree`) → `Card`
  - Single Git repo (`workspaceKind === "git_repo"`): creates native `git worktree` isolation.
  - Non-Git / mixed workspace (`mixed_workspace` or `plain_dir`): creates macOS APFS CoW clone (`cp -c`) sandbox at `~/.sol-factory/sandboxes/<cardId>/` skipping build caches (`node_modules`, `target`, `dist`, `build`, `.next`, `.venv`, `__pycache__`, `.cache`, `.DS_Store`, etc.).
- `POST /v1/cards/:id/stage-external` (`{ targetPath: string; op: "create"|"modify"|"delete"; content?: string }`) → `Card`
  - Stages an external file change inside the sandbox without touching `targetPath`.
  - Tiered policy: non-sensitive new file creation stays `low` risk (listed in `card.externalChanges`); overwrite, delete, or sensitive path (`~/.ssh`, `~/.aws`, `~/.gnupg`, `~/.gemini`, `/etc`, `/private/etc`, `/System`, `/Library`, `~/Library`, `.env*`) escalates to `high_redline`.
- `POST /v1/cards/:id/scan-redlines` → `Card` (scans Git worktree or APFS sandbox, detects newly created `.git` / `git init` inside sandbox as `high_redline`, and classifies `externalChanges`)
- `POST /v1/cards/:id/approve` (`{ explicitRedlineConfirm?: boolean }`) → `Card` (403/400 if `riskLevel === "high_redline"` without `explicitRedlineConfirm: true`)
  - Routes changes by path ownership: nested Git sub-repos via real Git commit/fetch/merge (never overwriting `.git/`, optional push/PR, recorded in `subRepoCommits`); non-Git edits via baseline hash conflict check (`409 non_git_conflict`) + atomic write + snapshot at `~/.sol-factory/snapshots/<cardId>/`; staged external files via conflict check (`409 external_conflict`) + atomic write + snapshot.
- `POST /v1/cards/:id/reject` (`{ feedback: string }`) → `Card` (triggers rework & Rule Steward evaluation)
- `POST /v1/cards/:id/rollback` → `Card` (safe revert of `mergeSha`, reverts all `subRepoCommits` via `git revert`, and restores non-Git & external files from `snapshotPath`; preserves git history, never force-pushes)
- `POST /v1/factories/:id/approve-all` → `ApproveAllResponse` (`{ approvedIds: string[]; skippedRedlineIds: string[] }`)
- `POST /v1/approvals/approve-all` → `ApproveAllResponse` (`{ approvedIds: string[]; skippedRedlineIds: string[] }`)

### Error Envelope
- All non-2xx JSON errors follow `{ "error": "<code>", "message": "<detail>", "params": { ... } }` (language-agnostic `error` code; `params` optional).

### Outer Loop Intake
- `POST /v1/intake/quick-drop` (`{ repoId: string; factoryId?: string; text: string }`) → `{ cards: Card[] }`
- `POST /v1/intake/sync-github` (`{ repoId: string; factoryId?: string }`) → `{ syncedCount: number; cards: Card[] }`

### Runs & Computers Takeover
- `GET /v1/runs?factoryId=<optional>&activeOnly=<optional>` → `AgentRun[]`
- `GET /v1/runs/:runId/logs?offset=<n>&limit=<n>` → `{ chunks: LogChunk[]; nextOffset: number }`
- `POST /v1/runs/:runId/pty-input` (`{ data: string }`) → `{ ok: true }`
- `POST /v1/runs/:runId/pty-resize` (`{ rows: number; cols: number }`) → `{ ok: true }`
- `POST /v1/runs/:runId/browser-takeover` (`{ action: "pause"|"resume"|"click"|"type"|"scroll"; x?: number; y?: number; text?: string; dy?: number }`) → `{ ok: true }`
- `POST /v1/runs/:runId/cancel` → `{ ok: true }`

### Media / Proof Artifact Streaming (HTTP 206 Required)
- `GET /v1/artifacts/:artifactId/stream`
  - **MUST** emit `Accept-Ranges: bytes`, `Content-Type: video/mp4 | image/png | image/jpeg | text/plain | application/json`.
  - When `Range: bytes=<start>-<end>` is present, **MUST** return `206 Partial Content` with exact `Content-Range: bytes <start>-<end>/<total>` and `Content-Length`.

### Morning Briefing & Rule Steward
- `GET /v1/morning-briefing?locale=<zh-CN|en-US>` → `MorningBriefingResponse` (includes optional `humanSummary` per `autoMerged` entry)
- `GET /v1/rules?repoId=<optional>&factoryId=<optional>` → `MemoryRule[]`
- `POST /v1/rules/evaluate` (`EvaluateRuleRequest`) → `MemoryRule`
- `POST /v1/rules/:id/approve` → `MemoryRule`
- `POST /v1/rules/:id/ignore` → `MemoryRule`
- `POST /v1/rules/:id/undo` → `MemoryRule`
- `POST /v1/rules/:id/translate` → `MemoryRule` (real official CLI bilingual repair; fails fast `502 bilingual_translation_failed`)
- `DELETE /v1/rules/:id` → `{ ok: true; id: string }`
- `POST /v1/rules/purge-archived` → `{ ok: true; removedCount: number }`
- `POST /v1/memory/entries/:id/retire` → `MemoryEntryV4`
- `POST /v1/memory/entries/:id/translate` → `MemoryEntryV4` (real official CLI bilingual repair)
- Note: card `POST /v1/cards/:id/reject` accepts optional `extractRule?: boolean` (defaults to `false`; only extracts rules when opted in or on consecutive rework).

### v3 Human Clarity: Lead Chat, Organize Request, Card Thread & On-Demand Explain
All endpoints accept an optional `locale` (`zh-CN` | `en-US`, via query param on GET or JSON body field on POST) so daemon-generated plain-human prose matches the active UI language without mixed-language residue. Wire enums (`rigorTier`, `evidenceTier`, `kind`, `currentStage`) remain strictly language-agnostic.
- `GET /v1/factories/:id/chat?locale=<zh-CN|en-US>` → `LeadChatHistoryResponse` (`turns`, `protectedBoundaries`)
- `POST /v1/factories/:id/chat` (`LeadChatSendRequest`) → `LeadChatSendResponse`
  - Returns Lead's 1-sentence `in-your-own-words` restatement, 1–2 clickable clarifying questions when ambiguous, checkable `suggestedCards` when pasting ≥2 notes/bullets, silent-until-touched `touchedBoundaries`, and `readyToQueue`.
  - When `mode === "direct_queue"` (e.g. `⌘↵` shortcut on clear small tasks), directly creates the card with attached `leadRestatement` and returns it in `createdCards`.
- `POST /v1/factories/:id/sharpen` (`SharpenRequest`) → `SharpenResult`
  - Real official CLI "Organize Request": inspects real repo files and protected boundaries, returning a lean goal (`leadRestatement`), concise executable brief (`rewrittenPrompt`), and 2–3 verifiable `acceptanceCriteria`. Fails fast with `502 sharpen_llm_failed` on CLI failure (no hardcoded jargon dictionary or boilerplate fallback).
- `POST /v1/factories/:id/chat/queue` (`LeadChatQueueRequest`) → `LeadChatQueueResponse`
  - Creates one or more cards from a converged turn, sharpened rewrite, or selected multi-note drafts, persisting the silent `TaskContract` (`leadRestatement`, `acceptanceCriteria`, `protectedBoundaries`, `rigorTier`).
- `GET /v1/cards/:id/messages?locale=<zh-CN|en-US>` → `CardMessage[]`
- `POST /v1/cards/:id/messages` (`CardMessageSendRequest`) → `CardMessageSendResponse`
  - Persists per-card Q&A/steering messages in `card_messages` without bouncing the card back to building.
- `POST /v1/cards/:id/messages/to-rework` (`CardReworkFromThreadRequest`) → `CardReworkFromThreadResponse`
  - Converts a thread message/feedback into a rework transition (`columnState -> building`, `retryCount += 1`) and records the `rework_request` message.
- `POST /v1/cards/:id/explain` (`{ locale?: "zh-CN" | "en-US" }`) → `CardExplainResponse`
  - On-demand plain explanation: strictly 3 plain sentences (`howItWorked`, `whatChangedHere`, `whyRestIsSafe`) plus an optional `diagram` (`FlowDiagramSpec`, valid Mermaid `flowchart LR`/`TD`, ≤6 plain-language nodes) only when the change spans ≥3 distinct steps/modules/state transitions.
- Existing `GET /v1/cards/:id?locale=<zh-CN|en-US>`, `GET /v1/factories/:id?locale=<zh-CN|en-US>`, and `GET /v1/factories/:id/cards?locale=<zh-CN|en-US>` return backward-compatible optional fields (`humanSummary`, `leadRestatement`, `acceptanceCriteria`, `protectedBoundaries`, `rigorTier`, `blockedBy`, `currentStage`, `cardMessages`, `taskContract`).

### Settings & Runtime Secrets (In-Memory Only)
- `GET /v1/settings/redlines` → `RedlineConfig`
- `PUT /v1/settings/redlines` (`RedlineConfig`) → `RedlineConfig`
- `GET /v1/settings/routing` → `RoleRoutingConfig`
- `PUT /v1/settings/routing` (`RoleRoutingConfig`) → `RoleRoutingConfig`
- `POST /v1/settings/runtime-secrets` (`{ anthropicApiKey?: string | null; openaiApiKey?: string | null }`) → `{ ok: true; configuredKeys: string[] }` (NEVER persisted to disk, NEVER returned by GET)

## 2.5 V2 Intelligent Core Endpoints (Backward-Compatible Incremental Extensions)

### Engineering Discipline, Evidence Ladder & Verifier Skills
- `GET /v1/repos/:id/verifier-skill` → `VerifierSkillStatus` (read-only discovery of `<repo>/.agents/skills/verify-*/SKILL.md` and `features/`)
- `POST /v1/repos/:id/verifier-skill/bootstrap` (`{ appName?: string }`) → `VerifierSkillStatus` (generates `.agents/skills/verify-<slug>/SKILL.md` + `features/README.md` with Launch / Doctor / Drive / Evidence / Cleanup sections)
- `POST /v1/repos/:id/verifier-skill/audit` → `VerifierSkillStatus` (checks missing sections and feature map files)
- `POST /v1/cards/:id/repro-check` (`{ phase: "before" | "after" | "rollback_hypothesis"; command: string; exitCode?: number; outputSnippet?: string; hypothesisNote?: string }`) → `Card`
- `POST /v1/cards/:id/self-clean` (`{ deslopPassed: boolean; noCommentsPassed: boolean; summary?: string }`) → `Card`
- `POST /v1/cards/:id/evidence-report` (`{ oneSafetyFact: string; proofLevel: EvidenceLevel; confirmedDefects: ConfirmedDefect[]; filteredNitpickCount: number; architectSketch?: string; blastRadiusSummary?: string }`) → `Card`
  - Filters out any defect missing a non-empty `command`, non-empty `outputSnippet`, or `breaksIntent: true`, incrementing `filteredNitpickCount`.
- `GET /v1/factories/:id/night-shift/trail` → `{ predicate: NightShiftPredicate | null; rows: NightShiftTsvRow[] }`
- `PUT /v1/factories/:id/night-shift/predicate` (`NightShiftPredicate`) → `Factory`
- `POST /v1/factories/:id/night-shift/tsv` (`AppendNightShiftTsvRequest`) → `NightShiftTsvRow`

### Rule Steward V2 & Dual-Track Translation Cache
- `POST /v1/rules/:id/create-hardening-card` (`{ factoryId: string }`) → `{ rule: MemoryRule; card: Card }`
- `POST /v1/rules/:id/resolve-conflict` (`{ resolution: "keep_new" | "keep_existing" | "merge"; mergedCanonicalEn?: string; mergedDisplayZh?: string }`) → `MemoryRule`
- `POST /v1/repos/:id/rules/fat-audit` (`{ targetFile?: string }`) → `ProseFatAuditResponse`
- `POST /v1/repos/:id/rules/fat-trim` (`{ targetFile?: string; linesToRemove: string[] }`) → `{ ok: true; removedCount: number; targetFile: string }`
- `POST /v1/cards/:id/translate` (`{ force?: boolean }`) → `Card` (invokes configured official CLI to cache `titleZh` / `descriptionZh` in SQLite without modifying canonical `title` / `description`)
- Note: `AGENTS.md` writes ONLY `canonicalEn` (never `displayZh`). Security-weakening / force-push / bypass-redline rules are ALWAYS deterministically hard-rejected by Blood regardless of LLM output.

### Orthogonal Delivery Architecture (Protected Boundaries, Burden of Proof, Dependency Lock Gates, Decision Forks)
- `PUT /v1/repos/:id/protected-boundary` (`ProtectedBoundaryConfig`) → `Repo` (no company/personal labels)
- `POST /v1/cards/:id/check-compat` (`{ diffText?: string; changedFiles?: string[] }`) → `{ ok: boolean; violations: string[]; requiresDecisionFork: boolean; decisionCard?: DecisionForkCard }`
- `POST /v1/cards/:id/lock-upstream` → `{ card: Card; unlockedCardIds: string[] }` (marks upstream prototype/hypothesis card locked by user and auto-unlocks eligible downstream DAG cards)
- `POST /v1/cards/:id/sandbox` (and `/worktree`) returns `409 dependency_locked` with `{ blockingUpstreamIds }` when `card.dependencyLocked === true`.
- `POST /v1/factories/:id/validate-staging` (`{ title: string; description?: string; stagingMode: StagingMode; stagingEvidence?: StagingEvidence }`) → `{ allowed: boolean; code?: string; message?: string }`
  - `POST /v1/factories/:id/cards` enforces the same Burden of Proof check, returning `422 staging_burden_of_proof_failed` on lazy phasing or `409 dependency_cycle_detected` on DAG cycles.
- `GET /v1/factories/:id/decisions` → `DecisionForkCard[]`
- `POST /v1/factories/:id/decisions` (`CreateDecisionForkRequest`) → `DecisionForkCard`
- `POST /v1/decisions/:id/resolve` (`{ optionId: "option_a" | "option_b" }`) → `DecisionForkCard`

## 2.6 V4 Three-Pillar Extensions (Backward-Compatible)

### Pillar A: Merge Train, pstack 3-Tier Verification & Zero-Pollution Verifier Skills
- `POST /v1/factories/:id/merge-train/start` (`{ cardIds?: string[]; nightShift?: boolean; rigorOverride?: RigorTier }`) → `MergeTrainBatch`
  - Builds an isolated Merge Train sandbox (Git temporary worktree at `~/.sol-factory/merge-trains/<batchId>/` or APFS CoW copy for non-Git/mixed workspaces), DAG-orders cards, merges sequentially, runs pstack 3-tier verification (`fast` / `standard` / `rigorous`), attempts semantic conflict resolution, pauses true intent/redline conflicts with a `DecisionForkCard` (`kind: "merge_intent_conflict"`), runs up to 2 fresh-context repair rounds, and evicts irreparable cards (`evicted`) while re-verifying clean remaining cards.
- `GET /v1/factories/:id/merge-train` → `MergeTrainBatch[]`
- `GET /v1/merge-train/:batchId` → `MergeTrainBatch`
- `POST /v1/merge-train/:batchId/land` (`{ nightShift?: boolean; explicitRedlineConfirm?: boolean }`) → `MergeTrainBatch`
  - Atomically lands verified batch onto target branch / workspace and writes a rollback snapshot under `~/.sol-factory/snapshots/<batchId>/`. Night Shift rejects cards failing any of the 4 invariants (zero redline, zero protected boundary touch, zero intent conflict, full-green train verification).
- `POST /v1/merge-train/:batchId/rollback` → `MergeTrainBatch`
- `POST /v1/merge-train/:batchId/items/:itemId/resolve-conflict` (`{ optionId: "option_a" | "option_b"; resolutionNote?: string }`) → `MergeTrainBatch`
- `POST /v1/repos/:id/verifier-skill/export` → `VerifierSkillStatus` (exports factory-private `~/.sol-factory/projects/<repo-id>/verify-<slug>/` into `<repo>/.agents/skills/verify-<slug>/` on explicit request)
- `POST /v1/repos/:id/verifier-skill/classify-drift` (`{ failureOutput?: string; command?: string }`) → `VerifierDriftReport` (`clean | doc_drift | harness_broken | product_regression`)

### Pillar B: Cross-Project Memory Weaving Engine
- L0/L1 memory is strictly isolated under `~/.sol-factory/memory/` (`memory.db`, `l0-global.md`, `stacks/<tag>.md`). Never touches `~/.gemini/` or `~/.agents/`.
- `GET /v1/memory/entries?scope=<l0_global|l1_stack|l2_project>&stackTag=<optional>&repoId=<optional>` → `MemoryEntryV4[]`
- `POST /v1/memory/entries` (`{ scope: MemoryScope; stackTag?: string; repoId?: string; canonicalEn: string; displayZh: string }`) → `MemoryEntryV4` (enforces `L0 <= 12` hard cap, returning `422 l0_cap_reached` when full)
- `GET /v1/memory/weave-runs` → `WeaveRunReport[]`
- `POST /v1/memory/weave` (`{ trigger?: "manual" | "weekly_auto"; repoIds?: string[] }`) → `WeaveRunReport`
  - Dual-source verifies against card history & real `git log`/revert commits (ghost lessons filtered as `no_op`), applies Blood hard-coded safety floor, and routes items into `auto_apply` (snapshot-backed), `require_approval`, and silent `no_op`.
- `POST /v1/memory/weave-runs/:runId/undo` → `WeaveRunReport` (restores full pre-weave snapshot)
- `POST /v1/memory/weave-runs/:runId/items/:itemId/decide` (`{ approve: boolean; replaceEntryId?: string }`) → `WeaveRunReport`
- `GET /v1/memory/briefing-summary` → `MemoryWeaveBriefingSummary | null`
- `GET /v1/repos/:id/stack-fingerprint` → `{ repoId: string; stackFingerprint: string[]; verifierStorageScope: VerifierStorageScope }`

### Pillar C: Dynamic Engine Discovery, Tier Pools, Specialty Routing, `cc-switch`, Auth Probes & Proxy
- `GET /v1/engines/discovery` → `{ engines: EngineStatus[]; tierPools: TierPoolConfig; proxy: ProxyConfig; modelsCacheUpdatedAt: number | null; modelsRefreshing: boolean }`
- `POST /v1/engines/refresh-models` → `{ started: boolean; modelsCacheUpdatedAt: number | null; modelsRefreshing: boolean }` (non-blocking async refresh of `agy models`)
- `POST /v1/engines/probe-auth` → `{ engines: EngineStatus[] }` (live `agy usage`, `codex login status`, `claude auth status` probes)
- `GET /v1/settings/tier-pools` → `TierPoolConfig`
- `GET /v1/settings/specialty-routing` → `{ preferences: SpecialtyPreference[] }`
- `PUT /v1/settings/specialty-routing` (`{ preferences: SpecialtyPreference[] }`) → `{ preferences: SpecialtyPreference[] }`
- `PUT /v1/settings/claude-channel-tier` (`{ overrideTier: CapabilityTier | null }`) → `ClaudeChannelInfo`
- `GET /v1/settings/proxy` → `ProxyConfig`
- `PUT /v1/settings/proxy` (`{ mode: ProxyMode; manualHttpProxy?: string | null; manualHttpsProxy?: string | null; manualAllProxy?: string | null; noProxy?: string }`) → `ProxyConfig`
- `POST /v1/engines/resolve-route` (`ResolveRouteRequest`) → `ResolveRouteResponse` (Fail-Fast `422` when requested engine/model unavailable or `cc-switch` tier mismatch prevents T1 routing)

### Additional WS Event Types (V4)
- `merge_train.updated` (`MergeTrainBatch`)
- `memory.weave_completed` (`WeaveRunReport`)
- `engines.models_updated` (`{ modelsCacheUpdatedAt: number; tierPools: TierPoolConfig; engines: EngineStatus[] }`)

### Additional Tauri Native IPC Command (V4)
- `launch_cli_login` (`{ engine: "agy" | "codex" | "claude" }`) → `{ launched: boolean; command: string }` (opens Terminal.app with exact official login command)

## 2.7 AI Judge & Holdout Harness (Backward-Compatible)

Physical holdout isolation root: `~/.sol-factory/projects/<repo-id>/judges/<card-id>/` (never placed inside Builder worktrees or sandboxes).

- `GET  /v1/cards/:id/judge?locale=<zh-CN|en-US>` → `JudgeReport`
- `GET  /v1/cards/:id/judge/public-contract?locale=<zh-CN|en-US>` → `JudgeContract` (public contract only; never leaks holdout paths, scripts, or expected assertions)
- `POST /v1/cards/:id/judge/prepare` (`PrepareJudgeRequest`) → `JudgeReport`
  - Auto-classifies verifiability tier (`hard_oracle | floor_plus_taste | open_exploratory`), rejects `metric_hillclimb` on non-`hard_oracle` with `422 judge_fake_score_forbidden`, materializes isolated holdout scripts under `<data_dir>/projects/<repo-id>/judges/<card-id>/holdout/`, and runs Judge Able-to-Fail self-check (`422 judge_self_check_failed_fake_green` when a judge passes both baseline and fault-injected sandbox).
- `POST /v1/cards/:id/judge/self-check` → `JudgeReport` (re-runs Able-to-Fail probe against baseline/fault-injected sandbox)
- `POST /v1/cards/:id/judge/evaluate` (`EvaluateJudgeRequest`) → `JudgeEvaluateResponse`
  - Runs public check, engineering floor checks, physically isolated holdout check, optional metric scoring script, and anti-cheat audit (`hardcoded_special_case`, `test_weakened_or_skipped`, `mock_instead_of_real`, `judge_dir_touched`).
  - Redacts holdout paths and source lines from returned `redactedClues` (`redacted: true`).
  - In `metric_hillclimb` mode, keeps improved rounds as the new baseline and automatically rolls back regressing/failing/cheating rounds to `bestRef`.
  - Records hill-climb / Night Shift evaluation rounds into `night_shift_tsv` + `night_shift_tsv_judge_meta`.
- `POST /v1/cards/:id/judge/lock-direction` (`LockDirectionRequest`) → `LockDirectionResponse` (locks direction on `open_exploratory` card and unlocks eligible downstream DAG cards)

Additional hard gates:
- `POST /v1/cards/:id/sandbox` (and `/worktree`) returns `422 judge_self_check_failed_fake_green` if the card's Judge self-check failed as fake-green.
- `POST /v1/cards/:id/approve` and `POST /v1/merge-train/:batchId/land` enforce `403 judge_cheat_blocked`, `422 judge_self_check_failed_fake_green`, `409 direction_lock_required`, and under `nightShift: true` return `403 night_shift_verifiability_blocked` for `floor_plus_taste` / `open_exploratory` cards and `403 night_shift_judge_blocked` for unverified `hard_oracle` cards.

Additional WS event:
- `judge.updated` (`{ cardId, factoryId, report }`)

## 3. WebSocket Stream (`ws://127.0.0.1:<port>/v1/ws?token=<token>`)

Server → Client envelope:
```json
{ "seq": 1, "ts": 1798690000000, "type": "card.moved", "payload": {} }
```

Event types:
- `factory.metrics`
- `card.created`
- `card.moved`
- `card.updated`
- `card.message_created` (`{ cardId, message }`)
- `lead.chat_turn` (`{ factoryId, turn }`)
- `computer.terminal_chunk` (`{ runId, dataBase64 }`)
- `computer.browser_frame` (`{ runId, jpegBase64, cursor: { x, y, label }, stepIndex, totalSteps }`)
- `computer.proof_ready` (`{ cardId, runId, beforeArtifactId?, afterArtifactId?, proofArtifactId?, durationMs?, breakerSummary? }`)
- `computer.lead_message` (`{ factoryId, role, text, ts }`)
- `approval.requested` (`{ cardId, factoryId, title, riskLevel, riskReasons }`)
- `approval.resolved` (`{ cardId, decision, actor, mergeSha? }`)
- `memory.rule_verdict` (`{ ruleId, verdict, targetFile, ruleText, reason }`)
- `card.dependencies_unlocked` (`{ upstreamCardId, unlockedCardIds }`)
- `decision.created` (`DecisionForkCard`)
- `decision.resolved` (`DecisionForkCard`)
- `night_shift.tsv_appended` (`NightShiftTsvRow`)
- `card.translation_ready` (`{ cardId, titleZh, descriptionZh, translationStatus }`)

Client → Server messages:
- `{"type":"pty.input","runId":"...","data":"..."}`
- `{"type":"pty.resize","runId":"...","rows":24,"cols":80}`
- `{"type":"ping"}`

## 4. Tauri Native IPC Commands (macOS Shell Only)

- `get_daemon_connection` → `{ baseUrl: string; wsUrl: string; token: string; port: number; pid: number }`
- `list_themes` → `ThemeSummary[]` (strictly `~/.sol-factory/themes/`)
- `get_active_theme` → `LoadedTheme`
- `set_active_theme` (`{ id: string }`) → `LoadedTheme`
- `open_themes_dir` → `()`
- `keychain_set_secret` (`{ key: string; value: string }`) → `{ ok: true }`
- `keychain_has_secret` (`{ key: string }`) → `boolean`
- `keychain_delete_secret` (`{ key: string }`) → `{ ok: true }`
- `set_tray_badge` (`{ working: number; needsYou: number; redlines: number }`) → `()` (title stays empty/silent when `needsYou === 0 && redlines === 0`; tooltip always includes full working/needsYou/redlines counts)
- `get_tray_state` / `set_locale` → includes `sleepGuardActive: boolean`; tray menu item uses localized `防休眠 / Sleep Guard` wording reflecting current state
- `send_native_notification` (`{ title: string; body: string; cardId?: string; isRedline?: boolean; prevNeedsYou?: number; nextNeedsYou?: number }`) → `()` (suppressed when the main window is focused, or when not a redline and `prevNeedsYou > 0`)
- `set_night_shift_power_guard` (`{ enabled: boolean }`) → `{ active: boolean }` (updates tray `防休眠 / Sleep Guard` menu item state)
- `pick_directory` (`{ title?: string; defaultPath?: string }`) → `string | null` (macOS native `NSOpenPanel` folder picker)
