import { Check } from "lucide-react";
import { ComponentProps } from "react";

interface CheckboxProps extends Omit<ComponentProps<"input">, "type"> {
  label?: string;
}

export default function Checkbox({
  label,
  id,
  className = "",
  ...props
}: CheckboxProps) {
  return (
    <label
      htmlFor={id}
      className={`group inline-flex items-center gap-2.25 cursor-pointer select-none has-disabled:cursor-not-allowed has-disabled:opacity-50 ${className}`}
    >
      <input id={id} type="checkbox" className="peer sr-only" {...props} />

      <span className="flex size-4.5 shrink-0 items-center justify-center rounded-md border border-ink/12 bg-paper text-white transition-colors peer-not-checked:group-hover:border-ink/25 peer-checked:border-cta peer-checked:bg-cta peer-checked:*:opacity-100 peer-checked:*:scale-100 peer-focus-visible:outline-[1.5px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-cta">
        <Check
          aria-hidden="true"
          strokeWidth={2.5}
          className="size-3 shrink-0 opacity-0 scale-75 transition-all"
        />
      </span>

      {label && <span className="text-ink-2 text-[13.5px]">{label}</span>}
    </label>
  );
}
