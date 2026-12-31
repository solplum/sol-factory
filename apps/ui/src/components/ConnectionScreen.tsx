import { useState, type FormEvent } from 'react';
import { AlertTriangle, ChevronDown, ChevronRight, Globe, PlugZap, RefreshCw } from 'lucide-react';
import { useI18n } from '@/i18n/useI18n';
import { useFactoryStore } from '@/store/factoryStore';

export function ConnectionScreen() {
  const { locale, setLocale, t } = useI18n();
  const connecting = useFactoryStore((s) => s.connecting);
  const connectionError = useFactoryStore((s) => s.connectionError);
  const connect = useFactoryStore((s) => s.connect);

  const [overrideOpen, setOverrideOpen] = useState(false);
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

  const nextLocale = locale === 'zh-CN' ? 'en-US' : 'zh-CN';

  return (
    <div className="flex h-full w-full flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <div
        data-tauri-drag-region
        className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-sidebar)] pr-4 pl-[82px] text-[12px] font-medium text-[var(--text-secondary)]"
      >
        <span>Sol Software Factory</span>
        <button
          type="button"
          onClick={() => void setLocale(nextLocale)}
          className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--border-subtle)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent-primary)]/50 hover:text-[var(--text-primary)]"
          aria-label={t('common.switchLanguage')}
        >
          <Globe className="h-3 w-3 text-[var(--accent-primary)]" />
          <span>{nextLocale === 'zh-CN' ? t('common.languageZh') : t('common.languageEn')}</span>
        </button>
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
                <RefreshCw className="h-6 w-6 animate-spin text-[var(--accent-primary-fg)]" />
              </div>
              <h1 className="text-lg font-semibold tracking-tight">
                {t('conn.connectingTitle')}
              </h1>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                {t('conn.connectingDesc')}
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
                    {t('conn.unavailableTitle')}
                  </h1>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {t('conn.unavailableDescPrefix')}{' '}
                    <code className="rounded bg-[var(--bg-pill)] px-1 py-0.5 font-mono text-[11px]">
                      sol-factory-daemon
                    </code>{' '}
                    {t('conn.unavailableDescSuffix')}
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
                className="mb-5 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-[var(--accent-primary-fg)] transition-opacity hover:opacity-90"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              >
                <RefreshCw className="h-4 w-4" />
                {t('conn.retryHandshake')}
              </button>

              <div className="border-t border-[var(--border-subtle)] pt-4">
                <button
                  type="button"
                  onClick={() => setOverrideOpen((v) => !v)}
                  className="flex w-full items-center justify-between text-left text-[11px] font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <span className="flex items-center gap-1.5">
                    <PlugZap className="h-3.5 w-3.5" />
                    {t('conn.overrideHeading')}
                  </span>
                  {overrideOpen ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </button>

                {overrideOpen && (
                  <form onSubmit={handleManualConnect} className="mt-3 space-y-3">
                    <div className="space-y-2">
                      <label className="block text-[11px] text-[var(--text-secondary)]">
                        {t('conn.baseUrl')}
                        <input
                          type="url"
                          value={baseUrl}
                          onChange={(e) => setBaseUrl(e.target.value)}
                          placeholder={t('conn.baseUrlPlaceholder')}
                          className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                        />
                      </label>
                      <label className="block text-[11px] text-[var(--text-secondary)]">
                        {t('conn.bearerToken')}
                        <input
                          type="password"
                          value={token}
                          onChange={(e) => setToken(e.target.value)}
                          placeholder={t('conn.bearerTokenPlaceholder')}
                          className="mt-1 w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-surface-subtle)] px-3 py-2 font-mono text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent-primary)]"
                        />
                      </label>
                    </div>
                    <button
                      type="submit"
                      className="w-full rounded-lg border border-[var(--border-card)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)]/60"
                    >
                      {t('conn.connectLoopback')}
                    </button>
                  </form>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
