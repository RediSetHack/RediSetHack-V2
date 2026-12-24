import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import QuestSessionPage from "./page";

vi.mock("@clerk/nextjs/server", () => ({
  auth: async () => ({ getToken: async () => "token" }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  startQuestSession: vi.fn().mockRejectedValue(new Error("Network failure")),
}));

it("offers a retry when the quest session could not be started", async () => {
  const page = await QuestSessionPage({
    params: Promise.resolve({ questId: "1" }),
  });
  const markup = renderToStaticMarkup(page);
  expect(markup).toContain("This Quest could not be started");
  expect(markup).toMatch(/<button\b[^>]*>try again<\/button>/i);
});
