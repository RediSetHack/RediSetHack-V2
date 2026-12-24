"use client";

import { useState } from "react";
import { useAuth, useClerk } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { AlertTriangle } from "lucide-react";
import { syncUser } from "@/lib/api-client";
import { Alert, Button, Card } from "@/components/neo";

interface UnregisteredUserCardProps {
  readonly email: string;
  readonly apiUrl?: string;
  readonly initialLoading?: boolean;
  readonly initialError?: string | null;
}

export function UnregisteredUserCard({
  email,
  apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001",
  initialLoading = false,
  initialError = null,
}: UnregisteredUserCardProps) {
  const { getToken } = useAuth();
  const { signOut } = useClerk();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(initialLoading);
  const [error, setError] = useState<string | null>(initialError);

  const handleCompleteSignUp = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const token = await getToken();
      if (!token) {
        throw new Error("Unable to obtain authentication session token");
      }
      await syncUser(apiUrl, token);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to register account",
      );
      setIsLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut({ redirectUrl: "/sign-in" });
  };

  return (
    <Card
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-dialog-title"
      className="flex w-full max-w-md flex-col items-center gap-4 text-center"
    >
      <AlertTriangle aria-hidden className="size-8" />
      <h1 id="setup-dialog-title" className="text-3xl">
        we&apos;re still setting up your account
      </h1>
      <p className="text-(--neo-muted)">signed in as: {email}</p>
      {error && <Alert>{error}</Alert>}
      <div className="flex flex-wrap justify-center gap-4">
        <Button onClick={handleCompleteSignUp} disabled={isLoading}>
          {isLoading ? "saving…" : "retry sync"}
        </Button>
        <Button variant="ghost" onClick={handleSignOut} disabled={isLoading}>
          sign out
        </Button>
      </div>
    </Card>
  );
}
