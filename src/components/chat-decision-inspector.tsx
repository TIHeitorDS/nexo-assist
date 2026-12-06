"use client";

import type { DecisionToolTraceItem } from "@/src/lib/agent-decisions";
import type {
  AgentConfidenceLevel,
  AgentDecisionRecord,
} from "@/src/types/definitions";
import {
  AlertCircle,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Loader2,
  Scale,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { useId, useState } from "react";

export const CONFIDENCE_META: Record<
  AgentConfidenceLevel,
  { label: string; dotClass: string; badgeClass: string; barClass: string }
> = {
  high: {
    label: "Alta segurança",
    dotClass: "bg-success",
    badgeClass: "bg-success-soft text-success-text",
    barClass: "bg-success",
  },
  medium: {
    label: "Confiança média",
    dotClass: "bg-warning",
    badgeClass: "bg-warning-soft text-warning-text",
    barClass: "bg-warning",
  },
  low: {
    label: "Baixa confiança",
    dotClass: "bg-danger",
    badgeClass: "bg-danger-soft text-danger-text",
    barClass: "bg-danger",
  },
};

function TraceStatusIcon({ tone }: { tone: DecisionToolTraceItem["tone"] }) {
  if (tone === "loading") {
    return (
      <Loader2
        aria-hidden="true"
        className="mt-0.5 size-3.25 shrink-0 animate-spin text-ink-3"
      />
    );
  }
  if (tone === "error") {
    return (
      <AlertCircle
        aria-hidden="true"
        className="mt-0.5 size-3.25 shrink-0 text-danger-text"
      />
    );
  }
  return (
    <Check
      aria-hidden="true"
      className="mt-0.5 size-3.25 shrink-0 text-success-text"
    />
  );
}

export function DecisionDetailsPanel({
  decision,
  isSynthesized = false,
  toolTraces = [],
  compact = false,
}: {
  decision: AgentDecisionRecord;
  isSynthesized?: boolean;
  toolTraces?: readonly DecisionToolTraceItem[];
  compact?: boolean;
}) {
  const confidenceMeta = CONFIDENCE_META[decision.confidenceLevel];
  const rows = [
    {
      label: "O que o agent entendeu",
      value: decision.understood,
      icon: Compass,
      muted: false,
    },
    {
      label: "Ação tomada",
      value: decision.actionTaken,
      icon: ShieldCheck,
      muted: false,
    },
    {
      label: "Por quê",
      value: decision.rationale,
      icon: Scale,
      muted: true,
    },
  ];

  return (
    <div
      className={`flex w-full flex-col gap-3 rounded-xl border border-rule bg-desk/80 text-[12.5px] leading-[1.45] text-ink ${
        compact ? "p-3" : "max-w-150 px-4 py-3.5"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.25 font-semibold text-ink">
            <Sparkles
              aria-hidden="true"
              className="size-3.5 text-primary-text"
            />
            <span>Decisão do agent</span>
          </span>
          <span className="rounded-md bg-primary-soft px-2 py-0.5 text-[11.5px] font-medium text-primary-text">
            {decision.intentLabel}
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${confidenceMeta.badgeClass}`}
        >
          <span
            aria-hidden="true"
            className={`size-1.5 shrink-0 rounded-full ${confidenceMeta.dotClass}`}
          />
          <span>
            {isSynthesized ? "Estimado" : `${decision.confidencePercent}%`} ·{" "}
            {confidenceMeta.label}
          </span>
        </span>
      </div>

      {!isSynthesized && (
        <div className="flex items-center gap-2.5">
          <span className="shrink-0 text-[11.5px] font-medium text-ink-3">
            Grau de segurança
          </span>
          <div
            aria-label={`Grau de segurança ${decision.confidencePercent}%`}
            className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-ink/8"
          >
            <div
              style={{ width: `${decision.confidencePercent}%` }}
              className={`h-full rounded-full transition-all ${confidenceMeta.barClass}`}
            />
          </div>
          <span className="shrink-0 font-semibold text-ink-2">
            {decision.confidencePercent}%
          </span>
        </div>
      )}

      <dl className="grid grid-cols-1 gap-2.5">
        {rows.map(({ label, value, icon: Icon, muted }) => (
          <div
            key={label}
            className="flex flex-col gap-0.5 rounded-lg border border-rule/80 bg-paper px-3 py-2"
          >
            <dt className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-3">
              <Icon aria-hidden="true" className="size-3.25 shrink-0" />
              <span>{label}</span>
            </dt>
            <dd className={`text-[13px] ${muted ? "text-ink-2" : "text-ink"}`}>
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {decision.rulesApplied.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-3">
            <BookOpen aria-hidden="true" className="size-3.25 shrink-0" />
            <span>Regras e fontes consideradas</span>
          </span>
          <div className="flex flex-wrap gap-1.5">
            {decision.rulesApplied.map((rule) => (
              <span
                key={rule}
                className="rounded-md border border-rule bg-paper px-2 py-0.5 text-[11.5px] font-medium text-ink-2"
              >
                {rule}
              </span>
            ))}
          </div>
        </div>
      )}

      {toolTraces.length > 0 && (
        <div className="flex flex-col gap-1.5 border-t border-rule pt-2.5">
          <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-ink-3">
            <Wrench aria-hidden="true" className="size-3.25 shrink-0" />
            <span>Etapas executadas ({toolTraces.length})</span>
          </span>
          <ul className="flex flex-col gap-1.5">
            {toolTraces.map((trace) => (
              <li
                key={trace.key}
                className="flex items-start gap-2 rounded-lg bg-paper/90 px-2.5 py-1.5"
              >
                <TraceStatusIcon tone={trace.tone} />
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <div className="flex flex-wrap items-baseline gap-x-1.5">
                    <span className="font-semibold text-ink">
                      {trace.title}:
                    </span>
                    <span className="text-ink-2">{trace.summary}</span>
                  </div>
                  {trace.detail && (
                    <p className="text-[12px] text-ink-3">{trace.detail}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function CompactDecisionToggle({
  decision,
}: {
  decision: AgentDecisionRecord;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const panelId = useId();
  const confidenceMeta = CONFIDENCE_META[decision.confidenceLevel];

  return (
    <div className="flex w-full max-w-105 flex-col items-end gap-1.5">
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => setIsOpen((current) => !current)}
        className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-rule bg-paper px-2.5 py-1 text-[11.5px] font-medium text-ink-2 transition-colors hover:bg-desk"
      >
        <span
          aria-hidden="true"
          className={`size-1.5 shrink-0 rounded-full ${confidenceMeta.dotClass}`}
        />
        <span>
          Decisão · {decision.confidencePercent}% ({decision.intentLabel})
        </span>
        {isOpen ? (
          <ChevronUp aria-hidden="true" className="size-3.25 text-ink-3" />
        ) : (
          <ChevronDown aria-hidden="true" className="size-3.25 text-ink-3" />
        )}
      </button>

      {isOpen && (
        <div id={panelId} className="w-full text-left">
          <DecisionDetailsPanel decision={decision} compact />
        </div>
      )}
    </div>
  );
}
