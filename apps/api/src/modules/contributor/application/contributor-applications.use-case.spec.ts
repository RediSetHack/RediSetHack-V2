import { describe, expect, it, vi } from "vitest";

import type { UserRolePort } from "../../auth/domain/ports/user-role.port.js";
import { ApplicationConflictError, ApplicationNotFoundError } from "../domain/errors.js";
import type { ApplicationRecord, ApplicationRepository } from "../domain/ports/application.repository.js";
import { ContributorApplicationsUseCase } from "./contributor-applications.use-case.js";

const pending: ApplicationRecord = {
  id: 7,
  userId: "user_1",
  motivation: "I run a coding club and want to share lessons.",
  status: "pending",
  reviewerId: null,
  reviewNote: null,
  createdAt: new Date("2026-12-01T00:00:00Z"),
  reviewedAt: null,
};

function setup(overrides: Partial<ApplicationRepository> = {}) {
  const repo = {
    latestFor: vi.fn(),
    findById: vi.fn().mockResolvedValue(pending),
    create: vi.fn().mockResolvedValue(pending),
    pending: vi.fn(),
    decide: vi.fn(async (_id: number, reviewerId: string, decision: "approved" | "rejected", note: string | null) => ({ ...pending, status: decision, reviewerId, reviewNote: note, reviewedAt: new Date() })),
    ...overrides,
  };
  const roles = { grantContributor: vi.fn().mockResolvedValue(undefined) };
  return { repo, roles, useCase: new ContributorApplicationsUseCase(repo as ApplicationRepository, roles as UserRolePort) };
}

describe("ContributorApplicationsUseCase", () => {
  it("lets a plain user apply", async () => {
    const { repo, useCase } = setup();
    await expect(useCase.apply({ id: "user_1", role: "user" }, { motivation: pending.motivation })).resolves.toBe(pending);
    expect(repo.create).toHaveBeenCalledWith("user_1", pending.motivation);
  });

  it.each(["contributor", "admin"] as const)("refuses an application from a %s", async (role) => {
    const { repo, useCase } = setup();
    await expect(useCase.apply({ id: "user_1", role }, { motivation: pending.motivation })).rejects.toBeInstanceOf(ApplicationConflictError);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("refuses a second pending application", async () => {
    const { useCase } = setup({ create: vi.fn().mockResolvedValue(null) });
    await expect(useCase.apply({ id: "user_1", role: "user" }, { motivation: pending.motivation })).rejects.toBeInstanceOf(ApplicationConflictError);
  });

  it("grants the contributor role before recording an approval", async () => {
    const { repo, roles, useCase } = setup();
    const result = await useCase.decide(7, "admin_1", { decision: "approved", note: "" });
    expect(roles.grantContributor).toHaveBeenCalledWith("user_1");
    expect(roles.grantContributor.mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(repo.decide).mock.invocationCallOrder[0]!);
    expect(result).toMatchObject({ status: "approved", reviewerId: "admin_1", reviewNote: null });
  });

  it("leaves the application pending when granting the role fails", async () => {
    const { repo, roles, useCase } = setup();
    roles.grantContributor.mockRejectedValue(new Error("Clerk down"));
    await expect(useCase.decide(7, "admin_1", { decision: "approved", note: "" })).rejects.toThrow("Clerk down");
    expect(repo.decide).not.toHaveBeenCalled();
  });

  it("rejects without touching the role", async () => {
    const { roles, useCase } = setup();
    const result = await useCase.decide(7, "admin_1", { decision: "rejected", note: "Share a sample lesson first." });
    expect(roles.grantContributor).not.toHaveBeenCalled();
    expect(result).toMatchObject({ status: "rejected", reviewNote: "Share a sample lesson first." });
  });

  it("refuses to decide a missing or already-decided application", async () => {
    await expect(setup({ findById: vi.fn().mockResolvedValue(null) }).useCase.decide(1, "a", { decision: "approved", note: "" })).rejects.toBeInstanceOf(ApplicationNotFoundError);
    const decided = setup({ findById: vi.fn().mockResolvedValue({ ...pending, status: "rejected" }) });
    await expect(decided.useCase.decide(7, "a", { decision: "approved", note: "" })).rejects.toBeInstanceOf(ApplicationConflictError);
    expect(decided.roles.grantContributor).not.toHaveBeenCalled();
  });
});
