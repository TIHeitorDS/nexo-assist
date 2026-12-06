import {
  type EmployeeTicketsToolInput,
  type SuspendedToolPartData,
  isCreateTicketResult,
  isEmployeeTicketsResult,
  isNamedToolPart,
  normalizeTicketCode,
} from "@/lib/chat-message-parts";
import type { UIMessage } from "ai";
import { AlertCircle, Check, Loader2 } from "lucide-react";

interface ToolStepItem {
  key: string;
  tone: "loading" | "done" | "error";
  label: string;
}

function hasSuspendedPartForToolCall(
  parts: UIMessage["parts"],
  toolCallId: string,
): boolean {
  return parts.some((part) => {
    if (part.type !== "data-tool-call-suspended") return false;
    const data = (part as { data?: SuspendedToolPartData }).data;
    return data?.toolCallId === toolCallId;
  });
}

function toToolStepItems(
  messageId: string,
  parts: UIMessage["parts"],
): ToolStepItem[] {
  const items: ToolStepItem[] = [];

  parts.forEach((part, index) => {
    if (isNamedToolPart(part, "tool-getHelperTool")) {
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

    if (isNamedToolPart(part, "tool-getEmployeeTicketsTool")) {
      const input = part.input as EmployeeTicketsToolInput | undefined;
      const output =
        part.state === "output-available" &&
        isEmployeeTicketsResult(part.output)
          ? part.output
          : null;
      const ticketCode =
        output?.filters.ticketCode ?? normalizeTicketCode(input?.ticketCode);

      if (
        part.state === "input-streaming" ||
        part.state === "input-available"
      ) {
        items.push({
          key: `${messageId}-${index}`,
          tone: "loading",
          label: ticketCode
            ? `consultando o ${ticketCode}…`
            : "consultando seus chamados…",
        });
      } else if (part.state === "output-available") {
        items.push({
          key: `${messageId}-${index}`,
          tone: "done",
          label: ticketCode
            ? `consultou o ${ticketCode}`
            : "consultou seus chamados",
        });

        if (ticketCode && output?.requestedCodeFound) {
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
          label: ticketCode
            ? `erro ao consultar o ${ticketCode}`
            : "erro ao consultar seus chamados",
        });
      }
      return;
    }

    if (isNamedToolPart(part, "tool-createTicketTool")) {
      if (part.state === "output-available") {
        const output = isCreateTicketResult(part.output) ? part.output : null;

        if (output?.outcome === "created" && output.ticket) {
          items.push({
            key: `${messageId}-${index}-priority`,
            tone: "done",
            label: "classificou a prioridade",
          });
          items.push({
            key: `${messageId}-${index}`,
            tone: "done",
            label: `abriu o chamado ${output.ticket.code}`,
          });
        } else if (output?.outcome === "edit_requested") {
          items.push({
            key: `${messageId}-${index}`,
            tone: "done",
            label: "solicitou ajuste no rascunho",
          });
        } else if (output?.outcome === "cancelled") {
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
  parts: UIMessage["parts"];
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
