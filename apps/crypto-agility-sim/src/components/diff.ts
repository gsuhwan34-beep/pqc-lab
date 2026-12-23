import type { CodeDiff } from '../types/simulator';

export interface DiffLine {
  type: 'same' | 'removed' | 'added';
  text: string;
  before?: number;
  after?: number;
}

function toLines(source: string): string[] {
  const trimmed = source.replace(/\s+$/u, '');
  return trimmed === '' ? [] : trimmed.split(/\r?\n/u);
}

/** 줄 단위 LCS. 스니펫 길이가 짧아 O(n·m) 표로 충분하다. */
export function diffLines(beforeSource: string, afterSource: string): DiffLine[] {
  const before = toLines(beforeSource);
  const after = toLines(afterSource);
  const table = Array.from({ length: before.length + 1 }, () =>
    new Array<number>(after.length + 1).fill(0),
  );
  for (let i = before.length - 1; i >= 0; i--) {
    for (let j = after.length - 1; j >= 0; j--) {
      table[i][j] =
        before[i] === after[j]
          ? table[i + 1][j + 1] + 1
          : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < before.length || j < after.length) {
    if (i < before.length && j < after.length && before[i] === after[j]) {
      lines.push({ type: 'same', text: before[i], before: ++i, after: ++j });
    } else if (j >= after.length || (i < before.length && table[i + 1][j] >= table[i][j + 1])) {
      lines.push({ type: 'removed', text: before[i], before: ++i });
    } else {
      lines.push({ type: 'added', text: after[j], after: ++j });
    }
  }
  return lines;
}

export type TokenType = 'plain' | 'comment' | 'string' | 'keyword' | 'number';

export interface Token {
  type: TokenType;
  text: string;
}

const COMMENT: Record<CodeDiff['language'], string | null> = {
  typescript: '\\/\\/.*$|\\/\\*.*?\\*\\/',
  yaml: '#.*$',
  nginx: '#.*$',
  sql: '--.*$',
  json: null,
};

const KEYWORDS: Record<CodeDiff['language'], string | null> = {
  typescript:
    'import|from|export|const|let|return|await|async|function|if|else|switch|case|default|new|throw|type|interface|for|of|true|false|null|undefined',
  yaml: 'true|false|null',
  nginx: 'server|location|include|on|off',
  sql: 'ALTER|TABLE|COLUMN|ADD|DROP|CREATE|INDEX|TYPE|MODIFY|NOT|NULL|DEFAULT|PRIMARY|KEY|SELECT|FROM|WHERE|JOIN|LEFT|ON|AND|OR|INSERT|INTO|VALUES|UPDATE|SET|USING|AS|UNION|ALL|VARCHAR|VARBINARY|TEXT|BLOB|BIGINT|INT|SMALLINT',
  json: 'true|false|null',
};

const patterns = new Map<CodeDiff['language'], RegExp>();

function patternFor(language: CodeDiff['language']): RegExp {
  const cached = patterns.get(language);
  if (cached) return cached;
  const keywords = KEYWORDS[language];
  const source = [
    `(?<comment>${COMMENT[language] ?? '(?!)'})`,
    `(?<string>'[^']*'|"[^"]*"|\`[^\`]*\`)`,
    `(?<keyword>${keywords ? `\\b(?:${keywords})\\b` : '(?!)'})`,
    '(?<number>\\b\\d[\\d_]*(?:\\.\\d+)?\\b)',
  ].join('|');
  const pattern = new RegExp(source, language === 'sql' ? 'giu' : 'gu');
  patterns.set(language, pattern);
  return pattern;
}

export function tokenize(text: string, language: CodeDiff['language']): Token[] {
  const tokens: Token[] = [];
  let cursor = 0;
  for (const match of text.matchAll(patternFor(language))) {
    if (match.index > cursor) tokens.push({ type: 'plain', text: text.slice(cursor, match.index) });
    const groups = match.groups ?? {};
    const type = (['comment', 'string', 'keyword', 'number'] as const).find(
      (name) => groups[name] !== undefined,
    );
    tokens.push({ type: type ?? 'plain', text: match[0] });
    cursor = match.index + match[0].length;
  }
  if (cursor < text.length) tokens.push({ type: 'plain', text: text.slice(cursor) });
  return tokens;
}
