"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/base/components/ui/button";
import { Textarea } from "@/base/components/ui/textarea";
import { TemplateSelect } from "./template-select";
import {
  IMPORT_FIELDS,
  readDayHeading,
  type ImportSheet,
  type SheetMapping,
  type ImportField,
} from "../lib/template-import";
import { columnName, parseClipboard, pasteCells } from "../lib/import-grid";
import { mergeIndex, sheetPages } from "../lib/import-merges";

interface TemplateImportGridProps {
  sheet: ImportSheet;
  mapping: SheetMapping;
  onRowsChange: (rows: string[][]) => void;
  onFieldChange: (column: number, field: ImportField) => void;
}

export function TemplateImportGrid({
  sheet,
  mapping,
  onRowsChange,
  onFieldChange,
}: TemplateImportGridProps) {
  const t = useTranslations("templatesUI");
  const [active, setActive] = useState({ row: 0, column: 0 });
  const [editing, setEditing] = useState(false);
  const [page, setPage] = useState(0);
  const [error, setError] = useState("");
  const cells = useRef(new Map<string, HTMLTextAreaElement>());
  const focusRequested = useRef(false);
  const original = useRef("");
  const merged = useMemo(() => mergeIndex(sheet.merges), [sheet.merges]);
  const pages = useMemo(
    () => sheetPages(sheet.rows.length, sheet.merges),
    [sheet.rows.length, sheet.merges],
  );
  const visible = pages[page] ?? { start: 0, end: 0 };
  const address = `${columnName(active.column)}${active.row + 1}`;
  const value = sheet.rows[active.row]?.[active.column] ?? "";
  useEffect(() => {
    if (!focusRequested.current) return;
    focusRequested.current = false;
    cells.current.get(`${active.row}:${active.column}`)?.focus();
  }, [active, page]);
  const edit = (row: number, column: number, text: string) =>
    onRowsChange(
      sheet.rows.map((cells, index) =>
        index === row
          ? Array.from({ length: sheet.columns }, (_, at) =>
              at === column ? text : (cells[at] ?? ""),
            )
          : cells,
      ),
    );
  const move = (row: number, column: number) => {
    const current = merged.get(`${active.row}:${active.column}`);
    if (
      current &&
      row >= current.top &&
      row <= current.bottom &&
      column >= current.left &&
      column <= current.right
    ) {
      if (row !== active.row)
        row = row > active.row ? current.bottom + 1 : current.top - 1;
      else if (column !== active.column)
        column = column > active.column ? current.right + 1 : current.left - 1;
    }
    if (
      row < 0 ||
      column < 0 ||
      row >= sheet.rows.length ||
      column >= sheet.columns
    )
      return;
    setEditing(false);
    focusRequested.current = true;
    const target = merged.get(`${row}:${column}`);
    const owner = target
      ? { row: target.top, column: target.left }
      : { row, column };
    setActive(owner);
    setPage(
      Math.max(
        0,
        pages.findIndex(
          (range) => owner.row >= range.start && owner.row < range.end,
        ),
      ),
    );
  };
  return (
    <div className="stack min-w-0 gap-2">
      <div className="row gap-2 rounded-md border bg-muted/40 p-2">
        <span
          className="min-w-14 text-center font-mono text-sm"
          aria-live="polite"
        >
          {address}
        </span>
        <Textarea
          rows={1}
          className="min-h-11 resize-y"
          aria-label={t("cellValue", { cell: address })}
          value={value}
          onChange={(event) =>
            edit(active.row, active.column, event.target.value)
          }
        />
      </div>
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer w-fit">{t("gridGuide")}</summary>
        <p className="py-2 leading-5">{t("gridHelp")}</p>
      </details>
      {error && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-300">
          {t(error)}
        </p>
      )}
      <div className="max-h-[55dvh] w-full overflow-auto rounded-md border">
        <table
          className="import-sheet w-full table-fixed border-collapse text-sm"
          style={{ minWidth: sheet.columns * 200 + 48 }}
        >
          <colgroup>
            <col style={{ width: 48 }} />
            {Array.from({ length: sheet.columns }, (_, index) => (
              <col key={index} />
            ))}
          </colgroup>
          <caption className="sr-only">
            {t("sheetLabel")}: {sheet.name}
          </caption>
          <thead className="sticky top-0 z-10 bg-muted">
            <tr>
              <th scope="col" className="border-b border-r" data-import-column>
                {t("rowLabel")}
              </th>
              {Array.from({ length: sheet.columns }, (_, column) => (
                <th
                  key={column}
                  scope="col"
                  className="border-b border-r text-left"
                  data-import-column
                >
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <span className="font-mono">{columnName(column)}</span>
                    {mapping.headerRow > 0 && (
                      <span
                        className="truncate font-normal"
                        title={sheet.rows[mapping.headerRow - 1]?.[column]}
                      >
                        {sheet.rows[mapping.headerRow - 1]?.[column]}
                      </span>
                    )}
                    {mapping.enabled && (
                      <TemplateSelect
                        compact
                        label={t("columnLabel", { column: column + 1 })}
                        value={mapping.fields[column] ?? "skip"}
                        options={IMPORT_FIELDS.map((field) => ({
                          value: field,
                          label: t("importFields." + field),
                          disabled:
                            field !== "skip" &&
                            mapping.fields.some(
                              (assigned, index) =>
                                index !== column && assigned === field,
                            ),
                        }))}
                        onChange={(field) =>
                          onFieldChange(column, field as ImportField)
                        }
                      />
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sheet.rows.slice(visible.start, visible.end).map((row, index) => {
              const rowIndex = visible.start + index;
              const isHeader = rowIndex + 1 === mapping.headerRow;
              const isDay =
                rowIndex >= mapping.headerRow && Boolean(readDayHeading(row));
              return (
                <tr
                  key={rowIndex}
                  className={
                    isHeader ? "bg-muted" : isDay ? "bg-accent" : "bg-card"
                  }
                >
                  <th
                    scope="row"
                    className="border-b border-r text-center font-normal"
                    data-import-row
                  >
                    <span>{rowIndex + 1}</span>
                    {(isHeader || isDay) && (
                      <span className="block text-xs text-foreground">
                        {t(isHeader ? "headerRowType" : "dayRowType")}
                      </span>
                    )}
                  </th>
                  {Array.from({ length: sheet.columns }, (_, column) => {
                    const merge = merged.get(`${rowIndex}:${column}`);
                    if (
                      merge &&
                      (merge.top !== rowIndex || merge.left !== column)
                    )
                      return null;
                    const selected =
                      active.row === rowIndex && active.column === column;
                    return (
                      <td
                        key={column}
                        colSpan={merge ? merge.right - merge.left + 1 : 1}
                        rowSpan={merge ? merge.bottom - merge.top + 1 : 1}
                        className="border-b border-r p-0 align-top"
                      >
                        <Textarea
                          rows={1}
                          readOnly={!selected || !editing}
                          ref={(element) => {
                            const key = `${rowIndex}:${column}`;
                            if (element) cells.current.set(key, element);
                            else cells.current.delete(key);
                          }}
                          className={`min-h-11 w-full resize-none whitespace-pre-wrap break-words rounded-none border-0 bg-transparent px-2 py-2 shadow-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${selected ? "ring-2 ring-inset ring-ring" : ""}`}
                          aria-label={t("cellLabel", {
                            row: rowIndex + 1,
                            column: column + 1,
                          })}
                          value={row[column] ?? ""}
                          onFocus={() => {
                            if (!selected) {
                              setEditing(false);
                              setActive({ row: rowIndex, column });
                            }
                          }}
                          onDoubleClick={() => {
                            original.current = row[column] ?? "";
                            setEditing(true);
                          }}
                          onBlur={() => setEditing(false)}
                          onChange={(event) =>
                            edit(rowIndex, column, event.target.value)
                          }
                          onCopy={(event) => {
                            if (editing) return;
                            event.preventDefault();
                            event.clipboardData.setData(
                              "text/plain",
                              row[column] ?? "",
                            );
                          }}
                          onPaste={(event) => {
                            const text =
                              event.clipboardData.getData("text/plain");
                            if (editing && !text.includes("\t")) return;
                            event.preventDefault();
                            try {
                              onRowsChange(
                                pasteCells(
                                  sheet.rows,
                                  rowIndex,
                                  column,
                                  parseClipboard(text),
                                  sheet.columns,
                                  sheet.merges,
                                ),
                              );
                              setError("");
                            } catch (error) {
                              setError(
                                error instanceof Error &&
                                  ["pasteBounds", "pasteMerged"].includes(
                                    error.message,
                                  )
                                  ? error.message
                                  : "pasteInvalid",
                              );
                            }
                          }}
                          onKeyDown={(event) => {
                            if (event.nativeEvent.isComposing) return;
                            if (event.key === "Escape") {
                              if (editing) {
                                event.preventDefault();
                                event.stopPropagation();
                                edit(rowIndex, column, original.current);
                                setEditing(false);
                              }
                              return;
                            }
                            if (event.key === "Tab") {
                              let next =
                                rowIndex * sheet.columns +
                                (event.shiftKey
                                  ? column - 1
                                  : (merge?.right ?? column) + 1);
                              while (
                                next >= 0 &&
                                next < sheet.rows.length * sheet.columns
                              ) {
                                const nextRow = Math.floor(
                                    next / sheet.columns,
                                  ),
                                  nextColumn = next % sheet.columns;
                                const covered = merged.get(
                                  `${nextRow}:${nextColumn}`,
                                );
                                if (
                                  !covered ||
                                  (covered.top === nextRow &&
                                    covered.left === nextColumn)
                                )
                                  break;
                                next += event.shiftKey ? -1 : 1;
                              }
                              if (
                                next < 0 ||
                                next >= sheet.rows.length * sheet.columns
                              )
                                return;
                              event.preventDefault();
                              move(
                                Math.floor(next / sheet.columns),
                                (next + sheet.columns) % sheet.columns,
                              );
                            } else if (event.key === "Enter" && !event.altKey) {
                              event.preventDefault();
                              move(
                                rowIndex + (event.shiftKey ? -1 : 1),
                                column,
                              );
                            } else if (
                              !editing &&
                              [
                                "ArrowUp",
                                "ArrowDown",
                                "ArrowLeft",
                                "ArrowRight",
                              ].includes(event.key)
                            ) {
                              event.preventDefault();
                              move(
                                rowIndex +
                                  Number(event.key === "ArrowDown") -
                                  Number(event.key === "ArrowUp"),
                                column +
                                  Number(event.key === "ArrowRight") -
                                  Number(event.key === "ArrowLeft"),
                              );
                            } else if (
                              !editing &&
                              (event.key === "F2" ||
                                event.key === "Delete" ||
                                event.key === "Backspace" ||
                                (event.key.length === 1 &&
                                  !event.ctrlKey &&
                                  !event.metaKey &&
                                  !event.altKey))
                            ) {
                              event.preventDefault();
                              original.current = row[column] ?? "";
                              if (event.key !== "F2")
                                edit(
                                  rowIndex,
                                  column,
                                  event.key.length === 1 ? event.key : "",
                                );
                              setEditing(true);
                            }
                          }}
                        />
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="row justify-end gap-2">
        <Button
          variant="outline"
          disabled={page === 0}
          onClick={() => {
            move(pages[page - 1].start, active.column);
          }}
        >
          {t("previousRows")}
        </Button>
        <span className="small">
          {page + 1} / {Math.max(1, pages.length)}
        </span>
        <Button
          variant="outline"
          disabled={page + 1 >= pages.length}
          onClick={() => {
            move(pages[page + 1].start, active.column);
          }}
        >
          {t("nextRows")}
        </Button>
      </div>
    </div>
  );
}
