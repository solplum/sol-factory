# Sol Software Factory

A personal multi-agent Software Factory macOS desktop workbench built with a decoupled hybrid architecture:

- **Blood `0.0.28` Sidecar Daemon (`daemon-blood/`)**: Standalone backend orchestration kernel implementing the 5-column state machine (`Planned → Building → Proving → Needs you → Merged`), `bsqlite` SQLite persistence, deterministic static redline diff scanning, `git worktree` isolation, Serialized Merge Queue with safe `git revert` rollback, formal `pkg/verify` model checking, dual independent auditors (`Visual Gatekeeper` & `Rule Steward`), `pkg/pty` interactive terminals, `ego-browser` + `ffmpeg` Before/After `proof.mp4` proving, HTTP `206 Partial Content` streaming, and RFC 6455 WebSocket events.
- **Tauri 2 Native macOS Shell (`src-tauri/`)**: Thin native host handling AppKit Vibrancy, `hiddenInset` window chrome, Menu Bar tray badge, macOS notifications, macOS Keychain secret storage (injected ephemerally into daemon memory), Night Shift `caffeinate -i` power guard, sidecar lifecycle supervision, and independent theme hot-reload (`~/.sol-factory/themes/`).
- **React 19 Frontend (`apps/ui/`)**: Cinema-grade UI strictly decoupled over the local loopback HTTP/WS contract ([contracts/daemon-api.md](contracts/daemon-api.md), [contracts/types.ts](contracts/types.ts)), featuring Factory Map, 5-column spring Kanban + 4-pane interactive `Computers` strip, synced Before/After `ApprovalCinema`, `MorningBriefing`, `+ New factory` 6-box compiler, `ComplianceSettings`, `ThemeStudioModal`, and `⌘K` Command Palette.
- **Standalone `/factory-theme` Skill (`skills/factory-theme/SKILL.md`)**: Independent theme generator skill targeting `~/.sol-factory/themes/` with JSONC validation, wallpaper containment, and WCAG AA contrast checking.

## Architecture & Safety Guarantees

1. **Formally Verified Redline Gate (`pkg/verify`)**:
   - `daemon-blood/crates/domain/redline_verify_tests.blood` exhaustively checks the concurrent state model (15,376 states, 53,560 edges, depth 14) proving that `HighRedline` cards can never enter `MergeQueue` or `Merged` via `AutoMergeAttempt` or `ApproveAll`.
   - Includes `verify.breaks` mutation tests verifying that removing either guard is caught as a violation.
2. **Compliant Official CLI/Protocol Adapters Only**:
   - Invokes only unmodified official CLIs/protocols: `agy` (`agy acp --stdio --process-per-session` / `agy -p --output-format stream-json`), `codex` (`codex exec --json` / `codex exec review`), `claude` (`claude -p --output-format stream-json --max-budget-usd`), and `zcode` (`zcode app-server` / `zcode -p`).
   - Zero OAuth token scraping, zero credential file reads, and zero desktop app hooking. `claude` enforces Keychain API-key injection and blocks unattended Night Shift on consumer subscriptions.
3. **Decoupled Loopback Boundary**:
   - Tauri spawns `sol-factory-daemon --host 127.0.0.1 --port 0 --data-dir ~/.sol-factory --token-stdin`, writes a 32-byte CSPRNG Bearer token over stdin, and closes stdin. All `/v1/*` routes fail closed (`401`) without a valid token.
4. **Independent Theme Directory**:
   - Reads and writes strictly `~/.sol-factory/themes/` (`obsidian-forge-dark` default and `daylight-studio-light` seeded on first launch). Never touches Antigravity configs.

## Repository Layout

```text
contracts/          # Shared HTTP/WS API contract and TypeScript types
daemon-blood/       # Blood 0.0.28 workspace (domain, db, git_ops, runners, prover, server, app)
helpers/ego-prover/ # ego-browser CDP screencast driver, breaker, ffmpeg composer
src-tauri/          # Tauri 2 macOS native shell, icons, sidecar supervisor, theme watcher
apps/ui/            # React 19 + TypeScript + Vite + Tailwind v4 + Framer Motion UI
skills/             # Standalone /factory-theme skill
tests/e2e/          # E2E web repo fixture, closed-loop verifier, hygiene scanner
docs/               # Bundled Blood v0.0.28 skill reference
```

## Prerequisites

- macOS 15+ (Apple Silicon), Xcode Command Line Tools
- [Blood](https://github.com/anomalyco/blood) `0.0.28` (`~/.blood/bin/blood`)
- Node.js 20+, `pnpm` 10+, Rust (`cargo`)
- `ffmpeg` and `ego-browser` (for Web Prover `proof.mp4` and Adversarial Breaker)
- Official CLIs as desired: `agy`, `codex`, `claude`, `zcode`, `gh`

## Verification & Build

```bash
# 1. Blood backend check, lint, unit tests, formal pkg/verify proof & build
export PATH="$HOME/.blood/bin:$PATH"
cd daemon-blood
blood check
blood lint
blood test --show-output
blood build app.main -o target/sol-factory-daemon
cd ..

# 2. Frontend typecheck, unit tests & build
pnpm install
pnpm --filter @sol-factory/ui typecheck
pnpm --filter @sol-factory/ui test
pnpm --filter @sol-factory/ui build

# 3. Stage sidecar & test/build Tauri 2 macOS app
cp daemon-blood/target/sol-factory-daemon src-tauri/binaries/sol-factory-daemon-aarch64-apple-darwin
chmod +x src-tauri/binaries/sol-factory-daemon-aarch64-apple-darwin
(cd src-tauri && cargo test)
pnpm tauri build --bundles app
```

The built app is placed at `src-tauri/target/release/bundle/macos/Sol Software Factory.app`.

## License

No license file is specified yet; add one before inviting external contributions.
