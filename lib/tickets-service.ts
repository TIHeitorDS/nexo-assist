import {
  REOPEN_WINDOW_DAYS,
  SERVICE_DESK_SLA_RULES,
  SERVICE_TICKET_TYPES,
} from "../data/service-desk-rules";
import { SERVICE_TICKETS } from "../data/tickets-data";
import type {
  ServiceTicket,
  ServiceTicketAffectedScope,
  ServiceTicketCategory,
  ServiceTicketPriority,
  ServiceTicketStatus,
  ServiceTicketType,
  ServiceTicketUpdate,
  TicketTone,
} from "../types/definitions";

export type EmployeeTicketStatusScope = "open" | "resolved" | "all";

export interface GetEmployeeTicketsParams {
  employeeId: string;
  ticketCode?: string;
  statusScope?: EmployeeTicketStatusScope;
  category?: ServiceTicketCategory;
  referenceDate?: Date;
}

export interface EnrichedEmployeeTicket {
  code: string;
  type: ServiceTicketType;
  typeLabel: string;
  title: string;
  description: string;
  category: ServiceTicketCategory;
  priority: ServiceTicketPriority;
  priorityLabel: string;
  affected: ServiceTicketAffectedScope;
  affectedLabel: string;
  status: ServiceTicketStatus;
  statusLabel: string;
  statusTone: TicketTone;
  isOpen: boolean;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  openedAt: string;
  updatedAtLabel: string;
  resolvedAtLabel: string | null;
  slaLabel: string;
  slaDueLabel: string | null;
  slaBusinessHoursOnly: boolean;
  isOverdue: boolean;
  canReopen: boolean;
  daysSinceResolved: number | null;
  lastEvent: string;
  lastEventTime: string;
  updates: ServiceTicketUpdate[];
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

const DATASET_REFERENCE_DATE = new Date("2026-10-21T10:15:00-03:00");
const MS_PER_DAY = 1000 * 60 * 60 * 24;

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

  return {
    code: ticket.code,
    type: ticket.type,
    typeLabel: typeInfo.label,
    title: ticket.title,
    description: ticket.description,
    category: ticket.category,
    priority: ticket.priority,
    priorityLabel: ticket.priorityLabel,
    affected: ticket.affected,
    affectedLabel: ticket.affectedLabel,
    status: ticket.status,
    statusLabel: ticket.statusLabel,
    statusTone: ticket.statusTone,
    isOpen,
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
    resolvedAt: ticket.resolvedAt ?? null,
    openedAt: ticket.openedAt,
    updatedAtLabel: ticket.updatedAtLabel,
    resolvedAtLabel: ticket.resolvedAtLabel ?? null,
    slaLabel: slaRule.slaLabel,
    slaDueLabel: ticket.slaDueLabel ?? null,
    slaBusinessHoursOnly: slaRule.businessHoursOnly,
    isOverdue: ticket.isOverdue,
    canReopen,
    daysSinceResolved,
    lastEvent: ticket.lastEvent,
    lastEventTime: ticket.lastEventTime,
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
 * Hoje lê os dados em memória (SERVICE_TICKETS); em uma futura migração
 * para banco de dados (ex.: LibSQL/Postgres), basta substituir esta função.
 */
export async function getEmployeeTickets(
  params: GetEmployeeTicketsParams,
  source: readonly ServiceTicket[] = SERVICE_TICKETS,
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
