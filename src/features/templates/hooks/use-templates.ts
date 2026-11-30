"use client";
import useAdminQuery from "@/base/hooks/use-admin-query";
import useDebouncedValue from "@/base/hooks/use-debounced-value";
import useMutationRequest from "@/base/hooks/use-mutation-request";
import { request } from "@/base/api";
import type { Page } from "@/base/lib/types";
import type {
  TemplateContent,
  TemplateSummary,
  TemplateDetail,
  SaveTemplate,
  ChangeVisibility,
} from "../types";
export function useTemplates(search: string, status: string, page: number) {
  const q = useDebouncedValue(search.trim(), 300);
  return useAdminQuery<Page<TemplateSummary>>(
    "templates?" +
      new URLSearchParams({ q, status, page: String(page), size: "12" }),
  );
}
export function useTemplate(id?: string) {
  return useAdminQuery<TemplateDetail>(
    "templates/" + encodeURIComponent(id ?? ""),
    Boolean(id),
  );
}
export function useSaveTemplate() {
  return useMutationRequest<TemplateDetail, SaveTemplate>({
    mutationKey: ["admin-template-save"],
    mutationFn: (value) =>
      request(
        value.id ? "PUT" : "POST",
        "/admin/templates" + (value.id ? "/" + value.id : ""),
        { content: value.content, version: value.version },
      ),
  });
}
export function useTemplateVisibility() {
  return useMutationRequest<TemplateDetail, ChangeVisibility>({
    mutationKey: ["admin-template-visibility"],
    mutationFn: ({ id, ...body }) =>
      request("POST", "/admin/templates/" + id + "/visibility", body),
  });
}
export function useImportTemplates() {
  return useMutationRequest<TemplateSummary[], TemplateContent[]>({
    mutationKey: ["admin-template-import"],
    mutationFn: (templates) =>
      request("POST", "/admin/templates/import", { templates }),
  });
}

export function useUploadTemplateCover() {
  return useMutationRequest<{ uploadId: string; url: string }, File>({
    mutationKey: ["admin-template-cover-upload"],
    mutationFn: (file) => {
      const form = new FormData();
      form.append("file", file);
      return request("POST", "/admin/templates/cover-image", form);
    },
  });
}
