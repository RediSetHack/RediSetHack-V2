import type { ContributorDraftItem } from "@/lib/api-client";

/**
 * The submission status label of a Contributor Draft. `submitted` means the
 * revision is with the reviewers, `revision-needed` means it came back.
 */
export function draftStatusLabel(
  status: ContributorDraftItem["status"],
): string {
  switch (status) {
    case "approved":
      return "Approved";
    case "submitted":
      return "Submitted";
    case "revision-needed":
      return "Revision needed";
    case "rejected":
      return "Rejected";
    default:
      return "Draft";
  }
}
