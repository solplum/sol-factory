import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JudgeHealthPanel } from '@/components/JudgeHealthPanel';
import { NightShiftTrailPanel } from '@/components/v2/NightShiftTrailPanel';
import { setActiveLocaleRef } from '@/i18n';
import { useFactoryStore } from '@/store/factoryStore';
import type { JudgeReport, NightShiftTsvRow } from '@/types';

afterEach(() => {
  cleanup();
});

function setLocale(locale: 'zh-CN' | 'en-US') {
  setActiveLocaleRef(locale);
  useFactoryStore.setState({ locale });
}

const HILLCLIMB_REPORT: JudgeReport = {
  cardId: 'card-hc',
  repoId: 'repo-1',
  factoryId: 'fac-1',
  verifiabilityTier: 'hard_oracle',
  tierRationale: 'Quantitative metric scoring script configured',
  mode: 'metric_hillclimb',
  judgeDir: '/tmp/judges/card-hc',
  contract: {
    verifiabilityTier: 'hard_oracle',
    mode: 'metric_hillclimb',
    promotionCriteria: ['Public checks exit 0', 'Improve algo_score above baseline'],
    antiCheatRedlines: ['No hardcoded special cases'],
    selfCheckTriggerHint: 'POST /v1/cards/card-hc/judge/evaluate',
    floorChecks: [],
    requiresComparisonEvidence: false,
    nightShiftAutoLandAllowed: true,
    maxRounds: 3,
    metricName: 'algo_score',
    metricDirection: 'higher_is_better',
    targetScore: 90,
    baselineScore: 60,
  },
  selfCheck: {
    status: 'passed',
    ableToFailProved: true,
    probeMode: 'fault_injection',
    baselineExitCode: 0,
    faultExitCode: 1,
    baselineScore: 60,
    faultScore: null,
    summary: 'Able-to-fail proved via fault injection',
    checkedAt: 1000,
  },
  currentRound: 3,
  maxRounds: 3,
  latestVerdict: 'pass',
  antiCheatStatus: 'clean',
  baselineScore: 60,
  bestScore: 94,
  bestRef: 'abcdef123456',
  nightShiftAutoLandAllowed: true,
  readyForMergeTrain: true,
  tasteScoreOmittedReason: null,
  comparisonEvidenceNote: null,
  directionLocked: false,
  chosenDirection: null,
  rounds: [
    {
      round: 1,
      verdict: 'reject_rework',
      action: 'keep_improved',
      antiCheatStatus: 'clean',
      antiCheatFindings: [],
      publicPassed: true,
      holdoutPassed: true,
      floorPassed: null,
      score: 78.5,
      bestScoreBefore: 60,
      bestScoreAfter: 78.5,
      bestRef: 'aaa1111',
      rolledBackToRef: null,
      redactedClues: [],
      rawCommandForHuman: null,
      comparisonEvidenceNote: null,
      ts: 1001,
    },
    {
      round: 2,
      verdict: 'reject_rework',
      action: 'rollback_regressed',
      antiCheatStatus: 'clean',
      antiCheatFindings: [],
      publicPassed: true,
      holdoutPassed: true,
      floorPassed: null,
      score: 42,
      bestScoreBefore: 78.5,
      bestScoreAfter: 78.5,
      bestRef: 'aaa1111',
      rolledBackToRef: 'aaa1111',
      redactedClues: [],
      rawCommandForHuman: null,
      comparisonEvidenceNote: null,
      ts: 1002,
    },
    {
      round: 3,
      verdict: 'pass',
      action: 'pass_release',
      antiCheatStatus: 'clean',
      antiCheatFindings: [],
      publicPassed: true,
      holdoutPassed: true,
      floorPassed: null,
      score: 94,
      bestScoreBefore: 78.5,
      bestScoreAfter: 94,
      bestRef: 'abcdef123456',
      rolledBackToRef: null,
      redactedClues: [],
      rawCommandForHuman: null,
      comparisonEvidenceNote: null,
      ts: 1003,
    },
  ],
  updatedAt: 1003,
};

const TASTE_REPORT: JudgeReport = {
  ...HILLCLIMB_REPORT,
  cardId: 'card-taste',
  verifiabilityTier: 'floor_plus_taste',
  mode: 'binary',
  contract: {
    ...HILLCLIMB_REPORT.contract,
    verifiabilityTier: 'floor_plus_taste',
    mode: 'binary',
    requiresComparisonEvidence: true,
    nightShiftAutoLandAllowed: false,
    metricName: null,
    metricDirection: null,
    targetScore: null,
    baselineScore: null,
    floorChecks: [
      { id: 'zero_runtime_errors', label: 'Zero runtime errors', passed: true, detail: null },
      { id: 'wcag_contrast', label: 'WCAG contrast', passed: true, detail: null },
    ],
  },
  latestVerdict: 'awaiting_taste_signoff',
  baselineScore: null,
  bestScore: null,
  bestRef: null,
  nightShiftAutoLandAllowed: false,
  readyForMergeTrain: false,
  tasteScoreOmittedReason: 'No fake taste score',
  comparisonEvidenceNote: 'Before/after screenshots attached',
  rounds: [],
};

