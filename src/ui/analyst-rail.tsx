import { signOutAction } from "@/app/actions/auth";
import NexoMark from "@/src/components/nexo-mark";
import { requireCurrentAnalyst } from "@/src/lib/auth";
import { LogOut, MessageCircle } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

interface AnalystRailProps {
  unreadBadgeCount?: number;
}

function AnalystRailAvatarFallback() {
  return (
    <div
      aria-hidden="true"
      className="size-9 animate-pulse rounded-full bg-paper"
    />
  );
}

async function AnalystRailAvatar() {
  const analyst = await requireCurrentAnalyst();

  return (
    <div
      title={`${analyst.name} · ${analyst.team} (${analyst.email})`}
      aria-label={`Atendente ${analyst.name}, disponível`}
      className="relative flex size-9 items-center justify-center rounded-full bg-primary-soft text-[12.5px] font-bold text-primary-text"
    >
      <span>{analyst.initials}</span>
      {analyst.available && (
        <span
          aria-hidden="true"
          className="absolute right-0 bottom-0 size-2.5 rounded-full bg-success ring-2 ring-desk"
        />
      )}
    </div>
  );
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

      <div className="mt-auto flex flex-col items-center gap-2.5">
        <form action={signOutAction}>
          <button
            type="submit"
            title="Sair"
            aria-label="Sair"
            className="flex size-9 cursor-pointer items-center justify-center rounded-xl text-ink-3 transition-colors hover:bg-paper hover:text-ink"
          >
            <LogOut aria-hidden="true" className="size-4 shrink-0" />
          </button>
        </form>

        <Suspense fallback={<AnalystRailAvatarFallback />}>
          <AnalystRailAvatar />
        </Suspense>
      </div>
    </aside>
  );
}
