import type {
  CreateTicketDraftInput,
  EnrichedEmployeeTicket,
  GetEmployeeTicketsResult,
} from "@/lib/tickets-service";
import type {
  HelpCenterArticle,
  ServiceTicketCategory,
  TicketDraftData,
} from "@/types/definitions";
import type { AskUserSuspendPayload } from "@mastra/core/tools";
import type { UIMessage } from "ai";

export type TicketDisplayMode = "none" | "detail" | "selector";

export interface EmployeeTicketsToolOutput extends GetEmployeeTicketsResult {
  display?: TicketDisplayMode;
}

export interface CreateTicketToolOutput {
  outcome: "created" | "edit_requested" | "cancelled";
  message: string;
  ticket: EnrichedEmployeeTicket | null;
  draft: TicketDraftData;
  editNotes: string | null;
}

export interface CreateTicketSuspendPayload {
  draft: TicketDraftData;
  message: string;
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
  suspendPayload?: CreateTicketSuspendPayload | AskUserSuspendPayload;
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
  askUserTool: {
    input: AskUserSuspendPayload;
    output: AskUserToolOutput;
  };
};

export type NexoUIMessage = UIMessage<unknown, NexoUIDataParts, NexoUITools>;
export type NexoUIMessagePart = NexoUIMessage["parts"][number];
