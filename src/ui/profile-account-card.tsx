import type { ProfileAccountCardProps } from "@/src/types/definitions";
import { Lock } from "lucide-react";

export default function ProfileAccountCard({
  employee,
}: ProfileAccountCardProps) {
  return (
    <section
      aria-label="Dados da conta"
      className="w-full overflow-hidden rounded-2xl border border-ink/9 bg-paper shadow-[0_1px_2px_rgb(27_36_49/0.05),0_6px_18px_rgb(27_36_49/0.04)]"
    >
      <dl className="divide-y divide-rule">
        <div className="flex items-center gap-4 px-6 py-5">
          <dt className="w-40 shrink-0 text-[13.5px] text-ink-3">Nome</dt>
          <dd className="min-w-0 flex-1 text-[14.5px] font-medium text-ink">
            {employee.name}
          </dd>
        </div>

        <div className="flex items-center gap-4 px-6 py-5">
          <dt className="w-40 shrink-0 text-[13.5px] text-ink-3">
            E-mail corporativo
          </dt>
          <dd className="flex min-w-0 flex-1 items-center justify-between gap-4">
            <span className="truncate text-[14.5px] font-medium text-ink">
              {employee.email}
            </span>
            <span className="inline-flex shrink-0 items-center gap-1.25 text-[12.5px] text-ink-3">
              <Lock aria-hidden="true" className="size-3.25 shrink-0" />
              <span>Gerenciado pela TI</span>
            </span>
          </dd>
        </div>
      </dl>
    </section>
  );
}
