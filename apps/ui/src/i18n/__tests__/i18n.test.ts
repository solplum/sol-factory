import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  DICTIONARIES,
  LOCALE_STORAGE_KEY,
  setActiveLocaleRef,
  tCurrent,
  translate,
  type MessageKey,
} from '@/i18n';
import { computeThroughputMultiplier, formatRelativeTime } from '@/lib/format';
import { useFactoryStore } from '@/store/factoryStore';

const SRC_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const ALLOWED_JSX_TEXT = new Set([
  'Sol Software Factory',
  '⌘K',
  'ESC',
  'H.264 206',
  'sol-factory-daemon',
  '~/.sol-factory/themes/',
  'AGENTS.md',
  'autoCommit',
  'autoPush',
  'openPr',
  '⇄',
  '中',
  'EN',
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
    expect(translate('zh-CN', 'map.waitForYes', { count: 3 })).toBe('3 项待你放行');

    expect(formatRelativeTime(Date.now() - 2_000, 'en-US')).toBe('just now');
    expect(formatRelativeTime(Date.now() - 2_000, 'zh-CN')).toBe('刚刚');
    expect(computeThroughputMultiplier([{ count: 2 }, { count: 4 }], 'en-US')).toBe('3.0/d');
    expect(computeThroughputMultiplier([{ count: 2 }, { count: 4 }], 'zh-CN')).toBe('3.0/天');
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
