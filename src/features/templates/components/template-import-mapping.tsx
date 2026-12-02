"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/base/components/ui/button";
import { Input } from "@/base/components/ui/input";
import { Checkbox } from "@/base/components/ui/checkbox";
import { TemplateImportGrid } from "./template-import-grid";
import {
  suggestMapping,
  type ImportSheet,
  type SheetMapping,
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
  const sheet = sheets[selected],
    mapping = mappings[selected];
  const update = (patch: Partial<SheetMapping>) =>
    onMappingsChange(
      mappings.map((value, index) =>
        index === selected ? { ...value, ...patch } : value,
      ),
    );
  return (
    <div className="stack gap-4 min-w-0">
      <div className="flex flex-wrap gap-3 items-end">
        <div className="row flex-wrap gap-1" aria-label={t("sheetLabel")}>
          {sheets.map((value, index) => (
            <Button
              key={value.name}
              variant={selected === index ? "default" : "outline"}
              aria-pressed={selected === index}
              onClick={() => setSelected(index)}
            >
              {value.name}
              {mappings[index].enabled ? " ✓" : ""}
            </Button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm">
          {t("headerRow")}
          <Input
            className="w-20"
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
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <Checkbox
            checked={mapping.enabled}
            onCheckedChange={(checked) => update({ enabled: checked === true })}
          />
          {t("includeSheet")}
        </label>
      </div>
      <TemplateImportGrid
        key={selected}
        sheet={sheet}
        mapping={mapping}
        onRowsChange={(rows) =>
          onSheetsChange(
            sheets.map((value, index) =>
              index === selected ? { ...value, rows } : value,
            ),
          )
        }
        onFieldChange={(column, field) =>
          update({
            fields: mapping.fields.map((value, index) =>
              index === column ? field : value,
            ),
          })
        }
      />
    </div>
  );
}
