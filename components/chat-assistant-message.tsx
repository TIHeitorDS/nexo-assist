"use client";

import ChatAskUserPrompt from "@/components/chat-ask-user-prompt";
import ChatToolSteps from "@/components/chat-tool-steps";
import TicketCard from "@/components/ticket-card";
import TicketSelectorCard from "@/components/ticket-selector-card";
import {
  extractSuspendedRunId,
  extractTicketCodeFromText,
  isNamedToolPart,
  resolveAssistantTicketDisplay,
  toTicketSelectorItems,
} from "@/lib/chat-message-parts";
import type { TicketDraftDecision } from "@/types/definitions";
import type { UIMessage } from "ai";
import { Streamdown } from "streamdown";

export default function ChatAssistantMessage({
  message,
  laterMessages = [],
  isLastMessage,
  disabled = false,
  onSelectOption,
  onDraftDecision,
}: {
  message: UIMessage;
  laterMessages?: readonly UIMessage[];
  isLastMessage: boolean;
  disabled?: boolean;
  onSelectOption?: (label: string, runId?: string) => void;
  onDraftDecision?: (
    decision: TicketDraftDecision,
    runId?: string,
    editNotes?: string,
  ) => void;
}) {
  const {
    detailTicket,
    draftTicket,
    selectorTickets,
    pairedTicketAskUserPart,
    pairedTicketAskUserInput,
    selectedTicketCode,
    hasAssistantBubble,
  } = resolveAssistantTicketDisplay(message, laterMessages);

  const isDraftActionable =
    draftTicket?.state === "pending" && isLastMessage && !disabled;

  return (
    <div className="flex w-full flex-col gap-1.5">
      <ChatToolSteps messageId={message.id} parts={message.parts} />

      {detailTicket && <TicketCard ticket={detailTicket} />}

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

            if (isNamedToolPart(part, "tool-askUserTool")) {
              const askUserRunId = extractSuspendedRunId(
                message,
                part.toolCallId,
              );

              return (
                <ChatAskUserPrompt
                  key={`${message.id}-${index}`}
                  part={part}
                  delegatedToSelector={
                    Boolean(selectorTickets) && part === pairedTicketAskUserPart
                  }
                  disabled={disabled || !isLastMessage}
                  runId={askUserRunId}
                  onSelectOption={onSelectOption}
                />
              );
            }

            return null;
          })}
        </div>
      )}

      {draftTicket && (
        <TicketCard
          draft={draftTicket.draft}
          draftState={draftTicket.state}
          disabled={!isDraftActionable}
          shortcutEnabled={isDraftActionable}
          onConfirm={() => onDraftDecision?.("confirm", draftTicket.runId)}
          onEdit={(editNotes) =>
            onDraftDecision?.("edit", draftTicket.runId, editNotes)
          }
          onCancel={() => onDraftDecision?.("cancel", draftTicket.runId)}
        />
      )}

      {selectorTickets && (
        <TicketSelectorCard
          items={toTicketSelectorItems(selectorTickets)}
          selectedCode={selectedTicketCode}
          disabled={disabled || !isLastMessage || Boolean(selectedTicketCode)}
          onSelect={(code) => {
            const selected = selectorTickets.find(
              (ticket) => ticket.code === code,
            );
            if (!selected) return;

            const matchingOption = pairedTicketAskUserInput?.options?.find(
              (option) =>
                extractTicketCodeFromText(option.label) === code.toUpperCase(),
            );

            const label =
              matchingOption?.label ?? `${selected.code} · ${selected.title}`;
            const pairedRunId = pairedTicketAskUserPart
              ? extractSuspendedRunId(
                  message,
                  pairedTicketAskUserPart.toolCallId,
                )
              : undefined;
            const shouldResume =
              pairedTicketAskUserPart?.state === "input-available" &&
              Boolean(pairedRunId);

            onSelectOption?.(label, shouldResume ? pairedRunId : undefined);
          }}
        />
      )}
    </div>
  );
}
