import { SERVICE_TICKETS } from "@/src/data/tickets-data";
import {
  DATASET_REFERENCE_DATE,
  addBusinessHours,
  evaluateTicketSla,
} from "@/src/lib/sla";

describe("ticket sla calculation", () => {
  describe("business hours arithmetic", () => {
    it("adds business hours within the same working day", () => {
      const start = new Date("2026-10-19T09:00:00-03:00");
      const deadline = addBusinessHours(start, 4);

      expect(deadline.toISOString()).toBe(
        new Date("2026-10-19T13:00:00-03:00").toISOString(),
      );
    });

    it("carries remaining hours to the next business day after 18:00", () => {
      const start = new Date("2026-10-19T16:00:00-03:00");
      const deadline = addBusinessHours(start, 4);

      expect(deadline.toISOString()).toBe(
        new Date("2026-10-20T10:00:00-03:00").toISOString(),
      );
    });

    it("skips saturday and sunday when calculating business hours", () => {
      const fridayAfternoon = new Date("2026-10-16T16:00:00-03:00");
      const deadline = addBusinessHours(fridayAfternoon, 4);

      expect(deadline.toISOString()).toBe(
        new Date("2026-10-19T10:00:00-03:00").toISOString(),
      );
    });

    it("starts counting on monday at 08:00 when opened on a weekend", () => {
      const saturday = new Date("2026-10-17T14:30:00-03:00");
      const deadline = addBusinessHours(saturday, 4);

      expect(deadline.toISOString()).toBe(
        new Date("2026-10-19T12:00:00-03:00").toISOString(),
      );
    });

    it("calculates 3 business days and 5 business days accurately", () => {
      const mondayMorning = new Date("2026-10-19T09:00:00-03:00");

      expect(addBusinessHours(mondayMorning, 24).toISOString()).toBe(
        new Date("2026-10-21T13:00:00-03:00").toISOString(),
      );

      expect(addBusinessHours(mondayMorning, 40).toISOString()).toBe(
        new Date("2026-10-23T09:00:00-03:00").toISOString(),
      );
    });
  });

  describe("sla evaluation", () => {
    it("applies 1 continuous hour for critical priority even on weekends", () => {
      const updatedAt = "2026-10-17T23:30:00-03:00";

      const withinSla = evaluateTicketSla(
        {
          status: "waiting_analyst",
          priority: "critical",
          updatedAt,
        },
        new Date("2026-10-18T00:15:00-03:00"),
      );
      expect(withinSla.isOverdue).toBe(false);
      expect(withinSla.slaDueLabel).toBe("resposta em até 1 hora (plantão 24h)");

      const overdue = evaluateTicketSla(
        {
          status: "waiting_analyst",
          priority: "critical",
          updatedAt,
        },
        new Date("2026-10-18T00:31:00-03:00"),
      );
      expect(overdue.isOverdue).toBe(true);
      expect(overdue.slaDueLabel).toBe("Prazo vencido (1 hora)");
    });

    it("marks high priority ticket as overdue after 4 business hours", () => {
      const ticket = {
        status: "waiting_analyst" as const,
        priority: "high" as const,
        updatedAt: "2026-10-19T10:00:00-03:00",
      };

      const atLimit = evaluateTicketSla(
        ticket,
        new Date("2026-10-19T14:00:00-03:00"),
      );
      expect(atLimit.isOverdue).toBe(false);

      const pastLimit = evaluateTicketSla(
        ticket,
        new Date("2026-10-19T14:01:00-03:00"),
      );
      expect(pastLimit.isOverdue).toBe(true);
      expect(pastLimit.slaDueLabel).toBe("Prazo vencido (4 horas úteis)");
    });

    it("evaluates seed tickets as overdue or on time against reference date", () => {
      const overdueTicket = SERVICE_TICKETS.find((t) => t.code === "INC-20311");
      const onTimeTicket = SERVICE_TICKETS.find((t) => t.code === "INC-20298");

      expect(overdueTicket).toBeDefined();
      expect(onTimeTicket).toBeDefined();

      const overdueEval = evaluateTicketSla(
        overdueTicket!,
        DATASET_REFERENCE_DATE,
      );
      expect(overdueEval.isOverdue).toBe(true);
      expect(overdueEval.slaDueLabel).toBe("Prazo vencido (3 dias úteis)");

      const onTimeEval = evaluateTicketSla(
        onTimeTicket!,
        DATASET_REFERENCE_DATE,
      );
      expect(onTimeEval.isOverdue).toBe(false);
      expect(onTimeEval.slaDueLabel).toBe("dentro do prazo (3 dias úteis)");
    });

    it("never marks resolved tickets as overdue", () => {
      const result = evaluateTicketSla(
        {
          status: "resolved",
          priority: "critical",
          updatedAt: "2026-01-01T10:00:00-03:00",
          slaDueLabel: undefined,
        },
        new Date("2026-10-21T10:15:00-03:00"),
      );

      expect(result.isOverdue).toBe(false);
      expect(result.deadlineIso).toBeNull();
    });
  });
});
