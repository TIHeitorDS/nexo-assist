"use client";

import {
  CONFIDENCE_META,
  DecisionDetailsPanel,
} from "@/src/components/chat-decision-inspector";
import { extractDecisionFromParts } from "@/src/lib/agent-decisions";
import type { NexoUIMessagePart } from "@/src/types/chat";
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
} from "lucide-react";
import { useId, useState } from "react";

interface ToolStepItem {
  key: string;
  tone: "loading" | "done" | "error";
  label: string;
}

function hasSuspendedPartForToolCall(
  parts: NexoUIMessagePart[],
  toolCallId: string,
): boolean {
  return parts.some(
    (part) =>
      part.type === "data-tool-call-suspended" &&
      part.data.toolCallId === toolCallId,
  );
}

function toToolStepItems(
  messageId: string,
  parts: NexoUIMessagePart[],
): ToolStepItem[] {
  const items: ToolStepItem[] = [];

  parts.forEach((part, index) => {
    if (part.type === "tool-getHelperTool") {
      if (
        part.state === "input-streaming" ||
        part.state === "input-available"
      ) {
        items.push({
          key: `${messageId}-${index}`,
          tone: "loading",
          label: "buscando na central de ajuda…",
        });
      } else if (part.state === "output-available") {
        items.push({
          key: `${messageId}-${index}`,
          tone: "done",
          label: "buscou na central de ajuda",
        });
      } else if (part.state === "output-error") {
        items.push({
          key: `${messageId}-${index}`,
          tone: "error",
          label: "erro ao buscar na central de ajuda",
        });
      }
      return;
    }

    if (part.type === "tool-getEmployeeTicketsTool") {
      const inputCode = part.input?.ticketCode?.trim().toUpperCase() || null;

      if (
        part.state === "input-streaming" ||
        part.state === "input-available"
      ) {
        items.push({
          key: `${messageId}-${index}`,
          tone: "loading",
          label: inputCode
            ? `consultando o ${inputCode}…`
            : "consultando seus chamados…",
        });
      } else if (part.state === "output-available") {
        if (part.output.serviceUnavailable) {
          items.push({
            key: `${messageId}-${index}`,
            tone: "error",
            label: "sistema de chamados indisponível",
          });
          return;
        }

        const ticketCode = part.output.filters.ticketCode ?? inputCode;

        items.push({
          key: `${messageId}-${index}`,
          tone: "done",
          label: ticketCode
            ? `consultou o ${ticketCode}`
            : "consultou seus chamados",
        });

        if (ticketCode && part.output.requestedCodeFound) {
          items.push({
            key: `${messageId}-${index}-sla`,
            tone: "done",
            label: "calculou o prazo",
          });
        }
      } else if (part.state === "output-error") {
        items.push({
          key: `${messageId}-${index}`,
          tone: "error",
          label: inputCode
            ? `erro ao consultar o ${inputCode}`
            : "erro ao consultar seus chamados",
        });
      }
      return;
    }

    if (part.type === "tool-createTicketTool") {
      if (part.state === "output-available") {
        if (part.output.outcome === "created" && part.output.ticket) {
          items.push({
            key: `${messageId}-${index}-priority`,
            tone: "done",
            label: "classificou a prioridade",
          });
          items.push({
            key: `${messageId}-${index}`,
            tone: "done",
            label: `abriu o chamado ${part.output.ticket.code}`,
          });
        } else if (part.output.outcome === "edit_requested") {
          items.push({
            key: `${messageId}-${index}`,
            tone: "done",
            label: "solicitou ajuste no rascunho",
          });
        } else if (part.output.outcome === "cancelled") {
          items.push({
            key: `${messageId}-${index}`,
            tone: "done",
            label: "cancelou a abertura do chamado",
          });
        } else if (part.output.outcome === "service_unavailable") {
          items.push({
            key: `${messageId}-${index}`,
            tone: "error",
            label: "sistema de chamados indisponível",
          });
        } else {
          items.push({
            key: `${messageId}-${index}`,
            tone: "done",
            label: "processou o chamado",
          });
        }
        return;
      }

      if (part.state === "output-error") {
        items.push({
          key: `${messageId}-${index}`,
          tone: "error",
          label: "erro ao abrir o chamado",
        });
        return;
      }

      if (
        part.state === "input-available" &&
        hasSuspendedPartForToolCall(parts, part.toolCallId)
      ) {
        items.push({
          key: `${messageId}-${index}-priority`,
          tone: "done",
          label: "classificou a prioridade",
        });
        items.push({
          key: `${messageId}-${index}`,
          tone: "done",
          label: "montou o rascunho do chamado",
        });
        return;
      }

      if (
        part.state === "input-streaming" ||
        part.state === "input-available"
      ) {
        items.push({
          key: `${messageId}-${index}`,
          tone: "loading",
          label: "preparando rascunho do chamado…",
        });
      }
      return;
    }

    if (part.type === "tool-updateTicketTool") {
      const inputCode = part.input?.ticketCode?.trim().toUpperCase() || null;
      const inputIsReopen = Boolean(part.input?.reopen);

      if (part.state === "output-available") {
        const ticketCode =
          part.output.ticket?.code ??
          part.output.updateDraft?.ticketCode ??
          inputCode;
        const isReopen = Boolean(
          part.output.updateDraft?.isReopen ?? inputIsReopen,
        );

        if (part.output.outcome === "updated") {
          items.push({
            key: `${messageId}-${index}`,
            tone: "done",
            label: ticketCode
              ? `atualizou o chamado ${ticketCode}`
              : "atualizou o chamado",
          });
        } else if (part.output.outcome === "reopened") {
          items.push({
            key: `${messageId}-${index}`,
            tone: "done",
            label: ticketCode
              ? `reabriu o chamado ${ticketCode}`
              : "reabriu o chamado",
          });
        } else if (part.output.outcome === "edit_requested") {
          items.push({
            key: `${messageId}-${index}`,
            tone: "done",
            label: isReopen
              ? "solicitou ajuste na reabertura"
              : "solicitou ajuste na atualização",
          });
        } else if (part.output.outcome === "cancelled") {
          items.push({
            key: `${messageId}-${index}`,
            tone: "done",
            label: isReopen
              ? "cancelou a reabertura do chamado"
              : "cancelou a atualização do chamado",
          });
        } else if (part.output.outcome === "reopen_window_expired") {
          items.push({
            key: `${messageId}-${index}`,
            tone: "done",
            label: ticketCode
              ? `verificou o prazo de reabertura do ${ticketCode}`
              : "verificou o prazo de reabertura",
          });
        } else if (part.output.outcome === "not_found") {
          items.push({
            key: `${messageId}-${index}`,
            tone: "done",
            label: ticketCode
              ? `verificou o ${ticketCode}`
              : "verificou o chamado",
          });
        } else if (part.output.outcome === "service_unavailable") {
          items.push({
            key: `${messageId}-${index}`,
            tone: "error",
            label: "sistema de chamados indisponível",
          });
        } else {
          items.push({
            key: `${messageId}-${index}`,
            tone: "done",
            label: "validou a atualização do chamado",
          });
        }
        return;
      }

      if (part.state === "output-error") {
        items.push({
          key: `${messageId}-${index}`,
          tone: "error",
          label: inputIsReopen
            ? "erro ao reabrir o chamado"
            : "erro ao atualizar o chamado",
        });
        return;
      }

      if (
        part.state === "input-available" &&
        hasSuspendedPartForToolCall(parts, part.toolCallId)
      ) {
        items.push({
          key: `${messageId}-${index}`,
          tone: "done",
          label: inputIsReopen
            ? "montou o rascunho da reabertura"
            : "montou o rascunho da atualização",
        });
        return;
      }

      if (
        part.state === "input-streaming" ||
        part.state === "input-available"
      ) {
        items.push({
          key: `${messageId}-${index}`,
          tone: "loading",
          label: inputCode
            ? inputIsReopen
              ? `preparando reabertura do ${inputCode}…`
              : `preparando atualização do ${inputCode}…`
            : "preparando atualização do chamado…",
        });
      }
      return;
    }

    if (part.type === "tool-transferToAnalystTool") {
      if (
        part.state === "input-streaming" ||
        part.state === "input-available"
      ) {
        items.push({
          key: `${messageId}-${index}`,
          tone: "loading",
          label: "transferindo para um analista…",
        });
      } else if (part.state === "output-available") {
        if (part.output.outcome === "transferred" && part.output.handoff) {
          items.push({
            key: `${messageId}-${index}`,
            tone: "done",
            label: `transferiu para ${part.output.handoff.analyst.name} (${part.output.handoff.analyst.team})`,
          });
        } else if (part.output.outcome === "already_waiting_analyst") {
          items.push({
            key: `${messageId}-${index}`,
            tone: "done",
            label: "conversa já aguardando analista",
          });
        } else {
          items.push({
            key: `${messageId}-${index}`,
            tone: "done",
            label: "verificou o chamado informado",
          });
        }
      } else if (part.state === "output-error") {
        items.push({
          key: `${messageId}-${index}`,
          tone: "error",
          label: "erro ao transferir para um analista",
        });
      }
    }
  });

  return items;
}

