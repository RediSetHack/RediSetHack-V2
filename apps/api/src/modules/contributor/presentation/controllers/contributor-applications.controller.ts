import { BadRequestException, Body, ConflictException, Controller, Get, NotFoundException, Param, ParseIntPipe, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiConflictResponse, ApiForbiddenResponse, ApiNotFoundResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  ApplyAsContributorSchema,
  ContributorApplicationDecisionSchema,
  ContributorApplicationReviewListSchema,
  ContributorApplicationSchema,
  MyContributorApplicationSchema,
  type ContributorApplication,
} from "@repo/contracts";
import type { ZodType } from "zod";

import { ApiZodResponse } from "../../../../swagger/api-zod-response.decorator.js";
import type { ClerkAuthenticatedUser } from "../../../auth/domain/ports/clerk-auth.port.js";
import { CurrentUser } from "../../../auth/presentation/decorators/current-user.decorator.js";
import { AdminGuard } from "../../../auth/presentation/guards/admin.guard.js";
import { ClerkAuthGuard } from "../../../auth/presentation/guards/clerk-auth.guard.js";
import { ContributorApplicationsUseCase } from "../../application/contributor-applications.use-case.js";
import { ApplicationConflictError, ApplicationNotFoundError } from "../../domain/errors.js";
import type { ApplicationRecord } from "../../domain/ports/application.repository.js";

const present = (a: ApplicationRecord): ContributorApplication => ({
  id: a.id,
  motivation: a.motivation,
  status: a.status,
  reviewNote: a.reviewNote,
  createdAt: a.createdAt.toISOString(),
  reviewedAt: a.reviewedAt?.toISOString() ?? null,
});

function parse<T>(schema: ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body);
  if (result.success) return result.data;
  throw new BadRequestException({
    message: "The application has validation problems",
    issues: result.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
  });
}

function translate(error: unknown): never {
  if (error instanceof ApplicationNotFoundError) throw new NotFoundException(error.message);
  if (error instanceof ApplicationConflictError) throw new ConflictException(error.message);
  throw error;
}

@ApiTags("Contributor Applications")
@Controller("v1/api/contributor/application")
@UseGuards(ClerkAuthGuard)
@ApiBearerAuth()
export class ContributorApplicationController {
  constructor(private readonly applications: ContributorApplicationsUseCase) {}

  @Get()
  @ApiOperation({ summary: "The caller's latest contributor application, or null." })
  @ApiZodResponse(MyContributorApplicationSchema)
  async mine(@CurrentUser() user: ClerkAuthenticatedUser) {
    const application = await this.applications.mine(user.id);
    return { application: application ? present(application) : null };
  }

  @Post()
  @ApiOperation({ summary: "Apply to become a contributor; an admin approves or rejects it." })
  @ApiZodResponse(ContributorApplicationSchema, { status: 201 })
  @ApiConflictResponse({ description: "Already a contributor, or an application is already pending." })
  async apply(@Body() body: unknown, @CurrentUser() user: ClerkAuthenticatedUser) {
    const input = parse(ApplyAsContributorSchema, body);
    try {
      return present(await this.applications.apply(user, input));
    } catch (error) {
      return translate(error);
    }
  }
}

@ApiTags("Admin Contributor Applications")
@Controller("v1/api/admin/contributor-applications")
@UseGuards(ClerkAuthGuard, AdminGuard)
@ApiBearerAuth()
@ApiForbiddenResponse({ description: "Admin privileges required." })
export class ContributorApplicationReviewController {
  constructor(private readonly applications: ContributorApplicationsUseCase) {}

  @Get()
  @ApiOperation({ summary: "Applications awaiting a decision, oldest first." })
  @ApiZodResponse(ContributorApplicationReviewListSchema)
  async pending() {
    return (await this.applications.pending()).map((a) => ({
      ...present(a),
      userId: a.userId,
      applicantName: a.applicantName,
      applicantEmail: a.applicantEmail,
    }));
  }

  @Post(":applicationId/decision")
  @ApiOperation({ summary: "Approve (grants the contributor role) or reject (note required)." })
  @ApiZodResponse(ContributorApplicationSchema, { status: 201 })
  @ApiNotFoundResponse({ description: "Application not found." })
  @ApiConflictResponse({ description: "Already decided." })
  async decide(@Param("applicationId", ParseIntPipe) id: number, @Body() body: unknown, @CurrentUser() user: ClerkAuthenticatedUser) {
    const input = parse(ContributorApplicationDecisionSchema, body);
    try {
      return present(await this.applications.decide(id, user.id, input));
    } catch (error) {
      return translate(error);
    }
  }
}
