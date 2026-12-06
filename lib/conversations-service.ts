import { ANALYST_CONVERSATIONS } from "@/data/analyst-conversations-data";
import {
  CURRENT_ANALYST,
  EMPLOYEES,
  EMPLOYEES_BY_ID,
  findAnalystById,
} from "@/data/employees-data";
import { extractDecisionFromMastraParts } from "@/lib/agent-decisions";
import type { NexoMessageMetadata, NexoUIMessage } from "@/types/chat";
import type {
  AnalystChatMessage,
  AnalystConversation,
  AnalystProfile,
  ConversationHandoffState,
  ConversationMode,
  ConversationTagTone,
  HandoffReason,
  HistoricalConversation,
  HistoricalConversationMessage,
  ServiceTicketType,
  TransferHandoffData,
} from "@/types/definitions";
import { toAISdkMessages } from "@mastra/ai-sdk/ui";
import type { MastraDBMessage } from "@mastra/core/agent";
import type { Memory } from "@mastra/memory";

const CONVERSATIONS_STORE_SYMBOL = Symbol.for(
  "nexo-assist.conversations-store",
);
const TIME_ZONE = "America/Sao_Paulo";
export const MAX_SESSION_MESSAGES = 30;
const MODE_SORT_RANK: Record<ConversationMode, number> = {
  waiting_analyst: 0,
  assumed_by_analyst: 1,
  with_agent: 2,
  resolved_by_agent: 3,
};

export interface EmployeeThreadScope {
  threadId: string;
  resourceId: string;
  conversationId: string;
}

export function getEmployeeThreadScope(
  employeeId: string,
): EmployeeThreadScope {
  return {
    threadId: `nexo-assist-chat-${employeeId}`,
    resourceId: employeeId,
    conversationId: `conv-${employeeId.replace(/^emp-/, "")}`,
  };
}

export function resolveEmployeeIdFromConversationId(
  conversationId: string,
): string | null {
  const normalized = conversationId.trim();
  if (!normalized) return null;

  if (EMPLOYEES_BY_ID[normalized]) {
    return normalized;
  }

  const matched = EMPLOYEES.find(
    (employee) =>
      getEmployeeThreadScope(employee.id).conversationId === normalized,
  );
  return matched?.id ?? null;
}

export function isAgentPaused(mode: ConversationMode): boolean {
  return mode === "waiting_analyst" || mode === "assumed_by_analyst";
}

function cloneHistoricalMessage(
  message: HistoricalConversationMessage,
): HistoricalConversationMessage {
  return { ...message };
}

function cloneHistoricalConversation(
  conversation: HistoricalConversation,
): HistoricalConversation {
  return {
    ...conversation,
    messages: conversation.messages.map(cloneHistoricalMessage),
  };
}

function getConversationStore(): Map<string, HistoricalConversation> {
  const globalStore = globalThis as typeof globalThis & {
    [CONVERSATIONS_STORE_SYMBOL]?: Map<string, HistoricalConversation>;
  };

  if (!globalStore[CONVERSATIONS_STORE_SYMBOL]) {
    const map = new Map<string, HistoricalConversation>();
    for (const item of ANALYST_CONVERSATIONS) {
      map.set(item.employeeId, cloneHistoricalConversation(item));
    }
    globalStore[CONVERSATIONS_STORE_SYMBOL] = map;
  }

  return globalStore[CONVERSATIONS_STORE_SYMBOL];
}

function getOrCreateLocalConversation(
  employeeId: string,
): HistoricalConversation {
  const store = getConversationStore();
  const existing = store.get(employeeId);
  if (existing) return existing;

  const nowIso = new Date().toISOString();
  const { conversationId } = getEmployeeThreadScope(employeeId);
  const created: HistoricalConversation = {
    id: conversationId,
    employeeId,
    mode: "with_agent",
    createdAt: nowIso,
    updatedAt: nowIso,
    unreadCount: 0,
    messages: [],
  };
  store.set(employeeId, created);
  return created;
}

function buildStateFromLocal(
  record: HistoricalConversation,
): ConversationHandoffState {
  const { threadId } = getEmployeeThreadScope(record.employeeId);
  const analyst = record.assignedAnalystId
    ? findAnalystById(record.assignedAnalystId)
    : undefined;

  return {
    employeeId: record.employeeId,
    threadId,
    mode: record.mode,
    ticketCode: record.ticketCode ?? null,
    assignedAnalystId: analyst?.id ?? record.assignedAnalystId ?? null,
    assignedAnalystName: analyst?.name ?? null,
    assignedTeam: analyst?.team ?? null,
    handoffReason: record.handoffReason ?? null,
    handoffSummary: record.handoffSummary ?? null,
    agentConfidence:
      typeof record.agentConfidence === "number"
        ? record.agentConfidence
        : null,
    slaDeadlineLabel: record.slaDeadlineLabel ?? null,
    expectedResponseLabel: record.expectedResponseLabel ?? null,
    handoffAt: record.handoffAt ?? null,
    assumedAt: record.assumedAt ?? null,
    unreadCount: record.unreadCount,
    updatedAt: record.updatedAt,
  };
}

