"use client";

import { useAuth } from "@clerk/nextjs";
import { useState } from "react";
import { CheckCircle2, Clock, Info } from "lucide-react";
import { ApiError, applyAsContributor, type ContributorApplication } from "@/lib/api-client";
import { Card, Button, Textarea } from "@/components/neo";

/**
 * Shown on /contribute to a learner without the contributor role: apply,
 * wait for an admin's decision, or see why a past application was rejected.
 */
export function ContributorApplicationPanel({
  apiUrl,
  initial,
}: Readonly<{ apiUrl: string; initial: ContributorApplication | null }>) {
  const { getToken } = useAuth();
  const [application, setApplication] = useState(initial);
  const [motivation, setMotivation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      setApplication(await applyAsContributor(apiUrl, (await getToken()) ?? "", { motivation }));
      setMotivation("");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  if (application?.status === "pending") {
    return (
      <Card>
        <h2 className="text-xl font-extrabold">application pending</h2>
        <div className="flex flex-col items-center gap-3 py-2 text-center">
          <Clock aria-hidden="true" className="size-8 text-(--neo-ink)" />
          <p className="font-bold text-lg leading-snug">Your application is awaiting admin approval.</p>
          <p className="text-sm font-bold text-(--neo-muted)">
            You applied on {new Date(application.createdAt).toLocaleDateString()}. We&apos;ll unlock drafting once an
            admin approves it.
          </p>
          <blockquote className="w-full rounded-(--neo-radius-md) border-2 border-(--neo-ink) bg-(--neo-surface) p-3 text-left text-sm">
            {application.motivation}
          </blockquote>
        </div>
      </Card>
    );
  }

  if (application?.status === "approved") {
    return (
      <Card>
        <h2 className="text-xl font-extrabold">application approved</h2>
        <div className="flex flex-col items-center gap-3 py-2 text-center">
          <CheckCircle2 aria-hidden="true" className="size-8 text-(--neo-ink)" />
          <p className="font-bold text-lg leading-snug">You&apos;re approved as a contributor!</p>
          <p className="text-sm font-bold text-(--neo-muted)">Sign out and back in to start drafting Stages.</p>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="flex items-start gap-3">
          <Info aria-hidden="true" className="mt-1 size-6 shrink-0 text-(--neo-ink)" />
          <div>
            <h2 className="font-bold text-lg leading-snug">apply as a contributor</h2>
            <p className="text-sm font-bold text-(--neo-muted)">
              Contributors write Stages for other learners. Tell us why you&apos;d like to contribute; an admin reviews
              every application.
            </p>
          </div>
        </div>
        {application?.status === "rejected" && (
          <p className="rounded-(--neo-radius-md) border-2 border-(--neo-ink) bg-(--neo-surface) p-3 text-sm">
            <span className="font-bold">Your last application was not approved:</span> {application.reviewNote}
          </p>
        )}
        <div>
          <Textarea
            label="Why do you want to contribute?"
            id="contributor-motivation"
            value={motivation}
            onChange={(e) => setMotivation(e.target.value)}
            rows={5}
            maxLength={1000}
            required
            minLength={20}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm font-bold text-(--neo-ink)">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy}>
          {busy ? "sending…" : "apply"}
        </Button>
      </form>
    </Card>
  );
}
