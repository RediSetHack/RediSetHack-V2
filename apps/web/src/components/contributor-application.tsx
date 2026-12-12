"use client";

import { useAuth } from "@clerk/nextjs";
import { useState } from "react";
import { CheckCircle2, Clock, Info } from "lucide-react";
import { ApiError, applyAsContributor, type ContributorApplication } from "@/lib/api-client";
import { FieldLabel, Window, Y2kButton, Y2kTextarea } from "@/components/y2k";

/**
 * Shown on /contribute to a learner without the contributor role: apply,
 * wait for an admin's decision, or see why a past application was rejected.
 */
export function ContributorApplicationPanel({ apiUrl, initial }: Readonly<{ apiUrl: string; initial: ContributorApplication | null }>) {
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
      <Window title="APPLICATION_PENDING.EXE">
        <div className="flex flex-col items-center gap-3 py-2 text-center">
          <Clock aria-hidden="true" className="size-8 text-accent" />
          <p className="font-pixel-lg text-lg leading-snug">Your application is awaiting admin approval.</p>
          <p className="font-body text-sm font-bold text-muted-foreground">
            You applied on {new Date(application.createdAt).toLocaleDateString()}. We&apos;ll unlock drafting once an admin approves it.
          </p>
          <blockquote className="w-full border-2 border-border bg-window-body p-3 text-left font-body text-sm">{application.motivation}</blockquote>
        </div>
      </Window>
    );
  }

  if (application?.status === "approved") {
    return (
      <Window title="APPLICATION_APPROVED.EXE">
        <div className="flex flex-col items-center gap-3 py-2 text-center">
          <CheckCircle2 aria-hidden="true" className="size-8 text-accent" />
          <p className="font-pixel-lg text-lg leading-snug">You&apos;re approved as a contributor!</p>
          <p className="font-body text-sm font-bold text-muted-foreground">Sign out and back in to start drafting Stages.</p>
        </div>
      </Window>
    );
  }

  return (
    <Window title="APPLY_AS_CONTRIBUTOR.EXE">
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <div className="flex items-start gap-3">
          <Info aria-hidden="true" className="mt-1 size-6 shrink-0 text-accent" />
          <div>
            <h2 className="font-pixel-lg text-lg leading-snug">Apply as a contributor</h2>
            <p className="font-body text-sm font-bold text-muted-foreground">
              Contributors write Stages for other learners. Tell us why you&apos;d like to contribute; an admin reviews every application.
            </p>
          </div>
        </div>
        {application?.status === "rejected" && (
          <p className="border-2 border-border bg-window-body p-3 font-body text-sm">
            <span className="font-bold">Your last application was not approved:</span> {application.reviewNote}
          </p>
        )}
        <div>
          <FieldLabel htmlFor="contributor-motivation">Why do you want to contribute?</FieldLabel>
          <Y2kTextarea id="contributor-motivation" value={motivation} onChange={(e) => setMotivation(e.target.value)} rows={5} maxLength={1000} required minLength={20} />
        </div>
        {error && <p role="alert" className="font-body text-sm font-bold text-btn-danger">{error}</p>}
        <Y2kButton type="submit" disabled={busy}>{busy ? "SENDING…" : "APPLY"}</Y2kButton>
      </form>
    </Window>
  );
}
