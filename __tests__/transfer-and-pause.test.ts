/** @jest-environment node */

import { CURRENT_ANALYST } from "@/src/data/employees-data";
import * as conversationsService from "@/src/lib/conversations-service";
import * as legacyGateway from "@/src/lib/legacy-ticket-gateway";
import { LegacyTicketServiceUnavailableError } from "@/src/lib/legacy-ticket-gateway";
import * as ticketsService from "@/src/lib/tickets-service";
import type { NexoAssistRequestContext } from "@/src/mastra/request-context";
import { transferToAnalystTool } from "@/src/mastra/tools/transfer-to-analyst-tool";
import type {
  ConversationHandoffState,
  HandoffReason,
} from "@/src/types/definitions";
import { RequestContext } from "@mastra/core/request-context";

jest.mock("@/src/lib/conversations-service", () => {
  const actual = jest.requireActual<
    typeof import("@/src/lib/conversations-service")
  >("@/src/lib/conversations-service");
  return {
    ...actual,
    getConversationState: jest.fn(),
    markConversationWaitingAnalyst: jest.fn(),
  };
});

jest.mock("@/src/lib/legacy-ticket-gateway", () => {
  const actual = jest.requireActual<
    typeof import("@/src/lib/legacy-ticket-gateway")
  >("@/src/lib/legacy-ticket-gateway");
  return {
    ...actual,
    executeWithLegacyResilience: jest.fn(),
  };
});

jest.mock("@/src/lib/tickets-service", () => {
  const actual = jest.requireActual<typeof import("@/src/lib/tickets-service")>(
    "@/src/lib/tickets-service",
  );
  return {
    ...actual,
    transferEmployeeTicket: jest.fn(),
  };
});

const mockedConversations = jest.mocked(conversationsService);
const mockedGateway = jest.mocked(legacyGateway);
const mockedTicketsService = jest.mocked(ticketsService);

function buildState(
  overrides: Partial<ConversationHandoffState> = {},
): ConversationHandoffState {
  return {
    employeeId: "emp-ana-souza",
    threadId: "nexo-assist-chat-emp-ana-souza",
    mode: "with_agent",
    ticketCode: null,
    assignedAnalystId: null,
    assignedAnalystName: null,
    assignedTeam: null,
    handoffReason: null,
    handoffSummary: null,
    agentConfidence: null,
    slaDeadlineLabel: null,
    expectedResponseLabel: null,
    handoffAt: null,
    assumedAt: null,
    unreadCount: 0,
    updatedAt: "2026-10-21T10:15:00-03:00",
    ...overrides,
  };
}

function createEmployeeContext(employeeId: string) {
  const requestContext = new RequestContext<NexoAssistRequestContext>();
  requestContext.set("employeeId", employeeId);
  return requestContext;
}

