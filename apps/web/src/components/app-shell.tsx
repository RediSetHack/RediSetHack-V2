import Link from "next/link";
import type { Profile, DailyEvent } from "@/lib/api-client";
import { EventBanner } from "@/components/event-banner";
import { Terminal } from "lucide-react";
import { Navbar } from "./navbar";

function Header({ children }: { children: React.ReactNode }) {
  return (
    <header className="neo-card sticky top-4 z-40 mx-auto mt-4 flex w-[calc(100%-2rem)] max-w-[1168px] flex-wrap items-center justify-between gap-2 p-2 text-sm sm:px-4">
      <Link
        href="/"
        className="flex items-center gap-1 font-extrabold tracking-tight sm:text-lg"
      >
        <Terminal
          aria-hidden
          className="hidden rounded-(--neo-radius-sm) bg-(--neo-coral) p-1 size-8 sm:block"
        />
        redisethack
      </Link>
      {children}
    </header>
  );
}

export function MinimalHeader() {
  return (
    <Header>
      <div className="flex gap-2">
        <Link href="/sign-in" className="neo-button neo-ghost neo-press px-2">
          sign in
        </Link>
        <Link href="/sign-up" className="neo-button neo-primary neo-press px-2">
          sign up
        </Link>
      </div>
    </Header>
  );
}

export function AppShell({
  profile,
  profileError,
  event,
  eventError,
  role,
  children,
}: Readonly<{
  profile: Profile | null;
  profileError: boolean;
  event: DailyEvent | null;
  eventError: boolean;
  role: string;
  children: React.ReactNode;
}>) {
  return (
    <div className="flex min-h-screen flex-col bg-(--neo-page)">
      <Header>
        <Navbar profile={profile} role={role} />
      </Header>
      <div className="relative z-10 mx-auto w-full max-w-[1200px] px-4 pt-4">
        {profileError && <p role="alert">Your profile could not be loaded.</p>}
        <EventBanner event={event} error={eventError} />
      </div>

      <main className="relative z-10 mx-auto w-full max-w-[1200px] flex-1 px-4 py-4">
        {children}
      </main>
    </div>
  );
}
