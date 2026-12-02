"use client";

import type { ComponentProps } from "react";
import { Checkbox as CheckboxPrimitive } from "radix-ui";
import { Check } from "lucide-react";
import { cn } from "@/base/lib/utils";

interface CheckboxProps extends ComponentProps<typeof CheckboxPrimitive.Root> {
  className?: string;
}

export function Checkbox({ className, ...props }: CheckboxProps) {
  return (
    <CheckboxPrimitive.Root
      {...props}
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-sm border border-input bg-card text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 data-[state=checked]:border-ring data-[state=checked]:bg-accent",
        className,
      )}
    >
      <CheckboxPrimitive.Indicator>
        <Check className="size-4" />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}