function applyStateToLocal(
  record: HistoricalConversation,
  state: ConversationHandoffState,
) {
  record.mode = state.mode;
  record.ticketCode = state.ticketCode ?? undefined;
  record.assignedAnalystId = state.assignedAnalystId ?? undefined;
  record.handoffReason = state.handoffReason ?? undefined;
  record.handoffSummary = state.handoffSummary ?? undefined;
  record.agentConfidence =
    typeof state.agentConfidence === "number"
      ? state.agentConfidence
      : undefined;
  record.slaDeadlineLabel = state.slaDeadlineLabel ?? undefined;
  record.expectedResponseLabel = state.expectedResponseLabel ?? undefined;
  record.handoffAt = state.handoffAt ?? undefined;
  record.assumedAt = state.assumedAt ?? undefined;
  record.unreadCount = state.unreadCount;
  record.updatedAt = state.updatedAt;
}

function isValidMode(value: unknown): value is ConversationMode {
  return (
    value === "with_agent" ||
    value === "waiting_analyst" ||
    value === "assumed_by_analyst" ||
    value === "resolved_by_agent"
  );
}

function isValidHandoffReason(value: unknown): value is HandoffReason {
  return (
    value === "employee_requested" ||
    value === "critical_incident" ||
    value === "overdue_ticket" ||
    value === "low_confidence"
  );
}

function isTicketCode(
  value: unknown,
): value is `${ServiceTicketType}-${number}` {
  return typeof value === "string" && /^(INC|REQ)-\d+$/.test(value);
}

function parseStateFromThreadMetadata(
  employeeId: string,
  threadId: string,
  metadata: Record<string, unknown> | undefined,
): ConversationHandoffState | null {
  const raw = metadata?.nexoConversationState;
  if (!raw || typeof raw !== "object") return null;

  const candidate = raw as Record<string, unknown>;
  if (!isValidMode(candidate.mode)) return null;

  const analystId =
    typeof candidate.assignedAnalystId === "string"
      ? candidate.assignedAnalystId
      : null;
  const resolvedAnalyst = analystId ? findAnalystById(analystId) : undefined;

  return {
    employeeId,
    threadId,
    mode: candidate.mode,
    ticketCode: isTicketCode(candidate.ticketCode)
      ? candidate.ticketCode
      : null,
    assignedAnalystId: resolvedAnalyst?.id ?? analystId,
    assignedAnalystName:
      resolvedAnalyst?.name ??
      (typeof candidate.assignedAnalystName === "string"
        ? candidate.assignedAnalystName
        : null),
    assignedTeam:
      resolvedAnalyst?.team ??
      (typeof candidate.assignedTeam === "string"
        ? candidate.assignedTeam
        : null),
    handoffReason: isValidHandoffReason(candidate.handoffReason)
      ? candidate.handoffReason
      : null,
    handoffSummary:
      typeof candidate.handoffSummary === "string"
        ? candidate.handoffSummary
        : null,
    agentConfidence:
      typeof candidate.agentConfidence === "number" &&
      Number.isFinite(candidate.agentConfidence)
        ? candidate.agentConfidence
        : null,
    slaDeadlineLabel:
      typeof candidate.slaDeadlineLabel === "string"
        ? candidate.slaDeadlineLabel
        : null,
    expectedResponseLabel:
      typeof candidate.expectedResponseLabel === "string"
        ? candidate.expectedResponseLabel
        : null,
    handoffAt:
      typeof candidate.handoffAt === "string" ? candidate.handoffAt : null,
    assumedAt:
      typeof candidate.assumedAt === "string" ? candidate.assumedAt : null,
    unreadCount:
      typeof candidate.unreadCount === "number" &&
      Number.isFinite(candidate.unreadCount) &&
      candidate.unreadCount >= 0
        ? Math.floor(candidate.unreadCount)
        : 0,
    updatedAt:
      typeof candidate.updatedAt === "string"
        ? candidate.updatedAt
        : new Date().toISOString(),
  };
}

async function getAgentMemory(): Promise<Memory | null> {
  try {
    const { mastra } = await import("@/src/mastra");
    const memory = await mastra.getAgentById("nexo-assist").getMemory();
    return (memory as Memory | undefined) ?? null;
  } catch {
    return null;
  }
}

async function persistThreadState(
  memory: Memory | null,
  employeeId: string,
  state: ConversationHandoffState,
): Promise<void> {
  if (!memory) return;

  const { threadId } = getEmployeeThreadScope(employeeId);
  const employee = EMPLOYEES_BY_ID[employeeId];
  const title = employee ? `Atendimento · ${employee.name}` : threadId;

  try {
    const existing = await memory.getThreadById({
      threadId,
      resourceId: employeeId,
    });

    const nextMetadata: Record<string, unknown> = {
      ...(existing?.metadata ?? {}),
      nexoConversationState: state,
    };

    if (!existing) {
      await memory.createThread({
        threadId,
        resourceId: employeeId,
        title,
        metadata: nextMetadata,
      });
      return;
    }

    await memory.updateThread({
      id: threadId,
      title: existing.title ?? title,
      metadata: nextMetadata,
    });
  } catch {
    // Graceful fallback: state remains available in the in-memory store.
  }
}

