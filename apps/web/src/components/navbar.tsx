"use client";

import { useEffect, useRef } from "react";
import { useClerk } from "@clerk/nextjs";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Menu, LogOut } from "lucide-react";
import type { Profile } from "@/lib/api-client";
import { Avatar, Button, Card, XPPill } from "./neo";

const primary = ["map", "quests", "codelab", "leaderboard"];
const more = ["ctf", "side-quests", "discover"];
const control =
  "neo-button neo-press neo-ghost px-2 text-sm aria-[current=page]:bg-(--neo-lavender)";

function Dropdown({
  label,
  trigger,
  children,
  className,
}: {
  label: string;
  trigger: React.ReactNode;
  children: React.ReactNode;
  className: string;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function dismiss(event: Event) {
      const menu = ref.current;
      if (
        menu?.open &&
        event.target instanceof Node &&
        !menu.contains(event.target)
      )
        menu.open = false;
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, []);
  return (
    <details
      ref={ref}
      name="navbar"
      className={className}
      onKeyDown={(event) => {
        if (event.key === "Escape" && event.currentTarget.open) {
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
        }
      }}
    >
      <summary
        aria-label={label}
        className={
          control + " list-none py-0 [&::-webkit-details-marker]:hidden"
        }
      >
        {trigger}
      </summary>
      <Card
        className="absolute top-full right-0 mt-3 grid max-sm:grid-cols-2 max-h-[calc(100dvh-7rem)] sm:max-h-[calc(100dvh-10rem)] w-full gap-3 overflow-y-auto p-4 sm:w-48"
        onClick={(event) => {
          if (
            event.target instanceof Element &&
            event.target.closest("a,button") &&
            ref.current
          )
            ref.current.open = false;
        }}
      >
        {children}
      </Card>
    </details>
  );
}

export function Navbar({
  profile,
  role,
}: {
  profile: Profile | null;
  role: string;
}) {
  const pathname = usePathname();
  const { signOut } = useClerk();
  function link(page: string) {
    const href = "/" + page;
    const active = pathname === href || pathname.startsWith(href + "/");
    return (
      <Link
        key={page}
        href={href}
        aria-current={active ? "page" : undefined}
        className={control}
      >
        {page.replace("-", " ")}
      </Link>
    );
  }
  const character = profile?.character;
  const account = (
    <>
      {link("profile")}
      {(role === "contributor" || role === "admin") && link("contribute")}
      {role === "admin" && link("admin")}
      <Button
        className="col-span-full"
        onClick={() => signOut({ redirectUrl: "/" })}
      >
        <LogOut size={16} />
        sign out
      </Button>
    </>
  );
  return (
    <>
      <nav
        aria-label="primary"
        className="hidden gap-2 sm:flex max-lg:order-last max-lg:w-full max-lg:justify-center"
      >
        {primary.map(link)}
        <Dropdown
          label="more"
          className="relative"
          trigger={
            <>
              more <ChevronDown size={16} />
            </>
          }
        >
          {more.map(link)}
        </Dropdown>
      </nav>
      <div className="flex items-center gap-2 sm:gap-4">
        {profile && (
          <div className="flex max-[360px]:flex-col items-center gap-1 text-xs font-bold sm:gap-2">
            <span>level {profile.level}</span>
            <XPPill xp={profile.totalXp} />
          </div>
        )}
        <Dropdown
          label="account menu"
          className="relative hidden sm:block [&_.neo-avatar]:size-8 [&_.neo-avatar]:shadow-none"
          trigger={
            <>
              <Avatar
                name={character?.name ?? "player"}
                src={character?.imageUrl ?? undefined}
              />
              <ChevronDown size={16} />
            </>
          }
        >
          {account}
        </Dropdown>
        <Dropdown
          label="navigation menu"
          className="sm:hidden"
          trigger={<Menu size={20} />}
        >
          {primary.map(link)}
          {more.map(link)}
          {account}
        </Dropdown>
      </div>
    </>
  );
}
