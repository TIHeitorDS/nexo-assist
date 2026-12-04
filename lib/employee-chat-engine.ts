import {
  REOPEN_WINDOW_DAYS,
  SERVICE_DESK_SLA_RULES,
  SERVICE_TICKET_TYPES,
} from "@/data/service-desk-rules";
import type {
  Employee,
  HelpCenterArticle,
  ServiceTicket,
  ServiceTicketAffectedScope,
  ServiceTicketCategory,
  ServiceTicketOpening,
  ServiceTicketPriority,
  ServiceTicketType,
  TicketCardField,
  TicketCardProps,
  TicketSelectorItem,
  TicketStatusTone,
  TicketTone,
} from "@/types/definitions";

const STOP_WORDS = new Set([
  "a",
  "ao",
  "aos",
  "as",
  "com",
  "como",
  "da",
  "das",
  "de",
  "do",
  "dos",
  "e",
  "em",
  "esta",
  "estou",
  "eu",
  "faz",
  "fazer",
  "fui",
  "ja",
  "me",
  "meu",
  "meus",
  "minha",
  "na",
  "nao",
  "nas",
  "no",
  "nos",
  "o",
  "os",
  "ou",
  "para",
  "pelo",
  "pela",
  "por",
  "preciso",
  "qual",
  "quais",
  "que",
  "quero",
  "se",
  "sem",
  "sobre",
  "ta",
  "tem",
  "tenho",
  "to",
  "um",
  "uma",
]);

export const AFFECTED_SCOPE_LABELS: Record<ServiceTicketAffectedScope, string> =
  {
    self: "Somente você",
    team: "Minha equipe",
    company: "Toda a empresa",
    unknown: "Não informado",
  };

export const AFFECTED_OPTIONS = [
  "Só eu",
  "Minha equipe",
  "Toda a empresa",
  "Não sei",
] as const;

