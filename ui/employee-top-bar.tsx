import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

interface EmployeeTopBarProps {
  currentLabel: string;
  statusSlot?: ReactNode;
}

export default function EmployeeTopBar({
  currentLabel,
  statusSlot,
}: EmployeeTopBarProps) {
  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-rule bg-paper px-8">
      <nav
        aria-label="Breadcrumb"
        className="flex min-w-0 items-center gap-2 text-[13.5px]"
      >
        <span className="truncate text-ink-3">Service desk de TI</span>
        <ChevronRight
          aria-hidden="true"
          className="size-3.5 shrink-0 text-ink-3"
        />
        <span className="truncate font-semibold text-ink">{currentLabel}</span>
      </nav>

      {statusSlot && <div className="shrink-0">{statusSlot}</div>}
    </header>
  );
}
