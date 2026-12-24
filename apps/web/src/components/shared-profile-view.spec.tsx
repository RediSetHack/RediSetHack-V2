import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SharedProfileView } from "./shared-profile-view";
import { AccomplishmentSummary } from "./accomplishments";
import { sharedProfileFixture } from "@/test/fixtures";

describe("SharedProfileView", () => {
  it("shows the approved summary with Badge multiplicity", () => {
    const html = renderToStaticMarkup(
      <SharedProfileView profile={sharedProfileFixture} error={false} />,
    );
    expect(html).toContain("rank");
    expect(html).toContain("stages completed");
    expect(html).toContain("quests passed");
    expect(html).toContain("earned ×3");
  });

  it("shows the Character and the streak counts in text", () => {
    const html = renderToStaticMarkup(
      <SharedProfileView profile={sharedProfileFixture} error={false} />,
    );
    expect(html).toContain("Kalayaan");
    expect(html).toContain("adventurer rank 3");
    expect(html).toContain("current: 2 • longest: 5 days");
  });

  it("renders the Badge empty state", () => {
    const html = renderToStaticMarkup(
      <SharedProfileView
        profile={{ ...sharedProfileFixture, badges: [] }}
        error={false}
      />,
    );
    expect(html).toContain("No Badges earned yet.");
  });

  it("explains a revoked/unknown link and announces a load failure", () => {
    expect(
      renderToStaticMarkup(<SharedProfileView profile={null} error={false} />),
    ).toContain("revoked");
    expect(
      renderToStaticMarkup(<SharedProfileView profile={null} error />),
    ).toContain('role="alert"');
  });
});

describe("AccomplishmentSummary", () => {
  it("renders an accessible empty state", () => {
    const html = renderToStaticMarkup(
      <AccomplishmentSummary
        summary={{
          ...sharedProfileFixture,
          accomplishments: {
            novelsCompleted: 0,
            sideQuestsCompleted: 0,
            ctfsSolved: 0,
          },
        }}
      />,
    );
    expect(html).toContain(
      "No completed Novels, Side Quests or CTF challenges yet",
    );
  });
});
