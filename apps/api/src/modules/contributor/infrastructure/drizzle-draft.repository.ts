import { Inject, Injectable } from "@nestjs/common";
import { and, asc, desc, eq, inArray, isNull, isNotNull, sql } from "drizzle-orm";
import { type Database, codingActivities, contributorDraftReviews, contributorDrafts, ctfChallenges, questOptions, questQuestions, quests, regions, stages, zones } from "@repo/db";

import { ParentNotFoundError } from "../domain/errors.js";
import { DB } from "../../../database/database.module.js";
import { parentOf, publicContent, type DraftContent, type DraftParent } from "../domain/draft.js";
import { DraftRepository, type DraftRecord, type DraftReviewRecord } from "../domain/ports/draft.repository.js";
import type { ReviewDecisionInput } from "@repo/contracts";

type DraftRow = typeof contributorDrafts.$inferSelect;
type Tx = Parameters<Parameters<Database["transaction"]>[0]>[0];

/** Kind-specific fields that are not columns go to `details`. */
function toColumns(content: DraftContent) {
  const { kind, title } = content;
  const base = { kind, title, regionId: null as number | null, zoneId: null as number | null, stageId: null as number | null, lessonContent: [] as unknown, details: {} as Record<string, unknown> };
  switch (content.kind) {
    case "stage":
      return { ...base, ...content };
    case "zone":
      return { ...base, regionId: content.regionId, details: { description: content.description } };
    case "quest": {
      const { kind: _k, title: _t, stageId, ...details } = content;
      return { ...base, stageId, details };
    }
    case "ctf": {
      const { kind: _k, title: _t, stageId, ...details } = content;
      return { ...base, stageId, details };
    }
  }
}

function toContent(row: DraftRow): DraftContent {
  const d = row.details;
  switch (row.kind) {
    case "zone":
      return { kind: "zone", regionId: row.regionId!, title: row.title, description: String(d.description ?? "") };
    case "quest":
      return { kind: "quest", stageId: row.stageId!, title: row.title, ...(d as Omit<Extract<DraftContent, { kind: "quest" }>, "kind" | "stageId" | "title">) };
    case "ctf":
      return { kind: "ctf", stageId: row.stageId!, title: row.title, ...(d as Omit<Extract<DraftContent, { kind: "ctf" }>, "kind" | "stageId" | "title">) };
    default:
      return { kind: "stage", zoneId: row.zoneId!, title: row.title, xpReward: row.xpReward, quests: row.quests as DraftReviewRecord["quests"], lessonContent: row.lessonContent as Extract<DraftContent, { kind: "stage" }>["lessonContent"] };
  }
}

const toRecord = (row: DraftRow): DraftRecord => ({
  id: row.id,
  ownerId: row.ownerId,
  status: row.status as DraftRecord["status"],
  revision: row.revision,
  submittedRevision: row.submittedRevision,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
  submittedAt: row.submittedAt,
  ...toContent(row),
});

const slug = (title: string, draftId: number, fallback: string) =>
  `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || fallback}-${draftId}`;

const nextSortOrder = (rows: { sortOrder: number }[]) => Math.max(-1, ...rows.map((row) => row.sortOrder)) + 1;

type ProposedQuest = Extract<DraftContent, { kind: "stage" }>["quests"][number];

async function publishQuest(tx: Tx, stageId: number, content: ProposedQuest): Promise<number> {
  const [quest] = await tx.insert(quests).values({
    stageId, title: content.title, description: content.description || null,
    timeLimitSeconds: content.timeLimitSeconds, passingScore: content.passingScore, xpReward: content.xpReward, initialAssessment: false,
  }).returning({ id: quests.id });
  for (const [index, question] of content.questions.entries()) {
    const [row] = await tx.insert(questQuestions).values({
      questId: quest!.id, prompt: question.prompt, sortOrder: index, authoringId: question.id,
      competencyIds: question.competencyIds ?? [], difficulty: question.difficulty ?? null,
    }).returning({ id: questQuestions.id });
    await tx.insert(questOptions).values(question.options.map((option, optionIndex) => ({
      questionId: row!.id, text: option.text, isCorrect: option.id === question.correctOptionId, sortOrder: optionIndex, authoringId: option.id,
    })));
  }
  return quest!.id;
}

