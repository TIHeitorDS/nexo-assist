"use client";

import type {
  TicketSelectorCardProps,
  TicketTone,
} from "@/src/types/definitions";
import { useState } from "react";

const STATUS_DOT_CLASSES: Record<TicketTone, string> = {
  warning: "bg-warning",
  primary: "bg-primary",
  success: "bg-success",
  neutral: "bg-ink/40",
};

export default function TicketSelectorCard({
  items,
  selectedCode,
  disabled = false,
  onSelect,
}: TicketSelectorCardProps) {
  const [clickedCode, setClickedCode] = useState<string | null>(null);
  const activeCode = selectedCode ?? clickedCode;

  return (
    <div
      role="radiogroup"
      aria-label="Chamados"
      className="w-full overflow-hidden rounded-2xl border border-ink/9 bg-paper shadow-[0_1px_2px_rgb(27_36_49/0.05),0_6px_18px_rgb(27_36_49/0.04)]"
    >
      <div className="divide-y divide-rule">
        {items.map(
          ({
            code,
            title,
            statusLabel,
            statusTone,
            date,
            selected = false,
          }) => {
            const isSelected = activeCode ? activeCode === code : selected;

            return (
              <button
                key={code}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={disabled}
                onClick={() => {
                  setClickedCode(code);
                  onSelect?.(code);
                }}
                className={`flex h-11.5 w-full items-center gap-3.5 px-4 text-left transition-colors ${
                  disabled ? "cursor-default" : "cursor-pointer"
                } ${
                  isSelected
                    ? "bg-cta/4"
                    : disabled
                      ? "bg-paper"
                      : "bg-paper hover:bg-desk/60"
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`size-4 shrink-0 rounded-full bg-paper ${
                    isSelected
                      ? "border-[5px] border-cta"
                      : "border-[1.5px] border-ink/20"
                  }`}
                />

                <span className="shrink-0 text-[12.5px] font-medium text-ink-3">
                  {code}
                </span>

                <span className="min-w-0 flex-1 truncate text-[14.5px] font-medium text-ink">
                  {title}
                </span>

                <span className="inline-flex shrink-0 items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className={`size-1.5 shrink-0 rounded-full ${STATUS_DOT_CLASSES[statusTone]}`}
                  />
                  <span className="text-[12.5px] text-ink-3">
                    {statusLabel}
                  </span>
                </span>

                <span className="w-11 shrink-0 text-right text-[12.5px] text-ink-3">
                  {date}
                </span>
              </button>
            );
          },
        )}
      </div>
    </div>
  );
}
