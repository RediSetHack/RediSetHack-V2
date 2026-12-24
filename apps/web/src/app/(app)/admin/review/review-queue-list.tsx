"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import {
  EmptyState,
  Table,
  Td,
  Th,
  Window,
  Y2kTextarea,
  buttonClasses,
} from "@/components/y2k";
import { API_URL, useCatalog, useToken } from "@/components/admin/use-catalog";
import { useAdminAccess } from "@/components/admin/admin-access";
import type { BulkApprovalResults } from "@repo/contracts";
import {
  ApiError,
  bulkApproveDrafts,
  getReviewQueue,
  type ReviewQueueItem,
} from "@/lib/api-client";
import { kindInfo, parentLabel } from "@/lib/contributor-draft-form";

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

/** The queue table, or its empty state. */
export function ReviewQueueView({
  rows,
  catalog,
  onApprove,
  results = [],
}: Readonly<{
  results?: BulkApprovalResults;
  onApprove: (ids: number[], reason: string) => Promise<boolean>;
  rows: readonly ReviewQueueItem[];
  catalog: Parameters<typeof parentLabel>[1];
}>) {
  const [selection, setSelected] = useState<number[]>([]);
  const currentIds = new Set(rows.map((row) => row.id));
  const selected = selection.filter((id) => currentIds.has(id));
  if (selected.length !== selection.length) setSelected(selected);
  const inFlight = useRef(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <>
      <div aria-live="polite">
        {results.length > 0 && (
          <ul aria-label="Approval results">
            {results.map((result) => (
              <li key={result.draftId}>
                Draft #{result.draftId} —{" "}
                {result.status === "failed"
                  ? `Failed — ${result.reason}`
                  : `Published — ${result.publishedStageId === null ? "Content" : "Stage"} #${result.publishedId}`}
              </li>
            ))}
          </ul>
        )}
      </div>
      {rows.length === 0 ? (
        <EmptyState title="No revisions waiting for review." />
      ) : (
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            if (inFlight.current || !selected.length || !reason.trim()) return;
            inFlight.current = true;
            setBusy(true);
            try {
              if (!(await onApprove(selected, reason.trim()))) return;
              setSelected([]);
              setReason("");
            } finally {
              inFlight.current = false;
              setBusy(false);
            }
          }}
        >
          <fieldset disabled={busy} className="min-w-0 space-y-3">
            <label className="block">
              Shared note
              <Y2kTextarea
                className="block w-full border p-2"
                required
                maxLength={2000}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </label>
            <button
              className={buttonClasses("primary")}
              disabled={!selected.length || !reason.trim()}
              type="submit"
            >
              {busy ? "Approving…" : "Approve selected"} ({selected.length})
            </button>
            <Table>
              <thead>
                <tr>
                  <Th>
                    <input
                      type="checkbox"
                      aria-label="Select all"
                      checked={
                        rows.length > 0 && selected.length === rows.length
                      }
                      onChange={(event) =>
                        setSelected(
                          event.target.checked ? rows.map((row) => row.id) : [],
                        )
                      }
                    />
                  </Th>
                  <Th>Draft</Th>
                  <Th>Kind</Th>
                  <Th>On the map</Th>
                  <Th>Contributor</Th>
                  <Th>Revision</Th>
                  <Th>Submitted</Th>
                  <Th>Actions</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <Td>
                      <input
                        type="checkbox"
                        aria-label={`Select ${row.title}`}
                        checked={selected.includes(row.id)}
                        onChange={() =>
                          setSelected((ids) =>
                            ids.includes(row.id)
                              ? ids.filter((id) => id !== row.id)
                              : [...ids, row.id],
                          )
                        }
                      />
                    </Td>
                    <Td>{row.title}</Td>
                    <Td>{kindInfo(row.kind).label}</Td>
                    <Td>{parentLabel(row, catalog)}</Td>
                    <Td>{row.ownerId}</Td>
                    <Td>{row.submittedRevision ?? row.revision}</Td>
                    <Td>{formatDate(row.submittedAt)}</Td>
                    <Td>
                      <Link
                        href={`/admin/review/${row.id}`}
                        className={buttonClasses("secondary")}
                      >
                        <ClipboardCheck aria-hidden="true" className="size-3" />
                        REVIEW
                      </Link>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </fieldset>
        </form>
      )}
    </>
  );
}

export function ReviewQueueList() {
  const auth = useToken();
  const { token } = auth;
  const catalog = useCatalog(auth, { stages: true });
  const { report } = useAdminAccess();
  const [rows, setRows] = useState<ReviewQueueItem[]>([]);
  const [results, setResults] = useState<BulkApprovalResults>([]);
  const [approvalError, setApprovalError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const queue = await getReviewQueue(API_URL, token);
        if (!cancelled) {
          setRows(queue);
          setLoading(false);
        }
      } catch (cause) {
        // A canceled request must not report: the page that replaced this one
        // owns the shell state now.
        if (cancelled) return;
        // A `403` means the session lost its admin rights: the shell swaps
        // itself for the ACCESS DENIED window.
        if (report(cause)) return;
        setError(
          cause instanceof ApiError
            ? cause.message
            : "Could not load the review queue.",
        );
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token, report]);

  let body: ReactNode;
  if (loading) {
    body = (
      <output className="block py-8 text-center font-pixel-lg text-xl text-muted-foreground">
        Loading…
      </output>
    );
  } else if (error) {
    body = (
      <p
        role="alert"
        className="py-8 text-center font-body text-sm font-bold text-btn-danger"
      >
        {error}
      </p>
    );
  } else {
    body = (
      <ReviewQueueView
        rows={rows}
        catalog={catalog}
        results={results}
        onApprove={async (draftIds, reason) => {
          if (!token) return false;
          setApprovalError(null);
          try {
            const outcomes = await bulkApproveDrafts(API_URL, token, {
              draftIds,
              reason,
            });
            setResults(outcomes);
            const published = new Set(
              outcomes
                .filter((item) => item.status === "published")
                .map((item) => item.draftId),
            );
            setRows((current) =>
              current.filter((row) => !published.has(row.id)),
            );
          } catch (cause) {
            if (!report(cause))
              setApprovalError(
                cause instanceof ApiError
                  ? cause.message
                  : "Could not approve the selected drafts.",
              );
            return false;
          }
          try {
            setRows(await getReviewQueue(API_URL, token));
          } catch (cause) {
            if (!report(cause))
              setApprovalError(
                "Approval completed, but the queue could not refresh.",
              );
          }
          return true;
        }}
      />
    );
  }

  return (
    <Window title="REVIEW_QUEUE.EXE">
      {approvalError && <p role="alert">{approvalError}</p>}
      {body}
    </Window>
  );
}
