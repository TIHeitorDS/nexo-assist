import { getAvailableAnalyst } from "../data/employees-data";
import {
  REOPEN_WINDOW_DAYS,
  SERVICE_DESK_SLA_RULES,
  SERVICE_TICKET_TYPES,
} from "../data/service-desk-rules";
import { SERVICE_TICKETS } from "../data/tickets-data";
import type {
  AssignedAnalystSummary,
  EnrichedEmployeeTicket,
  HandoffReason,
  ServiceTicket,
  ServiceTicketCategory,
  ServiceTicketPriority,
  ServiceTicketType,
  TicketDraftData,
  TicketUpdateDraftData,
  TransferHandoffData,
} from "../types/definitions";

export type { EnrichedEmployeeTicket, TicketUpdateDraftData, TransferHandoffData };

export type EmployeeTicketStatusScope = "open" | "resolved" | "all";
export type CreateEmployeeTicketAffectedScope = "self" | "team" | "company";

export interface CreateTicketDraftInput {
  type: ServiceTicketType;
  title: string;
  description: string;
  category: ServiceTicketCategory;
  priority: ServiceTicketPriority;
  affected: CreateEmployeeTicketAffectedScope;
  affectedLabel?: string;
  priorityReason: string;
}

export interface CreatedTicketDraft extends TicketDraftData {
  typeLabel: string;
  priorityLabel: string;
  affected: CreateEmployeeTicketAffectedScope;
  affectedLabel: string;
  slaLabel: string;
  slaNote: string;
  slaBusinessHoursOnly: boolean;
  priorityReason: string;
}

export interface CreateEmployeeTicketParams extends CreateTicketDraftInput {
  employeeId: string;
  referenceDate?: Date;
}

export interface UpdateTicketDraftInput {
  ticketCode: string;
  additionalInfo: string;
  reopen?: boolean;
  priority?: ServiceTicketPriority;
  priorityReason?: string;
  affected?: CreateEmployeeTicketAffectedScope;
  affectedLabel?: string;
}

export interface UpdateEmployeeTicketParams extends UpdateTicketDraftInput {
  employeeId: string;
  referenceDate?: Date;
}

export type TicketUpdateFailureCode =
  | "not_found"
  | "reopen_window_expired"
  | "requires_reopen";

export type PrepareTicketUpdateResult =
  | {
      ok: true;
      draft: TicketUpdateDraftData;
    }
  | {
      ok: false;
      errorCode: TicketUpdateFailureCode;
      message: string;
    };

export type UpdateEmployeeTicketResult =
  | {
      ok: true;
      isReopen: boolean;
      draft: TicketUpdateDraftData;
      ticket: EnrichedEmployeeTicket;
    }
  | {
      ok: false;
      errorCode: TicketUpdateFailureCode;
      message: string;
    };

export interface GetEmployeeTicketsParams {
  employeeId: string;
  ticketCode?: string;
  statusScope?: EmployeeTicketStatusScope;
  category?: ServiceTicketCategory;
  referenceDate?: Date;
}

export interface EmployeeTicketsSummary {
  totalForEmployee: number;
  openCount: number;
  resolvedCount: number;
  overdueCount: number;
  reopenableCount: number;
  reopenWindowDays: number;
}

export interface GetEmployeeTicketsResult {
  filters: {
    ticketCode: string | null;
    statusScope: EmployeeTicketStatusScope;
    category: ServiceTicketCategory | null;
  };
  requestedCodeFound: boolean | null;
  summary: EmployeeTicketsSummary;
  returnedCount: number;
  tickets: EnrichedEmployeeTicket[];
}

export interface TransferTicketInput {
  reason: HandoffReason;
  summary: string;
  ticketCode?: string;
  agentConfidence?: number;
  preferredAnalystId?: string;
}

export interface TransferEmployeeTicketParams extends TransferTicketInput {
  employeeId: string;
  referenceDate?: Date;
}

export type TransferEmployeeTicketResult =
  | {
      ok: true;
      handoff: TransferHandoffData;
      ticket: EnrichedEmployeeTicket | null;
    }
  | {
      ok: false;
      errorCode: "not_found";
      message: string;
    };