// Publication locks ancestors against archival and serializes Zone and Stage sort order allocation.
async function parentIsOpen(db: Database | Tx, parent: DraftParent, publishing = false): Promise<boolean> {
  if (parent.kind === "zone") {
    const query = db.select({ id: regions.id }).from(regions).where(and(eq(regions.id, parent.id), isNull(regions.archivedAt)));
    const [row] = await (publishing ? query.for("update") : query);
    return Boolean(row);
  }
  if (parent.kind === "stage") {
    const query = db
      .select({ id: zones.id })
      .from(zones)
      .innerJoin(regions, eq(regions.id, zones.regionId))
      .where(and(eq(zones.id, parent.id), isNull(zones.archivedAt), isNull(regions.archivedAt)));
    const [row] = await (publishing ? query.for("update") : query);
    return Boolean(row);
  }
  const query = db
    .select({ id: stages.id })
    .from(stages)
    .innerJoin(zones, eq(zones.id, stages.zoneId))
    .innerJoin(regions, eq(regions.id, zones.regionId))
    .where(and(eq(stages.id, parent.id), isNull(stages.archivedAt), isNull(zones.archivedAt), isNull(regions.archivedAt)));
  const [row] = await (publishing ? query.for("share") : query);
  return Boolean(row);
}

async function publish(tx: Tx, draftId: number, content: DraftContent): Promise<number> {
  const parent = parentOf(content);
  if (!(await parentIsOpen(tx, parent, true))) throw new ParentNotFoundError(parent.kind, parent.id);
  switch (content.kind) {
    case "stage": {
      const existing = await tx.select({ sortOrder: stages.sortOrder }).from(stages).where(eq(stages.zoneId, content.zoneId));
      const [stage] = await tx.insert(stages).values({
        zoneId: content.zoneId, title: content.title, slug: slug(content.title, draftId, "lesson"),
        lessonContent: content.lessonContent, xpReward: content.xpReward, sortOrder: nextSortOrder(existing),
      }).returning({ id: stages.id });
      for (const quest of content.quests) {
        await publishQuest(tx, stage!.id, quest);
      }
      return stage!.id;
    }
    case "zone": {
      const existing = await tx.select({ sortOrder: zones.sortOrder }).from(zones).where(eq(zones.regionId, content.regionId));
      const [zone] = await tx.insert(zones).values({
        regionId: content.regionId, name: content.title, slug: slug(content.title, draftId, "zone"),
        description: content.description || null, sortOrder: nextSortOrder(existing),
      }).returning({ id: zones.id });
      return zone!.id;
    }
    case "quest":
      return publishQuest(tx, content.stageId, { ...content, xpReward: 0 });
    case "ctf": {
      const [challenge] = await tx.insert(ctfChallenges).values({
        stageId: content.stageId, authoringId: `contributor-draft-${draftId}`, title: content.title, category: content.category,
        difficulty: content.difficulty, brief: content.brief, artifactName: content.artifactName, artifact: content.artifact,
        flagHash: content.flagHash, xpReward: 0,
      }).returning({ id: ctfChallenges.id });
      return challenge!.id;
    }
  }
}

/** Hides what an approved draft published, keeping learner history intact. */
async function archive(tx: Tx, kind: string, id: number): Promise<boolean> {
  const at = new Date();
  const table = kind === "zone" ? zones : kind === "quest" ? quests : kind === "ctf" ? ctfChallenges : stages;
  const rows = await tx.update(table).set({ archivedAt: at }).where(and(eq(table.id, id), isNull(table.archivedAt))).returning({ id: table.id });
  if (rows.length && kind === "stage") {
    await tx.update(quests).set({ archivedAt: at }).where(and(eq(quests.stageId, id), isNull(quests.archivedAt)));
  }
  return rows.length > 0;
}

/** The snapshot of a revision kept in review history: everything but the lesson (stage) and the flag hash (ctf). */
function snapshotDetails(content: DraftContent): Record<string, unknown> {
  const { kind: _k, title: _t, ...rest } = publicContent(content) as Record<string, unknown>;
  delete rest.lessonContent;
  delete rest.quests;
  delete rest.xpReward;
  return rest;
}

const toReview = (row: typeof contributorDraftReviews.$inferSelect): DraftReviewRecord => ({
  ...row,
  quests: row.quests as DraftReviewRecord["quests"],
  lessonContent: row.lessonContent as DraftReviewRecord["lessonContent"],
  decision: row.decision as DraftReviewRecord["decision"],
});

@Injectable()
export class DrizzleDraftRepository implements DraftRepository {
  constructor(@Inject(DB) private readonly database: Database) {}

  async list(ownerId: string): Promise<DraftRecord[]> {
    const rows = await this.database.select().from(contributorDrafts).where(eq(contributorDrafts.ownerId, ownerId)).orderBy(contributorDrafts.id);
    return rows.map(toRecord);
  }

  async findById(id: number): Promise<DraftRecord | null> {
    const [row] = await this.database.select().from(contributorDrafts).where(eq(contributorDrafts.id, id));
    return row ? toRecord(row) : null;
  }

  parentIsOpen(parent: DraftParent): Promise<boolean> {
    return parentIsOpen(this.database, parent);
  }

