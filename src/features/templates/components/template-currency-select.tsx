"use client";
import { useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { TemplateSelect } from "./template-select";
interface TemplateCurrencySelectProps {
  value: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}
export function TemplateCurrencySelect({
  value,
  disabled,
  onChange,
}: TemplateCurrencySelectProps) {
  const locale = useLocale();
  const t = useTranslations("templatesUI");
  const options = useMemo(() => {
    const names = new Intl.DisplayNames(locale, { type: "currency" });
    const currencies = Intl.supportedValuesOf("currency");
    const first = ["VND", "USD", "EUR", "JPY", "THB", "KRW"];
    return [
      ...first,
      ...currencies.filter((code) => !first.includes(code)),
    ].map((code) => ({
      value: code,
      label: `${code} · ${names.of(code) ?? code}`,
    }));
  }, [locale]);
  return (
    <TemplateSelect
      label={t("currency")}
      value={options.some((option) => option.value === value) ? value : ""}
      options={options}
      onChange={onChange}
      disabled={disabled}
    />
  );
}
