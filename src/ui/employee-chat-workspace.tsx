"use client";

import { useEmployeeTyping } from "@/src/hooks/use-employee-typing";
import type { NexoUIMessage } from "@/src/types/chat";
import type {
  ConversationHandoffState,
  TicketDraftDecision,
} from "@/src/types/definitions";
import ChatComposer from "@/src/ui/chat-composer";
import ChatMessageThread from "@/src/ui/chat-message-thread";
import EmployeeTopBar from "@/src/ui/employee-top-bar";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { AlertCircle, Hand, Headset, Loader2, RotateCw, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

interface ChatHistoryResponse {
  messages: NexoUIMessage[];
  conversation: ConversationHandoffState;
}

interface ParsedChatError {
  message: string;
  isSessionLimit: boolean;
}

function parseChatError(error: Error | undefined): ParsedChatError | null {
  if (!error) return null;

  const raw = error.message?.trim() ?? "";
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as {
        error?: unknown;
        maxMessages?: unknown;
      };
      if (typeof parsed?.error === "string" && parsed.error.trim()) {
        const message = parsed.error.trim();
        const isSessionLimit =
          typeof parsed.maxMessages === "number" ||
          message.toLowerCase().includes("limite de");
        return { message, isSessionLimit };
      }
    } catch {
      // Not a JSON payload; fall through to friendly mapping.
    }

    const lowered = raw.toLowerCase();
    if (
      lowered.includes("failed to fetch") ||
      lowered.includes("networkerror") ||
      lowered.includes("load failed")
    ) {
      return {
        message:
          "Sem conexão com o servidor. Verifique sua rede e tente novamente.",
        isSessionLimit: false,
      };
    }

    if (lowered.includes("limite de")) {
      return { message: raw, isSessionLimit: true };
    }
  }

  return {
    message:
      "Não foi possível obter resposta do Nexo Assist agora. Tente novamente em instantes.",
    isSessionLimit: false,
  };
}

