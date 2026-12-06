"use client";

import { AlertCircle, RotateCw } from "lucide-react";
import { useEffect } from "react";

export default function GlobalError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error("[GlobalError]", error);
  }, [error]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-desk px-6 py-12 text-ink">
      <div
        role="alert"
        className="flex w-full max-w-md flex-col items-center gap-4 rounded-2xl border border-rule bg-paper p-7 text-center shadow-[0_2px_10px_rgb(27_36_49/0.06)]"
      >
        <div className="flex size-11 items-center justify-center rounded-full bg-danger-soft text-danger-text">
          <AlertCircle aria-hidden="true" className="size-5" />
        </div>

        <div className="flex flex-col gap-1.5">
          <h1 className="text-[18px] font-semibold text-ink">
            Algo deu errado ao carregar esta página
          </h1>
          <p className="text-[14px] leading-relaxed text-ink-3">
            Pode ser uma instabilidade momentânea em nossos servidores. Tente
            recarregar para continuar seu atendimento.
          </p>
        </div>

        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-cta px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover"
        >
          <RotateCw aria-hidden="true" className="size-4 shrink-0" />
          <span>Tentar novamente</span>
        </button>
      </div>
    </main>
  );
}
