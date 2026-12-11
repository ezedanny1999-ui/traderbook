"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, BookOpen, CalendarRange, Mic } from "lucide-react";

const TABS = [
  { href: "/home", label: "Record", icon: Mic },
  { href: "/ledger", label: "My books", icon: BookOpen },
  { href: "/insights", label: "Insights", icon: BarChart3 },
  { href: "/reports", label: "Reports", icon: CalendarRange },
] as const;

export default function BottomNav() {
  const path = usePathname();
  return (
    <nav className="print:hidden fixed inset-x-0 bottom-0 z-20 border-t border-black/5 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {TABS.map(({ href, label, icon: Icon }) => {
          const active = path.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                className={`flex flex-col items-center gap-0.5 py-2.5 text-xs font-semibold ${
                  active ? "text-brand" : "text-foreground/45"
                }`}
              >
                <Icon size={24} strokeWidth={active ? 2.4 : 2} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
