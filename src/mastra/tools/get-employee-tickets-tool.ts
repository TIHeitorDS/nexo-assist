import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { getEmployeeTickets } from "../../../lib/tickets-service";
import { authenticatedEmployeeContextSchema } from "../request-context";

const TICKET_TYPES = ["INC", "REQ"] as const;

const TICKET_CATEGORIES = [
  "Acesso",
  "Rede e VPN",
  "Hardware",
  "Software",
  "E-mail",
  "Outros",
] as const;

const TICKET_PRIORITIES = ["critical", "high", "medium", "low"] as const;

const TICKET_AFFECTED_SCOPES = [
  "self",
  "team",
  "company",
  "unknown",
] as const;

const TICKET_STATUSES = [
  "waiting_analyst",
  "in_progress",
  "approved",
  "resolved",
] as const;

const TICKET_TONES = ["warning", "primary", "success", "neutral"] as const;

const TICKET_STATUS_SCOPES = ["open", "resolved", "all"] as const;

const ticketCategorySchema = z.enum(TICKET_CATEGORIES);
const ticketStatusScopeSchema = z.enum(TICKET_STATUS_SCOPES);

const ticketUpdateSchema = z.object({
  id: z.string(),
  author: z.enum(["employee", "agent", "analyst", "system"]),
  message: z.string(),
  createdAt: z.string(),
});

const employeeTicketSchema = z.object({
  code: z.string(),
  type: z.enum(TICKET_TYPES),
  typeLabel: z.string(),
  title: z.string(),
  description: z.string(),
  category: ticketCategorySchema,
  priority: z.enum(TICKET_PRIORITIES),
  priorityLabel: z.string(),
  affected: z.enum(TICKET_AFFECTED_SCOPES),
  affectedLabel: z.string(),
  status: z.enum(TICKET_STATUSES),
  statusLabel: z.string(),
  statusTone: z.enum(TICKET_TONES),
  isOpen: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
  resolvedAt: z.string().nullable(),
  openedAt: z.string(),
  updatedAtLabel: z.string(),
  resolvedAtLabel: z.string().nullable(),
  slaLabel: z.string(),
  slaDueLabel: z.string().nullable(),
  slaBusinessHoursOnly: z.boolean(),
  isOverdue: z.boolean(),
  canReopen: z.boolean(),
  daysSinceResolved: z.number().int().nonnegative().nullable(),
  lastEvent: z.string(),
  lastEventTime: z.string(),
  updates: z.array(ticketUpdateSchema),
});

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
  execute: async ({ ticketCode, statusScope, category }, context) => {
    const employeeId = context?.requestContext?.get("employeeId");

    if (!employeeId) {
      throw new Error(
        "Não foi possível identificar o funcionário autenticado no contexto da requisição.",
      );
    }

    const result = await getEmployeeTickets({
      employeeId,
      ticketCode,
      statusScope: statusScope ?? "all",
      category,
    });

    context?.observe?.log?.("info", "employee_tickets_loaded", {
      employeeId,
      ticketCode: result.filters.ticketCode,
      statusScope: result.filters.statusScope,
      category: result.filters.category,
      requestedCodeFound: result.requestedCodeFound,
      returnedCount: result.returnedCount,
      ticketCodes: result.tickets.map((ticket) => ticket.code),
    });

    return result;
  },
});
