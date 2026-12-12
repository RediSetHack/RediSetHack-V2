/** Writes a user's trusted role (Clerk `publicMetadata.role`). */
export abstract class UserRolePort {
  /** Makes the user a contributor; idempotent, and never demotes an admin. */
  abstract grantContributor(userId: string): Promise<void>;
}
