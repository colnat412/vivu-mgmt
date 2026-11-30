import type { TemplateDay } from "../types";

/** Imported day labels already carry their numbering, including preparation day 0. */
export function templateDayLabel(day: TemplateDay, fallback: string) {
  const title = day.title?.trim();
  if (!title) return fallback;
  if (/^(?:ngày|ngay|day)\s*\d+$/i.test(title)) return title;
  return `${fallback} · ${title}`;
}
