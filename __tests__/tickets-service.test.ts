/** @jest-environment node */

import { SERVICE_TICKETS } from "@/src/data/tickets-data";
import { DATASET_REFERENCE_DATE } from "@/src/lib/sla";
import * as ticketsRepository from "@/src/lib/tickets-repository";
import {
  buildTicketDraft,
  createEmployeeTicket,
  getEmployeeTickets,
  prepareTicketUpdateDraft,
  transferEmployeeTicket,
  updateEmployeeTicket,
} from "@/src/lib/tickets-service";
import type { ServiceTicket, ServiceTicketType } from "@/src/types/definitions";

jest.mock("@/src/lib/tickets-repository");

const mockedRepo = jest.mocked(ticketsRepository);

function cloneTicket(ticket: ServiceTicket): ServiceTicket {
  return {
    ...ticket,
    updates: ticket.updates.map((u) => ({ ...u })),
  };
}

describe("tickets service", () => {
  let memoryTickets: ServiceTicket[];

  beforeEach(() => {
    jest.clearAllMocks();
    memoryTickets = SERVICE_TICKETS.map(cloneTicket);

    mockedRepo.findTicketsByEmployeeId.mockImplementation(async (employeeId) =>
      memoryTickets
        .filter((ticket) => ticket.employeeId === employeeId)
        .map(cloneTicket),
    );

    mockedRepo.findTicketByEmployeeAndCode.mockImplementation(
      async (employeeId, code) => {
        const found = memoryTickets.find(
          (ticket) =>
            ticket.employeeId === employeeId &&
            ticket.code.toUpperCase() === code.toUpperCase(),
        );
        return found ? cloneTicket(found) : null;
      },
    );

    mockedRepo.getNextStoredTicketCode.mockImplementation(
      async (type: ServiceTicketType) => {
        const prefix = `${type}-`;
        const fallbackBase = type === "INC" ? 20000 : 10000;
        let maxNum = fallbackBase;
        for (const ticket of memoryTickets) {
          if (ticket.code.startsWith(prefix)) {
            const parsed = Number.parseInt(
              ticket.code.slice(prefix.length),
              10,
            );
            if (!Number.isNaN(parsed) && parsed > maxNum) maxNum = parsed;
          }
        }
        return `${type}-${maxNum + 1}`;
      },
    );

    mockedRepo.insertStoredTicket.mockImplementation(async (ticket) => {
      memoryTickets.push(cloneTicket(ticket));
    });

    mockedRepo.updateStoredTicket.mockImplementation(async (updated) => {
      const index = memoryTickets.findIndex(
        (t) => t.code === updated.code && t.employeeId === updated.employeeId,
      );
      if (index >= 0) {
        memoryTickets[index] = cloneTicket(updated);
      }
    });
  });

  describe("ticket creation and drafts", () => {
    it("builds a complete draft with type, category, priority, affected scope, and sla", () => {
      const draft = buildTicketDraft({
        type: "INC",
        title: "  VPN não conecta no Windows 11  ",
        description: "  Erro 809 ao conectar na VPN antes de reunião hoje.  ",
        category: "Rede e VPN",
        priority: "high",
        affected: "self",
        priorityReason: "Impede trabalho remoto com reunião hoje.",
      });

      expect(draft).toMatchObject({
        draftCode: "Rascunho · INC",
        type: "INC",
        typeLabel: "Incidente",
        title: "VPN não conecta no Windows 11",
        category: "Rede e VPN",
        priority: "high",
        priorityLabel: "prioridade alta",
        affected: "self",
        affectedLabel: "Somente você",
        slaLabel: "4 horas úteis",
        slaNote: "resposta em até 4 horas úteis",
        slaBusinessHoursOnly: true,
      });
    });

    it("includes 24h on-call sla note for critical drafts", () => {
      const draft = buildTicketDraft({
        type: "INC",
        title: "ERP fora do ar para toda a empresa",
        description: "Sistema financeiro indisponível para todos os usuários.",
        category: "Software",
        priority: "critical",
        affected: "company",
        priorityReason: "Parada total da empresa.",
      });

      expect(draft.slaLabel).toBe("1 hora");
      expect(draft.slaNote).toBe("resposta em até 1 hora (plantão 24h)");
      expect(draft.slaBusinessHoursOnly).toBe(false);
    });

    it("creates and persists a new ticket with sequential code", async () => {
      const created = await createEmployeeTicket({
        employeeId: "emp-ana-souza",
        type: "REQ",
        title: "Licença Power BI Pro",
        description: "Pedido de licença para relatórios mensais do Financeiro.",
        category: "Software",
        priority: "low",
        affected: "self",
        priorityReason: "Solicitação planejada sem urgência.",
        referenceDate: new Date("2026-10-21T11:00:00-03:00"),
      });

      expect(created.code).toMatch(/^REQ-\d+$/);
      expect(created.status).toBe("waiting_analyst");
      expect(created.slaLabel).toBe("5 dias úteis");
      expect(created.isOverdue).toBe(false);
      expect(mockedRepo.insertStoredTicket).toHaveBeenCalledTimes(1);
    });
  });

  describe("privacy and ownership isolation", () => {
    it("does not return or confirm tickets belonging to another employee", async () => {
      const result = await getEmployeeTickets({
        employeeId: "emp-ana-souza",
        ticketCode: "REQ-10512",
        referenceDate: DATASET_REFERENCE_DATE,
      });

      expect(result.requestedCodeFound).toBe(false);
      expect(result.returnedCount).toBe(0);
      expect(result.tickets).toEqual([]);
    });

    it("strips employee id from enriched ticket payloads", async () => {
      const result = await getEmployeeTickets({
        employeeId: "emp-ana-souza",
        referenceDate: DATASET_REFERENCE_DATE,
      });

      expect(result.tickets.length).toBeGreaterThan(0);
      for (const ticket of result.tickets) {
        expect("employeeId" in ticket).toBe(false);
      }
    });

    it("rejects draft preparation, updates, and transfers for another employee ticket", async () => {
      const prep = await prepareTicketUpdateDraft({
        employeeId: "emp-ana-souza",
        ticketCode: "REQ-10512",
        additionalInfo: "Tentativa indevida de atualização",
      });
      expect(prep).toMatchObject({ ok: false, errorCode: "not_found" });

      const upd = await updateEmployeeTicket({
        employeeId: "emp-ana-souza",
        ticketCode: "REQ-10512",
        additionalInfo: "Tentativa indevida de atualização",
      });
      expect(upd).toMatchObject({ ok: false, errorCode: "not_found" });

      const transfer = await transferEmployeeTicket({
        employeeId: "emp-ana-souza",
        ticketCode: "REQ-10512",
        reason: "employee_requested",
        summary: "Tentativa de transferir chamado de outro funcionário.",
      });
      expect(transfer).toMatchObject({ ok: false, errorCode: "not_found" });
      expect(mockedRepo.updateStoredTicket).not.toHaveBeenCalled();
    });
  });

  describe("deduplication updates and 7-day reopen window", () => {
    it("updates an open ticket with new information and refreshes its sla", async () => {
      const updated = await updateEmployeeTicket({
        employeeId: "emp-ana-souza",
        ticketCode: "INC-20311",
        additionalInfo:
          "O notebook agora trava também durante reuniões no Teams.",
        priority: "high",
        priorityReason: "Passou a impedir o trabalho da funcionária.",
        referenceDate: new Date("2026-10-21T11:30:00-03:00"),
      });

      expect(updated.ok).toBe(true);
      if (!updated.ok) return;

      expect(updated.isReopen).toBe(false);
      expect(updated.ticket.priority).toBe("high");
      expect(updated.ticket.isOverdue).toBe(false);
      expect(
        updated.ticket.updates[updated.ticket.updates.length - 1]?.message,
      ).toContain("trava também durante reuniões no Teams");
      expect(mockedRepo.updateStoredTicket).toHaveBeenCalledTimes(1);
    });

    it("requires reopen flag and reopens a ticket resolved within 7 days", async () => {
      const list = await getEmployeeTickets({
        employeeId: "emp-carla-mendes",
        ticketCode: "INC-20150",
        referenceDate: DATASET_REFERENCE_DATE,
      });

      expect(list.tickets[0]?.canReopen).toBe(true);
      expect(list.tickets[0]?.daysSinceResolved).toBe(3);

      const withoutReopen = await prepareTicketUpdateDraft({
        employeeId: "emp-carla-mendes",
        ticketCode: "INC-20150",
        additionalInfo: "A senha bloqueou novamente hoje.",
        referenceDate: DATASET_REFERENCE_DATE,
      });
      expect(withoutReopen).toMatchObject({
        ok: false,
        errorCode: "requires_reopen",
      });

      const reopened = await updateEmployeeTicket({
        employeeId: "emp-carla-mendes",
        ticketCode: "INC-20150",
        additionalInfo: "A senha bloqueou novamente ao tentar entrar no SAP.",
        reopen: true,
        referenceDate: DATASET_REFERENCE_DATE,
      });

      expect(reopened.ok).toBe(true);
      if (!reopened.ok) return;

      expect(reopened.isReopen).toBe(true);
      expect(reopened.ticket.status).toBe("waiting_analyst");
      expect(reopened.ticket.statusLabel).toBe("Aguardando analista");
      expect(reopened.ticket.resolvedAt).toBeNull();
    });

    it("allows reopening on day 7 and rejects reopening on day 8", async () => {
      const daySeven = new Date("2026-10-24T11:20:00-03:00");
      const dayEight = new Date("2026-10-25T11:21:00-03:00");

      const allowed = await prepareTicketUpdateDraft({
        employeeId: "emp-carla-mendes",
        ticketCode: "INC-20150",
        additionalInfo: "Problema voltou no sétimo dia.",
        reopen: true,
        referenceDate: daySeven,
      });
      expect(allowed.ok).toBe(true);

      const expired = await prepareTicketUpdateDraft({
        employeeId: "emp-carla-mendes",
        ticketCode: "INC-20150",
        additionalInfo: "Problema voltou no oitavo dia.",
        reopen: true,
        referenceDate: dayEight,
      });
      expect(expired).toMatchObject({
        ok: false,
        errorCode: "reopen_window_expired",
      });
    });

    it("rejects reopening tickets resolved more than 7 days ago", async () => {
      const list = await getEmployeeTickets({
        employeeId: "emp-ana-souza",
        ticketCode: "INC-19877",
        referenceDate: DATASET_REFERENCE_DATE,
      });

      expect(list.tickets[0]?.canReopen).toBe(false);

      const result = await updateEmployeeTicket({
        employeeId: "emp-ana-souza",
        ticketCode: "INC-19877",
        additionalInfo: "Outlook voltou a falhar.",
        reopen: true,
        referenceDate: DATASET_REFERENCE_DATE,
      });

      expect(result).toMatchObject({
        ok: false,
        errorCode: "reopen_window_expired",
      });
      expect(mockedRepo.updateStoredTicket).not.toHaveBeenCalled();
    });
  });
});
