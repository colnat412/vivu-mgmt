export interface ImportMerge {
  top: number;
  left: number;
  bottom: number;
  right: number;
}

export function parseMergeRange(ref: string): ImportMerge {
  const match = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(ref);
  if (!match) throw Error("fileInvalid");
  const column = (name: string) =>
    [...name].reduce((sum, char) => sum * 26 + char.charCodeAt(0) - 64, 0) - 1;
  const range = {
    top: Number(match[2]) - 1,
    left: column(match[1]),
    bottom: Number(match[4]) - 1,
    right: column(match[3]),
  };
  if (
    range.top < 0 ||
    range.left < 0 ||
    range.bottom < range.top ||
    range.right < range.left
  )
    throw Error("fileInvalid");
  if (range.bottom >= 5000 || range.right >= 64) throw Error("fileLimit");
  return range;
}

export function mergeIndex(merges: ImportMerge[] = []) {
  const cells = new Map<string, ImportMerge>();
  for (const merge of merges) {
    for (let row = merge.top; row <= merge.bottom; row++) {
      for (let column = merge.left; column <= merge.right; column++) {
        const key = `${row}:${column}`;
        if (cells.has(key)) throw Error("fileInvalid");
        cells.set(key, merge);
        if (cells.size > 100_000) throw Error("fileLimit");
      }
    }
  }
  return cells;
}

/** Page boundaries must never cut through a vertically merged cell. */
export function sheetPages(
  rowCount: number,
  merges: ImportMerge[] = [],
  size = 20,
) {
  const pages: { start: number; end: number }[] = [];
  for (let start = 0; start < rowCount;) {
    let end = Math.min(start + size, rowCount);
    for (;;) {
      const expanded = merges.reduce(
        (last, merge) =>
          merge.top < last && merge.bottom >= last
            ? Math.max(last, merge.bottom + 1)
            : last,
        end,
      );
      if (expanded === end) break;
      if (expanded >= rowCount) {
        end = rowCount;
        break;
      }
      end = Math.min(expanded, rowCount);
    }
    pages.push({ start, end });
    start = end;
  }
  return pages;
}