function historicalToMastraMessage(
  employeeId: string,
  message: HistoricalConversationMessage,
): MastraDBMessage {
  const { threadId } = getEmployeeThreadScope(employeeId);
  const createdAt = new Date(message.createdAt);
  const validDate = Number.isNaN(createdAt.getTime()) ? new Date() : createdAt;

  if (message.role === "client") {
    return {
      id: message.id,
      threadId,
      resourceId: employeeId,
      role: "user",
      createdAt: validDate,
      content: {
        format: 2,
        parts: [{ type: "text", text: message.text }],
      },
    };
  }

  if (message.role === "analyst") {
    const analyst = findAnalystById(message.senderId);
    return {
      id: message.id,
      threadId,
      resourceId: employeeId,
      role: "assistant",
      createdAt: validDate,
      content: {
        format: 2,
        parts: [{ type: "text", text: message.text }],
        metadata: {
          senderRole: "analyst",
          senderId: analyst?.id ?? message.senderId,
          senderName: analyst?.name ?? message.senderName,
          senderTeam: analyst?.team,
          badgeLabel: message.badgeLabel,
        },
      },
    };
  }

  if (message.role === "system") {
    return {
      id: message.id,
      threadId,
      resourceId: employeeId,
      role: "assistant",
      createdAt: validDate,
      content: {
        format: 2,
        parts: [{ type: "text", text: message.text }],
        metadata: {
          senderRole: "system",
        },
      },
    };
  }

  return {
    id: message.id,
    threadId,
    resourceId: employeeId,
    role: "assistant",
    createdAt: validDate,
    content: {
      format: 2,
      parts: [{ type: "text", text: message.text }],
      metadata: {
        senderRole: "agent",
        senderName: message.senderName,
        badgeLabel: message.badgeLabel,
      },
    },
  };
}

async function seedHistoricalMessagesIfThreadEmpty(
  memory: Memory | null,
  employeeId: string,
  localRecord: HistoricalConversation,
): Promise<void> {
  if (!memory || localRecord.messages.length === 0) return;

  const { threadId } = getEmployeeThreadScope(employeeId);

  try {
    const recalled = await memory.recall({
      threadId,
      resourceId: employeeId,
      perPage: false,
    });

    if (recalled.messages.length > 0) return;

    const seeded = localRecord.messages.map((msg) =>
      historicalToMastraMessage(employeeId, msg),
    );
    await memory.saveMessages({ messages: seeded });
  } catch {
    // Graceful fallback when database is temporarily unavailable.
  }
}

async function saveMessageToMemory(
  memory: Memory | null,
  message: MastraDBMessage,
): Promise<void> {
  if (!memory) return;

  try {
    await memory.saveMessages({ messages: [message] });
  } catch {
    // Graceful fallback when database is temporarily unavailable.
  }
}

function formatTimeLabel(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return "agora";

  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: TIME_ZONE,
  }).format(date);
}

function getDateKeyInTimeZone(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: TIME_ZONE,
  }).format(date);
}

function formatDayLabel(isoOrDate: string | Date, now = new Date()): string {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return "Hoje";

  const targetKey = getDateKeyInTimeZone(date);
  const todayKey = getDateKeyInTimeZone(now);
  if (targetKey === todayKey) return "Hoje";

  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  if (targetKey === getDateKeyInTimeZone(yesterday)) return "Ontem";

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    timeZone: TIME_ZONE,
  })
    .format(date)
    .replace(/\.$/, "");
}

function extractTextFromMastraMessage(message: MastraDBMessage): string {
  const textParts: string[] = [];

  for (const part of message.content.parts ?? []) {
    if (
      part &&
      typeof part === "object" &&
      "type" in part &&
      part.type === "text" &&
      "text" in part &&
      typeof part.text === "string"
    ) {
      const trimmed = part.text.trim();
      if (trimmed) textParts.push(trimmed);
    }
  }

  if (textParts.length > 0) {
    return textParts.join("\n\n");
  }

  if (typeof message.content.content === "string") {
    return message.content.content.trim();
  }

  return "";
}

function extractMetadataFromMastraMessage(
  message: MastraDBMessage,
): NexoMessageMetadata | undefined {
  const raw = message.content?.metadata;
  if (!raw || typeof raw !== "object") return undefined;

  const senderRole =
    raw.senderRole === "agent" ||
    raw.senderRole === "analyst" ||
    raw.senderRole === "system"
      ? raw.senderRole
      : undefined;

  if (!senderRole) return undefined;

  return {
    senderRole,
    senderId: typeof raw.senderId === "string" ? raw.senderId : undefined,
    senderName: typeof raw.senderName === "string" ? raw.senderName : undefined,
    senderTeam: typeof raw.senderTeam === "string" ? raw.senderTeam : undefined,
    badgeLabel: typeof raw.badgeLabel === "string" ? raw.badgeLabel : undefined,
  };
}

