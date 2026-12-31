import { useState, type FormEvent } from 'react';
import { AlertTriangle, PlugZap, RefreshCw } from 'lucide-react';
import { useFactoryStore } from '@/store/factoryStore';

export function ConnectionScreen() {
  const connecting = useFactoryStore((s) => s.connecting);
  const connectionError = useFactoryStore((s) => s.connectionError);
  const connect = useFactoryStore((s) => s.connect);

  const [baseUrl, setBaseUrl] = useState('http://127.0.0.1:0');
  const [token, setToken] = useState('');

  const handleManualConnect = (e: FormEvent) => {
    e.preventDefault();
    if (!baseUrl.trim() || !token.trim()) return;
    const cleanBase = baseUrl.trim().replace(/\/+$/, '');
    const parsed = new URL(cleanBase);
    const proto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
    void connect({
      baseUrl: cleanBase,
      wsUrl: `${proto}//${parsed.host}/v1/ws`,
      token: token.trim(),
      port: Number(parsed.port || (parsed.protocol === 'https:' ? 443 : 80)),
      pid: 0,
    });
  };

  return (
    <div className="flex h-full w-full flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Keep drag region usable on macOS */}
      <div
        data-tauri-drag-region
        className="flex h-11 shrink-0 items-center border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] pl-[82px] text-[12px] font-medium text-[var(--text-secondary)]"
      >
        Sol Software Factory
      </div>

      <div className="flex flex-1 items-center justify-center p-8">
        <div className="forge-surface w-full max-w-lg rounded-2xl p-8">
          {connecting ? (
            <div className="flex flex-col items-center py-8 text-center">
              <div
                className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl"
                style={{
                  background: 'linear-gradient(135deg, var(--accent-primary) 0%, #EA580C 100%)',
                  boxShadow: '0 0 28px -4px var(--color-glow)',
                }}
              >
                <RefreshCw className="h-6 w-6 animate-spin text-[#0B0C0F]" />
              </div>
              <h1 className="text-lg font-semibold tracking-tight">
                Connecting to Blood Sidecar Daemon
              </h1>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                Performing loopback handshake and verifying live engine discovery…
              </p>
            </div>
          ) : (
            <>
              <div className="mb-5 flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-redline)]/15 text-[var(--color-redline)]">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="text-base font-semibold tracking-tight">
                    Daemon Connection Unavailable
                  </h1>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Sol Software Factory never renders fake or cached cards. Connect to a live{' '}
                    <code className="rounded bg-white/6 px-1 py-0.5 font-mono text-[11px]">
                      sol-factory-daemon
                    </code>{' '}
                    instance to continue.
                  </p>
                </div>
              </div>

              {connectionError && (
                <div className="mb-5 rounded-xl border border-[var(--color-redline)]/30 bg-[var(--color-redline)]/8 p-3 font-mono text-[11px] leading-relaxed text-[var(--color-redline)] break-words">
                  {connectionError}
                </div>
              )}

              <button
                type="button"
                onClick={() => void connect()}
                className="mb-6 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-[#0B0C0F] transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <RefreshCw className="h-4 w-4" />
                Retry Automatic Handshake
              </button>

              <form
                onSubmit={handleManualConnect}
                className="space-y-3 border-t border-[var(--border-subtle)] pt-5"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <PlugZap className="h-3.5 w-3.5" />
                  Loopback Preview Override
                </div>
                <div className="space-y-2">
                  <label className="block text-[11px] text-[var(--text-secondary)]">
                    Daemon Base URL
                    <input
                      type="url"
                      value={baseUrl}
                      onChange={(e) => setBaseUrl(e.target.value)}
                      placeholder="http://127.0.0.1:51234"
                      className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-terminal)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                    />
                  </label>
                  <label className="block text-[11px] text-[var(--text-secondary)]">
                    Bearer Token
                    <input
                      type="password"
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      placeholder="64-char hex token from stdin handshake"
                      className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-terminal)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)]/60"
                >
                  Connect to Loopback Daemon
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
