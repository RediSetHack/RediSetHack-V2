import { describe, expect, it, vi } from "vitest";

import { ClerkUserRoleService, type ClerkUserRoleClient } from "./clerk-user-role.service.js";

function client(role: unknown) {
  const users = {
    getUser: vi.fn().mockResolvedValue({ publicMetadata: role === undefined ? {} : { role } }),
    updateUserMetadata: vi.fn().mockResolvedValue({}),
  };
  return { users } as unknown as ClerkUserRoleClient & { users: typeof users };
}

describe("ClerkUserRoleService.grantContributor", () => {
  it("sets publicMetadata.role to contributor for a plain user", async () => {
    const clerk = client(undefined);
    await new ClerkUserRoleService(clerk).grantContributor("user_1");
    expect(clerk.users.updateUserMetadata).toHaveBeenCalledWith("user_1", { publicMetadata: { role: "contributor" } });
  });

  it.each(["admin", "contributor"])("leaves an existing %s role untouched", async (role) => {
    const clerk = client(role);
    await new ClerkUserRoleService(clerk).grantContributor("user_1");
    expect(clerk.users.updateUserMetadata).not.toHaveBeenCalled();
  });
});
