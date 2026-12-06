import type { NexoUIMessagePart } from "@/src/types/chat";
import type {
  AgentConfidenceLevel,
  AgentDecisionIntent,
  AgentDecisionRecord,
} from "@/src/types/definitions";

export const AGENT_DECISION_INTENTS = [
  "help_center_answer",
  "check_ticket_status",
  "open_ticket_draft",
  "confirm_ticket_open",
  "update_ticket_draft",
  "reopen_ticket_draft",
  "collect_information",
  "transfer_to_analyst",
  "redirect_out_of_scope",
  "general_assistance",
] as const;

export const AGENT_DECISION_INTENT_LABELS: Record<AgentDecisionIntent, string> =
  {
    help_center_answer: "Resposta pela central de ajuda",
    check_ticket_status: "Consulta de chamado",
    open_ticket_draft: "Abertura de chamado",
    confirm_ticket_open: "Confirmação de chamado",
    update_ticket_draft: "Atualização de chamado",
    reopen_ticket_draft: "Reabertura de chamado",
    collect_information: "Coleta de informações",
    transfer_to_analyst: "Transferência para analista",
    redirect_out_of_scope: "Fora do escopo de TI",
    general_assistance: "Atendimento geral",
  };

const PRIORITY_LABELS: Record<string, string> = {
  critical: "Crítica (1h · plantão 24h)",
  high: "Alta (4h úteis)",
  medium: "Média (3 dias úteis)",
  low: "Baixa (5 dias úteis)",
};

export interface DecisionToolTraceItem {
  key: string;
  title: string;
  summary: string;
  detail?: string;
  tone: "loading" | "done" | "error";
}

export interface ExtractedDecisionData {
  decision: AgentDecisionRecord | null;
  isSynthesized: boolean;
  toolTraces: DecisionToolTraceItem[];
}

export function resolveConfidenceLevel(
  confidence: number,
): AgentConfidenceLevel {
  if (confidence >= 0.8) return "high";
  if (confidence >= 0.6) return "medium";
  return "low";
}

export function isValidDecisionIntent(
  value: unknown,
): value is AgentDecisionIntent {
  return typeof value === "string" && value in AGENT_DECISION_INTENT_LABELS;
}

export function normalizeDecisionRecord(input: {
  intent: AgentDecisionIntent;
  intentLabel?: string;
  understood: string;
  actionTaken: string;
  confidence: number;
  confidencePercent?: number;
  confidenceLevel?: AgentConfidenceLevel;
  rationale: string;
  rulesApplied?: readonly string[];
  recordedAt?: string;
}): AgentDecisionRecord & { rulesApplied: string[] } {
  const confidence =
    Math.round(Math.min(1, Math.max(0, input.confidence)) * 100) / 100;
  const confidencePercent =
    typeof input.confidencePercent === "number" &&
    Number.isFinite(input.confidencePercent)
      ? Math.round(Math.min(100, Math.max(0, input.confidencePercent)))
      : Math.round(confidence * 100);
  const rulesApplied = Array.from(
    new Set(
      (input.rulesApplied ?? [])
        .map((item) => item.trim())
        .filter((item) => item.length > 0),
    ),
  ).slice(0, 6);

  return {
    intent: input.intent,
    intentLabel: input.intentLabel?.trim() || AGENT_DECISION_INTENT_LABELS[input.intent],
    understood: input.understood.trim(),
    actionTaken: input.actionTaken.trim(),
    confidence,
    confidencePercent,
    confidenceLevel: input.confidenceLevel ?? resolveConfidenceLevel(confidence),
    rationale: input.rationale.trim(),
    rulesApplied,
    recordedAt: input.recordedAt ?? "",
  };
}

export function parseDecisionPayload(
  raw: unknown,
): AgentDecisionRecord | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const c = raw as Record<string, unknown>;

  if (
    !isValidDecisionIntent(c.intent) ||
    typeof c.understood !== "string" ||
    typeof c.actionTaken !== "string" ||
    typeof c.rationale !== "string" ||
    typeof c.confidence !== "number" ||
    !Number.isFinite(c.confidence)
  ) {
    return undefined;
  }

  return normalizeDecisionRecord({
    intent: c.intent,
    intentLabel: typeof c.intentLabel === "string" ? c.intentLabel : undefined,
    understood: c.understood,
    actionTaken: c.actionTaken,
    confidence: c.confidence,
    confidencePercent:
      typeof c.confidencePercent === "number" ? c.confidencePercent : undefined,
    confidenceLevel:
      c.confidenceLevel === "high" ||
      c.confidenceLevel === "medium" ||
      c.confidenceLevel === "low"
        ? c.confidenceLevel
        : undefined,
    rationale: c.rationale,
    rulesApplied: Array.isArray(c.rulesApplied)
      ? c.rulesApplied.filter((item): item is string => typeof item === "string")
      : [],
    recordedAt: typeof c.recordedAt === "string" ? c.recordedAt : "",
  });
}

