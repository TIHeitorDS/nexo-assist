import type {
  EnrichedEmployeeTicket,
  GetEmployeeTicketsResult,
} from "@/lib/tickets-service";
import type {
  TicketDraftData,
  TicketDraftState,
  TicketSelectorItem,
} from "@/types/definitions";
import type { AskUserSuspendPayload } from "@mastra/core/tools";
import type { ToolUIPart, UIMessage } from "ai";

export interface EmployeeTicketsToolInput {
  ticketCode?: string;
  statusScope?: "open" | "resolved" | "all";
  category?: string;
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

export interface SuspendedToolPartData {
  runId?: string;
  toolCallId?: string;
  toolName?: string;
  suspendPayload?: unknown;
  resumed?: boolean;
}

export interface AssistantTicketDraftDisplay {
  draft: TicketDraftData;
  state: TicketDraftState;
  runId?: string;
  toolCallId: string;
}

export interface AssistantTicketDisplay {
  detailTicket: EnrichedEmployeeTicket | null;
  draftTicket: AssistantTicketDraftDisplay | null;
  selectorTickets: readonly EnrichedEmployeeTicket[] | null;
  pairedTicketAskUserPart: ToolUIPart | undefined;
  pairedTicketAskUserInput: AskUserSuspendPayload | undefined;
  selectedTicketCode: string | undefined;
  hasAssistantBubble: boolean;
}

export function isNamedToolPart(
  part: UIMessage["parts"][number],
  toolType: `tool-${string}`,
): part is ToolUIPart {
  return part.type === toolType;
}

/**
 * Valida em tempo de execução se um valor desconhecido corresponde ao retorno
 * estruturado da tool `getEmployeeTicketsTool`.
 * @param value - Payload bruto (`output`) recebido de uma parte de tool da mensagem.
 */
export function isEmployeeTicketsResult(
  value: unknown,
): value is GetEmployeeTicketsResult {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<GetEmployeeTicketsResult>;
  return (
    Array.isArray(candidate.tickets) &&
    typeof candidate.filters === "object" &&
    candidate.filters !== null
  );
}

function isTicketDraftData(value: unknown): value is TicketDraftData {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<TicketDraftData>;
  return (
    typeof candidate.draftCode === "string" &&
    typeof candidate.title === "string" &&
    typeof candidate.description === "string" &&
    typeof candidate.type === "string" &&
    typeof candidate.category === "string" &&
    typeof candidate.priority === "string" &&
    typeof candidate.affected === "string"
  );
}

/**
 * Valida em tempo de execução se um valor desconhecido corresponde ao retorno
 * estruturado da tool `createTicketTool`.
 */
export function isCreateTicketResult(
  value: unknown,
): value is CreateTicketToolOutput {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<CreateTicketToolOutput>;
  return (
    (candidate.outcome === "created" ||
      candidate.outcome === "edit_requested" ||
      candidate.outcome === "cancelled") &&
    typeof candidate.message === "string" &&
    isTicketDraftData(candidate.draft)
  );
}

/**
 * Valida em tempo de execução se o `suspendPayload` pertence à tool `createTicketTool`.
 */
export function isCreateTicketSuspendPayload(
  value: unknown,
): value is CreateTicketSuspendPayload {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<CreateTicketSuspendPayload>;
  return (
    typeof candidate.message === "string" && isTicketDraftData(candidate.draft)
  );
}

export function extractTicketCodeFromText(text: string): string | null {
  const match = text.match(/\b(INC|REQ)-\d+\b/i);
  return match ? match[0].toUpperCase() : null;
}

export function normalizeTicketCode(code?: string): string | null {
  const trimmed = code?.trim();
  return trimmed ? trimmed.toUpperCase() : null;
}

/**
 * Localiza os metadados de uma parte `data-tool-call-suspended` na mensagem,
 * filtrando por `toolCallId` quando informado (útil quando há múltiplas tools).
 */
export function findSuspendedToolPart(
  message: UIMessage,
  toolCallId?: string,
): SuspendedToolPartData | undefined {
  const suspendedParts = message.parts
    .filter((part) => part.type === "data-tool-call-suspended")
    .map(
      (part) =>
        (part as { data?: SuspendedToolPartData } | undefined)?.data,
    )
    .filter((data): data is SuspendedToolPartData => Boolean(data));

  if (toolCallId) {
    const matching = suspendedParts.filter(
      (data) => data.toolCallId === toolCallId,
    );
    return matching.at(-1);
  }

  return suspendedParts.find((data) => !data.resumed) ?? suspendedParts.at(-1);
}

/**
 * Extrai o `runId` da parte `data-tool-call-suspended` de uma mensagem do assistente,
 * usado para retomar execuções suspensas (como `askUserTool` e `createTicketTool`).
 * @param message - Mensagem do chat (`UIMessage`) inspecionada.
 * @param toolCallId - ID opcional da chamada de tool para desambiguação.
 */
export function extractSuspendedRunId(
  message: UIMessage,
  toolCallId?: string,
): string | undefined {
  return findSuspendedToolPart(message, toolCallId)?.runId;
}

/**
 * Mapeia uma lista de chamados enriquecidos para os itens exibidos no
 * componente `TicketSelectorCard` (código, título, status e data resumida).
 * @param tickets - Lista de chamados retornada por `getEmployeeTicketsTool`.
 */
export function toTicketSelectorItems(
  tickets: readonly EnrichedEmployeeTicket[],
): TicketSelectorItem[] {
  return tickets.map((ticket) => ({
    code: ticket.code,
    title: ticket.title,
    statusLabel: ticket.statusLabel,
    statusTone: ticket.statusTone,
    date: ticket.openedAt.split(",")[0] ?? ticket.openedAt,
  }));
}

function isTicketSelectionAskUser(
  input: AskUserSuspendPayload | undefined,
  tickets: readonly EnrichedEmployeeTicket[],
): boolean {
  if (!input?.options || input.options.length === 0 || tickets.length === 0) {
    return false;
  }

  const ticketCodes = new Set(
    tickets.map((ticket) => ticket.code.toUpperCase()),
  );
  return input.options.every((option) => {
    const code = extractTicketCodeFromText(option.label);
    return code !== null && ticketCodes.has(code);
  });
}

function getNextUserSelectedCode(
  nextMessage: UIMessage | undefined,
  tickets: readonly EnrichedEmployeeTicket[],
): string | undefined {
  if (!nextMessage || nextMessage.role !== "user") return undefined;

  const ticketCodes = new Set(
    tickets.map((ticket) => ticket.code.toUpperCase()),
  );
  for (const part of nextMessage.parts) {
    if (part.type !== "text") continue;
    const code = extractTicketCodeFromText(part.text);
    if (code && ticketCodes.has(code)) {
      return code;
    }
  }

  return undefined;
}

function resolveSelectedTicketCode(
  pairedAskUserPart: ToolUIPart | undefined,
  nextMessage: UIMessage | undefined,
  tickets: readonly EnrichedEmployeeTicket[],
): string | undefined {
  if (
    pairedAskUserPart &&
    pairedAskUserPart.state === "output-available" &&
    typeof pairedAskUserPart.output === "string"
  ) {
    const selectedFromTool = extractTicketCodeFromText(
      pairedAskUserPart.output,
    );
    if (selectedFromTool) {
      return selectedFromTool;
    }
  }

  return getNextUserSelectedCode(nextMessage, tickets);
}

function resolveDetailTicket(
  result: GetEmployeeTicketsResult | undefined,
  hasHelpCenterCall: boolean,
): EnrichedEmployeeTicket | null {
  if (!result) return null;

  if (
    result.filters.ticketCode &&
    result.requestedCodeFound &&
    result.tickets.length === 1
  ) {
    return result.tickets[0] ?? null;
  }

  if (
    !hasHelpCenterCall &&
    !result.filters.ticketCode &&
    (result.filters.statusScope === "open" ||
      result.filters.statusScope === "resolved") &&
    result.tickets.length === 1
  ) {
    return result.tickets[0] ?? null;
  }

  return null;
}

function resolveSelectorTickets(
  result: GetEmployeeTicketsResult | undefined,
  detailTicket: EnrichedEmployeeTicket | null,
  hasHelpCenterCall: boolean,
  hasPairedTicketAskUser: boolean,
): readonly EnrichedEmployeeTicket[] | null {
  if (!result || detailTicket) return null;
  if (
    hasHelpCenterCall ||
    result.filters.ticketCode ||
    result.tickets.length <= 1
  ) {
    return null;
  }

  const isExplicitList =
    result.filters.statusScope === "open" ||
    result.filters.statusScope === "resolved";

  if (!isExplicitList && !hasPairedTicketAskUser) {
    return null;
  }

  return result.tickets;
}

function findLaterCreateTicketOutput(
  toolCallId: string,
  laterMessages: readonly UIMessage[],
): CreateTicketToolOutput | null {
  for (const candidateMessage of laterMessages) {
    if (candidateMessage.role !== "assistant") continue;

    for (const part of candidateMessage.parts) {
      if (
        isNamedToolPart(part, "tool-createTicketTool") &&
        part.toolCallId === toolCallId &&
        part.state === "output-available" &&
        isCreateTicketResult(part.output)
      ) {
        return part.output;
      }
    }
  }

  return null;
}

function inferDraftStateFromNextMessage(
  nextMessage: UIMessage | undefined,
): TicketDraftState | null {
  if (!nextMessage || nextMessage.role !== "user") return null;

  const text = nextMessage.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join(" ")
    .trim();

  if (!text) return null;

  if (/\bcancelar\b|\bcancela\b|\bnão quero\b|\bdesist/i.test(text)) {
    return "cancelled";
  }

  if (/\bajustar\b|\beditar\b|\balterar\b|\bmudar\b|\bmuda\b|\btrocar\b/i.test(text)) {
    return "edited";
  }

  if (/\bconfirmar\b|\bconfirma\b|\bpode abrir\b/i.test(text)) {
    return "confirmed";
  }

  return null;
}

function resolveCreateTicketDisplay(
  message: UIMessage,
  laterMessages: readonly UIMessage[],
): {
  createdTicket: EnrichedEmployeeTicket | null;
  draftTicket: AssistantTicketDraftDisplay | null;
} {
  const createTicketParts = message.parts.filter((part) =>
    isNamedToolPart(part, "tool-createTicketTool"),
  );
  const lastCreatePart = createTicketParts.at(-1);

  if (!lastCreatePart) {
    return { createdTicket: null, draftTicket: null };
  }

  if (
    lastCreatePart.state === "output-available" &&
    isCreateTicketResult(lastCreatePart.output)
  ) {
    const output = lastCreatePart.output;

    if (output.outcome === "created" && output.ticket) {
      return { createdTicket: output.ticket, draftTicket: null };
    }

    return {
      createdTicket: null,
      draftTicket: {
        draft: output.draft,
        state: output.outcome === "cancelled" ? "cancelled" : "edited",
        toolCallId: lastCreatePart.toolCallId,
      },
    };
  }

  const suspendedData = findSuspendedToolPart(
    message,
    lastCreatePart.toolCallId,
  );
  if (
    !suspendedData ||
    !isCreateTicketSuspendPayload(suspendedData.suspendPayload)
  ) {
    return { createdTicket: null, draftTicket: null };
  }

  const laterOutput = findLaterCreateTicketOutput(
    lastCreatePart.toolCallId,
    laterMessages,
  );

  let state: TicketDraftState = "pending";
  if (laterOutput) {
    if (laterOutput.outcome === "created") {
      state = "confirmed";
    } else if (laterOutput.outcome === "cancelled") {
      state = "cancelled";
    } else {
      state = "edited";
    }
  } else if (suspendedData.resumed || laterMessages.length > 0) {
    state = inferDraftStateFromNextMessage(laterMessages[0]) ?? "pending";
  }

  return {
    createdTicket: null,
    draftTicket: {
      draft: suspendedData.suspendPayload.draft,
      state,
      runId: suspendedData.runId,
      toolCallId: lastCreatePart.toolCallId,
    },
  };
}

/**
 * Analisa as partes de uma mensagem do assistente e decide quais elementos de chamado
 * devem ser renderizados (`TicketCard` de detalhe/criação ou rascunho, `TicketSelectorCard`),
 * se há `askUserTool` pareado para seleção de chamado, qual código já foi selecionado e se o balão de texto deve aparecer.
 * @param message - Mensagem atual do assistente (`UIMessage`).
 * @param laterMessages - Mensagens seguintes na thread (opcional), usadas para sincronizar o estado de rascunhos retomados e fallback de seleção de chamado.
 */
export function resolveAssistantTicketDisplay(
  message: UIMessage,
  laterMessages: readonly UIMessage[] = [],
): AssistantTicketDisplay {
  const nextMessage = laterMessages[0];
  const hasHelpCenterCall = message.parts.some(
    (part) => part.type === "tool-getHelperTool",
  );

  const { createdTicket, draftTicket } = resolveCreateTicketDisplay(
    message,
    laterMessages,
  );

  const ticketToolParts = message.parts.filter((part) =>
    isNamedToolPart(part, "tool-getEmployeeTicketsTool"),
  );

  const lastResolvedTicketResult = [...ticketToolParts]
    .reverse()
    .map((part) =>
      part.state === "output-available" && isEmployeeTicketsResult(part.output)
        ? part.output
        : null,
    )
    .find((result): result is GetEmployeeTicketsResult => result !== null);

  const askUserParts = message.parts.filter((part) =>
    isNamedToolPart(part, "tool-askUserTool"),
  );

  const pairedTicketAskUserPart = lastResolvedTicketResult
    ? askUserParts.find((part) =>
        isTicketSelectionAskUser(
          part.input as AskUserSuspendPayload | undefined,
          lastResolvedTicketResult.tickets,
        ),
      )
    : undefined;

  const detailTicket =
    createdTicket ??
    resolveDetailTicket(lastResolvedTicketResult, hasHelpCenterCall);

  const selectorTickets =
    draftTicket || createdTicket
      ? null
      : resolveSelectorTickets(
          lastResolvedTicketResult,
          detailTicket,
          hasHelpCenterCall,
          Boolean(pairedTicketAskUserPart),
        );

  const pairedTicketAskUserInput = pairedTicketAskUserPart?.input as
    | AskUserSuspendPayload
    | undefined;

  const selectedTicketCode = selectorTickets
    ? resolveSelectedTicketCode(
        pairedTicketAskUserPart,
        nextMessage,
        selectorTickets,
      )
    : undefined;

  const hasAssistantBubble = message.parts.some(
    (part) =>
      (part.type === "text" && part.text.trim().length > 0) ||
      (isNamedToolPart(part, "tool-askUserTool") &&
        Boolean((part.input as AskUserSuspendPayload | undefined)?.question)),
  );

  return {
    detailTicket,
    draftTicket,
    selectorTickets,
    pairedTicketAskUserPart,
    pairedTicketAskUserInput,
    selectedTicketCode,
    hasAssistantBubble,
  };
}