function mastraMessagesToHistorical(
  messages: readonly MastraDBMessage[],
): HistoricalConversationMessage[] {
  const converted: HistoricalConversationMessage[] = [];

  for (const msg of messages) {
    const text = extractTextFromMastraMessage(msg);
    if (!text) continue;

    const createdAt =
      msg.createdAt instanceof Date
        ? msg.createdAt.toISOString()
        : new Date(msg.createdAt).toISOString();

    if (msg.role === "user") {
      converted.push({
        id: msg.id,
        role: "client",
        text,
        createdAt,
      });
      continue;
    }

    if (msg.role === "assistant") {
      const metadata = extractMetadataFromMastraMessage(msg);

      if (metadata?.senderRole === "system") {
        converted.push({
          id: msg.id,
          role: "system",
          text,
          createdAt,
        });
        continue;
      }

      if (metadata?.senderRole === "analyst") {
        const analyst = metadata.senderId
          ? findAnalystById(metadata.senderId)
          : undefined;

        converted.push({
          id: msg.id,
          role: "analyst",
          senderId: analyst?.id ?? metadata.senderId ?? CURRENT_ANALYST.id,
          senderName:
            analyst?.name ?? metadata.senderName ?? CURRENT_ANALYST.name,
          badgeLabel: metadata.badgeLabel ?? "Analista",
          text,
          createdAt,
        });
        continue;
      }

      const decision = extractDecisionFromMastraParts(msg.content?.parts);

      converted.push({
        id: msg.id,
        role: "agent",
        senderName: metadata?.senderName ?? "Nexo Assist",
        badgeLabel: metadata?.badgeLabel ?? "IA",
        text,
        createdAt,
        ...(decision ? { decision } : {}),
      });
    }
  }

  return converted;
}

function historicalMessagesToAnalystView(
  messages: readonly HistoricalConversationMessage[],
): AnalystChatMessage[] {
  const result: AnalystChatMessage[] = [];
  let previousClientTime: string | null = null;
  let previousWasClient = false;

  for (const msg of messages) {
    if (msg.role === "system") {
      previousWasClient = false;
      previousClientTime = null;
      result.push({
        id: msg.id,
        role: "system",
        text: msg.text,
      });
      continue;
    }

    const time = formatTimeLabel(msg.createdAt);

    if (msg.role === "client") {
      const grouped = previousWasClient && previousClientTime === time;
      previousWasClient = true;
      previousClientTime = time;
      result.push({
        id: msg.id,
        role: "client",
        text: msg.text,
        time,
        ...(grouped ? { grouped: true } : {}),
      });
      continue;
    }

    previousWasClient = false;
    previousClientTime = null;

    if (msg.role === "analyst") {
      result.push({
        id: msg.id,
        role: "analyst",
        senderName: msg.senderName,
        badgeLabel: msg.badgeLabel,
        text: msg.text,
        time,
        read: true,
      });
      continue;
    }

    result.push({
      id: msg.id,
      role: "agent",
      senderName: msg.senderName,
      badgeLabel: msg.badgeLabel,
      text: msg.text,
      time,
      read: true,
      ...(msg.decision ? { decision: msg.decision } : {}),
    });
  }

  return result;
}

function deriveConversationTag(state: ConversationHandoffState): {
  tagDotTone: ConversationTagTone;
  tagLabel: string;
} {
  if (state.mode === "waiting_analyst") {
    if (state.handoffReason === "low_confidence") {
      const confidencePct =
        typeof state.agentConfidence === "number"
          ? ` · confiança ${Math.round(state.agentConfidence * 100)}%`
          : "";
      return {
        tagDotTone: "warning",
        tagLabel: `Agent pediu ajuda${confidencePct}`,
      };
    }

    if (state.handoffReason === "critical_incident") {
      return {
        tagDotTone: "danger",
        tagLabel: state.ticketCode
          ? `Crítico · ${state.ticketCode}`
          : "Transferida · Crítico",
      };
    }

    if (state.handoffReason === "overdue_ticket") {
      return {
        tagDotTone: "danger",
        tagLabel: state.ticketCode
          ? `Prazo vencido · ${state.ticketCode}`
          : "Transferida · Prazo vencido",
      };
    }

    return {
      tagDotTone: "danger",
      tagLabel: state.ticketCode
        ? `Transferida · ${state.ticketCode}`
        : "Transferida para analista",
    };
  }

  if (state.mode === "assumed_by_analyst") {
    const analystName = state.assignedAnalystName ?? CURRENT_ANALYST.name;
    return {
      tagDotTone: "success",
      tagLabel: `Em atendimento · ${analystName}`,
    };
  }

  if (state.mode === "with_agent") {
    return {
      tagDotTone: "success",
      tagLabel: "Agent atendendo",
    };
  }

  return {
    tagDotTone: "neutral",
    tagLabel: state.assignedAnalystName
      ? "Atendimento encerrado"
      : "Resolvida pelo agent",
  };
}

function deriveLastMessagePreview(
  messages: readonly HistoricalConversationMessage[],
): { preview: string; time: string; updatedAt: string } {
  const lastContentMessage = [...messages]
    .reverse()
    .find((msg) => msg.role !== "system");
  const fallbackMessage = messages[messages.length - 1];
  const chosen = lastContentMessage ?? fallbackMessage;

  if (!chosen) {
    return {
      preview: "Sem mensagens registradas",
      time: "",
      updatedAt: new Date(0).toISOString(),
    };
  }

  const normalized = chosen.text.replace(/\s+/g, " ").trim();
  const preview =
    chosen.role === "analyst"
      ? `Você: ${normalized}`
      : chosen.role === "agent"
        ? `Nexo: ${normalized}`
        : normalized;

  return {
    preview,
    time: formatTimeLabel(chosen.createdAt),
    updatedAt: chosen.createdAt,
  };
}

