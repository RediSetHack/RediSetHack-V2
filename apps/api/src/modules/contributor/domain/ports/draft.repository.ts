import type { AuthoredLessonBlock, DraftContent, DraftParent } from "../draft.js";
import type { StageProposal, ReviewDecisionInput } from "@repo/contracts";

export type DraftReviewRecord = StageProposal & {
  id: number; draftId: number; revision: number; title: string; lessonContent: AuthoredLessonBlock[];
  decision: ReviewDecisionInput["decision"] | "unpublished"; reviewerId: string | null; reason: string; reviewedAt: Date; publishedStageId: number | null;
  /** The row approval created, in the table for the draft's kind. */
  publishedId: number | null;
};

type DraftMeta = {
  id: number;
  ownerId: string;
  status: "draft" | "submitted" | "revision-needed" | "approved" | "rejected";
  revision: number;
  submittedRevision: number | null;
  createdAt: Date;
  updatedAt: Date;
  submittedAt: Date | null;
};

export type DraftRecord = DraftMeta & DraftContent;

export abstract class DraftRepository {
  abstract list(ownerId: string): Promise<DraftRecord[]>;
  abstract findById(id: number): Promise<DraftRecord | null>;
  /** True when the parent (Region for a zone draft, Zone for a stage, Stage for a quest/ctf) exists and nothing above it is archived. */
  abstract parentIsOpen(parent: DraftParent): Promise<boolean>;
  /** Subset of `ids` that are not existing coding activities. */
  abstract missingActivities(ids: number[]): Promise<number[]>;
  abstract create(ownerId: string, content: DraftContent): Promise<DraftRecord>;
  /** Applies only while still a `draft` at `expectedRevision`; null when that no longer holds. */
  abstract update(id: number, expectedRevision: number, content: DraftContent): Promise<DraftRecord | null>;
  /** Freezes `expectedRevision`; null when the draft is no longer a `draft` at that revision. */
  abstract submit(id: number, expectedRevision: number): Promise<DraftRecord | null>;
  abstract reviewQueue(): Promise<DraftRecord[]>;
  /** Approval publishes the draft into the catalog table for its kind, in the same transaction. */
  abstract review(id: number, reviewerId: string, input: ReviewDecisionInput): Promise<DraftReviewRecord | null>;
  abstract unpublish(id: number, reviewerId: string, reason: string): Promise<DraftReviewRecord | null>;
  abstract reviews(id: number): Promise<DraftReviewRecord[]>;
}
