"use client";

import {
  MAX_SESSION_MESSAGES,
  SERVICE_TICKET_CATEGORIES,
} from "@/data/service-desk-rules";
import { AFFECTED_SCOPE_LABELS } from "@/lib/ticket-presentation";
import type {
  ChatMessage,
  ConversationMode,
  Employee,
  ServiceTicket,
  ServiceTicketAffectedScope,
  ServiceTicketCategory,
  ServiceTicketOpening,
  ServiceTicketPriority,
  ServiceTicketType,
  TicketDraftRecord,
} from "@/types/definitions";
import ChatComposer from "@/ui/chat-composer";
import ChatMessageThread from "@/ui/chat-message-thread";
import EmployeeTopBar from "@/ui/employee-top-bar";
import { AlertCircle, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

interface EmployeeChatWorkspaceProps {
  employee: Employee;
  initialMessages: readonly ChatMessage[];
  initialMode: ConversationMode;
  initialSessionMessageCount: number;
  initialPendingDraft: TicketDraftRecord | null;
  initialTickets: readonly ServiceTicket[];
}

interface ChatSyncPayload {
  messages: readonly ChatMessage[];
  mode: ConversationMode;
  sessionMessageCount: number;
  pendingDraft?: TicketDraftRecord | null;
  tickets?: readonly ServiceTicket[];
  agentPaused?: boolean;
}

export default function EmployeeChatWorkspace({
  employee,
  initialMessages,
  initialMode,
  initialSessionMessageCount,
  initialPendingDraft,
  initialTickets,
}: EmployeeChatWorkspaceProps) {
  const [messages, setMessages] =
    useState<readonly ChatMessage[]>(initialMessages);
  const [mode, setMode] = useState<ConversationMode>(initialMode);
  const [sessionMessageCount, setSessionMessageCount] = useState(
    initialSessionMessageCount,
  );
  const [pendingDraft, setPendingDraft] = useState<TicketDraftRecord | null>(
    initialPendingDraft,
  );
  const [tickets, setTickets] =
    useState<readonly ServiceTicket[]>(initialTickets);
  const [isThinking, setIsThinking] = useState(false);
  const [isConfirmingDraft, setIsConfirmingDraft] = useState(false);
  const [liveSteps, setLiveSteps] = useState<readonly string[]>([]);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [lastFailedText, setLastFailedText] = useState<string | null>(null);

  const [isEditingDraft, setIsEditingDraft] = useState(false);
  const [editOpeningForm, setEditOpeningForm] =
    useState<ServiceTicketOpening | null>(null);
  const [editNoteForm, setEditNoteForm] = useState<string>("");

  const activeRequestRef = useRef<AbortController | null>(null);

  const applyServerSnapshot = useCallback((payload: ChatSyncPayload) => {
    setMessages(payload.messages);
    setMode(payload.mode);
    setSessionMessageCount(payload.sessionMessageCount);
    if ("pendingDraft" in payload) {
      setPendingDraft(payload.pendingDraft ?? null);
    }
    if (payload.tickets) {
      setTickets(payload.tickets);
    }
  }, []);

  // Poll for analyst messages / return-to-agent updates while handed off
  useEffect(() => {
    if (mode !== "waiting_analyst" && mode !== "assumed_by_analyst") return;

    let cancelled = false;
    const poll = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/chat", { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as ChatSyncPayload;
        if (!cancelled) {
          applyServerSnapshot(data);
        }
      } catch {
        // Ignore transient polling failures
      }
    };

    const intervalId = window.setInterval(poll, 3000);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [applyServerSnapshot, mode]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || isThinking || isConfirmingDraft) return;
      if (sessionMessageCount >= MAX_SESSION_MESSAGES) return;

      setErrorBanner(null);
      setLastFailedText(null);

      const optimisticUserMsg: ChatMessage = {
        id: `optimistic-${Date.now()}`,
        role: "user",
        text,
        createdAt: new Date().toISOString(),
      };
      setMessages((current) => [...current, optimisticUserMsg]);

      const isWithHuman =
        mode === "waiting_analyst" || mode === "assumed_by_analyst";

      if (!isWithHuman) {
        setIsThinking(true);
        setLiveSteps(["enviando mensagem para o Nexo Assist…"]);
      }

      const controller = new AbortController();
      activeRequestRef.current = controller;

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: text }),
          signal: controller.signal,
        });

        const contentType = response.headers.get("content-type") ?? "";

        if (!response.ok) {
          const payload = (await response.json().catch(() => ({}))) as {
            error?: string;
          };
          throw new Error(
            payload.error ?? "Não foi possível obter resposta do Nexo Assist.",
          );
        }

        // JSON response (e.g., agent paused while waiting/with analyst)
        if (contentType.includes("application/json")) {
          const data = (await response.json()) as ChatSyncPayload;
          applyServerSnapshot(data);
          return;
        }

        // SSE stream from Mastra agent
        if (!response.body) {
          throw new Error("Stream de resposta indisponível.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split("\n\n");
          buffer = events.pop() ?? "";

          for (const rawEvent of events) {
            const lines = rawEvent.split("\n");
            let eventType = "message";
            const dataLines: string[] = [];

            for (const line of lines) {
              if (line.startsWith("event:")) {
                eventType = line.slice(6).trim();
              } else if (line.startsWith("data:")) {
                dataLines.push(line.slice(5).trim());
              }
            }

            if (dataLines.length === 0) continue;
            const parsed = JSON.parse(dataLines.join("\n")) as Record<
              string,
              unknown
            >;

            if (eventType === "status" && typeof parsed.step === "string") {
              const stepText = parsed.step;
              setLiveSteps((current) =>
                current[current.length - 1] === stepText
                  ? current
                  : [...current, stepText],
              );
            } else if (eventType === "complete") {
              applyServerSnapshot(parsed as unknown as ChatSyncPayload);
            } else if (eventType === "error") {
              throw new Error(
                typeof parsed.error === "string"
                  ? parsed.error
                  : "Erro inesperado ao gerar resposta.",
              );
            }
          }
        }
      } catch (error) {
        if ((error as Error)?.name === "AbortError") return;
        const message =
          error instanceof Error
            ? error.message
            : "Erro de comunicação com o Nexo Assist.";
        setErrorBanner(message);
        setLastFailedText(text);
        // Sync back from server so optimistic message isn't out of sync
        const syncRes = await fetch("/api/chat", { cache: "no-store" }).catch(
          () => null,
        );
        if (syncRes?.ok) {
          const synced = (await syncRes.json()) as ChatSyncPayload;
          applyServerSnapshot(synced);
        }
      } finally {
        activeRequestRef.current = null;
        setIsThinking(false);
        setLiveSteps([]);
      }
    },
    [
      applyServerSnapshot,
      isConfirmingDraft,
      isThinking,
      mode,
      sessionMessageCount,
    ],
  );

  const handleConfirmDraft = useCallback(
    async (
      draftId: string,
      overrides?: { opening?: ServiceTicketOpening; updateNote?: string },
    ) => {
      if (isConfirmingDraft) return;
      setErrorBanner(null);
      setIsConfirmingDraft(true);

      try {
        const res = await fetch(`/api/tickets/drafts/${draftId}/confirm`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(overrides ?? {}),
        });

        const payload = (await res.json()) as ChatSyncPayload & {
          error?: string;
        };

        if (!res.ok) {
          throw new Error(
            payload.error ?? "Não foi possível confirmar o rascunho.",
          );
        }

        setPendingDraft(null);
        setIsEditingDraft(false);
        setEditOpeningForm(null);
        setEditNoteForm("");
        applyServerSnapshot({ ...payload, pendingDraft: null });
      } catch (error) {
        setErrorBanner(
          error instanceof Error
            ? error.message
            : "Erro ao confirmar chamado no sistema legado.",
        );
      } finally {
        setIsConfirmingDraft(false);
      }
    },
    [applyServerSnapshot, isConfirmingDraft],
  );

  const handleCancelDraft = useCallback(
    async (draftId: string) => {
      if (isConfirmingDraft) return;
      setErrorBanner(null);
      setIsConfirmingDraft(true);

      try {
        const res = await fetch(`/api/tickets/drafts/${draftId}/cancel`, {
          method: "POST",
        });
        const payload = (await res.json()) as ChatSyncPayload & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(payload.error ?? "Erro ao cancelar rascunho.");
        }
        setPendingDraft(null);
        setIsEditingDraft(false);
        setEditOpeningForm(null);
        setEditNoteForm("");
        applyServerSnapshot({ ...payload, pendingDraft: null });
      } catch (error) {
        setErrorBanner(
          error instanceof Error
            ? error.message
            : "Erro ao cancelar rascunho.",
        );
      } finally {
        setIsConfirmingDraft(false);
      }
    },
    [applyServerSnapshot, isConfirmingDraft],
  );

  const handleEditDraft = useCallback(
    (draftId: string) => {
      if (!pendingDraft || pendingDraft.draftId !== draftId) return;
      if (pendingDraft.kind === "create" && pendingDraft.opening) {
        setEditOpeningForm({ ...pendingDraft.opening });
        setIsEditingDraft(true);
      } else if (pendingDraft.updateNote) {
        setEditNoteForm(pendingDraft.updateNote);
        setIsEditingDraft(true);
      }
    },
    [pendingDraft],
  );

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (
        pendingDraft &&
        !isEditingDraft &&
        !isConfirmingDraft &&
        (event.metaKey || event.ctrlKey) &&
        event.key === "Enter"
      ) {
        event.preventDefault();
        void handleConfirmDraft(pendingDraft.draftId);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleConfirmDraft, isConfirmingDraft, isEditingDraft, pendingDraft]);

  function handleOptionClick(messageId: string, label: string) {
    setMessages((current) =>
      current.map((message) => {
        if (message.id !== messageId || message.role !== "assistant") {
          return message;
        }
        return {
          ...message,
          blocks: message.blocks.map((block) =>
            block.type === "bubble" && block.options
              ? {
                  ...block,
                  options: block.options.map((option) => ({
                    ...option,
                    selected: option.label === label,
                  })),
                }
              : block,
          ),
        };
      }),
    );

    void sendMessage(label);
  }

  function handleTicketSelect(messageId: string, code: string) {
    const selectedTicket = tickets.find((ticket) => ticket.code === code);
    setMessages((current) =>
      current.map((message) => {
        if (message.id !== messageId || message.role !== "assistant") {
          return message;
        }
        return {
          ...message,
          blocks: message.blocks.map((block) =>
            block.type === "ticket-selector"
              ? { ...block, selectedCode: code }
              : block,
          ),
        };
      }),
    );

    const text = selectedTicket
      ? `${selectedTicket.code} · ${selectedTicket.title}`
      : code;
    void sendMessage(text);
  }

  const statusSlot =
    mode === "waiting_analyst" ? (
      <div className="inline-flex items-center gap-1.75 rounded-full bg-warning-soft px-2.5 py-1.25">
        <span
          aria-hidden="true"
          className="size-1.75 shrink-0 rounded-full bg-warning"
        />
        <span className="text-[12.5px] font-semibold text-warning-text">
          Aguardando atendente (agent pausado)
        </span>
      </div>
    ) : mode === "assumed_by_analyst" ? (
      <div className="inline-flex items-center gap-1.75 rounded-full bg-primary-soft px-2.5 py-1.25">
        <span
          aria-hidden="true"
          className="size-1.75 shrink-0 rounded-full bg-primary"
        />
        <span className="text-[12.5px] font-semibold text-primary-text">
          Em atendimento com analista
        </span>
      </div>
    ) : (
      <div className="inline-flex items-center gap-1.75 rounded-full bg-success-soft px-2.5 py-1.25">
        <span
          aria-hidden="true"
          className="size-1.75 shrink-0 rounded-full bg-success"
        />
        <span className="text-[12.5px] font-semibold text-success-text">
          Assistente online · {employee.os}
        </span>
      </div>
    );

  return (
    <>
      <EmployeeTopBar currentLabel="Atendimento" statusSlot={statusSlot} />

      <main className="flex min-h-0 flex-1 flex-col">
        <ChatMessageThread
          messages={messages}
          liveSteps={liveSteps}
          isThinking={isThinking}
          onOptionClick={handleOptionClick}
          onTicketSelect={handleTicketSelect}
          onConfirmDraft={(draftId) => void handleConfirmDraft(draftId)}
          onEditDraft={handleEditDraft}
          onCancelDraft={(draftId) => void handleCancelDraft(draftId)}
        />

        {errorBanner && (
          <div className="shrink-0 px-6 pb-2 lg:px-10">
            <div
              role="alert"
              className="mx-auto flex w-full max-w-202 items-center justify-between gap-3 rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-[13px] text-danger-text"
            >
              <div className="flex items-center gap-2">
                <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
                <span>{errorBanner}</span>
              </div>
              {lastFailedText && (
                <button
                  type="button"
                  onClick={() => void sendMessage(lastFailedText)}
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-paper px-2.5 py-1 text-[12px] font-semibold text-ink hover:bg-desk"
                >
                  <RefreshCw aria-hidden="true" className="size-3" />
                  <span>Tentar novamente</span>
                </button>
              )}
            </div>
          </div>
        )}

        {isEditingDraft && pendingDraft && (
          <div className="shrink-0 border-t border-rule bg-desk/70 px-6 py-3 lg:px-10">
            <div className="mx-auto flex w-full max-w-202 flex-col gap-3 rounded-xl border border-rule bg-paper p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13.5px] font-semibold text-ink">
                  Editar rascunho antes de confirmar
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingDraft(false);
                    setEditOpeningForm(null);
                    setEditNoteForm("");
                  }}
                  className="cursor-pointer text-[12.5px] font-medium text-ink-3 hover:text-ink"
                >
                  Fechar
                </button>
              </div>

              {pendingDraft.kind === "create" && editOpeningForm ? (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="flex flex-col gap-1 sm:col-span-2">
                    <span className="text-[12px] text-ink-3">Título</span>
                    <input
                      type="text"
                      value={editOpeningForm.title}
                      onChange={(event) =>
                        setEditOpeningForm((current) =>
                          current
                            ? { ...current, title: event.target.value }
                            : current,
                        )
                      }
                      className="h-9 rounded-lg border border-rule bg-paper px-3 text-[13.5px] text-ink outline-none focus:border-cta"
                    />
                  </label>

                  <label className="flex flex-col gap-1 sm:col-span-2">
                    <span className="text-[12px] text-ink-3">Descrição</span>
                    <textarea
                      rows={2}
                      value={editOpeningForm.description}
                      onChange={(event) =>
                        setEditOpeningForm((current) =>
                          current
                            ? { ...current, description: event.target.value }
                            : current,
                        )
                      }
                      className="rounded-lg border border-rule bg-paper px-3 py-2 text-[13.5px] text-ink outline-none focus:border-cta"
                    />
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] text-ink-3">Tipo</span>
                    <select
                      value={editOpeningForm.type}
                      onChange={(event) =>
                        setEditOpeningForm((current) =>
                          current
                            ? {
                                ...current,
                                type: event.target.value as ServiceTicketType,
                              }
                            : current,
                        )
                      }
                      className="h-9 rounded-lg border border-rule bg-paper px-2.5 text-[13.5px] text-ink outline-none focus:border-cta"
                    >
                      <option value="INC">Incidente (INC)</option>
                      <option value="REQ">Requisição (REQ)</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] text-ink-3">Categoria</span>
                    <select
                      value={editOpeningForm.category}
                      onChange={(event) =>
                        setEditOpeningForm((current) =>
                          current
                            ? {
                                ...current,
                                category: event.target
                                  .value as ServiceTicketCategory,
                              }
                            : current,
                        )
                      }
                      className="h-9 rounded-lg border border-rule bg-paper px-2.5 text-[13.5px] text-ink outline-none focus:border-cta"
                    >
                      {SERVICE_TICKET_CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] text-ink-3">Prioridade</span>
                    <select
                      value={editOpeningForm.priority}
                      onChange={(event) =>
                        setEditOpeningForm((current) =>
                          current
                            ? {
                                ...current,
                                priority: event.target
                                  .value as ServiceTicketPriority,
                              }
                            : current,
                        )
                      }
                      className="h-9 rounded-lg border border-rule bg-paper px-2.5 text-[13.5px] text-ink outline-none focus:border-cta"
                    >
                      <option value="critical">Crítica (1 hora)</option>
                      <option value="high">Alta (4 horas úteis)</option>
                      <option value="medium">Média (3 dias úteis)</option>
                      <option value="low">Baixa (5 dias úteis)</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] text-ink-3">Afetados</span>
                    <select
                      value={editOpeningForm.affected}
                      onChange={(event) =>
                        setEditOpeningForm((current) =>
                          current
                            ? {
                                ...current,
                                affected: event.target
                                  .value as ServiceTicketAffectedScope,
                              }
                            : current,
                        )
                      }
                      className="h-9 rounded-lg border border-rule bg-paper px-2.5 text-[13.5px] text-ink outline-none focus:border-cta"
                    >
                      {(
                        Object.keys(
                          AFFECTED_SCOPE_LABELS,
                        ) as ServiceTicketAffectedScope[]
                      ).map((scope) => (
                        <option key={scope} value={scope}>
                          {AFFECTED_SCOPE_LABELS[scope]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              ) : (
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] text-ink-3">
                    {pendingDraft.kind === "reopen"
                      ? "Motivo da reabertura"
                      : "Informação complementar"}
                  </span>
                  <textarea
                    rows={3}
                    value={editNoteForm}
                    onChange={(event) => setEditNoteForm(event.target.value)}
                    className="rounded-lg border border-rule bg-paper px-3 py-2 text-[13.5px] text-ink outline-none focus:border-cta"
                  />
                </label>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditingDraft(false);
                    setEditOpeningForm(null);
                    setEditNoteForm("");
                  }}
                  className="h-8.5 cursor-pointer rounded-lg px-3 text-[13px] font-medium text-ink-2 hover:bg-desk"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isConfirmingDraft}
                  onClick={() => {
                    if (pendingDraft.kind === "create" && editOpeningForm) {
                      void handleConfirmDraft(pendingDraft.draftId, {
                        opening: editOpeningForm,
                      });
                    } else {
                      void handleConfirmDraft(pendingDraft.draftId, {
                        updateNote: editNoteForm,
                      });
                    }
                  }}
                  className="h-8.5 cursor-pointer rounded-lg bg-cta px-3.5 text-[13px] font-semibold text-white hover:bg-primary-hover disabled:opacity-55"
                >
                  {isConfirmingDraft ? "Salvando…" : "Salvar e confirmar"}
                </button>
              </div>
            </div>
          </div>
        )}

        <ChatComposer
          messageCount={sessionMessageCount}
          maxMessages={MAX_SESSION_MESSAGES}
          disabled={isThinking || isConfirmingDraft}
          placeholder={
            mode === "waiting_analyst"
              ? "Conversa na fila de atendimento — escreva para o analista (agent pausado)…"
              : mode === "assumed_by_analyst"
                ? "Escreva para o analista…"
                : "Escreva para o Nexo…"
          }
          onSend={(text) => void sendMessage(text)}
        />
      </main>
    </>
  );
}
