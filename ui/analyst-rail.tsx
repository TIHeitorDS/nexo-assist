import NexoMark from "@/components/nexo-mark";
import { CURRENT_ANALYST } from "@/data/employees-data";
import { MessageCircle } from "lucide-react";
import Link from "next/link";

interface AnalystRailProps {
  unreadBadgeCount?: number;
}

export default function AnalystRail({
  unreadBadgeCount = 5,
}: AnalystRailProps) {
  return (
    <aside
      aria-label="Navegação do atendente"
      className="flex h-full w-16 shrink-0 flex-col items-center gap-1.5 border-r border-rule bg-desk py-4"
    >
      <Link
        href="/conversations"
        aria-label="Nexo Assist — Conversas"
        className="flex size-10 items-center justify-center pb-2"
      >
        <span className="flex size-5.5 items-center justify-center text-[#037AF6]">
          <NexoMark className="h-4.75 w-5.5 shrink-0" />
        </span>
      </Link>

      <nav aria-label="Menu principal" className="flex flex-col items-center">
        <Link
          href="/conversations"
          aria-current="page"
          aria-label={`Conversas (${unreadBadgeCount} notificações)`}
          className="relative flex size-10 items-center justify-center rounded-xl bg-paper text-ink shadow-[0_1px_2px_rgb(27_36_49/0.10)] transition-colors hover:bg-paper/90"
        >
          <MessageCircle aria-hidden="true" className="size-4.75 shrink-0" />
          {unreadBadgeCount > 0 && (
            <span
              aria-hidden="true"
              className="absolute top-1 left-6 flex h-4 min-w-4 items-center justify-center rounded-full bg-cta px-1.25 text-[10px] leading-none font-bold text-white ring-2 ring-desk"
            >
              {unreadBadgeCount}
            </span>
          )}
        </Link>
      </nav>

      <div className="mt-auto">
        <div
          title={`${CURRENT_ANALYST.name} · ${CURRENT_ANALYST.team} (${CURRENT_ANALYST.email})`}
          aria-label={`Atendente ${CURRENT_ANALYST.name}, disponível`}
          className="relative flex size-9 items-center justify-center rounded-full bg-primary-soft text-[12.5px] font-bold text-primary-text"
        >
          <span>{CURRENT_ANALYST.initials}</span>
          {CURRENT_ANALYST.available && (
            <span
              aria-hidden="true"
              className="absolute right-0 bottom-0 size-2.5 rounded-full bg-success ring-2 ring-desk"
            />
          )}
        </div>
      </div>
    </aside>
  );
}