describe("analyst handoff and pause state", () => {
  beforeEach(() => {
    jest.clearAllMocks();

    mockedConversations.getConversationState.mockResolvedValue(buildState());
    mockedConversations.markConversationWaitingAnalyst.mockImplementation(
      async ({ employeeId, handoff }) =>
        buildState({
          employeeId,
          mode: "waiting_analyst",
          ticketCode: handoff.ticketCode,
          assignedAnalystId: handoff.analyst.id,
          assignedAnalystName: handoff.analyst.name,
          assignedTeam: handoff.analyst.team,
          handoffReason: handoff.reason,
          handoffSummary: handoff.summary,
          agentConfidence: handoff.agentConfidence,
          slaDeadlineLabel: handoff.slaDeadlineLabel,
          expectedResponseLabel: handoff.expectedResponseLabel,
          handoffAt: handoff.transferredAt,
        }),
    );

    mockedGateway.executeWithLegacyResilience.mockImplementation(
      async (_operation, fn) => ({
        data: await fn(),
        resilience: {
          attempts: 1,
          recoveredFromOutage: false,
          totalLatencyMs: 5,
        },
      }),
    );
  });

  describe("agent pause states", () => {
    it("pauses the agent while waiting for or handled by an analyst", () => {
      expect(conversationsService.isAgentPaused("waiting_analyst")).toBe(true);
      expect(conversationsService.isAgentPaused("assumed_by_analyst")).toBe(
        true,
      );
      expect(conversationsService.isAgentPaused("with_agent")).toBe(false);
      expect(conversationsService.isAgentPaused("resolved_by_agent")).toBe(
        false,
      );
    });
  });

  describe("transfer to analyst tool", () => {
    const handoffReasons: readonly HandoffReason[] = [
      "employee_requested",
      "critical_incident",
      "overdue_ticket",
      "low_confidence",
    ];

    it.each(handoffReasons)(
      "transfers conversation and pauses agent for %s",
      async (reason) => {
        const isCritical = reason === "critical_incident";
        mockedTicketsService.transferEmployeeTicket.mockResolvedValue({
          ok: true,
          ticket: null,
          handoff: {
            reason,
            reasonLabel: ticketsService.HANDOFF_REASON_LABELS[reason],
            summary:
              "Resumo estruturado do atendimento com contexto verificado.",
            agentConfidence: reason === "low_confidence" ? 0.42 : null,
            ticketCode: reason === "overdue_ticket" ? "INC-20311" : null,
            analyst: {
              id: CURRENT_ANALYST.id,
              name: CURRENT_ANALYST.name,
              email: CURRENT_ANALYST.email,
              initials: CURRENT_ANALYST.initials,
              team: CURRENT_ANALYST.team,
            },
            expectedResponseLabel: isCritical
              ? "em até 1 hora (plantão 24h)"
              : "em até 2 horas úteis",
            slaDeadlineLabel: "até 11:15",
            transferredAt: "2026-10-21T10:15:00-03:00",
            transferredAtLabel: "Hoje, 10:15",
          },
        });

        const result = await transferToAnalystTool.execute!(
          {
            reason,
            summary:
              "Resumo estruturado do atendimento com contexto verificado.",
            ...(reason === "low_confidence" ? { agentConfidence: 0.42 } : {}),
            ...(reason === "overdue_ticket" ? { ticketCode: "INC-20311" } : {}),
          },
          {
            requestContext: createEmployeeContext("emp-ana-souza"),
          },
        );

        expect(result).toMatchObject({
          outcome: "transferred",
          conversationMode: "waiting_analyst",
          handoff: {
            reason,
            analyst: { id: CURRENT_ANALYST.id },
          },
        });
        expect(
          mockedConversations.markConversationWaitingAnalyst,
        ).toHaveBeenCalledTimes(1);
      },
    );

    it("returns already_waiting_analyst without duplicating handoff when paused", async () => {
      mockedConversations.getConversationState.mockResolvedValue(
        buildState({
          mode: "waiting_analyst",
          assignedAnalystId: CURRENT_ANALYST.id,
          assignedAnalystName: CURRENT_ANALYST.name,
          assignedTeam: CURRENT_ANALYST.team,
          handoffReason: "employee_requested",
          handoffSummary: "Transferência anterior em andamento.",
        }),
      );

      const result = await transferToAnalystTool.execute!(
        {
          reason: "employee_requested",
          summary: "Funcionário pediu novamente para falar com analista.",
        },
        {
          requestContext: createEmployeeContext("emp-ana-souza"),
        },
      );

      expect(result).toMatchObject({
        outcome: "already_waiting_analyst",
        conversationMode: "waiting_analyst",
      });
      expect(
        mockedTicketsService.transferEmployeeTicket,
      ).not.toHaveBeenCalled();
      expect(
        mockedConversations.markConversationWaitingAnalyst,
      ).not.toHaveBeenCalled();
    });

    it("still pauses agent and transfers to analyst if legacy ticket service is unavailable", async () => {
      mockedGateway.executeWithLegacyResilience.mockRejectedValue(
        new LegacyTicketServiceUnavailableError("transfer-to-analyst", 3),
      );

      const result = await transferToAnalystTool.execute!(
        {
          reason: "critical_incident",
          summary: "Sistema de expedição parado para toda a equipe da doca.",
        },
        {
          requestContext: createEmployeeContext("emp-bruno-tavares"),
        },
      );

      expect(result).toMatchObject({
        outcome: "transferred",
        conversationMode: "waiting_analyst",
        serviceUnavailable: true,
        handoff: {
          reason: "critical_incident",
          expectedResponseLabel: "em até 1 hora (plantão 24h)",
          analyst: { id: CURRENT_ANALYST.id },
        },
      });
      expect(
        mockedConversations.markConversationWaitingAnalyst,
      ).toHaveBeenCalledTimes(1);
    });
  });
});
