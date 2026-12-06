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
import { AlertCircle, Loader2, RotateCw, Sparkles } from "lucide-react";
import { useEffect, useRef } from "react";
import type { StickToBottomContext } from "use-stick-to-bottom";

const QUICK_PROMPTS = [
  "Qual o status dos meus chamados?",
  "Minha VPN está dando erro 809",
  "Qual o horário do service desk?",
] as const;

export default function ChatMessageThread({
  messages,
  disabled = false,
  isLoadingHistory = false,
  isAwaitingResponse = false,
  historyError = null,
  conversationMode,
  onSelectOption,
  onDraftDecision,
  onRetryHistory,
  onQuickPrompt,
}: {
  messages: NexoUIMessage[];
  disabled?: boolean;
  isLoadingHistory?: boolean;
  isAwaitingResponse?: boolean;
  historyError?: string | null;
  conversationMode?: ConversationMode;
  onSelectOption?: (label: string, runId?: string) => void;
  onDraftDecision?: (
    decision: TicketDraftDecision,
    runId?: string,
    editNotes?: string,
  ) => void;
  onRetryHistory?: () => void;
  onQuickPrompt?: (text: string) => void;
}) {
  const scrollContextRef = useRef<StickToBottomContext | null>(null);
  const prevDisabledRef = useRef(disabled);

  useEffect(() => {
    if (!prevDisabledRef.current && disabled) {
      void scrollContextRef.current?.scrollToBottom();
    }
    prevDisabledRef.current = disabled;
  }, [disabled]);

  const showHistoryErrorCard =
    !isLoadingHistory && Boolean(historyError) && messages.length === 0;
  const showWelcome =
    !isLoadingHistory && !historyError && messages.length === 0;

  return (
    <Conversation
      contextRef={scrollContextRef}
      aria-label="Histórico da conversa"
    >
      <ConversationContent
        scrollClassName="px-6 pt-7 pb-4 lg:px-10"
        className="mx-auto mt-auto flex w-full max-w-202 flex-col gap-5"
      >
        {isLoadingHistory ? (
          <div
            role="status"
            aria-label="Carregando histórico da conversa"
            className="flex w-full flex-col gap-5 py-2"
          >
            <div className="flex w-full justify-end">
              <div className="h-11 w-64 max-w-[75%] animate-pulse rounded-xl rounded-br-sm bg-desk" />
            </div>
            <div className="flex w-full flex-col gap-2">
              <div className="h-3.5 w-44 animate-pulse rounded bg-desk" />
              <div className="h-24 w-full max-w-150 animate-pulse rounded-xl rounded-tl-sm border border-rule bg-desk/70" />
            </div>
          </div>
        ) : showHistoryErrorCard ? (
          <div
            role="alert"
            className="mx-auto my-8 flex w-full max-w-md flex-col items-center gap-3.5 rounded-2xl border border-danger/20 bg-danger-soft/50 p-6 text-center"
          >
            <div className="flex size-10 items-center justify-center rounded-full bg-danger-soft text-danger-text">
              <AlertCircle aria-hidden="true" className="size-5" />
            </div>
            <div className="flex flex-col gap-1">
              <p className="text-[15px] font-semibold text-ink">
                Não foi possível carregar sua conversa
              </p>
              <p className="text-[13.5px] leading-relaxed text-ink-2">
                {historyError}
              </p>
            </div>
            {onRetryHistory && (
              <button
                type="button"
                onClick={onRetryHistory}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-cta px-3.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-primary-hover"
              >
                <RotateCw aria-hidden="true" className="size-3.5 shrink-0" />
                <span>Tentar novamente</span>
              </button>
            )}
          </div>
        ) : showWelcome ? (
          <div className="mx-auto my-8 flex w-full max-w-150 flex-col gap-4 rounded-2xl border border-rule bg-desk/55 p-6">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-primary-text">
              <Sparkles aria-hidden="true" className="size-4 shrink-0" />
              <span>Nexo Assist · Service desk de TI</span>
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="text-[17px] font-semibold text-ink">
                Como posso ajudar hoje?
              </h2>
              <p className="text-[14px] leading-relaxed text-ink-2">
                Descreva seu problema ou solicitação com suas próprias palavras.
                Posso consultar seus chamados, buscar na central de ajuda, abrir
                ou atualizar chamados e chamar um analista quando precisar.
              </p>
            </div>
            {onQuickPrompt && (
              <div className="flex flex-wrap gap-2 pt-1">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={disabled}
                    onClick={() => onQuickPrompt(prompt)}
                    className="cursor-pointer rounded-full border border-rule bg-paper px-3 py-1.5 text-[13px] font-medium text-ink-2 transition-colors hover:border-cta/35 hover:bg-primary-soft hover:text-primary-text disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          messages.map((message, messageIndex) => {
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
          })
        )}

        {isAwaitingResponse && (
          <div
            role="status"
            aria-live="polite"
            className="flex w-full flex-col gap-1.5"
          >
            <div className="flex items-center gap-2.5 text-[12.5px]">
              <span className="font-semibold text-ink">Nexo Assist</span>
              <span className="inline-flex items-center gap-1.5 text-ink-3">
                <Loader2
                  aria-hidden="true"
                  className="size-3.25 shrink-0 animate-spin"
                />
                <span>analisando sua mensagem…</span>
              </span>
            </div>
          </div>
        )}
      </ConversationContent>

      <ConversationScrollButton />
    </Conversation>
  );
}
