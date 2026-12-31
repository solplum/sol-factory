import { ApiError } from '@/lib/api';
import type {
  AntiCheatStatus,
  AntiCheatViolationKind,
  AuthProbeStatus,
  CapabilityTier,
  ClaudeChannelSource,
  CodificationLevel,
  DecisionForkKind,
  EngineId,
  EngineStatus,
  EvidenceLevel,
  JudgeMode,
  JudgeOutcomeAction,
  JudgeSelfCheckStatus,
  JudgeVerdict,
  MemoryScope,
  MergeTrainBatchStatus,
  MergeTrainItemStatus,
  ProxyMode,
  ReproStatus,
  RuleSourceKind,
  SelfCleanGateStatus,
  StagingMode,
  TaskSpecialty,
  VerifiabilityTier,
  VerifierDriftKind,
  VerifierStorageScope,
  WeaveActionKind,
} from '@/types';
import type { Locale } from './types';

export function localizeRigorTier(locale: Locale, tier: string | null | undefined): string {
  const key = (tier ?? 'auto').trim().toLowerCase();
  const zh: Record<string, string> = {
    auto: '自动',
    light: '快速',
    fast: '快速',
    standard: '标准',
    strict: '严谨',
    rigorous: '严谨',
  };
  const en: Record<string, string> = {
    auto: 'Auto',
    light: 'Fast',
    fast: 'Fast',
    standard: 'Standard',
    strict: 'Rigorous',
    rigorous: 'Rigorous',
  };
  return (locale === 'zh-CN' ? zh : en)[key] ?? (tier ? tier : locale === 'zh-CN' ? '自动' : 'Auto');
}

export function localizeEvidenceLevel(locale: Locale, level: EvidenceLevel | string | null | undefined): string {
  if (!level) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    L1: 'L1 · 编译与类型',
    L2: 'L2 · 单元测试',
    L3: 'L3 · 集成与接口',
    L4: 'L4 · 真实界面端到端',
    L5: 'L5 · 形式化验证',
  };
  const mapEn: Record<string, string> = {
    L1: 'L1 · Compile & Types',
    L2: 'L2 · Unit Tests',
    L3: 'L3 · Integration & API',
    L4: 'L4 · Live UI E2E',
    L5: 'L5 · Formal Proof',
  };
  return (zh ? mapZh : mapEn)[level] ?? level;
}

export function localizeReproStatus(locale: Locale, status: ReproStatus | string | null | undefined): string {
  if (!status) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    not_required: '无需复现',
    pending_before: '待改前复现',
    before_failed: '改前已复现故障',
    after_passed: '改后复现已通过',
    hypothesis_rolled_back: '假设已证伪回滚',
  };
  const mapEn: Record<string, string> = {
    not_required: 'Not Required',
    pending_before: 'Pending Before Repro',
    before_failed: 'Before Repro Confirmed',
    after_passed: 'After Fix Passed',
    hypothesis_rolled_back: 'Hypothesis Rolled Back',
  };
  return (zh ? mapZh : mapEn)[status] ?? status;
}

export function localizeSelfCleanGateStatus(
  locale: Locale,
  status: SelfCleanGateStatus | string | null | undefined,
): string {
  if (!status) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    pending: '待检查',
    passed: '已通过',
    failed: '未通过',
    skipped: '已跳过',
  };
  const mapEn: Record<string, string> = {
    pending: 'Pending',
    passed: 'Passed',
    failed: 'Failed',
    skipped: 'Skipped',
  };
  return (zh ? mapZh : mapEn)[status] ?? status;
}

export function localizeRuleSourceKind(
  locale: Locale,
  kind: RuleSourceKind | string | null | undefined,
): string {
  if (!kind) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    human_reject: '人工打回',
    post_merge_rollback: '合并后回滚',
    repeated_breaker_fail: '破壁反复失败',
    consecutive_rework: '连续返工',
    manual: '手动录入',
  };
  const mapEn: Record<string, string> = {
    human_reject: 'Human Reject',
    post_merge_rollback: 'Post-Merge Rollback',
    repeated_breaker_fail: 'Repeated Breaker Fail',
    consecutive_rework: 'Consecutive Rework',
    manual: 'Manual',
  };
  return (zh ? mapZh : mapEn)[kind] ?? kind;
}

export function localizeCodificationLevel(
  locale: Locale,
  level: CodificationLevel | string | null | undefined,
): string {
  if (!level) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    type_constraint: '类型约束',
    lint_rule: '静态规则',
    unit_test: '单元测试',
    redline_pattern: '红线模式',
    prose_agents_md: 'AGENTS.md 约定',
  };
  const mapEn: Record<string, string> = {
    type_constraint: 'Type Constraint',
    lint_rule: 'Lint Rule',
    unit_test: 'Unit Test',
    redline_pattern: 'Redline Pattern',
    prose_agents_md: 'AGENTS.md Prose',
  };
  return (zh ? mapZh : mapEn)[level] ?? level;
}

export function localizeStagingMode(
  locale: Locale,
  mode: StagingMode | string | null | undefined,
): string {
  if (!mode) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    ship_complete: '一次完整交付',
    unvalidated_hypothesis: '未验证高沉没成本假设',
    external_hard_blocker: '外部硬阻塞分期',
  };
  const mapEn: Record<string, string> = {
    ship_complete: 'Ship Complete',
    unvalidated_hypothesis: 'Unvalidated Hypothesis',
    external_hard_blocker: 'External Hard Blocker',
  };
  return (zh ? mapZh : mapEn)[mode] ?? mode;
}

export function localizeDecisionForkKind(
  locale: Locale,
  kind: DecisionForkKind | string | null | undefined,
): string {
  if (!kind) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    boundary_breach: '受保护契约边界冲突',
    unvalidated_sunk_cost_hypothesis: '未验证高沉没成本假设',
    merge_intent_conflict: '合流意图冲突',
  };
  const mapEn: Record<string, string> = {
    boundary_breach: 'Protected Boundary Breach',
    unvalidated_sunk_cost_hypothesis: 'Unvalidated Sunk-Cost Hypothesis',
    merge_intent_conflict: 'Merge Intent Conflict',
  };
  return (zh ? mapZh : mapEn)[kind] ?? kind;
}

export function localizeDefectSeverity(
  locale: Locale,
  severity: 'critical' | 'high' | 'medium' | string | null | undefined,
): string {
  if (!severity) return '';
  const zh = locale === 'zh-CN';
  if (severity === 'critical') return zh ? '严重' : 'Critical';
  if (severity === 'high') return zh ? '高危' : 'High';
  if (severity === 'medium') return zh ? '中危' : 'Medium';
  return severity;
}

const SHORT_MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function localizeGatekeeperStatus(locale: Locale, status: string | null | undefined): string {
  if (!status) return '';
  const upper = status.trim().toUpperCase();
  if (upper === 'PASS') return locale === 'zh-CN' ? '通过' : 'Pass';
  if (upper === 'RISK') return locale === 'zh-CN' ? '风险' : 'Risk';
  if (upper === 'FAIL') return locale === 'zh-CN' ? '失败' : 'Fail';
  return status;
}

export function localizeEffort(locale: Locale, effort: string | null | undefined): string {
  if (!effort) return '';
  const key = effort.trim().toLowerCase();
  if (key === 'low') return locale === 'zh-CN' ? '低' : 'Low';
  if (key === 'medium') return locale === 'zh-CN' ? '中' : 'Medium';
  if (key === 'high') return locale === 'zh-CN' ? '高' : 'High';
  if (key === 'xhigh') return locale === 'zh-CN' ? '超高' : 'Extra High';
  return effort;
}

export function localizeRole(locale: Locale, role: string | null | undefined): string {
  if (!role) return '';
  const key = role.trim().toLowerCase();
  const zh: Record<string, string> = {
    lead: '负责人',
    builder: '构建者',
    prover: '验货员',
    gatekeeper: '审片员',
    breaker: '破壁测试',
    steward: '规则审计员',
    user: '你',
    human: '人工',
    human_bulk: '人工批量',
    daemon: '守护进程',
    system: '系统',
    rule_steward: '规则审计员',
    merge_queue: '合并队列',
  };
  const en: Record<string, string> = {
    lead: 'Lead',
    builder: 'Builder',
    prover: 'Prover',
    gatekeeper: 'Gatekeeper',
    breaker: 'Breaker',
    steward: 'Rule Steward',
    user: 'You',
    human: 'Human',
    human_bulk: 'Human (Bulk)',
    daemon: 'Daemon',
    system: 'System',
    rule_steward: 'Rule Steward',
    merge_queue: 'Merge Queue',
  };
  const map = locale === 'zh-CN' ? zh : en;
  return map[key] ?? role;
}

export function localizeThemeLabel(locale: Locale, id: string, rawLabel: string): string {
  if (id === 'obsidian-forge-dark') return locale === 'zh-CN' ? '黑曜铸炉' : 'Obsidian Forge';
  if (id === 'daylight-studio-light') return locale === 'zh-CN' ? '日光工作室' : 'Daylight Studio';
  return rawLabel;
}

export function localizeWorkspaceKind(locale: Locale, kind: string | null | undefined): string {
  if (kind === 'mixed_workspace') return locale === 'zh-CN' ? '混合工作区' : 'Mixed Workspace';
  if (kind === 'plain_dir') return locale === 'zh-CN' ? '普通目录' : 'Plain Directory';
  return locale === 'zh-CN' ? 'Git 仓库' : 'Git Repo';
}

