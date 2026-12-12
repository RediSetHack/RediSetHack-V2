import { Inject, Injectable } from "@nestjs/common";
import { and, asc, desc, eq } from "drizzle-orm";
import { type Database, contributorApplications, users } from "@repo/db";

import { DB } from "../../../database/database.module.js";
import { ApplicationRepository, type ApplicationRecord, type PendingApplicationRecord } from "../domain/ports/application.repository.js";

const toRecord = (row: typeof contributorApplications.$inferSelect): ApplicationRecord => ({
  ...row,
  status: row.status as ApplicationRecord["status"],
});

/** Postgres unique_violation, possibly wrapped by drizzle's query error. */
function isUniqueViolation(error: unknown): boolean {
  const code = (e: unknown) => (e && typeof e === "object" && "code" in e ? e.code : undefined);
  return code(error) === "23505" || (error instanceof Error && code(error.cause) === "23505");
}

@Injectable()
export class DrizzleApplicationRepository implements ApplicationRepository {
  constructor(@Inject(DB) private readonly database: Database) {}

  async latestFor(userId: string): Promise<ApplicationRecord | null> {
    const [row] = await this.database
      .select()
      .from(contributorApplications)
      .where(eq(contributorApplications.userId, userId))
      .orderBy(desc(contributorApplications.id))
      .limit(1);
    return row ? toRecord(row) : null;
  }

  async findById(id: number): Promise<ApplicationRecord | null> {
    const [row] = await this.database.select().from(contributorApplications).where(eq(contributorApplications.id, id));
    return row ? toRecord(row) : null;
  }

  async create(userId: string, motivation: string): Promise<ApplicationRecord | null> {
    try {
      const [row] = await this.database.insert(contributorApplications).values({ userId, motivation }).returning();
      return toRecord(row!);
    } catch (error) {
      if (isUniqueViolation(error)) return null;
      throw error;
    }
  }

  async pending(): Promise<PendingApplicationRecord[]> {
    const rows = await this.database
      .select({ application: contributorApplications, applicantName: users.name, applicantEmail: users.email })
      .from(contributorApplications)
      .innerJoin(users, eq(users.id, contributorApplications.userId))
      .where(eq(contributorApplications.status, "pending"))
      .orderBy(asc(contributorApplications.id));
    return rows.map((r) => ({ ...toRecord(r.application), applicantName: r.applicantName, applicantEmail: r.applicantEmail }));
  }

  async decide(id: number, reviewerId: string, decision: "approved" | "rejected", note: string | null): Promise<ApplicationRecord | null> {
    const [row] = await this.database
      .update(contributorApplications)
      .set({ status: decision, reviewerId, reviewNote: note, reviewedAt: new Date() })
      .where(and(eq(contributorApplications.id, id), eq(contributorApplications.status, "pending")))
      .returning();
    return row ? toRecord(row) : null;
  }
}
