import {
  MAX_SESSION_MESSAGES,
  REOPEN_WINDOW_DAYS,
  SERVICE_DESK_SLA_RULES,
  SERVICE_TICKET_CATEGORIES,
  SERVICE_TICKET_TYPES,
} from "@/src/data/service-desk-rules";
import { getHelpCenterArticles } from "@/src/lib/help-center-service";
import {
  handoffReasonSchema,
  ticketCategorySchema,
  ticketPrioritySchema,
  ticketTypeSchema,
} from "@/src/mastra/tools/ticket-schemas";

describe("service desk rules", () => {
  describe("ticket types", () => {
    it("defines incident and request types", () => {
      expect(Object.keys(SERVICE_TICKET_TYPES)).toEqual(["INC", "REQ"]);
      expect(SERVICE_TICKET_TYPES.INC.label).toBe("Incidente");
      expect(SERVICE_TICKET_TYPES.REQ.label).toBe("Requisição");
    });

    it("accepts only inc and req in the zod schema", () => {
      expect(ticketTypeSchema.safeParse("INC").success).toBe(true);
      expect(ticketTypeSchema.safeParse("REQ").success).toBe(true);
      expect(ticketTypeSchema.safeParse("BUG").success).toBe(false);
      expect(ticketTypeSchema.safeParse("TASK").success).toBe(false);
    });
  });

  describe("ticket categories", () => {
    it("exposes the six official categories", () => {
      expect(SERVICE_TICKET_CATEGORIES).toEqual([
        "Acesso",
        "Rede e VPN",
        "Hardware",
        "Software",
        "E-mail",
        "Outros",
      ]);
    });

    it("accepts official categories and rejects non-it categories", () => {
      for (const category of SERVICE_TICKET_CATEGORIES) {
        expect(ticketCategorySchema.safeParse(category).success).toBe(true);
      }

      expect(ticketCategorySchema.safeParse("RH").success).toBe(false);
      expect(ticketCategorySchema.safeParse("Financeiro").success).toBe(false);
      expect(ticketCategorySchema.safeParse("Facilities").success).toBe(false);
    });
  });

  describe("priorities, reopen window, and handoff reasons", () => {
    it("defines sla rules for all four priority levels", () => {
      expect(SERVICE_DESK_SLA_RULES.critical).toMatchObject({
        slaLabel: "1 hora",
        slaHours: 1,
        businessHoursOnly: false,
      });
      expect(SERVICE_DESK_SLA_RULES.high).toMatchObject({
        slaLabel: "4 horas úteis",
        slaHours: 4,
        businessHoursOnly: true,
      });
      expect(SERVICE_DESK_SLA_RULES.medium).toMatchObject({
        slaLabel: "3 dias úteis",
        slaHours: 24,
        businessHoursOnly: true,
      });
      expect(SERVICE_DESK_SLA_RULES.low).toMatchObject({
        slaLabel: "5 dias úteis",
        slaHours: 40,
        businessHoursOnly: true,
      });

      expect(ticketPrioritySchema.safeParse("critical").success).toBe(true);
      expect(ticketPrioritySchema.safeParse("urgent").success).toBe(false);
    });

    it("sets reopen window to 7 days and session limit to 30 messages", () => {
      expect(REOPEN_WINDOW_DAYS).toBe(7);
      expect(MAX_SESSION_MESSAGES).toBe(30);
    });

    it("accepts only the four official handoff reasons", () => {
      expect(handoffReasonSchema.safeParse("employee_requested").success).toBe(
        true,
      );
      expect(handoffReasonSchema.safeParse("critical_incident").success).toBe(
        true,
      );
      expect(handoffReasonSchema.safeParse("overdue_ticket").success).toBe(
        true,
      );
      expect(handoffReasonSchema.safeParse("low_confidence").success).toBe(
        true,
      );
      expect(handoffReasonSchema.safeParse("other").success).toBe(false);
    });
  });

  describe("it scope and help center", () => {
    it("includes redirection guidance for hr, finance, and facilities", async () => {
      const articles = await getHelpCenterArticles();
      const outOfScopeArticle = articles.find((item) => item.id === "kb-009");

      expect(outOfScopeArticle).toBeDefined();
      expect(outOfScopeArticle?.content).toMatch(/RH/i);
      expect(outOfScopeArticle?.content).toMatch(/Financeiro/i);
      expect(outOfScopeArticle?.content).toMatch(/Facilities/i);
    });

    it("preserves operating system conditions for vpn error 809", async () => {
      const networkArticles = await getHelpCenterArticles("Rede e VPN");
      const vpnArticle = networkArticles.find((item) => item.id === "kb-001");

      expect(networkArticles.every((a) => a.category === "Rede e VPN")).toBe(
        true,
      );
      expect(vpnArticle).toBeDefined();
      expect(vpnArticle?.content).toMatch(/Windows 10/i);
      expect(vpnArticle?.content).toMatch(/Windows 11/i);
    });

    it("filters help center articles by official category", async () => {
      const accessArticles = await getHelpCenterArticles("Acesso");
      expect(accessArticles.length).toBeGreaterThan(0);
      expect(accessArticles.every((a) => a.category === "Acesso")).toBe(true);
    });
  });
});
