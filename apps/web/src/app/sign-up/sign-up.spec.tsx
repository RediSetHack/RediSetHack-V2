import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@clerk/nextjs", () => ({
  SignUp: () => <div data-testid="clerk-sign-up">CLERK_SIGN_UP</div>,
  useClerk: () => ({ signOut: vi.fn() }),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/sign-up",
}));

import SignUpPage from "./[[...sign-up]]/page";

describe("Sign Up Page", () => {
  it("renders Clerk SignUp with a page heading", () => {
    const html = renderToStaticMarkup(<SignUpPage />);

    expect(html).toContain(">sign up</h1>");
    expect(html).toContain("CLERK_SIGN_UP");
  });
});
