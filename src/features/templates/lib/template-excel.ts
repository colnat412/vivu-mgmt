import type { Workbook, CellValue, Worksheet } from "exceljs";
import {
  ACTIVITY_CATEGORIES,
  TEMPLATE_TAGS,
  emptyContent,
  type TemplateContent,
  type TemplateIssue,
} from "../types";
import { validateTemplate } from "./validate-template";
import { parseMergeRange, mergeIndex } from "./import-merges";

export const SHEETS = {
  templates: "LichTrinh",
  activities: "HoatDong",
} as const;
export const HEADERS = {
  templates: [
    "NhomMau",
    "TenLichTrinh",
    "DiemDen",
    "SoNgay",
    "TienTe",
    "MoTa",
    "Tags",
    "AnhBia",
  ],
  activities: [
    "NhomMau",
    "Ngay",
    "ThuTu",
    "HoatDong",
    "BatDau",
    "KetThuc",
    "DiaChi",
    "DanhMuc",
    "ChiPhi",
    "GhiChu",
  ],
};
export const CATEGORY_NAMES: Record<string, string> = {
  "Tham quan": "VISIT",
  "Ăn uống": "FOOD_BEVERAGE",
  "Lưu trú": "ACCOMMODATION",
  "Di chuyển": "TRANSPORTATION",
  Vé: "SIGHTSEEING",
  "Mua sắm": "SHOPPING",
  Khác: "OTHER",
  Sightseeing: "VISIT",
  "Food & drinks": "FOOD_BEVERAGE",
  Accommodation: "ACCOMMODATION",
  Transport: "TRANSPORTATION",
  Tickets: "SIGHTSEEING",
  Shopping: "SHOPPING",
  Other: "OTHER",
};

/** Bound ZIP expansion before the Excel reader allocates worksheet XML. */
export function validateWorkbookArchive(data: Uint8Array) {
  if (data.byteLength > 2_000_000) throw new Error("fileLimit");
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let end = -1;
  for (
    let at = data.length - 22;
    at >= Math.max(0, data.length - 65557);
    at--
  ) {
    if (view.getUint32(at, true) === 0x06054b50) {
      end = at;
      break;
    }
  }
  if (end < 0) throw new Error("fileInvalid");
  const entries = view.getUint16(end + 10, true),
    directory = view.getUint32(end + 16, true);
  if (entries > 200 || directory >= end) throw new Error("fileLimit");
  let cursor = directory,
    expanded = 0;
  for (let i = 0; i < entries; i++) {
    if (cursor + 46 > end || view.getUint32(cursor, true) !== 0x02014b50)
      throw new Error("fileInvalid");
    expanded += view.getUint32(cursor + 24, true);
    if (expanded > 20_000_000 || view.getUint16(cursor + 8, true) & 1)
      throw new Error("fileLimit");
    cursor +=
      46 +
      view.getUint16(cursor + 28, true) +
      view.getUint16(cursor + 30, true) +
      view.getUint16(cursor + 32, true);
    if (cursor > end) throw new Error("fileInvalid");
  }
}

