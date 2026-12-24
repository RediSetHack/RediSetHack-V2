import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ getToken: vi.fn().mockResolvedValue("tok") }),
}));

import type { ContributorApplication } from "@/lib/api-client";
import { ContributorApplicationPanel } from "./contributor-application";

const base: ContributorApplication = {
  id: 1,
  motivation: "I run a coding club at school.",
  status: "pending",
  reviewNote: null,
  createdAt: "2026-12-01T00:00:00Z",
  reviewedAt: null,
};
const render = (initial: ContributorApplication | null) => renderToStaticMarkup(<ContributorApplicationPanel apiUrl="http://api.test" initial={initial} />);

describe("ContributorApplicationPanel", () => {
  it("offers the application form to a learner who never applied", () => {
    const html = render(null);
    expect(html).toContain("apply as a contributor");
    expect(html).toContain('id="contributor-motivation"');
    expect(html).toContain(">apply<");
  });

  it("shows a pending application as awaiting admin approval, without the form", () => {
    const html = render(base);
    expect(html).toContain("awaiting admin approval");
    expect(html).toContain(base.motivation);
    expect(html).not.toContain('id="contributor-motivation"');
  });

  it("tells an approved learner to sign in again", () => {
    expect(render({ ...base, status: "approved" })).toContain("Sign out and back in");
  });

  it("shows the rejection note and lets the learner reapply", () => {
    const html = render({ ...base, status: "rejected", reviewNote: "Share a sample lesson first." });
    expect(html).toContain("Share a sample lesson first.");
    expect(html).toContain('id="contributor-motivation"');
  });
});
