"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Bell, ChevronRight, LogOut, Menu, X } from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { BrandLink } from "@/components/brand-link";
import { Icon } from "@/components/icon";
import { LogoLockup } from "@/components/logo";
import { ROLE_LABELS, type Role } from "@/lib/constants";
import { cn } from "@/lib/utils";

export type NavItem = { href: string; label: string; icon: string };

const groups = [
  { label: "Workspace", paths: ["/dashboard", "/admin", "/students"] },
  { label: "Food operations", paths: ["/menu", "/menu/analytics", "/meals", "/predictions", "/models", "/inventory", "/purchases"] },
  { label: "Waste & impact", paths: ["/waste", "/waste/analytics", "/treatment", "/station", "/reports", "/alerts", "/settings"] },
];

export function AppShell({ user, campus, nav, unread, children }: {
  user: { name: string; email: string; role: Role }; campus: string; nav: NavItem[]; unread: number; children: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const active = nav.filter((item) => pathname === item.href || pathname.startsWith(item.href + "/"))
    .sort((a, b) => b.href.length - a.href.length)[0];

  const sidebar = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-20 shrink-0 items-center border-b border-ink-100 px-6">
        <BrandLink className="inline-flex items-center"><LogoLockup variant="light" animated={false} className="h-9 w-auto" /></BrandLink>
      </div>
      <div className="mx-4 mt-5 rounded-xl border border-ink-200 bg-ink-50 px-3.5 py-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.13em] text-ink-400">Campus workspace</p>
        <p className="mt-1 truncate text-sm font-semibold text-ink-800">{campus}</p>
      </div>
      <nav aria-label="Main navigation" className="flex-1 overflow-y-auto px-3 pb-5 pt-3">
        {groups.map((group) => {
          const items = group.paths.flatMap((path) => nav.filter((item) => item.href === path));
          if (!items.length) return null;
          return <div key={group.label} className="mt-5 first:mt-2">
            <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.13em] text-ink-400">{group.label}</p>
            <div className="space-y-0.5">{items.map((item) => <Link key={item.href} href={item.href} onClick={() => setOpen(false)} aria-current={active?.href === item.href ? "page" : undefined}
              className={cn("flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors", active?.href === item.href ? "bg-brand-50 text-brand-800" : "text-ink-500 hover:bg-ink-50 hover:text-ink-900")}>
              <Icon name={item.icon} className="h-4 w-4 shrink-0" /><span className="min-w-0 flex-1 truncate">{item.label}</span>{active?.href === item.href && <span className="h-1.5 w-1.5 rounded-full bg-brand-600" />}
            </Link>)}</div>
          </div>;
        })}
      </nav>
      <div className="border-t border-ink-100 p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-800">{user.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}</span>
          <div className="min-w-0 flex-1"><p className="truncate text-xs font-semibold text-ink-900">{user.name}</p><p className="mt-0.5 truncate text-[11px] text-ink-500">{ROLE_LABELS[user.role]}</p></div>
          <form action={logoutAction}><button type="submit" className="rounded-lg p-2 text-ink-400 hover:bg-ink-100 hover:text-ink-700" title="Sign out" aria-label="Sign out"><LogOut className="h-4 w-4" /></button></form>
        </div>
      </div>
    </div>
  );

  return <div className="flex min-h-screen">
    <aside className="sticky top-0 hidden h-screen w-[250px] shrink-0 border-r border-ink-200 bg-white lg:block">{sidebar}</aside>
    {open && <div className="fixed inset-0 z-50 lg:hidden"><button aria-label="Close navigation" className="absolute inset-0 h-full w-full bg-ink-900/40" onClick={() => setOpen(false)} /><aside className="absolute left-0 top-0 h-full w-[280px] max-w-[85vw] shadow-xl"><button aria-label="Close navigation" className="absolute right-3 top-5 z-10 rounded-lg p-2 text-ink-500 hover:bg-ink-100" onClick={() => setOpen(false)}><X className="h-4 w-4" /></button>{sidebar}</aside></div>}
    <div className="flex min-w-0 flex-1 flex-col">
      <header className="sticky top-0 z-30 flex h-[68px] items-center gap-3 border-b border-ink-200/80 bg-[#f9faf7]/95 px-4 backdrop-blur sm:px-7 lg:px-9">
        <button aria-label="Open navigation" aria-expanded={open} className="rounded-lg p-2 text-ink-600 hover:bg-ink-100 lg:hidden" onClick={() => setOpen(true)}><Menu className="h-5 w-5" /></button>
        <div className="flex min-w-0 flex-1 items-center gap-2 text-xs"><span className="hidden truncate text-ink-400 sm:block">Workspace</span><ChevronRight className="hidden h-3.5 w-3.5 text-ink-300 sm:block" /><span className="truncate font-medium text-ink-700">{active?.label ?? campus}</span></div>
        <span className="hidden items-center gap-2 rounded-full border border-ink-200 bg-white px-3 py-1.5 text-[11px] font-medium text-ink-600 sm:inline-flex"><span className="h-1.5 w-1.5 rounded-full bg-brand-500" />Campus operations</span>
        <Link href="/alerts" className="relative rounded-lg p-2.5 text-ink-500 hover:bg-ink-100 hover:text-ink-800" aria-label={`Alerts${unread ? `, ${unread} unread` : ""}`}><Bell className="h-[18px] w-[18px]" />{unread > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full border border-white bg-[#c7794d]" />}</Link>
      </header>
      <main className="min-w-0 flex-1 px-4 py-7 sm:px-7 lg:px-9 lg:py-9"><div className="mx-auto w-full max-w-[1500px]">{children}</div></main>
    </div>
  </div>;
}
