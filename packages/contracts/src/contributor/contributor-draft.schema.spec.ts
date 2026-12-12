import { describe, expect, it } from "vitest";
import { ContributorDraftStatusSchema, ReviewDecisionInputSchema } from "./contributor-draft.schema.js";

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
    const { CreateContributorDraftSchema } = await import("./contributor-draft.schema.js");
    expect(CreateContributorDraftSchema.parse({ zoneId: 1, title: "Loops", lessonContent: [] })).toMatchObject({ kind: "stage", zoneId: 1 });
  });

  it("validates each kind against its own parent and fields", async () => {
    const { CreateContributorDraftSchema, UpdateContributorDraftSchema } = await import("./contributor-draft.schema.js");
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
