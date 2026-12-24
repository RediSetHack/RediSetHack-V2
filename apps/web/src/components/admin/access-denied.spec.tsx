import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminAccessDenied, ACCESS_DENIED_COPY } from "./access-denied";

vi.mock("@clerk/nextjs", () => ({
  useClerk: () => ({ signOut: vi.fn() }),
}));

describe("AdminAccessDenied", () => {
  it("renders the access denied screen with its reason and both buttons", () => {
    const html = renderToStaticMarkup(<AdminAccessDenied />);
    expect(html).toContain("access denied");
    expect(html).toContain(ACCESS_DENIED_COPY);
    expect(html).toContain("back to map");
    expect(html).toContain("sign out");
    expect(html).toContain('href="/map"');
  });

  it("explains the account requirement", () => {
    expect(ACCESS_DENIED_COPY).toBe("You need an admin account to open the Control Panel.");
  });
});
