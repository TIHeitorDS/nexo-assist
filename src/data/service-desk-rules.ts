import type {
  ServiceDeskSlaRule,
  ServiceTicketCategory,
  ServiceTicketPriority,
  ServiceTicketType,
} from "@/src/types/definitions";

export const SERVICE_TICKET_TYPES: Record<
  ServiceTicketType,
  { code: ServiceTicketType; label: string; description: string }
> = {
  INC: {
    code: "INC",
    label: "Incidente",
    description: "Quando algo parou ou não funciona.",
  },
  REQ: {
    code: "REQ",
    label: "Requisição",
    description: "Quando é um pedido de acesso, equipamento ou software.",
  },
};

export const SERVICE_TICKET_CATEGORIES: readonly ServiceTicketCategory[] = [
  "Acesso",
  "Rede e VPN",
  "Hardware",
  "Software",
  "E-mail",
  "Outros",
];

export const SERVICE_DESK_SLA_RULES: Record<
  ServiceTicketPriority,
  ServiceDeskSlaRule
> = {
  critical: {
    priority: "critical",
    label: "Crítica",
    whenToUse: "Algo parado para uma equipe ou para a empresa",
    slaLabel: "1 hora",
    slaHours: 1,
    businessHoursOnly: false,
  },
  high: {
    priority: "high",
    label: "Alta",
    whenToUse: "Impede uma pessoa de trabalhar, ou há um compromisso no mesmo dia",
    slaLabel: "4 horas úteis",
    slaHours: 4,
    businessHoursOnly: true,
  },
  medium: {
    priority: "medium",
    label: "Média",
    whenToUse: "Atrapalha, mas há alternativa",
    slaLabel: "3 dias úteis",
    slaHours: 24,
    businessHoursOnly: true,
  },
  low: {
    priority: "low",
    label: "Baixa",
    whenToUse: "Pedidos e melhorias sem urgência",
    slaLabel: "5 dias úteis",
    slaHours: 40,
    businessHoursOnly: true,
  },
};

export const REOPEN_WINDOW_DAYS = 7;
export const MAX_SESSION_MESSAGES = 30;
