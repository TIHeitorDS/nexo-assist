"use client";

import { CompactDecisionToggle } from "@/src/components/chat-decision-inspector";
import {
  Conversation,
  ConversationContent,
  ConversationScrollButton,
} from "@/src/components/conversation";
import type {
  AnalystConversation,
  Employee,
  HandoffReason,
} from "@/src/types/definitions";
import {
  AlertCircle,
  ArrowRightLeft,
  Bot,
  CheckCheck,
  CircleCheckBig,
  EllipsisVertical,
  FileText,
  Hand,
  Headset,
  Loader2,
  PanelRightOpen,
  RotateCw,
  Search,
  SendHorizontal,
  X,
} from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Streamdown } from "streamdown";
import type { StickToBottomContext } from "use-stick-to-bottom";

export type AnalystPendingAction =
  | "assume"
  | "return_to_agent"
  | "finish"
  | "send_message"
  | null;

const HANDOFF_REASON_LABELS: Record<HandoffReason, string> = {
  employee_requested: "Solicitação do funcionário",
  critical_incident: "Incidente crítico",
  overdue_ticket: "Chamado vencido",
  low_confidence: "Baixa confiança do agent",
};

interface AnalystConversationPaneProps {
  conversation: AnalystConversation;
  employee: Employee;
  isTicketDrawerOpen: boolean;
  pendingAction?: AnalystPendingAction;
  actionError?: string | null;
  syncError?: string | null;
  onDismissActionError?: () => void;
  onRetrySync?: () => void;
  onOpenTicketDrawer: () => void;
  onAssumeConversation: (conversationId: string) => void;
  onReturnToAgent: (conversationId: string) => void;
  onFinishConversation: (conversationId: string) => void;
  onSendMessage: (conversationId: string, text: string) => Promise<boolean>;
}

