import { z } from "zod";
import { DifficultySchema } from "../content/competency.schema.js";
import { QuestAuthoringQuestionsSchema } from "../content/quest-authoring.schema.js";
import { CodeBlockSchema, ExerciseBlockSchema, ImageBlockSchema, TextBlockSchema } from "../progress/lesson.schema.js";

/**
 * Contributors may only author block types the learner renderer knows; the
 * permissive `UnknownBlockSchema` is for reading, not writing. Drafts therefore
 * stay compatible with the Lesson contract they will later be promoted into.
 */
export const AuthoredLessonBlockSchema = z.union([
  TextBlockSchema.extend({ content: z.string().trim().min(1, "Text blocks need content") }),
  CodeBlockSchema.extend({ language: z.string().trim().min(1, "Code blocks need a language") }),
  ImageBlockSchema.extend({ alt: z.string().trim().min(1, "Images need alternative text") }),
  ExerciseBlockSchema.extend({ prompt: z.string().trim().min(1, "Exercises need a prompt") }),
]);


/** What a contributor can propose; each kind publishes into its own catalog table on approval. */
export const ContributorDraftKindSchema = z.enum(["stage", "zone", "quest", "ctf"]);
export type ContributorDraftKind = z.infer<typeof ContributorDraftKindSchema>;

const title = z.string().trim().min(1, "Title is required").max(120, "Title is at most 120 characters");
const optionalText = (max: number) => z.string().trim().max(max).default("");
const required = (label: string, max: number) => z.string().trim().min(1, `${label} is required`).max(max, `${label} is at most ${max} characters`);

export const StageProposalSchema = z.object({
  xpReward: z.number().int().min(0).max(100).default(0),
  quests: z.array(z.strictObject({
    title: z.string().trim().min(1, "Title is required"),
    description: z.string().default(""),
    timeLimitSeconds: z.number().int().positive().default(60),
    passingScore: z.number().int().min(0).max(100).default(70),
    xpReward: z.number().int().min(0).max(200).default(0),
    questions: QuestAuthoringQuestionsSchema,
  })).default([]),
});
export type StageProposal = z.infer<typeof StageProposalSchema>;

/** Kind-specific fields a contributor edits; the parent (zone/region/stage) is fixed at creation. */
const StageBody = StageProposalSchema.extend({ kind: z.literal("stage"), title, lessonContent: z.array(AuthoredLessonBlockSchema).max(100, "A Lesson has at most 100 blocks") });
const ZoneBody = z.object({ kind: z.literal("zone"), title, description: optionalText(2000) });
const QuestBody = z.object({
  kind: z.literal("quest"),
  title,
  description: optionalText(2000),
  timeLimitSeconds: z.number().int().min(10, "At least 10 seconds").max(3600, "At most an hour"),
  passingScore: z.number().int().min(0).max(100),
  questions: QuestAuthoringQuestionsSchema,
});
const CtfFields = {
  kind: z.literal("ctf"),
  title,
  category: required("Category", 40),
  difficulty: DifficultySchema,
  brief: required("Brief", 4000),
  artifactName: required("Artifact name", 120),
  artifact: required("Artifact", 100_000),
};
/** The flag is only ever written; it is hashed on save and never returned. */
const flag = required("Flag", 200);
const CtfCreateBody = z.object({ ...CtfFields, flag });
const CtfUpdateBody = z.object({ ...CtfFields, flag: flag.optional() });

/** Older clients send stage lessons without a `kind`. */
const defaultKind = (body: unknown) => (body && typeof body === "object" && !("kind" in body) ? { ...body, kind: "stage" } : body);

const positiveId = z.number().int().positive();

/** `POST /v1/api/contributor/drafts`: a proposal under an existing parent (Region for a Zone, Zone for a Stage, Stage for a Quest or CTF). */
export const CreateContributorDraftSchema = z.preprocess(
  defaultKind,
  z.discriminatedUnion("kind", [
    StageBody.extend({ zoneId: positiveId }),
    ZoneBody.extend({ regionId: positiveId }),
    QuestBody.extend({ stageId: positiveId }),
    CtfCreateBody.extend({ stageId: positiveId }),
  ]),
);
export type CreateContributorDraft = z.infer<typeof CreateContributorDraftSchema>;

