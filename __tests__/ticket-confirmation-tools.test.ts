/** @jest-environment node */

import * as legacyGateway from "@/src/lib/legacy-ticket-gateway";
import * as ticketsService from "@/src/lib/tickets-service";
import type { NexoAssistRequestContext } from "@/src/mastra/request-context";
import { createTicketTool } from "@/src/mastra/tools/create-ticket-tool";
import { updateTicketTool } from "@/src/mastra/tools/update-ticket-tool";
import type {
  EnrichedEmployeeTicket,
  TicketUpdateDraftData,
} from "@/src/types/definitions";
import { RequestContext } from "@mastra/core/request-context";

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
    createEmployeeTicket: jest.fn(),
    prepareTicketUpdateDraft: jest.fn(),
    updateEmployeeTicket: jest.fn(),
  };
});

const mockedGateway = jest.mocked(legacyGateway);
const mockedTicketsService = jest.mocked(ticketsService);

function createEmployeeContext(employeeId?: string) {
  const requestContext = new RequestContext<NexoAssistRequestContext>();
  if (employeeId) {
    requestContext.set("employeeId", employeeId);
  }
  return requestContext;
}

function createAgentContext(options?: {
  suspend?: jest.Mock;
  resumeData?: {
    decision: "confirm" | "edit" | "cancel";
    editNotes?: string;
  };
}) {
  return {
    agentId: "nexo-assist",
    toolCallId: "test-tool-call",
    messages: [],
    suspend: options?.suspend ?? jest.fn().mockResolvedValue(undefined),
    ...(options?.resumeData ? { resumeData: options.resumeData } : {}),
  };
}

const SAMPLE_CREATE_INPUT = {
  type: "INC" as const,
  title: "VPN não conecta no Windows 11",
  description:
    "Erro 809 ao conectar na VPN em notebook Windows 11 antes de reunião.",
  category: "Rede e VPN" as const,
  priority: "high" as const,
  affected: "self" as const,
  priorityReason: "Impede trabalho remoto e há reunião hoje.",
};

const SAMPLE_CREATED_TICKET: EnrichedEmployeeTicket = {
  code: "INC-20520",
  type: "INC",
  typeLabel: "Incidente",
  title: SAMPLE_CREATE_INPUT.title,
  description: SAMPLE_CREATE_INPUT.description,
  category: "Rede e VPN",
  priority: "high",
  priorityLabel: "prioridade alta",
  affected: "self",
  affectedLabel: "Somente você",
  status: "waiting_analyst",
  statusLabel: "Aguardando analista",
  statusTone: "warning",
  isOpen: true,
  createdAt: "2026-10-21T10:20:00-03:00",
  updatedAt: "2026-10-21T10:20:00-03:00",
  resolvedAt: null,
  openedAt: "Hoje, 10:20",
  updatedAtLabel: "agora",
  resolvedAtLabel: null,
  slaLabel: "4 horas úteis",
  slaDueLabel: "dentro do prazo (4 horas úteis)",
  slaBusinessHoursOnly: true,
  isOverdue: false,
  canReopen: false,
  daysSinceResolved: null,
  lastEvent: "Chamado criado pelo Nexo Assist",
  lastEventTime: "10:20",
  assignedAnalystId: null,
  assignedAnalystName: null,
  assignedTeam: null,
  updates: [],
};

const SAMPLE_UPDATE_DRAFT: TicketUpdateDraftData = {
  ticketCode: "INC-20311",
  type: "INC",
  typeLabel: "Incidente",
  title: "Notebook lento após atualização",
  category: "Hardware",
  isReopen: false,
  currentStatusLabel: "Aguardando analista",
  nextStatusLabel: "Aguardando analista",
  additionalInfo: "Travamentos passaram a ocorrer durante chamadas de vídeo.",
  currentPriority: "medium",
  priority: "high",
  priorityChanged: true,
  priorityLabel: "prioridade alta",
  priorityReason: "Passou a impedir reuniões no mesmo dia.",
  currentAffected: "self",
  affected: "self",
  affectedLabel: "Só a solicitante",
  affectedChanged: false,
  slaLabel: "4 horas úteis",
  slaNote: "resposta em até 4 horas úteis",
  slaBusinessHoursOnly: true,
};

