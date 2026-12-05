"use client";

import ChatAssistantMessage from "@/components/chat-assistant-message";
import ChatUserMessage from "@/components/chat-user-message";
import type { UIMessage } from "ai";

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
          if (message.role === "user") {
            return <ChatUserMessage key={message.id} message={message} />;
          }

          return (
            <ChatAssistantMessage
              key={message.id}
              message={message}
              nextMessage={messages[messageIndex + 1]}
              isLastMessage={messageIndex === messages.length - 1}
              disabled={disabled}
              onSelectOption={onSelectOption}
            />
          );
        })}
      </div>
    </section>
  );
}
