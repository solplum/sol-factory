import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DICTIONARIES,
  LOCALE_STORAGE_KEY,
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
  localizeCodificationLevel,
  localizeCompiledSpecItem,
  localizeDecisionForkKind,
  localizeDefectSeverity,
  localizeEffort,
  localizeEngineComplianceNote,
  localizeEngineLabel,
  localizeError,
  localizeEvidenceLevel,
  localizeGatekeeperNotes,
  localizeGatekeeperStatus,
  localizeJudgeAction,
  localizeJudgeMode,
  localizeJudgeSelfCheckStatus,
  localizeJudgeVerdict,
  localizeReproStatus,
  localizeRigorTier,
  localizeRiskReason,
  localizeRole,
  localizeRuleReason,
  localizeRuleSourceKind,
  localizeSelfCleanGateStatus,
  localizeStagingMode,
  localizeThemeLabel,
  localizeVerifiabilityTier,
  readUrlLocaleOverride,
  setActiveLocaleRef,
  tCurrent,
  translate,
  type MessageKey,
} from '@/i18n';
import {
  localizeAuthProbeStatus,
  localizeCapabilityTier,
  localizeClaudeChannelSource,
  localizeMemoryScope,
  localizeMergeTrainBatchStatus,
  localizeMergeTrainItemStatus,
  localizeProxyMode,
  localizeTaskSpecialty,
  localizeVerifierDriftKind,
  localizeVerifierStorageScope,
  localizeWeaveActionKind,
} from '@/i18n/semantic';
import { ApiError } from '@/lib/api';
import { computeThroughputMultiplier, formatRelativeTime } from '@/lib/format';
import { useFactoryStore } from '@/store/factoryStore';

const SRC_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const ALLOWED_JSX_TEXT = new Set([
  'Sol Software Factory',
  '⌘K',
  'sol-factory-daemon',
  '~/.sol-factory/themes/',
  'AGENTS.md',
  '⇄',
]);

const ALLOWED_ATTR_LITERALS = new Set([
  'Sol Software Factory',
  'AGENTS.md',
  'sk-…',
]);

const UI_ATTR_NAMES = new Set(['placeholder', 'title', 'aria-label', 'alt']);

function extractPlaceholders(template: string): string[] {
  const matches = template.match(/\{(\w+)\}/g) ?? [];
  return [...new Set(matches)].sort();
}

function walkSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'i18n' || entry.name === '__tests__' || entry.name === 'test') continue;
      out.push(...walkSourceFiles(full));
      continue;
    }
    if (!/\.(ts|tsx)$/.test(entry.name)) continue;
    const rel = path.relative(SRC_ROOT, full).replace(/\\/g, '/');
    if (
      rel === 'types.ts' ||
      rel === 'lib/ws.ts' ||
      rel === 'lib/diff.ts' ||
      rel === 'lib/theme.ts'
    ) {
      continue;
    }
    out.push(full);
  }
  return out.sort();
}

function hasNaturalLanguageLetters(text: string): boolean {
  return /[A-Za-z\u4e00-\u9fff]{2,}/.test(text);
}

