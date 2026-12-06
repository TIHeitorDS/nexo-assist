import { signOutAction } from "@/app/actions/auth";
import NexoMark from "@/src/components/nexo-mark";
import { requireCurrentEmployee } from "@/src/lib/auth";
import EmployeeNav from "@/src/ui/employee-nav";
import { LogOut, MessageSquare, UserRound } from "lucide-react";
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

function EmployeeSidebarUserFallback() {
  return (
    <div
      aria-hidden="true"
      className="flex items-center gap-2.5 border-t border-rule px-2 pt-3.5 pb-1"
    >
      <div className="size-8.5 shrink-0 animate-pulse rounded-full bg-desk" />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="h-3.5 w-24 animate-pulse rounded bg-desk" />
        <div className="h-3 w-32 animate-pulse rounded bg-desk" />
      </div>
    </div>
  );
}

async function EmployeeSidebarUser() {
  const employee = await requireCurrentEmployee();

  return (
    <div className="flex items-center gap-2.5 border-t border-rule px-2 pt-3.5 pb-1">
      <div
        aria-hidden="true"
        style={{
          backgroundColor: employee.avatarBg,
          color: employee.avatarText,
        }}
        className="flex size-8.5 shrink-0 items-center justify-center rounded-full text-[12.5px] font-bold"
      >
        {employee.initials}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-px">
        <span className="truncate text-[13.5px] font-semibold text-ink">
          {employee.name}
        </span>
        <span className="truncate text-[11.5px] text-ink-3">
          {employee.email}
        </span>
      </div>
    </div>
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
        <Suspense fallback={<EmployeeSidebarUserFallback />}>
          <EmployeeSidebarUser />
        </Suspense>

        <form action={signOutAction}>
          <button
            type="submit"
            className="flex h-8.5 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] font-medium text-ink-2 transition-colors hover:bg-desk"
          >
            <LogOut aria-hidden="true" className="size-4 shrink-0 text-ink-3" />
            <span>Sair</span>
          </button>
        </form>
      </div>
    </aside>
  );
}
