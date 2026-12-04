"use client";

import { MessageSquare, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  {
    href: "/chat",
    label: "Atendimento",
    icon: MessageSquare,
    prefetch: undefined,
  },
  {
    href: "/profile",
    label: "Meu perfil",
    icon: UserRound,
    prefetch: false as const,
  },
];

export default function EmployeeNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Navegação principal" className="flex flex-col gap-0.5">
      {NAV_ITEMS.map(({ href, label, icon: Icon, prefetch }) => {
        const isActive = pathname === href || pathname.startsWith(`${href}/`);

        return (
          <Link
            key={href}
            href={href}
            prefetch={prefetch}
            aria-current={isActive ? "page" : undefined}
            className={`flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13.5px] transition-colors ${
              isActive
                ? "bg-primary-soft font-semibold text-primary-text"
                : "font-medium text-ink-2 hover:bg-desk"
            }`}
          >
            <Icon
              aria-hidden="true"
              className={`size-4 shrink-0 ${
                isActive ? "text-primary-text" : "text-ink-3"
              }`}
            />
            <span className="truncate">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