export function extractDecisionFromMastraParts(
  parts: readonly unknown[] | undefined,
): AgentDecisionRecord | undefined {
  if (!Array.isArray(parts)) return undefined;
  let latest: AgentDecisionRecord | undefined;

  for (const part of parts) {
    if (!part || typeof part !== "object") continue;
    const record = part as Record<string, unknown>;

    if (
      record.type === "tool-invocation" &&
      record.toolInvocation &&
      typeof record.toolInvocation === "object"
    ) {
      const inv = record.toolInvocation as Record<string, unknown>;
      if (
        inv.toolName === "recordDecisionTool" ||
        inv.toolName === "record-decision"
      ) {
        latest =
          parseDecisionPayload(inv.result) ??
          parseDecisionPayload(inv.args) ??
          latest;
      }
    } else if (record.type === "tool-recordDecisionTool") {
      latest =
        parseDecisionPayload(record.output) ??
        parseDecisionPayload(record.input) ??
        latest;
    }
  }

  return latest;
}

function formatResilienceNote(resilience?: {
  attempts: number;
  recoveredFromOutage: boolean;
}): string | undefined {
  if (!resilience?.recoveredFromOutage) return undefined;
  return `Sistema de chamados oscilou · recuperado automaticamente na tentativa ${resilience.attempts}`;
}

function appendDetail(
  base: string | undefined,
  extra: string | undefined,
): string | undefined {
  if (base && extra) return `${base} · ${extra}`;
  return base ?? extra;
}

