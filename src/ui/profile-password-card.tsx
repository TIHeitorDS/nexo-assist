import type { ProfilePasswordCardProps } from "@/src/types/definitions";
import { KeyRound, Mail, RotateCcwKey } from "lucide-react";

export default function ProfilePasswordCard({
  employee,
}: ProfilePasswordCardProps) {
  return (
    <section
      aria-label="Segurança da senha"
      className="w-full overflow-hidden rounded-2xl border border-ink/9 bg-paper shadow-[0_1px_2px_rgb(27_36_49/0.05),0_6px_18px_rgb(27_36_49/0.04)]"
    >
      <div className="flex items-center gap-4 p-6">
        <div
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-desk text-ink-2"
        >
          <KeyRound className="size-4.5 shrink-0" />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-0.75">
          <h2 className="text-[14.5px] font-semibold text-ink">Senha</h2>
          <p className="text-[13.5px] text-ink-3">Alterada há 42 dias</p>
        </div>

        <button
          type="button"
          className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.75 rounded-lg border border-ink/12 bg-paper pr-3.5 pl-3 text-[13.5px] font-medium text-ink-2 shadow-[0_1px_2px_rgb(27_36_49/0.05)] transition-colors hover:bg-card"
        >
          <RotateCcwKey
            aria-hidden="true"
            className="size-3.75 shrink-0 text-ink-2"
          />
          <span>Redefinir senha</span>
        </button>
      </div>

      <div className="flex items-center gap-2 border-t border-rule bg-desk px-6 py-3 text-[13px] text-ink-3">
        <Mail aria-hidden="true" className="size-3.5 shrink-0 text-ink-3" />
        <span>
          Enviaremos um link de redefinição para {employee.email}.
        </span>
      </div>
    </section>
  );
}
