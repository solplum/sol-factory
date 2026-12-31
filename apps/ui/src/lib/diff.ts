export type DiffLineKind = 'meta' | 'hunk' | 'add' | 'del' | 'context';

export interface DiffLine {
  kind: DiffLineKind;
  oldNum: number | null;
  newNum: number | null;
  text: string;
}

export interface DiffToken {
  text: string;
  colorVar: string | null;
}

const KEYWORD_SET = new Set([
  'import', 'export', 'from', 'const', 'let', 'var', 'function', 'return', 'if', 'else',
  'for', 'while', 'switch', 'case', 'break', 'continue', 'type', 'interface', 'struct',
  'enum', 'fn', 'pub', 'impl', 'match', 'async', 'await', 'try', 'catch', 'throw', 'new',
  'class', 'extends', 'true', 'false', 'null', 'undefined', 'None', 'Some', 'Ok', 'Err',
  'def', 'mut', 'where', 'in', 'as', 'use', 'mod', 'effect', 'perform', 'handle',
]);

export function parseUnifiedDiff(patch: string): DiffLine[] {
  if (!patch.trim()) return [];
  const rawLines = patch.replace(/\r\n/g, '\n').split('\n');
  const out: DiffLine[] = [];
  let oldNum = 0;
  let newNum = 0;

  for (const line of rawLines) {
    if (
      line.startsWith('diff --git ') ||
      line.startsWith('index ') ||
      line.startsWith('--- ') ||
      line.startsWith('+++ ') ||
      line.startsWith('new file mode ') ||
      line.startsWith('deleted file mode ')
    ) {
      out.push({ kind: 'meta', oldNum: null, newNum: null, text: line });
      continue;
    }

    const hunkMatch = line.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
    if (hunkMatch) {
      oldNum = Number(hunkMatch[1]);
      newNum = Number(hunkMatch[2]);
      out.push({ kind: 'hunk', oldNum: null, newNum: null, text: line });
      continue;
    }

    if (line.startsWith('+')) {
      out.push({ kind: 'add', oldNum: null, newNum: newNum++, text: line.slice(1) });
      continue;
    }
    if (line.startsWith('-')) {
      out.push({ kind: 'del', oldNum: oldNum++, newNum: null, text: line.slice(1) });
      continue;
    }
    if (line.startsWith(' ')) {
      out.push({ kind: 'context', oldNum: oldNum++, newNum: newNum++, text: line.slice(1) });
      continue;
    }
    out.push({ kind: 'meta', oldNum: null, newNum: null, text: line });
  }

  return out;
}

export function tokenizeCodeLine(code: string): DiffToken[] {
  const trimmed = code.trimStart();
  if (trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed.startsWith('/*')) {
    return [{ text: code, colorVar: 'var(--syntax-comment)' }];
  }

  const tokens: DiffToken[] = [];
  const regex =
    /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b(?=\()|\b[A-Za-z_][A-Za-z0-9_]*\b|\/\/.*$)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(code)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ text: code.slice(lastIndex, match.index), colorVar: null });
    }
    const word = match[0];
    if (word.startsWith('//')) {
      tokens.push({ text: word, colorVar: 'var(--syntax-comment)' });
    } else if (word.startsWith('"') || word.startsWith("'") || word.startsWith('`')) {
      tokens.push({ text: word, colorVar: 'var(--syntax-string)' });
    } else if (/^\d/.test(word)) {
      tokens.push({ text: word, colorVar: 'var(--syntax-number)' });
    } else if (KEYWORD_SET.has(word)) {
      tokens.push({ text: word, colorVar: 'var(--syntax-keyword)' });
    } else if (code[match.index + word.length] === '(') {
      tokens.push({ text: word, colorVar: 'var(--syntax-function)' });
    } else {
      tokens.push({ text: word, colorVar: null });
    }
    lastIndex = match.index + word.length;
  }

  if (lastIndex < code.length) {
    tokens.push({ text: code.slice(lastIndex), colorVar: null });
  }
  return tokens;
}

export function diffStats(lines: DiffLine[]): { added: number; deleted: number; files: number } {
  let added = 0;
  let deleted = 0;
  let files = 0;
  for (const line of lines) {
    if (line.kind === 'add') added += 1;
    else if (line.kind === 'del') deleted += 1;
    else if (line.kind === 'meta' && line.text.startsWith('diff --git ')) files += 1;
  }
  return { added, deleted, files };
}
