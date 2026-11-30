"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ArrowLeft, Save, Eye, Send, EyeOff } from "lucide-react";
import { Button } from "@/base/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/base/components/ui/dialog";
import { toast } from "@/base/components/ui/toast";
import { Loading, ErrorState, Pending } from "@/base/components/layout/common";
import { useAdmin } from "@/base/providers/providers";
import {
  useTemplate,
  useSaveTemplate,
  useTemplateVisibility,
} from "../hooks/use-templates";
import {
  emptyContent,
  type TemplateDetail,
  type TemplateContent,
} from "../types";
import { validateTemplate, templateErrorKey } from "../lib/validate-template";
import { TemplateContentFields } from "./template-content-fields";
import { TemplatePreview } from "./template-preview";
interface TemplateEditorProps {
  id?: string;
  cloneId?: string;
  initialPreview?: boolean;
}
interface EditorFormProps {
  initial?: TemplateDetail;
  seed?: TemplateContent;
  initialPreview?: boolean;
}
function EditorForm({ initial, seed, initialPreview }: EditorFormProps) {
  const t = useTranslations("templatesUI");
  const router = useRouter();
  const { invalidate } = useAdmin();
  const [content, setContent] = useState<TemplateContent>(() =>
    initial
      ? structuredClone(initial.content)
      : seed
        ? structuredClone(seed)
        : emptyContent(),
  );
  const [modal, setModal] = useState<"preview" | "publish" | "hide" | null>(
    initialPreview ? "preview" : null,
  );
  const save = useSaveTemplate(),
    visibility = useTemplateVisibility();
  const [uploading, setUploading] = useState(false);
  const busy = save.isPending || visibility.isPending || uploading;
  const dirty =
    JSON.stringify(initial?.content ?? emptyContent()) !==
    JSON.stringify(content);
  const issues = validateTemplate(content);
  const canPublish =
    Boolean(initial) && !dirty && validateTemplate(content, true).length === 0;
  useEffect(() => {
    if (!dirty) return;
    const leave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", leave);
    return () => window.removeEventListener("beforeunload", leave);
  }, [dirty]);
  const complete = () => {
    toast.success(t("saved"));
    invalidate();
    router.push("/templates");
  };
  const label = initial?.summary.published
    ? initial.summary.hasChanges
      ? "CHANGED"
      : "PUBLISHED"
    : "DRAFT";
  return (
    <div className="page">
      <div className="row between flex-wrap gap-3">
        <div className="row gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/templates" aria-label={t("back")}>
              <ArrowLeft size={20} />
            </Link>
          </Button>
          <h1>{t(initial ? "editTitle" : "createTitle")}</h1>
          <span className="badge">{t("statusOptions." + label)}</span>
        </div>
        <div className="row flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={busy || issues.length > 0}
            onClick={() => setModal("preview")}
          >
            <Eye size={17} />
            {t("preview")}
          </Button>
          {initial?.summary.published && (
            <Button
              type="button"
              variant="outline"
              disabled={busy || dirty}
              onClick={() => setModal("hide")}
            >
              <EyeOff size={17} />
              {t("hide")}
            </Button>
          )}
          <Button
            type="button"
            disabled={
              busy ||
              !canPublish ||
              Boolean(initial?.summary.published && !initial.summary.hasChanges)
            }
            onClick={() => setModal("publish")}
          >
            <Send size={17} />
            {t(initial?.summary.published ? "republish" : "publish")}
          </Button>
        </div>
      </div>
      <form
        className="stack gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (!issues.length && !busy)
            save.mutate(
              {
                id: initial?.summary.id,
                version: initial?.summary.version ?? null,
                content,
              },
              { onSuccess: complete },
            );
        }}
      >
        <TemplateContentFields
          content={content}
          onUploadPendingChange={setUploading}
          onChange={setContent}
          disabled={busy}
          code={initial?.summary.code}
        />
        {issues.length > 0 && (
          <div className="stack gap-1 small text-destructive" role="status">
            {issues.slice(0, 5).map((issue, index) => (
              <p key={index}>
                {issue.day
                  ? t("activityError", {
                      day: issue.day,
                      activity: issue.activity ?? 0,
                      error: t("errors." + issue.key),
                    })
                  : t("errors." + issue.key)}
              </p>
            ))}
          </div>
        )}
        {save.error && (
          <p role="alert" className="text-destructive">
            {t("errors." + templateErrorKey(save.error))}
          </p>
        )}
        <div className="row flex-wrap justify-end gap-2">
          <Button variant="outline" type="button" asChild>
            <Link href="/templates">{t("cancel")}</Link>
          </Button>
          <Button type="submit" disabled={busy || issues.length > 0 || !dirty}>
            {save.isPending ? <Pending /> : <Save size={17} />}
            {t("saveDraft")}
          </Button>
        </div>
        {(!initial || dirty) && <p className="muted small">{t("saveFirst")}</p>}
      </form>
      {modal && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open && !busy) {
              setModal(null);
              visibility.reset();
            }
          }}
        >
          <DialogContent
            showCloseButton={!busy}
            className="flex max-h-[90dvh] sm:max-w-4xl flex-col gap-4 overflow-y-auto"
            aria-describedby={undefined}
            onInteractOutside={(event) => {
              if (busy) event.preventDefault();
            }}
            onEscapeKeyDown={(event) => {
              if (busy) event.preventDefault();
            }}
          >
            <DialogTitle>
              {t(
                modal === "hide"
                  ? "hide"
                  : modal === "publish"
                    ? "publish"
                    : "preview",
              )}
            </DialogTitle>
            {modal === "hide" ? (
              <p>{t("hideConfirm")}</p>
            ) : (
              <TemplatePreview content={content} />
            )}
            {modal === "publish" && (
              <p className="muted small">{t("publishConfirm")}</p>
            )}
            {visibility.error && (
              <p role="alert" className="text-destructive">
                {t("errors." + templateErrorKey(visibility.error))}
              </p>
            )}
            <div className="row flex-wrap justify-end gap-2">
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => setModal(null)}
              >
                {t("close")}
              </Button>
              {modal !== "preview" && initial && (
                <Button
                  disabled={busy || (modal === "publish" && !canPublish)}
                  onClick={() =>
                    visibility.mutate(
                      {
                        id: initial.summary.id,
                        version: initial.summary.version,
                        published: modal === "publish",
                      },
                      {
                        onSuccess: () => {
                          setModal(null);
                          complete();
                        },
                      },
                    )
                  }
                >
                  {visibility.isPending && <Pending />}
                  {t(modal === "hide" ? "hide" : "publish")}
                </Button>
              )}
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
export function TemplateEditor({
  id,
  cloneId,
  initialPreview,
}: TemplateEditorProps) {
  const query = useTemplate(id ?? cloneId);
  if ((id || cloneId) && query.error)
    return (
      <div className="page">
        <ErrorState retry={query.refetch} />
      </div>
    );
  if ((id || cloneId) && !query.data)
    return (
      <div className="page">
        <Loading />
      </div>
    );
  return (
    <EditorForm
      key={query.data?.summary.id + ":" + query.data?.summary.version}
      initial={id ? (query.data ?? undefined) : undefined}
      seed={cloneId ? query.data?.content : undefined}
      initialPreview={initialPreview}
    />
  );
}