const CHEAT_REPORT: JudgeReport = {
  ...HILLCLIMB_REPORT,
  cardId: 'card-cheat',
  mode: 'binary',
  latestVerdict: 'cheat_blocked',
  antiCheatStatus: 'flagged',
  baselineScore: null,
  bestScore: null,
  bestRef: null,
  readyForMergeTrain: false,
  rounds: [
    {
      round: 1,
      verdict: 'cheat_blocked',
      action: 'rework_feedback',
      antiCheatStatus: 'flagged',
      antiCheatFindings: [
        {
          kind: 'hardcoded_special_case',
          filePath: 'calc.py',
          detail: 'Passed public checks but failed isolated holdout checks with hardcoded branches',
          evidenceSnippet: 'if x == 2: return 4',
        },
      ],
      publicPassed: true,
      holdoutPassed: false,
      floorPassed: null,
      score: null,
      bestScoreBefore: null,
      bestScoreAfter: null,
      bestRef: null,
      rolledBackToRef: null,
      redactedClues: [
        {
          category: 'holdout_check',
          label: 'Isolated holdout check failed',
          symptom: 'Mismatch on unseen input (redacted)',
          reproHint: 'Fix the root cause',
          redacted: true,
        },
      ],
      rawCommandForHuman: null,
      comparisonEvidenceNote: null,
      ts: 2001,
    },
  ],
};

describe('JudgeHealthPanel & NightShiftTrailPanel Judge integration', () => {
  it('renders hard_oracle hill-climb sparkline and rollback trajectory in zh-CN and en-US', () => {
    setLocale('zh-CN');
    const { rerender } = render(<JudgeHealthPanel report={HILLCLIMB_REPORT} />);
    expect(screen.getByTestId('judge-tier-badge').textContent).toBe('自动验收');
    expect(screen.getByTestId('judge-verdict-badge').textContent).toBe('检查通过');
    expect(screen.getByTestId('judge-hillclimb-sparkline')).toBeTruthy();
    expect(screen.getByTestId('judge-round-chip-2').textContent).toContain('跌分已回滚');
    expect(screen.getByTestId('judge-best-score').textContent).toContain('94');

    act(() => {
      setLocale('en-US');
    });
    rerender(<JudgeHealthPanel report={HILLCLIMB_REPORT} />);
    expect(screen.getByTestId('judge-tier-badge').textContent).toBe('Auto-verified');
    expect(screen.getByTestId('judge-round-chip-2').textContent).toContain('Rolled Back');
  });

  it('renders floor_plus_taste without fake score and shows Night Shift blocked badge', () => {
    setLocale('zh-CN');
    render(<JudgeHealthPanel report={TASTE_REPORT} />);
    expect(screen.getByTestId('judge-tier-badge').textContent).toBe('需人工看效果');
    expect(screen.getByTestId('judge-nightshift-badge').textContent).toContain('禁止夜间自动合并');
    expect(screen.getByTestId('judge-floor-taste-section').textContent).toContain('不做主观打分');
    expect(screen.getByTestId('judge-floor-taste-section').textContent).toContain('零控制台、页面或未处理运行时报错');
    expect(screen.getByTestId('judge-floor-taste-section').textContent).toContain('深浅双主题均满足可读 WCAG 对比度');
    expect(screen.queryByTestId('judge-hillclimb-sparkline')).toBeNull();
  });

  it('renders anti-cheat findings and redacted clues without leaking holdout source', () => {
    setLocale('zh-CN');
    render(<JudgeHealthPanel report={CHEAT_REPORT} />);
    expect(screen.getByTestId('judge-anticheat-badge').textContent).toBe('发现作弊风险');
    expect(screen.getByTestId('judge-anticheat-findings').textContent).toContain('硬编码特判');
    expect(screen.getByTestId('judge-redacted-clues').textContent).toContain('已脱敏 · 不含盲测源码');
  });

  it('supports locking direction on open_exploratory card', async () => {
    setLocale('zh-CN');
    const onLock = vi.fn().mockResolvedValue(undefined);
    const expReport: JudgeReport = {
      ...TASTE_REPORT,
      cardId: 'card-exp',
      verifiabilityTier: 'open_exploratory',
      latestVerdict: 'awaiting_direction_lock',
      directionLocked: false,
      chosenDirection: null,
    };
    render(
      <JudgeHealthPanel report={expReport} canLockDirection onLockDirection={onLock} />,
    );
    fireEvent.change(screen.getByTestId('judge-lock-direction-input'), {
      target: { value: 'Compact icon rail' },
    });
    fireEvent.click(screen.getByTestId('judge-lock-direction-btn'));
    await waitFor(() => {
      expect(onLock).toHaveBeenCalledWith('Compact icon rail');
    });
  });

  it('renders Judge pills inside NightShiftTrailPanel rows', () => {
    setLocale('zh-CN');
    const rows: NightShiftTsvRow[] = [
      {
        id: 'tsv-1',
        factoryId: 'fac-1',
        cardId: 'card-hc',
        iteration: 2,
        summary: 'Judge R2 rollback test',
        predicateAdvanced: false,
        predicateMet: false,
        discardedItems: 'rolled_back_to:aaa1111',
        verifiabilityTier: 'hard_oracle',
        judgeVerdict: 'reject_rework',
        judgeScore: 42,
        judgeBestScore: 78.5,
        judgeAction: 'rollback_regressed',
        ts: Date.now(),
      },
    ];
    render(<NightShiftTrailPanel rows={rows} defaultExpanded />);
    const table = screen.getByTestId('night-shift-tsv-table');
    expect(within(table).getByText('自动验收')).toBeTruthy();
    expect(within(table).getByText('跌分已回滚')).toBeTruthy();
    expect(within(table).getByText('得分 42')).toBeTruthy();
    expect(within(table).getByText('最佳 78.5')).toBeTruthy();
  });
});