export const HANDOFF_REASON_LABELS: Record<HandoffReason, string> = {
  employee_requested: "Solicitação do funcionário",
  critical_incident: "Incidente crítico (SLA 1h)",
  overdue_ticket: "Chamado com prazo vencido",
  low_confidence: "Baixa confiança do agente",
};

const DATASET_REFERENCE_DATE = new Date("2026-10-21T10:15:00-03:00");
const MS_PER_DAY = 1000 * 60 * 60 * 24;
const TICKET_STORE_SYMBOL = Symbol.for("nexo-assist.tickets-store");

const DEFAULT_AFFECTED_LABELS: Record<
  CreateEmployeeTicketAffectedScope,
  string
> = {
  self: "Somente você",
  team: "Minha equipe",
  company: "Toda a empresa",
};

const PRIORITY_LABELS: Record<ServiceTicketPriority, string> = {
  critical: "prioridade crítica",
  high: "prioridade alta",
  medium: "prioridade média",
  low: "prioridade baixa",
};

function cloneTicket(ticket: ServiceTicket): ServiceTicket {
  return {
    ...ticket,
    updates: ticket.updates.map((update) => ({ ...update })),
  };
}

function getTicketStore(): ServiceTicket[] {
  const globalStore = globalThis as typeof globalThis & {
    [TICKET_STORE_SYMBOL]?: ServiceTicket[];
  };

  if (!globalStore[TICKET_STORE_SYMBOL]) {
    globalStore[TICKET_STORE_SYMBOL] = SERVICE_TICKETS.map(cloneTicket);
  }

  return globalStore[TICKET_STORE_SYMBOL];
}

function formatTimeLabel(date: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/Sao_Paulo",
  }).format(date);
}

function formatSlaNote(priority: ServiceTicketPriority): string {
  const slaRule = SERVICE_DESK_SLA_RULES[priority];
  if (priority === "critical") {
    return `resposta em até ${slaRule.slaLabel} (plantão 24h)`;
  }

  return `resposta em até ${slaRule.slaLabel}`;
}

function getNextTicketCode(
  type: ServiceTicketType,
  tickets: readonly ServiceTicket[],
): `${ServiceTicketType}-${number}` {
  const fallbackBase = type === "INC" ? 20000 : 10000;
  const prefix = `${type}-`;

  let maxNumber = fallbackBase;
  for (const ticket of tickets) {
    if (!ticket.code.startsWith(prefix)) continue;
    const parsed = Number.parseInt(ticket.code.slice(prefix.length), 10);
    if (!Number.isNaN(parsed) && parsed > maxNumber) {
      maxNumber = parsed;
    }
  }

  return `${type}-${maxNumber + 1}`;
}

export function buildTicketDraft(
  input: CreateTicketDraftInput,
): CreatedTicketDraft {
  const slaRule = SERVICE_DESK_SLA_RULES[input.priority];
  const typeInfo = SERVICE_TICKET_TYPES[input.type];
  const normalizedAffectedLabel =
    input.affectedLabel?.trim() || DEFAULT_AFFECTED_LABELS[input.affected];

  return {
    draftCode: `Rascunho · ${input.type}`,
    type: input.type,
    typeLabel: typeInfo.label,
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category,
    priority: input.priority,
    priorityLabel: PRIORITY_LABELS[input.priority],
    affected: input.affected,
    affectedLabel: normalizedAffectedLabel,
    slaLabel: slaRule.slaLabel,
    slaNote: formatSlaNote(input.priority),
    slaBusinessHoursOnly: slaRule.businessHoursOnly,
    priorityReason: input.priorityReason.trim(),
  };
}

function normalizeTicketCode(code?: string): string | null {
  const trimmed = code?.trim();
  return trimmed ? trimmed.toUpperCase() : null;
}

function resolveReopenMetadata(
  ticket: ServiceTicket,
  explicitReferenceDate?: Date,
): { canReopen: boolean; daysSinceResolved: number | null } {
  if (ticket.status !== "resolved" || !ticket.resolvedAt) {
    return { canReopen: false, daysSinceResolved: null };
  }

  const resolvedDate = new Date(ticket.resolvedAt);
  if (Number.isNaN(resolvedDate.getTime())) {
    return { canReopen: false, daysSinceResolved: null };
  }

  const referenceDate =
    explicitReferenceDate ??
    (resolvedDate.getTime() <= DATASET_REFERENCE_DATE.getTime()
      ? DATASET_REFERENCE_DATE
      : new Date());

  const diffDays = Math.max(
    0,
    Math.floor((referenceDate.getTime() - resolvedDate.getTime()) / MS_PER_DAY),
  );

  return {
    canReopen: diffDays <= REOPEN_WINDOW_DAYS,
    daysSinceResolved: diffDays,
  };
}

