import type {
  ConversationMode,
  TicketTone,
  TransferHandoffData,
} from "@/src/types/definitions";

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

function getHandoffStatusMeta(mode?: ConversationMode): {
  label: string;
  tone: TicketTone;
  agentStateLabel: string;
} {
  if (mode === "assumed_by_analyst") {
    return {
      label: "Em atendimento",
      tone: "success",
      agentStateLabel: "Pausado (com analista)",
    };
  }

  if (mode === "with_agent") {
    return {
      label: "Devolvida ao agent",
      tone: "primary",
      agentStateLabel: "Ativo novamente",
    };
  }

  if (mode === "resolved_by_agent") {
    return {
      label: "Atendimento encerrado",
      tone: "neutral",
      agentStateLabel: "Encerrado",
    };
  }

  return {
    label: "Aguardando analista",
    tone: "warning",
    agentStateLabel: "Pausado",
  };
}

export default function HandoffCard({
  handoff,
  conversationMode,
}: {
  handoff: TransferHandoffData;
  conversationMode?: ConversationMode;
}) {
  const statusMeta = getHandoffStatusMeta(conversationMode);
  const confidenceNote =
    typeof handoff.agentConfidence === "number"
      ? `· confiança ${Math.round(handoff.agentConfidence * 100)}%`
      : undefined;

  return (
    <article
      aria-label={`Transferência para ${handoff.analyst.name}`}
      className="w-full overflow-hidden rounded-2xl border border-ink/9 bg-paper shadow-[0_1px_2px_rgb(27_36_49/0.05),0_6px_18px_rgb(27_36_49/0.04)]"
    >
      <div className="flex flex-col gap-1.5 px-4.5 pt-4 pb-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-0.5 text-[12.5px]">
          <div className="flex items-center gap-2 text-ink-3">
            <span className="font-medium">Transferência para analista</span>
            {handoff.ticketCode && (
              <>
                <span
                  aria-hidden="true"
                  className="size-0.75 shrink-0 rounded-full bg-rule"
                />
                <span>{handoff.ticketCode}</span>
              </>
            )}
          </div>

          <div className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`size-1.5 shrink-0 rounded-full ${DOT_TONE_CLASSES[statusMeta.tone]}`}
            />
            <span
              className={`font-medium ${STATUS_TEXT_CLASSES[statusMeta.tone]}`}
            >
              {statusMeta.label}
            </span>
          </div>
        </div>

        <h2 className="text-[18px] leading-tight font-semibold tracking-[-0.2px] text-ink">
          {handoff.analyst.name} · {handoff.analyst.team}
        </h2>

        <div className="mt-1 rounded-xl border border-rule bg-desk px-3 py-2.5">
          <p className="text-[11.5px] font-semibold tracking-[0.01em] text-ink-3">
            Resumo enviado ao analista
          </p>
          <p className="mt-0.5 text-[13.5px] leading-normal text-ink">
            {handoff.summary}
          </p>
        </div>
      </div>

      <div className="px-4.5 pb-4">
        <dl className="grid grid-cols-1 gap-6 border-t border-rule pt-3 sm:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-1">
            <dt className="text-[12.5px] text-ink-3">Motivo</dt>
            <dd className="flex flex-wrap items-center gap-1.5">
              <span className="text-[14.5px] font-medium text-ink">
                {handoff.reasonLabel}
              </span>
              {confidenceNote && (
                <span className="text-[13.5px] text-ink-3">
                  {confidenceNote}
                </span>
              )}
            </dd>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <dt className="text-[12.5px] text-ink-3">Previsão de retorno</dt>
            <dd className="flex flex-wrap items-center gap-1.5">
              <span className="text-[14.5px] font-medium text-ink">
                {handoff.expectedResponseLabel}
              </span>
              <span className="text-[13.5px] text-ink-3">
                · {handoff.slaDeadlineLabel}
              </span>
            </dd>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <dt className="text-[12.5px] text-ink-3">Nexo Assist</dt>
            <dd className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={`size-1.5 shrink-0 rounded-full ${DOT_TONE_CLASSES[statusMeta.tone]}`}
              />
              <span className="text-[14.5px] font-medium text-ink">
                {statusMeta.agentStateLabel}
              </span>
            </dd>
          </div>
        </dl>
      </div>
    </article>
  );
}
