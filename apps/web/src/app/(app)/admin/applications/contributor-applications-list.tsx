"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Check, X } from "lucide-react";
import { Alert, Button, Card, Textarea } from "@/components/neo";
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
    <Card flat className="wrap-anywhere">
      <h2 className="mb-2 text-xl normal-case">{application.applicantName ?? application.applicantEmail}</h2>
      <div className="space-y-3">
        <p className="text-xs font-bold text-(--neo-muted)">
          {application.applicantEmail} · applied {new Date(application.createdAt).toLocaleString()}
        </p>
        <blockquote className="rounded-md border-2 border-(--neo-ink) bg-(--neo-page) p-3 text-sm whitespace-pre-wrap">{application.motivation}</blockquote>
        <Textarea label="Note (required to reject)" value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={1000} />
        {error && <Alert>{error}</Alert>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={busy} onClick={() => void decide("approved")}>
            <Check aria-hidden="true" className="size-3" /> approve
          </Button>
          <Button type="button" variant="danger" disabled={busy} onClick={() => void decide("rejected")}>
            <X aria-hidden="true" className="size-3" /> reject
          </Button>
        </div>
      </div>
    </Card>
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
    body = <output className="block py-8 text-center text-xl text-(--neo-muted)">Loading…</output>;
  } else if (error) {
    body = <Alert>{error}</Alert>;
  } else if (rows.length === 0) {
    body = <p>No contributor applications waiting.</p>;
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

  return (
    <section className="space-y-4">
      <h1 className="text-2xl">contributor applications</h1>
      {body}
    </section>
  );
}
