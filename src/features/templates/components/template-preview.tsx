"use client";
import Image from "next/image";
import { useState } from "react";
import { TemplateDayTabs } from "./template-day-tabs";
import { useLocale, useTranslations } from "next-intl";
import { templateDayLabel } from "../lib/template-day-label";
import type { TemplateContent } from "../types";
interface TemplatePreviewProps {
  content: TemplateContent;
}
export function TemplatePreview({ content }: TemplatePreviewProps) {
  const t = useTranslations("templatesUI");
  const locale = useLocale();
  const [daySelection, setDaySelection] = useState(0);
  const selectedDay = Math.min(daySelection, content.snapshot.days.length - 1);
  const money = (amount: number) => {
    try {
      return new Intl.NumberFormat(locale, {
        style: "currency",
        currency: content.currency,
      }).format(amount);
    } catch {
      return `${amount} ${content.currency}`;
    }
  };
  return (
    <div className="stack min-w-0 gap-5">
      {content.coverUrl && /^https:\/\//i.test(content.coverUrl) && (
        <Image
          unoptimized
          src={content.coverUrl}
          alt=""
          width={900}
          height={300}
          className="h-44 w-full rounded-lg object-cover"
        />
      )}
      <div className="stack gap-2">
        <h2 className="break-words">{content.title.trim() || t("untitled")}</h2>
        <p className="muted">
          {content.destination.trim() ? `${content.destination} · ` : ""}
          {t("duration", { count: content.snapshot.days.length })}
        </p>
        {content.description && (
          <p className="whitespace-pre-wrap break-words">
            {content.description}
          </p>
        )}
        {content.tags.length > 0 && (
          <div className="row flex-wrap gap-2">
            {content.tags.map((tag) => (
              <span key={tag} className="badge">
                {t.has("tags." + tag) ? t("tags." + tag) : tag}
              </span>
            ))}
          </div>
        )}
      </div>
      <TemplateDayTabs
        days={content.snapshot.days}
        selectedDay={selectedDay}
        onSelectDay={setDaySelection}
      />
      {content.snapshot.days.slice(selectedDay, selectedDay + 1).map((day) => (
        <section key={day.dayNumber} className="stack gap-3">
          <h3 className="font-semibold">
            {templateDayLabel(day, t("day", { day: day.dayNumber }))}
          </h3>
          {day.note && (
            <p className="muted whitespace-pre-wrap break-words">{day.note}</p>
          )}
          {!day.activities.length && (
            <p className="muted small">{t("restDay")}</p>
          )}
          <ol className="stack gap-3">
            {day.activities.map((activity, index) => (
              <li key={index} className="stack gap-1 rounded-lg border p-3">
                <div className="row flex-wrap between gap-2">
                  <strong className="break-words">
                    {index + 1}. {activity.title}
                  </strong>
                  <span className="small muted">
                    {t.has("categories." + activity.category)
                      ? t("categories." + activity.category)
                      : activity.category}
                  </span>
                </div>
                {(activity.startTime || activity.endTime) && (
                  <p className="muted small">
                    {activity.startTime?.slice(0, 5)}
                    {activity.endTime
                      ? ` – ${activity.endTime.slice(0, 5)}`
                      : ""}
                  </p>
                )}
                {activity.location && (
                  <p className="small break-words">{activity.location}</p>
                )}
                <p className="small">{money(activity.estimatedCost)}</p>
                {activity.note && (
                  <p className="muted small whitespace-pre-wrap break-words">
                    {activity.note}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
