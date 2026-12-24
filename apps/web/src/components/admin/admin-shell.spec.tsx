import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { AdminChrome } from "./admin-shell";
import { buildAdminCrumbs } from "./admin-breadcrumb";

const mocks = vi.hoisted(() => ({ pathname: "/admin" }));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
}));

vi.mock("@clerk/nextjs", () => ({
  useClerk: () => ({ signOut: vi.fn() }),
}));

beforeEach(() => {
  mocks.pathname = "/admin";
});

function renderChrome(forbidden = false, page = "Dashboard content"): string {
  return renderToStaticMarkup(
    <AdminChrome forbidden={forbidden}>
      <div data-testid="page">{page}</div>
    </AdminChrome>,
  );
}

describe("AdminChrome", () => {
  it("renders the admin menu, the breadcrumb and the Back to app link", () => {
    const html = renderChrome();
    expect(html).toContain("admin menu");
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toContain("Back to app");
    expect(html).toContain('href="/map"');
    expect(html).toContain("Dashboard content");
  });

  it("marks the current section in the sidebar", () => {
    mocks.pathname = "/admin/quests";
    const html = renderChrome();
    expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*href="\/admin\/quests"/);
    expect(html).not.toMatch(/<a[^>]*aria-current="page"[^>]*href="\/admin\/regions"/);
  });

  it("marks the Dashboard as current on the dashboard route", () => {
    const html = renderChrome();
    expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*href="\/admin"/);
  });

  it("collapses the sidebar to a dropdown below the lg breakpoint", () => {
    const html = renderChrome();
    expect(html).toContain("<details");
  });

  it("swaps the page for the access denied window when the API refused it", () => {
    const html = renderChrome(true);
    expect(html).toContain("access denied");
    expect(html).toContain("back to map");
    expect(html).toContain("sign out");
    expect(html).not.toContain("Dashboard content");
  });
});

describe("buildAdminCrumbs", () => {
  it("starts every route at ADMIN", () => {
    expect(buildAdminCrumbs("/admin")).toEqual([{ label: "admin", href: "/admin" }]);
  });

  it("names the section a list page shows", () => {
    expect(buildAdminCrumbs("/admin/quests")).toEqual([
      { label: "admin", href: "/admin" },
      { label: "Quests", href: "/admin/quests" },
    ]);
  });

  it("names the Review Queue section", () => {
    expect(buildAdminCrumbs("/admin/review")[1]).toEqual({
      label: "Review Queue",
      href: "/admin/review",
    });
  });

  it("marks a New page", () => {
    expect(buildAdminCrumbs("/admin/regions/new").at(-1)).toEqual({ label: "New" });
  });

  it("names the edited item when the page published one", () => {
    expect(buildAdminCrumbs("/admin/quests/12", "Intro Quiz").at(-1)).toEqual({
      label: 'Edit "Intro Quiz"',
    });
  });

  it("falls back to a plain Edit when the item has no name yet", () => {
    expect(buildAdminCrumbs("/admin/quests/12").at(-1)).toEqual({ label: "Edit" });
    expect(buildAdminCrumbs("/admin/quests/12", "   ").at(-1)).toEqual({ label: "Edit" });
  });

  it("labels a review detail as Review", () => {
    expect(buildAdminCrumbs("/admin/review/7").at(-1)).toEqual({ label: "Review" });
  });
});
