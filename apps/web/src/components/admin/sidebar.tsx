"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, ClipboardCheck, Flag, Globe, LayoutDashboard, Layers, MapPin, UserPlus, Users } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/neo";

type SidebarItem = Readonly<{ href: string; label: string; icon: LucideIcon }>;

const ITEMS: readonly SidebarItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/regions", label: "Regions", icon: Globe },
  { href: "/admin/zones", label: "Zones", icon: Layers },
  { href: "/admin/stages", label: "Stages", icon: MapPin },
  { href: "/admin/quests", label: "Quests", icon: Flag },
  { href: "/admin/badges", label: "Badges", icon: Award },
  { href: "/admin/characters", label: "Characters", icon: Users },
  { href: "/admin/review", label: "Review Queue", icon: ClipboardCheck },
  { href: "/admin/applications", label: "Applications", icon: UserPlus },
];

function isActive(pathname: string, href: string): boolean {
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarLink({
  item,
  active,
  onClick,
}: Readonly<{ item: SidebarItem; active: boolean; onClick?: () => void }>) {
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 rounded-(--neo-radius-sm) border-2 border-transparent px-3 py-2 text-sm font-semibold hover:bg-(--neo-page)",
        active && "border-(--neo-ink) bg-(--neo-yellow) hover:bg-(--neo-yellow)",
      )}
    >
      <item.icon aria-hidden className="size-4 shrink-0" />
      <span className="min-w-0 truncate">{item.label}</span>
    </Link>
  );
}

function BackToApp({ onClick }: Readonly<{ onClick?: () => void }>) {
  return (
    <Link href="/map" onClick={onClick} className={cn("neo-button neo-press neo-ghost", "w-full justify-start")}>
      Back to app
    </Link>
  );
}

export function AdminSidebar() {
  const pathname = usePathname();

  return (
    <>
      {/* Mobile: collapses to a top dropdown. */}
      <details key={pathname} className="neo-card p-0 lg:hidden">
        <summary className="cursor-pointer p-3 font-bold">admin menu</summary>
        <nav aria-label="Admin" className="flex flex-col gap-1 border-t-2 border-(--neo-ink) p-2">
          {ITEMS.map((item) => (
            <SidebarLink key={item.href} item={item} active={isActive(pathname, item.href)} />
          ))}
          <BackToApp />
        </nav>
      </details>

      {/* Desktop: sidebar. */}
      <div className="hidden lg:block">
        <Card className="p-3">
          <h2 className="mb-3 px-3 text-xl">admin menu</h2>
          <nav aria-label="Admin" className="flex flex-col gap-1">
            {ITEMS.map((item) => (
              <SidebarLink key={item.href} item={item} active={isActive(pathname, item.href)} />
            ))}
          </nav>
          <div className="mt-2 border-t-2 border-(--neo-ink)/40 pt-2">
            <BackToApp />
          </div>
        </Card>
      </div>
    </>
  );
}
