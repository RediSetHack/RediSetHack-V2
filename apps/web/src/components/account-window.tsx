"use client";

import { useClerk } from "@clerk/nextjs";
import { LogOut, UserCog } from "lucide-react";
import { Button } from "@/components/neo";

export function AccountWindow({
  name,
  email,
}: Readonly<{ name: string | null; email: string | null }>) {
  const { openUserProfile, signOut } = useClerk();

  const manageAccount = () => {
    if (typeof openUserProfile === "function") {
      openUserProfile();
      return;
    }
    window.open(
      "https://accounts.clerk.dev/user",
      "_blank",
      "noopener,noreferrer",
    );
  };

  return (
    <div className="space-y-3">
      <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-sm text-(--neo-muted)">Name</dt>
          <dd className="mt-1 text-sm font-bold">{name ?? "Not provided"}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-sm text-(--neo-muted)">Email</dt>
          <dd className="mt-1 text-sm font-bold">{email ?? "Not provided"}</dd>
        </div>
      </dl>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="ghost" onClick={manageAccount}>
          <UserCog aria-hidden="true" className="size-4" />
          manage account
        </Button>
        <Button
          type="button"
          variant="danger"
          onClick={() => signOut({ redirectUrl: "/" })}
        >
          <LogOut aria-hidden="true" className="size-4" />
          sign out
        </Button>
      </div>
    </div>
  );
}
