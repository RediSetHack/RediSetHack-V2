"use client";

import Link from "next/link";
import { useClerk } from "@clerk/nextjs";
import { ShieldAlert } from "lucide-react";
import { Card, Button } from "@/components/neo";

export const ACCESS_DENIED_COPY = "You need an admin account to open the Control Panel.";

export function AdminAccessDenied() {
  return (
    <Card>
      <div className="flex flex-col items-center gap-4 py-2 text-center">
        <ShieldAlert aria-hidden="true" className="size-10 text-(--neo-ink)" />
        <h1 className="text-2xl">access denied</h1>
        <p className="font-semibold text-lg leading-snug text-(--neo-ink)">{ACCESS_DENIED_COPY}</p>
        <div className="flex flex-wrap justify-center gap-3 border-t-2 border-(--neo-ink) pt-4">
          <Link href="/map" className="neo-button neo-press neo-primary">
            back to map
          </Link>
          <AdminSignOut />
        </div>
      </div>
    </Card>
  );
}

export function AdminSignOut({ children = "sign out" }: Readonly<{ children?: React.ReactNode }>) {
  const { signOut } = useClerk();
  return (
    <Button variant="danger" onClick={() => signOut({ redirectUrl: "/" })}>
      {children}
    </Button>
  );
}
