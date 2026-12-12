import { z } from "zod";

export const ContributorApplicationStatusSchema = z.enum(["pending", "approved", "rejected"]);
export type ContributorApplicationStatus = z.infer<typeof ContributorApplicationStatusSchema>;

/** What a learner sends to apply: why they want to write Lessons. */
export const ApplyAsContributorSchema = z.object({
  motivation: z.string().trim().min(20, "Tell us a bit more (at least 20 characters).").max(1000),
});
export type ApplyAsContributor = z.infer<typeof ApplyAsContributorSchema>;

export const ContributorApplicationSchema = z.object({
  id: z.number().int(),
  motivation: z.string(),
  status: ContributorApplicationStatusSchema,
  reviewNote: z.string().nullable(),
  createdAt: z.string(),
  reviewedAt: z.string().nullable(),
});
export type ContributorApplication = z.infer<typeof ContributorApplicationSchema>;

/** The caller's latest application; `application` is null if they never applied. */
export const MyContributorApplicationSchema = z.object({ application: ContributorApplicationSchema.nullable() });

/** An application as admins see it, with the applicant's identity. */
export const ContributorApplicationReviewSchema = ContributorApplicationSchema.extend({
  userId: z.string(),
  applicantName: z.string().nullable(),
  applicantEmail: z.string(),
});
export type ContributorApplicationReview = z.infer<typeof ContributorApplicationReviewSchema>;
export const ContributorApplicationReviewListSchema = z.array(ContributorApplicationReviewSchema);

/** An admin's decision; rejections must explain why so the learner can reapply. */
export const ContributorApplicationDecisionSchema = z
  .object({
    decision: z.enum(["approved", "rejected"]),
    note: z.string().trim().max(1000).default(""),
  })
  .refine((input) => input.decision === "approved" || input.note.length > 0, { message: "A rejection needs a note.", path: ["note"] });
export type ContributorApplicationDecision = z.infer<typeof ContributorApplicationDecisionSchema>;
