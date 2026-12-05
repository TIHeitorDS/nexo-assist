"use client";

import type { AskUserSuspendPayload } from "@mastra/core/tools";
import type { ToolUIPart } from "ai";

export default function ChatAskUserPrompt({
  part,
  delegatedToSelector = false,
  disabled = false,
  runId,
  onSelectOption,
}: {
  part: ToolUIPart;
  delegatedToSelector?: boolean;
  disabled?: boolean;
  runId?: string;
  onSelectOption?: (label: string, runId?: string) => void;
}) {
  const input = part.input as AskUserSuspendPayload | undefined;
  if (!input?.question) return null;

  if (delegatedToSelector) {
    return <p className="font-semibold text-ink">{input.question}</p>;
  }

  if (part.state === "input-available") {
    return (
      <div className="flex flex-col gap-3">
        <p className="font-semibold text-ink">{input.question}</p>
        {input.options && (
          <div className="flex flex-wrap gap-1.5">
            {input.options.map((option) => (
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
    return (
      <div className="flex flex-col gap-3">
        <p className="font-semibold text-ink">{input.question}</p>
        {input.options && (
          <div className="flex flex-wrap gap-1.5">
            {input.options.map((option) => {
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
