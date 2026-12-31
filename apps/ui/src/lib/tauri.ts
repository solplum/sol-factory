import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type { DaemonConnection, LoadedTheme, ThemeSummary } from '@/types';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__);
}

function deriveWsUrl(baseUrl: string): string {
  const parsed = new URL(baseUrl);
  const proto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${parsed.host}/v1/ws`;
}

function normalizeConnection(raw: {
  baseUrl: string;
  wsUrl?: string;
  token: string;
  port?: number;
  pid?: number;
}): DaemonConnection {
  const cleanBase = raw.baseUrl.replace(/\/+$/, '');
  const parsed = new URL(cleanBase);
  const port = raw.port ?? (parsed.port ? Number(parsed.port) : parsed.protocol === 'https:' ? 443 : 80);
  return {
    baseUrl: cleanBase,
    wsUrl: raw.wsUrl ?? deriveWsUrl(cleanBase),
    token: raw.token,
    port,
    pid: raw.pid ?? 0,
  };
}

export function readBrowserPreviewConnection(): DaemonConnection | null {
  if (typeof window === 'undefined') return null;
  if (window.__SOL_FACTORY_CONN__?.baseUrl && window.__SOL_FACTORY_CONN__?.token) {
    return normalizeConnection(window.__SOL_FACTORY_CONN__);
  }
  const params = new URLSearchParams(window.location.search);
  const baseUrl = params.get('baseUrl');
  const token = params.get('token');
  if (baseUrl && token) {
    return normalizeConnection({ baseUrl, token });
  }
  return null;
}

export async function getDaemonConnection(): Promise<DaemonConnection> {
  if (isTauriRuntime()) {
    const conn = await invoke<DaemonConnection>('get_daemon_connection');
    return normalizeConnection(conn);
  }
  const preview = readBrowserPreviewConnection();
  if (preview) {
    return preview;
  }
  throw new Error(
    'Not running inside the Tauri desktop shell and no daemon connection was provided via window.__SOL_FACTORY_CONN__ or ?baseUrl=...&token=....',
  );
}

export async function listThemes(): Promise<ThemeSummary[]> {
  if (!isTauriRuntime()) {
    throw new Error('Theme discovery requires the Tauri native shell (~/.sol-factory/themes/).');
  }
  return invoke<ThemeSummary[]>('list_themes');
}

export async function getActiveTheme(): Promise<LoadedTheme> {
  if (!isTauriRuntime()) {
    throw new Error('Loading active theme requires the Tauri native shell.');
  }
  return invoke<LoadedTheme>('get_active_theme');
}

export async function setActiveTheme(id: string): Promise<LoadedTheme> {
  if (!isTauriRuntime()) {
    throw new Error('Applying themes requires the Tauri native shell.');
  }
  return invoke<LoadedTheme>('set_active_theme', { id });
}

export async function openThemesDir(): Promise<void> {
  if (!isTauriRuntime()) {
    throw new Error('Opening ~/.sol-factory/themes/ requires the Tauri native shell.');
  }
  await invoke<void>('open_themes_dir');
}

export async function keychainSetSecret(key: string, value: string): Promise<{ ok: boolean }> {
  if (!isTauriRuntime()) {
    throw new Error('macOS Keychain access requires the Tauri native shell.');
  }
  return invoke<{ ok: boolean }>('keychain_set_secret', { key, value });
}

export async function keychainHasSecret(key: string): Promise<boolean> {
  if (!isTauriRuntime()) return false;
  return invoke<boolean>('keychain_has_secret', { key });
}

export async function keychainDeleteSecret(key: string): Promise<{ ok: boolean }> {
  if (!isTauriRuntime()) {
    throw new Error('macOS Keychain access requires the Tauri native shell.');
  }
  return invoke<{ ok: boolean }>('keychain_delete_secret', { key });
}

export async function setTrayBadge(payload: {
  working: number;
  needsYou: number;
  redlines: number;
}): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>('set_tray_badge', payload);
}

export async function sendNativeNotification(payload: {
  title: string;
  body: string;
  cardId?: string;
}): Promise<void> {
  if (!isTauriRuntime()) return;
  await invoke<void>('send_native_notification', payload);
}

export async function setNightShiftPowerGuard(enabled: boolean): Promise<{ active: boolean }> {
  if (!isTauriRuntime()) {
    throw new Error('macOS caffeinate power guard requires the Tauri native shell.');
  }
  return invoke<{ active: boolean }>('set_night_shift_power_guard', { enabled });
}

export async function listenThemesUpdated(cb: (theme?: LoadedTheme) => void): Promise<UnlistenFn> {
  if (!isTauriRuntime()) {
    return () => undefined;
  }
  return listen<LoadedTheme>('themes-updated', (event) => cb(event.payload));
}

export async function listenTrayAction(
  cb: (action: 'open_factory_map' | 'morning_briefing' | 'toggle_night_shift') => void,
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) {
    return () => undefined;
  }
  return listen<string>('tray-action', (event) => {
    const a = event.payload;
    if (a === 'open_factory_map' || a === 'morning_briefing' || a === 'toggle_night_shift') {
      cb(a);
    }
  });
}

export async function listenDaemonRestarted(cb: (conn: DaemonConnection) => void): Promise<UnlistenFn> {
  if (!isTauriRuntime()) {
    return () => undefined;
  }
  return listen<DaemonConnection>('daemon-restarted', (event) => {
    if (event.payload?.baseUrl && event.payload?.token) {
      cb(normalizeConnection(event.payload));
    }
  });
}

export async function listenDaemonError(cb: (message: string) => void): Promise<UnlistenFn> {
  if (!isTauriRuntime()) {
    return () => undefined;
  }
  return listen<string>('daemon-error', (event) => {
    if (typeof event.payload === 'string') cb(event.payload);
  });
}