/** `PUT /v1/api/contributor/drafts/:id`: `revision` is the revision the edit was made against. A CTF edit without `flag` keeps the saved one. */
export const UpdateContributorDraftSchema = z.preprocess(
  defaultKind,
  z.discriminatedUnion("kind", [
    StageBody.extend({ revision: positiveId }),
    ZoneBody.extend({ revision: positiveId }),
    QuestBody.extend({ revision: positiveId }),
    CtfUpdateBody.extend({ revision: positiveId }),
  ]),
);
export type UpdateContributorDraft = z.infer<typeof UpdateContributorDraftSchema>;

/** `POST /v1/api/contributor/drafts/:id/submit`: submits exactly this revision for review. */
export const SubmitContributorDraftSchema = z.object({ revision: positiveId });
export type SubmitContributorDraft = z.infer<typeof SubmitContributorDraftSchema>;

export const ContributorDraftStatusSchema = z.enum(["draft", "submitted", "revision-needed", "approved", "rejected"]);

const DraftMeta = {
  id: positiveId,
  status: ContributorDraftStatusSchema,
  revision: positiveId,
  /** The revision handed to review; set once and never changes. */
  submittedRevision: positiveId.nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  submittedAt: z.string().nullable(),
};

/** A draft as its owner (and reviewers) see it. CTF drafts never expose their flag. */
export const ContributorDraftSchema = z.discriminatedUnion("kind", [
  StageBody.extend({ ...DraftMeta, zoneId: positiveId }),
  ZoneBody.extend({ ...DraftMeta, regionId: positiveId }),
  QuestBody.extend({ ...DraftMeta, stageId: positiveId }),
  z.object({ ...CtfFields, ...DraftMeta, stageId: positiveId }),
]);
export type ContributorDraft = z.infer<typeof ContributorDraftSchema>;

export const ContributorDraftListResponseSchema = z.array(ContributorDraftSchema);
export type ContributorDraftListResponse = z.infer<typeof ContributorDraftListResponseSchema>;

export const ReviewDecisionSchema = z.enum(["approved", "rejected", "revision-needed"]);
export const ReviewDecisionInputSchema = z.object({ decision: ReviewDecisionSchema, reason: z.string().trim().min(1).max(2000) });
export type ReviewDecisionInput = z.infer<typeof ReviewDecisionInputSchema>;

export const ContributorReviewSchema = ContributorDraftSchema.and(z.object({ ownerId: z.string() }));
export const ContributorReviewQueueSchema = z.array(ContributorReviewSchema);
export type ContributorReview = z.infer<typeof ContributorReviewSchema>;

export const ContributorDraftReviewSchema = StageProposalSchema.extend({
  id: z.number().int().positive(),
  draftId: z.number().int().positive(),
  revision: z.number().int().positive(),
  title: z.string(),
  lessonContent: z.array(AuthoredLessonBlockSchema),
  decision: z.enum(["approved", "rejected", "revision-needed", "unpublished"]),
  /** The reviewed revision's non-lesson fields (zone description, quest questions, CTF brief…); never a CTF flag. */
  details: z.record(z.string(), z.unknown()),
  /** What approval created: a Stage, Zone, Quest or CTF challenge depending on the draft's kind. */
  publishedId: z.number().int().positive().nullable(),
  reviewerId: z.string().nullable(),
  reason: z.string(),
  reviewedAt: z.string(),
  publishedStageId: z.number().int().positive().nullable(),
});
export type ContributorDraftReview = z.infer<typeof ContributorDraftReviewSchema>;
export const ContributorDraftReviewListSchema = z.array(ContributorDraftReviewSchema);
export const UnpublishInputSchema = z.object({ reason: z.string().trim().min(1).max(2000) });

export const BulkApprovalInputSchema = z.object({
  draftIds: z.array(z.number().int().positive()).min(1),
  reason: ReviewDecisionInputSchema.shape.reason,
});
export type BulkApprovalInput = z.infer<typeof BulkApprovalInputSchema>;

const publishedId = z.number().int().positive();
export const BulkApprovalResultsSchema = z.array(z.discriminatedUnion("status", [
  z.object({ draftId: publishedId, status: z.literal("published"), publishedId, publishedStageId: publishedId.nullable() }),
  z.object({ draftId: publishedId, status: z.literal("failed"), reason: z.string() }),
]));
export type BulkApprovalResults = z.infer<typeof BulkApprovalResultsSchema>;
