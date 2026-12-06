"use client";

import type { NexoUIMessagePart } from "@/types/chat";

type AskUserToolPart = Extract<NexoUIMessagePart, { type: "tool-askUserTool" }>;

export default function ChatAskUserPrompt({
  part,
  disabled = false,
  runId,
  onSelectOption,
}: {
  part: AskUserToolPart;
  disabled?: boolean;
  runId?: string;
  onSelectOption?: (label: string, runId?: string) => void;
}) {
  if (part.state === "input-available") {
    const { question, options } = part.input;
    if (!question) return null;

    return (
      <div className="flex flex-col gap-3">
        <p className="font-semibold text-ink">{question}</p>
        {options && (
          <div className="flex flex-wrap gap-1.5">
            {options.map((option) => (
              <button
                key={option.label}
                type="button"
                disabled={disabled}
                onClick={() => onSelectOption?.(option.label, runId)}
                className="inline-flex cursor-pointer items-center rounded-lg border border-rule bg-paper px-3 py-1.75 text-[13.5px] font-medium text-ink transition-colors hover:bg-desk disabled:cursor-default disabled:opacity-60"
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (part.state === "output-available") {
    const { question, options } = part.input;
    if (!question) return null;

    return (
      <div className="flex flex-col gap-3">
        <p className="font-semibold text-ink">{question}</p>
        {options && (
          <div className="flex flex-wrap gap-1.5">
            {options.map((option) => {
              const selected = part.output === option.label;

              return (
                <button
                  key={option.label}
                  type="button"
                  disabled
                  aria-pressed={selected}
                  className={
                    selected
                      ? "inline-flex items-center rounded-lg border border-primary bg-primary-soft px-3 py-1.75 text-[13.5px] font-medium text-primary-text"
                      : "inline-flex items-center rounded-lg border border-rule bg-paper px-3 py-1.75 text-[13.5px] font-medium text-ink opacity-60"
                  }
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return null;
}
