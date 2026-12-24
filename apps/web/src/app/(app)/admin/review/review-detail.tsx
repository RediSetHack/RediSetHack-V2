"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, Dialog, Textarea } from "@/components/neo";
import { useAdminToast } from "@/components/admin/admin-toast";
import { EditLoadState } from "@/components/admin/form-controls";
import { API_URL, useToken } from "@/components/admin/use-catalog";
import { useAdminAccess } from "@/components/admin/admin-access";
import {
  ApiError,
  getReviewDraft,
  getReviewHistory,
  reviewRevision,
  unpublishRevision,
  type ReviewDecisionInput,
  type ReviewDecisionRecord,
  type ReviewQueueItem,
} from "@/lib/api-client";
import { ReviewDraft, kindLabel } from "./review-draft";

/** What the page shows: a queued revision, or the latest one from history once it has left the queue. */
type Subject = ReviewQueueItem;

/** A Lesson is live when its latest history entry is an approval that created a Stage. */
export function isPublished(history: readonly ReviewDecisionRecord[]): boolean {
  const latest = history.at(-1);
  return latest?.decision === "approved" && latest.publishedId !== null;
}

/** The route id as a draft id, or `null` when it isn't a positive integer. */
export function parseDraftId(id: string): number | null {
  const value = Number(id);
  return Number.isInteger(value) && value > 0 ? value : null;
}

/** A decision with its trimmed note, or `null` while the required note is blank. */
export function buildDecision(decision: ReviewDecisionInput["decision"], note: string): ReviewDecisionInput | null {
  const reason = note.trim();
  return reason.length === 0 ? null : { decision, reason };
}

type DecisionFormProps = Readonly<{
  busy: boolean;
  onDecide: (input: ReviewDecisionInput) => void;
  onNoteMissing: () => void;
}>;

/** Approve / request revision / reject, each needing a reviewer note. */
export function ReviewDecisionForm({ busy, onDecide, onNoteMissing }: DecisionFormProps) {
  const [reason, setReason] = useState("");
  const decide = (decision: ReviewDecisionInput["decision"]) => {
    const input = buildDecision(decision, reason);
    if (input) onDecide(input);
    else onNoteMissing();
  };
  return (
    <div className="flex flex-col gap-3">
      <Textarea
        label="Reviewer note (required)"
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        rows={3}
      />

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" disabled={busy} onClick={() => decide("approved")}>
          approve &amp; publish
        </Button>
        <Button variant="ghost" disabled={busy} onClick={() => decide("revision-needed")}>
          request revision
        </Button>
        <Button variant="danger" disabled={busy} onClick={() => decide("rejected")}>
          reject
        </Button>
      </div>
    </div>
  );
}

/** Past decisions on the draft, oldest first. */
export function ReviewHistory({ history }: Readonly<{ history: readonly ReviewDecisionRecord[] }>) {
  if (history.length === 0) return <p className="text-sm text-(--neo-muted)">No decisions yet.</p>;
  return (
    <ol className="flex flex-col gap-2">
      {history.map((entry) => (
        <li
          key={entry.id}
          className="rounded-(--neo-radius-md) border-2 border-(--neo-ink) bg-(--neo-surface) p-2 text-sm"
        >
          <span className="font-bold">{entry.decision}</span> · revision {entry.revision} ·{" "}
          {new Date(entry.reviewedAt).toLocaleString()}
          <p className="whitespace-pre-wrap">{entry.reason}</p>
        </li>
      ))}
    </ol>
  );
}

