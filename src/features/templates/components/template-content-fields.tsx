"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/base/components/ui/button";
import { Input } from "@/base/components/ui/input";
import { Textarea } from "@/base/components/ui/textarea";
import { TEMPLATE_TAGS, type TemplateContent } from "../types";
import { TemplateCoverField } from "./template-cover-field";
import { TemplateCurrencySelect } from "./template-currency-select";
import { TemplateDayEditor } from "./template-day-editor";
import { TemplateDayTabs } from "./template-day-tabs";
interface TemplateContentFieldsProps {
  content: TemplateContent;
  onChange: (content: TemplateContent) => void;
  disabled?: boolean;
  code?: string;
  onUploadPendingChange?: (pending: boolean) => void;
}
export function TemplateContentFields({
  content,
  onChange,
  disabled = false,
  code,
  onUploadPendingChange,
}: TemplateContentFieldsProps) {
  const t = useTranslations("templatesUI");
  const [daySelection, setSelectedDay] = useState(0);
  const selectedDay = Math.min(daySelection, content.snapshot.days.length - 1);
  const busy = disabled;
  const update = (patch: Partial<TemplateContent>) =>
    onChange({ ...content, ...patch });
  return (
    <div className="stack gap-4 min-w-0">
      <fieldset disabled={busy} className="panel min-w-0">
        <div className="flex flex-wrap gap-3">
          <label className="form-field min-w-0 flex-[1_1_180px]">
            {t("code")}
            <Input value={code ?? ""} readOnly placeholder={t("autoCode")} />
          </label>
          <label className="form-field min-w-0 flex-[2_1_240px]">
            {t("name")}
            <Input
              value={content.title}
              required
              maxLength={200}
              onChange={(event) => update({ title: event.target.value })}
            />
          </label>
          <label className="form-field min-w-0 flex-[2_1_220px]">
            {t("destination")}
            <Input
              value={content.destination}
              required
              maxLength={255}
              onChange={(event) => update({ destination: event.target.value })}
            />
          </label>
          <label className="form-field min-w-0 flex-[1_1_180px]">
            {t("currency")}
            <TemplateCurrencySelect
              value={content.currency}
              disabled={busy}
              onChange={(currency) => update({ currency })}
            />
          </label>
        </div>
        <div className="flex flex-wrap gap-3">
          <label className="form-field min-w-0 flex-[2_1_280px]">
            {t("description")}
            <Textarea
              maxLength={5000}
              value={content.description ?? ""}
              onChange={(event) => update({ description: event.target.value })}
            />
          </label>
          <div className="min-w-0 flex-[1_1_240px]">
            <TemplateCoverField
              value={content}
              disabled={busy}
              onChange={update}
              onUploadPendingChange={onUploadPendingChange}
            />
          </div>
        </div>
        <div className="stack gap-2">
          <span className="font-medium small">{t("tagLabel")}</span>
          <div className="row flex-wrap gap-3">
            {[...new Set([...TEMPLATE_TAGS, ...content.tags])].map((tag) => (
              <label key={tag} className="row gap-2 small">
                <input
                  type="checkbox"
                  checked={content.tags.includes(tag)}
                  disabled={
                    !content.tags.includes(tag) && content.tags.length >= 5
                  }
                  onChange={(event) =>
                    update({
                      tags: event.target.checked
                        ? [...content.tags, tag]
                        : content.tags.filter((value) => value !== tag),
                    })
                  }
                />
                {t.has("tags." + tag) ? t("tags." + tag) : tag}
              </label>
            ))}
          </div>
        </div>
      </fieldset>
      <section className="panel min-w-0">
        <TemplateDayTabs
          days={content.snapshot.days}
          selectedDay={selectedDay}
          onSelectDay={setSelectedDay}
          disabled={busy}
        />
        <div className="flex flex-wrap justify-end gap-3">
          <div className="row gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy || content.snapshot.days.length >= 60}
              onClick={() => {
                const index = content.snapshot.days.length;
                update({
                  snapshot: {
                    ...content.snapshot,
                    days: [
                      ...content.snapshot.days,
                      {
                        dayNumber: index + 1,
                        title: "",
                        note: "",
                        activities: [],
                      },
                    ],
                  },
                });
                setSelectedDay(index);
              }}
            >
              <Plus size={17} />
              {t("addDay")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy || content.snapshot.days.length <= 1}
              onClick={() => {
                const days = content.snapshot.days
                  .filter((_, index) => index !== selectedDay)
                  .map((day, index) => ({ ...day, dayNumber: index + 1 }));
                update({ snapshot: { ...content.snapshot, days } });
                setSelectedDay(Math.min(selectedDay, days.length - 1));
              }}
            >
              <Trash2 size={17} />
              {t("removeDay")}
            </Button>
          </div>
        </div>
        <TemplateDayEditor
          day={content.snapshot.days[selectedDay]}
          disabled={busy}
          onChange={(day) =>
            update({
              snapshot: {
                ...content.snapshot,
                days: content.snapshot.days.map((value, index) =>
                  index === selectedDay ? day : value,
                ),
              },
            })
          }
        />
      </section>
    </div>
  );
}
