import {
  executeWithLegacyResilience,
  isLegacyTicketServiceUnavailableError,
} from "@/src/lib/legacy-ticket-gateway";
import {
  buildTicketDraft,
  createEmployeeTicket,
} from "@/src/lib/tickets-service";
import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { authenticatedEmployeeContextSchema } from "../request-context";
import {
  employeeTicketSchema,
  legacyResilienceSchema,
  ticketCategorySchema,
  ticketCreationAffectedScopeSchema,
  ticketDraftResumeSchema,
  ticketDraftSchema,
  ticketPrioritySchema,
  ticketTypeSchema,
} from "./ticket-schemas";

const createTicketSuspendSchema = z.object({
  draft: ticketDraftSchema,
  message: z.string(),
});

export const createTicketTool = createTool({
  id: "create-ticket",
  title: "Abrir Chamado",
  description:
    "Monta o rascunho completo de um novo chamado de TI (INC ou REQ) para o funcionário autenticado, suspende a execução para aguardar confirmação explícita do funcionário (confirm, edit ou cancel) e só cria o chamado após confirmação. Use somente DEPOIS de consultar a central de ajuda (getHelperTool), verificar duplicidade e chamados reabríveis (getEmployeeTicketsTool com statusScope 'all') e coletar impacto e urgência suficientes para classificar tipo, categoria, prioridade e quem é afetado.",
  requestContextSchema: authenticatedEmployeeContextSchema,
  inputSchema: z.object({
    type: ticketTypeSchema.describe(
      "Tipo do chamado: 'INC' (Incidente) quando algo parou ou não funciona; 'REQ' (Requisição) quando é um pedido de acesso, equipamento ou software.",
    ),
    title: z
      .string()
      .trim()
      .min(5, "O título deve ter pelo menos 5 caracteres.")
      .max(120, "O título deve ter no máximo 120 caracteres.")
      .describe("Título curto e objetivo resumindo o problema ou pedido."),
    description: z
      .string()
      .trim()
      .min(15, "A descrição deve trazer contexto suficiente para o analista.")
      .max(2000, "A descrição deve ter no máximo 2000 caracteres.")
      .describe(
        "Descrição completa para o analista não precisar perguntar tudo de novo (sintoma, sistema operacional quando relevante, passos já tentados e urgência/compromisso).",
      ),
    category: ticketCategorySchema.describe(
      "Categoria oficial do service desk.",
    ),
    priority: ticketPrioritySchema.describe(
      "Prioridade conforme política de SLA do service desk: 'critical' (1h, algo parado para equipe ou empresa), 'high' (4h úteis, impede pessoa de trabalhar ou compromisso no mesmo dia), 'medium' (3 dias úteis, atrapalha mas há alternativa), 'low' (5 dias úteis, pedidos e melhorias sem urgência).",
    ),
    affected: ticketCreationAffectedScopeSchema.describe(
      "Quem está sendo afetado: 'self' (somente o solicitante), 'team' (uma equipe) ou 'company' (toda a empresa).",
    ),
    affectedLabel: z
      .string()
      .trim()
      .min(2)
      .max(120)
      .optional()
      .describe(
        "Rótulo legível opcional de quem é afetado (ex.: 'Equipe de Operações'). Se omitido, será derivado automaticamente de 'affected'.",
      ),
    priorityReason: z
      .string()
      .trim()
      .min(5, "Explique brevemente por que essa prioridade foi escolhida.")
      .max(300)
      .describe(
        "Justificativa curta da prioridade escolhida combinando impacto e urgência.",
      ),
  }),
  suspendSchema: createTicketSuspendSchema,
  resumeSchema: ticketDraftResumeSchema,
  outputSchema: z.object({
    outcome: z.enum([
      "created",
      "edit_requested",
      "cancelled",
      "service_unavailable",
    ]),
    message: z.string(),
    ticket: employeeTicketSchema.nullable(),
    draft: ticketDraftSchema,
    editNotes: z.string().nullable(),
    serviceUnavailable: z.boolean().optional(),
    resilience: legacyResilienceSchema.optional(),
  }),
  mcp: {
    annotations: {
      title: "Abrir Chamado",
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

    const draft = buildTicketDraft(input);
    const resumeData = context?.agent?.resumeData ?? context?.resumeData;

    if (!resumeData) {
      context?.observe?.log?.("info", "ticket_draft_suspended", {
        employeeId,
        type: draft.type,
        category: draft.category,
        priority: draft.priority,
        affected: draft.affected,
        slaLabel: draft.slaLabel,
      });

      const suspend = context?.agent?.suspend ?? context?.suspend;
      if (suspend) {
        await suspend({
          draft,
          message:
            "Confira o rascunho do chamado antes de confirmar a abertura.",
        });
        return;
      }

      return {
        outcome: "edit_requested" as const,
        message:
          "Confirmação do funcionário necessária antes de criar o chamado.",
        ticket: null,
        draft,
        editNotes: null,
      };
    }

    if (resumeData.decision === "cancel") {
      context?.observe?.log?.("info", "ticket_creation_cancelled", {
        employeeId,
        type: draft.type,
        category: draft.category,
        priority: draft.priority,
      });

      return {
        outcome: "cancelled" as const,
        message: "Abertura do chamado cancelada pelo funcionário.",
        ticket: null,
        draft,
        editNotes: null,
      };
    }

    if (resumeData.decision === "edit") {
      context?.observe?.log?.("info", "ticket_creation_edit_requested", {
        employeeId,
        type: draft.type,
        category: draft.category,
        priority: draft.priority,
        hasEditNotes: Boolean(resumeData.editNotes),
      });

      return {
        outcome: "edit_requested" as const,
        message:
          "O funcionário pediu ajustes no rascunho antes de confirmar a abertura.",
        ticket: null,
        draft,
        editNotes: resumeData.editNotes ?? null,
      };
    }

    const startedAt = Date.now();
    try {
      const { data: ticket, resilience } = await executeWithLegacyResilience(
        "create-ticket",
        () =>
          createEmployeeTicket({
            employeeId,
            ...input,
          }),
      );

      if (resilience.recoveredFromOutage) {
        context?.observe?.log?.("warn", "legacy_ticket_service_recovered", {
          employeeId,
          operation: "create-ticket",
          attempts: resilience.attempts,
          totalLatencyMs: resilience.totalLatencyMs,
        });
      }

      context?.observe?.log?.("info", "ticket_created", {
        employeeId,
        ticketCode: ticket.code,
        type: ticket.type,
        category: ticket.category,
        priority: ticket.priority,
        affected: ticket.affected,
        slaLabel: ticket.slaLabel,
        attempts: resilience.attempts,
      });

      return {
        outcome: "created" as const,
        message: `Chamado ${ticket.code} criado com sucesso.`,
        ticket,
        draft,
        editNotes: null,
        serviceUnavailable: false,
        resilience,
      };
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
          "O sistema legado de chamados está temporariamente indisponível após 3 tentativas. Os dados do rascunho foram preservados na conversa para tentar novamente em instantes ou encaminhar para um analista.",
        ticket: null,
        draft,
        editNotes: null,
        serviceUnavailable: true,
        resilience: {
          attempts: error.attempts,
          recoveredFromOutage: false,
          totalLatencyMs: Date.now() - startedAt,
        },
      };
    }
  },
});
