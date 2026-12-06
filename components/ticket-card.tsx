import TicketDraftActions from "@/components/ticket-draft-actions";
import {
  SERVICE_DESK_SLA_RULES,
  SERVICE_TICKET_TYPES,
} from "@/data/service-desk-rules";
import type {
  EnrichedEmployeeTicket,
  ServiceTicketAffectedScope,
  ServiceTicketPriority,
  TicketCardField,
  TicketCardProps,
  TicketDraftData,
  TicketDraftState,
  TicketTone,
  TicketUpdateDraftData,
} from "@/types/definitions";

const DOT_TONE_CLASSES: Record<TicketTone, string> = {
  warning: "bg-warning",
  primary: "bg-primary",
  success: "bg-success",
  neutral: "bg-ink/40",
};

const STATUS_TEXT_CLASSES: Record<TicketTone, string> = {
  warning: "text-warning-text",
  primary: "text-primary-text",
  success: "text-success-text",
  neutral: "text-ink-3",
};

const AFFECTED_SCOPE_LABELS: Record<ServiceTicketAffectedScope, string> = {
  self: "Somente você",
  team: "Minha equipe",
  company: "Toda a empresa",
  unknown: "Não informado",
};

const DRAFT_STATUS_META: Record<
  TicketDraftState,
  { label: string; tone: TicketTone }
> = {
  pending: { label: "Aguardando confirmação", tone: "warning" },
  answered: { label: "Respondido", tone: "neutral" },
  confirmed: { label: "Confirmado", tone: "success" },
  edited: { label: "Ajuste solicitado", tone: "neutral" },
  cancelled: { label: "Cancelado", tone: "neutral" },
};

function formatDraftNote(note: string): string {
  const trimmed = note.trim().replace(/^·\s*/, "");
  return `· ${trimmed}`;
}

interface TicketCardViewModel {
  kind: string;
  code: string;
  statusLabel: string;
  statusTone: TicketTone;
  title: string;
  description?: string;
  callout?: {
    label: string;
    text: string;
  };
  fields: readonly TicketCardField[];
  showConfirmationActions: boolean;
  isCancelled: boolean;
}

function getPriorityTone(priority: ServiceTicketPriority): TicketTone {
  return priority === "critical" || priority === "high" ? "warning" : "neutral";
}

function buildTicketModel(ticket: EnrichedEmployeeTicket): TicketCardViewModel {
  const slaRule = SERVICE_DESK_SLA_RULES[ticket.priority];
  const latestUpdate = ticket.updates[ticket.updates.length - 1];
  const recentEmployeeCallout =
    ticket.updatedAtLabel === "agora" && latestUpdate?.author === "employee"
      ? {
          label: "Último complemento",
          text: latestUpdate.message,
        }
      : undefined;

  return {
    kind: ticket.typeLabel,
    code: ticket.code,
    statusLabel: ticket.statusLabel,
    statusTone: ticket.statusTone,
    title: ticket.title,
    description: ticket.description,
    callout: recentEmployeeCallout,
    fields: [
      { label: "Categoria", value: `${ticket.type} › ${ticket.category}` },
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
    ],
    showConfirmationActions: false,
    isCancelled: false,
  };
}

function buildDraftModel(
  draft: TicketDraftData,
  draftState: TicketDraftState,
): TicketCardViewModel {
  const slaRule = SERVICE_DESK_SLA_RULES[draft.priority];
  const typeInfo = SERVICE_TICKET_TYPES[draft.type];
  const statusMeta = DRAFT_STATUS_META[draftState];

  return {
    kind: `Novo chamado (${typeInfo.label})`,
    code: draft.draftCode,
    statusLabel: statusMeta.label,
    statusTone: statusMeta.tone,
    title: draft.title,
    description: draft.description,
    fields: [
      {
        label: "Tipo e categoria",
        value: `${typeInfo.code} · ${draft.category}`,
      },
      {
        label: "Prioridade",
        value: slaRule.label,
        dotTone: getPriorityTone(draft.priority),
        note: draft.slaNote
          ? formatDraftNote(draft.slaNote)
          : `· resposta em até ${slaRule.slaLabel}`,
      },
      {
        label: "Afetados",
        value: draft.affectedLabel ?? AFFECTED_SCOPE_LABELS[draft.affected],
      },
    ],
    showConfirmationActions: draftState === "pending",
    isCancelled:
      draftState === "answered" ||
      draftState === "cancelled" ||
      draftState === "edited",
  };
}