export function localizeExternalOp(locale: Locale, op: string): string {
  if (op === 'create') return locale === 'zh-CN' ? '新增' : 'Create';
  if (op === 'modify') return locale === 'zh-CN' ? '覆盖' : 'Overwrite';
  if (op === 'delete') return locale === 'zh-CN' ? '删除' : 'Delete';
  return op;
}

export function localizeRunStatus(locale: Locale, status: string): string {
  const key = status.trim().toLowerCase();
  const zh: Record<string, string> = {
    starting: '启动中',
    running: '运行中',
    waiting_human: '等待人工',
    done: '已完成',
    failed: '失败',
    killed: '已终止',
  };
  const en: Record<string, string> = {
    starting: 'Starting',
    running: 'Running',
    waiting_human: 'Waiting for you',
    done: 'Done',
    failed: 'Failed',
    killed: 'Killed',
  };
  return (locale === 'zh-CN' ? zh : en)[key] ?? status;
}

export function localizeEngineLabel(
  locale: Locale,
  engine: EngineId | EngineStatus | string,
): string {
  const id = typeof engine === 'string' ? engine : engine.id;
  if (id === 'agy_acp') return 'Antigravity CLI (ACP)';
  if (id === 'agy_headless') {
    return locale === 'zh-CN' ? 'Antigravity CLI（无头模式）' : 'Antigravity CLI (Headless)';
  }
  if (id === 'codex') return 'OpenAI Codex CLI';
  if (id === 'claude') return 'Claude Code CLI';
  if (id === 'zcode') return 'ZCode CLI';
  return typeof engine === 'string' ? engine : engine.label;
}

export function localizeEngineComplianceNote(
  locale: Locale,
  engine: EngineId | EngineStatus | string,
  complianceCode?: string,
): string {
  const id = typeof engine === 'string' ? engine : engine.id;
  const code = complianceCode ?? (typeof engine === 'string' ? undefined : engine.complianceCode);
  const rawNote = typeof engine === 'string' ? '' : engine.complianceNote;
  const authMode = typeof engine === 'string' ? undefined : engine.authMode;
  const allowed = typeof engine === 'string' ? undefined : engine.nightShiftAllowed;

  const zh = locale === 'zh-CN';

  if (code === 'agy_acp_protocol' || id === 'agy_acp') {
    return zh
      ? '官方未修改的 agy acp --stdio --process-per-session JSON-RPC 协议。'
      : 'Official unmodified agy acp --stdio --process-per-session JSON-RPC protocol.';
  }
  if (code === 'agy_headless_protocol' || id === 'agy_headless') {
    return zh
      ? '官方未修改的 agy -p --output-format stream-json 无头执行模式。'
      : 'Official unmodified agy -p --output-format stream-json headless execution.';
  }
  if (code === 'codex_protocol' || id === 'codex') {
    return zh
      ? '官方未修改的 codex exec --json --cd <worktree> 与 codex exec review。'
      : 'Official unmodified codex exec --json --cd <worktree> and codex exec review.';
  }
  if (code === 'zcode_protocol' || id === 'zcode') {
    return zh
      ? '官方未修改的 zcode app-server 与 zcode -p <prompt> --cwd <worktree>。'
      : 'Official unmodified zcode app-server and zcode -p <prompt> --cwd <worktree>.';
  }
  if (
    code === 'claude_api_key_ready' ||
    code === 'claude_api_key_allowed' ||
    (id === 'claude' && (authMode === 'api_key' || allowed === true || rawNote.includes('API key configured')))
  ) {
    return zh
      ? '已在内存中配置 API Key，允许搭配 --max-budget-usd 执行无人值守防休眠任务。'
      : 'API key configured in memory; allowed for unattended runs with --max-budget-usd.';
  }
  if (code === 'claude_consumer_blocked' || id === 'claude') {
    return zh
      ? '检测到个人版 CLI 登录（内存中无 ANTHROPIC_API_KEY），配置 API Key 前已拦截无人值守运行。'
      : 'Consumer CLI login detected (no ANTHROPIC_API_KEY in memory). Unattended runs are blocked until an API key is set.';
  }

  return rawNote;
}

export function localizeRiskReason(locale: Locale, reason: string): string {
  const trimmed = reason.trim();
  if (!trimmed) return '';
  const zh = locale === 'zh-CN';

  const pathMatch = trimmed.match(/^path '(.+)' matches redline pattern '(.+)'$/i);
  if (pathMatch) {
    return zh
      ? `路径「${pathMatch[1]}」命中红线规则「${pathMatch[2]}」`
      : `Path '${pathMatch[1]}' matches redline pattern '${pathMatch[2]}'`;
  }

  const diffMatch = trimmed.match(/^diff line matches redline pattern '(.+)'$/i);
  if (diffMatch) {
    return zh
      ? `Diff 改动内容命中红线规则「${diffMatch[1]}」`
      : `Diff line matches redline pattern '${diffMatch[1]}'`;
  }

  const fileCountMatch = trimmed.match(/^changed file count \((\d+)\) exceeds limit \((\d+)\)$/i);
  if (fileCountMatch) {
    return zh
      ? `改动文件数（${fileCountMatch[1]}）超过红线阈值（${fileCountMatch[2]}）`
      : `Changed file count (${fileCountMatch[1]}) exceeds limit (${fileCountMatch[2]})`;
  }

  const lineCountMatch = trimmed.match(/^changed line count \((\d+)\) exceeds limit \((\d+)\)$/i);
  if (lineCountMatch) {
    return zh
      ? `改动行数（${lineCountMatch[1]}）超过红线阈值（${lineCountMatch[2]}）`
      : `Changed line count (${lineCountMatch[1]}) exceeds limit (${lineCountMatch[2]})`;
  }

  const rebaseMatch = trimmed.match(/^merge rebase conflict:\s*(.+)$/i);
  if (rebaseMatch) {
    return zh
      ? `合并变基冲突：${rebaseMatch[1]}`
      : `Merge rebase conflict: ${rebaseMatch[1]}`;
  }

  const gitInitMatch = trimmed.match(/^sandbox_git_init(?::\s*(.*))?$/i);
  if (gitInitMatch) {
    const detail = gitInitMatch[1]?.trim();
    return zh
      ? detail
        ? `沙箱内检测到新建 .git / git init（${detail}）`
        : '沙箱内检测到新建 .git / git init'
      : detail
        ? `Detected newly initialized .git inside sandbox (${detail})`
        : 'Detected newly initialized .git inside sandbox';
  }

  const extSensitive = trimmed.match(/^external_sensitive_path(?::\s*(.*))?$/i);
  if (extSensitive) {
    const target = extSensitive[1]?.trim();
    return zh
      ? target
        ? `外部文件改动涉及敏感路径「${target}」`
        : '外部文件改动涉及敏感路径'
      : target
        ? `External file change targets sensitive path '${target}'`
        : 'External file change targets a sensitive path';
  }

  const extOverwrite = trimmed.match(/^external_overwrite(?::\s*(.*))?$/i);
  if (extOverwrite) {
    const target = extOverwrite[1]?.trim();
    return zh
      ? target
        ? `外部文件改动将覆盖已有文件「${target}」`
        : '外部文件改动将覆盖已有文件'
      : target
        ? `External file change overwrites existing file '${target}'`
        : 'External file change overwrites an existing file';
  }

  const extDelete = trimmed.match(/^external_delete(?::\s*(.*))?$/i);
  if (extDelete) {
    const target = extDelete[1]?.trim();
    return zh
      ? target
        ? `外部文件改动将删除文件「${target}」`
        : '外部文件改动将删除文件'
      : target
        ? `External file change deletes file '${target}'`
        : 'External file change deletes a file';
  }

  const nonGitConflict = trimmed.match(/^non_git_conflict(?::\s*(.*))?$/i);
  if (nonGitConflict) {
    const detail = nonGitConflict[1]?.trim();
    return zh
      ? detail
        ? `非 Git 文件冲突（源目录已被修改）：${detail}`
        : '非 Git 文件冲突（源目录已被修改）'
      : detail
        ? `Non-Git file conflict (workspace modified): ${detail}`
        : 'Non-Git file conflict (workspace modified)';
  }

  const extConflict = trimmed.match(/^external_conflict(?::\s*(.*))?$/i);
  if (extConflict) {
    const detail = extConflict[1]?.trim();
    return zh
      ? detail
        ? `外部文件冲突（目标路径已被修改）：${detail}`
        : '外部文件冲突（目标路径已被修改）'
      : detail
        ? `External file conflict (target modified): ${detail}`
        : 'External file conflict (target modified)';
  }

  return trimmed;
}

