import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { UnregisteredUserCard } from "./unregistered-user-card";

vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ getToken: vi.fn().mockResolvedValue("tok") }),
  useClerk: () => ({ signOut: vi.fn() }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

describe("UnregisteredUserCard", () => {
  it("renders as a dialog with signed in email", () => {
    const html = renderToStaticMarkup(
      <UnregisteredUserCard email="newbie@example.com" />,
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain("we&#x27;re still setting up your account");
    expect(html).toContain("signed in as: newbie@example.com");
  });

  it("renders retry sync button and sign out link/button", () => {
    const html = renderToStaticMarkup(
      <UnregisteredUserCard email="newbie@example.com" />,
    );

    expect(html).toContain("retry sync");
    expect(html).toContain("sign out");
  });

  it("shows saving… while loading and disables buttons", () => {
    const html = renderToStaticMarkup(
      <UnregisteredUserCard email="newbie@example.com" initialLoading={true} />,
    );

    expect(html).toContain("saving…");
    expect(html).toContain("disabled");
  });

  it("renders error alert copy when registration fails", () => {
    const html = renderToStaticMarkup(
      <UnregisteredUserCard
        email="newbie@example.com"
        initialError="Failed to register account"
      />,
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain("Failed to register account");
  });
});
