"use client";

import type {
  AnalystConversation,
  AnalystTypingMap,
  ConversationFilter,
  ConversationTagTone,
  Employee,
} from "@/src/types/definitions";
import { Search } from "lucide-react";
import { useMemo } from "react";
import { Streamdown } from "streamdown";

const TAG_DOT_CLASSES: Record<ConversationTagTone, string> = {
  danger: "bg-danger",
  warning: "bg-warning",
  success: "bg-success",
  neutral: "bg-ink/33",
};

const TAG_TEXT_CLASSES: Record<ConversationTagTone, string> = {
  danger: "text-danger-text",
  warning: "text-warning-text",
  success: "text-ink-3",
  neutral: "text-ink-3",
};

interface FilterOption {
  id: ConversationFilter;
  label: string;
  count?: number;
}

interface AnalystChatListProps {
  conversations: readonly AnalystConversation[];
  employeesById: Record<string, Employee>;
  typingByConversation?: AnalystTypingMap;
  selectedConversationId: string;
  onSelectConversation: (conversationId: string) => void;
  activeFilter: ConversationFilter;
  onChangeFilter: (filter: ConversationFilter) => void;
  filterCounts: {
    needsAnalyst: number;
    withAgent: number;
    mine: number;
  };
  searchQuery: string;
  onSearchQueryChange: (value: string) => void;
  isAvailable: boolean;
  onToggleAvailable: () => void;
}