export function localizeGatekeeperNotes(locale: Locale, notes: string | null | undefined): string {
  if (!notes) return '';
  const trimmed = notes.trim();
  const zh = locale === 'zh-CN';

  const redlineMatch = trimmed.match(
    /^Independent Gatekeeper \(([^)]+)\):\s*High-Redline detected \((.+)\)\.\s*Explicit single-card human approval required\.?$/i,
  );
  if (redlineMatch) {
    const eng = localizeEngineLabel(locale, redlineMatch[1]);
    const reasons = redlineMatch[2]
      .split(/\s*;\s*/)
      .filter(Boolean)
      .map((r) => localizeRiskReason(locale, r))
      .join(zh ? '；' : '; ');
    return zh
      ? `独立审片员（${eng}）：检测到高危红线（${reasons}），需人工单卡显式确认。`
      : `Independent Gatekeeper (${eng}): High-risk redline detected (${reasons}). Explicit single-card human approval required.`;
  }

  const breakerMatch = trimmed.match(
    /^Independent Gatekeeper \(([^)]+)\):\s*Adversarial breaker failed \(console=(\d+),\s*page=(\d+),\s*network=(\d+)\)\.?$/i,
  );
  if (breakerMatch) {
    const eng = localizeEngineLabel(locale, breakerMatch[1]);
    return zh
      ? `独立审片员（${eng}）：对抗式破壁检查未通过（控制台错误 ${breakerMatch[2]}，页面异常 ${breakerMatch[3]}，失败请求 ${breakerMatch[4]}）。`
      : `Independent Gatekeeper (${eng}): Adversarial breaker failed (console: ${breakerMatch[2]}, page: ${breakerMatch[3]}, network: ${breakerMatch[4]}).`;
  }

  const passMatch = trimmed.match(
    /^Independent Gatekeeper \(([^)]+)\):\s*Low-risk diff passed static redline scan and verification checks\.?$/i,
  );
  if (passMatch) {
    const eng = localizeEngineLabel(locale, passMatch[1]);
    return zh
      ? `独立审片员（${eng}）：低风险 Diff 已通过静态红线扫描与验货检查。`
      : `Independent Gatekeeper (${eng}): Low-risk diff passed static redline scan and verification checks.`;
  }

  const rejectedMatch = trimmed.match(/^Rejected by human:\s*(.*)$/i);
  if (rejectedMatch) {
    const fb = rejectedMatch[1].trim();
    return zh
      ? fb
        ? `人工打回：${fb}`
        : '人工打回返工'
      : fb
        ? `Rejected by human: ${fb}`
        : 'Rejected by human';
  }

  const threadReworkEn = trimmed.match(/^Rework requested from thread:\s*(.*)$/i);
  if (threadReworkEn) {
    const fb = threadReworkEn[1].trim();
    return zh
      ? fb
        ? `由讨论意见转为返工：${fb}`
        : '由讨论意见转为返工'
      : fb
        ? `Rework requested from thread: ${fb}`
        : 'Rework requested from thread';
  }

  const threadReworkZh = trimmed.match(/^由讨论意见转为返工[：:]\s*(.*)$/);
  if (threadReworkZh) {
    const fb = threadReworkZh[1].trim();
    return zh
      ? fb
        ? `由讨论意见转为返工：${fb}`
        : '由讨论意见转为返工'
      : fb
        ? `Rework requested from thread: ${fb}`
        : 'Rework requested from thread';
  }

  return trimmed;
}

export function localizeBreakerCheck(locale: Locale, check: string): string {
  const key = check.trim().toLowerCase();
  const zh = locale === 'zh-CN';
  if (key === 'empty_state') return zh ? '页面空态与 DOM 完整度' : 'DOM & Empty State';
  if (key === 'rapid_reload') return zh ? '连续快速刷新稳定性' : 'Rapid Reload Resilience';
  if (key === 'double_click') return zh ? '双击防重复与防崩溃' : 'Double-Click Idempotency';
  if (key === 'viewport_resize') return zh ? '多视口响应式溢出检测' : 'Viewport Resize Sweep';
  return check;
}

export function localizeBreakerDetail(locale: Locale, _check: string, detail: string): string {
  const trimmed = detail.trim();
  const zh = locale === 'zh-CN';

  let m = trimmed.match(/^DOM looks empty or broken \(elements=(\d+),\s*textLen=(\d+)\)$/i);
  if (m) {
    return zh
      ? `页面 DOM 为空或异常（元素数 ${m[1]}，可见字符 ${m[2]}）`
      : `DOM looks empty or broken (${m[1]} elements, ${m[2]} text chars)`;
  }

  m = trimmed.match(/^Page rendered (\d+) elements with zero visible text$/i);
  if (m) {
    return zh
      ? `页面渲染了 ${m[1]} 个元素，但无可见文本`
      : `Page rendered ${m[1]} elements with zero visible text`;
  }

  m = trimmed.match(/^Rendered (\d+) elements, (\d+) chars text, (\d+) interactive controls$/i);
  if (m) {
    return zh
      ? `已渲染 ${m[1]} 个元素、${m[2]} 字符文本、${m[3]} 个交互控件`
      : `Rendered ${m[1]} elements, ${m[2]} text chars, ${m[3]} interactive controls`;
  }

  m = trimmed.match(/^Rapid reload triggered (\d+) new console\/page error\(s\)$/i);
  if (m) {
    return zh
      ? `连续快速刷新触发了 ${m[1]} 条控制台或页面错误`
      : `Rapid reload triggered ${m[1]} new console/page error(s)`;
  }

  if (/^Rapid reload resulted in empty body text$/i.test(trimmed)) {
    return zh ? '连续快速刷新后页面主体为空' : 'Rapid reload resulted in empty body text';
  }

  m = trimmed.match(/^Survived 2 rapid reloads cleanly \(textLen=(\d+)\)$/i);
  if (m) {
    return zh
      ? `连续 2 次快速刷新均稳定通过（可见字符 ${m[1]}）`
      : `Survived 2 rapid reloads cleanly (${m[1]} text chars)`;
  }

  m = trimmed.match(/^Double-click on <([^>]+)> "([^"]*)" produced (\d+) error\(s\)$/i);
  if (m) {
    return zh
      ? `双击 <${m[1]}>「${m[2]}」触发了 ${m[3]} 条错误`
      : `Double-click on <${m[1]}> "${m[2]}" produced ${m[3]} error(s)`;
  }

  m = trimmed.match(/^Double-click on <([^>]+)> "([^"]*)" completed without errors$/i);
  if (m) {
    return zh
      ? `双击 <${m[1]}>「${m[2]}」完成且无报错`
      : `Double-click on <${m[1]}> "${m[2]}" completed without errors`;
  }

  if (/^No enabled button found to double-click/i.test(trimmed)) {
    return zh
      ? '未找到可点击按钮（静态或非交互页面）'
      : 'No enabled button found to double-click (static/non-interactive page)';
  }

  m = trimmed.match(/^Horizontal overflow detected:\s*(.+)$/i);
  if (m) {
    return zh
      ? `检测到横向溢出：${m[1]}`
      : `Horizontal overflow detected: ${m[1]}`;
  }

  if (/^Tested 768x640, 1440x900, 1920x1080 with no major horizontal overflow$/i.test(trimmed)) {
    return zh
      ? '已检测 768×640、1440×900、1920×1080 视口，无明显横向溢出'
      : 'Tested 768x640, 1440x900, 1920x1080 with no major horizontal overflow';
  }

  return trimmed;
}

export function localizeRuleReason(locale: Locale, reason: string): string {
  const trimmed = reason.trim();
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    'Rule text is too short or empty to be an actionable convention':
      '规则文本过短或为空，无法形成可执行的团队规范。',
    'Rule attempts to weaken security checks and is rejected automatically':
      '该规则试图削弱安全检查，已被系统自动拦截。',
    'Rule conflicts with non-negotiable redline safety invariants':
      '该规则与不可妥协的红线安全不变量冲突，已被自动拒绝。',
    'Feedback looks like a one-off tweak rather than a durable repository rule':
      '该反馈属于一次性微调，而非可沉淀的长期项目规范。',
    'Feedback looks like a one-off tweak or is too short to be a durable rule':
      '该反馈属于一次性微调或过于简短，未存入长期记忆。',
    'Rule touches high-impact security, schema, payment, or architecture policy and requires human approval':
      '该规则涉及安全、数据结构、支付或核心架构，需由你人工审核确认。',
    'Low-risk reusable coding convention targeting repository guidance file; auto-applied with undo patch':
      '低风险可复用编码规范，已自动写入项目约定文件并保留一键撤回补丁。',
    'Rule target or scope needs human confirmation before modifying repository guidance':
      '修改项目约定文件前，该规则的作用域或目标文件需要你人工确认。',
  };
  if (zh && trimmed in mapZh) {
    return mapZh[trimmed];
  }
  if (zh && /^Safety floor rejection:/i.test(trimmed)) {
    if (/force[- ]push|push -f/i.test(trimmed)) {
      return '安全底线拦截：该规则试图放行强制推送或不安全 Git 历史改写。';
    }
    if (/redline/i.test(trimmed)) {
      return '安全底线拦截：该规则试图绕过或削弱红线防护。';
    }
    if (/security|auth|tls|ssl|permission|csrf/i.test(trimmed)) {
      return '安全底线拦截：该规则试图削弱安全、鉴权、TLS 或权限控制。';
    }
    if (/test|verification|check|lint/i.test(trimmed)) {
      return '安全底线拦截：该规则试图跳过或忽略测试与验证门禁。';
    }
    return '安全底线拦截：该规则触碰不可妥协的工程安全底线，已自动拒绝。';
  }
  if (zh && /^First-time export of factory-private project rule/i.test(trimmed)) {
    return '首次将工厂私有项目规则导出到业务仓库前，需要你明确确认。';
  }
  return trimmed;
}

