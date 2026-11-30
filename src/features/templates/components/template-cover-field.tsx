"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ImagePlus, Trash2 } from "lucide-react";
import { Button } from "@/base/components/ui/button";
import { Input } from "@/base/components/ui/input";
import { Pending } from "@/base/components/layout/common";
import { useUploadTemplateCover } from "../hooks/use-templates";
import type { TemplateContent } from "../types";
interface TemplateCoverFieldProps {
  value: Pick<TemplateContent, "coverUrl" | "coverUploadId">;
  disabled: boolean;
  onChange: (
    value: Pick<TemplateContent, "coverUrl" | "coverUploadId">,
  ) => void;
  onUploadPendingChange?: (pending: boolean) => void;
}
export function TemplateCoverField({
  value,
  disabled,
  onChange,
  onUploadPendingChange,
}: TemplateCoverFieldProps) {
  const t = useTranslations("templatesUI");
  const input = useRef<HTMLInputElement>(null);
  const upload = useUploadTemplateCover();
  const [fileError, setFileError] = useState<string | null>(null);
  const read = async (file?: File) => {
    if (!file || disabled || upload.isPending) return;
    upload.reset();
    setFileError(null);
    if (
      !file.size ||
      !["image/jpeg", "image/png", "image/webp"].includes(file.type)
    ) {
      setFileError("imageType");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFileError("imageSize");
      return;
    }
    onUploadPendingChange?.(true);
    try {
      const result = await upload.mutateAsync(file);
      onChange({ coverUrl: result.url, coverUploadId: result.uploadId });
    } catch {
    } finally {
      onUploadPendingChange?.(false);
    }
  };
  return (
    <div className="stack min-w-0 gap-2">
      <span className="font-medium">{t("coverImage")}</span>
      {value.coverUrl && /^https:\/\//i.test(value.coverUrl) && (
        <Image
          unoptimized
          src={value.coverUrl}
          width={400}
          height={160}
          alt={t("coverImage")}
          className="h-28 w-full rounded-lg border object-cover"
        />
      )}
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        disabled={disabled || upload.isPending}
        aria-label={t("chooseImage")}
        onChange={(event) => {
          void read(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={disabled || upload.isPending}
          onClick={() => input.current?.click()}
        >
          {upload.isPending ? <Pending /> : <ImagePlus size={16} />}
          {t(value.coverUrl ? "replaceImage" : "chooseImage")}
        </Button>
        {value.coverUrl && (
          <Button
            type="button"
            variant="ghost"
            disabled={disabled || upload.isPending}
            onClick={() => {
              onChange({ coverUrl: "", coverUploadId: null });
              upload.reset();
              setFileError(null);
            }}
          >
            <Trash2 size={16} />
            {t("removeImage")}
          </Button>
        )}
      </div>
      <p className="muted small">{t("imageHelp")}</p>
      <details className="small">
        <summary className="cursor-pointer muted">{t("useImageLink")}</summary>
        <label className="form-field pt-2">
          {t("coverUrl")}
          <Input
            type="url"
            placeholder="https://…"
            maxLength={2048}
            value={value.coverUrl ?? ""}
            disabled={disabled || upload.isPending}
            onChange={(event) =>
              onChange({ coverUrl: event.target.value, coverUploadId: null })
            }
          />
        </label>
      </details>
      {(fileError || upload.error) && (
        <p role="alert" className="small text-destructive">
          {t(
            "errors." +
              (fileError ??
                (upload.error?.status === 413 ? "imageSize" : "imageUpload")),
          )}
        </p>
      )}
    </div>
  );
}
