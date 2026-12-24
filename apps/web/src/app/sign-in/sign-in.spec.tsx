import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs", () => ({
  SignIn: () => <div data-testid="clerk-sign-in">CLERK_SIGN_IN</div>,
  useClerk: () => ({ signOut: vi.fn() }),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/sign-in",
}));

import SignInPage from "./[[...sign-in]]/page";

describe("Sign In Page", () => {
  it("renders Clerk SignIn with a page heading", async () => {
    const html = renderToStaticMarkup(await SignInPage({}));

    expect(html).toContain(">sign in</h1>");
    expect(html).toContain("CLERK_SIGN_IN");
  });

  it("renders error alert banner when error=no_account", async () => {
    const html = renderToStaticMarkup(
      await SignInPage({
        searchParams: Promise.resolve({ error: "no_account" }),
      }),
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain(
      "No account associated with this email, please sign up.",
    );
    expect(html).toContain('href="/sign-up"');
  });
});