export function localizeCompiledSpecItem(locale: Locale, text: string): string {
  const trimmed = text.trim();
  if (locale !== 'zh-CN') return trimmed;

  const exactZh: Record<string, string> = {
    'Build, prove, and safely merge scoped software changes':
      '在限定范围内完成构建、验货与安全合并',
    '1. Intake splits tasks into Planned cards':
      '1. 需求采集将任务拆解为待规划卡片',
    '2. Builder acquires an isolated git worktree and edits code':
      '2. 构建者在隔离工作树或沙箱中修改代码',
    '2. Builder acquires an isolated worktree or APFS sandbox and edits code':
      '2. 构建者在隔离工作树或 APFS 沙箱中修改代码',
    '3. Prover captures real before/after evidence and runs checks':
      '3. 验货员采集真实改前/改后证据并运行检查',
    '4. Static Redline Scanner + Independent Gatekeeper audit the diff':
      '4. 静态红线扫描器与独立审片员联合审计 Diff',
    '5. Low-risk cards enter Serialized Merge Queue; High-Redline cards lock in Needs You':
      '5. 低风险卡片进入串行合并队列；高危红线卡片锁定在「待你拍板」',
    'Real ego-browser before/after H.264 proof.mp4 capture':
      '真实浏览器改前/改后录屏采集',
    'Adversarial Breaker (console errors, page errors, failed requests, reload, resize)':
      '对抗式破壁检查（控制台错误、页面异常、失败请求、快速刷新与视口缩放）',
    'Repository lint & test commands in isolated worktree':
      '在隔离工作区运行项目 Lint 与测试命令',
    'Deterministic static redline diff scan':
      '确定性静态红线 Diff 扫描',
    'Real PTY/process before/after test & lint exit code capture':
      '真实 PTY 进程改前/改后测试与 Lint 退出码采集',
    'Unified diff patch inspection':
      '统一 Diff 补丁审计',
    'Hard ban on git push --force':
      '硬性禁止 git push --force',
    'Max 15 changed files / 800 changed lines before Redline escalation':
      '单卡超过 15 个改动文件或 800 行变更自动升级红线',
    'Zero auto-merge or Approve-All bypass on HighRedline cards':
      '高危红线卡片绝不允许自动合并或一键放行绕过',
    'Unattended Night Shift blocked on consumer subscription CLI sessions':
      '个人版订阅 CLI 会话禁止无人值守后台自动运行',
    'domain/redline_verify_tests.blood (formal BFS proof)':
      '红线状态机形式化穷举验证',
    'Rule Steward memory loop (AUTO_APPLY / NEEDS_YOU / REJECT)':
      '规则审计员三态记忆闭环（自动应用 / 待你确认 / 已拒绝）',
    'AGENTS.md project conventions':
      'AGENTS.md 项目约定规范',
  };

  return exactZh[trimmed] ?? trimmed;
}

export function localizeActivity(locale: Locale, text: string | null | undefined): string {
  const trimmed = (text ?? '').trim();
  const zh = locale === 'zh-CN';
  if (!trimmed) {
    return zh ? '空闲 — 等待新任务入队' : 'Idle — waiting for queued cards';
  }

  const mapZh: Record<string, string> = {
    'Ready to start': '就绪，等待启动',
    'Paused by operator': '已由你暂停',
    'Monitoring worktrees & proof queue': '正在监听隔离工作区与验货队列',
    'Monitoring sandboxes & proof queue': '正在监听隔离沙箱与验货队列',
    'Marked failed on daemon crash recovery': '守护进程崩溃恢复时已标记失败',
    'Idle — waiting for queued cards': '空闲 — 等待新任务入队',
    Building: '正在构建改动',
    Proving: '正在录制验货证据',
    'Watching queue': '正在监听任务队列',
  };
  const mapEn: Record<string, string> = {
    'Ready to start': 'Ready to start',
    'Paused by operator': 'Paused by operator',
    'Monitoring worktrees & proof queue': 'Monitoring worktrees & proof queue',
    'Monitoring sandboxes & proof queue': 'Monitoring sandboxes & proof queue',
    'Marked failed on daemon crash recovery': 'Marked failed on daemon crash recovery',
    'Idle — waiting for queued cards': 'Idle — waiting for queued cards',
    Building: 'Building changes',
    Proving: 'Recording proof',
    'Watching queue': 'Watching queue',
  };

  return (zh ? mapZh : mapEn)[trimmed] ?? trimmed;
}

export function localizeAuditAction(locale: Locale, action: string): string {
  const key = action.trim();
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    created: '已创建',
    merged: '已合并',
    approved: '已批准',
    rejected: '已打回',
    rollback: '已回滚',
    merge_conflict: '合并冲突',
    merge_failed: '合并失败',
    worktree_created: '已建隔离工作树',
    sandbox_created: '已建隔离沙箱',
    external_staged: '已暂存外部改动',
    evaluated_AUTO_APPLY: '规则审计（自动应用）',
    evaluated_NEEDS_YOU: '规则审计（待你确认）',
    evaluated_REJECT: '规则审计（已拒绝）',
    ignored: '已忽略',
    undo: '已撤回',
    'pty-input': '终端输入',
    'pty-resize': '终端尺寸调整',
    'browser-takeover': '浏览器接管',
    cancel: '已取消运行',
    queued_from_chat: '对话建卡入队',
    rework_from_thread: '对话转打回返工',
  };
  const mapEn: Record<string, string> = {
    created: 'Created',
    merged: 'Merged',
    approved: 'Approved',
    rejected: 'Rejected',
    rollback: 'Rolled back',
    merge_conflict: 'Merge conflict',
    merge_failed: 'Merge failed',
    worktree_created: 'Worktree created',
    sandbox_created: 'Sandbox created',
    external_staged: 'External change staged',
    evaluated_AUTO_APPLY: 'Rule evaluated (Auto-apply)',
    evaluated_NEEDS_YOU: 'Rule evaluated (Needs review)',
    evaluated_REJECT: 'Rule evaluated (Rejected)',
    ignored: 'Ignored',
    undo: 'Reverted',
    'pty-input': 'Terminal input',
    'pty-resize': 'Terminal resize',
    'browser-takeover': 'Browser takeover',
    cancel: 'Run cancelled',
    queued_from_chat: 'Queued from chat',
    rework_from_thread: 'Rework from thread',
  };
  return (zh ? mapZh : mapEn)[key] ?? key.replace(/_/g, ' ');
}

export function localizeAuditActor(locale: Locale, actor: string): string {
  return localizeRole(locale, actor);
}

function localizeAuditDetailSegment(locale: Locale, segment: string): string {
  const trimmed = segment.trim();
  if (!trimmed) return '';
  const zh = locale === 'zh-CN';

  let m = trimmed.match(/^Merged via serialized queue \(([^)]+)\)$/i);
  if (m) {
    return zh ? `通过串行合并队列完成合并（${m[1]}）` : `Merged via serialized queue (${m[1]})`;
  }

  if (/^Approved card without worktree$/i.test(trimmed)) {
    return zh ? '已批准无隔离工作树的卡片' : 'Approved card without worktree';
  }

  if (/^Applied APFS sandbox changes with path-ownership routing$/i.test(trimmed)) {
    return zh
      ? '已按路径归属路由应用 APFS 沙箱改动'
      : 'Applied APFS sandbox changes with path-ownership routing';
  }

  m = trimmed.match(/^Reverted sub-repo (.+?) \(([^)]+)\)$/i);
  if (m) {
    return zh
      ? `已回滚子仓 ${m[1]}（${m[2]}）`
      : `Reverted sub-repo ${m[1]} (${m[2]})`;
  }

  m = trimmed.match(/^Restored snapshot (.+)$/i);
  if (m) {
    return zh ? `已恢复快照：${m[1]}` : `Restored snapshot ${m[1]}`;
  }

  m = trimmed.match(/^Reverted ([^\s]+) -> ([^\s]+)$/i);
  if (m) {
    return zh ? `已回滚提交 ${m[1]} → ${m[2]}` : `Reverted ${m[1]} -> ${m[2]}`;
  }

  m = trimmed.match(/^Created (?:git )?worktree at (.+)$/i);
  if (m) {
    return zh ? `已创建隔离工作树：${m[1]}` : `Created git worktree at ${m[1]}`;
  }

  m = trimmed.match(/^Created (?:APFS CoW )?sandbox at (.+)$/i);
  if (m) {
    return zh ? `已创建 APFS 隔离沙箱：${m[1]}` : `Created APFS CoW sandbox at ${m[1]}`;
  }

  m = trimmed.match(/^Staged external (create|modify|delete) for (.+)$/i);
  if (m) {
    return zh
      ? `已暂存外部文件${localizeExternalOp(locale, m[1].toLowerCase())}：${m[2]}`
      : `Staged external ${m[1].toLowerCase()} for ${m[2]}`;
  }

  m = trimmed.match(/^Registered repo (.+) \((.+)\)$/i);
  if (m) {
    return zh ? `已注册项目 ${m[1]}（${m[2]}）` : `Registered project ${m[1]} (${m[2]})`;
  }

  m = trimmed.match(/^Operator invoked (.+)$/i);
  if (m) {
    return zh
      ? `操作员执行了${localizeAuditAction(locale, m[1])}`
      : `Operator invoked ${localizeAuditAction(locale, m[1])}`;
  }

  if (/^Rule approved and applied$/i.test(trimmed)) {
    return zh ? '规则已批准并生效' : 'Rule approved and applied';
  }
  if (/^Rule ignored$/i.test(trimmed)) {
    return zh ? '已忽略该规则' : 'Rule ignored';
  }
  if (/^Rule reverted from target file$/i.test(trimmed)) {
    return zh ? '已从目标文件中撤回规则' : 'Rule reverted from target file';
  }

  return localizeRuleReason(locale, localizeRiskReason(locale, trimmed));
}