function toTraceItem(
  key: string,
  part: NexoUIMessagePart,
): DecisionToolTraceItem | null {
  if (part.type === "tool-getHelperTool") {
    if (part.state === "output-available") {
      const n = part.output.totalArticles;
      const scope = part.output.appliedCategory
        ? `em ${part.output.appliedCategory}`
        : "em todas as categorias";
      return {
        key,
        title: "Central de ajuda",
        summary: `Consultou ${n} ${n === 1 ? "artigo" : "artigos"} ${scope}`,
        tone: "done",
      };
    }
    return {
      key,
      title: "Central de ajuda",
      summary:
        part.state === "output-error"
          ? "Falha ao consultar a central de ajuda"
          : "Buscando artigos na central de ajuda…",
      tone: part.state === "output-error" ? "error" : "loading",
    };
  }

  if (part.type === "tool-getEmployeeTicketsTool") {
    const code = part.input?.ticketCode?.trim().toUpperCase();
    if (part.state === "output-available") {
      if (part.output.serviceUnavailable) {
        return {
          key,
          title: "Chamados do funcionário",
          summary: "Sistema de chamados temporariamente indisponível",
          detail:
            part.output.errorMessage ??
            `Indisponível após ${part.output.resilience?.attempts ?? 3} tentativas`,
          tone: "error",
        };
      }

      const target = part.output.filters.ticketCode ?? code;
      const ticket = part.output.tickets[0];
      const summary = target
        ? part.output.requestedCodeFound && ticket
          ? `Consultou ${ticket.code} · ${ticket.statusLabel}${ticket.isOverdue ? " (prazo vencido)" : ""}`
          : `Chamado ${target} não encontrado na conta do funcionário`
        : `Encontrou ${part.output.returnedCount} chamado(s) (${part.output.summary.openCount} aberto(s)${part.output.summary.overdueCount > 0 ? `, ${part.output.summary.overdueCount} vencido(s)` : ""})`;
      const baseDetail =
        part.input?.purpose === "background_check"
          ? "Checagem preventiva de duplicidade e reabertura (7 dias)"
          : "Consulta restrita ao funcionário autenticado";
      return {
        key,
        title: "Chamados do funcionário",
        summary,
        detail: appendDetail(
          baseDetail,
          formatResilienceNote(part.output.resilience),
        ),
        tone: "done",
      };
    }
    return {
      key,
      title: "Chamados do funcionário",
      summary:
        part.state === "output-error"
          ? `Erro ao consultar ${code ?? "chamados"}`
          : `Consultando ${code ?? "chamados"}…`,
      tone: part.state === "output-error" ? "error" : "loading",
    };
  }

  if (part.type === "tool-createTicketTool") {
    const priority = part.input?.priority
      ? (PRIORITY_LABELS[part.input.priority] ?? part.input.priority)
      : "";
    if (part.state === "output-available") {
      if (part.output.outcome === "service_unavailable") {
        return {
          key,
          title: "Abertura de chamado",
          summary: "Sistema de chamados indisponível ao criar",
          detail: part.output.message,
          tone: "error",
        };
      }
      const summary =
        part.output.outcome === "created" && part.output.ticket
          ? `Abriu ${part.output.ticket.code} (${part.output.ticket.type} · ${part.output.ticket.category})`
          : part.output.message;
      return {
        key,
        title: "Abertura de chamado",
        summary,
        detail: appendDetail(
          part.input?.priorityReason,
          formatResilienceNote(part.output.resilience),
        ),
        tone: "done",
      };
    }
    return {
      key,
      title: "Abertura de chamado",
      summary:
        part.state === "output-error"
          ? "Erro ao abrir o chamado"
          : part.input?.title
            ? `Rascunho ${part.input.type} · ${part.input.category}${priority ? ` · ${priority}` : ""}`
            : "Preparando rascunho do chamado…",
      detail: part.input?.priorityReason,
      tone:
        part.state === "output-error"
          ? "error"
          : part.state === "input-available"
            ? "done"
            : "loading",
    };
  }

  if (part.type === "tool-updateTicketTool") {
    const title = part.input?.reopen
      ? "Reabertura de chamado"
      : "Atualização de chamado";
    if (part.state === "output-available") {
      return {
        key,
        title,
        summary: part.output.message,
        detail: appendDetail(
          part.input?.priorityReason,
          formatResilienceNote(part.output.resilience),
        ),
        tone:
          part.output.outcome === "service_unavailable" ? "error" : "done",
      };
    }
    return {
      key,
      title,
      summary:
        part.state === "output-error"
          ? "Erro ao atualizar o chamado"
          : `Preparando rascunho para ${part.input?.ticketCode ?? "o chamado"}`,
      tone:
        part.state === "output-error"
          ? "error"
          : part.state === "input-available"
            ? "done"
            : "loading",
    };
  }

  if (part.type === "tool-transferToAnalystTool") {
    if (part.state === "output-available") {
      const handoff = part.output.handoff;
      const resilienceNote = part.output.serviceUnavailable
        ? "Conversa encaminhada ao analista mesmo com instabilidade no sistema de chamados"
        : formatResilienceNote(part.output.resilience);
      return {
        key,
        title: "Transferência para analista",
        summary: handoff
          ? `${handoff.analyst.name} (${handoff.analyst.team}) · ${handoff.reasonLabel}`
          : part.output.message,
        detail: appendDetail(handoff?.summary, resilienceNote),
        tone: "done",
      };
    }
    return {
      key,
      title: "Transferência para analista",
      summary:
        part.state === "output-error"
          ? "Erro ao transferir para analista"
          : "Transferindo conversa para um analista…",
      tone: part.state === "output-error" ? "error" : "loading",
    };
  }

  if (part.type === "tool-askUserTool" && part.input?.question) {
    const answer =
      part.state === "output-available"
        ? (typeof part.output === "string"
            ? part.output
            : part.output?.content ?? ""
          )
            .replace(/^User answered:\s*/i, "")
            .trim()
        : "";
    return {
      key,
      title: "Pergunta ao funcionário",
      summary: part.input.question,
      detail: answer ? `Resposta: ${answer}` : undefined,
      tone: "done",
    };
  }

  return null;
}

export function extractDecisionFromParts(
  messageId: string,
  parts: NexoUIMessagePart[],
): ExtractedDecisionData {
  let explicitDecision: AgentDecisionRecord | null = null;
  const toolTraces: DecisionToolTraceItem[] = [];

  parts.forEach((part, index) => {
    if (part.type === "tool-recordDecisionTool") {
      explicitDecision =
        (part.state === "output-available"
          ? part.output
          : part.state === "input-available" && part.input?.understood
            ? normalizeDecisionRecord(part.input)
            : null) ?? explicitDecision;
      return;
    }

    const trace = toTraceItem(`${messageId}-trace-${index}`, part);
    if (trace) toolTraces.push(trace);
  });

  if (explicitDecision) {
    return { decision: explicitDecision, isSynthesized: false, toolTraces };
  }

  if (toolTraces.length === 0) {
    return { decision: null, isSynthesized: false, toolTraces };
  }

  const lastTrace = toolTraces[toolTraces.length - 1];
  return {
    decision: normalizeDecisionRecord({
      intent: "general_assistance",
      understood:
        "Processou a solicitação do funcionário usando as ferramentas do service desk.",
      actionTaken: `${lastTrace.title}: ${lastTrace.summary}`,
      confidence: 0.85,
      rationale:
        lastTrace.detail ??
        "Resumo reconstruído automaticamente a partir das etapas executadas.",
    }),
    isSynthesized: true,
    toolTraces,
  };
}
