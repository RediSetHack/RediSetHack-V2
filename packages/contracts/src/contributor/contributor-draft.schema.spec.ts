import { describe, expect, it } from "vitest";
import { BulkApprovalInputSchema, CreateContributorDraftSchema, UpdateContributorDraftSchema, ContributorDraftStatusSchema, ReviewDecisionInputSchema } from "./contributor-draft.schema.js";

describe("contributor moderation contracts", () => {
  it("accepts review decisions with a reason and rejects blank reasons", () => {
    expect(ReviewDecisionInputSchema.parse({ decision: "approved", reason: "Ready for learners." })).toEqual({ decision: "approved", reason: "Ready for learners." });
    expect(ReviewDecisionInputSchema.safeParse({ decision: "approved", reason: "  " }).success).toBe(false);
    expect(ReviewDecisionInputSchema.safeParse({ decision: "published", reason: "Ready." }).success).toBe(false);
  });

  it("describes the full contributor draft lifecycle", () => {
    expect(ContributorDraftStatusSchema.options).toEqual(["draft", "submitted", "revision-needed", "approved", "rejected"]);
  });
});

describe("draft kinds", () => {
  it("treats a body without kind as a stage lesson", async () => {
    expect(CreateContributorDraftSchema.parse({ zoneId: 1, title: "Loops", lessonContent: [] })).toMatchObject({ kind: "stage", zoneId: 1 });
  });

  it("validates each kind against its own parent and fields", async () => {
    expect(CreateContributorDraftSchema.safeParse({ kind: "zone", regionId: 2, title: "Recursion" }).success).toBe(true);
    expect(CreateContributorDraftSchema.safeParse({ kind: "zone", zoneId: 2, title: "Recursion" }).success).toBe(false);
    const quest = { kind: "quest", stageId: 3, title: "Quiz", timeLimitSeconds: 60, passingScore: 70, questions: [{ id: "q1", prompt: "2+2?", options: [{ id: "a", text: "4" }, { id: "b", text: "5" }], correctOptionId: "a" }] };
    expect(CreateContributorDraftSchema.safeParse(quest).success).toBe(true);
    expect(CreateContributorDraftSchema.safeParse({ ...quest, questions: [] }).success).toBe(false);
    const ctf = { kind: "ctf", stageId: 3, title: "Hidden", category: "web", difficulty: "beginner", brief: "Find it.", artifactName: "page.html", artifact: "<!-- flag -->" };
    expect(CreateContributorDraftSchema.safeParse(ctf).success).toBe(false);
    expect(CreateContributorDraftSchema.safeParse({ ...ctf, flag: "FLAG{x}" }).success).toBe(true);
    expect(UpdateContributorDraftSchema.safeParse({ ...ctf, stageId: undefined, revision: 1 }).success).toBe(true);
  });
});

describe("Stage proposals", () => {
  const stage = { zoneId: 1, title: "Loops", lessonContent: [] };
  const question = { id: "q", prompt: "Repeat?", options: [{ id: "a", text: "for" }, { id: "b", text: "if" }], correctOptionId: "a" };
  const quest = { title: "Quiz", timeLimitSeconds: 5, passingScore: 70, xpReward: 200, questions: [question] };

  it("defaults legacy lessons and accepts the proposal ceilings", () => {
    expect(CreateContributorDraftSchema.parse(stage)).toMatchObject({ xpReward: 0, quests: [] });
    expect(CreateContributorDraftSchema.parse({ ...stage, xpReward: 100, quests: [quest] })).toMatchObject({ xpReward: 100, quests: [quest] });
  });

  it.each([
    { xpReward: 101 },
    { quests: [{ ...quest, xpReward: 201 }] },
    { quests: [{ ...quest, initialAssessment: true }] },
    ...[
      { correctOptionId: "" },
      { correctOptionId: "missing" },
      { options: [{ id: "a", text: "for" }, { id: "a", text: "if" }] },
      { options: question.options.slice(0, 1) },
    ].map((patch) => ({ quests: [{ ...quest, questions: [{ ...question, ...patch }] }] })),
  ])("rejects invalid proposal %j", (patch) => {
    expect(CreateContributorDraftSchema.safeParse({ ...stage, ...patch }).success).toBe(false);
    expect(UpdateContributorDraftSchema.safeParse({ ...stage, revision: 1, ...patch }).success).toBe(false);
  });
});

describe("bulk approval", () => {
  const ids = Array.from({ length: 100 }, (_, index) => index + 1);
  const accepts = (draftIds: unknown[]) =>
    BulkApprovalInputSchema.safeParse({ draftIds, reason: "Ready" }).success;

  it("accepts at most 100 drafts", () => {
    expect(accepts(ids)).toBe(true);
    expect(accepts([...ids, 101])).toBe(false);
  });

  it("requires at least one positive integer ID and rejects invalid entries", () => {
    expect(accepts([])).toBe(false);
    for (const invalid of [0, -1, 1.5, "2"]) expect(accepts([1, invalid])).toBe(false);
  });
});
