"use client";

import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { AlertTriangle, Copy, Link2, Share2 } from "lucide-react";
import { setProfileSharing } from "@/lib/api-client";
import { Button, Toast } from "@/components/neo";

const buttonLabel = (busy: boolean, shareId: string | null) => {
  if (busy) return "saving";
  return shareId ? "revoke" : "share";
};

/**
 * Profile sharing is off by default, turning it on
 * publishes a revocable link that exposes the accomplishment summary only.
 */
export function ProfileSharing({
  initialShareId,
  apiUrl,
}: Readonly<{ initialShareId: string | null; apiUrl: string }>) {
  const { getToken } = useAuth();
  const [notice, setNotice] = useState<string | null>(null);
  const [shareId, setShareId] = useState(initialShareId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const toggle = async () => {
    setBusy(true);
    setError(false);
    try {
      const token = await getToken();
      const enabling = shareId === null;
      const next = await setProfileSharing(apiUrl, token ?? "", enabling);
      setShareId(next);
      setNotice(enabling ? "Profile shared." : "Profile sharing turned off.");
    } catch {
      setError(true);
      setNotice(null);
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async () => {
    if (!shareId) return;
    const url = `${window.location.origin}/shared/${shareId}`;
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Link copied.");
    } catch {
      setNotice("Link could not be copied.");
    }
  };

  return (
    <section aria-label="Profile sharing" className="space-y-3">
      {notice && <Toast onDismiss={() => setNotice(null)}>{notice}</Toast>}
      <p className="text-sm text-(--neo-muted)">
        Sharing is off by default. When on, anyone with the link sees only your
        Adventurer Rank, XP, Character, Badges, completed Novel / Side Quest /
        CTF counts and streaks — never your email, name, code or conversations.
        Turning it off revokes the link.
      </p>

      {shareId ? (
        <div className="flex flex-wrap items-center gap-2 neo-card neo-flat p-3">
          <Link2 aria-hidden="true" className="size-4 shrink-0" />
          <a
            href={`/shared/${shareId}`}
            className="min-w-0 flex-1 truncate text-sm font-bold underline underline-offset-2"
          >
            /shared/{shareId}
          </a>
          <Button type="button" variant="ghost" onClick={copyLink}>
            <Copy aria-hidden="true" className="size-4" />
            copy link
          </Button>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant={shareId ? "danger" : "primary"}
          onClick={toggle}
          disabled={busy}
          loading={busy}
        >
          {shareId ? null : <Share2 aria-hidden="true" className="size-4" />}
          {buttonLabel(busy, shareId)}
        </Button>
        <output className="text-sm text-(--neo-muted)">
          {shareId ? "Your profile is shared." : "Your profile is private."}
        </output>
      </div>

      {error && (
        <p role="alert" className="flex items-center gap-2 text-sm font-bold">
          <AlertTriangle aria-hidden="true" className="size-4 shrink-0" />
          Sharing could not be updated. Please try again.
        </p>
      )}
    </section>
  );
}
