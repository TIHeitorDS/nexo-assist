"use client";

import type {
  AnalystConversation,
  AnalystProfile,
  ConversationFilter,
  Employee,
  ServiceTicket,
} from "@/types/definitions";
import AnalystChatList from "@/ui/analyst-chat-list";
import AnalystConversationPane from "@/ui/analyst-conversation-pane";
import AnalystTicketHistoryDrawer from "@/ui/analyst-ticket-history-drawer";
import { useMemo, useState } from "react";

interface AnalystConversationsWorkspaceProps {
  analyst: AnalystProfile;
  employees: readonly Employee[];
  tickets: readonly ServiceTicket[];
  initialConversations: readonly AnalystConversation[];
}

function getCurrentTimeLabel() {
  const now = new Date();
  return now.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AnalystConversationsWorkspace({
  analyst,
  employees,
  tickets,
  initialConversations,
}: AnalystConversationsWorkspaceProps) {
  const [conversations, setConversations] =
    useState<readonly AnalystConversation[]>(initialConversations);
  const [selectedConversationId, setSelectedConversationId] = useState(
    initialConversations[0]?.id ?? "",
  );
  const [activeFilter, setActiveFilter] = useState<ConversationFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isAvailable, setIsAvailable] = useState(analyst.available);
  const [isTicketDrawerOpen, setIsTicketDrawerOpen] = useState(true);
  const [focusedTicketByConversation, setFocusedTicketByConversation] =
    useState<Record<string, string>>({});

  const employeesById = useMemo(
    () =>
      Object.fromEntries(employees.map((employee) => [employee.id, employee])),
    [employees],
  );

  const filterCounts = useMemo(
    () => ({
      needsAnalyst: conversations.filter(
        (item) => item.mode === "waiting_analyst",
      ).length,
      withAgent: conversations.filter((item) => item.mode === "with_agent")
        .length,
      mine: conversations.filter((item) => item.mode === "assumed_by_analyst")
        .length,
    }),
    [conversations],
  );

  const filteredConversations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return conversations.filter((conversation) => {
      if (
        activeFilter === "needs_analyst" &&
        conversation.mode !== "waiting_analyst"
      ) {
        return false;
      }

      if (activeFilter === "with_agent" && conversation.mode !== "with_agent") {
        return false;
      }

      if (
        activeFilter === "mine" &&
        conversation.mode !== "assumed_by_analyst"
      ) {
        return false;
      }

      if (!query) return true;

      const employee = employeesById[conversation.employeeId];
      const employeeTickets = tickets.filter(
        (ticket) => ticket.employeeId === conversation.employeeId,
      );

      const searchableText = [
        employee?.name,
        employee?.department,
        conversation.ticketCode,
        conversation.lastMessagePreview,
        conversation.tagLabel,
        ...employeeTickets.map((ticket) => `${ticket.code} ${ticket.title}`),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return searchableText.includes(query);
    });
  }, [activeFilter, conversations, employeesById, searchQuery, tickets]);

  const activeConversation =
    conversations.find((item) => item.id === selectedConversationId) ??
    filteredConversations[0] ??
    conversations[0];

  const activeEmployee = activeConversation
    ? employeesById[activeConversation.employeeId]
    : undefined;

  const activeEmployeeTickets = useMemo(
    () =>
      activeEmployee
        ? tickets.filter((ticket) => ticket.employeeId === activeEmployee.id)
        : [],
    [activeEmployee, tickets],
  );

  function handleSelectConversation(conversationId: string) {
    setSelectedConversationId(conversationId);
    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === conversationId && conversation.unreadCount > 0
          ? { ...conversation, unreadCount: 0 }
          : conversation,
      ),
    );
  }

  function handleAssumeConversation(conversationId: string) {
    const time = getCurrentTimeLabel();

    setConversations((current) =>
      current.map((conversation) => {
        if (conversation.id !== conversationId) return conversation;

        return {
          ...conversation,
          mode: "assumed_by_analyst",
          unreadCount: 0,
          tagDotTone: "success",
          tagLabel: `Em atendimento · ${analyst.name}`,
          messages: [
            ...conversation.messages,
            {
              id: `${conversation.id}-assumed-${Date.now()}`,
              role: "system",
              text: `${analyst.name} assumiu o atendimento · ${time}`,
            },
          ],
        };
      }),
    );
  }

  function handleReturnToAgent(conversationId: string) {
    const time = getCurrentTimeLabel();

    setConversations((current) =>
      current.map((conversation) => {
        if (conversation.id !== conversationId) return conversation;

        return {
          ...conversation,
          mode: "with_agent",
          unreadCount: 0,
          tagDotTone: "success",
          tagLabel: "Agent atendendo",
          messages: [
            ...conversation.messages,
            {
              id: `${conversation.id}-returned-${Date.now()}`,
              role: "system",
              text: `Conversa devolvida ao Nexo Assist · ${time}`,
            },
          ],
        };
      }),
    );
  }

  function handleFinishConversation(conversationId: string) {
    const time = getCurrentTimeLabel();

    setConversations((current) =>
      current.map((conversation) => {
        if (conversation.id !== conversationId) return conversation;

        return {
          ...conversation,
          mode: "resolved_by_agent",
          unreadCount: 0,
          tagDotTone: "neutral",
          tagLabel: "Atendimento encerrado",
          messages: [
            ...conversation.messages,
            {
              id: `${conversation.id}-finished-${Date.now()}`,
              role: "system",
              text: `Atendimento encerrado por ${analyst.name} · ${time}`,
            },
          ],
        };
      }),
    );
  }

  function handleSendMessage(conversationId: string, text: string) {
    const time = getCurrentTimeLabel();

    setConversations((current) =>
      current.map((conversation) => {
        if (conversation.id !== conversationId) return conversation;

        return {
          ...conversation,
          lastMessagePreview: `Você: ${text}`,
          lastMessageTime: time,
          showDoubleCheck: true,
          doubleCheckTone: "primary",
          isTyping: false,
          messages: [
            ...conversation.messages,
            {
              id: `${conversation.id}-msg-${Date.now()}`,
              role: "analyst",
              senderName: analyst.name,
              badgeLabel: "Analista",
              text,
              time,
              read: true,
            },
          ],
        };
      }),
    );
  }

  function handleSelectTicket(ticketCode: string) {
    if (!activeConversation) return;

    setFocusedTicketByConversation((current) => ({
      ...current,
      [activeConversation.id]: ticketCode,
    }));
  }

  if (!activeConversation || !activeEmployee) {
    return null;
  }

  const activeTicketCode =
    focusedTicketByConversation[activeConversation.id] ??
    activeConversation.ticketCode;

  return (
    <div className="flex h-full min-w-0 flex-1">
      <AnalystChatList
        conversations={filteredConversations}
        employeesById={employeesById}
        selectedConversationId={activeConversation.id}
        onSelectConversation={handleSelectConversation}
        activeFilter={activeFilter}
        onChangeFilter={setActiveFilter}
        filterCounts={filterCounts}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        isAvailable={isAvailable}
        onToggleAvailable={() => setIsAvailable((value) => !value)}
      />

      <AnalystConversationPane
        key={activeConversation.id}
        conversation={activeConversation}
        employee={activeEmployee}
        isTicketDrawerOpen={isTicketDrawerOpen}
        onOpenTicketDrawer={() => setIsTicketDrawerOpen(true)}
        onAssumeConversation={handleAssumeConversation}
        onReturnToAgent={handleReturnToAgent}
        onFinishConversation={handleFinishConversation}
        onSendMessage={handleSendMessage}
      />

      {isTicketDrawerOpen && (
        <AnalystTicketHistoryDrawer
          employee={activeEmployee}
          tickets={activeEmployeeTickets}
          activeTicketCode={activeTicketCode}
          onSelectTicket={handleSelectTicket}
          onClose={() => setIsTicketDrawerOpen(false)}
        />
      )}
    </div>
  );
}
