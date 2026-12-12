"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import { EmptyState, FieldLabel, Window, Y2kButton, Y2kTextarea } from "@/components/y2k";
import { API_URL, useToken } from "@/components/admin/use-catalog";
import { useAdminAccess } from "@/components/admin/admin-access";
import {
  ApiError,
  decideContributorApplication,
  getContributorApplications,
  type ContributorApplicationDecision,
  type ContributorApplicationReview,
} from "@/lib/api-client";

type Decide = (id: number, input: ContributorApplicationDecision) => Promise<void>;

/** One pending application with approve / reject (note required) controls. */
export function ApplicationCard({ application, onDecide }: Readonly<{ application: ContributorApplicationReview; onDecide: Decide }>) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const noteId = `application-note-${application.id}`;

  const decide = async (decision: ContributorApplicationDecision["decision"]) => {
    if (decision === "rejected" && !note.trim()) {
      setError("Add a note so the learner knows why.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onDecide(application.id, { decision, note: note.trim() });
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not save the decision.");
      setBusy(false);
    }
  };

  return (
    <Window title={application.applicantName ?? application.applicantEmail}>
      <div className="space-y-3">
        <p className="font-body text-xs font-bold text-muted-foreground">
          {application.applicantEmail} · applied {new Date(application.createdAt).toLocaleString()}
        </p>
        <blockquote className="border-2 border-border bg-window-body p-3 font-body text-sm whitespace-pre-wrap">{application.motivation}</blockquote>
        <div>
          <FieldLabel htmlFor={noteId}>Note (required to reject)</FieldLabel>
          <Y2kTextarea id={noteId} value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={1000} />
        </div>
        {error && <p role="alert" className="font-body text-sm font-bold text-btn-danger">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Y2kButton type="button" disabled={busy} onClick={() => void decide("approved")}>
            <Check aria-hidden="true" className="size-3" /> APPROVE
          </Y2kButton>
          <Y2kButton type="button" variant="secondary" disabled={busy} onClick={() => void decide("rejected")}>
            <X aria-hidden="true" className="size-3" /> REJECT
          </Y2kButton>
        </div>
      </div>
    </Window>
  );
}

export function ContributorApplicationsList() {
  const { token } = useToken();
  const { report } = useAdminAccess();
  const [rows, setRows] = useState<ContributorApplicationReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const pending = await getContributorApplications(API_URL, token);
        if (!cancelled) {
          setRows(pending);
          setLoading(false);
        }
      } catch (cause) {
        if (cancelled) return;
        if (report(cause)) return;
        setError(cause instanceof ApiError ? cause.message : "Could not load contributor applications.");
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, report]);

  const decide: Decide = async (id, input) => {
    try {
      await decideContributorApplication(API_URL, token ?? "", id, input);
    } catch (cause) {
      // Already decided elsewhere: drop it from the list rather than erroring.
      if (!(cause instanceof ApiError && cause.status === 409)) {
        if (report(cause)) return;
        throw cause;
      }
    }
    setRows((all) => all.filter((row) => row.id !== id));
  };

  let body: ReactNode;
  if (loading) {
    body = <output className="block py-8 text-center font-pixel-lg text-xl text-muted-foreground">Loading…</output>;
  } else if (error) {
    body = <p role="alert" className="py-8 text-center font-body text-sm font-bold text-btn-danger">{error}</p>;
  } else if (rows.length === 0) {
    body = <EmptyState title="No contributor applications waiting." />;
  } else {
    body = (
      <ul className="space-y-4">
        {rows.map((row) => (
          <li key={row.id}>
            <ApplicationCard application={row} onDecide={decide} />
          </li>
        ))}
      </ul>
    );
  }

  return <Window title="CONTRIBUTOR_APPLICATIONS.EXE">{body}</Window>;
}
