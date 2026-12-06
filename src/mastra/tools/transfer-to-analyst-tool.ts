import {
  findAnalystById,
  getAvailableAnalyst,
} from "@/src/data/employees-data";
import {
  getConversationState,
  isAgentPaused,
  markConversationWaitingAnalyst,
} from "@/src/lib/conversations-service";
import {
  executeWithLegacyResilience,
  isLegacyTicketServiceUnavailableError,
} from "@/src/lib/legacy-ticket-gateway";
import {
  HANDOFF_REASON_LABELS,
  transferEmployeeTicket,
} from "@/src/lib/tickets-service";
import type { TransferHandoffData } from "@/src/types/definitions";
import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { authenticatedEmployeeContextSchema } from "../request-context";
import {
  employeeTicketSchema,
  handoffReasonSchema,
  handoffRecordSchema,
  legacyResilienceSchema,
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
    serviceUnavailable: z.boolean().optional(),
    resilience: legacyResilienceSchema.optional(),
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

    const startedAt = Date.now();
    let handoff: TransferHandoffData;
    let ticket = null;
    let serviceUnavailable = false;
    let resilience: {
      attempts: number;
      recoveredFromOutage: boolean;
      totalLatencyMs: number;
    };

    try {
      const response = await executeWithLegacyResilience(
        "transfer-to-analyst",
        () =>
          transferEmployeeTicket({
            employeeId,
            reason: input.reason,
            summary: input.summary,
            ticketCode: input.ticketCode,
            agentConfidence: input.agentConfidence,
            preferredAnalystId: input.preferredAnalystId,
          }),
      );

      resilience = response.resilience;
      const transferResult = response.data;

      if (resilience.recoveredFromOutage) {
        context?.observe?.log?.("warn", "legacy_ticket_service_recovered", {
          employeeId,
          operation: "transfer-to-analyst",
          attempts: resilience.attempts,
          totalLatencyMs: resilience.totalLatencyMs,
        });
      }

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
          serviceUnavailable: false,
          resilience,
        };
      }

      handoff = transferResult.handoff;
      ticket = transferResult.ticket;
    } catch (error) {
      if (!isLegacyTicketServiceUnavailableError(error)) {
        throw error;
      }

      serviceUnavailable = true;
      resilience = {
        attempts: error.attempts,
        recoveredFromOutage: false,
        totalLatencyMs: Date.now() - startedAt,
      };

      context?.observe?.log?.("warn", "legacy_ticket_service_unavailable", {
        employeeId,
        operation: error.operation,
        attempts: error.attempts,
      });

      // Nunca bloquear a transferência humana por falha do sistema legado de chamados.
      const analystProfile = getAvailableAnalyst(input.preferredAnalystId);
      const now = new Date();
      const isCritical = input.reason === "critical_incident";
      const slaHours = isCritical ? 1 : 2;
      const timeLabel = new Intl.DateTimeFormat("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "America/Sao_Paulo",
      }).format(now);
      const deadlineLabel = new Intl.DateTimeFormat("pt-BR", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
        timeZone: "America/Sao_Paulo",
      }).format(new Date(now.getTime() + slaHours * 60 * 60 * 1000));

      handoff = {
        reason: input.reason,
        reasonLabel: HANDOFF_REASON_LABELS[input.reason],
        summary: input.summary.trim(),
        agentConfidence:
          typeof input.agentConfidence === "number" &&
          Number.isFinite(input.agentConfidence)
            ? Math.round(
                Math.min(1, Math.max(0, input.agentConfidence)) * 100,
              ) / 100
            : null,
        ticketCode: null,
        analyst: {
          id: analystProfile.id,
          name: analystProfile.name,
          email: analystProfile.email,
          initials: analystProfile.initials,
          team: analystProfile.team,
        },
        expectedResponseLabel: isCritical
          ? "em até 1 hora (plantão 24h)"
          : "em até 2 horas úteis",
        slaDeadlineLabel: `até ${deadlineLabel}`,
        transferredAt: now.toISOString(),
        transferredAtLabel: `Hoje, ${timeLabel}`,
      };
    }

    const updatedState = await markConversationWaitingAnalyst({
      employeeId,
      handoff,
    });

    context?.observe?.log?.("info", "conversation_transferred_to_analyst", {
      employeeId,
      reason: handoff.reason,
      ticketCode: handoff.ticketCode,
      analystId: handoff.analyst.id,
      analystName: handoff.analyst.name,
      analystTeam: handoff.analyst.team,
      agentConfidence: handoff.agentConfidence,
      conversationMode: updatedState.mode,
      serviceUnavailable,
      attempts: resilience.attempts,
    });

    return {
      outcome: "transferred" as const,
      conversationMode: updatedState.mode,
      message: serviceUnavailable
        ? `Conversa transferida para ${handoff.analyst.name} (${handoff.analyst.team}). O sistema legado de chamados estava instável, mas o atendimento já está na fila do analista com o Nexo Assist pausado.`
        : `Conversa transferida para ${handoff.analyst.name} (${handoff.analyst.team}). O Nexo Assist foi pausado até o analista assumir ou devolver o atendimento.`,
      handoff,
      ticket,
      serviceUnavailable,
      resilience,
    };
  },
});
