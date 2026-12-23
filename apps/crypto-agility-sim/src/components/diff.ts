export interface Piece {
  text: string;
  changed: boolean;
}

export interface DiffLine {
  type: 'same' | 'removed' | 'added';
  text: string;
  /** 짝이 되는 줄과 비교해 실제로 달라진 낱말을 나눈 결과 */
  pieces?: Piece[];
}

type Step<T> = { type: DiffLine['type']; value: T };

/** LCS 비교. 스니펫이 짧아 O(n·m) 표로 충분하다. */
function compare<T>(before: T[], after: T[]): Step<T>[] {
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

  const steps: Step<T>[] = [];
  let i = 0;
  let j = 0;
  while (i < before.length || j < after.length) {
    if (i < before.length && j < after.length && before[i] === after[j]) {
      steps.push({ type: 'same', value: before[i] });
      i++;
      j++;
    } else if (j >= after.length || (i < before.length && table[i + 1][j] >= table[i][j + 1])) {
      steps.push({ type: 'removed', value: before[i++] });
    } else {
      steps.push({ type: 'added', value: after[j++] });
    }
  }
  return steps;
}

function toLines(source: string): string[] {
  const trimmed = source.replace(/\s+$/u, '');
  return trimmed === '' ? [] : trimmed.split(/\r?\n/u);
}

export function diffLines(before: string, after: string): DiffLine[] {
  const lines: DiffLine[] = compare(toLines(before), toLines(after)).map(({ type, value }) => ({
    type,
    text: value,
  }));
  for (const hunk of hunks(lines)) pairLines(hunk);
  return lines;
}

/** 이어진 변경 줄 묶음. */
function hunks(lines: DiffLine[]): DiffLine[][] {
  const groups: DiffLine[][] = [];
  let open = false;
  for (const line of lines) {
    if (line.type === 'same') {
      open = false;
      continue;
    }
    if (!open) groups.push([]);
    groups[groups.length - 1].push(line);
    open = true;
  }
  return groups;
}

/** 고친 줄 수. 한 줄을 다른 한 줄로 바꾸면 1로 센다. */
export function changedLineCount(lines: DiffLine[]): number {
  return hunks(lines).reduce((sum, hunk) => {
    const removed = hunk.filter((line) => line.type === 'removed').length;
    return sum + Math.max(removed, hunk.length - removed);
  }, 0);
}

const words = (text: string): string[] => text.match(/[\w$-]+|\s+|[^\w\s$-]/gu) ?? [];

/** 가장 비슷한 줄부터 짝지어, 달라진 낱말만 진하게 표시할 수 있게 한다. */
function pairLines(hunk: DiffLine[]): void {
  const removed = hunk.filter((line) => line.type === 'removed');
  const added = hunk.filter((line) => line.type === 'added');
  const pairs = removed
    .flatMap((before) =>
      added.map((after) => {
        const steps = compare(words(before.text), words(after.text));
        const shared = steps
          .filter((step) => step.type === 'same')
          .reduce((sum, step) => sum + step.value.trim().length, 0);
        const longest = Math.max(before.text.trim().length, after.text.trim().length);
        return { before, after, steps, score: shared / longest };
      }),
    )
    .filter((pair) => pair.score >= 0.3)
    .sort((a, b) => b.score - a.score);

  for (const { before, after, steps } of pairs) {
    if (before.pieces || after.pieces) continue;
    before.pieces = toPieces(steps, 'removed');
    after.pieces = toPieces(steps, 'added');
  }
}

/** 한쪽 줄에 해당하는 낱말만 모으고, 이웃한 변경은 하나로 합친다. */
function toPieces(steps: Step<string>[], side: 'removed' | 'added'): Piece[] {
  const pieces: Piece[] = [];
  for (const { type, value } of steps) {
    if (type !== 'same' && type !== side) continue;
    const changed = type === side;
    const last = pieces[pieces.length - 1];
    if (last?.changed === changed) last.text += value;
    else pieces.push({ text: value, changed });
  }
  return pieces;
}
