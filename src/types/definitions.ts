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
export type TicketDraftState =
  | "pending"
  | "answered"
  | "confirmed"
  | "edited"
  | "cancelled";
export type TicketDraftDecision = "confirm" | "edit" | "cancel";

export interface TicketCardField {
  label: string;
  value: string;
  dotTone?: TicketTone;
  valueTone?: "default" | "warning";
  note?: string;
}

export interface TicketDraftData extends ServiceTicketOpening {
  draftCode: string;
  affectedLabel?: string;
  slaNote?: string;
}

export interface TicketUpdateDraftData {
  ticketCode: `${ServiceTicketType}-${number}`;
  type: ServiceTicketType;
  typeLabel: string;
  title: string;
  category: ServiceTicketCategory;
  isReopen: boolean;
  currentStatusLabel: string;
  nextStatusLabel: string;
  additionalInfo: string;
  currentPriority: ServiceTicketPriority;
  priority: ServiceTicketPriority;
  priorityChanged: boolean;
  priorityLabel: string;
  priorityReason: string | null;
  currentAffected: ServiceTicketAffectedScope;
  affected: ServiceTicketAffectedScope;
  affectedLabel: string;
  affectedChanged: boolean;
  slaLabel: string;
  slaNote: string;
  slaBusinessHoursOnly: boolean;
}

export interface TicketDraftActionsProps {
  disabled?: boolean;
  shortcutEnabled?: boolean;
  onConfirm?: () => void;
  onEdit?: (editNotes?: string) => void;
  onCancel?: () => void;
}

export type TicketCardProps =
  | {
      ticket: EnrichedEmployeeTicket;
      draft?: never;
      updateDraft?: never;
    }
  | {
      ticket?: never;
      draft: TicketDraftData;
      updateDraft?: never;
      draftState?: TicketDraftState;
      disabled?: boolean;
      shortcutEnabled?: boolean;
      onConfirm?: () => void;
      onEdit?: (editNotes?: string) => void;
      onCancel?: () => void;
    }
  | {
      ticket?: never;
      draft?: never;
      updateDraft: TicketUpdateDraftData;
      draftState?: TicketDraftState;
      disabled?: boolean;
      shortcutEnabled?: boolean;
      onConfirm?: () => void;
      onEdit?: (editNotes?: string) => void;
      onCancel?: () => void;
    };

export interface TicketSelectorItem {
  code: string;
  title: string;
  statusLabel: string;
  statusTone: TicketTone;
  date: string;
  selected?: boolean;
}

export interface TicketSelectorCardProps {
  items: readonly TicketSelectorItem[];
  selectedCode?: string;
  disabled?: boolean;
  onSelect?: (code: string) => void;
}

// Chat
export interface ChatComposerProps {
  messageCount?: number;
  maxMessages?: number;
  disabled?: boolean;
  placeholder?: string;
  onSend?: (text: string) => void;
  onDraftChange?: (value: string) => void;
  onBlur?: () => void;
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

// Service Desk Tickets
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
  assignedAnalystId?: string;
  assignedAnalystName?: string;
  assignedTeam?: string;
  updates: readonly ServiceTicketUpdate[];
}

export type EnrichedEmployeeTicket = Omit<
  ServiceTicket,
  | "employeeId"
  | "resolvedAt"
  | "slaDueLabel"
  | "resolvedAtLabel"
  | "assignedAnalystId"
  | "assignedAnalystName"
  | "assignedTeam"
  | "updates"
> & {
  typeLabel: string;
  isOpen: boolean;
  resolvedAt: string | null;
  resolvedAtLabel: string | null;
  slaLabel: string;
  slaDueLabel: string | null;
  slaBusinessHoursOnly: boolean;
  canReopen: boolean;
  daysSinceResolved: number | null;
  assignedAnalystId: string | null;
  assignedAnalystName: string | null;
  assignedTeam: string | null;
  updates: ServiceTicketUpdate[];
};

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

