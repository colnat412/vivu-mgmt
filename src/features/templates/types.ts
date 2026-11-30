export const ACTIVITY_CATEGORIES = [
  "VISIT",
  "FOOD_BEVERAGE",
  "ACCOMMODATION",
  "TRANSPORTATION",
  "SIGHTSEEING",
  "SHOPPING",
  "OTHER",
] as const;
export const TEMPLATE_TAGS = [
  "RELAXED",
  "ADVENTURE",
  "FOOD",
  "CULTURE",
  "FAMILY",
  "NATURE",
] as const;
export interface TemplateActivity {
  title: string;
  startTime: string | null;
  endTime: string | null;
  location: string | null;
  category: string;
  estimatedCost: number;
  orderIndex: number;
  note: string | null;
}
export interface TemplateDay {
  dayNumber: number;
  title: string | null;
  note: string | null;
  activities: TemplateActivity[];
}
export interface TemplateContent {
  title: string;
  destination: string;
  description: string | null;
  currency: string;
  tags: string[];
  coverUrl: string | null;
  coverUploadId?: string | null;
  snapshot: {
    schemaVersion: number;
    days: TemplateDay[];
    checklists: { title: string; category: string }[];
  };
}
export interface TemplateSummary {
  id: string;
  code: string;
  title: string;
  destination: string;
  durationDays: number;
  currency: string;
  published: boolean;
  hasChanges: boolean;
  version: number;
  updatedAt: string | null;
}
export interface TemplateDetail {
  summary: TemplateSummary;
  content: TemplateContent;
  publicTemplateId: string | null;
}
export interface SaveTemplate {
  id?: string;
  content: TemplateContent;
  version: number | null;
}
export interface ChangeVisibility {
  id: string;
  version: number;
  published: boolean;
}
export interface TemplateIssue {
  key: string;
  sheet: string;
  row: number;
  column: string;
}
export const emptyContent = (): TemplateContent => ({
  title: "",
  destination: "",
  description: "",
  currency: "VND",
  tags: [],
  coverUrl: "",
  snapshot: {
    schemaVersion: 1,
    days: [{ dayNumber: 1, title: "", note: "", activities: [] }],
    checklists: [],
  },
});
export const emptyActivity = (orderIndex: number): TemplateActivity => ({
  title: "",
  startTime: null,
  endTime: null,
  location: "",
  category: "VISIT",
  estimatedCost: 0,
  orderIndex,
  note: "",
});
