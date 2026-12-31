import { enUS, type MessageKey } from './locales/en-US';
import { zhCN } from './locales/zh-CN';
import { LOCALE_STORAGE_KEY, type Locale, type MessageParams } from './types';

export type { Locale, MessageKey, MessageParams };
export { LOCALE_STORAGE_KEY, SUPPORTED_LOCALES } from './types';
export {
  formatThroughputDate,
  formatThroughputTick,
  localizeActivity,
  localizeAntiCheatStatus,
  localizeAntiCheatViolationKind,
  localizeAuditAction,
  localizeAuditActor,
  localizeAuditDetail,
  localizeBreakerCheck,
  localizeBreakerDetail,
  localizeCardMessageKind,
  localizeCodificationLevel,
  localizeCompiledSpecItem,
  localizeDecisionForkKind,
  localizeDecisionMeta,
  localizeDefectSeverity,
  localizeEffort,
  localizeEngineComplianceNote,
  localizeEngineLabel,
  localizeError,
  localizeEvidenceLevel,
  localizeEvidenceTier,
  localizeExternalOp,
  localizeFloorCheckLabel,
  localizeGatekeeperNotes,
  localizeGatekeeperStatus,
  localizeJudgeAction,
  localizeJudgeMode,
  localizeJudgeSelfCheckStatus,
  localizeJudgeVerdict,
  localizeProseFatCoveredBy,
  localizeProseFatReason,
  localizeReproStatus,
  localizeRigorTier,
  localizeRiskReason,
  localizeRole,
  localizeRuleConflictSummary,
  localizeRuleReason,
  localizeRuleSourceKind,
  localizeRunStatus,
  localizeSelfCleanGateStatus,
  localizeStageStep,
  localizeStagingMode,
  localizeThemeLabel,
  localizeVerifiabilityTier,
  localizeWeaveReason,
  localizeWorkspaceKind,
} from './semantic';

export const DICTIONARIES: Record<Locale, Record<MessageKey, string>> = {
  'en-US': enUS,
  'zh-CN': zhCN,
};

export function normalizeLocale(raw: string | null | undefined): Locale | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (trimmed === 'zh-CN' || trimmed.toLowerCase().startsWith('zh')) return 'zh-CN';
  if (trimmed === 'en-US' || trimmed.toLowerCase().startsWith('en')) return 'en-US';
  return null;
}

export function readUrlLocaleOverride(): Locale | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    return normalizeLocale(params.get('locale') ?? params.get('lang'));
  } catch {
    return null;
  }
}

export function detectInitialLocale(): Locale {
  const fromUrl = readUrlLocaleOverride();
  if (fromUrl) return fromUrl;

  if (typeof window !== 'undefined') {
    try {
      const stored = normalizeLocale(window.localStorage.getItem(LOCALE_STORAGE_KEY));
      if (stored) return stored;
    } catch {
      // Ignore storage access errors
    }
    const navLang = normalizeLocale(window.navigator?.language);
    if (navLang) return navLang;
  }

  return 'zh-CN';
}

let activeLocale: Locale = detectInitialLocale();

export function getActiveLocale(): Locale {
  return activeLocale;
}

export function setActiveLocaleRef(locale: Locale): void {
  activeLocale = locale;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
  }
}

export function persistLocaleLocal(locale: Locale): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage write errors
  }
}

export function translate(locale: Locale, key: MessageKey, params?: MessageParams): string {
  const template = DICTIONARIES[locale][key] ?? DICTIONARIES['en-US'][key] ?? key;
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_match, name: string) => {
    const val = params[name];
    return val === undefined ? `{${name}}` : String(val);
  });
}

export function tCurrent(key: MessageKey, params?: MessageParams): string {
  return translate(activeLocale, key, params);
}

// Wire-enum display helpers (protocol values remain language-agnostic)
export function localizeEnum(
  locale: Locale,
  prefix:
    | 'enum.column'
    | 'enum.risk'
    | 'enum.approval'
    | 'enum.verdict'
    | 'enum.ruleStatus'
    | 'enum.repoKind'
    | 'enum.preset'
    | 'enum.authMode'
    | 'enum.ws'
    | 'enum.themeMode'
    | 'enum.pane'
    | 'enum.role'
    | 'enum.artifact',
  value: string,
): string {
  const candidate = `${prefix}.${value}` as MessageKey;
  if (candidate in DICTIONARIES[locale]) {
    return DICTIONARIES[locale][candidate];
  }
  return value.replace(/_/g, ' ');
}

export function localizeColumn(locale: Locale, value: string): string {
  return localizeEnum(locale, 'enum.column', value);
}

export function localizeApprovalMode(locale: Locale, value: string): string {
  return localizeEnum(locale, 'enum.approval', value);
}

export function localizeVerdict(locale: Locale, value: string): string {
  return localizeEnum(locale, 'enum.verdict', value);
}

export function localizeRuleStatus(locale: Locale, value: string): string {
  return localizeEnum(locale, 'enum.ruleStatus', value);
}

export function localizeRepoKind(locale: Locale, value: string): string {
  return localizeEnum(locale, 'enum.repoKind', value);
}

export function localizePreset(locale: Locale, value: string): string {
  return localizeEnum(locale, 'enum.preset', value);
}

export function localizeAuthMode(locale: Locale, value: string): string {
  return localizeEnum(locale, 'enum.authMode', value);
}

export function localizePane(locale: Locale, value: string): string {
  return localizeEnum(locale, 'enum.pane', value);
}

export function localizeThemeMode(locale: Locale, value: string): string {
  return localizeEnum(locale, 'enum.themeMode', value);
}

export function localizeWsStatus(locale: Locale, value: string): string {
  return localizeEnum(locale, 'enum.ws', value);
}

export function localizeArtifactKind(locale: Locale, value: string): string {
  return localizeEnum(locale, 'enum.artifact', value);
}

export function localeDisplayLabel(locale: Locale): string {
  return locale === 'zh-CN' ? translate(locale, 'common.languageZh') : translate(locale, 'common.languageEn');
}