function ToolStepBadge({ tone, label }: Omit<ToolStepItem, "key">) {
  if (tone === "loading") {
    return (
      <span className="inline-flex items-center gap-1.25 text-ink-3">
        <Loader2 aria-hidden="true" className="size-3 shrink-0 animate-spin" />
        <span>{label}</span>
      </span>
    );
  }

  if (tone === "error") {
    return (
      <span className="inline-flex items-center gap-1.25 text-danger-text">
        <AlertCircle aria-hidden="true" className="size-3 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.25 text-ink-3">
      <Check aria-hidden="true" className="size-3 shrink-0" />
      <span>{label}</span>
    </span>
  );
}

export default function ChatToolSteps({
  messageId,
  parts,
}: {
  messageId: string;
  parts: NexoUIMessagePart[];
}) {
  const [isDecisionOpen, setIsDecisionOpen] = useState(false);
  const panelId = useId();
  const steps = toToolStepItems(messageId, parts);
  const { decision, isSynthesized, toolTraces } = extractDecisionFromParts(
    messageId,
    parts,
  );

  const confidenceMeta = decision
    ? CONFIDENCE_META[decision.confidenceLevel]
    : null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
        <span className="font-semibold text-ink">Nexo Assist</span>
        {steps.map(({ key, tone, label }) => (
          <ToolStepBadge key={key} tone={tone} label={label} />
        ))}

        {decision && confidenceMeta && (
          <button
            type="button"
            aria-expanded={isDecisionOpen}
            aria-controls={panelId}
            onClick={() => setIsDecisionOpen((current) => !current)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rule bg-paper px-2.25 py-0.5 text-[11.5px] font-medium text-ink-2 transition-colors hover:bg-desk"
          >
            <span
              aria-hidden="true"
              className={`size-1.5 shrink-0 rounded-full ${confidenceMeta.dotClass}`}
            />
            <span>
              {isSynthesized
                ? isDecisionOpen
                  ? "Ocultar detalhes"
                  : "Ver detalhes"
                : `${decision.confidencePercent}% · ${isDecisionOpen ? "Ocultar decisão" : "Ver decisão"}`}
            </span>
            {isDecisionOpen ? (
              <ChevronUp aria-hidden="true" className="size-3 text-ink-3" />
            ) : (
              <ChevronDown aria-hidden="true" className="size-3 text-ink-3" />
            )}
          </button>
        )}
      </div>

      {isDecisionOpen && decision && (
        <div id={panelId}>
          <DecisionDetailsPanel
            decision={decision}
            isSynthesized={isSynthesized}
            toolTraces={toolTraces}
          />
        </div>
      )}
    </div>
  );
}
