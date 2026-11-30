"use client";
import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/base/components/ui/button";
import { cn } from "@/base/lib/utils";
import { templateDayLabel } from "../lib/template-day-label";
import type { TemplateDay } from "../types";
interface TemplateDayTabsProps {
  days: TemplateDay[];
  selectedDay: number;
  onSelectDay: (index: number) => void;
  disabled?: boolean;
}
export function TemplateDayTabs({
  days,
  selectedDay,
  onSelectDay,
  disabled,
}: TemplateDayTabsProps) {
  const t = useTranslations("templatesUI");
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = container.current;
    const active = root?.querySelector<HTMLButtonElement>(
      '[aria-pressed="true"]',
    );
    if (!root || !active) return;
    const bounds = root.getBoundingClientRect();
    const tab = active.getBoundingClientRect();
    if (tab.left < bounds.left) root.scrollBy({ left: tab.left - bounds.left });
    else if (tab.right > bounds.right)
      root.scrollBy({ left: tab.right - bounds.right });
  }, [selectedDay, days.length]);
  return (
    <div
      ref={container}
      role="group"
      aria-label={t("selectDay")}
      className="flex w-full min-w-0 snap-x gap-2 overflow-x-auto overscroll-x-contain rounded-xl border bg-muted/40 p-2 [scrollbar-width:thin]"
    >
      {days.map((day, index) => {
        const label = templateDayLabel(day, t("day", { day: day.dayNumber }));
        return (
          <Button
            key={day.dayNumber}
            type="button"
            variant={selectedDay === index ? "default" : "outline"}
            disabled={disabled}
            aria-pressed={selectedDay === index}
            title={label}
            className={cn(
              "h-auto min-h-16 min-w-30 flex-[1_0_120px] snap-start flex-col gap-1 rounded-lg border px-4 py-3",
              selectedDay === index
                ? "border-primary shadow-sm"
                : "border-border shadow-none",
            )}
            onClick={() => onSelectDay(index)}
          >
            <span className="w-full min-w-0 truncate text-sm font-semibold">
              {label}
            </span>
            <span
              className={cn(
                "text-xs font-normal",
                selectedDay === index
                  ? "text-primary-foreground/85"
                  : "text-muted-foreground",
              )}
            >
              {t("dayActivityCount", { count: day.activities.length })}
            </span>
          </Button>
        );
      })}
    </div>
  );
}
