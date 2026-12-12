import { Inject, Injectable } from "@nestjs/common";
import type { ClerkClient } from "@clerk/backend";

import { roleFromPublicMetadata } from "../domain/role.js";
import { UserRolePort } from "../domain/ports/user-role.port.js";
import { CLERK_CLIENT } from "./clerk-auth.service.js";

export type ClerkUserRoleClient = { users: Pick<ClerkClient["users"], "getUser" | "updateUserMetadata"> };

@Injectable()
export class ClerkUserRoleService implements UserRolePort {
  constructor(@Inject(CLERK_CLIENT) private readonly clerk: ClerkUserRoleClient) {}

  async grantContributor(userId: string): Promise<void> {
    const user = await this.clerk.users.getUser(userId);
    if (roleFromPublicMetadata(user.publicMetadata) !== "user") return;
    // Clerk deep-merges metadata, so other publicMetadata keys survive.
    await this.clerk.users.updateUserMetadata(userId, { publicMetadata: { role: "contributor" } });
  }
}
