import type { ContributorApplicationStatus } from "@repo/contracts";

export type ApplicationRecord = {
  id: number;
  userId: string;
  motivation: string;
  status: ContributorApplicationStatus;
  reviewerId: string | null;
  reviewNote: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
};

export type PendingApplicationRecord = ApplicationRecord & { applicantName: string | null; applicantEmail: string };

export abstract class ApplicationRepository {
  abstract latestFor(userId: string): Promise<ApplicationRecord | null>;
  abstract findById(id: number): Promise<ApplicationRecord | null>;
  /** Null when the user already has a pending application. */
  abstract create(userId: string, motivation: string): Promise<ApplicationRecord | null>;
  /** Pending applications with applicant identity, oldest first. */
  abstract pending(): Promise<PendingApplicationRecord[]>;
  /** Applies only while still pending; null otherwise. */
  abstract decide(id: number, reviewerId: string, decision: "approved" | "rejected", note: string | null): Promise<ApplicationRecord | null>;
}
