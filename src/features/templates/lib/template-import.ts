import type { Workbook, CellValue } from "exceljs";
import {
  emptyContent,
  type TemplateContent,
  type TemplateIssue,
} from "../types";
import { CATEGORY_NAMES, loadTemplateWorkbook } from "./template-excel";
import { parseMergeRange, type ImportMerge } from "./import-merges";

export const IMPORT_FIELDS = [
  "skip",
  "group",
  "title",
  "destination",
  "duration",
  "currency",
  "description",
  "tags",
  "coverUrl",
  "day",
  "order",
  "activity",
  "startTime",
  "endTime",
  "location",
  "category",
  "cost",
  "note",
] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number];
export interface ImportSheet {
  name: string;
  rows: string[][];
  columns: number;
  // Special values are deliberately blanked, and the user sees their coordinates.
  warnings: TemplateIssue[];
  merges?: ImportMerge[];
}
export interface SheetMapping {
  enabled: boolean;
  headerRow: number;
  fields: ImportField[];
}
export const normalizeHeader = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
const aliases: Record<Exclude<ImportField, "skip">, string[]> = {
  group: ["NhomMau", "Nhóm", "Group", "Template ID", "Trip ID", "Mã nhóm"],
  title: [
    "TenLichTrinh",
    "Tên lịch trình",
    "Tên chuyến đi",
    "Trip name",
    "Template name",
    "Itinerary",
    "Lịch trình",
  ],
  destination: ["DiemDen", "Điểm đến", "Destination", "Thành phố", "City"],
  duration: ["SoNgay", "Số ngày", "Duration", "Days"],
  currency: ["TienTe", "Tiền tệ", "Currency"],
  description: ["MoTa", "Mô tả", "Description"],
  tags: ["Tags", "Tag", "Nhãn"],
  coverUrl: ["AnhBia", "Ảnh bìa", "Cover", "Cover URL"],
  day: ["Ngay", "Ngày", "Day", "Day number"],
  order: ["ThuTu", "Thứ tự", "Order", "STT"],
  activity: [
    "HoatDong",
    "Hoạt động",
    "Tên hoạt động",
    "Activity",
    "Activity name",
    "Nội dung",
    "Công việc",
  ],
  startTime: [
    "BatDau",
    "Bắt đầu",
    "Start",
    "Start time",
    "Giờ bắt đầu",
    "Giờ",
    "Timeline",
    "Thời gian",
  ],
  endTime: ["KetThuc", "Kết thúc", "End", "End time", "Giờ kết thúc"],
  location: ["DiaChi", "Địa chỉ", "Location", "Address", "Địa điểm"],
  category: ["DanhMuc", "Danh mục", "Category", "Loại"],
  cost: ["ChiPhi", "Chi phí", "Cost", "Amount", "Giá", "Chi phí dự kiến"],
  note: ["GhiChu", "Ghi chú", "Note", "Notes", "Review", "Đánh giá"],
};
export function suggestMapping(
  sheet: ImportSheet,
  headerRow?: number,
): SheetMapping {
  const score = (row: string[]) =>
    row.reduce(
      (count, cell) =>
        count +
        Number(
          Object.values(aliases).some((values) =>
            values.some(
              (value) => normalizeHeader(value) === normalizeHeader(cell),
            ),
          ),
        ),
      0,
    );
  const best = sheet.rows
    .slice(0, 20)
    .reduce(
      (at, row, index, rows) => (score(row) > score(rows[at]) ? index : at),
      0,
    );
  const header = headerRow ?? (score(sheet.rows[best] ?? []) ? best + 1 : 0);
  const used = new Set<ImportField>();
  const fields = Array.from(
    { length: sheet.columns },
    (_, index): ImportField => {
      const text = header ? (sheet.rows[header - 1]?.[index] ?? "") : "";
      const field =
        (Object.keys(aliases) as Exclude<ImportField, "skip">[]).find(
          (key) =>
            !used.has(key) &&
            aliases[key].some(
              (alias) => normalizeHeader(alias) === normalizeHeader(text),
            ),
        ) ?? "skip";
      if (field !== "skip") used.add(field);
      return field;
    },
  );
  // In a day-by-day table, “Lịch trình” describes an activity rather than a template name.
  const itineraryColumn = fields.findIndex(
    (field, index) =>
      field === "title" &&
      normalizeHeader(sheet.rows[header - 1]?.[index] ?? "") === "lichtrinh",
  );
  if (
    itineraryColumn >= 0 &&
    fields.includes("day") &&
    !fields.includes("activity")
  )
    fields[itineraryColumn] = "activity";
  return {
    enabled: fields.some((field) => field !== "skip"),
    headerRow: header,
    fields,
  };
}
export function extractImportSheets(workbook: Workbook): ImportSheet[] {
  if (workbook.worksheets.length > 20) throw Error("fileLimit");
  let totalRows = 0,
    cells = 0;
  return workbook.worksheets
    .filter((sheet) => sheet.actualRowCount > 0)
    .map((sheet) => {
      if (
        sheet.rowCount > 5000 ||
        sheet.columnCount > 64 ||
        (totalRows += sheet.rowCount) > 5000
      )
        throw Error("fileLimit");
      const warnings: TemplateIssue[] = [];
      const cellText = (
        value: CellValue,
        row: number,
        column: number,
      ): string => {
        if (value === null || value === undefined) return "";
        if (++cells > 100_000) throw Error("fileLimit");
        if (typeof value === "string") return value.trim();
        if (typeof value === "number" && Number.isFinite(value))
          return String(value);
        if (value instanceof Date) {
          const iso = value.toISOString();
          return iso.startsWith("1899-") ? iso.slice(11, 16) : iso.slice(0, 10);
        }
        if (typeof value === "boolean") return String(value);
        if (typeof value === "object" && "richText" in value)
          return value.richText
            .map((part) => part.text)
            .join("")
            .trim();
        if (typeof value === "object" && "hyperlink" in value)
          return String(value.text ?? "").trim();
        warnings.push({
          key: "cellIgnored",
          sheet: sheet.name,
          row,
          column: String(column),
        });
        return "";
      };
      return {
        name: sheet.name,
        columns: sheet.columnCount,
        warnings,
        merges: (sheet.model.merges ?? []).map(parseMergeRange),
        rows: Array.from({ length: sheet.rowCount }, (_, row) =>
          Array.from({ length: sheet.columnCount }, (_, col) => {
            const cell = sheet.getRow(row + 1).getCell(col + 1);
            return cellText(
              cell.isMerged && cell.master.address !== cell.address
                ? null
                : cell.value,
              row + 1,
              col + 1,
            );
          }),
        ),
      };
    });
}
export async function readImportExcel(data: Uint8Array) {
  return extractImportSheets(await loadTemplateWorkbook(data, true));
}
const categories = new Map(
  Object.entries(CATEGORY_NAMES).map(([key, value]) => [
    normalizeHeader(key),
    value,
  ]),
);
const timeValue = (raw: string) => {
  if (!raw) return null;
  if (/^0(?:\.\d+)?$/.test(raw)) {
    const minutes = Math.round(Number(raw) * 1440);
    if (minutes < 1440)
      return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  }
  const match = raw.match(/^[^\p{L}\p{N}]*(\d{1,2})[h:.](\d{2})(?::00)?$/iu);
  return match ? `${match[1].padStart(2, "0")}:${match[2]}` : raw;
};
const readImportTime = (raw: string) => {
  const time = timeValue(raw);
  // Period descriptions remain notes; no clock time is invented.
  if (time === raw && /\p{L}/u.test(raw) && !/\d\s*[:h.]\s*\d/i.test(raw))
    return null;
  return time;
};
const readImportCost = (raw: string) => {
  if (!raw) return 0;
  const compact = raw.replace(/\s/g, "");
  if (/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(compact)) return Number(compact);
  // Only a single explicit k/thousand/million amount is unambiguous. Ranges and bundled prices stay notes.
  const amounts = [
    ...raw.matchAll(
      /(\d+(?:[.,]\d+)?)\s*(triệu|trieu|nghìn|nghin|ngàn|ngan|k|tr)(?!\p{L})/giu,
    ),
  ];
  if (
    amounts.length === 1 &&
    !/\d\s*(?:k\s*)?[-–—]\s*\d/i.test(raw) &&
    !/-\s*\d/.test(raw)
  ) {
    const unit = amounts[0][2].toLowerCase();
    return (
      Number(amounts[0][1].replace(",", ".")) *
      (["tr", "triệu", "trieu"].includes(unit) ? 1_000_000 : 1000)
    );
  }
  if (/\p{L}/u.test(raw) || /\d\s*[-–—]\s*\d/.test(raw)) return 0;
  return Number.NaN;
};
/** Only standalone, explicit day labels are structural rows. */
export const readDayHeading = (row: string[]) => {
  const cells = [...new Set(row.map((cell) => cell.trim()).filter(Boolean))];
  if (cells.length !== 1) return null;
  const label = cells[0];
  const numbered = label.match(
    /^(?:ngày|ngay|day)\s*(\d+)(?:\s*[:–—-]\s*.+)?$/i,
  );
  if (numbered) return { label, number: numbered[1], date: "" };
  const dated = label.match(
    /^(?:(?:thứ\s*[2-7]|thu\s*[2-7]|t[2-7]|cn|chủ\s*nhật|chu\s*nhat|ngày|ngay|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\s*[,–—:-]?\s*)?(\d{1,2})[/.](\d{1,2})(?:[/.](\d{4}))?$/i,
  );
  if (!dated) return null;
  const day = Number(dated[1]),
    month = Number(dated[2]),
    year = Number(dated[3] || 2000);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCDate() !== day || date.getUTCMonth() !== month - 1)
    return null;
  return { label, number: "", date: `${year}-${month}-${day}` };
};

