import { Module } from "@nestjs/common";

import { ContributorApplicationsUseCase } from "./application/contributor-applications.use-case.js";
import { ContributorDraftsUseCase } from "./application/contributor-drafts.use-case.js";
import { ApplicationRepository } from "./domain/ports/application.repository.js";
import { DraftRepository } from "./domain/ports/draft.repository.js";
import { DrizzleDraftRepository } from "./infrastructure/drizzle-draft.repository.js";
import { DrizzleApplicationRepository } from "./infrastructure/drizzle-application.repository.js";
import { ContributorApplicationController, ContributorApplicationReviewController } from "./presentation/controllers/contributor-applications.controller.js";
import { ContributorDraftsController } from "./presentation/controllers/contributor-drafts.controller.js";
import { ContributorReviewController } from "./presentation/controllers/contributor-review.controller.js";
import { ContributorGuard } from "./presentation/guards/contributor.guard.js";

@Module({
  controllers: [ContributorDraftsController, ContributorReviewController, ContributorApplicationController, ContributorApplicationReviewController],
  providers: [{ provide: DraftRepository, useClass: DrizzleDraftRepository }, ContributorDraftsUseCase, ContributorGuard, { provide: ApplicationRepository, useClass: DrizzleApplicationRepository }, ContributorApplicationsUseCase],
})
export class ContributorModule {}
