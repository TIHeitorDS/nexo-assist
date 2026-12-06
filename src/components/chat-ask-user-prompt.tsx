"use client";

import type { AskUserToolOutput, NexoUIMessagePart } from "@/src/types/chat";

type AskUserToolPart = Extract<NexoUIMessagePart, { type: "tool-askUserTool" }>;

function extractAskUserAnswer(output: AskUserToolOutput): string {
  const raw = typeof output === "string" ? output : output?.content;
  if (typeof raw !== "string") return "";

  return raw.replace(/^User answered:\s*/i, "").trim();
}

function isOptionSelected(
  output: AskUserToolOutput,
  label: string,
  selectionMode?: "single_select" | "multi_select",
): boolean {
  const answer = extractAskUserAnswer(output);
  if (!answer) return false;

  if (selectionMode === "multi_select") {
    return answer
      .split(",")
      .map((item) => item.trim())
      .includes(label);
  }

  return answer === label;
}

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
    const { question, options, selectionMode } = part.input;
    if (!question) return null;

    return (
      <div className="flex flex-col gap-3">
        <p className="font-semibold text-ink">{question}</p>
        {options && (
          <div className="flex flex-wrap gap-1.5">
            {options.map((option) => {
              const selected = isOptionSelected(
                part.output,
                option.label,
                selectionMode,
              );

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