export function parseTemplateWorkbook(workbook: Workbook): {
  templates: TemplateContent[];
  issues: TemplateIssue[];
} {
  const issues: TemplateIssue[] = [];
  const templates: TemplateContent[] = [];
  const byCode = new Map<string, TemplateContent>();
  const rowByCode = new Map<string, number>();
  const referenceByTemplate = new Map<TemplateContent, string>();
  const issue = (key: string, sheet: string, row: number, column: string) =>
    issues.push({ key, sheet, row, column });
  const sheet = (name: string, headers: string[]): Worksheet | null => {
    const value = workbook.getWorksheet(name);
    if (!value) {
      issue("sheet", name, 1, "");
      return null;
    }
    if (value.rowCount > (name === SHEETS.templates ? 51 : 2001)) {
      issue("fileLimit", name, 1, "");
      return null;
    }
    headers.forEach((header, index) => {
      if (
        value
          .getRow(1)
          .getCell(index + 1)
          .text.trim() !== header
      )
        issue("headers", name, 1, header);
    });
    return value;
  };
  const text = (
    value: CellValue,
    name: string,
    row: number,
    column: string,
  ): string => {
    if (value === null || value === undefined) return "";
    if (typeof value === "string") return value.trim();
    if (typeof value === "number" && Number.isFinite(value))
      return String(value);
    issue("cell", name, row, column);
    return "";
  };
  const main = sheet(SHEETS.templates, HEADERS.templates);
  const activities = sheet(SHEETS.activities, HEADERS.activities);
  main?.eachRow((row, index) => {
    if (index === 1 || !row.hasValues) return;
    const values = HEADERS.templates.map((header, at) =>
      text(row.getCell(at + 1).value, SHEETS.templates, index, header),
    );
    if (values.every((value) => !value)) return;
    const [
      code,
      title,
      destination,
      days,
      currency,
      description,
      tags,
      coverUrl,
    ] = values;
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/.test(code)) {
      issue("group", SHEETS.templates, index, "NhomMau");
      return;
    }
    if (byCode.has(code)) {
      issue("duplicate", SHEETS.templates, index, "NhomMau");
      return;
    }
    const dayCount = Number(days);
    if (!Number.isInteger(dayCount) || dayCount < 1 || dayCount > 60) {
      issue("days", SHEETS.templates, index, "SoNgay");
      return;
    }
    const content: TemplateContent = {
      ...emptyContent(),
      title,
      destination,
      currency,
      description,
      coverUrl,
      tags: tags ? tags.split(",").map((tag) => tag.trim()) : [],
      snapshot: {
        schemaVersion: 1,
        checklists: [],
        days: Array.from({ length: dayCount }, (_, day) => ({
          dayNumber: day + 1,
          title: "",
          note: "",
          activities: [],
        })),
      },
    };
    byCode.set(code, content);
    rowByCode.set(code, index);
    referenceByTemplate.set(content, code);
    templates.push(content);
  });
  const orders = new Set<string>();
  activities?.eachRow((row, index) => {
    if (index === 1 || !row.hasValues) return;
    const values = HEADERS.activities.map((header, at) =>
      text(row.getCell(at + 1).value, SHEETS.activities, index, header),
    );
    if (values.every((value) => !value)) return;
    const [
      code,
      dayValue,
      orderValue,
      title,
      start,
      end,
      location,
      categoryValue,
      cost,
      note,
    ] = values;
    const content = byCode.get(code),
      day = Number(dayValue),
      order = Number(orderValue);
    if (!content) {
      issue("unknownCode", SHEETS.activities, index, "NhomMau");
      return;
    }
    if (
      !Number.isInteger(day) ||
      day < 1 ||
      day > content.snapshot.days.length
    ) {
      issue("dayRange", SHEETS.activities, index, "Ngay");
      return;
    }
    if (
      !Number.isInteger(order) ||
      order < 1 ||
      orders.has(`${code}:${day}:${order}`)
    ) {
      issue("order", SHEETS.activities, index, "ThuTu");
      return;
    }
    orders.add(`${code}:${day}:${order}`);
    const time = (raw: string, field: string) => {
      if (!raw) return null;
      // Excel may store a time as a fraction of a day; no timezone conversion.
      if (/^0(?:\.\d+)?$/.test(raw)) {
        const minutes = Math.round(Number(raw) * 1440);
        if (minutes < 1440)
          return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
      }
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(raw))
        issue("time", SHEETS.activities, index, field);
      return raw;
    };
    const activity = {
      title,
      startTime: time(start, "BatDau"),
      endTime: time(end, "KetThuc"),
      location,
      category: CATEGORY_NAMES[categoryValue] ?? categoryValue,
      estimatedCost: cost ? Number(cost) : 0,
      orderIndex: order,
      note,
    };
    const sample: TemplateContent = {
      ...content,
      snapshot: {
        schemaVersion: 1,
        checklists: [],
        days: [
          {
            dayNumber: 1,
            title: "",
            note: "",
            activities: [{ ...activity, orderIndex: 0 }],
          },
        ],
      },
    };
    for (const item of validateTemplate(sample).filter(
      (value) => value.activity !== undefined,
    ))
      issue(
        item.key,
        SHEETS.activities,
        index,
        item.key === "category"
          ? "DanhMuc"
          : item.key === "cost"
            ? "ChiPhi"
            : item.key === "time"
              ? "BatDau/KetThuc"
              : "HoatDong",
      );
    content.snapshot.days[day - 1].activities.push(activity);
  });
  for (const content of templates) {
    for (const day of content.snapshot.days) {
      day.activities.sort((a, b) => a.orderIndex - b.orderIndex);
      day.activities.forEach((activity, index) => {
        activity.orderIndex = index;
      });
    }
    for (const value of validateTemplate(content, true).filter(
      (item) => item.activity === undefined,
    ))
      issue(
        value.key,
        SHEETS.templates,
        rowByCode.get(referenceByTemplate.get(content) ?? "") ?? 2,
        referenceByTemplate.get(content) ?? "",
      );
  }
  if (!templates.length) issue("emptyFile", SHEETS.templates, 2, "");
  return { templates, issues };
}

