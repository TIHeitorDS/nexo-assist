import type {
  EnrichedEmployeeTicket,
  GetEmployeeTicketsResult,
} from "@/lib/tickets-service";
import type { TicketSelectorItem } from "@/types/definitions";
import type { AskUserSuspendPayload } from "@mastra/core/tools";
import type { ToolUIPart, UIMessage } from "ai";

export interface EmployeeTicketsToolInput {
  ticketCode?: string;
  statusScope?: "open" | "resolved" | "all";
  category?: string;
}

export interface AssistantTicketDisplay {
  detailTicket: EnrichedEmployeeTicket | null;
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

export function extractTicketCodeFromText(text: string): string | null {
  const match = text.match(/\b(INC|REQ)-\d+\b/i);
  return match ? match[0].toUpperCase() : null;
}

export function normalizeTicketCode(code?: string): string | null {
  const trimmed = code?.trim();
  return trimmed ? trimmed.toUpperCase() : null;
}

/**
 * Extrai o `runId` da parte `data-tool-call-suspended` de uma mensagem do assistente,
 * usado para retomar execuções suspensas (como `askUserTool`).
 * @param message - Mensagem do chat (`UIMessage`) inspecionada.
 */
export function extractSuspendedRunId(message: UIMessage): string | undefined {
  const suspendedPart = message.parts.find(
    (part) => part.type === "data-tool-call-suspended",
  );
  return (suspendedPart as { data?: { runId?: string } } | undefined)?.data
    ?.runId;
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

/**
 * Analisa as partes de uma mensagem do assistente e decide quais elementos de chamado
 * devem ser renderizados (`TicketCard`, `TicketSelectorCard`), se há `askUserTool`
 * pareado para seleção de chamado, qual código já foi selecionado e se o balão de texto deve aparecer.
 * @param message - Mensagem atual do assistente (`UIMessage`).
 * @param nextMessage - Mensagem seguinte na thread (opcional), usada como fallback para identificar qual chamado o usuário escolheu.
 */
export function resolveAssistantTicketDisplay(
  message: UIMessage,
  nextMessage?: UIMessage,
): AssistantTicketDisplay {
  const hasHelpCenterCall = message.parts.some(
    (part) => part.type === "tool-getHelperTool",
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

  const detailTicket = resolveDetailTicket(
    lastResolvedTicketResult,
    hasHelpCenterCall,
  );

  const selectorTickets = resolveSelectorTickets(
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
    selectorTickets,
    pairedTicketAskUserPart,
    pairedTicketAskUserInput,
    selectedTicketCode,
    hasAssistantBubble,
  };
}
