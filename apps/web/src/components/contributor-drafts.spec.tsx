import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ getToken: vi.fn().mockResolvedValue("tok") }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

import type { ContributorDraftItem } from "@/lib/api-client";
import { ContributorDrafts, StageQuests } from "./contributor-drafts";

function makeDraft(overrides: Partial<ContributorDraftItem> = {}): ContributorDraftItem {
  return {
    kind: "stage",
    id: 1,
    zoneId: 2,
    title: "Loops in disguise",
    lessonContent: [],
    status: "draft",
    revision: 2,
    submittedRevision: null,
    createdAt: "2026-10-19T00:00:00Z",
    updatedAt: "2026-10-19T00:00:00Z",
    submittedAt: null,
    ...overrides,
  } as ContributorDraftItem;
}

describe("Contributor drafts", () => {
  it("shows every draft in a window with its revision and status", () => {
    const markup = renderToStaticMarkup(
      <ContributorDrafts
        apiUrl="http://api.test"
        initial={[makeDraft({ status: "submitted" })]}
      />,
    );

    expect(markup).toContain("Loops in disguise");
    expect(markup).toContain("Rev 2");
    expect(markup).toContain("Submitted");
  });

  it("labels a revision the reviewers sent back", () => {
    const markup = renderToStaticMarkup(
      <ContributorDrafts
        apiUrl="http://api.test"
        initial={[makeDraft({ status: "revision-needed" })]}
      />,
    );

    expect(markup).toContain("Revision needed");
  });

  it("shows the empty state with a NEW DRAFT action when there are no drafts", () => {
    const markup = renderToStaticMarkup(
      <ContributorDrafts apiUrl="http://api.test" initial={[]} />,
    );

    expect(markup).toContain("No drafts yet. Propose a Zone, Stage, Quest or CTF challenge below.");
    expect(markup).toContain("NEW DRAFT");
  });

  it("offers every kind of content and a visual lesson builder instead of raw JSON", () => {
    const markup = renderToStaticMarkup(<ContributorDrafts apiUrl="http://api.test" initial={[]} />);
    for (const kind of ["ZONE", "STAGE", "QUEST", "CTF"]) expect(markup).toContain(`>${kind}<`);
    expect(markup).toContain('id="draft-parent"');
    expect(markup).toContain("PREVIEW LESSON");
    expect(markup).toContain("Proposed Stage XP");
    expect(markup).toContain("ADD QUEST");
    expect(markup).not.toContain("JSON");
    expect(markup).not.toContain("Zone (chapter) id");
  });

  it("labels each draft with its kind", () => {
    const ctf = makeDraft({ kind: "ctf", stageId: 3, category: "web", difficulty: "beginner", brief: "b", artifactName: "a.html", artifact: "x" } as never);
    expect(renderToStaticMarkup(<ContributorDrafts apiUrl="http://api.test" initial={[ctf]} />)).toContain("CTF · Rev 2");
  });
});

it("edits multiple Quests with independent answer choices even when question IDs repeat", () => {
  const quest = {
    title: "Quiz", description: "", timeLimitSeconds: 60, passingScore: 70, xpReward: 40,
    questions: [{ id: "q", prompt: "Repeat?", options: [{ id: "a", text: "for" }, { id: "b", text: "if" }], correctOptionId: "a" }],
  };
  const html = renderToStaticMarkup(<StageQuests quests={[quest, quest]} onChange={vi.fn()} />);
  for (const label of ["Quest title", "Time limit", "Passing score", "Quest XP", "REMOVE QUEST", "ADD QUESTION", "Delete question", "Delete option", "Mark option A correct"]) {
    expect(html).toContain(label);
  }
  expect(new Set(Array.from(html.matchAll(/name="(correct-[^"]+)"/g), (match) => match[1])).size).toBe(2);
});