export async function loadTemplateWorkbook(
  data: Uint8Array,
  preserveMerges = false,
) {
  validateWorkbookArchive(data);
  if (preserveMerges) {
    // Validate ranges before ExcelJS allocates cells for them.
    const [{ default: JSZip }, { SaxesParser }] = await Promise.all([
      import("jszip"),
      import("saxes"),
    ]);
    const zip = await JSZip.loadAsync(data);
    let mergedCells = 0;
    for (const entry of zip.filter((name) =>
      /^xl\/worksheets\/[^/]+\.xml$/.test(name),
    )) {
      const ranges: ReturnType<typeof parseMergeRange>[] = [];
      const parser = new SaxesParser();
      parser.on("opentag", (tag) => {
        if (tag.name.split(":").at(-1) !== "mergeCell") return;
        const range = parseMergeRange(String(tag.attributes.ref ?? ""));
        mergedCells +=
          (range.bottom - range.top + 1) * (range.right - range.left + 1);
        if (mergedCells > 100_000) throw Error("fileLimit");
        ranges.push(range);
      });
      parser.write(await entry.async("string")).close();
      mergeIndex(ranges);
    }
  }
  const { Workbook } = await import("exceljs");
  const book = new Workbook();
  await book.xlsx.load(
    data as unknown as Parameters<typeof book.xlsx.load>[0],
    {
      ignoreNodes: [
        "drawing",
        "picture",
        "conditionalFormatting",
        "dataValidations",
        "extLst",
        ...(preserveMerges ? [] : ["mergeCells"]),
        "hyperlinks",
      ],
    },
  );
  return book;
}

export async function readTemplateExcel(data: Uint8Array) {
  return parseTemplateWorkbook(await loadTemplateWorkbook(data));
}

export async function createTemplateWorkbook(
  categoryLabels: string[],
  help: string,
) {
  const { Workbook } = await import("exceljs");
  const book = new Workbook();
  book.creator = "Vi Vu";
  const main = book.addWorksheet(SHEETS.templates);
  const activities = book.addWorksheet(SHEETS.activities);
  for (const [sheet, headers] of [
    [main, HEADERS.templates],
    [activities, HEADERS.activities],
  ] as const) {
    sheet.addRow(headers);
    sheet.views = [{ state: "frozen", ySplit: 1 }];
    sheet.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    sheet.getRow(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E3A8A" },
    };
    headers.forEach((_, at) => {
      sheet.getColumn(at + 1).width = at === 0 ? 20 : 26;
    });
    sheet.getCell("A1").note = help;
  }
  for (let row = 2; row <= 51; row++) {
    main.getCell(row, 4).dataValidation = {
      type: "whole",
      operator: "between",
      allowBlank: true,
      formulae: [1, 60],
      showErrorMessage: true,
    };
    main.getCell(row, 5).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: ['"VND,USD,EUR,THB,JPY,KRW"'],
      showErrorMessage: true,
    };
    main.getCell(row, 7).note = TEMPLATE_TAGS.join(", ");
  }
  for (let row = 2; row <= 2001; row++) {
    activities.getCell(row, 8).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: ['"' + categoryLabels.join(",") + '"'],
      showErrorMessage: true,
    };
    activities.getCell(row, 5).numFmt = "@";
    activities.getCell(row, 6).numFmt = "@";
  }
  return book;
}
export function saveExcelBlob(data: BlobPart, filename: string) {
  const url = URL.createObjectURL(
    new Blob([data], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export { ACTIVITY_CATEGORIES };
