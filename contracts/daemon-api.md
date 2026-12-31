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
  - Includes real CLI discovery for `agy`, `codex`, `claude`, `zcode` (`binaryPath`, `version`, `available`, `authMode`, `complianceNote`).

### Dashboard / Factory Map
- `GET /v1/dashboard?repoId=<optional>` → `DashboardResponse`

### Repos
- `GET /v1/repos` → `Repo[]`
- `POST /v1/repos` (`CreateRepoRequest`) → `Repo`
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
- `GET /v1/cards/:id` → `CardDetailResponse` (card, artifacts, breaker report, diff patch, runs, audit events)
- `POST /v1/cards/:id/approve` (`{ explicitRedlineConfirm?: boolean }`) → `Card` (403/400 if `riskLevel === "high_redline"` without `explicitRedlineConfirm: true`)
- `POST /v1/cards/:id/reject` (`{ feedback: string }`) → `Card` (triggers rework & Rule Steward evaluation)
- `POST /v1/cards/:id/rollback` → `Card` (safe revert of `mergeSha`, preserves git history, never force-pushes)
- `POST /v1/factories/:id/approve-all` → `ApproveAllResponse` (`{ approvedIds: string[]; skippedRedlineIds: string[] }`)
- `POST /v1/approvals/approve-all` → `ApproveAllResponse` (`{ approvedIds: string[]; skippedRedlineIds: string[] }`)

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
- `GET /v1/morning-briefing` → `MorningBriefingResponse`
- `GET /v1/rules?repoId=<optional>&factoryId=<optional>` → `MemoryRule[]`
- `POST /v1/rules/evaluate` (`EvaluateRuleRequest`) → `MemoryRule`
- `POST /v1/rules/:id/approve` → `MemoryRule`
- `POST /v1/rules/:id/ignore` → `MemoryRule`
- `POST /v1/rules/:id/undo` → `MemoryRule`

### Settings & Runtime Secrets (In-Memory Only)
- `GET /v1/settings/redlines` → `RedlineConfig`
- `PUT /v1/settings/redlines` (`RedlineConfig`) → `RedlineConfig`
- `GET /v1/settings/routing` → `RoleRoutingConfig`
- `PUT /v1/settings/routing` (`RoleRoutingConfig`) → `RoleRoutingConfig`
- `POST /v1/settings/runtime-secrets` (`{ anthropicApiKey?: string | null; openaiApiKey?: string | null }`) → `{ ok: true; configuredKeys: string[] }` (NEVER persisted to disk, NEVER returned by GET)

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
- `computer.terminal_chunk` (`{ runId, dataBase64 }`)
- `computer.browser_frame` (`{ runId, jpegBase64, cursor: { x, y, label }, stepIndex, totalSteps }`)
- `computer.proof_ready` (`{ cardId, runId, beforeArtifactId?, afterArtifactId?, proofArtifactId?, durationMs?, breakerSummary? }`)
- `computer.lead_message` (`{ factoryId, role, text, ts }`)
- `approval.requested` (`{ cardId, factoryId, title, riskLevel, riskReasons }`)
- `approval.resolved` (`{ cardId, decision, actor, mergeSha? }`)
- `memory.rule_verdict` (`{ ruleId, verdict, targetFile, ruleText, reason }`)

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
- `set_tray_badge` (`{ working: number; needsYou: number; redlines: number }`) → `()`
- `send_native_notification` (`{ title: string; body: string; cardId?: string }`) → `()`
- `set_night_shift_power_guard` (`{ enabled: boolean }`) → `{ active: boolean }`