export function ReviewDetail({ id }: Readonly<{ id: string }>) {
  const { token } = useToken();
  const toast = useAdminToast();
  const router = useRouter();
  const { report } = useAdminAccess();
  const [subject, setSubject] = useState<Subject | null>(null);
  const [history, setHistory] = useState<ReviewDecisionRecord[]>([]);
  const [status, setStatus] = useState<"loading" | "not-found" | "error" | "ready">("loading");
  const [busy, setBusy] = useState(false);
  // State lags a render behind, so two clicks in one tick would both pass `busy`.
  const inFlight = useRef(false);
  const [unpublishOpen, setUnpublishOpen] = useState(false);
  const [unpublishReason, setUnpublishReason] = useState("");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    void (async () => {
      try {
        const draftId = parseDraftId(id);
        if (draftId === null) {
          setStatus("not-found");
          return;
        }
        const notFound = (cause: unknown) => {
          if (cause instanceof ApiError && cause.status === 404) return null;
          throw cause;
        };
        const [draft, records] = await Promise.all([
          getReviewDraft(API_URL, token, draftId).catch(notFound),
          getReviewHistory(API_URL, token, draftId).catch(notFound),
        ]);
        if (cancelled) return;
        if (draft) {
          setSubject({ ...draft, revision: draft.submittedRevision ?? draft.revision });
        } else {
          setStatus("not-found");
          return;
        }
        setHistory([...(records ?? [])].sort((a, b) => a.id - b.id));
        setStatus("ready");
      } catch (cause) {
        // A canceled request must not report: the page that replaced this one
        // owns the shell state now.
        if (cancelled) return;
        // A `403` means the session lost its admin rights: the shell swaps
        // itself for the access denied screen.
        if (report(cause)) return;
        setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, id, report]);

  const decide = async (input: ReviewDecisionInput) => {
    if (!token || !subject || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await reviewRevision(API_URL, token, subject.id, input);
      toast(`Decision recorded: ${input.decision}.`);
      router.push("/admin/review");
    } catch (cause) {
      if (report(cause)) return;
      toast(cause instanceof ApiError ? cause.message : "Could not record the decision.", "error");
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const unpublish = async () => {
    if (!token || !subject || inFlight.current) return;
    if (unpublishReason.trim().length === 0) {
      toast("A reason is required to unpublish.", "error");
      return;
    }
    inFlight.current = true;
    setBusy(true);
    try {
      await unpublishRevision(API_URL, token, subject.id, unpublishReason.trim());
      toast(`${kindLabel(subject)} unpublished.`);
      router.push("/admin/review");
    } catch (cause) {
      if (report(cause)) return;
      toast(cause instanceof ApiError ? cause.message : "Could not unpublish.", "error");
    } finally {
      inFlight.current = false;
      setBusy(false);
      setUnpublishOpen(false);
    }
  };

  if (status === "loading") return <EditLoadState loading resource="Submission" />;
  if (status === "not-found") return <EditLoadState notFound resource="Submission" />;
  if (status === "error") return <EditLoadState error resource="Submission" />;
  if (!subject) return null;

  const published = isPublished(history);
  const awaitingReview = subject.status === "submitted";

  return (
    <div className="flex flex-col gap-4">
      <Card className="space-y-4 wrap-anywhere">
        <h1 className="text-2xl font-extrabold">review draft</h1>
        <p className="text-lg font-bold">{subject.title}</p>
        <div className="flex flex-col gap-3">
          <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
            {[
              ["Kind", kindLabel(subject)],
              ["Contributor", subject.ownerId],
              ["Revision", subject.revision],
              ["Status", subject.status],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm font-semibold tracking-wide text-(--neo-muted)">{label}</dt>
                <dd className="font-bold">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="border-t-2 border-(--neo-ink) pt-3">
            <ReviewDraft draft={subject} />
          </div>
        </div>
      </Card>

      <Card className="space-y-3 wrap-anywhere">
        <h2 className="text-xl font-extrabold">review history</h2>
        <ReviewHistory history={history} />
      </Card>

      {awaitingReview ? (
        <Card className="space-y-3 wrap-anywhere">
          <h2 className="text-xl font-extrabold">decision</h2>
          <ReviewDecisionForm
            busy={busy}
            onDecide={(input) => void decide(input)}
            onNoteMissing={() => toast("A note is required for every decision.", "error")}
          />
        </Card>
      ) : null}

      {published ? (
        <Card className="space-y-3 wrap-anywhere">
          <h2 className="text-xl font-extrabold">published content</h2>
          <Button variant="danger" disabled={busy} onClick={() => setUnpublishOpen(true)}>
            unpublish
          </Button>
        </Card>
      ) : null}

      <Dialog
        open={unpublishOpen}
        onOpenChange={setUnpublishOpen}
        title="unpublish"
        actions={
          <>
            <Button variant="ghost" onClick={() => setUnpublishOpen(false)}>
              cancel
            </Button>
            <Button variant="danger" disabled={busy} onClick={() => void unpublish()}>
              unpublish
            </Button>
          </>
        }
      >
        <div className="flex w-full flex-col gap-2">
          <p>The published Lesson is hidden from learners. A reason is required.</p>
          <Textarea
            label="Reason"
            value={unpublishReason}
            onChange={(event) => setUnpublishReason(event.target.value)}
            rows={3}
          />
        </div>
      </Dialog>
    </div>
  );
}
