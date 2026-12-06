"use client";

import ChatAskUserPrompt from "@/src/components/chat-ask-user-prompt";
import ChatToolSteps from "@/src/components/chat-tool-steps";
import HandoffCard from "@/src/components/handoff-card";
import TicketCard from "@/src/components/ticket-card";
import TicketSelectorCard from "@/src/components/ticket-selector-card";
import type {
  NexoUIMessage,
  NexoUIMessagePart,
  SuspendedToolCallData,
} from "@/src/types/chat";
import type {
  ConversationMode,
  TicketDraftDecision,
} from "@/src/types/definitions";
import { ArrowRightLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Streamdown } from "streamdown";

type BubblePart =
  | Extract<NexoUIMessagePart, { type: "text" }>
  | Extract<NexoUIMessagePart, { type: "tool-askUserTool" }>;

export default function ChatAssistantMessage({
  message,
  isLastMessage,
  disabled = false,
  conversationMode,
  onSelectOption,
  onDraftDecision,
}: {
  message: NexoUIMessage;
  isLastMessage: boolean;
  disabled?: boolean;
  conversationMode?: ConversationMode;
  onSelectOption?: (label: string, runId?: string) => void;
  onDraftDecision?: (
    decision: TicketDraftDecision,
    runId?: string,
    editNotes?: string,
  ) => void;
}) {
  const senderRole = message.metadata?.senderRole;

  if (senderRole === "system") {
    const systemText = message.parts
      .filter(
        (part): part is Extract<NexoUIMessagePart, { type: "text" }> =>
          part.type === "text" && part.text.trim().length > 0,
      )
      .map((part) => part.text.trim())
      .join(" ");

    if (!systemText) return null;

    return (
      <div className="flex w-full items-center gap-3 py-1">
        <span aria-hidden="true" className="h-px flex-1 bg-ink/8" />
        <div className="inline-flex shrink-0 items-center gap-1.5 text-[12px] font-medium text-ink-3">
          <ArrowRightLeft aria-hidden="true" className="size-3.25 shrink-0" />
          <span>{systemText}</span>
        </div>
        <span aria-hidden="true" className="h-px flex-1 bg-ink/8" />
      </div>
    );
  }

  if (senderRole === "analyst") {
    const analystName = message.metadata?.senderName ?? "Analista";
    const analystTeam = message.metadata?.senderTeam;
    const badgeLabel = message.metadata?.badgeLabel ?? "Analista";
    const textParts = message.parts.filter(
      (part): part is Extract<NexoUIMessagePart, { type: "text" }> =>
        part.type === "text" && part.text.trim().length > 0,
    );

    if (textParts.length === 0) return null;

    return (
      <div className="flex w-full flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
          <span className="font-semibold text-ink">{analystName}</span>
          <span className="rounded-md bg-success-soft px-1.5 py-px text-[11px] font-semibold text-success-text">
            {badgeLabel}
          </span>
          {analystTeam && <span className="text-ink-3">{analystTeam}</span>}
        </div>
        <div className="flex w-full max-w-150 flex-col gap-2 rounded-xl rounded-tl-sm border border-success/25 bg-success-soft/45 px-4 py-3 text-[14.5px] leading-normal text-ink">
          {textParts.map((part, index) => (
            <Streamdown key={`${message.id}-analyst-${index}`}>
              {part.text}
            </Streamdown>
          ))}
        </div>
      </div>
    );
  }

  const suspendedByToolCallId = new Map<string, SuspendedToolCallData>();
  for (const part of message.parts) {
    if (part.type === "data-tool-call-suspended" && part.data.toolCallId) {
      suspendedByToolCallId.set(part.data.toolCallId, part.data);
    }
  }

  const blocks: ReactNode[] = [];
  const selectorCards: ReactNode[] = [];
  let bubbleEntries: Array<{ part: BubblePart; index: number }> = [];

  const flushBubble = (flushKey: string) => {
    if (bubbleEntries.length === 0) return;

    const entries = bubbleEntries;
    bubbleEntries = [];

    blocks.push(
      <div
        key={flushKey}
        className="flex w-full max-w-150 flex-col gap-3 rounded-xl rounded-tl-sm border border-rule bg-paper px-4 py-3 text-[14.5px] leading-normal text-ink"
      >
        {entries.map(({ part, index }) => {
          if (part.type === "text") {
            return (
              <Streamdown key={`${message.id}-${index}`}>
                {part.text}
              </Streamdown>
            );
          }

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
        })}
      </div>,
    );
  };

  message.parts.forEach((part, index) => {
    if (part.type === "step-start") {
      flushBubble(`${message.id}-bubble-before-${index}`);
      return;
    }

    if (part.type === "text") {
      if (part.text.trim().length > 0) {
        bubbleEntries.push({ part, index });
      }
      return;
    }

    if (part.type === "tool-askUserTool") {
      if (
        (part.state === "input-available" ||
          part.state === "output-available") &&
        Boolean(part.input.question)
      ) {
        bubbleEntries.push({ part, index });
      }
      return;
    }

    if (
      part.type === "tool-createTicketTool" &&
      part.state === "output-available" &&
      part.output.outcome === "created" &&
      part.output.ticket
    ) {
      flushBubble(`${message.id}-bubble-before-created-${index}`);
      blocks.push(
        <TicketCard
          key={`${message.id}-created-${index}`}
          ticket={part.output.ticket}
        />,
      );
      return;
    }

    if (
      part.type === "tool-createTicketTool" &&
      part.state === "input-available"
    ) {
      const suspended = suspendedByToolCallId.get(part.toolCallId);
      const payload = suspended?.suspendPayload;
      if (!payload || !("draft" in payload)) return;

      flushBubble(`${message.id}-bubble-before-draft-${index}`);

      const isPending = isLastMessage && !suspended.resumed;
      const isActionable = isPending && !disabled;

      blocks.push(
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
        />,
      );
      return;
    }

    if (
      part.type === "tool-updateTicketTool" &&
      part.state === "output-available" &&
      (part.output.outcome === "updated" ||
        part.output.outcome === "reopened") &&
      part.output.ticket
    ) {
      flushBubble(`${message.id}-bubble-before-updated-${index}`);
      blocks.push(
        <TicketCard
          key={`${message.id}-updated-${index}`}
          ticket={part.output.ticket}
        />,
      );
      return;
    }

    if (
      part.type === "tool-updateTicketTool" &&
      part.state === "input-available"
    ) {
      const suspended = suspendedByToolCallId.get(part.toolCallId);
      const payload = suspended?.suspendPayload;
      if (!payload || !("updateDraft" in payload)) return;

      flushBubble(`${message.id}-bubble-before-update-draft-${index}`);

      const isPending = isLastMessage && !suspended.resumed;
      const isActionable = isPending && !disabled;

      blocks.push(
        <TicketCard
          key={`${message.id}-update-draft-${index}`}
          updateDraft={payload.updateDraft}
          draftState={isPending ? "pending" : "answered"}
          disabled={!isActionable}
          shortcutEnabled={isActionable}
          onConfirm={() => onDraftDecision?.("confirm", suspended.runId)}
          onEdit={(editNotes) =>
            onDraftDecision?.("edit", suspended.runId, editNotes)
          }
          onCancel={() => onDraftDecision?.("cancel", suspended.runId)}
        />,
      );
      return;
    }

    if (
      part.type === "tool-transferToAnalystTool" &&
      part.state === "output-available" &&
      (part.output.outcome === "transferred" ||
        part.output.outcome === "already_waiting_analyst") &&
      part.output.handoff
    ) {
      flushBubble(`${message.id}-bubble-before-handoff-${index}`);
      blocks.push(
        <HandoffCard
          key={`${message.id}-handoff-${index}`}
          handoff={part.output.handoff}
          conversationMode={conversationMode ?? part.output.conversationMode}
        />,
      );
      return;
    }

    if (
      part.type === "tool-getEmployeeTicketsTool" &&
      part.state === "output-available" &&
      part.output.display === "detail" &&
      part.output.tickets[0]
    ) {
      flushBubble(`${message.id}-bubble-before-ticket-${index}`);
      blocks.push(
        <TicketCard
          key={`${message.id}-ticket-${index}`}
          ticket={part.output.tickets[0]}
        />,
      );
      return;
    }

    if (
      part.type === "tool-transferToAnalystTool" &&
      part.state === "output-available" &&
      (part.output.outcome === "transferred" ||
        part.output.outcome === "already_waiting_analyst") &&
      part.output.handoff
    ) {
      flushBubble(`${message.id}-bubble-before-handoff-${index}`);
      blocks.push(
        <HandoffCard
          key={`${message.id}-handoff-${index}`}
          handoff={part.output.handoff}
          conversationMode={conversationMode ?? part.output.conversationMode}
        />,
      );
      return;
    }

    if (
      part.type === "tool-getEmployeeTicketsTool" &&
      part.state === "output-available" &&
      part.output.display === "selector" &&
      part.output.tickets.length > 0
    ) {
      const tickets = part.output.tickets;

      selectorCards.push(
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
        />,
      );
    }
  });

  flushBubble(`${message.id}-bubble-final`);

  return (
    <div className="flex w-full flex-col gap-1.5">
      <ChatToolSteps messageId={message.id} parts={message.parts} />
      {blocks}
      {selectorCards}
    </div>
  );
}
