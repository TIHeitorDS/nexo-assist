import type { NexoUIMessagePart } from "@/types/chat";
import { AlertCircle, Check, Loader2 } from "lucide-react";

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
  const steps = toToolStepItems(messageId, parts);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px]">
      <span className="font-semibold text-ink">Nexo Assist</span>
      {steps.map(({ key, tone, label }) => (
        <ToolStepBadge key={key} tone={tone} label={label} />
      ))}
    </div>
  );
}
