"use client";
import { useTranslations } from "next-intl";
import { ArrowUp, ArrowDown, Plus, Trash2 } from "lucide-react";
import { Button } from "@/base/components/ui/button";
import { Input } from "@/base/components/ui/input";
import { Textarea } from "@/base/components/ui/textarea";
import {
  ACTIVITY_CATEGORIES,
  emptyActivity,
  type TemplateDay,
  type TemplateActivity,
} from "../types";
import { TemplateSelect } from "./template-select";
interface TemplateDayEditorProps {
  day: TemplateDay;
  disabled: boolean;
  onChange: (day: TemplateDay) => void;
}
export function TemplateDayEditor({
  day,
  disabled,
  onChange,
}: TemplateDayEditorProps) {
  const t = useTranslations("templatesUI");
  const patch = (index: number, value: Partial<TemplateActivity>) =>
    onChange({
      ...day,
      activities: day.activities.map((activity, at) =>
        at === index ? { ...activity, ...value } : activity,
      ),
    });
  const move = (index: number, step: number) => {
    const activities = [...day.activities];
    [activities[index], activities[index + step]] = [
      activities[index + step],
      activities[index],
    ];
    onChange({
      ...day,
      activities: activities.map((activity, at) => ({
        ...activity,
        orderIndex: at,
      })),
    });
  };
  return (
    <div className="stack min-w-0 gap-4">
      <div className="flex flex-wrap gap-3">
        <label className="form-field min-w-0 flex-[1_1_220px]">
          {t("dayTitle")}
          <Input
            value={day.title ?? ""}
            maxLength={255}
            disabled={disabled}
            onChange={(event) =>
              onChange({ ...day, title: event.target.value })
            }
          />
        </label>
        <label className="form-field min-w-0 flex-[1_1_220px]">
          {t("dayNote")}
          <Input
            value={day.note ?? ""}
            maxLength={5000}
            disabled={disabled}
            onChange={(event) => onChange({ ...day, note: event.target.value })}
          />
        </label>
      </div>
      {day.activities.length === 0 && (
        <p className="muted small">{t("restDay")}</p>
      )}
      {day.activities.map((activity, index) => (
        <article
          key={index}
          className="stack min-w-0 gap-3 rounded-lg border p-4"
        >
          <div className="row between flex-wrap gap-2">
            <h3>{t("activityNumber", { count: index + 1 })}</h3>
            <div className="row gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("moveUp")}
                disabled={disabled || index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUp size={16} />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("moveDown")}
                disabled={disabled || index === day.activities.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDown size={16} />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={t("removeActivity")}
                disabled={disabled}
                onClick={() =>
                  onChange({
                    ...day,
                    activities: day.activities
                      .filter((_, at) => at !== index)
                      .map((item, at) => ({ ...item, orderIndex: at })),
                  })
                }
              >
                <Trash2 size={16} />
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap items-stretch gap-3">
            <div className="stack min-w-0 flex-[3_1_600px] gap-3">
              <div className="flex flex-wrap gap-3">
                <label className="form-field min-w-0 flex-[1_1_180px]">
                  {t("activityTitle")}
                  <Input
                    required
                    maxLength={255}
                    disabled={disabled}
                    value={activity.title}
                    onChange={(event) =>
                      patch(index, { title: event.target.value })
                    }
                  />
                </label>
                <label className="form-field min-w-0 flex-[1_1_180px]">
                  {t("category")}
                  <TemplateSelect
                    label={t("category")}
                    value={activity.category}
                    options={[
                      ...new Set([...ACTIVITY_CATEGORIES, activity.category]),
                    ].map((value) => ({
                      value,
                      label: t.has("categories." + value)
                        ? t("categories." + value)
                        : value,
                    }))}
                    disabled={disabled}
                    onChange={(category) => patch(index, { category })}
                  />
                </label>
                <label className="form-field min-w-0 flex-[1_1_180px]">
                  {t("location")}
                  <Input
                    maxLength={255}
                    disabled={disabled}
                    value={activity.location ?? ""}
                    onChange={(event) =>
                      patch(index, { location: event.target.value })
                    }
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-3">
                <label className="form-field min-w-0 flex-[1_1_180px]">
                  {t("startTime")}
                  <Input
                    type="time"
                    disabled={disabled}
                    value={activity.startTime?.slice(0, 5) ?? ""}
                    onChange={(event) =>
                      patch(index, { startTime: event.target.value || null })
                    }
                  />
                </label>
                <label className="form-field min-w-0 flex-[1_1_180px]">
                  {t("endTime")}
                  <Input
                    type="time"
                    disabled={disabled}
                    value={activity.endTime?.slice(0, 5) ?? ""}
                    onChange={(event) =>
                      patch(index, { endTime: event.target.value || null })
                    }
                  />
                </label>
                <label className="form-field min-w-0 flex-[1_1_180px]">
                  {t("cost")}
                  <Input
                    type="number"
                    required
                    min="0"
                    max="9999999999999.99"
                    step="0.01"
                    disabled={disabled}
                    value={activity.estimatedCost}
                    onChange={(event) =>
                      patch(index, {
                        estimatedCost:
                          event.target.value === ""
                            ? 0
                            : Number(event.target.value),
                      })
                    }
                  />
                </label>
              </div>
            </div>
            <label className="form-field min-w-0 flex-[1_1_280px]">
              {t("note")}
              <Textarea
                rows={4}
                className="h-32 min-h-32 max-h-32 overflow-y-auto resize-none [field-sizing:fixed]"
                maxLength={5000}
                disabled={disabled}
                value={activity.note ?? ""}
                onChange={(event) => patch(index, { note: event.target.value })}
              />
            </label>
          </div>
        </article>
      ))}
      <Button
        type="button"
        variant="outline"
        className="self-start"
        disabled={disabled || day.activities.length >= 1000}
        onClick={() =>
          onChange({
            ...day,
            activities: [
              ...day.activities,
              emptyActivity(day.activities.length),
            ],
          })
        }
      >
        <Plus size={17} />
        {t("addActivity")}
      </Button>
    </div>
  );
}