describe('i18n dictionaries', () => {
  it('has identical key sets, non-empty values, and matching placeholders for zh-CN and en-US', () => {
    const enKeys = Object.keys(DICTIONARIES['en-US']).sort() as MessageKey[];
    const zhKeys = Object.keys(DICTIONARIES['zh-CN']).sort() as MessageKey[];

    const missingInZh = enKeys.filter((k) => !(k in DICTIONARIES['zh-CN']));
    const orphanInZh = zhKeys.filter((k) => !(k in DICTIONARIES['en-US']));

    expect(missingInZh).toEqual([]);
    expect(orphanInZh).toEqual([]);
    expect(zhKeys).toEqual(enKeys);

    for (const key of enKeys) {
      const enVal = DICTIONARIES['en-US'][key];
      const zhVal = DICTIONARIES['zh-CN'][key];
      expect(enVal.trim().length, `empty en-US value for ${key}`).toBeGreaterThan(0);
      expect(zhVal.trim().length, `empty zh-CN value for ${key}`).toBeGreaterThan(0);
      expect(
        extractPlaceholders(zhVal),
        `placeholder mismatch for ${key}: en=${enVal} zh=${zhVal}`,
      ).toEqual(extractPlaceholders(enVal));
    }
  });

  it('interpolates parameters and formats relative times/throughput per locale', () => {
    expect(translate('en-US', 'map.waitForYes', { count: 3 })).toBe('3 wait for a yes');
    expect(translate('zh-CN', 'map.waitForYes', { count: 3 })).toBe('3 项待确认');

    expect(formatRelativeTime(Date.now() - 2_000, 'en-US')).toBe('just now');
    expect(formatRelativeTime(Date.now() - 2_000, 'zh-CN')).toBe('刚刚');
    expect(computeThroughputMultiplier([{ count: 2 }, { count: 4 }], 'en-US')).toBe('3.0/d');
    expect(computeThroughputMultiplier([{ count: 2 }, { count: 4 }], 'zh-CN')).toBe('3.0/天');
  });

  it('localizes semantic backend records, codes, and ISO throughput dates across both locales', () => {
    expect(localizeGatekeeperStatus('zh-CN', 'PASS')).toBe('通过');
    expect(localizeGatekeeperStatus('en-US', 'RISK')).toBe('Risk');
    expect(localizeEffort('zh-CN', 'xhigh')).toBe('超高');
    expect(localizeEffort('en-US', 'medium')).toBe('Medium');
    expect(localizeRole('zh-CN', 'Gatekeeper')).toBe('自动审核');
    expect(localizeRole('en-US', 'merge_queue')).toBe('Merge Queue');
    expect(localizeThemeLabel('zh-CN', 'obsidian-forge-dark', 'Obsidian Forge')).toBe('黑曜铸炉');
    expect(localizeThemeLabel('zh-CN', 'daylight-studio-light', 'Daylight Studio')).toBe('日光工作室');
    expect(localizeThemeLabel('zh-CN', 'custom-neon', 'Neon Mint')).toBe('Neon Mint');
    expect(localizeEngineLabel('zh-CN', 'agy_headless')).toBe('Antigravity CLI（无头模式）');
    expect(localizeEngineComplianceNote('zh-CN', 'claude', 'claude_consumer_blocked')).toContain('个人版');
    expect(localizeEngineComplianceNote('zh-CN', 'claude', 'claude_api_key_ready')).toContain('API Key');
    expect(localizeRiskReason('zh-CN', "path 'src/auth.ts' matches redline pattern 'auth'")).toContain('src/auth.ts');
    expect(localizeRiskReason('zh-CN', 'sandbox_git_init:nested/.git')).toContain('git init');
    expect(localizeRiskReason('zh-CN', 'external_sensitive_path:~/.ssh/config')).toContain('敏感路径');
    expect(localizeRiskReason('zh-CN', 'external_overwrite:/tmp/a.txt')).toContain('覆盖');
    expect(localizeRiskReason('zh-CN', 'external_delete:/tmp/b.txt')).toContain('删除');
    expect(localizeRiskReason('zh-CN', 'non_git_conflict:notes.md')).toContain('非 Git 文件冲突');
    expect(localizeRiskReason('zh-CN', 'external_conflict:/tmp/c.txt')).toContain('外部文件冲突');
    expect(
      localizeGatekeeperNotes(
        'zh-CN',
        "Independent Gatekeeper (claude): High-Redline detected (path 'billing.ts' matches redline pattern 'billing'). Explicit single-card human approval required.",
      ),
    ).toContain('自动审核');
    expect(localizeBreakerCheck('zh-CN', 'rapid_reload')).toBe('连续快速刷新稳定性');
    expect(
      localizeBreakerDetail('zh-CN', 'rapid_reload', 'Survived 2 rapid reloads cleanly (textLen=420)'),
    ).toContain('连续 2 次快速刷新');
    expect(
      localizeRuleReason(
        'zh-CN',
        'Low-risk reusable coding convention targeting repository guidance file; auto-applied with undo patch',
      ),
    ).toContain('低风险可复用编码规范');
    expect(localizeCompiledSpecItem('zh-CN', 'Hard ban on git push --force')).toContain('硬性禁止');
    expect(localizeActivity('zh-CN', 'Monitoring worktrees & proof queue')).toContain('正在监听');
    expect(localizeAuditAction('zh-CN', 'worktree_created')).toBe('已建隔离工作树');
    expect(localizeAuditAction('zh-CN', 'queued_from_chat')).toBe('对话建卡入队');
    expect(localizeAuditAction('en-US', 'queued_from_chat')).toBe('Queued from chat');
    expect(localizeAuditAction('zh-CN', 'rework_from_thread')).toBe('对话转打回返工');
    expect(localizeAuditAction('en-US', 'rework_from_thread')).toBe('Rework from thread');
    expect(localizeGatekeeperNotes('zh-CN', 'Rework requested from thread: keep button compact')).toBe(
      '由讨论意见转为返工：keep button compact',
    );
    expect(localizeGatekeeperNotes('en-US', '由讨论意见转为返工：keep button compact')).toBe(
      'Rework requested from thread: keep button compact',
    );
    expect(localizeAuditActor('zh-CN', 'human_bulk')).toBe('人工批量');
    expect(localizeAuditDetail('zh-CN', 'merged', 'Merged via serialized queue (abc1234)')).toContain('abc1234');
    expect(localizeAuditDetail('zh-CN', 'worktree_created', 'Created git worktree at /tmp/wt')).toBe('已创建隔离工作树：/tmp/wt');
    expect(localizeAuditDetail('zh-CN', 'sandbox_created', 'Created APFS CoW sandbox at /tmp/sbx')).toBe('已创建 APFS 隔离沙箱：/tmp/sbx');
    expect(localizeAuditDetail('zh-CN', 'external_staged', 'Staged external create for /tmp/out.txt')).toBe('已暂存外部文件新增：/tmp/out.txt');
    expect(localizeAuditDetail('zh-CN', 'merged', 'Applied APFS sandbox changes with path-ownership routing')).toContain('路径归属路由');
    expect(
      localizeAuditDetail('zh-CN', 'rollback', 'Reverted sub-repo web (def5678); Restored snapshot /tmp/snap'),
    ).toBe('已回滚子仓 web（def5678）；已恢复快照：/tmp/snap');
    expect(localizeError('zh-CN', new ApiError(403, '/v1/cards/c1/approve', 'msg', 'redline_confirmation_required'))).toContain('单卡显式确认');
    expect(localizeError('zh-CN', new ApiError(409, '/v1/cards/c1/sandbox', 'msg', 'dependency_locked'))).toContain('上游依赖');
    expect(localizeError('en-US', new ApiError(409, '/v1/factories/f1/cards', 'msg', 'dependency_cycle_detected'))).toContain('cycle');
    expect(localizeError('zh-CN', new ApiError(422, '/v1/factories/f1/cards', 'msg', 'staging_burden_of_proof_failed'))).toContain('分阶段说明');
    expect(localizeError('en-US', new ApiError(502, '/v1/rules/evaluate', 'msg', 'steward_llm_failed'))).toContain('fail-closed');

    // V2 enum semantic localizers
    expect(localizeRigorTier('zh-CN', 'rigorous')).toBe('严谨');
    expect(localizeRigorTier('en-US', 'fast')).toBe('Fast');
    expect(localizeEvidenceLevel('zh-CN', 'L4')).toContain('L4');
    expect(localizeEvidenceLevel('en-US', 'L5')).toContain('Formal');
    expect(localizeReproStatus('zh-CN', 'after_passed')).toContain('通过');
    expect(localizeSelfCleanGateStatus('zh-CN', 'passed')).toBe('已通过');
    expect(localizeRuleSourceKind('zh-CN', 'post_merge_rollback')).toContain('回滚');
    expect(localizeCodificationLevel('zh-CN', 'type_constraint')).toBe('类型约束');
    expect(localizeStagingMode('zh-CN', 'ship_complete')).toBe('一次完整交付');
    expect(localizeDecisionForkKind('zh-CN', 'boundary_breach')).toContain('契约');
    expect(localizeDecisionForkKind('zh-CN', 'merge_intent_conflict')).toBe('批量合并冲突');
    expect(localizeDecisionForkKind('en-US', 'merge_intent_conflict')).toBe('Batch Merge Conflict');
    expect(localizeDefectSeverity('zh-CN', 'critical')).toBe('严重');

    // V4 semantic localizers & error codes
    expect(localizeMergeTrainItemStatus('zh-CN', 'verified')).toBe('已通过批量验证');
    expect(localizeMergeTrainItemStatus('en-US', 'evicted')).toBe('Evicted');
    expect(localizeMergeTrainBatchStatus('zh-CN', 'landed')).toBe('已批量合并');
    expect(localizeVerifierStorageScope('zh-CN', 'factory_private')).toBe('仅本地保存');
    expect(localizeVerifierStorageScope('en-US', 'repo_interop')).toBe('Save in Repo');
    expect(localizeVerifierDriftKind('zh-CN', 'doc_drift')).toBe('文档已过时');
    expect(localizeMemoryScope('zh-CN', 'l0_global')).toBe('全局规则');
    expect(localizeMemoryScope('en-US', 'l1_stack')).toBe('By Stack');
    expect(localizeWeaveActionKind('zh-CN', 'promote_l0_global')).toBe('加入全局规则');
    expect(localizeCapabilityTier('zh-CN', 't1_flagship')).toBe('高配');
    expect(localizeCapabilityTier('en-US', 't3_fast')).toBe('Fast');
    expect(localizeTaskSpecialty('zh-CN', 'ui_clean')).toBe('界面与交互实现');
    expect(localizeAuthProbeStatus('zh-CN', 'unauthenticated')).toBe('未登录');
    expect(localizeClaudeChannelSource('zh-CN', 'cc_switch_third_party')).toContain('cc-switch');
    expect(localizeProxyMode('zh-CN', 'auto_system')).toBe('自动继承系统代理');
    expect(localizeError('zh-CN', new ApiError(422, '/v1/memory/entries', 'cap', 'l0_cap_reached'))).toContain('12');
    expect(localizeError('en-US', new ApiError(422, '/v1/engines/resolve-route', 'mismatch', 'channel_tier_mismatch'))).toContain('tier');
    expect(localizeError('zh-CN', new ApiError(422, '/v1/merge-train/b1/land', 'fail', 'night_shift_invariant_failed'))).toContain('安全条件');

    // AI Judge semantic localizers & error codes
    expect(localizeVerifiabilityTier('zh-CN', 'hard_oracle')).toBe('自动验收');
    expect(localizeVerifiabilityTier('en-US', 'floor_plus_taste')).toBe('Visual Review');
    expect(localizeVerifiabilityTier('zh-CN', 'open_exploratory')).toBe('探索方案');
    expect(localizeJudgeMode('zh-CN', 'metric_hillclimb')).toBe('指标优化');
    expect(localizeJudgeSelfCheckStatus('zh-CN', 'failed_fake_green')).toBe('无效测试已拦截');
    expect(localizeJudgeVerdict('zh-CN', 'cheat_blocked')).toBe('作弊拦截');
    expect(localizeJudgeVerdict('en-US', 'awaiting_taste_signoff')).toBe('Awaiting Taste Sign-Off');
    expect(localizeAntiCheatStatus('zh-CN', 'flagged')).toBe('发现作弊风险');
    expect(localizeAntiCheatViolationKind('zh-CN', 'hardcoded_special_case')).toBe('硬编码特判');
    expect(localizeJudgeAction('zh-CN', 'rollback_regressed')).toBe('跌分已回滚');
    expect(localizeError('zh-CN', new ApiError(422, '/v1/cards/c1/judge/prepare', 'fg', 'judge_self_check_failed_fake_green'))).toContain('测试有效性检查未通过');
    expect(localizeError('zh-CN', new ApiError(403, '/v1/merge-train/b1/land', 'ns', 'night_shift_verifiability_blocked'))).toContain('自动验收');
    expect(localizeError('en-US', new ApiError(422, '/v1/cards/c1/judge/prepare', 'fake', 'judge_fake_score_forbidden'))).toContain('forbidden');

    expect(formatThroughputDate('zh-CN', '2026-12-31')).toBe('12月31日');
    expect(formatThroughputDate('en-US', '2026-12-31')).toBe('Dec 31');
    expect(formatThroughputTick('zh-CN', '2026-12-31')).toBe('12/31');
    expect(formatThroughputTick('en-US', '2026-12-31')).toBe('Dec 31');
    expect(formatThroughputDate('zh-CN', 'Today')).toBe('今天');
  });
});

