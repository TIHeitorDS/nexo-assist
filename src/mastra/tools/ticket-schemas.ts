import { z } from "zod";

export const TICKET_TYPES = ["INC", "REQ"] as const;

export const TICKET_CATEGORIES = [
  "Acesso",
  "Rede e VPN",
  "Hardware",
  "Software",
  "E-mail",
  "Outros",
] as const;

export const TICKET_PRIORITIES = ["critical", "high", "medium", "low"] as const;

export const TICKET_AFFECTED_SCOPES = [
  "self",
  "team",
  "company",
  "unknown",
] as const;

export const TICKET_CREATION_AFFECTED_SCOPES = [
  "self",
  "team",
  "company",
] as const;

export const TICKET_STATUSES = [
  "waiting_analyst",
  "in_progress",
  "approved",
  "resolved",
] as const;

export const TICKET_TONES = ["warning", "primary", "success", "neutral"] as const;

export const TICKET_STATUS_SCOPES = ["open", "resolved", "all"] as const;

export const HANDOFF_REASONS = [
  "employee_requested",
  "critical_incident",
  "overdue_ticket",
  "low_confidence",
] as const;

export const ticketTypeSchema = z.enum(TICKET_TYPES);
export const ticketCategorySchema = z.enum(TICKET_CATEGORIES);
export const ticketPrioritySchema = z.enum(TICKET_PRIORITIES);
export const ticketAffectedScopeSchema = z.enum(TICKET_AFFECTED_SCOPES);
export const ticketCreationAffectedScopeSchema = z.enum(
  TICKET_CREATION_AFFECTED_SCOPES,
);
export const ticketStatusSchema = z.enum(TICKET_STATUSES);
export const ticketToneSchema = z.enum(TICKET_TONES);
export const ticketStatusScopeSchema = z.enum(TICKET_STATUS_SCOPES);
export const handoffReasonSchema = z.enum(HANDOFF_REASONS);

export const ticketUpdateSchema = z.object({
  id: z.string(),
  author: z.enum(["employee", "agent", "analyst", "system"]),
  message: z.string(),
  createdAt: z.string(),
});

export const employeeTicketSchema = z.object({
  code: z.string(),
  type: ticketTypeSchema,
  typeLabel: z.string(),
  title: z.string(),
  description: z.string(),
  category: ticketCategorySchema,
  priority: ticketPrioritySchema,
  priorityLabel: z.string(),
  affected: ticketAffectedScopeSchema,
  affectedLabel: z.string(),
  status: ticketStatusSchema,
  statusLabel: z.string(),
  statusTone: ticketToneSchema,
  isOpen: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
  resolvedAt: z.string().nullable(),
  openedAt: z.string(),
  updatedAtLabel: z.string(),
  resolvedAtLabel: z.string().nullable(),
  slaLabel: z.string(),
  slaDueLabel: z.string().nullable(),
  slaBusinessHoursOnly: z.boolean(),
  isOverdue: z.boolean(),
  canReopen: z.boolean(),
  daysSinceResolved: z.number().int().nonnegative().nullable(),
  lastEvent: z.string(),
  lastEventTime: z.string(),
  assignedAnalystId: z.string().nullable(),
  assignedAnalystName: z.string().nullable(),
  assignedTeam: z.string().nullable(),
  updates: z.array(ticketUpdateSchema),
});

export const assignedAnalystSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  initials: z.string(),
  team: z.string(),
});

export const handoffRecordSchema = z.object({
  reason: handoffReasonSchema,
  reasonLabel: z.string(),
  summary: z.string(),
  agentConfidence: z.number().min(0).max(1).nullable(),
  ticketCode: z.string().nullable(),
  analyst: assignedAnalystSchema,
  expectedResponseLabel: z.string(),
  slaDeadlineLabel: z.string(),
  transferredAt: z.string(),
  transferredAtLabel: z.string(),
});

export const ticketDraftSchema = z.object({
  draftCode: z.string(),
  type: ticketTypeSchema,
  typeLabel: z.string(),
  title: z.string(),
  description: z.string(),
  category: ticketCategorySchema,
  priority: ticketPrioritySchema,
  priorityLabel: z.string(),
  affected: ticketCreationAffectedScopeSchema,
  affectedLabel: z.string(),
  slaLabel: z.string(),
  slaNote: z.string(),
  slaBusinessHoursOnly: z.boolean(),
  priorityReason: z.string(),
});

export const ticketUpdateDraftSchema = z.object({
  ticketCode: z.string(),
  type: ticketTypeSchema,
  typeLabel: z.string(),
  title: z.string(),
  category: ticketCategorySchema,
  isReopen: z.boolean(),
  currentStatusLabel: z.string(),
  nextStatusLabel: z.string(),
  additionalInfo: z.string(),
  currentPriority: ticketPrioritySchema,
  priority: ticketPrioritySchema,
  priorityChanged: z.boolean(),
  priorityLabel: z.string(),
  priorityReason: z.string().nullable(),
  currentAffected: ticketAffectedScopeSchema,
  affected: ticketAffectedScopeSchema,
  affectedLabel: z.string(),
  affectedChanged: z.boolean(),
  slaLabel: z.string(),
  slaNote: z.string(),
  slaBusinessHoursOnly: z.boolean(),
});

export const legacyResilienceSchema = z.object({
  attempts: z.number().int().positive(),
  recoveredFromOutage: z.boolean(),
  totalLatencyMs: z.number().nonnegative(),
});

export const ticketDraftResumeSchema = z.object({
  decision: z
    .enum(["confirm", "edit", "cancel"])
    .describe(
      "'confirm' quando o funcionário confirmar a operação do rascunho; 'edit' quando pedir alterações nos campos do rascunho; 'cancel' quando desistir.",
    ),
  editNotes: z
    .string()
    .trim()
    .min(1)
    .optional()
    .describe(
      "Alterações solicitadas pelo funcionário quando decision for 'edit'.",
    ),
});
