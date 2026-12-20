"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const ITEMS: { href: string; label: string; icon: ReactNode }[] = [
  {
    href: "/",
    label: "Sort",
    icon: (
      <Icon>
        <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
        <circle cx="12" cy="12" r="3" />
      </Icon>
    ),
  },
  {
    href: "/track",
    label: "Track",
    icon: (
      <Icon>
        <path d="M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" />
      </Icon>
    ),
  },
  {
    href: "/receiver",
    label: "Receiver",
    icon: (
      <Icon>
        <path d="M4 13l2-7h12l2 7M4 13v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5M4 13h4l1 2h6l1-2h4" />
      </Icon>
    ),
  },
  {
    href: "/impact",
    label: "Impact",
    icon: (
      <Icon>
        <path d="M5 20V11M12 20V5M19 20v-7" />
      </Icon>
    ),
  },
  {
    href: "/map",
    label: "Map",
    icon: (
      <Icon>
        <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z" />
        <circle cx="12" cy="11" r="2" />
      </Icon>
    ),
  },
];

export default function Nav() {
  const pathname = usePathname();
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <>
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 pb-2 pt-[max(1rem,env(safe-area-inset-top))]">
        <Link href="/" className="flex items-center gap-2" aria-label="ReWaste home">
          <span className="flex h-6 items-end gap-0.5" aria-hidden="true">
            <span className="h-full w-1.5 rounded-sm" style={{ background: "var(--color-recycle)" }} />
            <span className="w-1.5 rounded-sm" style={{ height: "70%", background: "var(--color-compost)" }} />
            <span className="w-1.5 rounded-sm" style={{ height: "45%", background: "var(--color-reuse)" }} />
          </span>
          <span className="font-display text-3xl font-extrabold leading-none tracking-tight">ReWaste</span>
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {ITEMS.map((it) => (
            <Link
              key={it.href}
              href={it.href}
              aria-current={isActive(it.href) ? "page" : undefined}
              className={`flex items-center gap-2 rounded-full px-4 py-2 font-semibold ${
                isActive(it.href) ? "bg-ink text-paper" : "hover:bg-line/60"
              }`}
            >
              {it.icon}
              {it.label}
            </Link>
          ))}
        </nav>
      </header>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-[2000] border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <ul className="mx-auto grid max-w-md grid-cols-5">
          {ITEMS.map((it) => (
            <li key={it.href}>
              <Link
                href={it.href}
                aria-current={isActive(it.href) ? "page" : undefined}
                className="flex flex-col items-center gap-0.5 py-2 text-xs font-semibold"
              >
                <span className={`rounded-full px-4 py-1 ${isActive(it.href) ? "bg-ink text-paper" : "text-ink-soft"}`}>
                  {it.icon}
                </span>
                <span className={isActive(it.href) ? "text-ink" : "text-ink-soft"}>{it.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