  async missingActivities(ids: number[]): Promise<number[]> {
    const rows = await this.database.select({ id: codingActivities.id }).from(codingActivities).where(and(inArray(codingActivities.id, ids), isNull(codingActivities.archivedAt)));
    const found = new Set(rows.map((r) => r.id));
    return ids.filter((id) => !found.has(id));
  }

  async create(ownerId: string, content: DraftContent): Promise<DraftRecord> {
    const [row] = await this.database.insert(contributorDrafts).values({ ownerId, ...toColumns(content) }).returning();
    return toRecord(row!);
  }

  async update(id: number, expectedRevision: number, content: DraftContent): Promise<DraftRecord | null> {
    const { kind: _kind, regionId: _r, zoneId: _z, stageId: _s, ...data } = toColumns(content);
    const [row] = await this.database
      .update(contributorDrafts)
      .set({ ...data, status: "draft", submittedRevision: null, submittedAt: null, revision: sql`${contributorDrafts.revision} + 1`, updatedAt: new Date() })
      .where(and(eq(contributorDrafts.id, id), inArray(contributorDrafts.status, ["draft", "revision-needed"]), eq(contributorDrafts.revision, expectedRevision)))
      .returning();
    return row ? toRecord(row) : null;
  }

  async submit(id: number, expectedRevision: number): Promise<DraftRecord | null> {
    const now = new Date();
    const [row] = await this.database
      .update(contributorDrafts)
      .set({ status: "submitted", submittedRevision: expectedRevision, submittedAt: now, updatedAt: now })
      .where(and(eq(contributorDrafts.id, id), inArray(contributorDrafts.status, ["draft", "revision-needed"]), eq(contributorDrafts.revision, expectedRevision)))
      .returning();
    return row ? toRecord(row) : null;
  }

  async reviewQueue(): Promise<DraftRecord[]> {
    const rows = await this.database.select().from(contributorDrafts).where(eq(contributorDrafts.status, "submitted")).orderBy(asc(contributorDrafts.submittedAt), contributorDrafts.id);
    return rows.map(toRecord);
  }

  async review(id: number, reviewerId: string, input: ReviewDecisionInput): Promise<DraftReviewRecord | null> {
    return this.database.transaction(async (tx) => {
      const [draft] = await tx.select().from(contributorDrafts).where(and(eq(contributorDrafts.id, id), eq(contributorDrafts.status, "submitted")));
      if (!draft) return null;
      const content = toContent(draft);
      const publishedId = input.decision === "approved" ? await publish(tx, draft.id, content) : null;
      const [changed] = await tx.update(contributorDrafts).set({
        status: input.decision,
        ...(input.decision === "revision-needed" ? { submittedRevision: null, submittedAt: null } : {}),
        updatedAt: new Date(),
      }).where(and(eq(contributorDrafts.id, id), eq(contributorDrafts.status, "submitted"))).returning();
      if (!changed) throw new Error("Draft review lost its conditional update");
      const [review] = await tx.insert(contributorDraftReviews).values({
        draftId: draft.id,
        revision: draft.submittedRevision!,
        title: draft.title,
        lessonContent: draft.lessonContent,
        xpReward: draft.xpReward, quests: draft.quests,
        details: snapshotDetails(content),
        decision: input.decision,
        reviewerId,
        reason: input.reason,
        publishedId,
        publishedStageId: content.kind === "stage" ? publishedId : null,
      }).returning();
      return toReview(review!);
    });
  }

  async unpublish(id: number, reviewerId: string, reason: string): Promise<DraftReviewRecord | null> {
    return this.database.transaction(async (tx) => {
      const [draft] = await tx.select({ kind: contributorDrafts.kind }).from(contributorDrafts).where(eq(contributorDrafts.id, id));
      const [approved] = await tx.select().from(contributorDraftReviews)
        .where(and(eq(contributorDraftReviews.draftId, id), eq(contributorDraftReviews.decision, "approved"), isNotNull(contributorDraftReviews.publishedId)))
        .orderBy(desc(contributorDraftReviews.reviewedAt), desc(contributorDraftReviews.id)).limit(1);
      if (!draft || !approved?.publishedId) return null;
      if (!(await archive(tx, draft.kind, approved.publishedId))) return null;
      const [review] = await tx.insert(contributorDraftReviews).values({
        draftId: id, revision: approved.revision, title: approved.title, lessonContent: approved.lessonContent,
        xpReward: approved.xpReward, quests: approved.quests, details: approved.details,
        decision: "unpublished", reviewerId, reason, publishedId: approved.publishedId, publishedStageId: approved.publishedStageId,
      }).returning();
      return toReview(review!);
    });
  }

  async reviews(id: number): Promise<DraftReviewRecord[]> {
    return (await this.database.select().from(contributorDraftReviews).where(eq(contributorDraftReviews.draftId, id)).orderBy(asc(contributorDraftReviews.reviewedAt), asc(contributorDraftReviews.id))).map(toReview);
  }
}
