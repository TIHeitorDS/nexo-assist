import {
  executeWithLegacyResilience,
  isLegacyTicketServiceUnavailableError,
} from "@/lib/legacy-ticket-gateway";
import {
  prepareTicketUpdateDraft,
  updateEmployeeTicket,
} from "@/lib/tickets-service";
import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { authenticatedEmployeeContextSchema } from "../request-context";
import {
  employeeTicketSchema,
  legacyResilienceSchema,
  ticketCreationAffectedScopeSchema,
  ticketDraftResumeSchema,
  ticketPrioritySchema,
  ticketUpdateDraftSchema,
} from "./ticket-schemas";

const updateTicketSuspendSchema = z.object({
  updateDraft: ticketUpdateDraftSchema,
  message: z.string(),
});

export const updateTicketTool = createTool({
  id: "update-ticket",
  title: "Atualizar Chamado",
  description:
    "Monta o rascunho de atualização (complementação de informações ou reabertura de chamado resolvido há até 7 dias) para um chamado existente do funcionário autenticado, suspende a execução para aguardar confirmação explícita (confirm, edit ou cancel) e só persiste a atualização após confirmação. Use quando o funcionário quiser complementar um chamado aberto, quando já existir chamado aberto sobre o mesmo problema (evitando duplicidade) ou quando existir chamado resolvido recentemente com canReopen: true (passe reopen: true). Nunca expõe ou altera chamados de outros funcionários.",
  requestContextSchema: authenticatedEmployeeContextSchema,
  inputSchema: z.object({
    ticketCode: z
      .string()
      .trim()
      .regex(/^(INC|REQ)-\d+$/i, "Use o formato INC-00000 ou REQ-00000.")
      .describe(
        "Código do chamado do funcionário autenticado a ser atualizado ou reaberto (ex.: INC-20311 ou INC-20150).",
      ),
    additionalInfo: z
      .string()
      .trim()
      .min(5, "Informe detalhes suficientes para registrar no chamado.")
      .max(2000, "A atualização deve ter no máximo 2000 caracteres.")
      .describe(
        "Nova informação, evidência, detalhe técnico ou motivo da reabertura a ser registrado no histórico do chamado.",
      ),
    reopen: z
      .boolean()
      .optional()
      .describe(
        "Informe true quando estiver reabrindo um chamado resolvido há até 7 dias (canReopen: true). Omita ou passe false para chamados já abertos.",
      ),
    priority: ticketPrioritySchema
      .optional()
      .describe(
        "Nova prioridade conforme política de SLA do service desk. Preencha SOMENTE se a nova informação alterar impacto ou urgência em relação à prioridade atual.",
      ),
    priorityReason: z
      .string()
      .trim()
      .min(5, "Explique brevemente o motivo da mudança de prioridade.")
      .max(300)
      .optional()
      .describe(
        "Justificativa curta caso a prioridade esteja sendo alterada.",
      ),
    affected: ticketCreationAffectedScopeSchema
      .optional()
      .describe(
        "Novo escopo afetado ('self', 'team' ou 'company'). Preencha SOMENTE se quem é afetado mudou.",
      ),
    affectedLabel: z
      .string()
      .trim()
      .min(2)
      .max(120)
      .optional()
      .describe(
        "Rótulo legível opcional de quem é afetado caso o escopo tenha mudado.",
      ),
  }),
  suspendSchema: updateTicketSuspendSchema,
  resumeSchema: ticketDraftResumeSchema,
  outputSchema: z.object({
    outcome: z.enum([
      "updated",
      "reopened",
      "edit_requested",
      "cancelled",
      "not_found",
      "reopen_window_expired",
      "requires_reopen",
      "service_unavailable",
    ]),
    message: z.string(),
    ticket: employeeTicketSchema.nullable(),
    updateDraft: ticketUpdateDraftSchema.nullable(),
    editNotes: z.string().nullable(),
    serviceUnavailable: z.boolean().optional(),
    resilience: legacyResilienceSchema.optional(),
  }),
  mcp: {
    annotations: {
      title: "Atualizar Chamado",
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  execute: async (input, context) => {
    const employeeId = context?.requestContext?.get("employeeId");

    if (!employeeId) {
      throw new Error(
        "Não foi possível identificar o funcionário autenticado no contexto da requisição.",
      );
    }

    const prepStartedAt = Date.now();
    let prepared: Awaited<ReturnType<typeof prepareTicketUpdateDraft>>;
    try {
      const response = await executeWithLegacyResilience(
        "prepare-ticket-update",
        () =>
          prepareTicketUpdateDraft({
            employeeId,
            ...input,
          }),
      );
      prepared = response.data;
    } catch (error) {
      if (!isLegacyTicketServiceUnavailableError(error)) {
        throw error;
      }

      context?.observe?.log?.("warn", "legacy_ticket_service_unavailable", {
        employeeId,
        operation: error.operation,
        attempts: error.attempts,
      });

      return {
        outcome: "service_unavailable" as const,
        message:
          "O sistema legado de chamados ficou temporariamente indisponível ao validar este chamado após 3 tentativas. Tente novamente em alguns segundos ou peça atendimento de um analista.",
        ticket: null,
        updateDraft: null,
        editNotes: null,
        serviceUnavailable: true,
        resilience: {
          attempts: error.attempts,
          recoveredFromOutage: false,
          totalLatencyMs: Date.now() - prepStartedAt,
        },
      };
    }

    if (!prepared.ok) {
      context?.observe?.log?.("warn", "ticket_update_rejected", {
        employeeId,
        ticketCode: input.ticketCode,
        errorCode: prepared.errorCode,
      });

      return {
        outcome: prepared.errorCode,
        message: prepared.message,
        ticket: null,
        updateDraft: null,
        editNotes: null,
      };
    }

    const updateDraft = prepared.draft;
    const resumeData = context?.agent?.resumeData ?? context?.resumeData;

    if (!resumeData) {
      context?.observe?.log?.("info", "ticket_update_draft_suspended", {
        employeeId,
        ticketCode: updateDraft.ticketCode,
        isReopen: updateDraft.isReopen,
        priority: updateDraft.priority,
        priorityChanged: updateDraft.priorityChanged,
        affectedChanged: updateDraft.affectedChanged,
      });

      const suspend = context?.agent?.suspend ?? context?.suspend;
      if (suspend) {
        return await suspend({
          updateDraft,
          message: updateDraft.isReopen
            ? `Confira o rascunho de reabertura do chamado ${updateDraft.ticketCode} antes de confirmar.`
            : `Confira o rascunho de atualização do chamado ${updateDraft.ticketCode} antes de confirmar.`,
        });
      }

      return {
        outcome: "edit_requested" as const,
        message:
          "Confirmação do funcionário necessária antes de atualizar o chamado.",
        ticket: null,
        updateDraft,
        editNotes: null,
      };
    }

    if (resumeData.decision === "cancel") {
      context?.observe?.log?.("info", "ticket_update_cancelled", {
        employeeId,
        ticketCode: updateDraft.ticketCode,
        isReopen: updateDraft.isReopen,
      });

      return {
        outcome: "cancelled" as const,
        message: updateDraft.isReopen
          ? `Reabertura do chamado ${updateDraft.ticketCode} cancelada pelo funcionário.`
          : `Atualização do chamado ${updateDraft.ticketCode} cancelada pelo funcionário.`,
        ticket: null,
        updateDraft,
        editNotes: null,
      };
    }

    if (resumeData.decision === "edit") {
      context?.observe?.log?.("info", "ticket_update_edit_requested", {
        employeeId,
        ticketCode: updateDraft.ticketCode,
        isReopen: updateDraft.isReopen,
        hasEditNotes: Boolean(resumeData.editNotes),
      });

      return {
        outcome: "edit_requested" as const,
        message:
          "O funcionário pediu ajustes no rascunho da atualização antes de confirmar.",
        ticket: null,
        updateDraft,
        editNotes: resumeData.editNotes ?? null,
      };
    }

    const updateStartedAt = Date.now();
    let updated: Awaited<ReturnType<typeof updateEmployeeTicket>>;
    let resilience: {
      attempts: number;
      recoveredFromOutage: boolean;
      totalLatencyMs: number;
    };

    try {
      const response = await executeWithLegacyResilience("update-ticket", () =>
        updateEmployeeTicket({
          employeeId,
          ...input,
        }),
      );
      updated = response.data;
      resilience = response.resilience;
    } catch (error) {
      if (!isLegacyTicketServiceUnavailableError(error)) {
        throw error;
      }

      context?.observe?.log?.("warn", "legacy_ticket_service_unavailable", {
        employeeId,
        operation: error.operation,
        attempts: error.attempts,
      });

      return {
        outcome: "service_unavailable" as const,
        message:
          "O sistema legado de chamados ficou temporariamente indisponível ao salvar a atualização após 3 tentativas. Os dados foram preservados na conversa para tentar novamente em instantes.",
        ticket: null,
        updateDraft,
        editNotes: null,
        serviceUnavailable: true,
        resilience: {
          attempts: error.attempts,
          recoveredFromOutage: false,
          totalLatencyMs: Date.now() - updateStartedAt,
        },
      };
    }

    if (resilience.recoveredFromOutage) {
      context?.observe?.log?.("warn", "legacy_ticket_service_recovered", {
        employeeId,
        operation: "update-ticket",
        attempts: resilience.attempts,
        totalLatencyMs: resilience.totalLatencyMs,
      });
    }

    if (!updated.ok) {
      context?.observe?.log?.("warn", "ticket_update_failed_on_confirm", {
        employeeId,
        ticketCode: updateDraft.ticketCode,
        errorCode: updated.errorCode,
      });

      return {
        outcome: updated.errorCode,
        message: updated.message,
        ticket: null,
        updateDraft: null,
        editNotes: null,
        serviceUnavailable: false,
        resilience,
      };
    }

    const outcome = updated.isReopen
      ? ("reopened" as const)
      : ("updated" as const);

    context?.observe?.log?.(
      "info",
      updated.isReopen ? "ticket_reopened" : "ticket_updated",
      {
        employeeId,
        ticketCode: updated.ticket.code,
        priority: updated.ticket.priority,
        status: updated.ticket.status,
        updatesCount: updated.ticket.updates.length,
        attempts: resilience.attempts,
      },
    );

    return {
      outcome,
      message: updated.isReopen
        ? `Chamado ${updated.ticket.code} reaberto com sucesso.`
        : `Chamado ${updated.ticket.code} atualizado com sucesso.`,
      ticket: updated.ticket,
      updateDraft: updated.draft,
      editNotes: null,
      serviceUnavailable: false,
      resilience,
    };
  },
});