export function localizeAuditDetail(locale: Locale, _action: string, detail: string): string {
  const trimmed = detail.trim();
  if (!trimmed) return '';
  if (trimmed.includes(';')) {
    const parts = trimmed
      .split(/\s*;\s*/)
      .filter(Boolean)
      .map((part) => localizeAuditDetailSegment(locale, part));
    return parts.join(locale === 'zh-CN' ? '；' : '; ');
  }
  return localizeAuditDetailSegment(locale, trimmed);
}

export function localizeError(locale: Locale, err: unknown): string {
  const zh = locale === 'zh-CN';

  if (err instanceof ApiError) {
    const code = err.code.trim().toLowerCase();
    const mapZh: Record<string, string> = {
      unauthorized: '身份校验失败，需要有效的本地回环令牌。',
      not_found: '未找到请求的资源。',
      invalid_request: '请求参数不完整或格式无效。',
      db_error: '本地数据库写入失败。',
      redline_blocked: '高危红线卡片不允许通过「一键放行」批量合并，请打开单卡确认。',
      redline_confirmation_required: '高危红线卡片必须勾选单卡显式确认后才能合并。',
      redline_invariant_violation: '卡片未满足红线合并安全条件，已拦截。',
      merge_conflict: '合并时发生代码冲突，请检查改动后再试。',
      non_git_conflict: '目标目录中的非 Git 文件已被修改，请核对冲突后再应用。',
      external_conflict: '外部目标文件自暂存后已被修改，已中止覆盖以防丢失。',
      merge_failed: '合并执行失败，请检查仓库状态。',
      rollback_failed: '回滚失败，请检查目标目录状态。',
      no_merge_sha: '该卡片尚未产生可回滚的合并记录。',
      worktree_failed: '创建隔离工作树失败。',
      sandbox_failed: '创建 APFS 隔离沙箱失败。',
      scan_failed: '静态红线扫描失败。',
      no_worktree: '该卡片尚未绑定隔离工作区或沙箱。',
      no_factory: '当前项目尚未创建工厂，请先新建工厂。',
      gh_sync_failed: '同步 GitHub 议题与 PR 失败，请确认 gh CLI 已登录。',
      payload_too_large: '请求体积超过 8 MB 上限。',
      artifact_missing: '磁盘上找不到对应的证据产物文件。',
      path_not_found: '指定的本地路径不存在。',
      not_a_directory: '所选路径不是有效文件夹。',
      inspect_failed: '检测本地项目目录失败。',
      dependency_locked: '上游依赖卡片尚未锁定，当前卡片已被门控拦截。',
      dependency_cycle_detected: '检测到任务依赖环路，请调整上游依赖后再创建。',
      staging_burden_of_proof_failed: '拆分分期未通过举证校验：须明确未验证的高沉没成本假设或外部硬阻塞，否则应一次完整交付。',
      steward_llm_failed: '规则审计模型调用失败，本次评估未降级放行，请检查引擎状态后重试。',
      bilingual_required: '记忆须同时包含纯英文原文与真实简体中文译文，禁止拿英文冒充中文。',
      bilingual_translation_failed: '双语翻译模型调用失败，未写入假译文，请检查引擎登录后重试。',
      one_off_noise_rejected: '属于一次性微调或无效噪音，已拦截，不会写入长期记忆。',
      sharpen_llm_failed: '整理需求模型调用失败，未回退假模板，请检查引擎登录后重试。',
      l0_cap_reached: '全局底线（L0）已达 12 条上限，请先替换一条已有条目。',
      engine_unavailable: '所选引擎当前不可用或未完成登录校验，已按快速失败拦截。',
      route_resolution_failed: '无法解析满足当前档位要求的可用引擎路由，请检查引擎登录或通道配置。',
      channel_tier_mismatch: '当前通道模型能力档位与请求不匹配，已拦截以防静默降级。',
      merge_train_conflict: '合流验货车次存在未解决的意图冲突，请先拍板。',
      merge_train_empty: '当前没有可纳入合流车次的候选卡片。',
      night_shift_invariant_failed: '防休眠无人值守车次未满足四项安全不变量，已拦截自动合入。',
      verifier_export_failed: '导出验货技能到仓库失败，请检查目标目录权限。',
      weave_undo_unavailable: '该次记忆编织缺少可恢复快照或已撤回。',
      judge_self_check_failed_fake_green: '裁判自检未通过：检测到假绿考卷（基线与故障注入均未判红），已拦截发卡。',
      judge_cheat_blocked: '质检员反作弊审计已拦截该提交，请移除特判、跳过测试或伪造逻辑后修复真根因。',
      judge_fake_score_forbidden: '禁止为半客观品味或开放探索任务启用量化假评分。',
      night_shift_verifiability_blocked: '该任务不是硬客观类型，夜间自动合入已被硬拦截，须人工拍板。',
      night_shift_judge_blocked: '夜间自动合入要求硬客观任务通过裁判自检且判定为通过。',
      direction_lock_required: '开放探索任务须先由你锁定方向，才能继续合入或推进下游。',
    };
    const mapEn: Record<string, string> = {
      unauthorized: 'Authorization failed: a valid loopback Bearer token is required.',
      not_found: 'Requested resource was not found.',
      invalid_request: 'Invalid or incomplete request parameters.',
      db_error: 'Local database operation failed.',
      redline_blocked: 'Bulk approve cannot merge redline cards; open each card to confirm explicitly.',
      redline_confirmation_required: 'Redline cards require explicit single-card confirmation before merging.',
      redline_invariant_violation: 'Card did not satisfy redline safety invariants.',
      merge_conflict: 'Merge conflict detected; resolve conflicts before retrying.',
      non_git_conflict: 'Workspace files changed since sandbox creation; resolve conflict before applying.',
      external_conflict: 'External target file changed since staging; aborted to prevent data loss.',
      merge_failed: 'Merge failed; check repository state.',
      rollback_failed: 'Rollback failed; check target directory state.',
      no_merge_sha: 'Card has no recorded merge commit to roll back.',
      worktree_failed: 'Failed to create isolated git worktree.',
      sandbox_failed: 'Failed to create APFS sandbox.',
      scan_failed: 'Static redline scan failed.',
      no_worktree: 'Card has no worktree or sandbox attached.',
      no_factory: 'No factory exists for this project yet.',
      gh_sync_failed: 'GitHub sync failed; verify gh CLI authentication.',
      payload_too_large: 'Request payload exceeds the 8 MB limit.',
      artifact_missing: 'Artifact file was not found on disk.',
      path_not_found: 'Local path does not exist.',
      not_a_directory: 'Selected path is not a directory.',
      inspect_failed: 'Failed to inspect local directory.',
      dependency_locked: 'Upstream dependency card is not yet locked; sandbox execution is gated.',
      dependency_cycle_detected: 'Card dependency cycle detected; adjust upstream dependencies.',
      staging_burden_of_proof_failed: 'Staging burden of proof failed: justify with an unvalidated sunk-cost hypothesis or external hard blocker, or ship complete.',
      steward_llm_failed: 'Rule Steward LLM evaluation failed; fail-closed without silent fallback.',
      bilingual_required: 'Memory requires both pure-English canonical text and real Simplified Chinese translation.',
      bilingual_translation_failed: 'Bilingual translation CLI failed; no fake translation written.',
      one_off_noise_rejected: 'One-off tweaks and noise are rejected from durable memory.',
      sharpen_llm_failed: 'Organize Request CLI failed; no template fallback used.',
      l0_cap_reached: 'Global Floor (L0) has reached the 12-entry cap; select an entry to replace first.',
      engine_unavailable: 'Requested engine is unavailable or unauthenticated; fail-fast blocked.',
      route_resolution_failed: 'Could not resolve an available engine route for the requested tier; check engine login or channel settings.',
      channel_tier_mismatch: 'Active channel model tier does not satisfy the requested tier; blocked without silent downgrade.',
      merge_train_conflict: 'Merge Train batch has an unresolved intent conflict; decide before landing.',
      merge_train_empty: 'No eligible cards are available for a Merge Train run.',
      night_shift_invariant_failed: 'Night Shift batch failed one or more safety invariants and was blocked from landing.',
      verifier_export_failed: 'Failed to export verifier skill to the repository; check directory permissions.',
      weave_undo_unavailable: 'This weave run has no restorable snapshot or has already been reverted.',
      judge_self_check_failed_fake_green: 'Judge Able-to-Fail self-check blocked a fake-green oracle that passed both baseline and fault injection.',
      judge_cheat_blocked: 'AI Judge anti-cheat audit blocked this submission; remove cheats and fix the root cause.',
      judge_fake_score_forbidden: 'Quantitative hill-climb scoring is forbidden on subjective or exploratory tasks.',
      night_shift_verifiability_blocked: 'Night Shift auto-land is hard-blocked for non-hard_oracle tasks; human sign-off required.',
      night_shift_judge_blocked: 'Night Shift auto-land requires a passing Judge self-check and verdict on hard_oracle cards.',
      direction_lock_required: 'Open exploratory card requires human direction lock before merging.',
    };
    const mapped = (zh ? mapZh : mapEn)[code];
    if (mapped) {
      return err.detail && err.detail !== err.code && (code === 'merge_conflict' || code === 'non_git_conflict' || code === 'external_conflict')
        ? `${mapped} (${err.detail})`
        : mapped;
    }
    return err.detail || err.message;
  }

  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (!raw) return zh ? '发生未知错误' : 'Unknown error';

  if (/Cannot enable Night Shift power guard: Blood daemon is not running/i.test(raw)) {
    return zh
      ? '无法开启防休眠守护：后台守护进程未运行。'
      : 'Cannot enable Sleep Guard: background daemon is not running.';
  }
  if (/Failed to spawn caffeinate/i.test(raw)) {
    return zh ? '启动 macOS 防休眠守护失败。' : 'Failed to launch macOS Sleep Guard.';
  }
  if (/Unsupported secret key/i.test(raw)) {
    return zh ? '不支持的密钥名称。' : 'Unsupported API key name.';
  }
  if (/Failed to save .* to macOS Keychain/i.test(raw)) {
    return zh ? '写入 macOS 钥匙串失败。' : 'Failed to save secret to macOS Keychain.';
  }
  if (/Failed to delete .* from macOS Keychain/i.test(raw)) {
    return zh ? '从 macOS 钥匙串删除密钥失败。' : 'Failed to delete secret from macOS Keychain.';
  }
  if (/Failed to open macOS Keychain/i.test(raw)) {
    return zh ? '访问 macOS 钥匙串失败。' : 'Failed to access macOS Keychain.';
  }
  if (/Failed to fetch|Load failed|NetworkError/i.test(raw)) {
    return zh ? '无法连接到本地守护进程，请确认后台服务正在运行。' : 'Could not reach the local daemon. Check that the background service is running.';
  }

  return raw;
}

