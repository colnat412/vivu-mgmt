"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/base/components/ui/button";
import { Textarea } from "@/base/components/ui/textarea";
import { Input } from "@/base/components/ui/input";
import { TemplateSelect } from "./template-select";
import {
  IMPORT_FIELDS,
  suggestMapping,
  type ImportSheet,
  type SheetMapping,
  type ImportField,
} from "../lib/template-import";
interface TemplateImportMappingProps {
  sheets: ImportSheet[];
  mappings: SheetMapping[];
  onSheetsChange: (sheets: ImportSheet[]) => void;
  onMappingsChange: (mappings: SheetMapping[]) => void;
}
export function TemplateImportMapping({
  sheets,
  mappings,
  onSheetsChange,
  onMappingsChange,
}: TemplateImportMappingProps) {
  const t = useTranslations("templatesUI");
  const [selected, setSelected] = useState(0);
  const [page, setPage] = useState(0);
  const sheet = sheets[selected],
    mapping = mappings[selected];
  const update = (patch: Partial<SheetMapping>) =>
    onMappingsChange(
      mappings.map((value, index) =>
        index === selected ? { ...value, ...patch } : value,
      ),
    );
  const columns = Array.from({ length: sheet.columns }, (_, index) => index);
  const edit = (row: number, column: number, text: string) =>
    onSheetsChange(
      sheets.map((value, index) =>
        index === selected
          ? {
              ...value,
              rows: value.rows.map((cells, at) =>
                at === row
                  ? cells.map((cell, col) => (col === column ? text : cell))
                  : cells,
              ),
            }
          : value,
      ),
    );
  return (
    <div className="stack gap-4 min-w-0">
      <p className="muted small">{t("mappingHelp")}</p>
      <div className="flex flex-wrap gap-3 items-end">
        <label className="form-field min-w-0 flex-[2_1_200px]">
          {t("sheetLabel")}
          <TemplateSelect
            label={t("sheetLabel")}
            value={String(selected)}
            options={sheets.map((value, index) => ({
              value: String(index),
              label: `${value.name}${mappings[index].enabled ? " ✓" : ""}`,
            }))}
            onChange={(value) => {
              setSelected(Number(value));
              setPage(0);
            }}
          />
        </label>
        <label className="form-field flex-[1_1_160px]">
          {t("headerRow")}
          <Input
            type="number"
            min={0}
            max={sheet.rows.length}
            value={mapping.headerRow}
            onChange={(event) => {
              const header = Number(event.target.value);
              if (
                Number.isInteger(header) &&
                header >= 0 &&
                header <= sheet.rows.length
              )
                update({
                  ...suggestMapping(sheet, header),
                  enabled: mapping.enabled,
                });
            }}
          />
        </label>
        <label className="row gap-2 py-2">
          <input
            type="checkbox"
            checked={mapping.enabled}
            onChange={(event) => update({ enabled: event.target.checked })}
          />
          {t("includeSheet")}
        </label>
      </div>
      <p className="muted small">{t("headerHint")}</p>
      {mapping.enabled && (
        <div className="flex flex-wrap gap-3">
          {columns.map((column) => (
            <label
              key={column}
              className="form-field min-w-0 flex-[1_1_180px] max-w-full"
            >
              <span className="truncate">
                {t("columnLabel", { column: column + 1 })}
                {mapping.headerRow
                  ? ` · ${sheet.rows[mapping.headerRow - 1]?.[column] ?? ""}`
                  : ""}
              </span>
              <TemplateSelect
                label={t("columnLabel", { column: column + 1 })}
                value={mapping.fields[column] ?? "skip"}
                options={IMPORT_FIELDS.map((value) => ({
                  value,
                  label: t("importFields." + value),
                }))}
                onChange={(value) =>
                  update({
                    fields: mapping.fields.map((field, at) =>
                      at === column ? (value as ImportField) : field,
                    ),
                  })
                }
              />
            </label>
          ))}
        </div>
      )}
      <p className="small">{t("rawEditHelp")}</p>
      <div className="w-full overflow-x-auto rounded-lg border">
        <table className="w-full text-sm">
          <thead>
            <tr>
              <th className="p-2">{t("rowLabel")}</th>
              {columns.map((column) => (
                <th key={column} className="min-w-40 p-2 text-left">
                  {t("columnLabel", { column: column + 1 })}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sheet.rows.slice(page * 20, page * 20 + 20).map((row, index) => (
              <tr
                key={page * 20 + index}
                className={
                  page * 20 + index + 1 === mapping.headerRow ? "bg-muted" : ""
                }
              >
                <th className="p-2">{page * 20 + index + 1}</th>
                {columns.map((column) => (
                  <td key={column} className="p-2 align-top">
                    <Textarea
                      rows={2}
                      className="min-h-20 min-w-48 resize-y whitespace-pre-wrap break-words"
                      aria-label={t("cellLabel", {
                        row: page * 20 + index + 1,
                        column: column + 1,
                      })}
                      value={row[column] ?? ""}
                      onChange={(event) =>
                        edit(page * 20 + index, column, event.target.value)
                      }
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row justify-end gap-2">
        <Button
          variant="outline"
          disabled={page === 0}
          onClick={() => setPage((value) => value - 1)}
        >
          {t("previousRows")}
        </Button>
        <span className="small">
          {page + 1} / {Math.max(1, Math.ceil(sheet.rows.length / 20))}
        </span>
        <Button
          variant="outline"
          disabled={(page + 1) * 20 >= sheet.rows.length}
          onClick={() => setPage((value) => value + 1)}
        >
          {t("nextRows")}
        </Button>
      </div>
    </div>
  );
}