const readTimeRange = (raw: string) => {
  const match = raw.match(
    /^(\d{1,2}[:h.]\d{2})\s*[-–—]\s*(\d{1,2}[:h.]\d{2})$/i,
  );
  if (!match) return null;
  const start = timeValue(match[1])!,
    end = timeValue(match[2])!;
  if (![start, end].every((time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time)))
    return null;
  // An overnight range has no end-day field in the template schema.
  return end < start ? { start: null, end: null } : { start, end };
};
/** No input rows are silently dropped. Structural/numeric ambiguities block conversion for correction. */
export function convertImportSheets(
  sheets: ImportSheet[],
  mappings: SheetMapping[],
) {
  const templates: TemplateContent[] = [],
    issues: TemplateIssue[] = [];
  const groups = new Map<string, TemplateContent>();
  const rows: {
    sheet: ImportSheet;
    index: number;
    values: Partial<Record<ImportField, string>>;
    fields: ImportField[];
    dayHeading: ReturnType<typeof readDayHeading>;
  }[] = [];
  sheets.forEach((sheet, at) => {
    const mapping = mappings[at];
    if (!mapping?.enabled) return;
    const assigned = mapping.fields.filter((field) => field !== "skip");
    if (!assigned.length || new Set(assigned).size !== assigned.length) {
      issues.push({ key: "mapping", sheet: sheet.name, row: 0, column: "" });
      return;
    }
    sheet.rows.forEach((row, index) => {
      if (index < mapping.headerRow || row.every((cell) => !cell)) return;
      const values: Partial<Record<ImportField, string>> = {};
      mapping.fields.forEach((field, col) => {
        if (field !== "skip") values[field] = row[col]?.trim() ?? "";
      });
      const dayHeading = readDayHeading(row);
      if (dayHeading) {
        // A merged heading can sit in the time, location or activity column.
        // It supplies day context, never an activity or template title.
        for (const field of Object.keys(values) as ImportField[])
          delete values[field];
        if (dayHeading.number) values.day = dayHeading.number;
      }
      // Nonempty, unmapped rows are shown as errors rather than disappearing.
      if (!dayHeading && Object.values(values).every((value) => !value)) {
        issues.push({
          key: "unmappedRow",
          sheet: sheet.name,
          row: index + 1,
          column: "",
        });
        return;
      }
      rows.push({ sheet, index, values, fields: mapping.fields, dayHeading });
    });
  });
  const getGroup = (key: string) => {
    if (!groups.has(key)) {
      const content = emptyContent();
      groups.set(key, content);
      templates.push(content);
    }
    return groups.get(key)!;
  };
  // Establish explicit groups before joining activity-only sheets (sheet order is irrelevant).
  for (const row of rows) {
    const { values: v } = row;
    if (v.group || v.title) getGroup(v.group || v.title!);
  }
  const zeroBasedGroups = new Set<string>();
  const previousGroups = new Map<string, string>();
  for (const { sheet, values: v } of rows) {
    const key =
      v.group ||
      v.title ||
      previousGroups.get(sheet.name) ||
      (groups.size <= 1
        ? (groups.keys().next().value ?? "__single")
        : undefined);
    if (key) {
      previousGroups.set(sheet.name, key);
      if (/^(?:ngày|ngay|day)?\s*0$/i.test(v.day ?? ""))
        zeroBasedGroups.add(key);
    }
  }
  const periods = new Map<string, string>();
  const inherited = new Map<string, { group: string; day: number }>();
  const currencies = new Map<string, string>();
  const datedDays = new Map<string, Map<string, number>>();
  for (const { sheet, index, values: v, fields, dayHeading } of rows) {
    const problem = (key: string, column: string) =>
      issues.push({ key, sheet: sheet.name, row: index + 1, column });
    let key = v.group || v.title || inherited.get(sheet.name)?.group;
    if (!key && groups.size <= 1)
      key = groups.keys().next().value ?? "__single";
    if (!key) {
      problem("ambiguousGroup", "group");
      continue;
    }
    const content = getGroup(key);
    let dayNumber =
      inherited.get(sheet.name)?.group === key
        ? inherited.get(sheet.name)!.day
        : 1;
    const number = (raw: string) => Number(raw.replace(/\s/g, ""));
    if (v.day) {
      const day = v.day.match(/^(?:ngày|ngay|day)?\s*(\d+)$/i);
      if (
        !day ||
        Number(day[1]) < 0 ||
        Number(day[1]) + Number(zeroBasedGroups.has(key)) > 60
      ) {
        problem("days", "day");
        continue;
      }
      dayNumber = Number(day[1]) + Number(zeroBasedGroups.has(key));
    }
    if (dayHeading?.date) {
      const sectionKey = JSON.stringify([sheet.name, key]);
      const dates = datedDays.get(sectionKey) ?? new Map<string, number>();
      if (!dates.has(dayHeading.date))
        dates.set(dayHeading.date, dates.size + 1);
      datedDays.set(sectionKey, dates);
      dayNumber = dates.get(dayHeading.date)!;
      if (dayNumber > 60) {
        problem("days", "day");
        continue;
      }
    }
    inherited.set(sheet.name, { group: key, day: dayNumber });
    for (const field of [
      "title",
      "destination",
      "description",
      "coverUrl",
    ] as const) {
      if (v[field]) {
        if (content[field] && content[field] !== v[field])
          problem("metadataConflict", field);
        else content[field] = v[field];
      }
    }
    if (v.currency) {
      const currency = v.currency.toUpperCase();
      if (currencies.has(key) && currencies.get(key) !== currency)
        problem("metadataConflict", "currency");
      currencies.set(key, currency);
      content.currency = currency;
    }
    if (v.tags)
      content.tags = [
        ...new Set([
          ...content.tags,
          ...v.tags
            .split(/[,;]/)
            .map((tag) => tag.trim())
            .filter(Boolean),
        ]),
      ];
    const duration = v.duration ? number(v.duration) : 1;
    if (!Number.isInteger(duration) || duration < 1 || duration > 60) {
      problem("days", "duration");
      continue;
    }
    while (content.snapshot.days.length < Math.max(duration, dayNumber))
      content.snapshot.days.push({
        dayNumber: content.snapshot.days.length + 1,
        title: "",
        note: "",
        activities: [],
      });
    if (zeroBasedGroups.has(key) && v.day)
      content.snapshot.days[dayNumber - 1].title = v.day;
    if (dayHeading) {
      content.snapshot.days[dayNumber - 1].title = dayHeading.label;
      continue;
    }
    if (!v.activity && !fields.includes("activity")) continue;
    // A day-only row is a rest day; details without an activity title remain editable in review.
    if (
      !v.activity &&
      ![v.startTime, v.endTime, v.location, v.category, v.cost, v.note].some(
        Boolean,
      )
    )
      continue;
    const cost = readImportCost(v.cost ?? "");
    if (
      !Number.isFinite(cost) ||
      cost < 0 ||
      cost > 9999999999999.99 ||
      Math.abs(cost * 100 - Math.round(cost * 100)) > 0.01
    ) {
      problem("cost", "cost");
      continue;
    }
    const periodKey = JSON.stringify([sheet.name, key, dayNumber]);
    if (v.startTime)
      periods.set(
        periodKey,
        readImportTime(v.startTime) === null ? v.startTime : "",
      );
    const sourceStart = v.startTime || periods.get(periodKey) || "";
    const range = !v.endTime ? readTimeRange(sourceStart) : null;
    const multipleRanges =
      !v.endTime &&
      /[\r\n]/.test(sourceStart) &&
      sourceStart
        .split(/\r?\n/)
        .filter((line) => line.trim())
        .every((line) => readTimeRange(line.trim()));
    const startTime = range
        ? range.start
        : multipleRanges
          ? null
          : readImportTime(sourceStart),
      endTime = range
        ? range.end
        : multipleRanges
          ? null
          : readImportTime(v.endTime ?? "");
    const sourceHeader =
      sheet.rows[mappings[sheets.indexOf(sheet)].headerRow - 1];
    const extraNotes: string[] = [];
    for (const [field, raw, normalized, fallback] of [
      ["startTime", sourceStart, startTime, "Time"],
      ["endTime", v.endTime ?? "", endTime, "End time"],
      ["cost", v.cost ?? "", String(cost), "Cost"],
    ] as const) {
      if (raw && raw !== normalized)
        extraNotes.push(
          `${sourceHeader?.[fields.indexOf(field)] || fallback}: ${raw}`,
        );
    }
    const note = [v.note ?? "", ...extraNotes].filter(Boolean).join("\n");
    if (
      [startTime, endTime].some(
        (time) => time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time),
      ) ||
      (startTime && endTime && endTime < startTime)
    ) {
      problem("time", "startTime/endTime");
      continue;
    }
    const order = v.order
      ? Number(v.order)
      : content.snapshot.days[dayNumber - 1].activities.length + 1;
    if (!Number.isInteger(order) || order < 1) {
      problem("order", "order");
      continue;
    }
    const category = v.category
      ? (categories.get(normalizeHeader(v.category)) ??
        v.category.toUpperCase())
      : "OTHER";
    content.snapshot.days[dayNumber - 1].activities.push({
      title: v.activity ?? "",
      startTime,
      endTime,
      location: v.location ?? "",
      category,
      estimatedCost: cost,
      orderIndex: order,
      note,
    });
  }
  for (const content of templates)
    for (const day of content.snapshot.days) {
      day.activities.sort((a, b) => a.orderIndex - b.orderIndex);
      day.activities.forEach((activity, index) => {
        activity.orderIndex = index;
      });
    }
  if (
    templates.length > 50 ||
    templates.reduce(
      (count, item) =>
        count +
        item.snapshot.days.reduce((sum, day) => sum + day.activities.length, 0),
      0,
    ) > 2000
  )
    issues.push({ key: "fileLimit", sheet: "", row: 0, column: "" });
  if (!templates.length)
    issues.push({ key: "emptyFile", sheet: "", row: 0, column: "" });
  return { templates, issues };
}