describe("ticket confirmation tools", () => {
  beforeEach(() => {
    jest.clearAllMocks();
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

  describe("create ticket tool", () => {
    it("suspends with a draft and does not persist before user confirmation", async () => {
      const suspend = jest.fn().mockResolvedValue(undefined);

      await createTicketTool.execute!(SAMPLE_CREATE_INPUT, {
        requestContext: createEmployeeContext("emp-ana-souza"),
        agent: createAgentContext({ suspend }),
      });

      expect(suspend).toHaveBeenCalledTimes(1);
      expect(suspend.mock.calls[0]?.[0]).toMatchObject({
        draft: expect.objectContaining({
          draftCode: "Rascunho · INC",
          title: SAMPLE_CREATE_INPUT.title,
          category: "Rede e VPN",
          priority: "high",
          slaLabel: "4 horas úteis",
        }),
      });
      expect(mockedTicketsService.createEmployeeTicket).not.toHaveBeenCalled();
    });

    it("cancels without creating a ticket when user chooses cancel", async () => {
      const result = await createTicketTool.execute!(SAMPLE_CREATE_INPUT, {
        requestContext: createEmployeeContext("emp-ana-souza"),
        agent: createAgentContext({
          resumeData: { decision: "cancel" },
        }),
      });

      expect(result).toMatchObject({
        outcome: "cancelled",
        ticket: null,
      });
      expect(mockedTicketsService.createEmployeeTicket).not.toHaveBeenCalled();
    });

    it("requests edits without creating a ticket when user chooses edit", async () => {
      const result = await createTicketTool.execute!(SAMPLE_CREATE_INPUT, {
        requestContext: createEmployeeContext("emp-ana-souza"),
        agent: createAgentContext({
          resumeData: {
            decision: "edit",
            editNotes: "Alterar prioridade para média",
          },
        }),
      });

      expect(result).toMatchObject({
        outcome: "edit_requested",
        ticket: null,
        editNotes: "Alterar prioridade para média",
      });
      expect(mockedTicketsService.createEmployeeTicket).not.toHaveBeenCalled();
    });

    it("creates the ticket only after explicit user confirmation", async () => {
      mockedTicketsService.createEmployeeTicket.mockResolvedValue(
        SAMPLE_CREATED_TICKET,
      );

      const result = await createTicketTool.execute!(SAMPLE_CREATE_INPUT, {
        requestContext: createEmployeeContext("emp-ana-souza"),
        agent: createAgentContext({
          resumeData: { decision: "confirm" },
        }),
      });

      expect(mockedTicketsService.createEmployeeTicket).toHaveBeenCalledWith(
        expect.objectContaining({
          employeeId: "emp-ana-souza",
          title: SAMPLE_CREATE_INPUT.title,
        }),
      );
      expect(result).toMatchObject({
        outcome: "created",
        ticket: { code: "INC-20520" },
      });
    });

    it("rejects execution when authenticated employee id is missing", async () => {
      const result = await createTicketTool.execute!(SAMPLE_CREATE_INPUT, {
        requestContext: createEmployeeContext(),
      });

      expect(result).toMatchObject({
        error: true,
        message: expect.stringMatching(/employeeId/i),
      });
      expect(mockedTicketsService.createEmployeeTicket).not.toHaveBeenCalled();
    });
  });

  describe("update ticket tool", () => {
    const updateInput = {
      ticketCode: "INC-20311",
      additionalInfo:
        "Travamentos passaram a ocorrer durante chamadas de vídeo.",
      priority: "high" as const,
      priorityReason: "Passou a impedir reuniões no mesmo dia.",
    };

    it("suspends with an update draft before persisting changes", async () => {
      mockedTicketsService.prepareTicketUpdateDraft.mockResolvedValue({
        ok: true,
        draft: SAMPLE_UPDATE_DRAFT,
      });
      const suspend = jest.fn().mockResolvedValue(undefined);

      await updateTicketTool.execute!(updateInput, {
        requestContext: createEmployeeContext("emp-ana-souza"),
        agent: createAgentContext({ suspend }),
      });

      expect(suspend).toHaveBeenCalledTimes(1);
      expect(suspend.mock.calls[0]?.[0]).toMatchObject({
        updateDraft: SAMPLE_UPDATE_DRAFT,
      });
      expect(mockedTicketsService.updateEmployeeTicket).not.toHaveBeenCalled();
    });

    it("persists update only after user confirmation", async () => {
      mockedTicketsService.prepareTicketUpdateDraft.mockResolvedValue({
        ok: true,
        draft: SAMPLE_UPDATE_DRAFT,
      });
      mockedTicketsService.updateEmployeeTicket.mockResolvedValue({
        ok: true,
        isReopen: false,
        draft: SAMPLE_UPDATE_DRAFT,
        ticket: {
          ...SAMPLE_CREATED_TICKET,
          code: "INC-20311",
          title: SAMPLE_UPDATE_DRAFT.title,
        },
      });

      const result = await updateTicketTool.execute!(updateInput, {
        requestContext: createEmployeeContext("emp-ana-souza"),
        agent: createAgentContext({
          resumeData: { decision: "confirm" },
        }),
      });

      expect(mockedTicketsService.updateEmployeeTicket).toHaveBeenCalledTimes(
        1,
      );
      expect(result).toMatchObject({
        outcome: "updated",
        ticket: { code: "INC-20311" },
      });
    });

    it("returns reopened outcome when confirming a reopen within 7 days", async () => {
      const reopenDraft: TicketUpdateDraftData = {
        ...SAMPLE_UPDATE_DRAFT,
        ticketCode: "INC-20150",
        isReopen: true,
        currentStatusLabel: "Resolvido há 4 dias",
        nextStatusLabel: "Aguardando analista",
      };

      mockedTicketsService.prepareTicketUpdateDraft.mockResolvedValue({
        ok: true,
        draft: reopenDraft,
      });
      mockedTicketsService.updateEmployeeTicket.mockResolvedValue({
        ok: true,
        isReopen: true,
        draft: reopenDraft,
        ticket: {
          ...SAMPLE_CREATED_TICKET,
          code: "INC-20150",
          status: "waiting_analyst",
        },
      });

      const result = await updateTicketTool.execute!(
        {
          ticketCode: "INC-20150",
          additionalInfo: "Senha do SAP voltou a bloquear.",
          reopen: true,
        },
        {
          requestContext: createEmployeeContext("emp-carla-mendes"),
          agent: createAgentContext({
            resumeData: { decision: "confirm" },
          }),
        },
      );

      expect(result).toMatchObject({
        outcome: "reopened",
        ticket: { code: "INC-20150" },
      });
    });

    it("returns not_found without suspending for tickets owned by another employee", async () => {
      mockedTicketsService.prepareTicketUpdateDraft.mockResolvedValue({
        ok: false,
        errorCode: "not_found",
        message: "Não encontrei esse chamado na conta do funcionário.",
      });
      const suspend = jest.fn();

      const result = await updateTicketTool.execute!(
        {
          ticketCode: "REQ-10512",
          additionalInfo: "Tentativa sem permissão.",
        },
        {
          requestContext: createEmployeeContext("emp-ana-souza"),
          agent: createAgentContext({ suspend }),
        },
      );

      expect(result).toMatchObject({
        outcome: "not_found",
        ticket: null,
        updateDraft: null,
      });
      expect(suspend).not.toHaveBeenCalled();
    });
  });
});
