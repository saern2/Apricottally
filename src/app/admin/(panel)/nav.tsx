"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { contentTypes } from "@/lib/content";

export function Nav({ owner }: { owner: boolean }) {
  const path = usePathname();
  const items: [string, string][] = [
    ["/admin", "Overview"],
    ["/admin/leads", "Leads"],
    ...Object.entries(contentTypes).map(([k, t]): [string, string] => [`/admin/content/${k}`, t.title]),
    ...(owner ? ([["/admin/settings", "Site settings"], ["/admin/people", "People"], ["/admin/history", "History"]] as [string, string][]) : []),
  ];
  return (
    <nav aria-label="Admin" className="flex overflow-x-auto px-2 lg:flex-col lg:px-0">
      {items.map(([href, label]) => {
        const on = href === "/admin" ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={on ? "page" : undefined}
            className={`flex min-h-11 shrink-0 items-center px-3 py-2 lg:px-5 ${on ? "bg-[#26395a] font-semibold shadow-[inset_0_-4px_#F2994A] lg:shadow-[inset_4px_0_#F2994A]" : "hover:bg-[#1d2f4e]"}`}>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
