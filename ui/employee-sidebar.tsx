import NexoMark from "@/components/nexo-mark";
import EmployeeNav from "@/ui/employee-nav";
import { LogOut, MessageSquare, UserRound } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

function EmployeeNavFallback() {
  return (
    <nav aria-label="Navegação principal" className="flex flex-col gap-0.5">
      <div className="flex h-9 w-full items-center gap-2.5 rounded-lg bg-primary-soft px-2.5 text-[13.5px] font-semibold text-primary-text">
        <MessageSquare aria-hidden="true" className="size-4 shrink-0" />
        <span>Atendimento</span>
      </div>
      <div className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] font-medium text-ink-2">
        <UserRound aria-hidden="true" className="size-4 shrink-0 text-ink-3" />
        <span>Meu perfil</span>
      </div>
    </nav>
  );
}

export default function EmployeeSidebar() {
  return (
    <aside className="flex h-full w-58 shrink-0 flex-col border-r border-rule bg-paper px-3.5 pt-5 pb-3.5">
      <div className="mb-5.5 flex items-center gap-2.5 px-2">
        <span className="flex size-5 shrink-0 items-center justify-center text-[#037AF6]">
          <NexoMark />
        </span>
        <span className="text-[16px] font-bold tracking-[-0.2px] text-ink">
          Nexo Assist
        </span>
      </div>

      <Suspense fallback={<EmployeeNavFallback />}>
        <EmployeeNav />
      </Suspense>

      <div className="mt-auto flex flex-col">
        <div className="flex items-center gap-2.5 border-t border-rule px-2 pt-3.5 pb-1">
          <div
            aria-hidden="true"
            className="flex size-8.5 shrink-0 items-center justify-center rounded-full bg-primary-soft text-[12.5px] font-bold text-primary-text"
          >
            AS
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-px">
            <span className="truncate text-[13.5px] font-semibold text-ink">
              Ana Souza
            </span>
            <span className="truncate text-[11.5px] text-ink-3">
              ana.souza@nexo.com.br
            </span>
          </div>
        </div>

        <Link
          href="/"
          className="flex h-8.5 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] font-medium text-ink-2 transition-colors hover:bg-desk"
        >
          <LogOut aria-hidden="true" className="size-4 shrink-0 text-ink-3" />
          <span>Sair</span>
        </Link>
      </div>
    </aside>
  );
}