function enrichTicket(
  ticket: ServiceTicket,
  referenceDate?: Date,
): EnrichedEmployeeTicket {
  const slaRule = SERVICE_DESK_SLA_RULES[ticket.priority];
  const typeInfo = SERVICE_TICKET_TYPES[ticket.type];
  const isOpen = ticket.status !== "resolved";
  const { canReopen, daysSinceResolved } = resolveReopenMetadata(
    ticket,
    referenceDate,
  );

  const { employeeId: _employeeId, ...ticketBase } = ticket;
  void _employeeId;

  return {
    ...ticketBase,
    typeLabel: typeInfo.label,
    isOpen,
    resolvedAt: ticket.resolvedAt ?? null,
    resolvedAtLabel: ticket.resolvedAtLabel ?? null,
    slaLabel: slaRule.slaLabel,
    slaDueLabel: ticket.slaDueLabel ?? null,
    slaBusinessHoursOnly: slaRule.businessHoursOnly,
    canReopen,
    daysSinceResolved,
    assignedAnalystId: ticket.assignedAnalystId ?? null,
    assignedAnalystName: ticket.assignedAnalystName ?? null,
    assignedTeam: ticket.assignedTeam ?? null,
    updates: ticket.updates.map((update) => ({ ...update })),
  };
}

function compareTicketsRecency(
  a: EnrichedEmployeeTicket,
  b: EnrichedEmployeeTicket,
): number {
  if (a.isOpen !== b.isOpen) {
    return a.isOpen ? -1 : 1;
  }

  const bTime = Date.parse(b.createdAt);
  const aTime = Date.parse(a.createdAt);
  if (!Number.isNaN(bTime) && !Number.isNaN(aTime) && bTime !== aTime) {
    return bTime - aTime;
  }

  return b.code.localeCompare(a.code);
}

/**
 * Camada de acesso aos chamados de um funcionário autenticado.
 * Sempre filtra por employeeId antes de qualquer outro critério para garantir
 * que chamados de outros funcionários nunca sejam expostos ou confirmados.
 * Hoje lê e grava os dados em memória (inicializados a partir de SERVICE_TICKETS);
 * em uma futura migração para banco de dados (ex.: LibSQL/Postgres), basta substituir esta camada.
 */
export async function getEmployeeTickets(
  params: GetEmployeeTicketsParams,
  source: readonly ServiceTicket[] = getTicketStore(),
): Promise<GetEmployeeTicketsResult> {
  const {
    employeeId,
    statusScope = "all",
    category,
    referenceDate,
  } = params;
  const normalizedCode = normalizeTicketCode(params.ticketCode);

  const employeeTickets = source
    .filter((ticket) => ticket.employeeId === employeeId)
    .map((ticket) => enrichTicket(ticket, referenceDate))
    .sort(compareTicketsRecency);

  const openCount = employeeTickets.filter((ticket) => ticket.isOpen).length;
  const resolvedCount = employeeTickets.length - openCount;
  const overdueCount = employeeTickets.filter(
    (ticket) => ticket.isOpen && ticket.isOverdue,
  ).length;
  const reopenableCount = employeeTickets.filter(
    (ticket) => ticket.canReopen,
  ).length;

  let filtered = employeeTickets;

  if (normalizedCode) {
    filtered = filtered.filter(
      (ticket) => ticket.code.toUpperCase() === normalizedCode,
    );
  } else {
    if (statusScope === "open") {
      filtered = filtered.filter((ticket) => ticket.isOpen);
    } else if (statusScope === "resolved") {
      filtered = filtered.filter((ticket) => !ticket.isOpen);
    }

    if (category) {
      filtered = filtered.filter((ticket) => ticket.category === category);
    }
  }

  return {
    filters: {
      ticketCode: normalizedCode,
      statusScope,
      category: category ?? null,
    },
    requestedCodeFound: normalizedCode ? filtered.length > 0 : null,
    summary: {
      totalForEmployee: employeeTickets.length,
      openCount,
      resolvedCount,
      overdueCount,
      reopenableCount,
      reopenWindowDays: REOPEN_WINDOW_DAYS,
    },
    returnedCount: filtered.length,
    tickets: filtered,
  };
}

