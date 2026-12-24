import { describe, expect, it } from "vitest";

import { draftStatusLabel } from "./draft-status";

const STATUS_CASES = [
  { status: "draft", label: "Draft" },
  { status: "submitted", label: "Submitted" },
  { status: "revision-needed", label: "Revision needed" },
  { status: "approved", label: "Approved" },
  { status: "rejected", label: "Rejected" },
] as const;

describe("draftStatusLabel", () => {
  it.each(STATUS_CASES)(
    "labels a $status draft as $label",
    ({ status, label }) => {
      expect(draftStatusLabel(status)).toBe(label);
    },
  );
});
