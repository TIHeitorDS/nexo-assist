"use client";

import type { TicketDraftActionsProps } from "@/src/types/definitions";
import { useEffect, useRef, useState, type FormEvent } from "react";

export default function TicketDraftActions({
  disabled = false,
  shortcutEnabled = false,
  onConfirm,
  onEdit,
  onCancel,
}: TicketDraftActionsProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editNotes, setEditNotes] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isEditing) return;
    inputRef.current?.focus();
  }, [isEditing]);

  useEffect(() => {
    if (!shortcutEnabled || disabled || isEditing || !onConfirm) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key !== "Enter") return;

      const target = event.target as HTMLElement | null;
      const isTextField =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;
      if (isTextField) return;

      event.preventDefault();
      onConfirm?.();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [disabled, isEditing, onConfirm, shortcutEnabled]);

  function handleEditSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    const trimmed = editNotes.trim();
    if (!trimmed) return;
    onEdit?.(trimmed);
    setEditNotes("");
    setIsEditing(false);
  }

  if (isEditing) {
    return (
      <form
        onSubmit={handleEditSubmit}
        className="flex flex-wrap items-center gap-1.5 border-t border-rule bg-desk px-3 py-2"
      >
        <input
          ref={inputRef}
          type="text"
          value={editNotes}
          disabled={disabled}
          onChange={(event) => setEditNotes(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setIsEditing(false);
            }
          }}
          placeholder="O que deseja alterar no rascunho?"
          aria-label="O que deseja alterar no rascunho"
          className="h-9 min-w-48 flex-1 rounded-lg border border-ink/12 bg-paper px-3 text-[13.5px] text-ink placeholder:text-ink-3 outline-none focus:border-cta disabled:cursor-not-allowed disabled:opacity-60"
        />

        <button
          type="submit"
          disabled={disabled || !editNotes.trim()}
          className="inline-flex h-9 cursor-pointer items-center rounded-lg bg-cta px-3.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          Enviar ajuste
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => setIsEditing(false)}
          className="inline-flex h-9 cursor-pointer items-center rounded-lg px-3 text-[13.5px] font-medium text-ink-2 transition-colors hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Voltar
        </button>
      </form>
    );
  }

  return (
    <div className="flex items-center gap-1.5 border-t border-rule bg-desk py-2 pr-3.5 pl-2">
      <button
        type="button"
        disabled={disabled}
        onClick={onConfirm}
        className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-cta pr-2.5 pl-3.5 text-[13.5px] font-semibold text-white transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span>Confirmar</span>
        <kbd className="rounded-md bg-white/14 px-1.25 py-px font-sans text-[11.5px] font-normal text-white/80">
          ⌘↵
        </kbd>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsEditing(true)}
        className="inline-flex h-9 cursor-pointer items-center rounded-lg border border-ink/12 bg-paper px-3.5 text-[13.5px] font-medium text-ink shadow-[0_1px_2px_rgb(27_36_49/0.05)] transition-colors hover:bg-card disabled:cursor-not-allowed disabled:opacity-50"
      >
        Editar
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={onCancel}
        className="inline-flex h-9 cursor-pointer items-center rounded-lg px-3.5 text-[13.5px] font-medium text-ink-2 transition-colors hover:bg-ink/5 disabled:cursor-not-allowed disabled:opacity-50"
      >
        Cancelar
      </button>
    </div>
  );
}
