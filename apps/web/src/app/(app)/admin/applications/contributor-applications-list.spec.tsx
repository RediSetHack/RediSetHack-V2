import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ getToken: vi.fn().mockResolvedValue("tok") }),
}));

import { ApplicationCard } from "./contributor-applications-list";

describe("ApplicationCard", () => {
  it("shows the applicant, their motivation and both decisions", () => {
    const html = renderToStaticMarkup(
      <ApplicationCard
        application={{ id: 4, userId: "user_1", applicantName: "Ada", applicantEmail: "ada@example.test", motivation: "I teach Python.", status: "pending", reviewNote: null, createdAt: "2026-12-01T00:00:00Z", reviewedAt: null }}
        onDecide={vi.fn()}
      />,
    );
    expect(html).toMatch(/<h2 class="[^"]*\bnormal-case\b[^"]*">Ada<\/h2>/);
    expect(html).toContain("ada@example.test");
    expect(html).toContain("I teach Python.");
    expect(html).toMatch(/approve<\/button>/);
    expect(html).toMatch(/reject<\/button>/);
  });
});