export function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(value: string): string[] {
  return normalizeText(value)
    .split(" ")
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

export function extractTicketCode(text: string): string | null {
  const match = text.match(/\b(INC|REQ)-\d+\b/i);
  return match ? match[0].toUpperCase() : null;
}

export function isTicketStatusIntent(text: string): boolean {
  const normalized = normalizeText(text);
  return (
    normalized.includes("status") ||
    normalized.includes("meus chamados") ||
    normalized.includes("meu chamado") ||
    normalized.includes("ver chamados") ||
    normalized.includes("ver meus chamados") ||
    normalized.includes("como esta meu chamado") ||
    normalized.includes("chamado aberto") ||
    normalized.includes("andamento")
  );
}

export function isOpenNewTicketIntent(text: string): boolean {
  const normalized = normalizeText(text);
  return (
    normalized === "abrir um chamado" ||
    normalized === "abrir chamado" ||
    normalized.includes("abrir um chamado") ||
    normalized.includes("abrir novo chamado") ||
    normalized.includes("criar chamado") ||
    normalized.includes("novo chamado")
  );
}

export function isHumanHandoffIntent(text: string): boolean {
  const normalized = normalizeText(text);
  return (
    normalized.includes("falar com um analista") ||
    normalized.includes("falar com analista") ||
    normalized.includes("falar com atendente") ||
    normalized.includes("chamar um analista") ||
    normalized.includes("chamar analista") ||
    normalized.includes("atendente humano") ||
    normalized.includes("transferir")
  );
}

export function isOutOfScopeQuery(text: string): boolean {
  const normalized = normalizeText(text);
  return [
    "ferias",
    "folha de pagamento",
    "holerite",
    "beneficio",
    "vale refeicao",
    "plano de saude",
    "reembolso",
    "nota fiscal",
    "facilities",
    "ar condicionado",
    "limpeza",
    "manutencao predial",
    "rh ",
    " rh",
  ].some(
    (keyword) =>
      normalized === keyword.trim() || normalized.includes(keyword),
  );
}

export function searchHelpCenterArticles(
  query: string,
  articles: readonly HelpCenterArticle[],
): HelpCenterArticle | null {
  const normalizedQuery = normalizeText(query);
  const tokens = tokenize(query);

  if (tokens.length === 0) return null;

  let bestArticle: HelpCenterArticle | null = null;
  let bestScore = 0;

  for (const article of articles) {
    let score = 0;
    const normalizedTitle = normalizeText(article.title);
    const normalizedContent = normalizeText(article.content);
    const normalizedCategory = normalizeText(article.category);
    const normalizedTags = article.tags.map(normalizeText);

    for (const tag of normalizedTags) {
      if (tag.length >= 2 && normalizedQuery.includes(tag)) {
        score += tag.includes(" ") ? 8 : 5;
      }
    }

    if (normalizedQuery.includes(normalizedTitle)) {
      score += 10;
    }

    for (const token of tokens) {
      if (normalizedTags.some((tag) => tag.includes(token))) {
        score += 4;
      }
      if (normalizedTitle.includes(token)) {
        score += 3;
      }
      if (normalizedCategory.includes(token)) {
        score += 2;
      }
      if (normalizedContent.includes(token)) {
        score += 1;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestArticle = article;
    }
  }

  return bestScore >= 4 ? bestArticle : null;
}

export function findDuplicateOrRecentTicket(
  query: string,
  tickets: readonly ServiceTicket[],
  referenceDate = new Date("2026-10-21T10:15:00-03:00"),
): { ticket: ServiceTicket; relation: "open" | "reopenable" } | null {
  const tokens = tokenize(query).filter(
    (token) => !["chamado", "problema", "erro", "ajuda"].includes(token),
  );
  if (tokens.length === 0) return null;

  let bestMatch: {
    ticket: ServiceTicket;
    relation: "open" | "reopenable";
    score: number;
  } | null = null;

  for (const ticket of tickets) {
    const isResolved = ticket.status === "resolved";
    if (isResolved) {
      if (!ticket.resolvedAt) continue;
      const diffMs =
        referenceDate.getTime() - new Date(ticket.resolvedAt).getTime();
      const diffDays = diffMs / (1000 * 60 * 60 * 24);
      if (diffDays > REOPEN_WINDOW_DAYS) continue;
    }

    const haystack = normalizeText(
      `${ticket.title} ${ticket.description} ${ticket.category}`,
    );

    let score = 0;
    for (const token of tokens) {
      if (haystack.includes(token)) {
        score += token.length >= 5 ? 3 : 2;
      }
    }

    if (score >= 4 && (!bestMatch || score > bestMatch.score)) {
      bestMatch = {
        ticket,
        relation: isResolved ? "reopenable" : "open",
        score,
      };
    }
  }

  return bestMatch
    ? { ticket: bestMatch.ticket, relation: bestMatch.relation }
    : null;
}

export function parseAffectedScope(text: string): ServiceTicketAffectedScope {
  const normalized = normalizeText(text);
  if (
    normalized.includes("toda a empresa") ||
    normalized.includes("empresa inteira") ||
    normalized.includes("todos")
  ) {
    return "company";
  }
  if (
    normalized.includes("minha equipe") ||
    normalized.includes("equipe") ||
    normalized.includes("time") ||
    normalized.includes("setor")
  ) {
    return "team";
  }
  if (normalized.includes("nao sei")) {
    return "unknown";
  }
  return "self";
}

export function inferTicketType(text: string): ServiceTicketType {
  const normalized = normalizeText(text);
  const requestHints = [
    "pedir",
    "pedido",
    "solicitar",
    "solicitacao",
    "requisicao",
    "segundo monitor",
    "novo monitor",
    "equipamento",
    "headset",
    "teclado",
    "mouse",
    "instalar",
    "licenca",
    "liberacao",
    "liberar acesso",
    "acesso ao",
    "acesso a",
    "voucher",
  ];
  const incidentHints = [
    "erro",
    "nao funciona",
    "nao conecta",
    "nao abre",
    "parou",
    "lento",
    "travando",
    "bloquead",
    "offline",
    "caiu",
    "falha",
    "problema",
  ];

  const isIncident = incidentHints.some((hint) => normalized.includes(hint));
  if (isIncident) return "INC";

  const isRequest = requestHints.some((hint) => normalized.includes(hint));
  return isRequest ? "REQ" : "INC";
}

export function inferTicketCategory(text: string): ServiceTicketCategory {
  const normalized = normalizeText(text);

  if (
    normalized.includes("vpn") ||
    normalized.includes("wi-fi") ||
    normalized.includes("wifi") ||
    normalized.includes("rede") ||
    normalized.includes("internet")
  ) {
    return "Rede e VPN";
  }

  if (
    normalized.includes("outlook") ||
    normalized.includes("e-mail") ||
    normalized.includes("email") ||
    normalized.includes("assinatura")
  ) {
    return "E-mail";
  }

  if (
    normalized.includes("senha") ||
    normalized.includes("acesso") ||
    normalized.includes("permissao") ||
    normalized.includes("login") ||
    normalized.includes("sap") ||
    normalized.includes("sharepoint")
  ) {
    return "Acesso";
  }

  if (
    normalized.includes("notebook") ||
    normalized.includes("monitor") ||
    normalized.includes("impressora") ||
    normalized.includes("teclado") ||
    normalized.includes("headset") ||
    normalized.includes("mouse") ||
    normalized.includes("hardware")
  ) {
    return "Hardware";
  }

  if (
    normalized.includes("excel") ||
    normalized.includes("figma") ||
    normalized.includes("sistema") ||
    normalized.includes("software") ||
    normalized.includes("aplicativo") ||
    normalized.includes("wms")
  ) {
    return "Software";
  }

  return "Outros";
}

export function inferTicketPriority(
  text: string,
  type: ServiceTicketType,
  affected: ServiceTicketAffectedScope,
): ServiceTicketPriority {
  const normalized = normalizeText(text);

  if (type === "INC" && (affected === "team" || affected === "company")) {
    return "critical";
  }

  const highUrgencyHints = [
    "reuniao",
    "hoje",
    "cliente",
    "urgente",
    "impede",
    "nao consigo trabalhar",
    "parado",
    "agora",
    "fechamento",
    "14h",
    "apresentacao",
  ];
  if (highUrgencyHints.some((hint) => normalized.includes(hint))) {
    return "high";
  }

  if (type === "REQ") {
    return "low";
  }

  return "medium";
}

export function buildTicketTitle(
  problemText: string,
  category: ServiceTicketCategory,
): string {
  const normalized = normalizeText(problemText);
  if (normalized.includes("809") && normalized.includes("vpn")) {
    return "VPN não conecta no notebook — erro 809";
  }
  const cleaned = problemText.trim().replace(/\s+/g, " ");
  if (cleaned.length <= 64) {
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }
  return `${category}: ${cleaned.slice(0, 56).trim()}…`;
}

export function classifyTicketOpening(
  problemText: string,
  affectedAnswerText: string,
  employee: Employee,
): ServiceTicketOpening {
  const combinedText = `${problemText} ${affectedAnswerText}`;
  const type = inferTicketType(problemText);
  const category = inferTicketCategory(problemText);
  const affected = parseAffectedScope(affectedAnswerText);
  const priority = inferTicketPriority(combinedText, type, affected);
  const title = buildTicketTitle(problemText, category);

  const extraContext =
    affectedAnswerText.trim().length > 18
      ? ` ${affectedAnswerText.trim()}`
      : "";

  const description = `${problemText.trim()} (Equipamento: ${employee.os} · ${employee.department}).${extraContext}`;

  return {
    title,
    description,
    type,
    category,
    priority,
    affected,
  };
}

function getPriorityTone(priority: ServiceTicketPriority): TicketTone {
  switch (priority) {
    case "critical":
    case "high":
      return "warning";
    case "medium":
    case "low":
      return "neutral";
  }
}

export function toDraftTicketCard(
  opening: ServiceTicketOpening,
  draftCode: string,
): TicketCardProps {
  const slaRule = SERVICE_DESK_SLA_RULES[opening.priority];
  const typeInfo = SERVICE_TICKET_TYPES[opening.type];

  const fields: TicketCardField[] = [
    { label: "Tipo e categoria", value: `${typeInfo.code} · ${opening.category}` },
    {
      label: "Prioridade",
      value: slaRule.label,
      dotTone: getPriorityTone(opening.priority),
      note: `· resposta em até ${slaRule.slaLabel}`,
    },
    { label: "Afetados", value: AFFECTED_SCOPE_LABELS[opening.affected] },
  ];

  return {
    kind: `Novo chamado (${typeInfo.label})`,
    code: draftCode,
    statusLabel: "Aguardando confirmação",
    statusTone: "warning",
    title: opening.title,
    description: opening.description,
    fields,
    showConfirmationActions: true,
    draftState: "pending",
  };
}

export function toTicketCardProps(ticket: ServiceTicket): TicketCardProps {
  const slaRule = SERVICE_DESK_SLA_RULES[ticket.priority];
  const typeInfo = SERVICE_TICKET_TYPES[ticket.type];

  const fields: TicketCardField[] = [
    { label: "Categoria", value: `${typeInfo.code} › ${ticket.category}` },
    {
      label: "Prioridade",
      value: slaRule.label,
      dotTone: getPriorityTone(ticket.priority),
    },
    { label: "Aberto em", value: ticket.openedAt },
    {
      label: "Última atualização",
      value: ticket.updatedAtLabel,
      valueTone: ticket.isOverdue ? "warning" : "default",
      note: ticket.isOverdue
        ? "· prazo vencido"
        : ticket.slaDueLabel
          ? `· ${ticket.slaDueLabel}`
          : undefined,
    },
  ];

  return {
    kind: typeInfo.label,
    code: ticket.code,
    statusLabel: ticket.statusLabel,
    statusTone: ticket.statusTone,
    title: ticket.title,
    description: ticket.description,
    fields,
  };
}

function toSelectorTone(tone: TicketTone): TicketStatusTone {
  if (tone === "primary" || tone === "success" || tone === "warning") {
    return tone;
  }
  return "warning";
}

export function toTicketSelectorItems(
  tickets: readonly ServiceTicket[],
  selectedCode?: string,
): TicketSelectorItem[] {
  return tickets.map((ticket) => ({
    code: ticket.code,
    title: ticket.title,
    statusLabel: ticket.statusLabel,
    statusTone: toSelectorTone(ticket.statusTone),
    date: ticket.openedAt.split(",")[0] ?? ticket.openedAt,
    selected: ticket.code === selectedCode,
  }));
}

export function createServiceTicketFromOpening(
  opening: ServiceTicketOpening,
  employee: Employee,
  existingTickets: readonly ServiceTicket[],
): ServiceTicket {
  const samePrefixNumbers = existingTickets
    .filter((ticket) => ticket.type === opening.type)
    .map((ticket) => Number(ticket.code.split("-")[1] ?? 0));

  const baseNumber = opening.type === "INC" ? 20520 : 10520;
  const nextNumber = Math.max(baseNumber, ...samePrefixNumbers) + 1;
  const code = `${opening.type}-${nextNumber}` as const;

  const slaRule = SERVICE_DESK_SLA_RULES[opening.priority];
  const now = new Date();
  const timeLabel = now.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return {
    ...opening,
    code,
    employeeId: employee.id,
    priorityLabel: `prioridade ${slaRule.label.toLowerCase()}`,
    affectedLabel: AFFECTED_SCOPE_LABELS[opening.affected],
    status: "waiting_analyst",
    statusLabel: "Aguardando analista",
    statusTone: "warning",
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    openedAt: `Hoje, ${timeLabel}`,
    updatedAtLabel: "agora",
    slaDueLabel: `resposta em até ${slaRule.slaLabel}`,
    isOverdue: false,
    lastEvent: "Chamado criado pelo Nexo Assist",
    lastEventTime: timeLabel,
    updates: [
      {
        id: `upd-${code}-1`,
        author: "agent",
        message: "Chamado confirmado pelo funcionário e aberto no service desk.",
        createdAt: now.toISOString(),
      },
    ],
  };
}
