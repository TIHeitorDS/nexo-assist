"use client";

import Checkbox from "@/components/checkbox";
import InputField from "@/components/input-field";
import { ArrowRight, LockKeyhole, Mail } from "lucide-react";

export default function SignInForm() {
  return (
    <form action="" className="flex flex-col gap-4.5 w-full">
      <div className="flex flex-col gap-4.5 w-full">
        <InputField
          id="email"
          name="email"
          type="email"
          label="E-mail corporativo"
          placeholder="Informe seu e-mail"
          autoComplete="email"
          icon={<Mail aria-hidden="true" className="size-4 shrink-0" />}
        />

        <InputField
          id="password"
          name="password"
          type="password"
          label="Senha"
          placeholder="Senha"
          autoComplete="current-password"
          icon={<LockKeyhole aria-hidden="true" className="size-4 shrink-0" />}
        />

        <Checkbox
          id="remember"
          name="remember"
          label="Manter conectado neste computador"
        />
      </div>

      <button
        type="submit"
        className="bg-cta rounded-lg h-11 w-full text-white flex items-center justify-center gap-2 font-semibold text-[15.5px] cursor-pointer"
      >
        Entrar
        <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
      </button>
    </form>
  );
}
