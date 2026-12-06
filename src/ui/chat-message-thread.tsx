"use client";

import ChatAssistantMessage from "@/src/components/chat-assistant-message";
import ChatUserMessage from "@/src/components/chat-user-message";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/src/components/conversation";
import type { NexoUIMessage } from "@/src/types/chat";
import type {
  ConversationMode,
  TicketDraftDecision,
} from "@/src/types/definitions";
import { useEffect, useRef } from "react";
import type { StickToBottomContext } from "use-stick-to-bottom";

export default function ChatMessageThread({
  messages,
  disabled = false,
  conversationMode,
  onSelectOption,
  onDraftDecision,
}: {
  messages: NexoUIMessage[];
  disabled?: boolean;
  conversationMode?: ConversationMode;
  onSelectOption?: (label: string, runId?: string) => void;
  onDraftDecision?: (
    decision: TicketDraftDecision,
    runId?: string,
    editNotes?: string,
  ) => void;
}) {
  const scrollContextRef = useRef<StickToBottomContext | null>(null);
  const prevDisabledRef = useRef(disabled);

  useEffect(() => {
    if (!prevDisabledRef.current && disabled) {
      void scrollContextRef.current?.scrollToBottom();
    }
    prevDisabledRef.current = disabled;
  }, [disabled]);

  return (
    <Conversation
      contextRef={scrollContextRef}
      aria-label="Histórico da conversa"
    >
      <ConversationContent
        scrollClassName="px-6 pt-7 pb-4 lg:px-10"
        className="mx-auto mt-auto flex w-full max-w-202 flex-col gap-5"
      >
        {messages.map((message, messageIndex) => {
          if (message.role === "user") {
            return <ChatUserMessage key={message.id} message={message} />;
          }

          return (
            <ChatAssistantMessage
              key={message.id}
              message={message}
              isLastMessage={messageIndex === messages.length - 1}
              disabled={disabled}
              conversationMode={conversationMode}
              onSelectOption={onSelectOption}
              onDraftDecision={onDraftDecision}
            />
          );
        })}
      </ConversationContent>

      <ConversationScrollButton />
    </Conversation>
  );
}
