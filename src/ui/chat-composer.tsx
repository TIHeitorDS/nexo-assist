"use client";

import type { ChatComposerProps } from "@/src/types/definitions";
import { ArrowUp } from "lucide-react";
import { useState, type FormEvent } from "react";

export default function ChatComposer({
  messageCount = 0,
  maxMessages = 30,
  disabled = false,
  placeholder = "Escreva para o Nexo…",
  onSend,
  onDraftChange,
  onBlur,
}: ChatComposerProps) {
  const [text, setText] = useState("");

  const isLimitReached = messageCount >= maxMessages;
  const isDisabled = disabled || isLimitReached;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || isDisabled) return;
    onSend?.(trimmed);
    setText("");
  }

  return (
    <div className="shrink-0 px-6 pt-2.5 pb-4.5 lg:px-10">
      <div className="mx-auto flex w-full max-w-202 flex-col gap-1.5">
        <form
          onSubmit={handleSubmit}
          className={`flex h-12 w-full items-center gap-2 rounded-xl border border-ink/12 bg-paper pr-1.5 pl-4 transition-colors focus-within:border-cta focus-within:outline-[1.5px] focus-within:outline-offset-[-1.5px] focus-within:outline-cta ${
            isDisabled ? "bg-desk opacity-70" : ""
          }`}
        >
          <input
            type="text"
            value={text}
            disabled={isDisabled}
            onChange={(event) => {
              const nextValue = event.target.value;
              setText(nextValue);
              onDraftChange?.(nextValue);
            }}
            onBlur={() => onBlur?.()}
            placeholder={
              isLimitReached
                ? "Limite de mensagens desta sessão atingido"
                : placeholder
            }
            aria-label="Escreva para o Nexo"
            className="h-full min-w-0 flex-1 bg-transparent text-[14.5px] text-ink placeholder:text-ink-3 outline-none disabled:cursor-not-allowed"
          />

          <button
            type="submit"
            disabled={isDisabled || !text.trim()}
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-md bg-cta px-3 text-[13.5px] font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ArrowUp aria-hidden="true" className="size-3.5 shrink-0" />
            <span>Enviar</span>
          </button>
        </form>

        <div className="flex justify-end">
          <span className="text-[12.5px] text-ink-3">
            {messageCount}/{maxMessages} mensagens nesta sessão
          </span>
        </div>
      </div>
    </div>
  );
}
