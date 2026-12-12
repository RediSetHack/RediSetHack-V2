import { describe, expect, it } from "vitest";
import { ApplyAsContributorSchema, ContributorApplicationDecisionSchema } from "./contributor-application.schema.js";

describe("contributor application contracts", () => {
  it("requires a meaningful motivation", () => {
    expect(ApplyAsContributorSchema.safeParse({ motivation: "too short" }).success).toBe(false);
    expect(ApplyAsContributorSchema.parse({ motivation: "  I teach Python at my school club.  " })).toEqual({ motivation: "I teach Python at my school club." });
  });

  it("allows approvals without a note but requires one for rejections", () => {
    expect(ContributorApplicationDecisionSchema.parse({ decision: "approved" })).toEqual({ decision: "approved", note: "" });
    expect(ContributorApplicationDecisionSchema.safeParse({ decision: "rejected", note: "   " }).success).toBe(false);
    expect(ContributorApplicationDecisionSchema.safeParse({ decision: "rejected", note: "Add a sample lesson first." }).success).toBe(true);
  });
});