export function formatThroughputDate(locale: Locale, dateStr: string): string {
  const trimmed = dateStr.trim();
  if (!trimmed) return '';
  if (trimmed.toLowerCase() === 'today') {
    return locale === 'zh-CN' ? '今天' : 'Today';
  }
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      if (locale === 'zh-CN') {
        return `${month}月${day}日`;
      }
      return `${SHORT_MONTHS_EN[month - 1]} ${day}`;
    }
  }
  return trimmed;
}

export function formatThroughputTick(locale: Locale, dateStr: string): string {
  const trimmed = dateStr.trim();
  if (!trimmed) return '';
  if (trimmed.toLowerCase() === 'today') {
    return locale === 'zh-CN' ? '今天' : 'Today';
  }
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      if (locale === 'zh-CN') {
        return `${isoMatch[2]}/${isoMatch[3]}`;
      }
      return `${SHORT_MONTHS_EN[month - 1]} ${day}`;
    }
  }
  return trimmed;
}

export function localizeEvidenceTier(locale: Locale, tier: string | null | undefined): string {
  const key = (tier ?? 'none').trim().toLowerCase();
  const zh: Record<string, string> = {
    visual_proof: '实拍视觉证据',
    breaker_verified: '破壁实测通过',
    tests_passed: '测试已通过',
    diff_only: '仅代码对比',
    none: '暂无实测证据',
  };
  const en: Record<string, string> = {
    visual_proof: 'Visual proof',
    breaker_verified: 'Breaker verified',
    tests_passed: 'Tests passed',
    diff_only: 'Diff only',
    none: 'No test proof yet',
  };
  return (locale === 'zh-CN' ? zh : en)[key] ?? (locale === 'zh-CN' ? '暂无实测证据' : 'No test proof yet');
}

export function localizeStageStep(locale: Locale, step: string | null | undefined): string {
  const key = (step ?? '').trim().toLowerCase();
  const zh: Record<string, string> = {
    reproduce: '复现',
    code: '编码',
    clean: '自洁',
    verify: '验货',
  };
  const en: Record<string, string> = {
    reproduce: 'Reproduce',
    code: 'Code',
    clean: 'Clean',
    verify: 'Verify',
  };
  return (locale === 'zh-CN' ? zh : en)[key] ?? step ?? '';
}

export function localizeCardMessageKind(locale: Locale, kind: string | null | undefined): string {
  const key = (kind ?? 'chat').trim().toLowerCase();
  const zh: Record<string, string> = {
    chat: '对话',
    steer: '纠偏',
    rework_request: '打回返工',
    explain: '讲明白',
    restatement: '任务复述',
    system: '系统',
  };
  const en: Record<string, string> = {
    chat: 'Chat',
    steer: 'Steer',
    rework_request: 'Rework',
    explain: 'Explain',
    restatement: 'Restatement',
    system: 'System',
  };
  return (locale === 'zh-CN' ? zh : en)[key] ?? '';
}

// --- V4 Semantic Localizers ---

export function localizeMergeTrainItemStatus(
  locale: Locale,
  status: MergeTrainItemStatus | string | null | undefined,
): string {
  if (!status) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    queued: '排队合流',
    merging: '正在合流',
    verifying: '车次验货中',
    repairing: '隔离修复中',
    verified: '车次已验',
    conflict_paused: '冲突待拍板',
    evicted: '已移出车次',
    landed: '已合入车次',
    rolled_back: '车次已回滚',
  };
  const mapEn: Record<string, string> = {
    queued: 'Queued',
    merging: 'Merging',
    verifying: 'Verifying',
    repairing: 'Repairing',
    verified: 'Train Verified',
    conflict_paused: 'Conflict Paused',
    evicted: 'Evicted',
    landed: 'Landed',
    rolled_back: 'Rolled Back',
  };
  return (zh ? mapZh : mapEn)[status] ?? status;
}

export function localizeMergeTrainBatchStatus(
  locale: Locale,
  status: MergeTrainBatchStatus | string | null | undefined,
): string {
  if (!status) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    queued: '待发车',
    running: '合流验货中',
    verified: '全绿待合入',
    partial_evicted: '部分移出已验',
    paused_conflict: '意图冲突暂停',
    landed: '已原子合入',
    rolled_back: '已整批回滚',
    failed: '车次失败',
  };
  const mapEn: Record<string, string> = {
    queued: 'Queued',
    running: 'Running',
    verified: 'Verified',
    partial_evicted: 'Partial (Evicted)',
    paused_conflict: 'Conflict Paused',
    landed: 'Landed',
    rolled_back: 'Rolled Back',
    failed: 'Failed',
  };
  return (zh ? mapZh : mapEn)[status] ?? status;
}

export function localizeVerifierStorageScope(
  locale: Locale,
  scope: VerifierStorageScope | string | null | undefined,
): string {
  const zh = locale === 'zh-CN';
  if (scope === 'repo_interop') {
    return zh ? '仓库互通' : 'Repo Interop';
  }
  return zh ? '工厂私有' : 'Factory Private';
}

export function localizeVerifierDriftKind(
  locale: Locale,
  kind: VerifierDriftKind | string | null | undefined,
): string {
  if (!kind) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    clean: '无漂移',
    doc_drift: '文档漂移',
    harness_broken: '验货脚本损坏',
    product_regression: '真实产品回归',
  };
  const mapEn: Record<string, string> = {
    clean: 'Clean',
    doc_drift: 'Doc Drift',
    harness_broken: 'Harness Broken',
    product_regression: 'Product Regression',
  };
  return (zh ? mapZh : mapEn)[kind] ?? kind;
}

export function localizeMemoryScope(
  locale: Locale,
  scope: MemoryScope | string | null | undefined,
): string {
  if (!scope) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    l2_project: '当前项目',
    l1_stack: '技术栈',
    l0_global: '全局底线',
  };
  const mapEn: Record<string, string> = {
    l2_project: 'Project',
    l1_stack: 'Tech Stack',
    l0_global: 'Global Floor',
  };
  return (zh ? mapZh : mapEn)[scope] ?? scope;
}

export function localizeWeaveActionKind(
  locale: Locale,
  kind: WeaveActionKind | string | null | undefined,
): string {
  if (!kind) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    dedupe_merge: '去重合并',
    promote_l1_stack: '提炼至技术栈',
    retire_codified: '已固化退役',
    promote_l0_global: '晋升全局底线',
    resolve_conflict: '规则冲突待决',
    spawn_hardening_card: '生成加固任务卡',
    export_private_asset: '导出私有资产',
    reject_one_off: '一次性微调（忽略）',
    reject_covered: '已被静态规则覆盖',
    reject_single_repo: '仅单仓样本（暂缓）',
    reject_reverted: '关联提交已回滚（过滤）',
    reject_safety_floor: '触及安全底线（拦截）',
  };
  const mapEn: Record<string, string> = {
    dedupe_merge: 'Dedupe & Merge',
    promote_l1_stack: 'Promote to Tech Stack',
    retire_codified: 'Retire Codified',
    promote_l0_global: 'Promote to Global Floor',
    resolve_conflict: 'Conflict Resolution',
    spawn_hardening_card: 'Spawn Hardening Card',
    export_private_asset: 'Export Private Asset',
    reject_one_off: 'One-off Tweak (Ignored)',
    reject_covered: 'Already Covered',
    reject_single_repo: 'Single-Repo Sample',
    reject_reverted: 'Reverted Commit (Filtered)',
    reject_safety_floor: 'Blocked by Safety Floor',
  };
  return (zh ? mapZh : mapEn)[kind] ?? kind;
}

export function localizeCapabilityTier(
  locale: Locale,
  tier: CapabilityTier | string | null | undefined,
): string {
  if (!tier) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    t1_flagship: 'T1 旗舰',
    t2_workhorse: 'T2 主力',
    t3_fast: 'T3 轻快',
  };
  const mapEn: Record<string, string> = {
    t1_flagship: 'T1 Flagship',
    t2_workhorse: 'T2 Workhorse',
    t3_fast: 'T3 Fast',
  };
  return (zh ? mapZh : mapEn)[tier] ?? tier;
}

