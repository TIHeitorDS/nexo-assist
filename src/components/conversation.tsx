"use client";

import { ArrowDown } from "lucide-react";
import type { ComponentProps } from "react";
import { StickToBottom, useStickToBottomContext } from "use-stick-to-bottom";

export type ConversationProps = ComponentProps<typeof StickToBottom>;

export function Conversation({
  className = "",
  initial = "instant",
  resize = "smooth",
  role = "log",
  ...props
}: ConversationProps) {
  return (
    <StickToBottom
      className={`relative flex min-h-0 flex-1 flex-col overflow-hidden ${className}`.trim()}
      initial={initial}
      resize={resize}
      role={role}
      {...props}
    />
  );
}

export type ConversationContentProps = ComponentProps<
  typeof StickToBottom.Content
>;

export function ConversationContent({
  scrollClassName = "",
  ...props
}: ConversationContentProps) {
  return (
    <StickToBottom.Content
      scrollClassName={`flex min-h-0 flex-1 flex-col overflow-auto ${scrollClassName}`.trim()}
      {...props}
    />
  );
}

export function ConversationScrollButton({
  className = "",
}: {
  className?: string;
}) {
  const { isAtBottom, scrollToBottom } = useStickToBottomContext();

  if (isAtBottom) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => void scrollToBottom()}
      aria-label="Ir para a mensagem mais recente"
      title="Ir para a mensagem mais recente"
      className={`absolute bottom-4 left-1/2 z-10 flex size-9 -translate-x-1/2 cursor-pointer items-center justify-center rounded-full border border-rule bg-paper text-ink-2 shadow-[0_2px_8px_rgb(27_36_49/0.12)] transition-colors hover:bg-desk hover:text-ink ${className}`.trim()}
    >
      <ArrowDown aria-hidden="true" className="size-4" />
    </button>
  );
}
