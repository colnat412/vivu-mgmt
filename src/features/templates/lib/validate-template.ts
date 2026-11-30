import {
  ACTIVITY_CATEGORIES,
  TEMPLATE_TAGS,
  type TemplateContent,
} from "../types";
export interface ContentIssue {
  key: string;
  day?: number;
  activity?: number;
}
export function validateTemplate(
  content: TemplateContent,
  publishing = false,
): ContentIssue[] {
  const issues: ContentIssue[] = [];
  if (!content.title.trim() || content.title.length > 200)
    issues.push({ key: "title" });
  if (!content.destination.trim() || content.destination.length > 255)
    issues.push({ key: "destination" });
  if ((content.description?.length ?? 0) > 5000) issues.push({ key: "text" });
  try {
    if (!/^[A-Z]{3}$/.test(content.currency)) throw Error();
    new Intl.NumberFormat("en", {
      style: "currency",
      currency: content.currency,
    }).format(0);
    if (!Intl.supportedValuesOf("currency").includes(content.currency))
      throw Error();
  } catch {
    issues.push({ key: "currency" });
  }
  if (
    content.tags.length > 5 ||
    content.tags.some(
      (tag) => !TEMPLATE_TAGS.includes(tag as (typeof TEMPLATE_TAGS)[number]),
    )
  )
    issues.push({ key: "tags" });
  if (content.coverUrl) {
    try {
      const url = new URL(content.coverUrl);
      if (url.protocol !== "https:" || url.username || url.password)
        throw Error();
    } catch {
      issues.push({ key: "cover" });
    }
  }
  if (content.snapshot.days.length < 1 || content.snapshot.days.length > 60)
    issues.push({ key: "days" });
  let count = 0;
  content.snapshot.days.forEach((day, dayIndex) => {
    if (
      day.dayNumber !== dayIndex + 1 ||
      (day.title?.length ?? 0) > 255 ||
      (day.note?.length ?? 0) > 5000
    )
      issues.push({ key: "days", day: dayIndex + 1 });
    day.activities.forEach((activity, index) => {
      const at = { day: dayIndex + 1, activity: index + 1 };
      if (
        !activity.title.trim() ||
        activity.title.length > 255 ||
        (activity.location?.length ?? 0) > 255 ||
        (activity.note?.length ?? 0) > 5000 ||
        activity.orderIndex !== index
      )
        issues.push({ key: "activity", ...at });
      if (
        !ACTIVITY_CATEGORIES.includes(
          activity.category as (typeof ACTIVITY_CATEGORIES)[number],
        )
      )
        issues.push({ key: "category", ...at });
      const validTime = (time: string | null) =>
        !time || /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(time);
      if (
        !validTime(activity.startTime) ||
        !validTime(activity.endTime) ||
        (activity.startTime &&
          activity.endTime &&
          activity.endTime.padEnd(8, ":00") <
            activity.startTime.padEnd(8, ":00"))
      )
        issues.push({ key: "time", ...at });
      if (
        !Number.isFinite(activity.estimatedCost) ||
        activity.estimatedCost < 0 ||
        activity.estimatedCost > 9999999999999.99 ||
        Math.abs(
          activity.estimatedCost * 100 -
            Math.round(activity.estimatedCost * 100),
        ) > 0.01
      )
        issues.push({ key: "cost", ...at });
      count++;
    });
  });
  if (count > 1000 || (publishing && count === 0))
    issues.push({ key: "activities" });
  return issues;
}
export function templateErrorKey(error: { message: string } | null) {
  if (error?.message === "INVALID_TEMPLATE_SNAPSHOT") return "publishInvalid";
  if (error?.message === "ADMIN_TEMPLATE_CODE_EXISTS") return "codeExists";
  if (error?.message === "ADMIN_TEMPLATE_IMPORT_EXISTS") return "importExists";
  if (error?.message === "ADMIN_TEMPLATE_VERSION_CHANGED") return "conflict";
  return "failed";
}