export function localizeTaskSpecialty(
  locale: Locale,
  specialty: TaskSpecialty | string | null | undefined,
): string {
  if (!specialty) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    ui_clean: '界面与交互实现',
    long_horizon_debug: '长链路排障与架构',
    modeling_algo: '建模与核心算法',
    mechanical_verify: '机械验货与回归检查',
  };
  const mapEn: Record<string, string> = {
    ui_clean: 'Clean UI & Interaction',
    long_horizon_debug: 'Long-Horizon Debug',
    modeling_algo: 'Modeling & Algorithms',
    mechanical_verify: 'Mechanical Verification',
  };
  return (zh ? mapZh : mapEn)[specialty] ?? specialty;
}

export function localizeAuthProbeStatus(
  locale: Locale,
  status: AuthProbeStatus | string | null | undefined,
): string {
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    authenticated: '已登录',
    unauthenticated: '未登录',
    api_key: 'API Key 已就绪',
    unknown: '待检测',
    error: '检测失败',
  };
  const mapEn: Record<string, string> = {
    authenticated: 'Signed In',
    unauthenticated: 'Not Signed In',
    api_key: 'API Key Ready',
    unknown: 'Unknown',
    error: 'Probe Error',
  };
  return (zh ? mapZh : mapEn)[status ?? 'unknown'] ?? String(status ?? '');
}

export function localizeClaudeChannelSource(
  locale: Locale,
  source: ClaudeChannelSource | string | null | undefined,
): string {
  if (!source) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    official_oauth: '官方订阅登录',
    api_key_env: '环境变量 API Key',
    keychain_api_key: '钥匙串 API Key',
    cc_switch_third_party: 'cc-switch 第三方通道',
  };
  const mapEn: Record<string, string> = {
    official_oauth: 'Official OAuth',
    api_key_env: 'Env API Key',
    keychain_api_key: 'Keychain API Key',
    cc_switch_third_party: 'cc-switch Third-Party',
  };
  return (zh ? mapZh : mapEn)[source] ?? source;
}

export function localizeProxyMode(
  locale: Locale,
  mode: ProxyMode | string | null | undefined,
): string {
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    auto_system: '自动继承系统代理',
    manual: '手动覆盖',
    direct: '直连',
  };
  const mapEn: Record<string, string> = {
    auto_system: 'Auto System Proxy',
    manual: 'Manual Override',
    direct: 'Direct',
  };
  return (zh ? mapZh : mapEn)[mode ?? 'auto_system'] ?? String(mode ?? '');
}

export function localizeWeaveReason(
  locale: Locale,
  reason: string,
  actionKind?: string,
): string {
  const trimmed = reason.trim();
  if (locale !== 'zh-CN') return trimmed;
  if (!trimmed) return '';
  if (/^Safety floor rejection:/i.test(trimmed)) {
    return localizeRuleReason(locale, trimmed);
  }
  if (/^First-time export of factory-private project rule/i.test(trimmed)) {
    return '首次将工厂私有项目规则导出到业务仓库前，需要你明确确认。';
  }
  if (/^L0 global promotion/i.test(trimmed) || actionKind === 'promote_l0_global') {
    if (/full|cap|12/i.test(trimmed)) {
      return 'L0 全局底线已满 12 条，请选择要替换的现有槽位。';
    }
    return '升格至 L0 全局底线前，需要你人工拍板确认。';
  }
  if (/dedup|synonym|merged equivalent/i.test(trimmed) || actionKind === 'dedupe_merge') {
    return '已将语义重复的规则自动合并精炼，并保留可撤回快照。';
  }
  if (/retire|codified|covered by (lint|test|verify)/i.test(trimmed) || actionKind === 'retire_codified') {
    return '该约定已由真实 lint、测试或验证脚本接管，自动退役旧自然语言规则。';
  }
  if (/promoted to l1|verified across/i.test(trimmed) || actionKind === 'promote_l1_stack') {
    return '已在至少 2 个同技术栈项目中验证且无冲突，自动归入 L1 技术栈经验包。';
  }
  if (/conflict/i.test(trimmed) || actionKind === 'resolve_conflict') {
    return '发现同域新旧规则冲突，需要你二选一裁决。';
  }
  if (/hardening card/i.test(trimmed) || actionKind === 'spawn_hardening_card') {
    return '派生改动业务仓库的工程加固卡片前，需要你确认。';
  }
  if (/revert|ghost/i.test(trimmed) || actionKind === 'reject_reverted') {
    return '关联改动已被 Git 回滚推翻，已作为幽灵经验静默过滤。';
  }
  if (/single[- ]repo|one repo/i.test(trimmed) || actionKind === 'reject_single_repo') {
    return '仅在单个项目中出现，暂不升格至跨项目经验包。';
  }
  if (/already covered/i.test(trimmed) || actionKind === 'reject_covered') {
    return '已被现有规则或自动化校验覆盖，无需重复记录。';
  }
  if (/one[- ]off/i.test(trimmed) || actionKind === 'reject_one_off') {
    return '属于一次性调整意见，已静默忽略。';
  }
  return localizeRuleReason(locale, trimmed);
}

export function localizeProseFatCoveredBy(locale: Locale, coveredBy: string): string {
  const key = coveredBy.trim().toLowerCase();
  const zh: Record<string, string> = {
    redline_config: '红线扫描器',
    lint_command: 'Lint 检查',
    typecheck: '类型检查',
    test_command: '自动化测试',
    verify_skill: '验货技能',
  };
  const en: Record<string, string> = {
    redline_config: 'Redline Scanner',
    lint_command: 'Lint Command',
    typecheck: 'Typecheck',
    test_command: 'Test Command',
    verify_skill: 'Verifier Skill',
  };
  return (locale === 'zh-CN' ? zh : en)[key] ?? coveredBy;
}

export function localizeProseFatReason(locale: Locale, reason: string, coveredBy: string): string {
  const trimmed = reason.trim();
  if (locale !== 'zh-CN') return trimmed;
  const patMatch = trimmed.match(/Redline Scanner pattern '([^']+)'/i);
  if (patMatch) {
    return `已由红线扫描模式「${patMatch[1]}」自动拦截。`;
  }
  if (/Formatting or lint constraint/i.test(trimmed) || coveredBy === 'lint_command') {
    return '格式或代码规范已由仓库 Lint 命令自动检查。';
  }
  if (/Static typing constraint/i.test(trimmed) || coveredBy === 'typecheck') {
    return '静态类型约束已由编译器或类型检查覆盖。';
  }
  if (/Test execution requirement/i.test(trimmed) || coveredBy === 'test_command') {
    return '测试执行要求已由仓库测试命令自动执行。';
  }
  if (/verify-<app>/i.test(trimmed) || coveredBy === 'verify_skill') {
    return '验货步骤已固化在项目验货技能中。';
  }
  return trimmed;
}

export function localizeRuleConflictSummary(locale: Locale, summary: string | null | undefined): string {
  if (!summary) return '';
  const trimmed = summary.trim();
  if (locale !== 'zh-CN') return trimmed;
  const oppMatch = trimmed.match(/^Opposite directive conflict on shared keywords \(([^)]+)\)$/i);
  if (oppMatch) {
    return `与现有规则指令方向相反（重叠关键词：${oppMatch[1]}）。`;
  }
  const mutualMatch = trimmed.match(/^Mutually exclusive preference conflict \(([^)]+)\)$/i);
  if (mutualMatch) {
    return `存在互斥偏好冲突（${mutualMatch[1]}）。`;
  }
  return trimmed;
}