/**
 * Cria um novo chamado vinculado exclusivamente ao funcionário autenticado
 * na store em memória (pronta para troca futura por persistência em banco).
 */
export async function createEmployeeTicket(
  params: CreateEmployeeTicketParams,
  targetStore: ServiceTicket[] = getTicketStore(),
): Promise<EnrichedEmployeeTicket> {
  const { employeeId, referenceDate } = params;
  const draft = buildTicketDraft(params);
  const now = referenceDate ?? new Date();
  const isoNow = now.toISOString();
  const timeLabel = formatTimeLabel(now);
  const code = getNextTicketCode(draft.type, targetStore);
  const numericSuffix = code.split("-")[1] ?? String(Date.now());

  const newTicket: ServiceTicket = {
    code,
    employeeId,
    type: draft.type,
    title: draft.title,
    description: draft.description,
    category: draft.category,
    priority: draft.priority,
    priorityLabel: draft.priorityLabel,
    affected: draft.affected,
    affectedLabel: draft.affectedLabel,
    status: "waiting_analyst",
    statusLabel: "Aguardando analista",
    statusTone: "warning",
    createdAt: isoNow,
    updatedAt: isoNow,
    openedAt: `Hoje, ${timeLabel}`,
    updatedAtLabel: "agora",
    slaDueLabel: draft.slaNote,
    isOverdue: false,
    lastEvent: "Chamado criado pelo Nexo Assist",
    lastEventTime: timeLabel,
    updates: [
      {
        id: `upd-${numericSuffix}-1`,
        author: "agent",
        message: "Chamado aberto após confirmação do funcionário.",
        createdAt: isoNow,
      },
    ],
  };

  targetStore.push(newTicket);

  return enrichTicket(newTicket, now);
}

/**
 * Valida pertencimento e elegibilidade de atualização/reabertura de um chamado
 * do funcionário autenticado e monta o rascunho para confirmação antes de gravar.
 */
export async function prepareTicketUpdateDraft(
  params: UpdateEmployeeTicketParams,
  source: readonly ServiceTicket[] = getTicketStore(),
): Promise<PrepareTicketUpdateResult> {
  const { employeeId, referenceDate } = params;
  const normalizedCode = normalizeTicketCode(params.ticketCode);

  const ticket = normalizedCode
    ? source.find(
        (item) =>
          item.employeeId === employeeId &&
          item.code.toUpperCase() === normalizedCode,
      )
    : undefined;

  if (!ticket) {
    return {
      ok: false,
      errorCode: "not_found",
      message:
        "Não encontrei esse chamado na conta do funcionário autenticado.",
    };
  }

  let isReopen = false;
  if (ticket.status === "resolved") {
    const { canReopen, daysSinceResolved } = resolveReopenMetadata(
      ticket,
      referenceDate,
    );

    if (!canReopen) {
      const daysText =
        daysSinceResolved !== null
          ? `há ${daysSinceResolved} dias`
          : `há mais de ${REOPEN_WINDOW_DAYS} dias`;

      return {
        ok: false,
        errorCode: "reopen_window_expired",
        message: `O chamado ${ticket.code} foi resolvido ${daysText} e ultrapassou o limite de ${REOPEN_WINDOW_DAYS} dias para reabertura. É necessário abrir um novo chamado.`,
      };
    }

    if (!params.reopen) {
      return {
        ok: false,
        errorCode: "requires_reopen",
        message: `O chamado ${ticket.code} está resolvido, mas ainda pode ser reaberto (dentro da janela de ${REOPEN_WINDOW_DAYS} dias). Reenvie com reopen: true para montar o rascunho de reabertura.`,
      };
    }

    isReopen = true;
  }

  const nextPriority = params.priority ?? ticket.priority;
  const priorityChanged = nextPriority !== ticket.priority;
  const nextAffected = params.affected ?? ticket.affected;
  const normalizedAffectedLabel =
    params.affectedLabel?.trim() ||
    (params.affected
      ? DEFAULT_AFFECTED_LABELS[params.affected]
      : ticket.affectedLabel);
  const affectedChanged =
    nextAffected !== ticket.affected ||
    normalizedAffectedLabel !== ticket.affectedLabel;

  const slaRule = SERVICE_DESK_SLA_RULES[nextPriority];
  const typeInfo = SERVICE_TICKET_TYPES[ticket.type];

  return {
    ok: true,
    draft: {
      ticketCode: ticket.code,
      type: ticket.type,
      typeLabel: typeInfo.label,
      title: ticket.title,
      category: ticket.category,
      isReopen,
      currentStatusLabel: ticket.statusLabel,
      nextStatusLabel: isReopen ? "Aguardando analista" : ticket.statusLabel,
      additionalInfo: params.additionalInfo.trim(),
      currentPriority: ticket.priority,
      priority: nextPriority,
      priorityChanged,
      priorityLabel: PRIORITY_LABELS[nextPriority],
      priorityReason: params.priorityReason?.trim() || null,
      currentAffected: ticket.affected,
      affected: nextAffected,
      affectedLabel: normalizedAffectedLabel,
      affectedChanged,
      slaLabel: slaRule.slaLabel,
      slaNote: formatSlaNote(nextPriority),
      slaBusinessHoursOnly: slaRule.businessHoursOnly,
    },
  };
}

