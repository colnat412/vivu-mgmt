"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { CircleAlert } from "lucide-react";
import { Button } from "@/base/components/ui/button";
import { TemplateSelect } from "./template-select";
import { TemplateContentFields } from "./template-content-fields";
import { TemplatePreview } from "./template-preview";
import { validateTemplate } from "../lib/validate-template";
import type { TemplateContent } from "../types";
interface TemplateImportReviewProps {
  templates: TemplateContent[];
  onChange: (templates: TemplateContent[]) => void;
  disabled: boolean;
  onUploadPendingChange: (pending: boolean) => void;
}
export function TemplateImportReview({
  templates,
  onChange,
  disabled,
  onUploadPendingChange,
}: TemplateImportReviewProps) {
  const t = useTranslations("templatesUI");
  const [selected, setSelected] = useState(0);
  const [editing, setEditing] = useState(false);
  const content = templates[selected];
  const issues = templates.flatMap((item, index) =>
    validateTemplate(item).map((issue) => ({ ...issue, index })),
  );
  return (
    <div className="stack gap-4 min-w-0">
      <details className="min-w-0 rounded-lg border p-3 small">
        <summary className="cursor-pointer font-medium">
          {t("reviewGuide")}
        </summary>
        <div className="stack gap-2 pt-3 break-words muted">
          <p>{t("reviewHelp")}</p>
          <p>{t("defaultValues")}</p>
        </div>
      </details>
      <div className="flex flex-wrap gap-2 items-center">
        <div className="min-w-0 flex-[1_1_240px]">
          <TemplateSelect
            label={t("selectTemplate")}
            value={String(selected)}
            disabled={disabled}
            options={templates.map((item, index) => ({
              value: String(index),
              label: `${index + 1}. ${item.title || t("untitled")}${issues.some((issue) => issue.index === index) ? " · !" : ""}`,
            }))}
            onChange={(value) => setSelected(Number(value))}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={editing ? "default" : "outline"}
            disabled={disabled}
            onClick={() => setEditing(true)}
          >
            {t("edit")}
          </Button>
          <Button
            variant={!editing ? "default" : "outline"}
            disabled={disabled}
            onClick={() => setEditing(false)}
          >
            {t("preview")}
          </Button>
          <Button
            variant="outline"
            disabled={disabled || templates.length === 1}
            onClick={() => {
              onChange(templates.filter((_, index) => index !== selected));
              setSelected(0);
            }}
          >
            {t("removeTemplate")}
          </Button>
        </div>
      </div>
      {issues.length > 0 && (
        <div
          role="status"
          className="stack min-w-0 gap-3 rounded-lg border border-red-300 bg-red-50 p-4 text-sm leading-6 text-foreground dark:border-red-400/40 dark:bg-red-400/5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 flex-1 items-start gap-2 text-red-700 dark:text-red-300">
              <CircleAlert aria-hidden="true" className="size-5 shrink-0" />
              <p className="font-semibold break-words">
                {t("fixBeforeImport")}
              </p>
            </div>
            {!editing && (
              <Button
                size="sm"
                variant="outline"
                className="shrink-0 text-foreground"
                disabled={disabled}
                onClick={() => setEditing(true)}
              >
                {t("edit")}
              </Button>
            )}
          </div>
          <ul className="flex min-w-0 list-disc flex-col gap-2 pl-5 marker:text-red-700 dark:marker:text-red-300">
            {issues.slice(0, 30).map((issue, index) => (
              <li key={index} className="break-words">
                {issue.day
                  ? t("activityError", {
                      day: issue.day,
                      activity: issue.activity ?? 0,
                      error: t("errors." + issue.key),
                    })
                  : t("errors." + issue.key)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {editing ? (
        <TemplateContentFields
          key={selected}
          content={content}
          onUploadPendingChange={onUploadPendingChange}
          disabled={disabled}
          onChange={(value) =>
            onChange(
              templates.map((item, index) =>
                index === selected ? value : item,
              ),
            )
          }
        />
      ) : (
        <TemplatePreview content={content} />
      )}
    </div>
  );
}
