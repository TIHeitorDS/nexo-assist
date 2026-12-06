"use client";

import type {
  AnalystConversation,
  AnalystProfile,
  ConversationFilter,
  Employee,
  ServiceTicket,
} from "@/src/types/definitions";
import AnalystChatList from "@/src/ui/analyst-chat-list";
import AnalystConversationPane from "@/src/ui/analyst-conversation-pane";
import AnalystTicketHistoryDrawer from "@/src/ui/analyst-ticket-history-drawer";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

interface AnalystConversationsWorkspaceProps {
  analyst: AnalystProfile;
  employees: readonly Employee[];
  tickets: readonly ServiceTicket[];
  initialConversations: readonly AnalystConversation[];
}

interface AnalystConversationsApiResponse {
  conversations: AnalystConversation[];
  tickets: ServiceTicket[];
}

interface AnalystActionApiResponse {
  conversation: AnalystConversation;
  tickets: ServiceTicket[];
}

export default function AnalystConversationsWorkspace({
  analyst,
  employees,
  tickets: initialTickets,
  initialConversations,
}: AnalystConversationsWorkspaceProps) {
  const router = useRouter();
  const [conversations, setConversations] =
    useState<readonly AnalystConversation[]>(initialConversations);
  const [tickets, setTickets] =
    useState<readonly ServiceTicket[]>(initialTickets);
  const [selectedConversationId, setSelectedConversationId] = useState(
    initialConversations[0]?.id ?? "",
  );
  const [activeFilter, setActiveFilter] = useState<ConversationFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isAvailable, setIsAvailable] = useState(analyst.available);
  const [isTicketDrawerOpen, setIsTicketDrawerOpen] = useState(true);
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);
  const [focusedTicketByConversation, setFocusedTicketByConversation] =
    useState<Record<string, string>>({});

  const employeesById = useMemo(
    () =>
      Object.fromEntries(employees.map((employee) => [employee.id, employee])),
    [employees],
  );

  const refreshFromServer = useCallback(async () => {
    const res = await fetch("/api/analyst/conversations", {
      cache: "no-store",
    });

    if (res.status === 401) {
      router.replace("/");
      return;
    }

    if (!res.ok) return;

    const payload = (await res.json()) as AnalystConversationsApiResponse;
    if (Array.isArray(payload.conversations)) {
      setConversations(payload.conversations);
    }
    if (Array.isArray(payload.tickets)) {
      setTickets(payload.tickets);
    }
  }, [router]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      if (document.visibilityState !== "visible" || isSubmittingAction) return;
      void refreshFromServer();
    }, 4000);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [isSubmittingAction, refreshFromServer]);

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
        conversation.handoffSummary,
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

  async function runConversationAction(
    conversationId: string,
    payload:
      | { action: "assume" }
      | { action: "return_to_agent" }
      | { action: "finish" }
      | { action: "send_message"; text: string },
  ) {
    if (isSubmittingAction) return;
    setIsSubmittingAction(true);

    try {
      const res = await fetch(
        `/api/analyst/conversations/${encodeURIComponent(conversationId)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );

      if (res.status === 401) {
        router.replace("/");
        return;
      }

      if (!res.ok) return;

      const data = (await res.json()) as AnalystActionApiResponse;
      if (data.conversation) {
        setConversations((current) =>
          current.map((item) =>
            item.id === data.conversation.id ? data.conversation : item,
          ),
        );
      }
      if (Array.isArray(data.tickets)) {
        setTickets(data.tickets);
      }
    } finally {
      setIsSubmittingAction(false);
    }
  }

  function handleAssumeConversation(conversationId: string) {
    void runConversationAction(conversationId, { action: "assume" });
  }

  function handleReturnToAgent(conversationId: string) {
    void runConversationAction(conversationId, { action: "return_to_agent" });
  }

  function handleFinishConversation(conversationId: string) {
    void runConversationAction(conversationId, { action: "finish" });
  }

  function handleSendMessage(conversationId: string, text: string) {
    void runConversationAction(conversationId, {
      action: "send_message",
      text,
    });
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
        isSubmittingAction={isSubmittingAction}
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