function buildUpdateDraftModel(
  updateDraft: TicketUpdateDraftData,
  draftState: TicketDraftState,
): TicketCardViewModel {
  const currentSlaRule = SERVICE_DESK_SLA_RULES[updateDraft.currentPriority];
  const nextSlaRule = SERVICE_DESK_SLA_RULES[updateDraft.priority];
  const typeInfo = SERVICE_TICKET_TYPES[updateDraft.type];
  const statusMeta = DRAFT_STATUS_META[draftState];

  return {
    kind: updateDraft.isReopen
      ? "Reabertura de chamado"
      : "Atualização de chamado",
    code: updateDraft.ticketCode,
    statusLabel: statusMeta.label,
    statusTone: statusMeta.tone,
    title: updateDraft.title,
    callout: {
      label: updateDraft.isReopen
        ? "Motivo da reabertura"
        : "Nova informação",
      text: updateDraft.additionalInfo,
    },
    fields: [
      {
        label: "Tipo e categoria",
        value: `${typeInfo.code} · ${updateDraft.category}`,
      },
      {
        label: "Status",
        value: updateDraft.isReopen
          ? `${updateDraft.currentStatusLabel} → ${updateDraft.nextStatusLabel}`
          : updateDraft.currentStatusLabel,
        dotTone: updateDraft.isReopen ? "warning" : undefined,
      },
      {
        label: "Prioridade",
        value: updateDraft.priorityChanged
          ? `${currentSlaRule.label} → ${nextSlaRule.label}`
          : nextSlaRule.label,
        dotTone: getPriorityTone(updateDraft.priority),
        note:
          updateDraft.priorityChanged || updateDraft.isReopen
            ? formatDraftNote(updateDraft.slaNote)
            : undefined,
      },
      {
        label: "Afetados",
        value:
          updateDraft.affectedLabel ||
          AFFECTED_SCOPE_LABELS[updateDraft.affected],
      },
    ],
    showConfirmationActions: draftState === "pending",
    isCancelled:
      draftState === "answered" ||
      draftState === "cancelled" ||
      draftState === "edited",
  };
}

export default function TicketCard(props: TicketCardProps) {
  const model = props.ticket
    ? buildTicketModel(props.ticket)
    : props.updateDraft
      ? buildUpdateDraftModel(props.updateDraft, props.draftState ?? "pending")
      : buildDraftModel(props.draft, props.draftState ?? "pending");

  const gridColsClass =
    model.fields.length === 4
      ? "grid-cols-2 sm:grid-cols-4"
      : "grid-cols-1 sm:grid-cols-3";

  return (
    <article
      aria-label={`${model.kind} ${model.code}`}
      className={`w-full overflow-hidden rounded-2xl border border-ink/9 bg-paper shadow-[0_1px_2px_rgb(27_36_49/0.05),0_6px_18px_rgb(27_36_49/0.04)] transition-opacity ${
        model.isCancelled ? "opacity-65" : ""
      }`}
    >
      <div className="flex flex-col gap-1.5 px-4.5 pt-4 pb-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-0.5 text-[12.5px]">
          <div className="flex items-center gap-2 text-ink-3">
            <span className="font-medium">{model.kind}</span>
            <span
              aria-hidden="true"
              className="size-0.75 shrink-0 rounded-full bg-rule"
            />
            <span>{model.code}</span>
          </div>

          <div className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`size-1.5 shrink-0 rounded-full ${DOT_TONE_CLASSES[model.statusTone]}`}
            />
            <span
              className={`font-medium ${STATUS_TEXT_CLASSES[model.statusTone]}`}
            >
              {model.statusLabel}
            </span>
          </div>
        </div>

        <h2 className="text-[18px] leading-tight font-semibold tracking-[-0.2px] text-ink">
          {model.title}
        </h2>

        {model.description && (
          <p className="text-[13.5px] leading-normal text-ink-2">
            {model.description}
          </p>
        )}

        {model.callout && (
          <div className="mt-1 rounded-xl border border-rule bg-desk px-3 py-2.5">
            <p className="text-[11.5px] font-semibold tracking-[0.01em] text-ink-3">
              {model.callout.label}
            </p>
            <p className="mt-0.5 text-[13.5px] leading-normal text-ink">
              {model.callout.text}
            </p>
          </div>
        )}
      </div>

      <div className="px-4.5 pb-4">
        <dl className={`grid ${gridColsClass} gap-6 border-t border-rule pt-3`}>
          {model.fields.map(
            ({ label, value, dotTone, valueTone = "default", note }) => (
              <div key={label} className="flex min-w-0 flex-col gap-1">
                <dt className="text-[12.5px] text-ink-3">{label}</dt>
                <dd className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1.5">
                    {dotTone && (
                      <span
                        aria-hidden="true"
                        className={`size-1.5 shrink-0 rounded-full ${DOT_TONE_CLASSES[dotTone]}`}
                      />
                    )}
                    <span
                      className={`text-[14.5px] font-medium ${
                        valueTone === "warning"
                          ? "text-warning-text"
                          : "text-ink"
                      }`}
                    >
                      {value}
                    </span>
                  </span>
                  {note && (
                    <span className="text-[13.5px] text-ink-3">{note}</span>
                  )}
                </dd>
              </div>
            ),
          )}
        </dl>
      </div>

      {!props.ticket && model.showConfirmationActions && (
        <TicketDraftActions
          disabled={props.disabled}
          shortcutEnabled={props.shortcutEnabled}
          onConfirm={props.onConfirm}
          onEdit={props.onEdit}
          onCancel={props.onCancel}
        />
      )}
    </article>
  );
}
