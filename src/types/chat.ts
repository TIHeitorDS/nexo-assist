import type { LegacyResilienceMetadata } from "@/src/lib/legacy-ticket-gateway";
import type {
  CreateTicketDraftInput,
  EnrichedEmployeeTicket,
  GetEmployeeTicketsResult,
  TransferTicketInput,
  UpdateTicketDraftInput,
} from "@/src/lib/tickets-service";
import type {
  AgentDecisionIntent,
  AgentDecisionRecord,
  ConversationMode,
  HelpCenterArticle,
  ServiceTicketCategory,
  TicketDraftData,
  TicketUpdateDraftData,
  TransferHandoffData,
} from "@/src/types/definitions";
import type { AskUserSuspendPayload } from "@mastra/core/tools";
import type { UIMessage } from "ai";

export type TicketDisplayMode = "none" | "detail" | "selector";

export interface EmployeeTicketsToolOutput extends GetEmployeeTicketsResult {
  display?: TicketDisplayMode;
  serviceUnavailable?: boolean;
  errorMessage?: string | null;
  resilience?: LegacyResilienceMetadata;
}

export interface CreateTicketToolOutput {
  outcome: "created" | "edit_requested" | "cancelled" | "service_unavailable";
  message: string;
  ticket: EnrichedEmployeeTicket | null;
  draft: TicketDraftData;
  editNotes: string | null;
  serviceUnavailable?: boolean;
  resilience?: LegacyResilienceMetadata;
}

export interface CreateTicketSuspendPayload {
  draft: TicketDraftData;
  message: string;
}

export interface UpdateTicketToolOutput {
  outcome:
    | "updated"
    | "reopened"
    | "edit_requested"
    | "cancelled"
    | "not_found"
    | "reopen_window_expired"
    | "requires_reopen"
    | "service_unavailable";
  message: string;
  ticket: EnrichedEmployeeTicket | null;
  updateDraft: TicketUpdateDraftData | null;
  editNotes: string | null;
  serviceUnavailable?: boolean;
  resilience?: LegacyResilienceMetadata;
}

export interface UpdateTicketSuspendPayload {
  updateDraft: TicketUpdateDraftData;
  message: string;
}

export interface TransferToAnalystToolOutput {
  outcome: "transferred" | "already_waiting_analyst" | "not_found";
  conversationMode: ConversationMode;
  message: string;
  handoff: TransferHandoffData | null;
  ticket: EnrichedEmployeeTicket | null;
  serviceUnavailable?: boolean;
  resilience?: LegacyResilienceMetadata;
}

export interface NexoMessageMetadata {
  senderRole?: "agent" | "analyst" | "system";
  senderId?: string;
  senderName?: string;
  senderTeam?: string;
  badgeLabel?: string;
}

export type AskUserToolOutput =
  | string
  | {
      content: string;
      isError?: boolean;
    };

export interface SuspendedToolCallData {
  runId?: string;
  toolCallId?: string;
  toolName?: string;
  suspendPayload?:
    | CreateTicketSuspendPayload
    | UpdateTicketSuspendPayload
    | AskUserSuspendPayload;
  resumed?: boolean;
}

export type NexoUIDataParts = {
  "tool-call-suspended": SuspendedToolCallData;
};

export type NexoUITools = {
  getHelperTool: {
    input: { category?: ServiceTicketCategory };
    output: {
      appliedCategory: ServiceTicketCategory | null;
      totalArticles: number;
      articles: HelpCenterArticle[];
    };
  };
  getEmployeeTicketsTool: {
    input: {
      ticketCode?: string;
      statusScope?: "open" | "resolved" | "all";
      category?: ServiceTicketCategory;
      purpose?: "background_check" | "show_to_user";
    };
    output: EmployeeTicketsToolOutput;
  };
  createTicketTool: {
    input: CreateTicketDraftInput;
    output: CreateTicketToolOutput;
  };
  updateTicketTool: {
    input: UpdateTicketDraftInput;
    output: UpdateTicketToolOutput;
  };
  transferToAnalystTool: {
    input: TransferTicketInput;
    output: TransferToAnalystToolOutput;
  };
  askUserTool: {
    input: AskUserSuspendPayload;
    output: AskUserToolOutput;
  };
  recordDecisionTool: {
    input: {
      intent: AgentDecisionIntent;
      understood: string;
      actionTaken: string;
      confidence: number;
      rationale: string;
      rulesApplied?: string[];
    };
    output: AgentDecisionRecord;
  };
};

export type NexoUIMessage = UIMessage<
  NexoMessageMetadata,
  NexoUIDataParts,
  NexoUITools
>;
export type NexoUIMessagePart = NexoUIMessage["parts"][number];
