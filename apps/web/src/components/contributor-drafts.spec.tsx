// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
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
  it("shows every draft with its revision and status", () => {
    const markup = renderToStaticMarkup(
      <ContributorDrafts
        apiUrl="http://api.test"
        initial={[makeDraft({ status: "submitted" })]}
      />,
    );

    expect(markup).toContain("your drafts");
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

  it("shows the empty state with a new draft action when there are no drafts", () => {
    const markup = renderToStaticMarkup(
      <ContributorDrafts apiUrl="http://api.test" initial={[]} />,
    );

    expect(markup).toContain("No drafts yet. Propose a Zone, Stage, Quest or CTF challenge below.");
    expect(markup).toContain("new draft");
  });

  it("offers every kind of content and a visual lesson builder instead of raw JSON", () => {
    const markup = renderToStaticMarkup(<ContributorDrafts apiUrl="http://api.test" initial={[]} />);
    for (const kind of ["Zone", "Stage", "Quest", "CTF"]) expect(markup).toContain(`>${kind}<`);
    expect(markup).toContain('id="draft-parent"');
    expect(markup).toContain("preview lesson");
    expect(markup).toContain("Proposed Stage XP");
    expect(markup).toContain("add quest");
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
  for (const label of ["Quest title", "Time limit", "Passing score", "Quest XP", "remove quest", "add question", "Delete question", "Delete option", "Mark option A correct"]) {
    expect(html).toContain(label);
  }
  expect(new Set(Array.from(html.matchAll(/name="(correct-[^"]+)"/g), (match) => match[1])).size).toBe(2);
});

vi.mock("./admin/use-catalog", () => ({
  useToken: () => ({ token: "tok" }),
  useCatalog: () => ({
    regions: [{ id: 1, name: "Python" }, { id: 2, name: "Web" }],
    zones: [
      { id: 10, regionId: 1, name: "Loops" },
      { id: 20, regionId: 2, name: "HTML" },
    ],
    stages: [],
    loading: false,
    error: false,
  }),
}));

it("limits Stage drafts to the chosen Region and clears the Zone when switching Regions", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);
  const choose = (select: HTMLSelectElement, value: string) =>
    act(() => {
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
  try {
    act(() => root.render(<ContributorDrafts apiUrl="http://api.test" initial={[]} />));
    const region = container.querySelector<HTMLSelectElement>("#draft-region")!;
    const zone = container.querySelector<HTMLSelectElement>("#draft-parent")!;
    expect(region?.textContent).toContain("Python");
    expect(zone.disabled).toBe(true);
    expect(zone.options).toHaveLength(1);
    choose(region, "1");
    expect(zone.disabled).toBe(false);
    expect(zone.textContent).toContain("Loops");
    expect(zone.textContent).not.toContain("HTML");
    choose(zone, "10");
    expect(zone.value).toBe("10");
    choose(region, "2");
    expect(zone.value).toBe("");
    expect(zone.textContent).toContain("HTML");
    expect(zone.textContent).not.toContain("Loops");
    choose(region, "1");
    expect(zone.value).toBe("");
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});

it("restores unsaved Stage edits after navigating through other draft kinds", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);
  try {
    act(() => root.render(<ContributorDrafts apiUrl="http://api.test" initial={[]} />));
    const title = () => container.querySelector<HTMLInputElement>("#draft-title")!;
    const stage = container.querySelector<HTMLInputElement>('input[name="draft-kind"]:checked')!;
    const other = container.querySelector<HTMLInputElement>('input[name="draft-kind"]:not(:checked)')!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(title(), "SQL Basics");
      title().dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => other.click());
    expect(title().value).toBe("");
    act(() => stage.click());
    expect(title().value).toBe("SQL Basics");
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
