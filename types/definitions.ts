import type { ComponentProps, ReactNode } from "react";

// Landing / Sign-in
export type StatusTone = "warning" | "success";
export type BubbleRole = "user" | "assistant";

export interface StatItem {
  value: string;
  label: string;
  statusTone?: StatusTone;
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
}

export interface ChatMessageThreadProps {
  messages?: readonly ChatMessage[];
}
