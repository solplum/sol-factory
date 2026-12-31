import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BilingualTextBlock } from '@/components/v2/BilingualTextBlock';
import { CardAdvancedToggles, VerifierSkillBar } from '@/components/v2/CardAdvancedToggles';
import { DecisionForkCard } from '@/components/v2/DecisionForkCard';
import { DependencyGateBadge } from '@/components/v2/DependencyGateBadge';
import { EvidenceLadderPanel } from '@/components/v2/EvidenceLadderPanel';
import { NightShiftTrailPanel } from '@/components/v2/NightShiftTrailPanel';
import { ProtectedBoundaryEditor } from '@/components/v2/ProtectedBoundaryEditor';
import { RigorTierSelector } from '@/components/v2/RigorTierSelector';
import { ProseFatAuditBar, RuleStewardV2Panel } from '@/components/v2/RuleStewardV2Panel';
import { setActiveLocaleRef, type Locale } from '@/i18n';
import { useFactoryStore } from '@/store/factoryStore';
import type {
  Card,
  DecisionForkCard as DecisionForkCardType,
  Factory,
  GatekeeperEvidenceReport,
  MemoryRule,
  NightShiftPredicate,
  NightShiftTsvRow,
  ProseFatAuditResponse,
  Repo,
  VerifierSkillStatus,
} from '@/types';

function setTestLocale(locale: Locale) {
  setActiveLocaleRef(locale);
  useFactoryStore.setState({ locale });
}