describe('live locale switching & persistence', () => {
  beforeEach(() => {
    window.localStorage.clear();
    setActiveLocaleRef('en-US');
  });

  it('switches locale immediately without reload and persists to localStorage', async () => {
    await useFactoryStore.getState().setLocale('zh-CN', { silent: true, skipNative: true });
    expect(useFactoryStore.getState().locale).toBe('zh-CN');
    expect(document.documentElement.lang).toBe('zh-CN');
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('zh-CN');
    expect(tCurrent('nav.map')).toBe('工厂地图');

    await useFactoryStore.getState().setLocale('en-US', { silent: true, skipNative: true });
    expect(useFactoryStore.getState().locale).toBe('en-US');
    expect(document.documentElement.lang).toBe('en-US');
    expect(window.localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en-US');
    expect(tCurrent('nav.map')).toBe('Factory Map');
  });

  it('reads both ?locale= and ?lang= URL query overrides', () => {
    const prevPath = window.location.pathname + window.location.search;
    try {
      window.history.replaceState({}, '', '/?baseUrl=http://127.0.0.1:51234&locale=en-US');
      expect(readUrlLocaleOverride()).toBe('en-US');
      window.history.replaceState({}, '', '/?locale=zh-CN');
      expect(readUrlLocaleOverride()).toBe('zh-CN');
      window.history.replaceState({}, '', '/?lang=en-US');
      expect(readUrlLocaleOverride()).toBe('en-US');
      window.history.replaceState({}, '', '/');
      expect(readUrlLocaleOverride()).toBeNull();
    } finally {
      window.history.replaceState({}, '', prevPath || '/');
    }
  });
});

describe('AST hardcoded UI copy guard', () => {
  it('contains no unlocalized JsxText, UI attributes, toasts, or native notifications in apps/ui/src', () => {
    const files = walkSourceFiles(SRC_ROOT);
    const violations: string[] = [];

    for (const file of files) {
      const rel = path.relative(SRC_ROOT, file).replace(/\\/g, '/');
      const code = fs.readFileSync(file, 'utf8');
      const kind = file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
      const sf = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, kind);

      const lineOf = (pos: number) => sf.getLineAndCharacterOfPosition(pos).line + 1;

      const visit = (node: ts.Node) => {
        if (ts.isJsxText(node)) {
          const text = node.getText(sf).replace(/\s+/g, ' ').trim();
          if (text && hasNaturalLanguageLetters(text) && !ALLOWED_JSX_TEXT.has(text)) {
            violations.push(`${rel}:${lineOf(node.pos)} JsxText "${text}"`);
          }
        }

        if (ts.isJsxAttribute(node)) {
          const attrName = node.name.getText(sf);
          if (UI_ATTR_NAMES.has(attrName) && node.initializer && ts.isStringLiteral(node.initializer)) {
            const val = node.initializer.text.trim();
            if (val && hasNaturalLanguageLetters(val) && !ALLOWED_ATTR_LITERALS.has(val)) {
              violations.push(`${rel}:${lineOf(node.pos)} JSX attr ${attrName}="${val}"`);
            }
          }
        }

        if (ts.isCallExpression(node)) {
          const calleeText = node.expression.getText(sf);
          const isToast = calleeText === 'pushToast' || calleeText.endsWith('.pushToast');
          const isNotif = calleeText === 'sendNativeNotification';
          if ((isToast || isNotif) && node.arguments.length > 0 && ts.isObjectLiteralExpression(node.arguments[0])) {
            const obj = node.arguments[0];
            for (const prop of obj.properties) {
              if (!ts.isPropertyAssignment(prop)) continue;
              const key = prop.name.getText(sf);
              if (
                (isToast && (key === 'title' || key === 'detail')) ||
                (isNotif && (key === 'title' || key === 'body'))
              ) {
                if (ts.isStringLiteral(prop.initializer) || ts.isNoSubstitutionTemplateLiteral(prop.initializer)) {
                  const val = prop.initializer.text.trim();
                  if (val && hasNaturalLanguageLetters(val)) {
                    violations.push(`${rel}:${lineOf(prop.pos)} ${calleeText} ${key}="${val}"`);
                  }
                }
              }
            }
          }
        }

        ts.forEachChild(node, visit);
      };

      visit(sf);
    }

    expect(violations).toEqual([]);
  });
});
