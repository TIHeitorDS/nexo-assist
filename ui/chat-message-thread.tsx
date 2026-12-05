"use client";

import type { AskUserSuspendPayload } from "@mastra/core/tools";
import type { UIMessage } from "ai";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import { Streamdown } from "streamdown";

export default function ChatMessageThread({
  messages,
  disabled = false,
  onSelectOption,
}: {
  messages: UIMessage[];
  disabled?: boolean;
  onSelectOption?: (label: string, runId?: string) => void;
}) {
  return (
    <section
      aria-label="Histórico da conversa"
      className="flex min-h-0 flex-1 flex-col overflow-y-auto px-6 pt-7 pb-4 lg:px-10"
    >
      <div className="mx-auto mt-auto flex w-full max-w-202 flex-col gap-5">
        {messages.map((message, messageIndex) => {
          const isLastMessage = messageIndex === messages.length - 1;
          const suspendedPart = message.parts.find(
            (part) => part.type === "data-tool-call-suspended",
          );
          const runId = (
            suspendedPart as { data?: { runId?: string } } | undefined
          )?.data?.runId;

          const hasAssistantBubble = message.parts.some(
            (part) => part.type === "text" || part.type === "tool-askUserTool",
          );

          if (message.role === "user") {
            return (
              <div key={message.id} className="flex w-full justify-end">
                {message.parts.map((part, index) => {
                  if (part.type !== "text") return null;

                  return (
                    <div
                      key={`${message.id}-${index}`}
                      className="w-fit max-w-130 whitespace-pre-wrap rounded-xl rounded-br-sm bg-ink px-4 py-2.75 text-[14.5px] leading-[1.45] text-white"
                    >
                      {part.text}
                    </div>
                  );
                })}
              </div>
            );
          }

          return (
            <div key={message.id} className="flex w-full flex-col gap-1.5">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
                <span className="font-semibold text-ink">Nexo Assist</span>

                {message.parts.map((part, index) => {
                  if (part.type === "tool-getHelperTool") {
                    switch (part.state) {
                      case "input-streaming":
                      case "input-available":
                        return (
                          <span
                            key={`${message.id}-${index}`}
                            className="inline-flex items-center gap-1.25 text-ink-3"
                          >
                            <Loader2
                              aria-hidden="true"
                              className="size-3 shrink-0 animate-spin"
                            />
                            <span>buscando na central de ajuda…</span>
                          </span>
                        );
                      case "output-available":
                        return (
                          <span
                            key={`${message.id}-${index}`}
                            className="inline-flex items-center gap-1.25 text-ink-3"
                          >
                            <Check
                              aria-hidden="true"
                              className="size-3 shrink-0"
                            />
                            <span>buscou na central de ajuda</span>
                          </span>
                        );
                      case "output-error":
                        return (
                          <span
                            key={`${message.id}-${index}`}
                            className="inline-flex items-center gap-1.25 text-danger-text"
                          >
                            <AlertCircle
                              aria-hidden="true"
                              className="size-3 shrink-0"
                            />
                            <span>erro ao buscar na central de ajuda</span>
                          </span>
                        );
                      default:
                        return null;
                    }
                  }

                  return null;
                })}
              </div>

              {hasAssistantBubble && (
                <div className="flex w-full max-w-150 flex-col gap-3 rounded-xl rounded-tl-sm border border-rule bg-paper px-4 py-3 text-[14.5px] leading-normal text-ink">
                  {message.parts.map((part, index) => {
                    if (part.type === "text") {
                      return (
                        <Streamdown key={`${message.id}-${index}`}>
                          {part.text}
                        </Streamdown>
                      );
                    }

                    if (part.type === "tool-askUserTool") {
                      const input = part.input as
                        | AskUserSuspendPayload
                        | undefined;
                      if (!input?.question) return null;

                      switch (part.state) {
                        case "input-available":
                          return (
                            <div
                              key={`${message.id}-${index}`}
                              className="flex flex-col gap-3"
                            >
                              <p className="font-semibold text-ink">
                                {input.question}
                              </p>
                              {input.options && (
                                <div className="flex flex-wrap gap-1.5">
                                  {input.options.map((option) => (
                                    <button
                                      key={option.label}
                                      type="button"
                                      disabled={disabled || !isLastMessage}
                                      onClick={() =>
                                        onSelectOption?.(option.label, runId)
                                      }
                                      className="inline-flex cursor-pointer items-center rounded-lg border border-rule bg-paper px-3 py-1.75 text-[13.5px] font-medium text-ink transition-colors hover:bg-desk disabled:cursor-default disabled:opacity-60"
                                    >
                                      {option.label}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        case "output-available":
                          return (
                            <div
                              key={`${message.id}-${index}`}
                              className="flex flex-col gap-3"
                            >
                              <p className="font-semibold text-ink">
                                {input.question}
                              </p>
                              {input.options && (
                                <div className="flex flex-wrap gap-1.5">
                                  {input.options.map((option) => {
                                    const selected =
                                      part.output === option.label;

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
                        default:
                          return null;
                      }
                    }

                    return null;
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
