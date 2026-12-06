"use client";

import ChatAskUserPrompt from "@/components/chat-ask-user-prompt";
import ChatToolSteps from "@/components/chat-tool-steps";
import TicketCard from "@/components/ticket-card";
import TicketSelectorCard from "@/components/ticket-selector-card";
import type { NexoUIMessage, SuspendedToolCallData } from "@/types/chat";
import type { TicketDraftDecision } from "@/types/definitions";
import { Streamdown } from "streamdown";

export default function ChatAssistantMessage({
  message,
  isLastMessage,
  disabled = false,
  onSelectOption,
  onDraftDecision,
}: {
  message: NexoUIMessage;
  isLastMessage: boolean;
  disabled?: boolean;
  onSelectOption?: (label: string, runId?: string) => void;
  onDraftDecision?: (
    decision: TicketDraftDecision,
    runId?: string,
    editNotes?: string,
  ) => void;
}) {
  const suspendedByToolCallId = new Map<string, SuspendedToolCallData>();
  for (const part of message.parts) {
    if (part.type === "data-tool-call-suspended" && part.data.toolCallId) {
      suspendedByToolCallId.set(part.data.toolCallId, part.data);
    }
  }

  const hasAssistantBubble = message.parts.some(
    (part) =>
      (part.type === "text" && part.text.trim().length > 0) ||
      (part.type === "tool-askUserTool" &&
        (part.state === "input-available" ||
          part.state === "output-available") &&
        Boolean(part.input.question)),
  );

  return (
    <div className="flex w-full flex-col gap-1.5">
      <ChatToolSteps messageId={message.id} parts={message.parts} />

      {message.parts.map((part, index) => {
        if (
          part.type === "tool-createTicketTool" &&
          part.state === "output-available" &&
          part.output.outcome === "created" &&
          part.output.ticket
        ) {
          return (
            <TicketCard
              key={`${message.id}-created-${index}`}
              ticket={part.output.ticket}
            />
          );
        }

        if (
          part.type === "tool-getEmployeeTicketsTool" &&
          part.state === "output-available" &&
          part.output.display === "detail" &&
          part.output.tickets[0]
        ) {
          return (
            <TicketCard
              key={`${message.id}-ticket-${index}`}
              ticket={part.output.tickets[0]}
            />
          );
        }

        return null;
      })}

      {hasAssistantBubble && (
        <div className="flex w-full max-w-150 flex-col gap-3 rounded-xl rounded-tl-sm border border-rule bg-paper px-4 py-3 text-[14.5px] leading-normal text-ink">
          {message.parts.map((part, index) => {
            if (part.type === "text") {
              if (part.text.trim().length === 0) return null;

              return (
                <Streamdown key={`${message.id}-${index}`}>
                  {part.text}
                </Streamdown>
              );
            }

            if (part.type === "tool-askUserTool") {
              const runId = suspendedByToolCallId.get(part.toolCallId)?.runId;

              return (
                <ChatAskUserPrompt
                  key={`${message.id}-${index}`}
                  part={part}
                  disabled={disabled || !isLastMessage}
                  runId={runId}
                  onSelectOption={onSelectOption}
                />
              );
            }

            return null;
          })}
        </div>
      )}

      {message.parts.map((part, index) => {
        if (
          part.type === "tool-createTicketTool" &&
          part.state === "input-available"
        ) {
          const suspended = suspendedByToolCallId.get(part.toolCallId);
          const payload = suspended?.suspendPayload;
          if (!payload || !("draft" in payload)) return null;

          const isPending = isLastMessage && !suspended.resumed;
          const isActionable = isPending && !disabled;

          return (
            <TicketCard
              key={`${message.id}-draft-${index}`}
              draft={payload.draft}
              draftState={isPending ? "pending" : "answered"}
              disabled={!isActionable}
              shortcutEnabled={isActionable}
              onConfirm={() => onDraftDecision?.("confirm", suspended.runId)}
              onEdit={(editNotes) =>
                onDraftDecision?.("edit", suspended.runId, editNotes)
              }
              onCancel={() => onDraftDecision?.("cancel", suspended.runId)}
            />
          );
        }

        if (
          part.type === "tool-getEmployeeTicketsTool" &&
          part.state === "output-available" &&
          part.output.display === "selector" &&
          part.output.tickets.length > 0
        ) {
          const tickets = part.output.tickets;

          return (
            <TicketSelectorCard
              key={`${message.id}-selector-${index}`}
              items={tickets.map((ticket) => ({
                code: ticket.code,
                title: ticket.title,
                statusLabel: ticket.statusLabel,
                statusTone: ticket.statusTone,
                date: ticket.openedAt.split(",")[0] ?? ticket.openedAt,
              }))}
              disabled={disabled || !isLastMessage}
              onSelect={(code) => {
                const selected = tickets.find((ticket) => ticket.code === code);
                if (!selected) return;

                onSelectOption?.(`${selected.code} · ${selected.title}`);
              }}
            />
          );
        }

        return null;
      })}
    </div>
  );
}