function toAnalystConversationView(
  record: HistoricalConversation,
  state: ConversationHandoffState,
  messages: readonly HistoricalConversationMessage[],
): AnalystConversation {
  const { tagDotTone, tagLabel } = deriveConversationTag(state);
  const lastMeta = deriveLastMessagePreview(messages);
  const latestTimestamp =
    Date.parse(state.updatedAt) >= Date.parse(lastMeta.updatedAt)
      ? state.updatedAt
      : lastMeta.updatedAt;

  const lastMessageDate =
    messages.length > 0
      ? messages[messages.length - 1].createdAt
      : latestTimestamp;

  const assignedAnalyst = state.assignedAnalystId
    ? findAnalystById(state.assignedAnalystId)
    : undefined;

  return {
    id: record.id,
    employeeId: record.employeeId,
    ticketCode: state.ticketCode ?? undefined,
    mode: state.mode,
    assignedAnalystId:
      assignedAnalyst?.id ?? state.assignedAnalystId ?? undefined,
    assignedAnalystName:
      assignedAnalyst?.name ?? state.assignedAnalystName ?? undefined,
    assignedTeam: assignedAnalyst?.team ?? state.assignedTeam ?? undefined,
    lastMessagePreview: lastMeta.preview,
    lastMessageTime:
      lastMeta.time ||
      (latestTimestamp ? formatTimeLabel(latestTimestamp) : ""),
    unreadCount: state.unreadCount,
    tagDotTone,
    tagLabel,
    slaDeadlineLabel: state.slaDeadlineLabel ?? undefined,
    expectedResponseLabel: state.expectedResponseLabel ?? undefined,
    handoffReason: state.handoffReason ?? undefined,
    handoffSummary: state.handoffSummary ?? undefined,
    agentConfidence:
      typeof state.agentConfidence === "number"
        ? state.agentConfidence
        : undefined,
    handoffAt: state.handoffAt ?? undefined,
    updatedAt: latestTimestamp,
    dayLabel: formatDayLabel(lastMessageDate),
    messages: historicalMessagesToAnalystView(messages),
  };
}

function historicalMessagesToUIMessages(
  messages: readonly HistoricalConversationMessage[],
): NexoUIMessage[] {
  return messages.map((msg) => {
    if (msg.role === "client") {
      return {
        id: msg.id,
        role: "user",
        parts: [{ type: "text", text: msg.text }],
      };
    }

    if (msg.role === "analyst") {
      const analyst = findAnalystById(msg.senderId);
      return {
        id: msg.id,
        role: "assistant",
        metadata: {
          senderRole: "analyst",
          senderId: analyst?.id ?? msg.senderId,
          senderName: analyst?.name ?? msg.senderName,
          senderTeam: analyst?.team,
          badgeLabel: msg.badgeLabel,
        },
        parts: [{ type: "text", text: msg.text }],
      };
    }

    if (msg.role === "system") {
      return {
        id: msg.id,
        role: "assistant",
        metadata: {
          senderRole: "system",
        },
        parts: [{ type: "text", text: msg.text }],
      };
    }

    return {
      id: msg.id,
      role: "assistant",
      metadata: {
        senderRole: "agent",
        senderName: msg.senderName,
        badgeLabel: msg.badgeLabel,
      },
      parts: [{ type: "text", text: msg.text }],
    };
  });
}

function attachMetadataToUIMessages(
  uiMessages: NexoUIMessage[],
  dbMessages: readonly MastraDBMessage[],
): NexoUIMessage[] {
  const metadataById = new Map<string, NexoMessageMetadata>();
  for (const dbMsg of dbMessages) {
    const metadata = extractMetadataFromMastraMessage(dbMsg);
    if (metadata) {
      metadataById.set(dbMsg.id, metadata);
    }
  }

  return uiMessages.map((uiMsg) => {
    const metadata = metadataById.get(uiMsg.id);
    if (!metadata) return uiMsg;
    return {
      ...uiMsg,
      metadata: {
        ...(uiMsg.metadata ?? {}),
        ...metadata,
      },
    };
  });
}

/**
 * Obtém o estado atual da conversa de um funcionário, priorizando o estado
 * persistido no Mastra Memory (MySQL) com fallback para o histórico local.
 */
export async function getConversationState(
  employeeId: string,
): Promise<ConversationHandoffState> {
  const localRecord = getOrCreateLocalConversation(employeeId);
  const { threadId } = getEmployeeThreadScope(employeeId);
  const memory = await getAgentMemory();

  if (memory) {
    try {
      const thread = await memory.getThreadById({
        threadId,
        resourceId: employeeId,
      });
      const persisted = parseStateFromThreadMetadata(
        employeeId,
        threadId,
        thread?.metadata,
      );
      if (persisted) {
        applyStateToLocal(localRecord, persisted);
        return persisted;
      }
    } catch {
      // Fall back to in-memory store.
    }
  }

  return buildStateFromLocal(localRecord);
}

/**
 * Consulta o histórico persistido no Mastra Memory pelo par (threadId, resourceId)
 * e retorna quantas mensagens de usuário existem na sessão do funcionário.
 */
export async function countEmployeeSessionMessages(
  employeeId: string,
): Promise<number> {
  const { threadId, resourceId } = getEmployeeThreadScope(employeeId);
  const memory = await getAgentMemory();
  if (!memory) return 0;

  try {
    const recalled = await memory.recall({
      threadId,
      resourceId,
      perPage: false,
    });

    return (recalled.messages ?? []).filter((msg) => msg.role === "user").length;
  } catch {
    return 0;
  }
}

