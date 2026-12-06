"use client";

import { signInAction } from "@/app/actions/auth";
import Checkbox from "@/src/components/checkbox";
import InputField from "@/src/components/input-field";
import type { SignInState } from "@/src/types/definitions";
import {
  AlertCircle,
  ArrowRight,
  Loader2,
  LockKeyhole,
  Mail,
} from "lucide-react";
import { useActionState, useState } from "react";

const INITIAL_SIGN_IN_STATE: SignInState = {};

export default function SignInForm() {
  const [state, formAction, isPending] = useActionState(
    signInAction,
    INITIAL_SIGN_IN_STATE,
  );
  const [email, setEmail] = useState("");

  return (
    <form action={formAction} className="flex flex-col gap-4.5 w-full">
      <div className="flex flex-col gap-4.5 w-full">
        <InputField
          id="email"
          name="email"
          type="email"
          label="E-mail corporativo"
          placeholder="Informe seu e-mail"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={state.error ? true : undefined}
          icon={<Mail aria-hidden="true" className="size-4 shrink-0" />}
        />

        <InputField
          id="password"
          name="password"
          type="password"
          label="Senha"
          placeholder="Senha"
          autoComplete="current-password"
          required
          icon={<LockKeyhole aria-hidden="true" className="size-4 shrink-0" />}
        />

        <Checkbox
          id="remember"
          name="remember"
          label="Manter conectado neste computador"
        />
      </div>

      {state.error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-danger/20 bg-danger-soft px-3.5 py-2.5 text-[13.5px] leading-snug text-danger-text"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span>{state.error}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="bg-cta rounded-lg h-11 w-full text-white flex items-center justify-center gap-2 font-semibold text-[15.5px] cursor-pointer transition-opacity disabled:cursor-not-allowed disabled:opacity-70"
      >
        {isPending ? (
          <>
            <Loader2
              aria-hidden="true"
              className="size-4 shrink-0 animate-spin"
            />
            Entrando...
          </>
        ) : (
          <>
            Entrar
            <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
          </>
        )}
      </button>
    </form>
  );
}
