"use client";

import type { NexoUIMessage } from "@/types/chat";
import type { TicketDraftDecision } from "@/types/definitions";
import ChatComposer from "@/ui/chat-composer";
import ChatMessageThread from "@/ui/chat-message-thread";
import EmployeeTopBar from "@/ui/employee-top-bar";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function EmployeeChatWorkspace() {
  const router = useRouter();
  const { messages, setMessages, sendMessage, status } = useChat<NexoUIMessage>(
    {
      transport: new DefaultChatTransport<NexoUIMessage>({
        api: "/api/chat",
        prepareSendMessagesRequest: ({ messages, body }) => {
          const resume = body?.resume as
            | { runId: string; resumeData: unknown }
            | undefined;

          if (resume) {
            return {
              body: {
                messages,
                runId: resume.runId,
                resumeData: resume.resumeData,
              },
            };
          }

          return { body: { messages } };
        },
      }),
    },
  );

  useEffect(() => {
    let active = true;

    const fetchMessages = async () => {
      const res = await fetch("/api/chat");
      if (!active) return;

      if (res.status === 401) {
        router.replace("/");
        return;
      }

      if (!res.ok) return;

      const data = (await res.json()) as NexoUIMessage[];
      if (active && Array.isArray(data)) {
        setMessages(data);
      }
    };

    fetchMessages();

    return () => {
      active = false;
    };
  }, [router, setMessages]);

  const userMessageCount = messages.filter((m) => m.role === "user").length;

  function handleDraftDecision(
    decision: TicketDraftDecision,
    runId?: string,
    editNotes?: string,
  ) {
    const trimmedNotes = editNotes?.trim();

    if (decision === "confirm") {
      sendMessage(
        { text: "Confirmar abertura do chamado" },
        runId
          ? { body: { resume: { runId, resumeData: { decision: "confirm" } } } }
          : undefined,
      );
      return;
    }

    if (decision === "cancel") {
      sendMessage(
        { text: "Cancelar abertura do chamado" },
        runId
          ? { body: { resume: { runId, resumeData: { decision: "cancel" } } } }
          : undefined,
      );
      return;
    }

    sendMessage(
      {
        text: trimmedNotes
          ? `Quero ajustar o rascunho: ${trimmedNotes}`
          : "Quero editar os dados do rascunho",
      },
      runId
        ? {
            body: {
              resume: {
                runId,
                resumeData: trimmedNotes
                  ? { decision: "edit", editNotes: trimmedNotes }
                  : { decision: "edit" },
              },
            },
          }
        : undefined,
    );
  }

  return (
    <>
      <EmployeeTopBar
        currentLabel="Atendimento"
        statusSlot={
          <div className="inline-flex items-center gap-1.75 rounded-full bg-success-soft px-2.5 py-1.25">
            <span
              aria-hidden="true"
              className="size-1.75 shrink-0 rounded-full bg-success"
            />
            <span className="text-[12.5px] font-semibold text-success-text">
              {status === "ready" ? "Assistente online" : "Respondendo…"}
            </span>
          </div>
        }
      />

      <main className="flex min-h-0 flex-1 flex-col">
        <ChatMessageThread
          messages={messages}
          disabled={status !== "ready"}
          onSelectOption={(label, runId) =>
            sendMessage(
              { text: label },
              runId
                ? { body: { resume: { runId, resumeData: label } } }
                : undefined,
            )
          }
          onDraftDecision={handleDraftDecision}
        />

        <ChatComposer
          messageCount={userMessageCount}
          disabled={status !== "ready"}
          onSend={(text) => sendMessage({ text })}
        />
      </main>
    </>
  );
}
