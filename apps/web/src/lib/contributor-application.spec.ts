import { describe, expect, it, vi } from "vitest";

import { applyAsContributor, decideContributorApplication, getContributorApplications, getMyContributorApplication } from "./api-client";

const application = { id: 3, motivation: "I run a coding club at school.", status: "pending", reviewNote: null, createdAt: "2026-12-01T00:00:00Z", reviewedAt: null };
const respond = (status: number, body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

describe("contributor application client", () => {
  it("unwraps the caller's application, including none", async () => {
    expect(await getMyContributorApplication("http://api", "tok", respond(200, { application: null }))).toBeNull();
    const fetchFn = respond(200, { application });
    expect(await getMyContributorApplication("http://api/", "tok", fetchFn)).toEqual(application);
    expect(fetchFn).toHaveBeenCalledWith("http://api/v1/api/contributor/application", expect.objectContaining({ method: "GET" }));
  });

  it("posts an application and surfaces a 409 message", async () => {
    const fetchFn = respond(201, application);
    await applyAsContributor("http://api", "tok", { motivation: application.motivation }, fetchFn);
    expect(fetchFn).toHaveBeenCalledWith("http://api/v1/api/contributor/application", expect.objectContaining({ method: "POST", body: JSON.stringify({ motivation: application.motivation }) }));
    await expect(applyAsContributor("http://api", "tok", { motivation: application.motivation }, respond(409, { message: "You already have an application awaiting review" }))).rejects.toMatchObject({ status: 409, message: "You already have an application awaiting review" });
  });

  it("lists pending applications and sends an admin decision", async () => {
    const review = { ...application, userId: "user_1", applicantName: "Ada", applicantEmail: "ada@example.test" };
    expect(await getContributorApplications("http://api", "tok", respond(200, [review]))).toEqual([review]);
    const fetchFn = respond(201, { ...application, status: "approved", reviewedAt: "2026-12-02T00:00:00Z" });
    await decideContributorApplication("http://api", "tok", 3, { decision: "approved", note: "" }, fetchFn);
    expect(fetchFn).toHaveBeenCalledWith("http://api/v1/api/admin/contributor-applications/3/decision", expect.objectContaining({ method: "POST" }));
  });
});