/**
 * Atualiza (ou reabre, se resolvido há até 7 dias) um chamado pertencente
 * exclusivamente ao funcionário autenticado na store em memória.
 */
export async function updateEmployeeTicket(
  params: UpdateEmployeeTicketParams,
  targetStore: ServiceTicket[] = getTicketStore(),
): Promise<UpdateEmployeeTicketResult> {
  const prepared = await prepareTicketUpdateDraft(params, targetStore);
  if (!prepared.ok) {
    return prepared;
  }

  const ticket = targetStore.find(
    (item) =>
      item.employeeId === params.employeeId &&
      item.code === prepared.draft.ticketCode,
  );

  if (!ticket) {
    return {
      ok: false,
      errorCode: "not_found",
      message:
        "Não encontrei esse chamado na conta do funcionário autenticado.",
    };
  }

  const now = params.referenceDate ?? new Date();
  const isoNow = now.toISOString();
  const timeLabel = formatTimeLabel(now);
  const numericSuffix = ticket.code.split("-")[1] ?? String(Date.now());

  ticket.updates = [
    ...ticket.updates,
    {
      id: `upd-${numericSuffix}-${ticket.updates.length + 1}`,
      author: "employee",
      message: prepared.draft.additionalInfo,
      createdAt: isoNow,
    },
  ];
  ticket.updatedAt = isoNow;
  ticket.updatedAtLabel = "agora";
  ticket.lastEventTime = timeLabel;

  if (prepared.draft.priorityChanged) {
    ticket.priority = prepared.draft.priority;
    ticket.priorityLabel = prepared.draft.priorityLabel;
    if (!ticket.isOverdue) {
      ticket.slaDueLabel = prepared.draft.slaNote;
    }
  }

  if (prepared.draft.affectedChanged) {
    ticket.affected = prepared.draft.affected;
    ticket.affectedLabel = prepared.draft.affectedLabel;
  }

  if (prepared.draft.isReopen) {
    ticket.status = "waiting_analyst";
    ticket.statusLabel = "Aguardando analista";
    ticket.statusTone = "warning";
    delete ticket.resolvedAt;
    delete ticket.resolvedAtLabel;
    ticket.isOverdue = false;
    ticket.slaDueLabel = prepared.draft.slaNote;
    ticket.lastEvent = "Chamado reaberto pelo funcionário via Nexo Assist";
  } else {
    ticket.lastEvent = "Complementado pelo funcionário via Nexo Assist";
  }

  return {
    ok: true,
    isReopen: prepared.draft.isReopen,
    draft: prepared.draft,
    ticket: enrichTicket(ticket, now),
  };
}

/**
 * Retorna todos os chamados da store viva para exibição no console do analista.
 */
