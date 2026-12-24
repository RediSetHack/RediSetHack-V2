import { expect, it } from "vitest";
import { clerkAppearance } from "./clerk-appearance";

it("uses Clerk's foreground and input variables for auth form colors", () => {
  expect(clerkAppearance.variables).toMatchObject({
    colorForeground: "var(--neo-ink)",
    colorMutedForeground: "var(--neo-muted)",
    colorInputForeground: "var(--neo-ink)",
    colorInput: "var(--neo-surface)",
  });
});

it("leaves room for shadows and focus outlines without nested borders", () => {
  expect(clerkAppearance.elements.cardBox).toMatchObject({
    overflow: "visible",
    borderWidth: 0,
  });
  expect(clerkAppearance.elements.card.borderWidth).toBe(0);
});
