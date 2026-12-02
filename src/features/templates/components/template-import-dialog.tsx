"use client";
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { toast } from "@/base/components/ui/toast";
import { Button } from "@/base/components/ui/button";
import { Input } from "@/base/components/ui/input";
import { Checkbox } from "@/base/components/ui/checkbox";
import { FileSpreadsheet } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/base/components/ui/dialog";
import { Pending } from "@/base/components/layout/common";
import { useImportTemplates } from "../hooks/use-templates";
import {
  readImportExcel,
  suggestMapping,
  convertImportSheets,
  type ImportSheet,
  type SheetMapping,
} from "../lib/template-import";
import { templateErrorKey, validateTemplate } from "../lib/validate-template";
import type { TemplateContent, TemplateIssue } from "../types";
import { TemplateImportMapping } from "./template-import-mapping";
import { TemplateImportReview } from "./template-import-review";
interface TemplateImportDialogProps {
  onClose: () => void;
  onImported: () => void;
}
export function TemplateImportDialog({
  onClose,
  onImported,
}: TemplateImportDialogProps) {
  const t = useTranslations("templatesUI");
  const [sheets, setSheets] = useState<ImportSheet[]>([]);
  const [mappings, setMappings] = useState<SheetMapping[]>([]);
  const [parsed, setParsed] = useState<TemplateContent[]>([]);
  const [issues, setIssues] = useState<TemplateIssue[]>([]);
  const [step, setStep] = useState<"mapping" | "review">("mapping");
  const [reading, setReading] = useState(false);
  const [filename, setFilename] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const convertedSource = useRef("");
  const generation = useRef(0),
    mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const mutation = useImportTemplates();
  const busy = mutation.isPending || uploading;
  const warnings = sheets.flatMap((sheet, index) =>
    mappings[index]?.enabled ? sheet.warnings : [],
  );
  const read = async (file: File | undefined) => {
    if (!file || busy) return;
    setFilename(file.name);
    const token = ++generation.current;
    setSheets([]);
    setParsed([]);
    setIssues([]);
    setStep("mapping");
    setAcknowledged(false);
    setReading(true);
    convertedSource.current = "";
    mutation.reset();
    try {
      if (!file.name.toLowerCase().endsWith(".xlsx"))
        throw Error("fileInvalid");
      if (file.size > 2_000_000) throw Error("fileLimit");
      const result = await readImportExcel(
        new Uint8Array(await file.arrayBuffer()),
      );
      if (!mounted.current || token !== generation.current) return;
      if (!result.length) throw Error("emptyFile");
      const suggested = result.map((sheet) => suggestMapping(sheet));
      if (!suggested.some((mapping) => mapping.enabled))
        suggested[0].enabled = true;
      setSheets(result);
      setMappings(suggested);
    } catch (error) {
      if (!mounted.current || token !== generation.current) return;
      setIssues([
        {
          key:
            error instanceof Error &&
            ["fileLimit", "emptyFile"].includes(error.message)
              ? error.message
              : "fileInvalid",
          sheet: "",
          row: 0,
          column: "",
        },
      ]);
    } finally {
      if (mounted.current && token === generation.current) setReading(false);
    }
  };
  const preview = () => {
    const source = JSON.stringify([sheets, mappings]);
    if (source !== convertedSource.current) {
      const result = convertImportSheets(sheets, mappings);
      setIssues(result.issues);
      if (result.issues.length) return;
      setParsed(result.templates);
      convertedSource.current = source;
    }
    setStep("review");
    mutation.reset();
  };
  const canPreview =
    !reading && sheets.length > 0 && (warnings.length === 0 || acknowledged);
  const canSave =
    parsed.length > 0 &&
    parsed.length <= 50 &&
    parsed.every((content) => validateTemplate(content).length === 0) &&
    parsed.reduce(
      (sum, item) =>
        sum +
        item.snapshot.days.reduce(
          (count, day) => count + day.activities.length,
          0,
        ),
      0,
    ) <= 2000;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        showCloseButton={!busy}
        className="flex min-w-0 max-h-[90dvh] sm:max-w-6xl flex-col gap-4 overflow-x-hidden overflow-y-auto"
        aria-describedby={undefined}
        onInteractOutside={(event) => {
          if (busy) event.preventDefault();
        }}
        onEscapeKeyDown={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2 pr-8">
          <DialogTitle className="min-w-0 break-words leading-snug">
            {t("importTitle")}
          </DialogTitle>
        </div>
        <ol
          className="flex min-w-0 flex-wrap gap-2 border-b pb-3"
          aria-label={t("importTitle")}
        >
          {(["mapping", "review"] as const).map((value) => (
            <li key={value}>
              <Button
                type="button"
                variant={step === value ? "default" : "outline"}
                aria-current={step === value ? "step" : undefined}
                disabled={
                  busy || reading || (value === "review" && !canPreview)
                }
                onClick={() => {
                  if (value === step) return;
                  if (value === "mapping") setStep("mapping");
                  else preview();
                }}
              >
                {t(value === "mapping" ? "mappingStep" : "reviewStep")}
              </Button>
            </li>
          ))}
        </ol>
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={busy || reading}
            onClick={() => fileInput.current?.click()}
          >
            <FileSpreadsheet aria-hidden="true" />
            {t("chooseFile")}
          </Button>
          {filename && (
            <span
              className="min-w-0 flex-1 truncate text-sm text-muted-foreground"
              title={filename}
            >
              {filename}
            </span>
          )}
          <Input
            ref={fileInput}
            className="hidden"
            type="file"
            accept=".xlsx"
            aria-label={t("chooseFile")}
            disabled={busy || reading}
            onChange={(event) => {
              void read(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </div>
        {reading && (
          <div className="row" role="status">
            <Pending />
            {t("reading")}
          </div>
        )}
        {step === "mapping" && sheets.length > 0 && (
          <TemplateImportMapping
            sheets={sheets}
            mappings={mappings}
            onSheetsChange={(value) => {
              setSheets(value);
              setIssues([]);
            }}
            onMappingsChange={(value) => {
              setMappings(value);
              setIssues([]);
            }}
          />
        )}
        {step === "mapping" && warnings.length > 0 && (
          <div className="stack gap-2 rounded-lg border p-3">
            <p className="small">{t("ignoredCellsHelp")}</p>
            <details>
              <summary className="cursor-pointer small">
                {t("ignoredCells", { count: warnings.length })}
              </summary>
              <div className="max-h-40 overflow-y-auto small">
                {warnings.map((issue, index) => (
                  <p key={index}>
                    {t("rowError", {
                      sheet: issue.sheet,
                      row: issue.row,
                      column: issue.column,
                      error: t("errors." + issue.key),
                    })}
                  </p>
                ))}
              </div>
            </details>
            <label className="row gap-2 small">
              <Checkbox
                checked={acknowledged}
                onCheckedChange={(checked) => setAcknowledged(checked === true)}
              />
              {t("acknowledgeCells")}
            </label>
          </div>
        )}
        {issues.length > 0 && (
          <div
            role="alert"
            className="stack shrink-0 gap-2 rounded-lg border border-red-300 bg-red-50 p-3 max-h-48 overflow-y-auto text-red-700 dark:border-red-400/40 dark:bg-red-400/5 dark:text-red-300"
          >
            {issues.slice(0, 100).map((issue, index) => (
              <p key={index} className="small">
                {issue.row > 0
                  ? t("rowError", {
                      sheet: issue.sheet,
                      row: issue.row,
                      column: issue.column,
                      error: t("errors." + issue.key),
                    })
                  : `${issue.sheet ? `${issue.sheet}: ` : ""}${t("errors." + issue.key)}`}
              </p>
            ))}
          </div>
        )}
        {step === "review" && parsed.length > 0 && (
          <TemplateImportReview
            templates={parsed}
            onUploadPendingChange={setUploading}
            onChange={(value) => {
              setParsed(value);
              mutation.reset();
            }}
            disabled={busy}
          />
        )}
        {mutation.error && (
          <p role="alert" className="text-destructive">
            {t("errors." + templateErrorKey(mutation.error))}
          </p>
        )}
        {step === "review" &&
          parsed.reduce(
            (sum, item) =>
              sum +
              item.snapshot.days.reduce(
                (count, day) => count + day.activities.length,
                0,
              ),
            0,
          ) > 2000 && (
            <p role="alert" className="small text-destructive">
              {t("errors.fileLimit")}
            </p>
          )}
        <div className="row flex-wrap justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            {t("cancel")}
          </Button>
          {step === "mapping" ? (
            <Button disabled={busy || !canPreview} onClick={preview}>
              {t("createPreview")}
            </Button>
          ) : (
            <Button
              disabled={reading || busy || !canSave}
              onClick={() =>
                mutation.mutate(parsed, {
                  onSuccess: (data) => {
                    toast.success(t("imported", { count: data.length }));
                    onImported();
                    onClose();
                  },
                })
              }
            >
              {mutation.isPending && <Pending />}
              {t("importDrafts")}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