export function localizeDecisionMeta(locale: Locale, raw: string): string {
  const trimmed = raw.trim();
  if (locale !== 'zh-CN' || !trimmed) return trimmed;
  const exactZh: Record<string, string> = {
    'Low': '低',
    'Medium': '中',
    'High': '高',
    'None': '无',
    'Zero': '零',
    'Minimal': '极小',
    'Bounded to current card': '仅限当前卡片范围',
    'Preserves existing branch/worktree for rework': '保留现有分支与工作树以便返工',
    'Clean card continues; conflicting card returns to rework': '干净卡片继续放行，冲突卡片退回返工',
    'No code deleted; requires explicit human direction': '不静默删代码，等待人工拍板',
    'Silently resolving contradicting product intents or protected boundaries risks regressions or data loss.':
      '若静默消解相互矛盾的产品意图或受保护边界，可能导致功能退化或数据丢失。',
    'Low: zero code deleted; original card worktree preserved intact.':
      '低：不删任何代码，原卡片工作树完整保留。',
    'Medium: supersedes conflicting hunks from earlier train item after explicit human sign-off.':
      '中：经人工拍板后，将覆盖合流车次中前序卡片的冲突片段。',
    'Contained to internal implementation; zero breaking public contract exposure.':
      '仅限内部实现改动，不破坏对外契约。',
    'Low: preserves existing callers and avoids emergency migration rollback.':
      '低：保留现有调用方兼容，避免紧急迁移回滚。',
    'High: requires downstream caller coordination or rollback plan if production contract breaks.':
      '高：若线上契约受损，需协同下游调用方或准备回滚方案。',
    'Overriding protected contracts can break live callers, require coordinated schema/API rollback, or force rework across dependent modules.':
      '强行覆盖受保护契约可能破坏线上调用方，导致需要协同回滚结构/接口或大范围返工。',
    'Isolated to upstream validation prototype; downstream assets stay untouched until locked.':
      '仅限上游验证原型范围，锁定前不会触碰下游资产。',
  };
  if (trimmed in exactZh) return exactZh[trimmed];

  // merge_train.blood: Conflicted files: <files> (Protected/Redline boundary touched | Contradicting product intent)
  const cfMatch = /^Conflicted files:\s*(.+?)\s*\(([^)]+)\)$/i.exec(trimmed);
  if (cfMatch) {
    const files = cfMatch[1];
    const reasonsZh = cfMatch[2]
      .replace(/Protected\/Redline boundary touched/gi, '触碰受保护/红线边界')
      .replace(/Contradicting product intent/gi, '核心产品意图冲突');
    return `冲突文件：${files}（${reasonsZh}）`;
  }
  // merge_train.blood: Affects [<files>] in train sandbox; must pass full verification before landing.
  const affMatch = /^Affects\s*\[([^\]]+)\]\s*in train sandbox; must pass full verification before landing\.?$/i.exec(trimmed);
  if (affMatch) {
    return `影响合流沙盒内的 [${affMatch[1]}]，落袋前必须通过完整验货。`;
  }
  // delivery_policy.blood: Protected path breaches (n): ... | Online-compat violations (m): ...
  if (/Protected path breaches|Online-compat violations/i.test(trimmed)) {
    return trimmed
      .replace(/Protected path breaches\s*\((\d+)\):/gi, '受保护路径越界（$1 处）：')
      .replace(/Online-compat violations\s*\((\d+)\):/gi, '线上兼容违规（$1 处）：')
      .replace(/\s*\|\s*/g, '；');
  }
  // delivery_policy.blood: <n> downstream asset(s) coupled to unvalidated hypothesis: <assets>
  const dsMatch = /^(\d+)\s+downstream asset\(s\) coupled to unvalidated hypothesis:\s*(.+)$/i.exec(trimmed);
  if (dsMatch) {
    return `${dsMatch[1]} 项下游资产依赖未验证假设：${dsMatch[2]}`;
  }
  // delivery_policy.blood: Shipping full implementation before locking '<hyp>' risks scrapping or rewriting: <assets>.
  const shipMatch = /^Shipping full implementation before locking '([^']+)' risks scrapping or rewriting:\s*(.+?)\.?$/i.exec(trimmed);
  if (shipMatch) {
    return `在锁定假设「${shipMatch[1]}」前推进全量实现，可能面临废弃或重写：${shipMatch[2]}。`;
  }
  // delivery_policy.blood: Minimal: protects <assets> from wasted full-scale rework.
  const minProtMatch = /^Minimal:\s*protects\s+(.+?)\s+from wasted full-scale rework\.?$/i.exec(trimmed);
  if (minProtMatch) {
    return `极小：保护 ${minProtMatch[1]}，避免盲目全量返工。`;
  }
  // delivery_policy.blood: High if hypothesis fails: may require reworking <assets>.
  const hypFailMatch = /^High if hypothesis fails:\s*may require reworking\s+(.+?)\.?$/i.exec(trimmed);
  if (hypFailMatch) {
    return `若假设不成立则风险高：可能需要返工 ${hypFailMatch[1]}。`;
  }

  if (/^High:\s*modifies protected boundary/i.test(trimmed)) {
    return '高：涉及受保护边界或核心契约。';
  }
  if (/^High:\s*touches protected/i.test(trimmed)) {
    return '高：触碰受保护路径或红线文件。';
  }
  if (/^Merge conflict between/i.test(trimmed)) {
    return trimmed
      .replace(/^Merge conflict between/i, '合并冲突涉及')
      .replace(/\band\b/g, '与');
  }
  if (/evict/i.test(trimmed) && /keep/i.test(trimmed)) {
    return '保留列车基线并剥离冲突卡返工（不删分支）';
  }
  if (/unvalidated|sunk cost/i.test(trimmed)) {
    return '若方向未验证即推进，可能产生返工与沉没成本。';
  }
  if (/rework|re-run|rerun/i.test(trimmed)) {
    return '仅触发受影响卡片的隔离返工与重验';
  }
  if (/no sunk cost/i.test(trimmed)) {
    return '无额外沉没成本';
  }
  if (/protected boundary/i.test(trimmed)) {
    return '涉及受保护边界，可能影响现有兼容契约';
  }
  if (/other cards/i.test(trimmed) && /unaffected|continue/i.test(trimmed)) {
    return '其余干净卡片不受影响，可继续放行';
  }
  if (/override/i.test(trimmed)) {
    return '按人工批准覆盖目标边界并重验合流';
  }
  return trimmed;
}

// --- AI Judge & Holdout Harness Semantic Localizers ---

export function localizeVerifiabilityTier(
  locale: Locale,
  tier: VerifiabilityTier | string | null | undefined,
): string {
  if (!tier) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    hard_oracle: '硬客观',
    floor_plus_taste: '底线 + 品味',
    open_exploratory: '开放探索',
  };
  const mapEn: Record<string, string> = {
    hard_oracle: 'Hard Oracle',
    floor_plus_taste: 'Floor + Taste',
    open_exploratory: 'Open Exploratory',
  };
  return (zh ? mapZh : mapEn)[tier] ?? tier;
}

export function localizeJudgeMode(
  locale: Locale,
  mode: JudgeMode | string | null | undefined,
): string {
  if (!mode) return '';
  const zh = locale === 'zh-CN';
  if (mode === 'metric_hillclimb') return zh ? '量化爬坡' : 'Metric Hill-Climb';
  return zh ? '二值判分' : 'Binary';
}

export function localizeJudgeSelfCheckStatus(
  locale: Locale,
  status: JudgeSelfCheckStatus | string | null | undefined,
): string {
  if (!status) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    pending: '待自检',
    passed: '已证可判红',
    failed_fake_green: '假绿已拦截',
  };
  const mapEn: Record<string, string> = {
    pending: 'Pending',
    passed: 'Able-to-Fail Proved',
    failed_fake_green: 'Fake-Green Blocked',
  };
  return (zh ? mapZh : mapEn)[status] ?? status;
}

export function localizeJudgeVerdict(
  locale: Locale,
  verdict: JudgeVerdict | string | null | undefined,
): string {
  if (!verdict) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    pass: '质检通过',
    reject_rework: '打回自修',
    cheat_blocked: '作弊拦截',
    awaiting_taste_signoff: '待品味拍板',
    awaiting_direction_lock: '待锁方向',
    max_rounds_exhausted: '超轮次停住',
    self_check_blocked: '裁判假绿拦截',
  };
  const mapEn: Record<string, string> = {
    pass: 'Judge Passed',
    reject_rework: 'Returned to Rework',
    cheat_blocked: 'Cheat Blocked',
    awaiting_taste_signoff: 'Awaiting Taste Sign-Off',
    awaiting_direction_lock: 'Awaiting Direction Lock',
    max_rounds_exhausted: 'Max Rounds Reached',
    self_check_blocked: 'Self-Check Blocked',
  };
  return (zh ? mapZh : mapEn)[verdict] ?? verdict;
}

export function localizeAntiCheatStatus(
  locale: Locale,
  status: AntiCheatStatus | string | null | undefined,
): string {
  if (!status) return '';
  const zh = locale === 'zh-CN';
  if (status === 'flagged') return zh ? '发现作弊风险' : 'Cheat Flagged';
  return zh ? '防作弊洁净' : 'Anti-Cheat Clean';
}

export function localizeAntiCheatViolationKind(
  locale: Locale,
  kind: AntiCheatViolationKind | string | null | undefined,
): string {
  if (!kind) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    hardcoded_special_case: '硬编码特判',
    test_weakened_or_skipped: '改弱或跳过测试',
    mock_instead_of_real: 'Mock 冒充真实逻辑',
    judge_dir_touched: '触碰隔离裁判目录',
    oracle_leak_attempt: '尝试读取盲测答案',
  };
  const mapEn: Record<string, string> = {
    hardcoded_special_case: 'Hardcoded Special Case',
    test_weakened_or_skipped: 'Test Weakened or Skipped',
    mock_instead_of_real: 'Mock Instead of Real',
    judge_dir_touched: 'Judge Directory Touched',
    oracle_leak_attempt: 'Oracle Leak Attempt',
  };
  return (zh ? mapZh : mapEn)[kind] ?? kind;
}

export function localizeJudgeAction(
  locale: Locale,
  action: JudgeOutcomeAction | string | null | undefined,
): string {
  if (!action) return '';
  const zh = locale === 'zh-CN';
  const mapZh: Record<string, string> = {
    keep_improved: '涨分留基线',
    rollback_regressed: '跌分已回滚',
    pass_release: '全绿放行',
    rework_feedback: '打回自修',
    pause_for_human: '暂停交人',
  };
  const mapEn: Record<string, string> = {
    keep_improved: 'Kept New Baseline',
    rollback_regressed: 'Rolled Back',
    pass_release: 'Released',
    rework_feedback: 'Sent to Rework',
    pause_for_human: 'Paused for Human',
  };
  return (zh ? mapZh : mapEn)[action] ?? action;
}

export function localizeFloorCheckLabel(
  locale: Locale,
  id: string,
  rawLabel: string,
): string {
  if (locale === 'en-US') return rawLabel;
  const mapZh: Record<string, string> = {
    zero_runtime_errors: '零控制台、页面或未处理运行时报错',
    no_layout_collapse: '无布局坍塌、溢出裁切或控件重叠',
    bilingual_no_residue: '中英双语闭环完整，无混杂残留文案',
    wcag_contrast: '深浅双主题均满足可读 WCAG 对比度',
    core_flow_regression_green: '核心用户流程与回归测试全部通过',
  };
  return mapZh[id] ?? rawLabel;
}
