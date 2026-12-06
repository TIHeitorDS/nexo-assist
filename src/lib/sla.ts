import { SERVICE_DESK_SLA_RULES } from "@/src/data/service-desk-rules";
import type { ServiceTicket } from "@/src/types/definitions";

export const DATASET_REFERENCE_DATE = new Date("2026-10-21T10:15:00-03:00");

const SAO_PAULO_OFFSET_MS = -3 * 60 * 60 * 1000;
const BUSINESS_START_HOUR = 8;
const BUSINESS_END_HOUR = 18;
const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

export interface TicketSlaEvaluation {
  isOverdue: boolean;
  slaDueLabel: string | null;
  deadlineIso: string | null;
}

/**
 * Converte um instante UTC para relógio de parede em America/Sao_Paulo (UTC-3),
 * permitindo operações determinísticas de dia da semana e hora comercial sem
 * depender do fuso horário do servidor.
 */
function toSaoPauloWallClock(utcMs: number): Date {
  return new Date(utcMs + SAO_PAULO_OFFSET_MS);
}

function fromSaoPauloWallClock(wallMs: number): number {
  return wallMs - SAO_PAULO_OFFSET_MS;
}

function advanceToNextBusinessStart(wallMs: number): number {
  const cursor = new Date(wallMs);
  cursor.setUTCHours(BUSINESS_START_HOUR, 0, 0, 0);

  let day = cursor.getUTCDay();
  while (day === 0 || day === 6) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    day = cursor.getUTCDay();
  }

  return cursor.getTime();
}

/**
 * Soma horas úteis (seg–sex, 08h–18h America/Sao_Paulo) a partir de um instante UTC.
 */
export function addBusinessHours(startDate: Date, businessHours: number): Date {
  let remainingMs = Math.max(0, businessHours * MS_PER_HOUR);
  let wallMs = toSaoPauloWallClock(startDate.getTime()).getTime();

  while (remainingMs > 0) {
    const current = new Date(wallMs);
    const day = current.getUTCDay();

    if (day === 0 || day === 6) {
      wallMs = advanceToNextBusinessStart(wallMs + MS_PER_DAY);
      continue;
    }

    const dayStart = Date.UTC(
      current.getUTCFullYear(),
      current.getUTCMonth(),
      current.getUTCDate(),
      BUSINESS_START_HOUR,
      0,
      0,
      0,
    );
    const dayEnd = Date.UTC(
      current.getUTCFullYear(),
      current.getUTCMonth(),
      current.getUTCDate(),
      BUSINESS_END_HOUR,
      0,
      0,
      0,
    );

    if (wallMs < dayStart) {
      wallMs = dayStart;
    } else if (wallMs >= dayEnd) {
      wallMs = advanceToNextBusinessStart(dayStart + MS_PER_DAY);
      continue;
    }

    const availableTodayMs = dayEnd - wallMs;
    if (remainingMs <= availableTodayMs) {
      wallMs += remainingMs;
      remainingMs = 0;
    } else {
      remainingMs -= availableTodayMs;
      wallMs = advanceToNextBusinessStart(dayStart + MS_PER_DAY);
    }
  }

  return new Date(fromSaoPauloWallClock(wallMs));
}

export function resolveReferenceDateForTicket(
  timestampIso: string,
  explicitReferenceDate?: Date,
): Date {
  if (explicitReferenceDate) return explicitReferenceDate;
  const parsed = Date.parse(timestampIso);
  if (!Number.isNaN(parsed) && parsed <= DATASET_REFERENCE_DATE.getTime()) {
    return DATASET_REFERENCE_DATE;
  }
  return new Date();
}

/**
 * Avalia dinamicamente o SLA de um chamado com base na última atualização
 * (`updatedAt`), seguindo a política do service desk: o prazo vale para a
 * primeira resposta e para cada atualização; passado o prazo, está vencido.
 */
export function evaluateTicketSla(
  ticket: Pick<
    ServiceTicket,
    "status" | "priority" | "updatedAt" | "slaDueLabel"
  >,
  explicitReferenceDate?: Date,
): TicketSlaEvaluation {
  if (ticket.status === "resolved") {
    return {
      isOverdue: false,
      slaDueLabel: ticket.slaDueLabel ?? null,
      deadlineIso: null,
    };
  }

  const slaRule = SERVICE_DESK_SLA_RULES[ticket.priority];
  const baseDate = new Date(ticket.updatedAt);

  if (Number.isNaN(baseDate.getTime())) {
    return {
      isOverdue: false,
      slaDueLabel: ticket.slaDueLabel ?? `resposta em até ${slaRule.slaLabel}`,
      deadlineIso: null,
    };
  }

  const referenceDate = resolveReferenceDateForTicket(
    ticket.updatedAt,
    explicitReferenceDate,
  );
  const deadline = slaRule.businessHoursOnly
    ? addBusinessHours(baseDate, slaRule.slaHours)
    : new Date(baseDate.getTime() + slaRule.slaHours * MS_PER_HOUR);

  const isOverdue = referenceDate.getTime() > deadline.getTime();
  const slaDueLabel = isOverdue
    ? `Prazo vencido (${slaRule.slaLabel})`
    : ticket.priority === "critical"
      ? `resposta em até ${slaRule.slaLabel} (plantão 24h)`
      : `dentro do prazo (${slaRule.slaLabel})`;

  return {
    isOverdue,
    slaDueLabel,
    deadlineIso: deadline.toISOString(),
  };
}
