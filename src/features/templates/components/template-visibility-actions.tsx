"use client";
import { EyeOff, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/base/components/ui/button";
import { Pending } from "@/base/components/layout/common";
import { toast } from "@/base/components/ui/toast";
import { useTemplateVisibility } from "../hooks/use-templates";
import { templateErrorKey } from "../lib/validate-template";
import type { TemplateSummary } from "../types";
interface TemplateVisibilityActionsProps {
  template: TemplateSummary;
  onChanged: () => void;
}
export function TemplateVisibilityActions({
  template,
  onChanged,
}: TemplateVisibilityActionsProps) {
  const t = useTranslations("templatesUI");
  const mutation = useTemplateVisibility();
  const update = (published: boolean) =>
    mutation.mutate(
      { id: template.id, version: template.version, published },
      {
        onSuccess: () => {
          toast.success(t(published ? "publishedSuccess" : "hiddenSuccess"));
          onChanged();
        },
      },
    );
  return (
    <div className="stack max-w-full gap-2">
      <div className="flex flex-wrap gap-2">
        {(!template.published || template.hasChanges) && (
          <Button
            size="sm"
            disabled={mutation.isPending}
            onClick={() => update(true)}
          >
            {mutation.isPending ? <Pending /> : <Send size={16} />}
            {t(template.published ? "republish" : "publish")}
          </Button>
        )}
        {template.published && (
          <Button
            size="sm"
            variant="outline"
            disabled={mutation.isPending}
            onClick={() => update(false)}
          >
            {mutation.isPending ? <Pending /> : <EyeOff size={16} />}
            {t("hide")}
          </Button>
        )}
      </div>
      {mutation.error && (
        <div
          role="alert"
          className="stack max-w-sm gap-1 small text-destructive"
        >
          {mutation.error.message === "ADMIN_TEMPLATE_VERSION_CHANGED" ? (
            <>
              <p>{t("listConflict")}</p>
              <Button
                size="sm"
                variant="outline"
                className="self-start"
                onClick={onChanged}
              >
                {t("refreshList")}
              </Button>
            </>
          ) : (
            <p>{t("errors." + templateErrorKey(mutation.error))}</p>
          )}
        </div>
      )}
    </div>
  );
}
