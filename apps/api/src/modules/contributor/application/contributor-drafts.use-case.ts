import { createHash } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type { BulkApprovalInput, BulkApprovalResults, CreateContributorDraft, ReviewDecisionInput, SubmitContributorDraft, UpdateContributorDraft } from "@repo/contracts";

import {
  ActivityNotFoundError,
  DraftNotFoundError,
  DraftNotOwnedError,
  DraftReviewConflictError,
  DraftRevisionConflictError,
  DraftSubmittedError,
  DraftKindMismatchError,
  ParentNotFoundError,
} from "../domain/errors.js";
import { parentOf, type DraftContent } from "../domain/draft.js";
import { DraftRepository, type DraftRecord, type DraftReviewRecord } from "../domain/ports/draft.repository.js";

/** Same digest the CTF module checks submitted flags against. */
const hashFlag = (flag: string) => createHash("sha256").update(flag.trim()).digest("hex");

/** The stored content for an input, given the fixed parent and (for CTF) the previously saved flag hash. */
function toContent(input: CreateContributorDraft | UpdateContributorDraft, parentId: number, previousFlagHash?: string): DraftContent {
  switch (input.kind) {
    case "stage":
      return { kind: "stage", zoneId: parentId, title: input.title, lessonContent: input.lessonContent, xpReward: input.xpReward, quests: input.quests };
    case "zone":
      return { kind: "zone", regionId: parentId, title: input.title, description: input.description };
    case "quest":
      return { kind: "quest", stageId: parentId, title: input.title, description: input.description, timeLimitSeconds: input.timeLimitSeconds, passingScore: input.passingScore, questions: input.questions };
    case "ctf": {
      const flagHash = input.flag ? hashFlag(input.flag) : previousFlagHash;
      if (!flagHash) throw new Error("A CTF draft needs a flag");
      return { kind: "ctf", stageId: parentId, title: input.title, category: input.category, difficulty: input.difficulty, brief: input.brief, artifactName: input.artifactName, artifact: input.artifact, flagHash };
    }
  }
}

const createParentId = (input: CreateContributorDraft) =>
  input.kind === "stage" ? input.zoneId : input.kind === "zone" ? input.regionId : input.stageId;

@Injectable()
export class ContributorDraftsUseCase {
  constructor(private readonly drafts: DraftRepository) {}

  list(ownerId: string): Promise<DraftRecord[]> {
    return this.drafts.list(ownerId);
  }

  async get(ownerId: string, id: number): Promise<DraftRecord> {
    return this.owned(ownerId, id);
  }

  async create(ownerId: string, input: CreateContributorDraft): Promise<DraftRecord> {
    const content = toContent(input, createParentId(input));
    const parent = parentOf(content);
    if (!(await this.drafts.parentIsOpen(parent))) throw new ParentNotFoundError(parent.kind, parent.id);
    if (content.kind === "stage") await this.assertActivities(content.lessonContent);
    return this.drafts.create(ownerId, content);
  }

  async update(ownerId: string, id: number, input: UpdateContributorDraft): Promise<DraftRecord> {
    const draft = await this.owned(ownerId, id);
    if (draft.status !== "draft" && draft.status !== "revision-needed") throw new DraftSubmittedError();
    if (input.kind !== draft.kind) throw new DraftKindMismatchError();
    const content = toContent(input, parentOf(draft).id, draft.kind === "ctf" ? draft.flagHash : undefined);
    if (content.kind === "stage") await this.assertActivities(content.lessonContent);
    const updated = await this.drafts.update(id, input.revision, content);
    if (!updated) throw await this.whyRejected(id);
    return updated;
  }

  async submit(ownerId: string, id: number, input: SubmitContributorDraft): Promise<DraftRecord> {
    const draft = await this.owned(ownerId, id);
    if (draft.status !== "draft" && draft.status !== "revision-needed") throw new DraftSubmittedError();
    const submitted = await this.drafts.submit(id, input.revision);
    if (!submitted) throw await this.whyRejected(id);
    return submitted;
  }

  reviewQueue(): Promise<DraftRecord[]> { return this.drafts.reviewQueue(); }

  /** A draft as moderators see it, whatever its status. */
  async forReview(id: number): Promise<DraftRecord> {
    const draft = await this.drafts.findById(id);
    if (!draft) throw new DraftNotFoundError(id);
    return draft;
  }

  async bulkApprove(reviewerId: string, { draftIds, reason }: BulkApprovalInput): Promise<BulkApprovalResults> {
    const pending = new Set(draftIds);
    const results: BulkApprovalResults = [];
    // Preserve the queue's submission order and commit each publication before starting the next.
    for (const { id: draftId } of await this.reviewQueue()) {
      if (!pending.delete(draftId)) continue;
      try {
        const { publishedId, publishedStageId } = await this.review(draftId, reviewerId, { decision: "approved", reason });
        if (publishedId === null) throw new DraftReviewConflictError();
        results.push({ draftId, status: "published", publishedId, publishedStageId });
      } catch (error) {
        const message = error instanceof ParentNotFoundError || error instanceof DraftNotFoundError || error instanceof DraftReviewConflictError
          ? error.message : "Publication failed. Please try again.";
        results.push({ draftId, status: "failed", reason: message });
      }
    }
    for (const draftId of pending) {
      results.push({ draftId, status: "failed", reason: "Draft is missing or no longer submitted." });
    }
    return results;
  }

  async review(id: number, reviewerId: string, input: ReviewDecisionInput): Promise<DraftReviewRecord> {
    if (!(await this.drafts.findById(id))) throw new DraftNotFoundError(id);
    const review = await this.drafts.review(id, reviewerId, input);
    if (!review) throw new DraftReviewConflictError();
    return review;
  }

  async unpublish(id: number, reviewerId: string, reason: string): Promise<DraftReviewRecord> {
    if (!(await this.drafts.findById(id))) throw new DraftNotFoundError(id);
    const review = await this.drafts.unpublish(id, reviewerId, reason);
    if (!review) throw new DraftReviewConflictError();
    return review;
  }

  async reviews(ownerId: string, id: number): Promise<DraftReviewRecord[]> {
    await this.owned(ownerId, id);
    return this.drafts.reviews(id);
  }

  async reviewHistory(id: number): Promise<DraftReviewRecord[]> {
    if (!(await this.drafts.findById(id))) throw new DraftNotFoundError(id);
    return this.drafts.reviews(id);
  }

  private async owned(ownerId: string, id: number): Promise<DraftRecord> {
    const draft = await this.drafts.findById(id);
    if (!draft) throw new DraftNotFoundError(id);
    if (draft.ownerId !== ownerId) throw new DraftNotOwnedError();
    return draft;
  }

  /** A conditional write lost: either a concurrent submit froze the draft or a concurrent edit moved the revision. */
  private async whyRejected(id: number): Promise<Error> {
    const current = await this.drafts.findById(id);
    return current?.status === "submitted" ? new DraftSubmittedError() : new DraftRevisionConflictError();
  }

  private async assertActivities(blocks: Extract<DraftContent, { kind: "stage" }>["lessonContent"]): Promise<void> {
    const ids = blocks.flatMap((b) => (b.type === "exercise" && b.activityId !== undefined ? [b.activityId] : []));
    const missing = ids.length > 0 ? await this.drafts.missingActivities([...new Set(ids)]) : [];
    if (missing.length > 0) throw new ActivityNotFoundError(missing);
  }
}
