import type { ContributorDraft } from "@repo/contracts";

import { publicContent, type DraftContent } from "../domain/draft.js";
import type { DraftRecord } from "../domain/ports/draft.repository.js";

/** A draft as the API returns it: no owner (added for reviewers) and never a CTF flag hash. */
export const presentDraft = (draft: DraftRecord): ContributorDraft => {
  const { id: _id, ownerId: _ownerId, status: _status, revision: _revision, submittedRevision: _sr, createdAt: _c, updatedAt: _u, submittedAt: _s, ...content } = draft;
  return {
    ...publicContent(content as DraftContent),
    id: draft.id,
    status: draft.status,
    revision: draft.revision,
    submittedRevision: draft.submittedRevision,
    createdAt: draft.createdAt.toISOString(),
    updatedAt: draft.updatedAt.toISOString(),
    submittedAt: draft.submittedAt?.toISOString() ?? null,
  } as ContributorDraft;
};

export const presentReviewDraft = (draft: DraftRecord) => ({ ...presentDraft(draft), ownerId: draft.ownerId });
