import { REOPEN_WINDOW_DAYS } from "@/src/data/service-desk-rules";
import {
  executeWithLegacyResilience,
  isLegacyTicketServiceUnavailableError,
} from "@/src/lib/legacy-ticket-gateway";
import { getEmployeeTickets } from "@/src/lib/tickets-service";
import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { authenticatedEmployeeContextSchema } from "../request-context";
import {
  employeeTicketSchema,
  legacyResilienceSchema,
  ticketCategorySchema,
  ticketStatusScopeSchema,
} from "./ticket-schemas";

export const getEmployeeTicketsTool = createTool({
  id: "get-employee-tickets",
  title: "Consultar Chamados do Funcionário",
  description:
    "Consulta exclusivamente os chamados do funcionário autenticado (abertos, resolvidos ou por código específico como INC-20311 ou REQ-10442), retornando detalhes, histórico de atualizações, prazo de SLA, indicador de prazo vencido (isOverdue) e janela de reabertura de 7 dias (canReopen). Use para: (1) verificar se já existe chamado aberto ou resolvido recentemente sobre o mesmo problema antes de abrir um novo chamado (evitar duplicidade); (2) listar chamados abertos quando o funcionário perguntar o status sem citar o número; (3) consultar os detalhes e o prazo de um chamado específico citado ou selecionado pelo funcionário. Nunca expõe chamados de outros funcionários.",
  requestContextSchema: authenticatedEmployeeContextSchema,
  inputSchema: z.object({
    ticketCode: z
      .string()
      .trim()
      .regex(/^(INC|REQ)-\d+$/i, "Use o formato INC-00000 ou REQ-00000.")
      .optional()
      .describe(
        "Código específico de um chamado do funcionário autenticado (ex.: INC-20311 ou REQ-10442). Informe quando o funcionário citar ou selecionar um chamado específico.",
      ),
    statusScope: ticketStatusScopeSchema
      .optional()
      .describe(
        "Filtro por status: 'open' para listar apenas chamados abertos, 'resolved' para encerrados, ou 'all' (padrão) para incluir abertos e resolvidos (ideal para checar duplicidade e chamados reabríveis nos últimos 7 dias).",
      ),
    category: ticketCategorySchema
      .optional()
      .describe(
        "Categoria oficial do service desk para filtrar os chamados. Omita para considerar todas as categorias.",
      ),
    purpose: z
      .enum(["background_check", "show_to_user"])
      .optional()
      .describe(
        "Use 'background_check' ao consultar chamados nos bastidores (ex.: checar duplicidade ou reabertura antes de abrir chamado, sem exibir card). Use 'show_to_user' quando o funcionário pediu para ver/listar seus chamados ou citou um código específico.",
      ),
  }),
  outputSchema: z.object({
    filters: z.object({
      ticketCode: z.string().nullable(),
      statusScope: ticketStatusScopeSchema,
      category: ticketCategorySchema.nullable(),
    }),
    requestedCodeFound: z.boolean().nullable(),
    summary: z.object({
      totalForEmployee: z.number().int().nonnegative(),
      openCount: z.number().int().nonnegative(),
      resolvedCount: z.number().int().nonnegative(),
      overdueCount: z.number().int().nonnegative(),
      reopenableCount: z.number().int().nonnegative(),
      reopenWindowDays: z.number().int().positive(),
    }),
    returnedCount: z.number().int().nonnegative(),
    tickets: z.array(employeeTicketSchema),
    display: z.enum(["none", "detail", "selector"]),
    serviceUnavailable: z.boolean().optional(),
    errorMessage: z.string().nullable().optional(),
    resilience: legacyResilienceSchema.optional(),
  }),
  mcp: {
    annotations: {
      title: "Consultar Chamados do Funcionário",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  execute: async ({ ticketCode, statusScope, category, purpose }, context) => {
    const employeeId = context?.requestContext?.get("employeeId");

    if (!employeeId) {
      throw new Error(
        "Não foi possível identificar o funcionário autenticado no contexto da requisição.",
      );
    }

    const startedAt = Date.now();
    let result: Awaited<ReturnType<typeof getEmployeeTickets>>;
    let resilience: {
      attempts: number;
      recoveredFromOutage: boolean;
      totalLatencyMs: number;
    };

    try {
      const response = await executeWithLegacyResilience(
        "get-employee-tickets",
        () =>
          getEmployeeTickets({
            employeeId,
            ticketCode,
            statusScope: statusScope ?? "all",
            category,
          }),
      );
      result = response.data;
      resilience = response.resilience;
    } catch (error) {
      if (!isLegacyTicketServiceUnavailableError(error)) {
        throw error;
      }

      const failedResilience = {
        attempts: error.attempts,
        recoveredFromOutage: false,
        totalLatencyMs: Date.now() - startedAt,
      };

      context?.observe?.log?.("warn", "legacy_ticket_service_unavailable", {
        employeeId,
        operation: error.operation,
        attempts: error.attempts,
      });

      return {
        filters: {
          ticketCode: ticketCode?.trim().toUpperCase() || null,
          statusScope: statusScope ?? "all",
          category: category ?? null,
        },
        requestedCodeFound: null,
        summary: {
          totalForEmployee: 0,
          openCount: 0,
          resolvedCount: 0,
          overdueCount: 0,
          reopenableCount: 0,
          reopenWindowDays: REOPEN_WINDOW_DAYS,
        },
        returnedCount: 0,
        tickets: [],
        display: "none" as const,
        serviceUnavailable: true,
        errorMessage:
          "O sistema legado de chamados ficou temporariamente indisponível após 3 tentativas. Tente novamente em alguns segundos ou transfira para um analista se for urgente.",
        resilience: failedResilience,
      };
    }

    if (resilience.recoveredFromOutage) {
      context?.observe?.log?.("warn", "legacy_ticket_service_recovered", {
        employeeId,
        operation: "get-employee-tickets",
        attempts: resilience.attempts,
        totalLatencyMs: resilience.totalLatencyMs,
      });
    }

    const effectivePurpose =
      purpose ?? (ticketCode ? "show_to_user" : "background_check");

    let display: "none" | "detail" | "selector" = "none";
    if (effectivePurpose === "show_to_user") {
      if (result.filters.ticketCode) {
        display =
          result.requestedCodeFound && result.tickets.length === 1
            ? "detail"
            : "none";
      } else if (result.tickets.length === 1) {
        display = "detail";
      } else if (result.tickets.length > 1) {
        display = "selector";
      }
    }

    context?.observe?.log?.("info", "employee_tickets_loaded", {
      employeeId,
      ticketCode: result.filters.ticketCode,
      statusScope: result.filters.statusScope,
      category: result.filters.category,
      purpose: effectivePurpose,
      display,
      requestedCodeFound: result.requestedCodeFound,
      returnedCount: result.returnedCount,
      ticketCodes: result.tickets.map((ticket) => ticket.code),
      attempts: resilience.attempts,
    });

    return {
      ...result,
      display,
      serviceUnavailable: false,
      errorMessage: null,
      resilience,
    };
  },
});
