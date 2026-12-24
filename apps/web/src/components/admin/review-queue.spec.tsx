import { ReviewDraft } from "@/app/(app)/admin/review/review-draft";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ getToken: () => Promise.resolve("token") }),
  useClerk: () => ({ signOut: vi.fn() }),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

import { ReviewQueueView } from "@/app/(app)/admin/review/review-queue-list";
import { ReviewDecisionForm, ReviewHistory, buildDecision, isPublished, parseDraftId } from "@/app/(app)/admin/review/review-detail";
import { renderLessonBlock } from "@/components/lesson-blocks";
import { zone } from "@/lib/admin-fixtures";
import type { ReviewDecisionRecord, ReviewQueueItem } from "@/lib/api-client";

const row: ReviewQueueItem = {
  kind: "stage",
  id: 7,
  ownerId: "user_abc",
  zoneId: 10,
  title: "Loops in disguise",
  lessonContent: [],
  xpReward: 0,
  quests: [],
  status: "submitted",
  revision: 3,
  submittedRevision: 2,
  createdAt: "2026-10-19T00:00:00Z",
  updatedAt: "2026-10-19T00:00:00Z",
  submittedAt: "2026-10-20T00:00:00Z",
};

const record = (overrides: Partial<ReviewDecisionRecord>): ReviewDecisionRecord => ({
  id: 1,
  draftId: 7,
  revision: 2,
  title: "Loops in disguise",
  lessonContent: [],
  xpReward: 0,
  quests: [],
  decision: "approved",
  reviewerId: "admin",
  reason: "Looks good",
  reviewedAt: "2026-10-21T00:00:00Z",
  details: {},
  publishedId: 5,
  publishedStageId: 5,
  ...overrides,
});

describe("ReviewQueueView", () => {
  it("keeps published and failed results visible even with an empty queue", () => {
    const html = renderToStaticMarkup(<ReviewQueueView rows={[]} catalog={{ regions: [], zones: [], stages: [] }} onApprove={vi.fn()} results={[
      { draftId: 7, status: "published", publishedId: 12, publishedStageId: 12 },
      { draftId: 8, status: "failed", reason: "Zone closed" },
    ]} />);
    expect(html.replace(/<[^>]+>/g, "")).toContain("Draft #8 — Failed — Zone closed");
    for (const text of ["Draft #7", "Published", "Stage #12", "Draft #8", "Failed", "Zone closed"]) expect(html).toContain(text);
  });
  it("offers selection and a shared approval note", () => {
    const html = renderToStaticMarkup(<ReviewQueueView onApprove={vi.fn()} rows={[row]} catalog={{ regions: [], zones: [], stages: [] }} />);
    expect(html.match(/type="checkbox"/g)).toHaveLength(2);
    for (const text of ["Select all", "Select Loops in disguise", "Shared note", "Approve selected"]) expect(html).toContain(text);
  });
  it("shows the empty state when nothing is waiting", () => {
    expect(renderToStaticMarkup(<ReviewQueueView onApprove={vi.fn()} rows={[]} catalog={{ regions: [], zones: [], stages: [] }} />)).toContain("No revisions waiting for review.");
  });

  it("lists title, kind, map location, contributor, revision and a link to the detail", () => {
    const html = renderToStaticMarkup(<ReviewQueueView onApprove={vi.fn()} rows={[row]} catalog={{ regions: [{ id: 1, name: "Basics" } as never], zones: [zone(10, 1, "Shell")], stages: [] }} />);
    for (const text of ["Loops in disguise", "Stage", "Basics › Shell", "user_abc", "/admin/review/7"]) expect(html).toContain(text);
  });

  it("labels a CTF draft by its stage", () => {
    const ctf = { ...row, kind: "ctf", stageId: 4, category: "web", difficulty: "beginner", brief: "b", artifactName: "a", artifact: "x" } as unknown as ReviewQueueItem;
    const html = renderToStaticMarkup(<ReviewQueueView onApprove={vi.fn()} rows={[ctf]} catalog={{ regions: [], zones: [], stages: [{ id: 4, zoneId: 99, title: "XSS 101" } as never] }} />);
    expect(html).toContain("CTF");
    expect(html).toContain("XSS 101");
  });
});

describe("ReviewDecisionForm", () => {
  it("offers approve, request revision and reject with a required note", () => {
    const html = renderToStaticMarkup(<ReviewDecisionForm busy={false} onDecide={vi.fn()} onNoteMissing={vi.fn()} />);
    for (const text of ["Reviewer note (required)", "approve", "request revision", "reject"]) expect(html).toContain(text);
  });
});

describe("review history", () => {
  it("renders each decision with its note", () => {
    expect(renderToStaticMarkup(<ReviewHistory history={[record({})]} />)).toContain("Looks good");
  });

  it("treats only an unreverted approval as published", () => {
    expect(isPublished([record({})])).toBe(true);
    expect(isPublished([record({}), record({ id: 2, decision: "unpublished", publishedId: null })])).toBe(false);
    expect(isPublished([])).toBe(false);
  });
});

describe("decision rules", () => {
  it("requires a non-blank note and trims it", () => {
    expect(buildDecision("approved", "   ")).toBeNull();
    expect(buildDecision("rejected", "  needs work ")).toEqual({ decision: "rejected", reason: "needs work" });
  });

  it("accepts only positive integer draft ids", () => {
    expect(parseDraftId("12")).toBe(12);
    for (const bad of ["abc", "0", "-3", "1.5", ""]) expect(parseDraftId(bad)).toBeNull();
  });
});

describe("contributor lesson rendering", () => {
  it("keeps markup in a code block inert", async () => {
    const view = await renderLessonBlock({ kind: "code", language: "html", content: "<script>alert(1)</script><img src=x onerror=alert(1)>" });
    const html = renderToStaticMarkup(<>{view}</>);
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("<img");
  });
});

it("shows the proposed rewards and answer key with the Stage", () => {
  const quest = {
    title: "Intro to SQL", description: "Choose one", timeLimitSeconds: 90, passingScore: 70, xpReward: 125,
    questions: [{ id: "q", prompt: "Repeat?", options: [{ id: "a", text: "for" }, { id: "b", text: "if" }], correctOptionId: "a" }],
  };
  const html = renderToStaticMarkup(<ReviewDraft draft={{ ...row, kind: "stage", zoneId: 10, lessonContent: [], xpReward: 55, quests: [quest] }} />);
  expect(html).toMatch(/<h3 class="[^"]*normal-case[^"]*">quest 1 · Intro to SQL · 125 XP/);
  for (const value of ["55 XP", "Intro to SQL", "125 XP", "90s", "70%", "Choose one", "Repeat?", "✔ for", "○ if"]) expect(html).toContain(value);
});
