import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import {
  findAnalystById,
  getAvailableAnalyst,
} from "../../../data/employees-data";
import {
  getConversationState,
  isAgentPaused,
  markConversationWaitingAnalyst,
} from "../../../lib/conversations-service";
import {
  HANDOFF_REASON_LABELS,
  transferEmployeeTicket,
} from "../../../lib/tickets-service";
import { authenticatedEmployeeContextSchema } from "../request-context";
import {
  employeeTicketSchema,
  handoffReasonSchema,
  handoffRecordSchema,
} from "./ticket-schemas";

export const transferToAnalystTool = createTool({
  id: "transfer-to-analyst",
  title: "Transferir para Analista",
  description:
    "Transfere a conversa (e opcionalmente um chamado específico do funcionário autenticado) para um analista humano disponível em data/employees-data.ts, levando um resumo completo do caso e pausando o agente no modo 'waiting_analyst' até que o analista assuma ou devolva a conversa no console. Acione quando: (1) o funcionário pedir para falar com um analista (employee_requested); (2) for um incidente crítico parando equipe ou empresa (critical_incident); (3) houver chamado com prazo vencido e escalonamento (overdue_ticket); ou (4) o agente tiver baixa confiança sobre como diagnosticar ou agir (low_confidence). Nunca expõe ou transfere chamados de outros funcionários.",
  requestContextSchema: authenticatedEmployeeContextSchema,
  inputSchema: z.object({
    reason: handoffReasonSchema.describe(
      "Motivo oficial da transferência: 'employee_requested' (pedido do funcionário), 'critical_incident' (caso crítico parando equipe/empresa), 'overdue_ticket' (chamado vencido) ou 'low_confidence' (baixa confiança do agente).",
    ),
    summary: z
      .string()
      .trim()
      .min(
        20,
        "Forneça um resumo claro do caso para que o analista não precise perguntar tudo de novo.",
      )
      .max(1500, "O resumo deve ter no máximo 1500 caracteres.")
      .describe(
        "Resumo estruturado para o analista contendo o problema/solicitação do funcionário, impacto e urgência, o que já foi consultado ou tentado (central de ajuda, chamados) e por que a transferência está sendo feita.",
      ),
    ticketCode: z
      .string()
      .trim()
      .regex(/^(INC|REQ)-\d+$/i, "Use o formato INC-00000 ou REQ-00000.")
      .optional()
      .describe(
        "Código do chamado do funcionário autenticado relacionado à transferência (ex.: INC-20311), quando existir.",
      ),
    agentConfidence: z
      .number()
      .min(0, "A confiança deve estar entre 0 e 1.")
      .max(1, "A confiança deve estar entre 0 e 1.")
      .optional()
      .describe(
        "Grau de confiança do agente entre 0 e 1 (ex.: 0.41). Preencha obrigatoriamente quando reason for 'low_confidence' e opcionalmente nos demais casos para transparência.",
      ),
    preferredAnalystId: z
      .string()
      .trim()
      .min(1)
      .optional()
      .describe(
        "ID opcional de um analista existente em data/employees-data.ts. Se omitido ou indisponível, o serviço seleciona automaticamente o analista disponível.",
      ),
  }),
  outputSchema: z.object({
    outcome: z.enum(["transferred", "already_waiting_analyst", "not_found"]),
    conversationMode: z.enum([
      "waiting_analyst",
      "assumed_by_analyst",
      "with_agent",
      "resolved_by_agent",
    ]),
    message: z.string(),
    handoff: handoffRecordSchema.nullable(),
    ticket: employeeTicketSchema.nullable(),
  }),
  mcp: {
    annotations: {
      title: "Transferir para Analista",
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

    const currentState = await getConversationState(employeeId);
    if (isAgentPaused(currentState.mode)) {
      const existingAnalyst = currentState.assignedAnalystId
        ? (findAnalystById(currentState.assignedAnalystId) ??
          getAvailableAnalyst())
        : getAvailableAnalyst();
      const existingReason = currentState.handoffReason ?? input.reason;

      context?.observe?.log?.("info", "conversation_already_with_analyst", {
        employeeId,
        conversationMode: currentState.mode,
        analystId: existingAnalyst.id,
        ticketCode: currentState.ticketCode,
      });

      return {
        outcome: "already_waiting_analyst" as const,
        conversationMode: currentState.mode,
        message: `Esta conversa já está encaminhada para ${existingAnalyst.name} (${existingAnalyst.team}).`,
        handoff: {
          reason: existingReason,
          reasonLabel: HANDOFF_REASON_LABELS[existingReason],
          summary: currentState.handoffSummary ?? input.summary,
          agentConfidence: currentState.agentConfidence,
          ticketCode: currentState.ticketCode,
          analyst: {
            id: existingAnalyst.id,
            name: existingAnalyst.name,
            email: existingAnalyst.email,
            initials: existingAnalyst.initials,
            team: existingAnalyst.team,
          },
          expectedResponseLabel:
            currentState.expectedResponseLabel ?? "em até 2 horas úteis",
          slaDeadlineLabel: currentState.slaDeadlineLabel ?? "em andamento",
          transferredAt: currentState.handoffAt ?? currentState.updatedAt,
          transferredAtLabel: "Já encaminhada",
        },
        ticket: null,
      };
    }

    const transferResult = await transferEmployeeTicket({
      employeeId,
      reason: input.reason,
      summary: input.summary,
      ticketCode: input.ticketCode,
      agentConfidence: input.agentConfidence,
      preferredAnalystId: input.preferredAnalystId,
    });

    if (!transferResult.ok) {
      context?.observe?.log?.("warn", "ticket_transfer_rejected", {
        employeeId,
        ticketCode: input.ticketCode ?? null,
        errorCode: transferResult.errorCode,
      });

      return {
        outcome: transferResult.errorCode,
        conversationMode: currentState.mode,
        message: transferResult.message,
        handoff: null,
        ticket: null,
      };
    }

    const updatedState = await markConversationWaitingAnalyst({
      employeeId,
      handoff: transferResult.handoff,
    });

    context?.observe?.log?.("info", "conversation_transferred_to_analyst", {
      employeeId,
      reason: transferResult.handoff.reason,
      ticketCode: transferResult.handoff.ticketCode,
      analystId: transferResult.handoff.analyst.id,
      analystName: transferResult.handoff.analyst.name,
      analystTeam: transferResult.handoff.analyst.team,
      agentConfidence: transferResult.handoff.agentConfidence,
      conversationMode: updatedState.mode,
    });

    return {
      outcome: "transferred" as const,
      conversationMode: updatedState.mode,
      message: `Conversa transferida para ${transferResult.handoff.analyst.name} (${transferResult.handoff.analyst.team}). O Nexo Assist foi pausado até o analista assumir ou devolver o atendimento.`,
      handoff: transferResult.handoff,
      ticket: transferResult.ticket,
    };
  },
});
