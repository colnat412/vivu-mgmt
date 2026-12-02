import { mergeIndex, type ImportMerge } from "./import-merges";

export const columnName = (index: number): string => {
  let value = index + 1,
    name = "";
  while (value > 0) {
    value--;
    name = String.fromCharCode(65 + (value % 26)) + name;
    value = Math.floor(value / 26);
  }
  return name;
};

/** Excel clipboard TSV supports quoted multiline cells and escaped quotes. */
export function parseClipboard(text: string): string[][] {
  if (text.length > 2_000_000) throw Error("fileLimit");
  const rows: string[][] = [[]];
  let cell = "",
    quoted = false;
  const push = () => {
    if (rows.length > 5000 || rows[rows.length - 1].length >= 64)
      throw Error("fileLimit");
    rows[rows.length - 1].push(cell);
    cell = "";
  };
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') {
        cell += '"';
        index++;
      } else if (quoted || cell === "") quoted = !quoted;
      else cell += char;
    } else if (!quoted && char === "\t") push();
    else if (!quoted && (char === "\n" || char === "\r")) {
      push();
      rows.push([]);
      if (char === "\r" && text[index + 1] === "\n") index++;
    } else cell += char;
  }
  if (quoted) throw Error("fileInvalid");
  push();
  if (rows.length > 1 && rows.at(-1)?.length === 1 && rows.at(-1)?.[0] === "")
    rows.pop();
  return rows;
}

export function pasteCells(
  rows: string[][],
  row: number,
  column: number,
  pasted: string[][],
  columns: number,
  merges: ImportMerge[] = [],
) {
  // A paste must fit in the selected sheet; never silently truncate data.
  if (
    row + pasted.length > rows.length ||
    pasted.some((cells) => column + cells.length > columns)
  )
    throw Error("pasteBounds");
  const merged = mergeIndex(merges);
  pasted.forEach((cells, rowOffset) =>
    cells.forEach((value, columnOffset) => {
      const targetRow = row + rowOffset,
        targetColumn = column + columnOffset;
      const merge = merged.get(`${targetRow}:${targetColumn}`);
      if (
        value &&
        merge &&
        (merge.top !== targetRow || merge.left !== targetColumn)
      )
        throw Error("pasteMerged");
    }),
  );
  return rows.map((cells, index) => {
    const source = pasted[index - row];
    if (!source) return cells;
    const next = Array.from({ length: columns }, (_, at) => cells[at] ?? "");
    source.forEach((value, at) => {
      next[column + at] = value;
    });
    return next;
  });
}
