import { describe, expect, it } from "vitest";
import { CreateContributorDraftSchema, UpdateContributorDraftSchema } from "@repo/contracts";

import { blankForm, formFromDraft, parentOptions, toCreateInput, toUpdateInput, validateForm } from "./contributor-draft-form";

const catalog = {
  regions: [{ id: 1, name: "Python" }],
  zones: [{ id: 2, regionId: 1, name: "Loops" }],
  stages: [{ id: 3, zoneId: 2, title: "While" }],
} as never;

describe("contributor draft form", () => {
  it("lists parents with their map path for each kind", () => {
    expect(parentOptions("zone", catalog)).toEqual([{ id: 1, label: "Python" }]);
    expect(parentOptions("stage", catalog)).toEqual([{ id: 2, label: "Python › Loops" }]);
    expect(parentOptions("ctf", catalog)).toEqual([{ id: 3, label: "Python › Loops › While" }]);
  });

  it("requires a parent, and a flag for a new CTF", () => {
    const ctf = { ...blankForm("ctf"), title: "Hidden", category: "web", brief: "b", artifactName: "a", artifact: "x" };
    expect(validateForm(ctf, true)).toEqual(["Pick a stage for this CTF.", "Flag is required."]);
    expect(validateForm({ ...ctf, parentId: 3, flag: "FLAG{x}" }, true)).toEqual([]);
    expect(validateForm({ ...ctf, parentId: 3 }, false)).toEqual([]);
  });

  it("builds inputs the API accepts for every kind", () => {
    const filled = {
      stage: { ...blankForm("stage"), parentId: 2, title: "While", lesson: blankForm("stage").lesson.map((b) => ({ ...b, block: { type: "text", content: "Hi" } })) },
      zone: { ...blankForm("zone"), parentId: 1, title: "Recursion", description: "Calls itself" },
      quest: { ...blankForm("quest"), parentId: 3, title: "Quiz", questions: [{ id: "q", prompt: "1+1?", options: [{ id: "a", text: "2" }, { id: "b", text: "3" }], correctOptionId: "a" }] },
      ctf: { ...blankForm("ctf"), parentId: 3, title: "Hidden", category: "web", brief: "b", artifactName: "a", artifact: "x", flag: "FLAG{x}" },
    };
    for (const form of Object.values(filled)) {
      expect(validateForm(form, true)).toEqual([]);
      expect(CreateContributorDraftSchema.safeParse(toCreateInput(form)).success).toBe(true);
      expect(UpdateContributorDraftSchema.safeParse(toUpdateInput(form, 1)).success).toBe(true);
    }
    expect(toUpdateInput({ ...filled.ctf, flag: "" }, 2)).not.toHaveProperty("flag");
  });

  it("round-trips a saved quest draft into the editor", () => {
    const questions = [{ id: "q", prompt: "1+1?", options: [{ id: "a", text: "2" }, { id: "b", text: "3" }], correctOptionId: "a" }];
    const form = formFromDraft({ kind: "quest", id: 1, stageId: 3, title: "Quiz", description: "", timeLimitSeconds: 90, passingScore: 60, questions } as never);
    expect(form).toMatchObject({ kind: "quest", parentId: 3, timeLimitSeconds: 90, passingScore: 60, questions });
  });
});

it("reports invalid Stage and Quest rewards before sending a revision", () => {
  const quest = { title: "Quiz", description: "", timeLimitSeconds: 60, passingScore: 70, xpReward: 201, questions: [] };
  const errors = validateForm({ ...blankForm("stage"), xpReward: 101, quests: [quest] }, false);
  expect(errors).toEqual(expect.arrayContaining([expect.stringContaining("Stage XP"), expect.stringContaining("Quest 1 · Quest XP"), expect.stringContaining("Quest 1 · Questions")]));
});
