import type { ComponentProps, ReactNode } from "react";

// Landing / Sign-in
export type StatusTone = "warning" | "success";
export type BubbleRole = "user" | "assistant";

export interface StatItem {
  value: string;
  label: string;
  statusTone?: StatusTone;
}

export type AuthSession =
  | {
      role: "employee";
      employee: Employee;
    }
  | {
      role: "analyst";
      analyst: AnalystProfile;
    };

export interface SignInState {
  error?: string;
  email?: string;
}

export interface ProfileAccountCardProps {
  employee: Employee;
}

export interface ProfilePasswordCardProps {
  employee: Employee;
}

// Reusable UI components
export interface CheckboxProps extends Omit<ComponentProps<"input">, "type"> {
  label?: string;
}

export interface InputFieldProps extends ComponentProps<"input"> {
  label: string;
  id: string;
  icon?: ReactNode;
  onForgotPassword?: () => void;
}

export interface NexoMarkProps {
  className?: string;
}

// Employee layout
export interface EmployeeTopBarProps {
  currentLabel: string;
  statusSlot?: ReactNode;
}

// Tickets
export type TicketTone = "warning" | "primary" | "success" | "neutral";
export type TicketStatusTone = "warning" | "primary" | "success";

export interface TicketCardField {
  label: string;
  value: string;
  dotTone?: TicketTone;
  valueTone?: "default" | "warning";
  note?: string;
}

export interface TicketCardProps {
  kind: string;
  code: string;
  statusLabel: string;
  statusTone?: TicketTone;
  title: string;
  description: string;
  fields: readonly TicketCardField[];
  showConfirmationActions?: boolean;
}

export interface TicketSelectorItem {
  code: string;
  title: string;
  statusLabel: string;
  statusTone: TicketStatusTone;
  date: string;
  selected?: boolean;
}

export interface TicketSelectorCardProps {
  items: readonly TicketSelectorItem[];
}

// Chat
export interface AgentOption {
  label: string;
  selected?: boolean;
}

export type AgentBlock =
  | {
      type: "bubble";
      text: string;
      question?: string;
      options?: readonly AgentOption[];
    }
  | {
      type: "ticket-card";
      card: TicketCardProps;
    }
  | {
      type: "ticket-selector";
      items: readonly TicketSelectorItem[];
    };

export type ChatMessage =
  | {
      id: string;
      role: "user";
      text: string;
    }
  | {
      id: string;
      role: "assistant";
      steps: readonly string[];
      blocks: readonly AgentBlock[];
    };

export interface ChatComposerProps {
  messageCount?: number;
  maxMessages?: number;
  disabled?: boolean;
  placeholder?: string;
  onSend?: (text: string) => void;
}

export interface ChatMessageThreadProps {
  messages?: readonly ChatMessage[];
}

// Employees & Analyst
export interface Employee {
  id: string;
  name: string;
  firstName: string;
  email: string;
  initials: string;
  department: string;
  role: string;
  os: "Windows 11" | "Windows 10" | "macOS";
  online: boolean;
  avatarBg: string;
  avatarText: string;
  pronounArticle: "da" | "do";
}

export interface AnalystProfile {
  id: string;
  name: string;
  email: string;
  initials: string;
  team: string;
  available: boolean;
}

// Service Desk Tickets (Anexo A)
export type ServiceTicketType = "INC" | "REQ";

export type ServiceTicketCategory =
  | "Acesso"
  | "Rede e VPN"
  | "Hardware"
  | "Software"
  | "E-mail"
  | "Outros";

export type ServiceTicketStatus =
  | "waiting_analyst"
  | "in_progress"
  | "approved"
  | "resolved";

export type ServiceTicketPriority = "critical" | "high" | "medium" | "low";

export type ServiceTicketAffectedScope =
  | "self"
  | "team"
  | "company"
  | "unknown";

export interface ServiceTicketOpening {
  title: string;
  description: string;
  type: ServiceTicketType;
  category: ServiceTicketCategory;
  priority: ServiceTicketPriority;
  affected: ServiceTicketAffectedScope;
}

export interface ServiceTicketUpdate {
  id: string;
  author: "employee" | "agent" | "analyst" | "system";
  message: string;
  createdAt: string;
}

export interface ServiceTicket extends ServiceTicketOpening {
  code: `${ServiceTicketType}-${number}`;
  employeeId: string;
  priorityLabel: string;
  affectedLabel: string;
  status: ServiceTicketStatus;
  statusLabel: string;
  statusTone: TicketTone;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  openedAt: string;
  updatedAtLabel: string;
  slaDueLabel?: string;
  isOverdue: boolean;
  resolvedAtLabel?: string;
  lastEvent: string;
  lastEventTime: string;
  updates: readonly ServiceTicketUpdate[];
}

export interface ServiceDeskSlaRule {
  priority: ServiceTicketPriority;
  label: string;
  whenToUse: string;
  slaLabel: string;
  slaHours: number;
  businessHoursOnly: boolean;
}

// Help Center
export interface HelpCenterArticle {
  id: string;
  slug: string;
  title: string;
  category: ServiceTicketCategory;
  content: string;
  tags: readonly string[];
  updatedAt: string;
}

// Analyst Conversations
export type ConversationFilter =
  | "all"
  | "needs_analyst"
  | "with_agent"
  | "mine";

export type ConversationMode =
  | "waiting_analyst"
  | "with_agent"
  | "assumed_by_analyst"
  | "resolved_by_agent";

export type ConversationTagTone = "danger" | "warning" | "success" | "neutral";

export type HandoffReason =
  | "employee_requested"
  | "critical_incident"
  | "overdue_ticket"
  | "low_confidence";

export type AnalystChatMessage =
  | {
      id: string;
      role: "client";
      text: string;
      time: string;
      grouped?: boolean;
    }
  | {
      id: string;
      role: "agent";
      senderName: string;
      badgeLabel: string;
      text: string;
      time: string;
      read?: boolean;
    }
  | {
      id: string;
      role: "analyst";
      senderName: string;
      badgeLabel: string;
      text: string;
      time: string;
      read?: boolean;
    }
  | {
      id: string;
      role: "system";
      text: string;
    };

export interface AnalystConversation {
  id: string;
  employeeId: string;
  ticketCode?: `${ServiceTicketType}-${number}`;
  mode: ConversationMode;
  lastMessagePreview: string;
  lastMessageTime: string;
  unreadCount: number;
  isTyping?: boolean;
  showDoubleCheck?: boolean;
  doubleCheckTone?: "primary" | "muted";
  tagDotTone: ConversationTagTone;
  tagLabel: string;
  slaDeadlineLabel?: string;
  handoffReason?: HandoffReason;
  handoffSummary?: string;
  agentConfidence?: number;
  dayLabel: string;
  messages: readonly AnalystChatMessage[];
}
