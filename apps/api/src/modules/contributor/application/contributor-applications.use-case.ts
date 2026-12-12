import { Injectable } from "@nestjs/common";
import type { ApplyAsContributor, ContributorApplicationDecision } from "@repo/contracts";

import type { UserRole } from "../../auth/domain/entities/user.entity.js";
import { UserRolePort } from "../../auth/domain/ports/user-role.port.js";
import { ApplicationConflictError, ApplicationNotFoundError } from "../domain/errors.js";
import { ApplicationRepository, type ApplicationRecord, type PendingApplicationRecord } from "../domain/ports/application.repository.js";

@Injectable()
export class ContributorApplicationsUseCase {
  constructor(
    private readonly applications: ApplicationRepository,
    private readonly roles: UserRolePort,
  ) {}

  mine(userId: string): Promise<ApplicationRecord | null> {
    return this.applications.latestFor(userId);
  }

  async apply(user: { id: string; role: UserRole }, input: ApplyAsContributor): Promise<ApplicationRecord> {
    if (user.role !== "user") throw new ApplicationConflictError("You already have contributor access");
    const created = await this.applications.create(user.id, input.motivation);
    if (!created) throw new ApplicationConflictError("You already have an application awaiting review");
    return created;
  }

  pending(): Promise<PendingApplicationRecord[]> {
    return this.applications.pending();
  }

  async decide(id: number, reviewerId: string, input: ContributorApplicationDecision): Promise<ApplicationRecord> {
    const application = await this.applications.findById(id);
    if (!application) throw new ApplicationNotFoundError();
    if (application.status !== "pending") throw new ApplicationConflictError("This application has already been decided");
    // Grant first: it is idempotent, so if recording the decision fails the application stays pending and can be retried.
    if (input.decision === "approved") await this.roles.grantContributor(application.userId);
    const decided = await this.applications.decide(id, reviewerId, input.decision, input.note || null);
    if (!decided) throw new ApplicationConflictError("This application has already been decided");
    return decided;
  }
}
