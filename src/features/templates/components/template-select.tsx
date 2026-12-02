"use client";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/base/components/ui/select";
interface TemplateSelectProps {
  label: string;
  value: string;
  options: { value: string; label: string; disabled?: boolean }[];
  onChange: (value: string) => void;
  disabled?: boolean;
  compact?: boolean;
}
export function TemplateSelect({
  label,
  value,
  options,
  onChange,
  disabled,
  compact = false,
}: TemplateSelectProps) {
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger
        aria-label={label}
        className={`w-full normal-case tracking-normal font-normal ${compact ? "h-9 gap-2 px-2 text-sm" : ""}`}
      >
        <SelectValue placeholder={label} />
      </SelectTrigger>
      <SelectContent className="normal-case tracking-normal font-normal">
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            disabled={option.disabled}
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
