"use client";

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
import { Hand, Headset } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

interface ChatHistoryResponse {
  messages: NexoUIMessage[];
  conversation: ConversationHandoffState;
}

export default function EmployeeChatWorkspace() {
  const router = useRouter();
  const [conversation, setConversation] =
    useState<ConversationHandoffState | null>(null);

  const { messages, setMessages, sendMessage, status } = useChat<NexoUIMessage>(
    {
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
    },
  );

  const syncChatFromServer = useCallback(async () => {
    const res = await fetch("/api/chat", { cache: "no-store" });
    if (res.status === 401) {
      router.replace("/");
      return;
    }

    if (!res.ok) return;

    const payload = (await res.json()) as ChatHistoryResponse | NexoUIMessage[];

    if (Array.isArray(payload)) {
      setMessages(payload);
      return;
    }

    if (Array.isArray(payload.messages)) {
      setMessages(payload.messages);
    }
    if (payload.conversation) {
      setConversation(payload.conversation);
    }
  }, [router, setMessages]);

  useEffect(() => {
    let active = true;

    const load = async () => {
      if (!active) return;
      await syncChatFromServer();
    };

    void load();

    return () => {
      active = false;
    };
  }, [syncChatFromServer]);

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

  function handleSelectOption(label: string, runId?: string) {
    if (runId) {
      sendMessage(undefined, {
        body: { resume: { runId, resumeData: label } },
      });
      return;
    }

    sendMessage({ text: label });
  }

  function handleDraftDecision(
    decision: TicketDraftDecision,
    runId?: string,
    editNotes?: string,
  ) {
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

      sendMessage(undefined, {
        body: { resume: { runId, resumeData } },
      });
      return;
    }

    if (decision === "confirm") {
      sendMessage({ text: "Confirmar rascunho do chamado" });
      return;
    }

    if (decision === "cancel") {
      sendMessage({ text: "Cancelar rascunho do chamado" });
      return;
    }

    sendMessage({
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

  const statusPill = isWaitingAnalyst ? (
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
  ) : (
    <div className="inline-flex items-center gap-1.75 rounded-full bg-success-soft px-2.5 py-1.25">
      <span
        aria-hidden="true"
        className="size-1.75 shrink-0 rounded-full bg-success"
      />
      <span className="text-[12.5px] font-semibold text-success-text">
        {isBusy
          ? "Respondendo…"
          : status === "error"
            ? "Erro na resposta"
            : "Assistente online"}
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
          conversationMode={conversation?.mode}
          onSelectOption={handleSelectOption}
          onDraftDecision={handleDraftDecision}
        />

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
          disabled={isBusy}
          placeholder={composerPlaceholder}
          onSend={(text) => sendMessage({ text })}
        />
      </main>
    </>
  );
}