export async function listAllTickets(
  source: readonly ServiceTicket[] = getTicketStore(),
): Promise<ServiceTicket[]> {
  return source.map(cloneTicket);
}

/**
 * Transfere um atendimento (com ou sem chamado vinculado) para um analista
 * existente em data/employees-data.ts, atualizando o chamado na store quando
 * um ticketCode pertencente ao funcionário autenticado for informado.
 */
export async function transferEmployeeTicket(
  params: TransferEmployeeTicketParams,
  targetStore: ServiceTicket[] = getTicketStore(),
): Promise<TransferEmployeeTicketResult> {
  const { employeeId, reason, referenceDate } = params;
  const trimmedSummary = params.summary.trim();
  const normalizedCode = normalizeTicketCode(params.ticketCode);

  let ticket: ServiceTicket | undefined;
  if (normalizedCode) {
    ticket = targetStore.find(
      (item) =>
        item.employeeId === employeeId &&
        item.code.toUpperCase() === normalizedCode,
    );

    if (!ticket) {
      return {
        ok: false,
        errorCode: "not_found",
        message:
          "Não encontrei esse chamado na conta do funcionário autenticado.",
      };
    }
  }

  const analystProfile = getAvailableAnalyst(params.preferredAnalystId);
  const analyst: AssignedAnalystSummary = {
    id: analystProfile.id,
    name: analystProfile.name,
    email: analystProfile.email,
    initials: analystProfile.initials,
    team: analystProfile.team,
  };

  const now = referenceDate ?? new Date();
  const isoNow = now.toISOString();
  const timeLabel = formatTimeLabel(now);
  const isCritical =
    reason === "critical_incident" || ticket?.priority === "critical";
  const slaHours = isCritical ? 1 : 2;
  const expectedResponseLabel = isCritical
    ? "em até 1 hora (plantão 24h)"
    : "em até 2 horas úteis";
  const deadlineDate = new Date(now.getTime() + slaHours * 60 * 60 * 1000);
  const slaDeadlineLabel = `até ${formatTimeLabel(deadlineDate)}`;

  const normalizedConfidence =
    typeof params.agentConfidence === "number" &&
    Number.isFinite(params.agentConfidence)
      ? Math.round(Math.min(1, Math.max(0, params.agentConfidence)) * 100) / 100
      : null;

  const reasonLabel = HANDOFF_REASON_LABELS[reason];

  if (ticket) {
    const numericSuffix = ticket.code.split("-")[1] ?? String(Date.now());
    const confidenceNote =
      normalizedConfidence !== null
        ? ` (confiança ${Math.round(normalizedConfidence * 100)}%)`
        : "";

    if (ticket.status !== "resolved") {
      ticket.status = "waiting_analyst";
      ticket.statusLabel = "Aguardando analista";
      ticket.statusTone = "warning";
    }

    ticket.assignedAnalystId = analyst.id;
    ticket.assignedAnalystName = analyst.name;
    ticket.assignedTeam = analyst.team;
    ticket.updatedAt = isoNow;
    ticket.updatedAtLabel = "agora";
    ticket.lastEventTime = timeLabel;
    ticket.lastEvent =
      reason === "low_confidence" && normalizedConfidence !== null
        ? `Agent solicitou apoio de ${analyst.name}${confidenceNote}`
        : `Transferido para ${analyst.name} (${analyst.team})`;
    ticket.updates = [
      ...ticket.updates,
      {
        id: `upd-${numericSuffix}-${ticket.updates.length + 1}`,
        author: "agent",
        message: `Transferido para ${analyst.name} (${analyst.team}) — ${reasonLabel}${confidenceNote}. Resumo: ${trimmedSummary}`,
        createdAt: isoNow,
      },
    ];
  }

  const handoff: TransferHandoffData = {
    reason,
    reasonLabel,
    summary: trimmedSummary,
    agentConfidence: normalizedConfidence,
    ticketCode: ticket ? ticket.code : null,
    analyst,
    expectedResponseLabel,
    slaDeadlineLabel,
    transferredAt: isoNow,
    transferredAtLabel: `Hoje, ${timeLabel}`,
  };

  return {
    ok: true,
    handoff,
    ticket: ticket ? enrichTicket(ticket, now) : null,
  };
}
