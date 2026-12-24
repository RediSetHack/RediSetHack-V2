// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  ReviewQueueList,
  ReviewQueueView,
} from "@/app/(app)/admin/review/review-queue-list";
import {
  bulkApproveDrafts,
  getReviewQueue,
  type ReviewQueueItem,
} from "@/lib/api-client";

const catalog = { regions: [], zones: [], stages: [] };
const report = () => false;
vi.mock("./use-catalog", () => ({
  API_URL: "/api",
  useToken: () => ({ token: "token" }),
  useCatalog: () => catalog,
}));
vi.mock("./admin-access", () => ({ useAdminAccess: () => ({ report }) }));
vi.mock("@/lib/api-client", async (original) => ({
  ...(await original<typeof import("@/lib/api-client")>()),
  bulkApproveDrafts: vi.fn(),
  getReviewQueue: vi.fn(),
}));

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

let root: ReturnType<typeof createRoot>;
const container = document.createElement("div");
const selectAll = () =>
  container.querySelector<HTMLInputElement>('[aria-label="Select all"]')!;
const note = () => container.querySelector("textarea")!;
const submit = () =>
  act(async () => {
    container
      .querySelector("form")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("preserves input for retry and reports a refresh failure after approval separately", async () => {
  vi.mocked(getReviewQueue)
    .mockResolvedValueOnce([row, { ...row, id: 8 }])
    .mockRejectedValueOnce(new Error());
  vi.mocked(bulkApproveDrafts)
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce([
      {
        draftId: 7,
        status: "published",
        publishedId: 42,
        publishedStageId: 42,
      },
    ]);
  await act(async () => root.render(<ReviewQueueList />));
  act(() => container.querySelectorAll("input")[1]!.click());
  act(() => {
    Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      "value",
    )!.set!.call(note(), "Ready");
    note().dispatchEvent(new Event("input", { bubbles: true }));
  });
  await submit();
  expect(container.querySelector('[role="alert"]')?.textContent).toContain(
    "approve",
  );
  expect(note().value).toBe("Ready");
  expect(container.querySelectorAll("input")[1]!.checked).toBe(true);
  await submit();
  expect(container.querySelector('[role="alert"]')?.textContent).toContain(
    "refresh",
  );
  expect(container.textContent).toContain("Stage #42");
  expect(note().value).toBe("");
  expect(container.querySelectorAll("input")).toHaveLength(2);
});

it("counts only selections still in the queue when a row is replaced", () => {
  const render = (id: number) =>
    act(() =>
      root.render(
        <ReviewQueueView
          rows={[{ ...row, id }]}
          catalog={catalog}
          onApprove={vi.fn()}
        />,
      ),
    );
  render(7);
  act(() => selectAll().click());
  expect(selectAll().checked).toBe(true);
  render(8);
  expect(selectAll().checked).toBe(false);
  expect(container.textContent).toContain("Approve selected (0)");
});