export default function AnalystConversationPane({
  conversation,
  employee,
  isTicketDrawerOpen,
  pendingAction = null,
  actionError = null,
  syncError = null,
  onDismissActionError,
  onRetrySync,
  onOpenTicketDrawer,
  onAssumeConversation,
  onReturnToAgent,
  onFinishConversation,
  onSendMessage,
}: AnalystConversationPaneProps) {
  const scrollContextRef = useRef<StickToBottomContext | null>(null);
  const [draft, setDraft] = useState("");
  const [showMessageSearch, setShowMessageSearch] = useState(false);
  const [messageQuery, setMessageQuery] = useState("");

  const isSubmittingAction = pendingAction !== null;

  const normalizedMessageQuery = messageQuery.trim().toLowerCase();
  const visibleMessages = normalizedMessageQuery
    ? conversation.messages.filter((message) =>
        message.text.toLowerCase().includes(normalizedMessageQuery),
      )
    : conversation.messages;

  const isAssumed = conversation.mode === "assumed_by_analyst";
  const isWaitingAnalyst = conversation.mode === "waiting_analyst";

  const metaParts = [
    employee.online ? "online" : "offline",
    employee.department,
    conversation.ticketCode,
  ].filter(Boolean);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || isSubmittingAction) return;
    const sent = await onSendMessage(conversation.id, trimmed);
    if (sent) {
      setDraft("");
      void scrollContextRef.current?.scrollToBottom();
    }
  }

  return (
    <main className="flex h-full min-w-0 flex-1 flex-col bg-[#EEF1F5]">
      <header className="flex h-16 shrink-0 items-center gap-3 border-b border-rule bg-paper pr-4 pl-5">
        <div
          style={{
            backgroundColor: employee.avatarBg,
            color: employee.avatarText,
          }}
          className="flex size-10 shrink-0 items-center justify-center rounded-full text-[14.5px] font-semibold"
        >
          {employee.initials}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="truncate text-[15.5px] leading-tight font-semibold text-ink">
            {employee.name}
          </h2>
          <p className="truncate text-[12.5px] text-ink-3">
            {metaParts.join(" · ")}
          </p>
        </div>

        {isAssumed ? (
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={isSubmittingAction}
              onClick={() => onReturnToAgent(conversation.id)}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-ink/12 bg-paper pr-3 pl-2.5 text-[13.5px] font-medium text-ink-2 transition-colors hover:bg-desk disabled:cursor-not-allowed disabled:opacity-55"
            >
              {pendingAction === "return_to_agent" ? (
                <Loader2
                  aria-hidden="true"
                  className="size-3.5 shrink-0 animate-spin"
                />
              ) : (
                <Bot aria-hidden="true" className="size-3.5 shrink-0" />
              )}
              <span>
                {pendingAction === "return_to_agent"
                  ? "Devolvendo…"
                  : "Devolver ao agent"}
              </span>
            </button>

            <button
              type="button"
              disabled={isSubmittingAction}
              onClick={() => onFinishConversation(conversation.id)}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg bg-danger-soft pr-3 pl-2.5 text-[13.5px] font-semibold text-danger-text transition-colors hover:bg-danger/14 disabled:cursor-not-allowed disabled:opacity-55"
            >
              {pendingAction === "finish" ? (
                <Loader2
                  aria-hidden="true"
                  className="size-3.5 shrink-0 animate-spin"
                />
              ) : (
                <CircleCheckBig
                  aria-hidden="true"
                  className="size-3.5 shrink-0"
                />
              )}
              <span>
                {pendingAction === "finish"
                  ? "Encerrando…"
                  : "Encerrar atendimento"}
              </span>
            </button>
          </div>
        ) : (
          <div
            className={`inline-flex shrink-0 items-center gap-1.75 rounded-full px-2.75 py-1.5 text-[12.5px] font-semibold ${
              isWaitingAnalyst
                ? "bg-warning-soft text-warning-text"
                : conversation.mode === "with_agent"
                  ? "bg-success-soft text-success-text"
                  : "bg-desk text-ink-3"
            }`}
          >
            <Bot aria-hidden="true" className="size-3.5 shrink-0" />
            <span>
              {isWaitingAnalyst
                ? "Aguardando atendente"
                : conversation.mode === "with_agent"
                  ? "Agent atendendo"
                  : "Resolvida pelo agent"}
            </span>
          </div>
        )}

        <div className="flex shrink-0 items-center gap-0.5">
          {!isTicketDrawerOpen && (
            <button
              type="button"
              onClick={onOpenTicketDrawer}
              title={`Abrir chamados ${employee.pronounArticle} ${employee.firstName}`}
              aria-label={`Abrir chamados ${employee.pronounArticle} ${employee.firstName}`}
              className="flex size-9 cursor-pointer items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-desk"
            >
              <PanelRightOpen aria-hidden="true" className="size-4.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setShowMessageSearch((current) => !current);
              setMessageQuery("");
            }}
            aria-label="Pesquisar na conversa"
            aria-pressed={showMessageSearch}
            className={`flex size-9 cursor-pointer items-center justify-center rounded-full text-ink-2 transition-colors ${
              showMessageSearch ? "bg-desk text-ink" : "hover:bg-desk"
            }`}
          >
            <Search aria-hidden="true" className="size-4.5" />
          </button>

          <button
            type="button"
            aria-label="Mais opções da conversa"
            className="flex size-9 cursor-pointer items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-desk"
          >
            <EllipsisVertical aria-hidden="true" className="size-4.5" />
          </button>
        </div>
      </header>

      {actionError && (
        <div
          role="alert"
          className="flex shrink-0 items-center gap-2.5 border-b border-danger/20 bg-danger-soft px-5 py-2 text-[13px] text-danger-text"
        >
          <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
          <p className="min-w-0 flex-1 leading-snug">{actionError}</p>
          {onDismissActionError && (
            <button
              type="button"
              onClick={onDismissActionError}
              aria-label="Fechar aviso de erro"
              className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-danger-text/80 transition-colors hover:bg-danger/10 hover:text-danger-text"
            >
              <X aria-hidden="true" className="size-3.75" />
            </button>
          )}
        </div>
      )}

      {!actionError && syncError && (
        <div
          role="alert"
          className="flex shrink-0 items-center gap-2.5 border-b border-warning/25 bg-warning-soft/85 px-5 py-2 text-[13px] text-warning-text"
        >
          <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
          <p className="min-w-0 flex-1 leading-snug">{syncError}</p>
          {onRetrySync && (
            <button
              type="button"
              onClick={onRetrySync}
              className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.25 rounded-lg border border-warning/30 bg-paper px-2.5 text-[12px] font-semibold text-warning-text transition-colors hover:bg-warning/10"
            >
              <RotateCw aria-hidden="true" className="size-3" />
              <span>Atualizar</span>
            </button>
          )}
        </div>
      )}

      {showMessageSearch && (
        <div className="flex shrink-0 items-center gap-2 border-b border-rule bg-paper/95 px-5 py-2">
          <Search aria-hidden="true" className="size-3.75 text-ink-3" />
          <input
            type="search"
            value={messageQuery}
            onChange={(event) => setMessageQuery(event.target.value)}
            placeholder="Filtrar mensagens desta conversa…"
            aria-label="Filtrar mensagens desta conversa"
            autoFocus
            className="min-w-0 flex-1 bg-transparent text-[13.5px] text-ink placeholder:text-ink-3 outline-none"
          />
        </div>
      )}

      {conversation.handoffSummary && (
        <div className="shrink-0 border-b border-rule bg-paper/95 px-5 py-3">
          <div className="flex flex-col gap-1.5 rounded-xl border border-rule bg-desk/75 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <div className="inline-flex items-center gap-1.5 font-semibold text-ink">
                <FileText aria-hidden="true" className="size-3.5 text-ink-3" />
                <span>Resumo da transferência</span>
                {conversation.handoffReason && (
                  <span className="rounded-md bg-warning-soft px-1.5 py-0.5 text-[11px] font-semibold text-warning-text">
                    {HANDOFF_REASON_LABELS[conversation.handoffReason]}
                    {typeof conversation.agentConfidence === "number"
                      ? ` · ${Math.round(conversation.agentConfidence * 100)}%`
                      : ""}
                  </span>
                )}
              </div>

              {(conversation.assignedAnalystName ||
                conversation.slaDeadlineLabel) && (
                <span className="text-ink-3">
                  {[
                    conversation.assignedAnalystName
                      ? conversation.assignedTeam
                        ? `${conversation.assignedAnalystName} (${conversation.assignedTeam})`
                        : conversation.assignedAnalystName
                      : null,
                    conversation.slaDeadlineLabel,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              )}
            </div>

            <p className="text-[13px] leading-[1.45] text-ink-2">
              {conversation.handoffSummary}
            </p>
          </div>
        </div>
      )}

      <Conversation
        contextRef={scrollContextRef}
        aria-label="Mensagens da conversa"
      >
        <ConversationContent
          scrollClassName="px-10 pt-5 pb-4"
          className="mt-auto flex w-full flex-col"
        >
          <div className="flex w-full items-center justify-center pb-1">
            <span className="rounded-full bg-white/80 px-2.5 py-1 text-[12px] font-medium text-ink-3">
              {conversation.dayLabel}
            </span>
          </div>

          {visibleMessages.map((message) => {
            if (message.role === "system") {
              return (
                <div
                  key={message.id}
                  className="flex w-full items-center gap-3 pt-4.5 pb-1"
                >
                  <span aria-hidden="true" className="h-px flex-1 bg-ink/8" />
                  <div className="inline-flex shrink-0 items-center gap-1.5 text-[12px] font-medium text-ink-3">
                    <ArrowRightLeft
                      aria-hidden="true"
                      className="size-3.25 shrink-0"
                    />
                    <span>{message.text}</span>
                  </div>
                  <span aria-hidden="true" className="h-px flex-1 bg-ink/8" />
                </div>
              );
            }

            if (message.role === "client") {
              return (
                <div
                  key={message.id}
                  className={`flex w-full flex-col items-start ${
                    message.grouped ? "pt-0.75" : "pt-4"
                  }`}
                >
                  <div
                    className={`flex max-w-115 flex-wrap items-end gap-x-2.5 gap-y-0.5 bg-paper px-3 pt-2 pb-1.5 shadow-[0_1px_2px_rgb(27_36_49/0.07)] ${
                      message.grouped
                        ? "rounded-xl"
                        : "rounded-[4px_12px_12px_12px]"
                    }`}
                  >
                    <p className="text-[14.5px] leading-[1.45] text-ink">
                      {message.text}
                    </p>
                    <span className="ml-auto shrink-0 pb-px text-[11px] text-ink-3">
                      {message.time}
                    </span>
                  </div>
                </div>
              );
            }

            const isHumanAnalyst = message.role === "analyst";

            return (
              <div
                key={message.id}
                className="flex w-full flex-col items-end gap-1 pt-4"
              >
                <div className="flex items-center gap-1.5 px-1">
                  <span className="text-[12px] font-semibold text-ink-2">
                    {message.senderName}
                  </span>
                  <span
                    className={`rounded-md px-1.5 py-px text-[11px] font-semibold ${
                      isHumanAnalyst
                        ? "bg-success-soft text-success-text"
                        : "bg-primary-soft text-primary-text"
                    }`}
                  >
                    {message.badgeLabel}
                  </span>
                </div>

                <div
                  className={`flex max-w-105 flex-wrap items-end justify-end gap-x-2.5 gap-y-0.5 rounded-[12px_4px_12px_12px] px-3 pt-2 pb-1.5 shadow-[0_1px_2px_rgb(27_36_49/0.07)] ${
                    isHumanAnalyst ? "bg-[#E3F4EA]" : "bg-[#E6EFFA]"
                  }`}
                >
                  <Streamdown className="text-[14.5px] leading-[1.45] text-ink">
                    {message.text}
                  </Streamdown>
                  <span className="ml-auto inline-flex shrink-0 items-center gap-0.75 pb-px text-[11px] text-ink-3">
                    <span>{message.time}</span>
                    {message.read && (
                      <CheckCheck
                        aria-hidden="true"
                        className="size-3.5 shrink-0 text-primary"
                      />
                    )}
                  </span>
                </div>

                {!isHumanAnalyst && message.decision && (
                  <CompactDecisionToggle decision={message.decision} />
                )}
              </div>
            );
          })}
        </ConversationContent>

        {!normalizedMessageQuery && <ConversationScrollButton />}
      </Conversation>

      <footer className="flex shrink-0 flex-col gap-2.5 border-t border-rule bg-paper px-5 pt-3 pb-3.5">
        {isAssumed ? (
          <form onSubmit={handleSubmit} className="flex items-center gap-3">
            <input
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={`Responder para ${employee.firstName}…`}
              aria-label={`Responder para ${employee.firstName}`}
              className="h-11 min-w-0 flex-1 rounded-xl bg-desk px-3.5 text-[14.5px] text-ink placeholder:text-ink-3 outline-none transition-shadow focus:ring-1 focus:ring-cta"
            />
            <button
              type="submit"
              disabled={!draft.trim() || isSubmittingAction}
              aria-label={
                pendingAction === "send_message"
                  ? "Enviando mensagem"
                  : "Enviar mensagem"
              }
              className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-cta text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-45"
            >
              {pendingAction === "send_message" ? (
                <Loader2
                  aria-hidden="true"
                  className="size-4.5 animate-spin"
                />
              ) : (
                <SendHorizontal aria-hidden="true" className="size-4.5" />
              )}
            </button>
          </form>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <div
                className={`flex size-9 shrink-0 items-center justify-center rounded-full ${
                  isWaitingAnalyst
                    ? "bg-warning-soft text-warning-text"
                    : "bg-primary-soft text-primary-text"
                }`}
              >
                {isWaitingAnalyst ? (
                  <Hand aria-hidden="true" className="size-4.25" />
                ) : (
                  <Bot aria-hidden="true" className="size-4.25" />
                )}
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <p className="truncate text-[14.5px] font-semibold text-ink">
                  {isWaitingAnalyst
                    ? `${employee.firstName} espera um atendente`
                    : conversation.mode === "with_agent"
                      ? `Nexo Assist está atendendo ${employee.firstName}`
                      : `Conversa resolvida pelo Nexo Assist`}
                </p>
                <p className="truncate text-[12.5px] text-ink-3">
                  {isWaitingAnalyst
                    ? `Agent pausado${
                        conversation.slaDeadlineLabel
                          ? ` · ${conversation.slaDeadlineLabel}`
                          : ""
                      }`
                    : conversation.mode === "with_agent"
                      ? "Você pode assumir a conversa a qualquer momento"
                      : "Assuma o atendimento se precisar reabrir a conversa"}
                </p>
              </div>

              {isWaitingAnalyst && (
                <button
                  type="button"
                  disabled={isSubmittingAction}
                  onClick={() => onReturnToAgent(conversation.id)}
                  className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.75 rounded-lg border border-ink/12 bg-paper pr-3.5 pl-3 text-[13.5px] font-medium text-ink-2 shadow-[0_1px_2px_rgb(27_36_49/0.05)] transition-colors hover:bg-desk disabled:cursor-not-allowed disabled:opacity-55"
                >
                  {pendingAction === "return_to_agent" ? (
                    <Loader2
                      aria-hidden="true"
                      className="size-3.75 shrink-0 animate-spin"
                    />
                  ) : (
                    <Bot aria-hidden="true" className="size-3.75 shrink-0" />
                  )}
                  <span>
                    {pendingAction === "return_to_agent"
                      ? "Devolvendo…"
                      : "Devolver ao agent"}
                  </span>
                </button>
              )}

              <button
                type="button"
                disabled={isSubmittingAction}
                onClick={() => onAssumeConversation(conversation.id)}
                className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.75 rounded-lg bg-cta pr-4 pl-3.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-55"
              >
                {pendingAction === "assume" ? (
                  <Loader2
                    aria-hidden="true"
                    className="size-4 shrink-0 animate-spin"
                  />
                ) : (
                  <Headset aria-hidden="true" className="size-4 shrink-0" />
                )}
                <span>
                  {pendingAction === "assume"
                    ? "Assumindo…"
                    : "Assumir atendimento"}
                </span>
              </button>
            </div>

            <div
              aria-disabled="true"
              className="flex h-11 w-full items-center rounded-xl bg-desk px-3.5 opacity-55"
            >
              <span className="text-[14.5px] text-ink-3">
                Assuma o atendimento para responder
              </span>
            </div>
          </>
        )}
      </footer>
    </main>
  );
}
