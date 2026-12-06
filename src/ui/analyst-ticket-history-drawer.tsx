"use client";

import type {
  Employee,
  ServiceTicket,
  TicketTone,
} from "@/src/types/definitions";
import {
  ArrowRightLeft,
  ArrowUpRight,
  ChevronRight,
  X,
} from "lucide-react";

const DOT_TONE_CLASSES: Record<TicketTone, string> = {
  warning: "bg-warning",
  primary: "bg-primary",
  success: "bg-success",
  neutral: "bg-ink/25",
};

const STATUS_TEXT_CLASSES: Record<TicketTone, string> = {
  warning: "text-warning-text",
  primary: "text-primary-text",
  success: "text-success-text",
  neutral: "text-ink-3",
};

interface AnalystTicketHistoryDrawerProps {
  employee: Employee;
  tickets: readonly ServiceTicket[];
  activeTicketCode?: string;
  onSelectTicket?: (ticketCode: string) => void;
  onClose: () => void;
}

export default function AnalystTicketHistoryDrawer({
  employee,
  tickets,
  activeTicketCode,
  onSelectTicket,
  onClose,
}: AnalystTicketHistoryDrawerProps) {
  const currentTicket =
    tickets.find((ticket) => ticket.code === activeTicketCode) ?? tickets[0];
  const otherTickets = tickets.filter(
    (ticket) => ticket.code !== currentTicket?.code,
  );

  const openCount = tickets.filter(
    (ticket) => ticket.status !== "resolved",
  ).length;
  const closedCount = tickets.length - openCount;

  const openLabel = openCount === 1 ? "aberto" : "abertos";
  const closedLabel = closedCount === 1 ? "encerrado" : "encerrados";

  return (
    <aside
      aria-label={`Chamados ${employee.pronounArticle} ${employee.firstName}`}
      className="flex h-full w-85 shrink-0 flex-col border-l border-rule bg-paper"
    >
      <header className="flex h-16 shrink-0 items-center gap-2 border-b border-rule pr-3.5 pl-5">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 className="truncate text-[15.5px] leading-tight font-semibold text-ink">
            Chamados {employee.pronounArticle} {employee.firstName}
          </h2>
          <p className="truncate text-[12.5px] text-ink-3">
            {openCount} {openLabel} · {closedCount} {closedLabel}
          </p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar painel de chamados"
          className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-ink-2 transition-colors hover:bg-desk"
        >
          <X aria-hidden="true" className="size-4.5" />
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto px-5 pt-6 pb-5">
        {currentTicket && (
          <section
            aria-label="Chamado desta conversa"
            className="flex flex-col gap-3"
          >
            <h3 className="text-[12.5px] font-semibold text-ink-3">
              Desta conversa
            </h3>

            <article className="flex flex-col gap-3.5 rounded-xl bg-desk p-4">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12.5px] font-medium text-ink-3">
                    {currentTicket.code}
                  </span>

                  <span className="inline-flex shrink-0 items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className={`size-1.75 shrink-0 rounded-full ${DOT_TONE_CLASSES[currentTicket.statusTone]}`}
                    />
                    <span
                      className={`text-[12.5px] font-semibold ${STATUS_TEXT_CLASSES[currentTicket.statusTone]}`}
                    >
                      {currentTicket.statusLabel}
                    </span>
                  </span>
                </div>

                <h4 className="text-[15.5px] leading-[1.3] font-semibold text-ink">
                  {currentTicket.title}
                </h4>

                <p className="text-[13.5px] text-ink-3">
                  {currentTicket.category} · {currentTicket.priorityLabel}
                </p>
              </div>

              <div className="flex items-center gap-2 border-t border-rule pt-3">
                <ArrowRightLeft
                  aria-hidden="true"
                  className="size-3.75 shrink-0 text-ink-3"
                />
                <span className="min-w-0 flex-1 truncate text-[13.5px] text-ink-2">
                  {currentTicket.lastEvent}
                </span>
                <span className="shrink-0 text-[12.5px] text-ink-3">
                  {currentTicket.lastEventTime}
                </span>
              </div>
            </article>
          </section>
        )}

        <section aria-label="Outros chamados" className="flex flex-col gap-1">
          <h3 className="text-[12.5px] font-semibold text-ink-3">
            Outros chamados
          </h3>

          {otherTickets.length === 0 ? (
            <p className="py-3 text-[13.5px] text-ink-3">
              Nenhum outro chamado registrado para {employee.firstName}.
            </p>
          ) : (
            <div className="flex flex-col">
              {otherTickets.map((ticket, index) => {
                const isLast = index === otherTickets.length - 1;
                const statusSummary = ticket.resolvedAtLabel
                  ? ticket.resolvedAtLabel
                  : ticket.isOverdue
                    ? `${ticket.statusLabel} · prazo vencido`
                    : ticket.statusLabel;

                return (
                  <button
                    key={ticket.code}
                    type="button"
                    onClick={() => onSelectTicket?.(ticket.code)}
                    className={`-mx-1.5 flex w-[calc(100%+12px)] cursor-pointer items-center gap-3 px-1.5 py-3 text-left transition-colors hover:bg-desk/60 ${
                      isLast ? "" : "border-b border-rule"
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`size-1.75 shrink-0 rounded-full ${DOT_TONE_CLASSES[ticket.statusTone]}`}
                    />

                    <div className="flex min-w-0 flex-1 flex-col gap-0.75">
                      <span className="truncate text-[14.5px] font-medium text-ink">
                        {ticket.title}
                      </span>
                      <span className="truncate text-[12.5px] text-ink-3">
                        {ticket.code} · {statusSummary}
                      </span>
                    </div>

                    <ChevronRight
                      aria-hidden="true"
                      className="size-4 shrink-0 text-ink-3"
                    />
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>

      <footer className="shrink-0 border-t border-rule px-4 pt-3 pb-4">
        <button
          type="button"
          className="inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.75 rounded-lg border border-ink/12 bg-paper text-[13.5px] font-medium text-ink-2 shadow-[0_1px_2px_rgb(27_36_49/0.05)] transition-colors hover:bg-desk"
        >
          <span>
            Ver todos os chamados {employee.pronounArticle} {employee.firstName}
          </span>
          <ArrowUpRight
            aria-hidden="true"
            className="size-3.5 shrink-0 text-ink-3"
          />
        </button>
      </footer>
    </aside>
  );
}
