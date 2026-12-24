import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { AppShell, MinimalHeader } from "./app-shell";
import { EventBanner } from "./event-banner";
import type { DailyEvent, Profile } from "@/lib/api-client";

vi.mock("@clerk/nextjs", () => ({
  useClerk: () => ({ signOut: vi.fn() }),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/map",
}));

const mockProfile: Profile = {
  userId: "user-123",
  totalXp: 1240,
  level: 4,
  adventurerRank: 4,
  character: {
    id: 1,
    name: "Ada Lovelace",
    slug: "ada",
    imageUrl: "https://example.com/ada.png",
  },
  badges: [],
  accomplishments: {
    novelsCompleted: 1,
    sideQuestsCompleted: 2,
    ctfsSolved: 0,
  },
  sharing: {
    shareId: null,
  },
  activity: [],
  initialCompetencyBaseline: null,
};

const normalEvent: DailyEvent = {
  id: 1,
  eventDate: "2026-10-21",
  eventType: "normal",
  xpMultiplier: 1,
};

const bonusEvent: DailyEvent = {
  id: 2,
  eventDate: "2026-10-21",
  eventType: "bonus",
  xpMultiplier: 2,
};

describe("EventBanner variants", () => {
  const todayKey = `rsh-event-dismissed-${new Date().toISOString().slice(0, 10)}`;

  beforeEach(() => {
    if (typeof window !== "undefined") {
      window.localStorage.clear();
    }
  });

  afterEach(() => {
    if (typeof window !== "undefined") {
      window.localStorage.clear();
    }
  });

  it("renders Normal Day copy and NORMAL DAY status chip", () => {
    const html = renderToStaticMarkup(
      <EventBanner event={normalEvent} error={false} />,
    );
    expect(html).toContain("NORMAL DAY");
    expect(html).toContain("Today&#x27;s Event: a Normal day, no XP bonus.");
    expect(html).not.toContain("BONUS DAY");
  });

  it("renders Bonus Day copy with marching-ants border and multiplier", () => {
    const html = renderToStaticMarkup(
      <EventBanner event={bonusEvent} error={false} />,
    );
    expect(html).toContain("BONUS DAY ×2 XP");
    expect(html).toContain("Today&#x27;s Event: ×2 XP — make it count!");
    expect(html).toContain("y2k-marching-ants");
    expect(html).toContain('data-testid="bonus-badge"');
  });

  it("hides the banner completely on error", () => {
    const html = renderToStaticMarkup(
      <EventBanner event={normalEvent} error={true} />,
    );
    expect(html).toBe("");
  });

  it("hides the banner when event is null", () => {
    const html = renderToStaticMarkup(
      <EventBanner event={null} error={false} />,
    );
    expect(html).toBe("");
  });

  it("stays dismissed when dismissed for the day in localStorage", () => {
    // Simulate window.localStorage having today's dismissal key
    const storageMock: Record<string, string> = { [todayKey]: "1" };
    const fakeLocalStorage = {
      getItem: (k: string) => storageMock[k] ?? null,
      setItem: (k: string, v: string) => {
        storageMock[k] = v;
      },
      removeItem: (k: string) => {
        delete storageMock[k];
      },
      clear: () => {
        Object.keys(storageMock).forEach((k) => delete storageMock[k]);
      },
      length: 1,
      key: () => null,
    };

    const hadWindow = "window" in globalThis;
    const oldWindow = (globalThis as unknown as { window: unknown }).window;
    (globalThis as unknown as { window: unknown }).window = {
      localStorage: fakeLocalStorage,
    };

    try {
      const html = renderToStaticMarkup(
        <EventBanner event={normalEvent} error={false} />,
      );
      expect(html).toBe("");
    } finally {
      if (hadWindow) {
        (globalThis as unknown as { window: unknown }).window = oldWindow;
      } else {
        delete (globalThis as unknown as { window?: unknown }).window;
      }
    }
  });
});

describe("AppShell", () => {
  function renderShell(role = "user", profile: Profile | null = mockProfile) {
    return renderToStaticMarkup(
      <AppShell
        role={role}
        profile={profile}
        profileError={!profile}
        event={bonusEvent}
        eventError={false}
      >
        <div>page content</div>
      </AppShell>,
    );
  }

  it("shows primary navigation, more destinations and progress above the event", () => {
    const html = renderShell();
    const primary = html.split("<details")[0]!;
    for (const page of ["map", "quests", "codelab", "leaderboard"]) {
      expect(primary).toContain(`href="/${page}"`);
    }
    expect(primary).toContain('aria-current="page"');
    const more = html.split('aria-label="more"')[1]?.split("</details>")[0];
    expect(more).toContain("more");
    for (const page of ["ctf", "side-quests", "discover"]) {
      expect(more).toContain(`href="/${page}"`);
    }
    expect(html).toContain("level 4");
    expect(html).toContain("1240 XP");
    expect(html).toMatch(/<\/header>.*BONUS DAY ×2 XP.*page content/);
  });

  it.each(["user", "contributor", "admin"])(
    "offers the right account actions for %s on desktop and mobile",
    (role) => {
      const html = renderShell(role);
      const account = html
        .split('aria-label="account menu"')[1]
        ?.split("</details>")[0];
      const mobile = html
        .split('aria-label="navigation menu"')[1]
        ?.split("</details>")[0];
      for (const panel of [account, mobile]) {
        expect(panel).toContain('href="/profile"');
        expect(panel).toContain("sign out");
        expect(panel?.includes('href="/contribute"')).toBe(role !== "user");
        expect(panel?.includes('href="/admin"')).toBe(role === "admin");
      }
      for (const page of [
        "map",
        "quests",
        "codelab",
        "leaderboard",
        "ctf",
        "side-quests",
        "discover",
      ]) {
        expect(mobile).toContain(`href="/${page}"`);
      }
    },
  );

  it("keeps account access on profile failure", () => {
    const html = renderShell("admin", null);
    expect(html).toContain("Your profile could not be loaded.");
    expect(html).toContain('href="/admin"');
    expect(html).toContain("sign out");
  });

  it("offers sign in and registration in the public header", () => {
    const html = renderToStaticMarkup(<MinimalHeader />);
    expect(html).toContain("redisethack");
    expect(html).toContain('href="/sign-in"');
    expect(html).toContain('href="/sign-up"');
  });
});