// Agent Decision Visibility
export type AgentDecisionIntent =
  | "help_center_answer"
  | "check_ticket_status"
  | "open_ticket_draft"
  | "confirm_ticket_open"
  | "update_ticket_draft"
  | "reopen_ticket_draft"
  | "collect_information"
  | "transfer_to_analyst"
  | "redirect_out_of_scope"
  | "general_assistance";

export type AgentConfidenceLevel = "high" | "medium" | "low";

export interface AgentDecisionRecord {
  intent: AgentDecisionIntent;
  intentLabel: string;
  understood: string;
  actionTaken: string;
  confidence: number;
  confidencePercent: number;
  confidenceLevel: AgentConfidenceLevel;
  rationale: string;
  rulesApplied: readonly string[];
  recordedAt: string;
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

export interface AssignedAnalystSummary {
  id: string;
  name: string;
  email: string;
  initials: string;
  team: string;
}

export interface TransferHandoffData {
  reason: HandoffReason;
  reasonLabel: string;
  summary: string;
  agentConfidence: number | null;
  ticketCode: `${ServiceTicketType}-${number}` | null;
  analyst: AssignedAnalystSummary;
  expectedResponseLabel: string;
  slaDeadlineLabel: string;
  transferredAt: string;
  transferredAtLabel: string;
}

export interface ConversationHandoffState {
  employeeId: string;
  threadId: string;
  mode: ConversationMode;
  ticketCode: `${ServiceTicketType}-${number}` | null;
  assignedAnalystId: string | null;
  assignedAnalystName: string | null;
  assignedTeam: string | null;
  handoffReason: HandoffReason | null;
  handoffSummary: string | null;
  agentConfidence: number | null;
  slaDeadlineLabel: string | null;
  expectedResponseLabel: string | null;
  handoffAt: string | null;
  assumedAt: string | null;
  unreadCount: number;
  updatedAt: string;
}

export type HistoricalConversationMessage =
  | {
      id: string;
      role: "client";
      text: string;
      createdAt: string;
    }
  | {
      id: string;
      role: "agent";
      senderName: string;
      badgeLabel: string;
      text: string;
      createdAt: string;
      decision?: AgentDecisionRecord;
    }
  | {
      id: string;
      role: "analyst";
      senderId: string;
      senderName: string;
      badgeLabel: string;
      text: string;
      createdAt: string;
    }
  | {
      id: string;
      role: "system";
      text: string;
      createdAt: string;
    };

export interface HistoricalConversation {
  id: string;
  employeeId: string;
  ticketCode?: `${ServiceTicketType}-${number}`;
  mode: ConversationMode;
  assignedAnalystId?: string;
  handoffReason?: HandoffReason;
  handoffSummary?: string;
  agentConfidence?: number;
  slaDeadlineLabel?: string;
  expectedResponseLabel?: string;
  handoffAt?: string;
  assumedAt?: string;
  createdAt: string;
  updatedAt: string;
  unreadCount: number;
  messages: readonly HistoricalConversationMessage[];
}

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
      decision?: AgentDecisionRecord;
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
  assignedAnalystId?: string;
  assignedAnalystName?: string;
  assignedTeam?: string;
  lastMessagePreview: string;
  lastMessageTime: string;
  unreadCount: number;
  tagDotTone: ConversationTagTone;
  tagLabel: string;
  slaDeadlineLabel?: string;
  expectedResponseLabel?: string;
  handoffReason?: HandoffReason;
  handoffSummary?: string;
  agentConfidence?: number;
  handoffAt?: string;
  updatedAt: string;
  dayLabel: string;
  messages: readonly AnalystChatMessage[];
}

export interface ConversationTypingState {
  conversationId: string;
  employeeId: string;
  isTyping: boolean;
  updatedAt: string;
}

export type AnalystTypingMap = Record<string, ConversationTypingState>;
