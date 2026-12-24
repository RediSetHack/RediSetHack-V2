import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CharacterPicker, CharacterSelector } from "./character-selector";
import type { CharacterOption } from "@/lib/api-client";

vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ getToken: vi.fn().mockResolvedValue("tok") }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const mockCharacters: CharacterOption[] = [
  {
    id: 1,
    name: "Ada",
    slug: "ada",
    description: "The first programmer",
    imageUrl: null, // Test initials
  },
  {
    id: 2,
    name: "Turing",
    slug: "turing",
    description: "Father of modern computing",
    imageUrl: "https://example.com/turing.png",
  },
];

describe("CharacterPicker", () => {
  it("renders a radio-card grid with initials when imageUrl is null", () => {
    const html = renderToStaticMarkup(
      <CharacterPicker characters={mockCharacters} />,
    );

    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('type="radio"');
    expect(html).toContain(">A</span>");
    expect(html).toContain("The first programmer");
    expect(html).toContain("Turing");
    expect(html).toContain('src="https://example.com/turing.png"');
  });

  it("disables confirm character button until a selection is made", () => {
    const html = renderToStaticMarkup(
      <CharacterPicker characters={mockCharacters} initialSelectedId={null} />,
    );

    expect(html).toContain("confirm character");
    expect(html).toContain("disabled");
    expect(html).toContain("select a character");
  });

  it("enables confirm character button and updates preview when a character is selected", () => {
    const html = renderToStaticMarkup(
      <CharacterPicker characters={mockCharacters} initialSelectedId={1} />,
    );

    expect(html).toContain('checked=""');
    // Preview panel shows selected character
    expect(html).toContain("preview");
    expect(html).toContain("Ada");
    // Button is not disabled
    expect(html).not.toMatch(/disabled=""[^>]*>confirm character/);
  });

  it("shows saving… and disables button while saving", () => {
    const html = renderToStaticMarkup(
      <CharacterPicker
        characters={mockCharacters}
        initialSelectedId={1}
        initialLoading={true}
      />,
    );

    expect(html).toContain("saving…");
    expect(html).toContain("disabled");
  });

  it("shows the error copy on failure", () => {
    const html = renderToStaticMarkup(
      <CharacterPicker
        characters={mockCharacters}
        initialSelectedId={1}
        initialError="Character could not be saved. Try again."
      />,
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("Character could not be saved. Try again.");
  });
});

describe("CharacterSelector", () => {
  it("renders the radio-card grid with the current Character selected", () => {
    const html = renderToStaticMarkup(
      <CharacterSelector characters={mockCharacters} initialCharacterId={1} />,
    );

    expect(html).toContain('role="radiogroup"');
    expect(html).toContain('checked=""');
    expect(html).toContain("Ada");
    expect(html).toContain("The first programmer");
    expect(html).toContain("Turing");
  });

  it("offers a save character button", () => {
    const html = renderToStaticMarkup(
      <CharacterSelector characters={mockCharacters} initialCharacterId={1} />,
    );

    expect(html).toMatch(
      /role="status"[^>]*><\/[^>]+>\s*<button[^>]*>save character/,
    );
    expect(html).toContain("save character");
  });

  it("disables save character until a Character is picked", () => {
    const html = renderToStaticMarkup(
      <CharacterSelector
        characters={mockCharacters}
        initialCharacterId={null}
      />,
    );

    expect(html).toMatch(/disabled=""[^>]*>save character/);
  });
});