/**
 * Carrega histórico de mensagens e estado atual para o chat do funcionário (`/api/chat`).
 */
export async function getEmployeeChatHistory(employeeId: string): Promise<{
  messages: NexoUIMessage[];
  conversation: ConversationHandoffState;
}> {
  const conversation = await getConversationState(employeeId);
  const localRecord = getOrCreateLocalConversation(employeeId);
  const { threadId } = getEmployeeThreadScope(employeeId);
  const memory = await getAgentMemory();

  let dbMessages: MastraDBMessage[] = [];
  if (memory) {
    try {
      const recalled = await memory.recall({
        threadId,
        resourceId: employeeId,
        perPage: false,
      });
      dbMessages = recalled.messages ?? [];
    } catch {
      dbMessages = [];
    }
  }

  if (dbMessages.length > 0) {
    const uiMessages = toAISdkMessages(dbMessages, {
      version: "v7",
    }) as NexoUIMessage[];
    return {
      messages: attachMetadataToUIMessages(uiMessages, dbMessages),
      conversation,
    };
  }

  // Se o funcionário já possui uma conversa histórica transferida/assumida sem
  // mensagens gravadas ainda na Memory (ex.: Carla Mendes ou Bruno Tavares),
  // projeta o histórico para manter /chat e /conversations 100% alinhados.
  if (isAgentPaused(conversation.mode) && localRecord.messages.length > 0) {
    return {
      messages: historicalMessagesToUIMessages(localRecord.messages),
      conversation,
    };
  }

  return {
    messages: [],
    conversation,
  };
}

/**
 * Marca a conversa como `waiting_analyst`, gravando resumo do caso, motivo,
 * confiança e analista atribuído, pausando o agente até ação no console.
 */
export async function markConversationWaitingAnalyst(params: {
  employeeId: string;
  handoff: TransferHandoffData;
}): Promise<ConversationHandoffState> {
  const { employeeId, handoff } = params;
  const currentState = await getConversationState(employeeId);
  const localRecord = getOrCreateLocalConversation(employeeId);
  const { threadId } = getEmployeeThreadScope(employeeId);
  const nowIso = handoff.transferredAt;

  const nextState: ConversationHandoffState = {
    employeeId,
    threadId,
    mode: "waiting_analyst",
    ticketCode: handoff.ticketCode ?? localRecord.ticketCode ?? null,
    assignedAnalystId: handoff.analyst.id,
    assignedAnalystName: handoff.analyst.name,
    assignedTeam: handoff.analyst.team,
    handoffReason: handoff.reason,
    handoffSummary: handoff.summary,
    agentConfidence: handoff.agentConfidence,
    slaDeadlineLabel: handoff.slaDeadlineLabel,
    expectedResponseLabel: handoff.expectedResponseLabel,
    handoffAt: nowIso,
    assumedAt: null,
    unreadCount: Math.max(1, currentState.unreadCount + 1),
    updatedAt: nowIso,
  };

  applyStateToLocal(localRecord, nextState);

  const memory = await getAgentMemory();
  await persistThreadState(memory, employeeId, nextState);

  return nextState;
}

/**
 * Salva uma mensagem do funcionário enquanto o agente está pausado
 * (`waiting_analyst` ou `assumed_by_analyst`) sem invocar o LLM.
 */
