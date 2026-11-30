"use client";
import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  Plus,
  FileSpreadsheet,
  Download,
  SquarePen,
  Eye,
  Copy,
} from "lucide-react";
import { Button } from "@/base/components/ui/button";
import {
  SearchField,
  Heading,
  Loading,
  ErrorState,
  Empty,
  Pagination,
  Pending,
} from "@/base/components/layout/common";
import { toast } from "@/base/components/ui/toast";
import { useAdmin } from "@/base/providers/providers";
import { useTemplates } from "../hooks/use-templates";
import { ACTIVITY_CATEGORIES } from "../types";
import { createTemplateWorkbook, saveExcelBlob } from "../lib/template-excel";
import { TemplateVisibilityActions } from "./template-visibility-actions";
import { TemplateSelect } from "./template-select";
import { TemplateImportDialog } from "./template-import-dialog";
export function TemplatesScreen() {
  const t = useTranslations("templatesUI");
  const { invalidate } = useAdmin();
  const [search, setSearch] = useState(""),
    [status, setStatus] = useState("ALL"),
    [page, setPage] = useState(0);
  const [importing, setImporting] = useState(false),
    [downloading, setDownloading] = useState(false);
  const query = useTemplates(search, status === "ALL" ? "" : status, page);
  const download = async () => {
    setDownloading(true);
    try {
      const workbook = await createTemplateWorkbook(
        ACTIVITY_CATEGORIES.map((value) => t("categories." + value)),
        t("excelHelp"),
      );
      saveExcelBlob(
        new Uint8Array(await workbook.xlsx.writeBuffer()),
        "ViVu-MauLichTrinh.xlsx",
      );
    } catch {
      toast.error(t("errors.failed"));
    } finally {
      setDownloading(false);
    }
  };
  return (
    <div className="page">
      <div className="row between flex-wrap gap-3">
        <Heading title={t("title")} />
        <div className="row flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => void download()}
            disabled={downloading}
          >
            {downloading ? <Pending /> : <Download size={17} />}
            {t("downloadExcel")}
          </Button>
          <Button variant="outline" onClick={() => setImporting(true)}>
            <FileSpreadsheet size={17} />
            {t("importExcel")}
          </Button>
          <Button asChild>
            <Link href="/templates/new">
              <Plus size={17} />
              {t("create")}
            </Link>
          </Button>
        </div>
      </div>
      <section className="panel">
        <div className="row flex-wrap gap-3">
          <SearchField
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(0);
            }}
            placeholder={t("search")}
          />
          <div className="w-full sm:w-52">
            <TemplateSelect
              label={t("status")}
              value={status}
              onChange={(value) => {
                setStatus(value);
                setPage(0);
              }}
              options={["ALL", "DRAFT", "PUBLISHED", "CHANGED"].map(
                (value) => ({ value, label: t("statusOptions." + value) }),
              )}
            />
          </div>
        </div>
        {query.error ? (
          <ErrorState retry={query.refetch} />
        ) : !query.data ? (
          <Loading />
        ) : !query.data.items.length ? (
          <Empty />
        ) : (
          <>
            <div className="stack gap-3">
              {query.data.items.map((template) => (
                <article
                  key={template.id}
                  className="row between flex-wrap gap-3 rounded-lg border p-4"
                >
                  <div className="stack min-w-0 gap-1">
                    <Link
                      href={"/templates/" + template.id}
                      className="break-words font-semibold"
                    >
                      {template.title}
                    </Link>
                    <p className="muted small break-words">
                      {template.code} · {template.destination} ·{" "}
                      {t("duration", { count: template.durationDays })} ·{" "}
                      {template.currency}
                    </p>
                    <span className="badge w-fit">
                      {t(
                        "statusOptions." +
                          (template.published
                            ? template.hasChanges
                              ? "CHANGED"
                              : "PUBLISHED"
                            : "DRAFT"),
                      )}
                    </span>
                  </div>
                  <div className="flex min-w-0 flex-wrap items-start gap-2">
                    <TemplateVisibilityActions
                      template={template}
                      onChanged={() => {
                        setPage(0);
                        invalidate();
                      }}
                    />
                    <Button variant="outline" size="sm" asChild>
                      <Link href={"/templates/new?from=" + template.id}>
                        <Copy size={16} />
                        {t("duplicate")}
                      </Link>
                    </Button>
                    <Button variant="outline" size="sm" asChild>
                      <Link href={"/templates/" + template.id + "?preview=1"}>
                        <Eye size={16} />
                        {t("preview")}
                      </Link>
                    </Button>
                    <Button variant="outline" size="sm" asChild>
                      <Link href={"/templates/" + template.id}>
                        <SquarePen size={16} />
                        {t("edit")}
                      </Link>
                    </Button>
                  </div>
                </article>
              ))}
            </div>
            <Pagination data={query.data} onPage={setPage} />
          </>
        )}
      </section>
      {importing && (
        <TemplateImportDialog
          onClose={() => setImporting(false)}
          onImported={() => {
            setPage(0);
            invalidate();
          }}
        />
      )}
    </div>
  );
}
