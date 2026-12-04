"use client";

import { Eye, EyeOff } from "lucide-react";
import { ComponentProps, ReactNode, useState } from "react";

interface InputFieldProps extends ComponentProps<"input"> {
  label: string;
  id: string;
  icon?: ReactNode;
  onForgotPassword?: () => void;
}

export default function InputField({
  label,
  id,
  icon,
  type = "text",
  onForgotPassword,
  className = "",
  ...props
}: InputFieldProps) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === "password";
  const inputType = isPassword && showPassword ? "text" : type;

  return (
    <div className="flex flex-col gap-2 w-full">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-ink font-medium text-[13.5px]">
          {label}
        </label>

        {isPassword && (
          <button
            type="button"
            onClick={onForgotPassword}
            className="text-[13.5px] font-medium text-primary hover:text-primary-hover transition-colors cursor-pointer"
          >
            Esqueci minha senha
          </button>
        )}
      </div>

      <div
        onMouseDown={(e) => {
          if (e.target instanceof HTMLInputElement) return;
          if (e.target instanceof Element && e.target.closest("button")) return;
          e.preventDefault();
          e.currentTarget.querySelector("input")?.focus();
        }}
        className="group flex items-center gap-2.5 h-11 w-full cursor-text rounded-lg border border-ink/12 bg-paper px-3.5 transition-colors hover:not-focus-within:border-ink/25 focus-within:border-cta focus-within:outline-[1.5px] focus-within:outline-offset-[-1.5px] focus-within:outline-cta"
      >
        {icon && (
          <span
            aria-hidden="true"
            className="flex shrink-0 items-center text-ink-3 transition-colors group-focus-within:text-cta"
          >
            {icon}
          </span>
        )}

        <input
          id={id}
          type={inputType}
          className={`h-full w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-subtle outline-none [&::-ms-reveal]:hidden [&::-ms-clear]:hidden ${className}`}
          {...props}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
            aria-pressed={showPassword}
            className="flex shrink-0 items-center justify-center rounded text-ink-3 transition-colors hover:text-ink focus-visible:text-cta focus-visible:outline-none cursor-pointer"
          >
            {showPassword ? (
              <EyeOff aria-hidden="true" className="size-4 shrink-0" />
            ) : (
              <Eye aria-hidden="true" className="size-4 shrink-0" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