export default function EmployeeChatWorkspace() {
  const router = useRouter();
  const [conversation, setConversation] =
    useState<ConversationHandoffState | null>(null);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const {
    messages,
    setMessages,
    sendMessage,
    regenerate,
    clearError,
    error,
    status,
  } = useChat<NexoUIMessage>({
    transport: new DefaultChatTransport<NexoUIMessage>({
      api: "/api/chat",
      prepareSendMessagesRequest: ({ messages, body }) => {
        const latestMessages = messages.slice(-1);
        const resume = body?.resume as
          | { runId: string; resumeData: unknown }
          | undefined;

        if (resume) {
          return {
            body: {
              messages: latestMessages,
              runId: resume.runId,
              resumeData: resume.resumeData,
            },
          };
        }

        return { body: { messages: latestMessages } };
      },
    }),
  });

  const syncChatFromServer = useCallback(
    async (options?: { markInitialLoaded?: boolean }) => {
      const markInitialLoaded = options?.markInitialLoaded ?? false;

      try {
        const res = await fetch("/api/chat", { cache: "no-store" });
        if (res.status === 401) {
          router.replace("/");
          return;
        }

        if (!res.ok) {
          let message =
            "Não foi possível carregar o histórico da conversa. Tente novamente.";
          try {
            const errorPayload = (await res.json()) as { error?: unknown };
            if (
              typeof errorPayload?.error === "string" &&
              errorPayload.error.trim()
            ) {
              message = errorPayload.error.trim();
            }
          } catch {
            // Keep default message when response is not JSON.
          }
          setHistoryError(message);
          return;
        }

        const payload = (await res.json()) as
          | ChatHistoryResponse
          | NexoUIMessage[];

        if (Array.isArray(payload)) {
          setMessages(payload);
        } else {
          if (Array.isArray(payload.messages)) {
            setMessages(payload.messages);
          }
          if (payload.conversation) {
            setConversation(payload.conversation);
          }
        }

        setHistoryError(null);
      } catch {
        setHistoryError(
          "Sem conexão com o servidor para carregar o histórico. Tente novamente.",
        );
      } finally {
        if (markInitialLoaded) {
          setIsLoadingHistory(false);
        }
      }
    },
    [router, setMessages],
  );

  useEffect(() => {
    let active = true;

    const load = async () => {
      if (!active) return;
      await syncChatFromServer({ markInitialLoaded: true });
    };

    void load();

    return () => {
      active = false;
    };
  }, [syncChatFromServer]);

  function handleRetryHistory() {
    setIsLoadingHistory(true);
    setHistoryError(null);
    void syncChatFromServer({ markInitialLoaded: true });
  }

  const userMessageCount = messages.filter((m) => m.role === "user").length;
  const isBusy = status === "submitted" || status === "streaming";
  const wasBusyRef = useRef(false);

  // Sincroniza estado imediatamente após o término de qualquer turn (ex.: tool de transferência)
  useEffect(() => {
    if (isBusy) {
      wasBusyRef.current = true;
      return;
    }

    if (wasBusyRef.current && status === "ready") {
      wasBusyRef.current = false;
      void syncChatFromServer();
    }
  }, [isBusy, status, syncChatFromServer]);

  const isWaitingAnalyst = conversation?.mode === "waiting_analyst";
  const isAssumedByAnalyst = conversation?.mode === "assumed_by_analyst";
  const isPaused = isWaitingAnalyst || isAssumedByAnalyst;
  const isAwaitingResponse = status === "submitted" && !isPaused;
  const chatError = parseChatError(error);
  const { handleDraftChange, stopTyping } = useEmployeeTyping({
    disabled: isBusy || isLoadingHistory || userMessageCount >= 30,
  });

  // Polling leve enquanto a conversa está pausada para refletir quando o analista
  // assumir, responder ou devolver a conversa ao Nexo Assist.
  useEffect(() => {
    if (!isPaused || isBusy) return;

    const intervalId = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void syncChatFromServer();
    }, 3000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isBusy, isPaused, syncChatFromServer]);

  function handleSendText(text: string) {
    stopTyping();
    clearError();
    void sendMessage({ text });
  }

  function handleSelectOption(label: string, runId?: string) {
    stopTyping();
    clearError();
    if (runId) {
      void sendMessage(undefined, {
        body: { resume: { runId, resumeData: label } },
      });
      return;
    }

    void sendMessage({ text: label });
  }

  function handleDraftDecision(
    decision: TicketDraftDecision,
    runId?: string,
    editNotes?: string,
  ) {
    stopTyping();
    clearError();
    const trimmedNotes = editNotes?.trim();

    if (runId) {
      const resumeData =
        decision === "confirm"
          ? { decision: "confirm" }
          : decision === "cancel"
            ? { decision: "cancel" }
            : trimmedNotes
              ? { decision: "edit", editNotes: trimmedNotes }
              : { decision: "edit" };

      void sendMessage(undefined, {
        body: { resume: { runId, resumeData } },
      });
      return;
    }

    if (decision === "confirm") {
      void sendMessage({ text: "Confirmar rascunho do chamado" });
      return;
    }

    if (decision === "cancel") {
      void sendMessage({ text: "Cancelar rascunho do chamado" });
      return;
    }

    void sendMessage({
      text: trimmedNotes
        ? `Quero ajustar o rascunho: ${trimmedNotes}`
        : "Quero editar os dados do rascunho",
    });
  }

  const analystLabel = conversation?.assignedAnalystName
    ? conversation.assignedTeam
      ? `${conversation.assignedAnalystName} (${conversation.assignedTeam})`
      : conversation.assignedAnalystName
    : "um analista";

  const statusPill = isLoadingHistory ? (
    <div className="inline-flex items-center gap-1.75 rounded-full bg-desk px-2.5 py-1.25">
      <Loader2
        aria-hidden="true"
        className="size-3 shrink-0 animate-spin text-ink-3"
      />
      <span className="text-[12.5px] font-semibold text-ink-3">
        Carregando…
      </span>
    </div>
  ) : isWaitingAnalyst ? (
    <div className="inline-flex items-center gap-1.75 rounded-full bg-warning-soft px-2.5 py-1.25">
      <span
        aria-hidden="true"
        className="size-1.75 shrink-0 rounded-full bg-warning"
      />
      <span className="text-[12.5px] font-semibold text-warning-text">
        Aguardando analista
      </span>
    </div>
  ) : isAssumedByAnalyst ? (
    <div className="inline-flex items-center gap-1.75 rounded-full bg-primary-soft px-2.5 py-1.25">
      <span
        aria-hidden="true"
        className="size-1.75 shrink-0 rounded-full bg-primary"
      />
      <span className="text-[12.5px] font-semibold text-primary-text">
        Com {conversation?.assignedAnalystName ?? "analista"}
      </span>
    </div>
  ) : status === "error" || Boolean(historyError) ? (
    <div className="inline-flex items-center gap-1.75 rounded-full bg-danger-soft px-2.5 py-1.25">
      <span
        aria-hidden="true"
        className="size-1.75 shrink-0 rounded-full bg-danger"
      />
      <span className="text-[12.5px] font-semibold text-danger-text">
        {status === "error" ? "Erro na resposta" : "Erro de conexão"}
      </span>
    </div>
  ) : (
    <div className="inline-flex items-center gap-1.75 rounded-full bg-success-soft px-2.5 py-1.25">
      <span
        aria-hidden="true"
        className="size-1.75 shrink-0 rounded-full bg-success"
      />
      <span className="text-[12.5px] font-semibold text-success-text">
        {isBusy ? "Respondendo…" : "Assistente online"}
      </span>
    </div>
  );

  const composerPlaceholder = isWaitingAnalyst
    ? "Envie uma mensagem adicional para o analista (agent pausado)…"
    : isAssumedByAnalyst
      ? `Responder para ${conversation?.assignedAnalystName ?? "o analista"}…`
      : "Escreva para o Nexo…";

  return (
    <>
      <EmployeeTopBar currentLabel="Atendimento" statusSlot={statusPill} />

      <main className="flex min-h-0 flex-1 flex-col">
        <ChatMessageThread
          messages={messages}
          disabled={isBusy}
          isLoadingHistory={isLoadingHistory}
          isAwaitingResponse={isAwaitingResponse}
          historyError={historyError}
          conversationMode={conversation?.mode}
          onSelectOption={handleSelectOption}
          onDraftDecision={handleDraftDecision}
          onRetryHistory={handleRetryHistory}
          onQuickPrompt={handleSendText}
        />

        {chatError && (
          <div className="shrink-0 px-6 pt-1 lg:px-10">
            <div
              role="alert"
              className="mx-auto flex w-full max-w-202 flex-wrap items-center gap-2.5 rounded-xl border border-danger/20 bg-danger-soft px-3.5 py-2.5 text-[13px] text-danger-text"
            >
              <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
              <p className="min-w-0 flex-1 leading-snug">{chatError.message}</p>
              <div className="flex shrink-0 items-center gap-1.5">
                {!chatError.isSessionLimit && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      clearError();
                      void regenerate();
                    }}
                    className="inline-flex h-7.5 cursor-pointer items-center gap-1.25 rounded-lg border border-danger/25 bg-paper px-2.5 text-[12.5px] font-semibold text-danger-text transition-colors hover:bg-danger/8 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <RotateCw aria-hidden="true" className="size-3.25" />
                    <span>Tentar novamente</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => clearError()}
                  aria-label="Fechar aviso de erro"
                  className="flex size-7 cursor-pointer items-center justify-center rounded-lg text-danger-text/80 transition-colors hover:bg-danger/10 hover:text-danger-text"
                >
                  <X aria-hidden="true" className="size-3.75" />
                </button>
              </div>
            </div>
          </div>
        )}

        {!chatError && historyError && messages.length > 0 && (
          <div className="shrink-0 px-6 pt-1 lg:px-10">
            <div
              role="alert"
              className="mx-auto flex w-full max-w-202 flex-wrap items-center gap-2.5 rounded-xl border border-warning/25 bg-warning-soft/80 px-3.5 py-2 text-[13px] text-warning-text"
            >
              <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
              <p className="min-w-0 flex-1 leading-snug">{historyError}</p>
              <button
                type="button"
                onClick={() => void syncChatFromServer()}
                className="inline-flex h-7.5 shrink-0 cursor-pointer items-center gap-1.25 rounded-lg border border-warning/30 bg-paper px-2.5 text-[12.5px] font-semibold text-warning-text transition-colors hover:bg-warning/10"
              >
                <RotateCw aria-hidden="true" className="size-3.25" />
                <span>Atualizar</span>
              </button>
            </div>
          </div>
        )}

        {isPaused && (
          <div className="shrink-0 px-6 pt-1 lg:px-10">
            <div
              className={`mx-auto flex w-full max-w-202 items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-[13px] ${
                isWaitingAnalyst
                  ? "border-warning/25 bg-warning-soft/75 text-warning-text"
                  : "border-primary/20 bg-primary-soft/75 text-primary-text"
              }`}
            >
              {isWaitingAnalyst ? (
                <Hand aria-hidden="true" className="size-4 shrink-0" />
              ) : (
                <Headset aria-hidden="true" className="size-4 shrink-0" />
              )}
              <p className="min-w-0 flex-1 leading-snug">
                {isWaitingAnalyst
                  ? `Conversa encaminhada para ${analystLabel}. O Nexo Assist está pausado até um analista assumir ou devolver o atendimento.`
                  : `${analystLabel} assumiu esta conversa. O Nexo Assist permanece pausado enquanto o analista atende.`}
              </p>
            </div>
          </div>
        )}

        <ChatComposer
          messageCount={userMessageCount}
          disabled={isBusy || isLoadingHistory}
          placeholder={composerPlaceholder}
          onSend={handleSendText}
          onDraftChange={handleDraftChange}
          onBlur={() => stopTyping()}
        />
      </main>
    </>
  );
}