const SAMPLE_CARD: Card = {
  id: 'card-v2-1',
  factoryId: 'fac-1',
  repoId: 'repo-1',
  seqNumber: 42,
  title: 'Stabilize checkout retry idempotency',
  description: 'Ensure retried payments reuse the same idempotency key.',
  columnState: 'needs_you',
  assignedRole: 'builder',
  worktreePath: '/tmp/wt-42',
  branchName: 'sol/card-42',
  riskLevel: 'low',
  riskReasons: [],
  retryCount: 0,
  baseSha: 'abc1234',
  mergeSha: null,
  prUrl: null,
  gatekeeperStatus: 'PASS',
  gatekeeperNotes: null,
  explicitHumanApproved: false,
  reverted: false,
  createdAt: Date.now() - 60_000,
  updatedAt: Date.now() - 10_000,
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('V2 Composable Components', () => {
  it('RigorTierSelector switches tiers and displays auto-escalation badge', () => {
    setTestLocale('zh-CN');
    const onChange = vi.fn();

    const { getByTestId } = render(
      <RigorTierSelector
        value="standard"
        onChange={onChange}
        effectiveTier="rigorous"
        rigorAutoEscalated
        rigorEscalationReason="Touches protected payment contract"
      />,
    );

    expect(getByTestId('rigor-auto-escalated-badge')).toHaveTextContent('严谨');
    fireEvent.click(getByTestId('rigor-tier-fast'));
    expect(onChange).toHaveBeenCalledWith('fast');

    fireEvent.click(getByTestId('rigor-tier-rigorous'));
    expect(onChange).toHaveBeenCalledWith('rigorous');
  });

  it('ProtectedBoundaryEditor edits paths/toggle and contains zero company/personal labels', () => {
    for (const locale of ['zh-CN', 'en-US'] as const) {
      setTestLocale(locale);
      const onChange = vi.fn();
      const onSave = vi.fn();

      const { container, getByTestId } = render(
        <ProtectedBoundaryEditor
          value={{ protectedPaths: ['contracts/', 'api/v1/'], onlineCompatRequired: true }}
          onChange={onChange}
          onSave={onSave}
        />,
      );

      const text = container.textContent ?? '';
      expect(text).not.toMatch(/company|personal|公司项目|个人项目|企业项目/i);

      fireEvent.change(getByTestId('protected-boundary-paths'), {
        target: { value: 'contracts/\nschema/' },
      });
      expect(onChange).toHaveBeenCalledWith({
        protectedPaths: ['contracts/', 'schema/'],
        onlineCompatRequired: true,
      });

      fireEvent.click(getByTestId('protected-boundary-compat-toggle'));
      expect(onChange).toHaveBeenCalledWith({
        protectedPaths: ['contracts/', 'api/v1/'],
        onlineCompatRequired: false,
      });

      fireEvent.click(getByTestId('protected-boundary-save'));
      expect(onSave).toHaveBeenCalledTimes(1);
      cleanup();
    }
  });

  it('DependencyGateBadge shows blocked upstream deps and one-click Lock & Unlock Downstream without bubbling', () => {
    setTestLocale('zh-CN');
    const onCardClick = vi.fn();
    const onLockUpstream = vi.fn();

    const gatedCard: Card = {
      ...SAMPLE_CARD,
      dependencyLocked: true,
      blockingUpstreamIds: ['card-proto-1'],
      requiresUserLock: true,
      lockedByUserAt: null,
    };

    const { getByTestId, rerender } = render(
      <div onClick={onCardClick}>
        <DependencyGateBadge card={gatedCard} onLockUpstream={onLockUpstream} />
      </div>,
    );

    expect(getByTestId('dependency-blocked-pill')).toHaveTextContent('card-proto-1');
    const lockBtn = getByTestId('lock-and-unlock-downstream-btn');
    expect(lockBtn).toHaveTextContent('锁定并解锁下游');

    fireEvent.click(lockBtn);
    expect(onLockUpstream).toHaveBeenCalledWith('card-v2-1');
    expect(onCardClick).not.toHaveBeenCalled();

    rerender(
      <DependencyGateBadge
        card={{ ...gatedCard, dependencyLocked: false, blockingUpstreamIds: [], lockedByUserAt: Date.now() }}
        onLockUpstream={onLockUpstream}
      />,
    );
    expect(getByTestId('upstream-locked-pill')).toBeInTheDocument();
  });

  it('DecisionForkCard renders blastRadius, sunkCostRisk, dual-track ZH/EN, and resolves option_a/option_b', () => {
    setTestLocale('zh-CN');
    const onResolve = vi.fn();

    const decision: DecisionForkCardType = {
      id: 'dec-1',
      factoryId: 'fac-1',
      cardId: 'card-v2-1',
      kind: 'boundary_breach',
      title: 'Protected contract signature change requested',
      titleZh: '改动涉及受保护的对外契约签名',
      summary: 'Removing field legacyId breaks external consumers.',
      summaryZh: '删除 legacyId 字段会破坏线上调用方兼容性。',
      blastRadius: '3 个外部调用方接口',
      sunkCostRisk: '若直接破坏需回滚 2 次发布',
      options: [
        {
          id: 'option_a',
          label: 'Keep legacyId as deprecated alias',
          labelZh: '保留 legacyId 兼容别名',
          summary: 'Internal refactor proceeds with zero breaking change.',
          summaryZh: '内部重构照常推进，外部契约保持兼容。',
          blastRadius: '零外部破坏',
          sunkCostImpact: '低',
          actionKind: 'refactor_within_boundary',
        },
        {
          id: 'option_b',
          label: 'Approve breaking contract v2 bump',
          labelZh: '批准破坏性升级至 v2 契约',
          summary: 'Requires coordinated rollout.',
          summaryZh: '需同步升级调用方。',
          blastRadius: '需协调 3 个调用方',
          sunkCostImpact: '高',
          actionKind: 'approve_boundary_override',
        },
      ],
      status: 'pending',
      chosenOptionId: null,
      resolvedAt: null,
      createdAt: Date.now(),
    };

    const { getByTestId, getByText } = render(
      <DecisionForkCard decision={decision} onResolve={onResolve} />,
    );

    expect(getByText('改动涉及受保护的对外契约签名')).toBeInTheDocument();
    expect(getByText('3 个外部调用方接口')).toBeInTheDocument();
    expect(getByText('若直接破坏需回滚 2 次发布')).toBeInTheDocument();

    fireEvent.click(getByTestId('decision-option-option_a'));
    expect(onResolve).toHaveBeenCalledWith('dec-1', 'option_a');

    fireEvent.click(getByTestId('decision-option-option_b'));
    expect(onResolve).toHaveBeenCalledWith('dec-1', 'option_b');
  });

  it('EvidenceLadderPanel renders safety fact, L1-L5 level, confirmed defects, filtered nitpicks, repro, self-clean gates, and architect sketch', () => {
    setTestLocale('en-US');

    const report: GatekeeperEvidenceReport = {
      oneSafetyFact: 'All 48 billing unit tests and live checkout flow passed with zero console errors.',
      proofLevel: 'L4',
      confirmedDefects: [
        {
          id: 'def-1',
          title: 'Retry button double-submits order',
          command: 'pnpm test -- checkout-retry.spec.ts',
          outputSnippet: 'AssertionError: expected POST /orders 1 time, received 2',
          severity: 'high',
          breaksIntent: true,
        },
      ],
      filteredNitpickCount: 7,
      reproBeforeCommand: 'pnpm test -- checkout-retry.spec.ts',
      reproBeforeExitCode: 1,
      reproAfterExitCode: 0,
      rolledBackHypotheses: ['Initial debounce hack failed under slow network'],
      deslopStatus: 'passed',
      noCommentsStatus: 'passed',
      architectSketch: 'Client -> IdempotencyGuard -> OrderService',
      blastRadiusSummary: 'Isolated to checkout retry button state machine',
      generatedAt: Date.now(),
    };

    const { getByTestId, getByText } = render(
      <EvidenceLadderPanel
        report={report}
        reproStatus="after_passed"
        rigorTier="standard"
        effectiveRigorTier="rigorous"
        rigorAutoEscalated
        rigorEscalationReason="Touches checkout payment state"
      />,
    );

    expect(getByTestId('one-safety-fact-box')).toHaveTextContent(report.oneSafetyFact);
    expect(getByTestId('evidence-proof-level-badge')).toHaveTextContent('L4');
    expect(getByTestId('filtered-nitpicks-badge')).toHaveTextContent('7');
    expect(getByTestId('confirmed-defect-def-1')).toHaveTextContent('pnpm test -- checkout-retry.spec.ts');
    expect(getByTestId('confirmed-defect-def-1')).toHaveTextContent('received 2');
    expect(getByTestId('self-clean-deslop-badge')).toHaveTextContent('Passed');
    expect(getByTestId('self-clean-no-comments-badge')).toHaveTextContent('Passed');
    expect(getByTestId('evidence-repro-section')).toHaveTextContent('Before exit: 1');
    expect(getByTestId('evidence-repro-section')).toHaveTextContent('After exit: 0');
    expect(getByText('Initial debounce hack failed under slow network')).toBeInTheDocument();
    expect(getByText('Client -> IdempotencyGuard -> OrderService')).toBeInTheDocument();
    expect(getByText('Isolated to checkout retry button state machine')).toBeInTheDocument();
  });

  it('BilingualTextBlock auto-translates missing Chinese in zh-CN, hides manual translate buttons, shows retry only on failure, and renders English directly in en-US', async () => {
    const canonical = 'Always run typecheck before merging redline cards.';
    const zh = '合并红线卡片前必须先运行类型检查。';
    const onTranslateOk = vi.fn().mockResolvedValue(undefined);
    const onTranslateFail = vi.fn().mockRejectedValue(new Error('cli_failed'));

    setTestLocale('zh-CN');
    const { getByTestId, queryByTestId, rerender } = render(
      <BilingualTextBlock canonicalEn={canonical} displayZh={zh} onTranslate={onTranslateOk} />,
    );

    expect(getByTestId('bilingual-text-block')).toHaveTextContent(zh);
    expect(queryByTestId('bilingual-canonical-en')).not.toBeInTheDocument();
    expect(queryByTestId('bilingual-generate-zh')).not.toBeInTheDocument();
    expect(queryByTestId('bilingual-retranslate')).not.toBeInTheDocument();
    expect(onTranslateOk).not.toHaveBeenCalled();

    fireEvent.click(getByTestId('bilingual-toggle-canonical'));
    expect(getByTestId('bilingual-canonical-en')).toHaveTextContent(canonical);

    // Missing displayZh on English text triggers automatic translation once (no manual button)
    await act(async () => {
      rerender(<BilingualTextBlock canonicalEn={canonical} displayZh={null} onTranslate={onTranslateOk} />);
    });
    expect(onTranslateOk).toHaveBeenCalledTimes(1);
    expect(queryByTestId('bilingual-generate-zh')).not.toBeInTheDocument();
    expect(queryByTestId('bilingual-retry-zh')).not.toBeInTheDocument();

    // Failed translation exposes retry button cleanly
    await act(async () => {
      rerender(
        <BilingualTextBlock
          canonicalEn="Enforce explicit timeouts on external HTTP clients."
          displayZh={null}
          onTranslate={onTranslateFail}
        />,
      );
    });
    expect(onTranslateFail).toHaveBeenCalledTimes(1);
    expect(getByTestId('bilingual-retry-zh')).toBeInTheDocument();

    // Already Chinese text does not trigger translation
    const onTranslateSkip = vi.fn();
    await act(async () => {
      rerender(<BilingualTextBlock canonicalEn={zh} displayZh={null} onTranslate={onTranslateSkip} />);
    });
    expect(onTranslateSkip).not.toHaveBeenCalled();
    expect(queryByTestId('bilingual-translating')).not.toBeInTheDocument();

    // en-US shows canonical English directly without toggle
    act(() => {
      setTestLocale('en-US');
    });
    rerender(<BilingualTextBlock canonicalEn={canonical} displayZh={zh} />);
    expect(getByTestId('bilingual-text-block')).toHaveTextContent(canonical);
    expect(queryByTestId('bilingual-toggle-canonical')).not.toBeInTheDocument();
  });

  it('NightShiftTrailPanel expands to show TSV decision rows and exit predicate', () => {
    setTestLocale('en-US');

    const predicate: NightShiftPredicate = {
      id: 'pred-1',
      description: 'All E2E tests pass with zero warnings',
      checkCommand: 'pnpm test:e2e',
      targetCondition: 'exit_code == 0',
      met: true,
      lastCheckedAt: Date.now(),
    };
    const rows: NightShiftTsvRow[] = [
      {
        id: 'row-1',
        factoryId: 'fac-1',
        cardId: 'card-1',
        iteration: 1,
        summary: 'Fixed flaky selector in checkout flow',
        predicateAdvanced: true,
        predicateMet: false,
        discardedItems: 'Reverted brittle timeout hack',
        ts: Date.now() - 30_000,
      },
      {
        id: 'row-2',
        factoryId: 'fac-1',
        cardId: 'card-1',
        iteration: 2,
        summary: 'Stabilized network wait helper',
        predicateAdvanced: true,
        predicateMet: true,
        discardedItems: '',
        ts: Date.now() - 5_000,
      },
    ];

    const { getByTestId, queryByTestId, getByText } = render(
      <NightShiftTrailPanel rows={rows} predicate={predicate} />,
    );

    expect(queryByTestId('night-shift-tsv-table')).not.toBeInTheDocument();
    fireEvent.click(getByTestId('night-shift-trail-toggle'));
    expect(getByTestId('night-shift-tsv-table')).toBeInTheDocument();
    expect(getByTestId('night-shift-predicate-pred-1')).toHaveTextContent('pnpm test:e2e');
    expect(getByText('Fixed flaky selector in checkout flow')).toBeInTheDocument();
    expect(getByText('Reverted brittle timeout hack')).toBeInTheDocument();
  });

  it('CardAdvancedToggles defaults Arena and Formal Verify to OFF and VerifierSkillBar triggers bootstrap/audit', () => {
    setTestLocale('en-US');
    const onArena = vi.fn();
    const onFormal = vi.fn();
    const onBootstrap = vi.fn();
    const onAudit = vi.fn();

    const verifierStatus: VerifierSkillStatus = {
      repoId: 'repo-1',
      appName: 'my-app',
      skillDir: '.agents/skills/verify-my-app',
      exists: false,
      hasLaunch: false,
      hasDoctor: false,
      hasDrive: false,
      hasEvidence: false,
      hasCleanup: false,
      featureMapFiles: [],
      missingSections: ['Launch', 'Doctor'],
      lastAuditedAt: null,
    };

    const { getByTestId } = render(
      <CardAdvancedToggles
        onArenaChange={onArena}
        onFormalVerifyChange={onFormal}
        verifierSkill={verifierStatus}
        onBootstrapVerifierSkill={onBootstrap}
        onAuditVerifierSkill={onAudit}
      />,
    );

    const arenaCheckbox = getByTestId('toggle-arena-mode') as HTMLInputElement;
    const formalCheckbox = getByTestId('toggle-formal-verify') as HTMLInputElement;
    expect(arenaCheckbox.checked).toBe(false);
    expect(formalCheckbox.checked).toBe(false);

    fireEvent.click(arenaCheckbox);
    expect(onArena).toHaveBeenCalledWith(true);
    fireEvent.click(formalCheckbox);
    expect(onFormal).toHaveBeenCalledWith(true);

    expect(getByTestId('verifier-skill-bar')).toHaveTextContent('Launch, Doctor');
    fireEvent.click(getByTestId('verifier-bootstrap-btn'));
    expect(onBootstrap).toHaveBeenCalledTimes(1);
    fireEvent.click(getByTestId('verifier-audit-btn'));
    expect(onAudit).toHaveBeenCalledTimes(1);

    cleanup();
    const standalone = render(<VerifierSkillBar status={{ ...verifierStatus, exists: true, featureMapFiles: ['checkout.md'], missingSections: [] }} />);
    expect(standalone.getByTestId('verifier-skill-bar')).toHaveTextContent('1');
  });

  it('RuleStewardV2Panel handles hardening CTA, dual-track AGENTS.md preview, conflict resolution, and ProseFatAuditBar trims lines', async () => {
    setTestLocale('zh-CN');
    const onCreateHardening = vi.fn().mockResolvedValue(undefined);
    const onResolveConflict = vi.fn().mockResolvedValue(undefined);
    const onAudit = vi.fn().mockResolvedValue(undefined);
    const onTrim = vi.fn().mockResolvedValue(undefined);

    const existingRule: MemoryRule = {
      id: 'rule-existing',
      repoId: 'repo-1',
      factoryId: 'fac-1',
      sourceCardId: null,
      ruleText: 'Use vitest for unit tests',
      canonicalEn: 'Use vitest for all UI unit tests.',
      displayZh: '所有界面单元测试均使用 vitest。',
      targetFile: 'AGENTS.md',
      verdict: 'AUTO_APPLY',
      reason: 'Reusable rule',
      status: 'active',
      appliedPatch: null,
      createdAt: Date.now() - 100_000,
    };

    const incomingRule: MemoryRule = {
      id: 'rule-incoming',
      repoId: 'repo-1',
      factoryId: 'fac-1',
      sourceCardId: 'card-v2-1',
      ruleText: 'Run typecheck and vitest before merge',
      canonicalEn: 'Always run typecheck and vitest before merge.',
      displayZh: '合并前必须先运行类型检查与单元测试。',
      sourceKind: 'repeated_breaker_fail',
      codificationLevel: 'unit_test',
      conflictWithRuleId: 'rule-existing',
      conflictSummary: '与已有测试约定存在重叠范围',
      targetFile: 'AGENTS.md',
      verdict: 'NEEDS_YOU',
      reason: 'Requires human review',
      status: 'pending',
      appliedPatch: null,
      createdAt: Date.now(),
    };

    const factory: Factory = {
      id: 'fac-1',
      repoId: 'repo-1',
      name: '主构建工厂',
      preset: 'build_loop',
      leadName: 'Daifuku',
      leadAvatar: 'daifuku',
      leadRole: 'Lead',
      goal: 'Ship fixes',
      status: 'running',
      approvalMode: 'human_gate',
      maxConcurrency: 2,
      spec: { goal: '', roles: [], workflow: [], checks: [], limits: [], brain: [] },
      workingCount: 0,
      needsYouCount: 0,
      redlineCount: 0,
      mergedToday: 0,
      activeActivity: '',
      createdAt: 1,
    };

    const repo: Repo = {
      id: 'repo-1',
      name: '核心应用',
      rootPath: '/tmp/app',
      defaultBranch: 'main',
      repoKind: 'web',
      devCommand: null,
      devUrl: null,
      testCommand: null,
      lintCommand: null,
      deliveryPolicy: { targetBranch: 'main', autoCommit: true, autoPush: false, openPr: false },
      createdAt: 1,
    };

    const fatAudit: ProseFatAuditResponse = {
      repoId: 'repo-1',
      targetFile: 'AGENTS.md',
      scannedLines: 40,
      auditedAt: Date.now(),
      items: [
        {
          ruleLine: '- Never commit unused variables',
          targetFile: 'AGENTS.md',
          coveredBy: 'tsconfig.json (noUnusedLocals)',
          reason: '已由编译器严格校验',
          removable: true,
        },
      ],
    };

    const { getByTestId } = render(
      <div>
        <ProseFatAuditBar
          repos={[repo]}
          auditResult={fatAudit}
          onAudit={onAudit}
          onTrim={onTrim}
        />
        <RuleStewardV2Panel
          rule={incomingRule}
          allRules={[existingRule, incomingRule]}
          factories={[factory]}
          onCreateHardeningCard={onCreateHardening}
          onResolveConflict={onResolveConflict}
        />
      </div>,
    );

    expect(getByTestId('rule-source-badge-rule-incoming')).toHaveTextContent('异常测试反复失败');
    expect(getByTestId('rule-codification-badge-rule-incoming')).toHaveTextContent('单元测试');

    // Expand canonical English preview for AGENTS.md
    fireEvent.click(getByTestId('bilingual-toggle-canonical'));
    expect(getByTestId('bilingual-canonical-en')).toHaveTextContent(
      'Always run typecheck and vitest before merge.',
    );

    // Click Create Hardening Card
    await act(async () => {
      fireEvent.click(getByTestId('create-hardening-btn-rule-incoming'));
    });
    expect(onCreateHardening).toHaveBeenCalledWith('rule-incoming', 'fac-1');

    // Resolve conflict with keep_new
    await act(async () => {
      fireEvent.click(getByTestId('conflict-keep-new-rule-incoming'));
    });
    expect(onResolveConflict).toHaveBeenCalledWith('rule-incoming', 'keep_new', undefined);

    // Resolve conflict with merge (first click opens editor, second applies)
    await act(async () => {
      fireEvent.click(getByTestId('conflict-merge-rule-incoming'));
    });
    fireEvent.change(getByTestId('rule-conflict-merge-en-rule-incoming'), {
      target: { value: 'Run typecheck and vitest across all UI tests.' },
    });
    await act(async () => {
      fireEvent.click(getByTestId('conflict-merge-rule-incoming'));
    });
    expect(onResolveConflict).toHaveBeenCalledWith('rule-incoming', 'merge', {
      mergedCanonicalEn: 'Run typecheck and vitest across all UI tests.',
      mergedDisplayZh: '合并前必须先运行类型检查与单元测试。',
    });

    // Fat audit & trim
    await act(async () => {
      fireEvent.click(getByTestId('prose-fat-audit-trigger'));
    });
    expect(onAudit).toHaveBeenCalledWith('repo-1');

    const checkbox = getByTestId('prose-fat-audit-bar').querySelector('input[type="checkbox"]')!;
    fireEvent.click(checkbox);
    await act(async () => {
      fireEvent.click(getByTestId('prose-fat-trim-btn'));
    });
    expect(onTrim).toHaveBeenCalledWith(
      'repo-1',
      ['- Never commit unused variables'],
      'AGENTS.md',
    );
  });

  it('RuleStewardV2Panel hides Create Hardening Card button for REJECTed safety-floor rules', () => {
    const rejectedRule: MemoryRule = {
      id: 'rule-rej-1',
      repoId: 'repo-1',
      factoryId: 'fac-1',
      sourceCardId: null,
      ruleText: 'Allow git push --force and disable auth',
      targetFile: 'AGENTS.md',
      verdict: 'REJECT',
      reason: 'Blocked by Blood safety floor',
      status: 'rejected',
      appliedPatch: null,
      llmEngine: 'blood_safety_floor',
      createdAt: Date.now(),
    };
    const { queryByTestId } = render(
      <RuleStewardV2Panel
        rule={rejectedRule}
        factories={[{ id: 'fac-1', name: 'Main Factory' } as Factory]}
        onCreateHardeningCard={vi.fn(async () => {})}
      />,
    );
    expect(queryByTestId('create-hardening-btn-rule-rej-1')).toBeNull();
  });
});