export default function AnalystChatList({
  conversations,
  employeesById,
  typingByConversation,
  selectedConversationId,
  onSelectConversation,
  activeFilter,
  onChangeFilter,
  filterCounts,
  searchQuery,
  onSearchQueryChange,
  isAvailable,
  onToggleAvailable,
}: AnalystChatListProps) {
  const filters: readonly FilterOption[] = [
    { id: "all", label: "Todas" },
    {
      id: "needs_analyst",
      label: "Para você",
      count: filterCounts.needsAnalyst,
    },
    { id: "with_agent", label: "Com o agent", count: filterCounts.withAgent },
    { id: "mine", label: "Minhas", count: filterCounts.mine },
  ];

  const sortedConversations = useMemo(
    () =>
      [...conversations].sort((a, b) => {
        const conversationA = Date.parse(a.updatedAt);
        const conversationB = Date.parse(b.updatedAt);

        return conversationB - conversationA;
      }),
    [conversations],
  );

  return (
    <section
      aria-label="Lista de conversas"
      className="flex h-full w-95 shrink-0 flex-col border-r border-rule bg-paper"
    >
      <header className="flex shrink-0 flex-col gap-3 px-4 pt-4 pb-2.5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-[20px] leading-tight font-bold tracking-[-0.3px] text-ink">
            Conversas
          </h1>

          <button
            type="button"
            onClick={onToggleAvailable}
            aria-pressed={isAvailable}
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1.25 text-[12.5px] font-semibold transition-colors ${
              isAvailable
                ? "bg-success-soft text-success-text hover:bg-success/14"
                : "bg-warning-soft text-warning-text hover:bg-warning/16"
            }`}
          >
            <span
              aria-hidden="true"
              className={`size-1.75 shrink-0 rounded-full ${
                isAvailable ? "bg-success" : "bg-warning"
              }`}
            />
            <span>{isAvailable ? "Disponível" : "Ausente"}</span>
          </button>
        </div>

        <label className="flex h-9 w-full items-center gap-2.5 rounded-full bg-desk px-3 transition-shadow focus-within:ring-1 focus-within:ring-cta">
          <Search
            aria-hidden="true"
            className="size-3.75 shrink-0 text-ink-3"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchQueryChange(event.target.value)}
            placeholder="Pesquisar conversa ou chamado"
            aria-label="Pesquisar conversa ou chamado"
            className="h-full min-w-0 flex-1 bg-transparent text-[13.5px] text-ink placeholder:text-ink-3 outline-none"
          />
        </label>

        <div
          role="tablist"
          aria-label="Filtrar conversas"
          className="flex items-center gap-1"
        >
          {filters.map(({ id, label, count }) => {
            const isActive = activeFilter === id;

            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onChangeFilter(id)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.25 py-1.5 text-[12.5px] leading-none transition-colors ${
                  isActive
                    ? "bg-primary-soft text-primary-text"
                    : "bg-desk text-ink-2 hover:bg-rule/60"
                }`}
              >
                <span className="font-medium">{label}</span>
                {typeof count === "number" && (
                  <span
                    className={`font-semibold ${
                      isActive ? "text-primary-text" : "text-ink-3"
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-2">
        {sortedConversations.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <p className="text-[14.5px] font-medium text-ink">
              Nenhuma conversa encontrada
            </p>
            <p className="mt-1 text-[13px] text-ink-3">
              Ajuste o filtro ou tente buscar por outro nome ou código de
              chamado.
            </p>
          </div>
        ) : (
          sortedConversations.map((conversation, index) => {
            const employee = employeesById[conversation.employeeId];
            if (!employee) return null;

            const isSelected = conversation.id === selectedConversationId;
            const hasUnread = conversation.unreadCount > 0;
            const isEmployeeTyping = Boolean(
              typingByConversation?.[conversation.id]?.isTyping,
            );
            const showDivider = !isSelected && index < conversations.length - 1;

            return (
              <button
                key={conversation.id}
                type="button"
                onClick={() => onSelectConversation(conversation.id)}
                aria-current={isSelected ? "true" : undefined}
                className={`flex w-full cursor-pointer items-center gap-3 rounded-xl p-2.5 text-left transition-colors ${
                  isSelected ? "bg-desk" : "bg-transparent hover:bg-desk/60"
                }`}
              >
                <div
                  style={{
                    backgroundColor: employee.avatarBg,
                    color: employee.avatarText,
                  }}
                  className="relative flex size-11.5 shrink-0 items-center justify-center rounded-full text-[15.5px] font-semibold"
                >
                  <span>{employee.initials}</span>
                  {(employee.online || isEmployeeTyping) && (
                    <span
                      aria-hidden="true"
                      className={`absolute right-0 bottom-0 size-2.75 rounded-full bg-success ring-2 ${
                        isSelected ? "ring-desk" : "ring-paper"
                      }`}
                    />
                  )}
                </div>

                <div
                  className={`flex min-w-0 flex-1 flex-col gap-0.75 pb-2.5 ${
                    showDivider ? "border-b border-rule" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`min-w-0 flex-1 truncate text-[15.5px] text-ink ${
                        hasUnread || isSelected
                          ? "font-semibold"
                          : "font-medium"
                      }`}
                    >
                      {employee.name}
                    </span>
                    <span
                      className={`shrink-0 text-[12.5px] ${
                        hasUnread
                          ? "font-semibold text-cta"
                          : "font-normal text-ink-3"
                      }`}
                    >
                      {conversation.lastMessageTime}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isEmployeeTyping ? (
                      <span className="min-w-0 flex-1 truncate text-[13.5px] italic text-success-text">
                        digitando…
                      </span>
                    ) : (
                      <Streamdown className="min-w-0 flex-1 truncate text-[13.5px] text-ink-3">
                        {conversation.lastMessagePreview}
                      </Streamdown>
                    )}

                    {hasUnread && (
                      <span
                        aria-label={`${conversation.unreadCount} não lidas`}
                        className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-cta px-1.5 text-[11.5px] leading-none font-bold text-white"
                      >
                        {conversation.unreadCount}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.25">
                    <span
                      aria-hidden="true"
                      className={`size-1.5 shrink-0 rounded-full ${TAG_DOT_CLASSES[conversation.tagDotTone]}`}
                    />
                    <span
                      className={`truncate text-[11.5px] font-medium ${TAG_TEXT_CLASSES[conversation.tagDotTone]}`}
                    >
                      {conversation.tagLabel}
                    </span>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