export async function appendEmployeeMessageWhilePaused(params: {
  employeeId: string;
  text: string;
}): Promise<ConversationHandoffState> {
  const { employeeId } = params;
  const trimmed = params.text.trim();
  const state = await getConversationState(employeeId);

  if (!trimmed) return state;

  const localRecord = getOrCreateLocalConversation(employeeId);
  const { threadId } = getEmployeeThreadScope(employeeId);
  const now = new Date();
  const nowIso = now.toISOString();
  const msgId = `emp-msg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

  const memory = await getAgentMemory();
  await persistThreadState(memory, employeeId, {
    ...state,
    updatedAt: nowIso,
  });
  await seedHistoricalMessagesIfThreadEmpty(memory, employeeId, localRecord);

  const nextState: ConversationHandoffState = {
    ...state,
    unreadCount: state.unreadCount + 1,
    updatedAt: nowIso,
  };

  applyStateToLocal(localRecord, nextState);
  localRecord.messages = [
    ...localRecord.messages,
    {
      id: msgId,
      role: "client",
      text: trimmed,
      createdAt: nowIso,
    },
  ];

  await saveMessageToMemory(memory, {
    id: msgId,
    threadId,
    resourceId: employeeId,
    role: "user",
    createdAt: now,
    content: {
      format: 2,
      parts: [{ type: "text", text: trimmed }],
    },
  });

  await persistThreadState(memory, employeeId, nextState);

  return nextState;
}

/**
 * Reativa o modo `with_agent` quando um funcionário inicia uma nova mensagem
 * após um atendimento previamente encerrado (`resolved_by_agent`).
 */
export async function resumeConversationForAgent(
  employeeId: string,
): Promise<ConversationHandoffState> {
  const state = await getConversationState(employeeId);
  if (state.mode !== "resolved_by_agent") return state;

  const localRecord = getOrCreateLocalConversation(employeeId);
  const nowIso = new Date().toISOString();
  const nextState: ConversationHandoffState = {
    ...state,
    mode: "with_agent",
    handoffReason: null,
    handoffSummary: null,
    agentConfidence: null,
    slaDeadlineLabel: null,
    expectedResponseLabel: null,
    handoffAt: null,
    assumedAt: null,
    updatedAt: nowIso,
  };

  applyStateToLocal(localRecord, nextState);
  const memory = await getAgentMemory();
  await persistThreadState(memory, employeeId, nextState);

  return nextState;
}

async function getSingleAnalystConversationView(
  employeeId: string,
): Promise<AnalystConversation> {
  const localRecord = getOrCreateLocalConversation(employeeId);
  const state = await getConversationState(employeeId);
  const { threadId } = getEmployeeThreadScope(employeeId);
  const memory = await getAgentMemory();

  let messages: readonly HistoricalConversationMessage[] = localRecord.messages;
  if (memory) {
    try {
      const recalled = await memory.recall({
        threadId,
        resourceId: employeeId,
        perPage: false,
      });
      if (recalled.messages.length > 0) {
        const converted = mastraMessagesToHistorical(recalled.messages);
        if (converted.length > 0) {
          messages = converted;
        }
      }
    } catch {
      // Keep local historical messages.
    }
  }

  return toAnalystConversationView(localRecord, state, messages);
}

/**
 * Lista todas as conversas para o console do analista, combinando estado e
 * mensagens persistidas no Mastra Memory com o histórico inicial refatorado.
 */
export async function listAnalystConversations(): Promise<
  AnalystConversation[]
> {
  const views = await Promise.all(
    EMPLOYEES.map((employee) => getSingleAnalystConversationView(employee.id)),
  );

  return views.sort((a, b) => {
    const rankDiff = MODE_SORT_RANK[a.mode] - MODE_SORT_RANK[b.mode];
    if (rankDiff !== 0) return rankDiff;

    const bTime = Date.parse(b.updatedAt);
    const aTime = Date.parse(a.updatedAt);
    if (!Number.isNaN(bTime) && !Number.isNaN(aTime) && bTime !== aTime) {
      return bTime - aTime;
    }

    return a.id.localeCompare(b.id);
  });
}

/**
 * Analista assume a conversa (mantendo o agente pausado).
 */
export async function assumeConversation(params: {
  employeeId: string;
  analyst: AnalystProfile;
}): Promise<AnalystConversation> {
  const { employeeId } = params;
  const verifiedAnalyst = findAnalystById(params.analyst.id) ?? CURRENT_ANALYST;
  const currentState = await getConversationState(employeeId);
  const localRecord = getOrCreateLocalConversation(employeeId);
  const { threadId } = getEmployeeThreadScope(employeeId);

  const now = new Date();
  const nowIso = now.toISOString();
  const timeLabel = formatTimeLabel(now);
  const eventId = `${localRecord.id}-assumed-${Date.now()}`;
  const eventText = `${verifiedAnalyst.name} assumiu o atendimento · ${timeLabel}`;

  const nextState: ConversationHandoffState = {
    ...currentState,
    mode: "assumed_by_analyst",
    assignedAnalystId: verifiedAnalyst.id,
    assignedAnalystName: verifiedAnalyst.name,
    assignedTeam: verifiedAnalyst.team,
    assumedAt: nowIso,
    unreadCount: 0,
    updatedAt: nowIso,
  };

  const memory = await getAgentMemory();
  await persistThreadState(memory, employeeId, nextState);
  await seedHistoricalMessagesIfThreadEmpty(memory, employeeId, localRecord);

  applyStateToLocal(localRecord, nextState);
  localRecord.messages = [
    ...localRecord.messages,
    {
      id: eventId,
      role: "system",
      text: eventText,
      createdAt: nowIso,
    },
  ];

  await saveMessageToMemory(memory, {
    id: eventId,
    threadId,
    resourceId: employeeId,
    role: "assistant",
    createdAt: now,
    content: {
      format: 2,
      parts: [{ type: "text", text: eventText }],
      metadata: {
        senderRole: "system",
      },
    },
  });

  return getSingleAnalystConversationView(employeeId);
}

/**
 * Analista envia mensagem manual para o funcionário enquanto está no comando.
 */
export async function sendAnalystMessage(params: {
  employeeId: string;
  analyst: AnalystProfile;
  text: string;
}): Promise<
  { ok: true; conversation: AnalystConversation } | { ok: false; error: string }
> {
  const { employeeId } = params;
  const trimmed = params.text.trim();
  if (!trimmed) {
    return { ok: false, error: "Informe uma mensagem para enviar." };
  }

  const verifiedAnalyst = findAnalystById(params.analyst.id) ?? CURRENT_ANALYST;
  const currentState = await getConversationState(employeeId);

  if (currentState.mode !== "assumed_by_analyst") {
    return {
      ok: false,
      error: "Assuma o atendimento antes de enviar mensagens ao funcionário.",
    };
  }

  const localRecord = getOrCreateLocalConversation(employeeId);
  const { threadId } = getEmployeeThreadScope(employeeId);
  const now = new Date();
  const nowIso = now.toISOString();
  const msgId = `${localRecord.id}-analyst-${Date.now()}`;

  const nextState: ConversationHandoffState = {
    ...currentState,
    assignedAnalystId: verifiedAnalyst.id,
    assignedAnalystName: verifiedAnalyst.name,
    assignedTeam: verifiedAnalyst.team,
    unreadCount: 0,
    updatedAt: nowIso,
  };

  const memory = await getAgentMemory();
  await persistThreadState(memory, employeeId, nextState);
  await seedHistoricalMessagesIfThreadEmpty(memory, employeeId, localRecord);

  applyStateToLocal(localRecord, nextState);
  localRecord.messages = [
    ...localRecord.messages,
    {
      id: msgId,
      role: "analyst",
      senderId: verifiedAnalyst.id,
      senderName: verifiedAnalyst.name,
      badgeLabel: "Analista",
      text: trimmed,
      createdAt: nowIso,
    },
  ];

  await saveMessageToMemory(memory, {
    id: msgId,
    threadId,
    resourceId: employeeId,
    role: "assistant",
    createdAt: now,
    content: {
      format: 2,
      parts: [{ type: "text", text: trimmed }],
      metadata: {
        senderRole: "analyst",
        senderId: verifiedAnalyst.id,
        senderName: verifiedAnalyst.name,
        senderTeam: verifiedAnalyst.team,
        badgeLabel: "Analista",
      },
    },
  });

  const conversation = await getSingleAnalystConversationView(employeeId);
  return { ok: true, conversation };
}

/**
 * Analista devolve a conversa ao Nexo Assist, despausando o agente (`with_agent`).
 */
export async function returnConversationToAgent(params: {
  employeeId: string;
  analyst: AnalystProfile;
}): Promise<AnalystConversation> {
  const { employeeId } = params;
  const verifiedAnalyst = findAnalystById(params.analyst.id) ?? CURRENT_ANALYST;
  const currentState = await getConversationState(employeeId);
  const localRecord = getOrCreateLocalConversation(employeeId);
  const { threadId } = getEmployeeThreadScope(employeeId);

  const now = new Date();
  const nowIso = now.toISOString();
  const timeLabel = formatTimeLabel(now);
  const eventId = `${localRecord.id}-returned-${Date.now()}`;
  const eventText = `Conversa devolvida ao Nexo Assist por ${verifiedAnalyst.name} · ${timeLabel}`;

  const nextState: ConversationHandoffState = {
    ...currentState,
    mode: "with_agent",
    handoffReason: null,
    handoffSummary: null,
    agentConfidence: null,
    slaDeadlineLabel: null,
    expectedResponseLabel: null,
    handoffAt: null,
    assumedAt: null,
    unreadCount: 0,
    updatedAt: nowIso,
  };

  const memory = await getAgentMemory();
  await persistThreadState(memory, employeeId, nextState);
  await seedHistoricalMessagesIfThreadEmpty(memory, employeeId, localRecord);

  applyStateToLocal(localRecord, nextState);
  localRecord.messages = [
    ...localRecord.messages,
    {
      id: eventId,
      role: "system",
      text: eventText,
      createdAt: nowIso,
    },
  ];

  await saveMessageToMemory(memory, {
    id: eventId,
    threadId,
    resourceId: employeeId,
    role: "assistant",
    createdAt: now,
    content: {
      format: 2,
      parts: [{ type: "text", text: eventText }],
      metadata: {
        senderRole: "system",
      },
    },
  });

  return getSingleAnalystConversationView(employeeId);
}

/**
 * Analista encerra o atendimento no console.
 */
export async function finishConversation(params: {
  employeeId: string;
  analyst: AnalystProfile;
}): Promise<AnalystConversation> {
  const { employeeId } = params;
  const verifiedAnalyst = findAnalystById(params.analyst.id) ?? CURRENT_ANALYST;
  const currentState = await getConversationState(employeeId);
  const localRecord = getOrCreateLocalConversation(employeeId);
  const { threadId } = getEmployeeThreadScope(employeeId);

  const now = new Date();
  const nowIso = now.toISOString();
  const timeLabel = formatTimeLabel(now);
  const eventId = `${localRecord.id}-finished-${Date.now()}`;
  const eventText = `Atendimento encerrado por ${verifiedAnalyst.name} · ${timeLabel}`;

  const nextState: ConversationHandoffState = {
    ...currentState,
    mode: "resolved_by_agent",
    assignedAnalystId: verifiedAnalyst.id,
    assignedAnalystName: verifiedAnalyst.name,
    assignedTeam: verifiedAnalyst.team,
    unreadCount: 0,
    updatedAt: nowIso,
  };

  const memory = await getAgentMemory();
  await persistThreadState(memory, employeeId, nextState);
  await seedHistoricalMessagesIfThreadEmpty(memory, employeeId, localRecord);

  applyStateToLocal(localRecord, nextState);
  localRecord.messages = [
    ...localRecord.messages,
    {
      id: eventId,
      role: "system",
      text: eventText,
      createdAt: nowIso,
    },
  ];

  await saveMessageToMemory(memory, {
    id: eventId,
    threadId,
    resourceId: employeeId,
    role: "assistant",
    createdAt: now,
    content: {
      format: 2,
      parts: [{ type: "text", text: eventText }],
      metadata: {
        senderRole: "system",
      },
    },
  });

  return getSingleAnalystConversationView(employeeId);
}
