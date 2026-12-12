import type { IncomingMessage } from 'node:http';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createDb, users, type Database } from '@repo/db';
import { ContributorApplicationReviewListSchema, ContributorApplicationSchema, MyContributorApplicationSchema } from '@repo/contracts';
import { AppModule } from '../../app.module.js';
import { ClerkAuthPort } from '../auth/domain/ports/clerk-auth.port.js';
import { UserRolePort } from '../auth/domain/ports/user-role.port.js';

const databaseUrl = process.env.DATABASE_URL;

describe.skipIf(!databaseUrl)('Contributor applications through HTTP with PostgreSQL', () => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const [applicant, rejected, contributor, admin] = ['a', 'r', 'c', 'adm'].map((n) => `ca-${n}-${suffix}`) as [string, string, string, string];
  const roles: Record<string, 'contributor' | 'user' | 'admin'> = { [applicant]: 'user', [rejected]: 'user', [contributor]: 'contributor', [admin]: 'admin' };
  const grantContributor = vi.fn(async (_userId: string) => undefined);
  let app: INestApplication;
  let database: Database;
  const as = (id: string) => ({ authorization: `Bearer ${id}` });
  const http = () => request(app.getHttpServer());
  const mine = '/v1/api/contributor/application';
  const admin_ = (path = '') => `/v1/api/admin/contributor-applications${path}`;
  const motivation = 'I mentor students in my school coding club.';

  beforeAll(async () => {
    database = createDb(databaseUrl!);
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ClerkAuthPort)
      .useValue({
        authenticate: async (req: IncomingMessage) => {
          const id = req.headers.authorization?.replace('Bearer ', '');
          return id && id in roles ? { id, email: `${id}@example.test`, name: id, role: roles[id] } : null;
        },
      })
      .overrideProvider(UserRolePort)
      .useValue({ grantContributor })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
    await app.init();
    await database.insert(users).values(Object.keys(roles).map((id) => ({ id, email: `${id}@example.test`, name: id })));
  });

  afterAll(async () => {
    await app?.close();
    if (database) {
      for (const id of Object.keys(roles)) await database.delete(users).where(eq(users.id, id)); // cascades applications
      await (database as unknown as { $client: { end(): Promise<void> } }).$client.end();
    }
  });

  it('lets a learner apply once, and an admin approve it, granting the role', async () => {
    expect(MyContributorApplicationSchema.parse((await http().get(mine).set(as(applicant)).expect(200)).body).application).toBeNull();

    await http().post(mine).set(as(applicant)).send({ motivation: 'short' }).expect(400);
    const created = ContributorApplicationSchema.parse((await http().post(mine).set(as(applicant)).send({ motivation }).expect(201)).body);
    expect(created.status).toBe('pending');
    await http().post(mine).set(as(applicant)).send({ motivation }).expect(409);

    const queue = ContributorApplicationReviewListSchema.parse((await http().get(admin_()).set(as(admin)).expect(200)).body);
    expect(queue.find((a) => a.id === created.id)).toMatchObject({ userId: applicant, applicantEmail: `${applicant}@example.test` });

    await http().post(admin_(`/${created.id}/decision`)).set(as(applicant)).send({ decision: 'approved' }).expect(403);
    const approved = ContributorApplicationSchema.parse((await http().post(admin_(`/${created.id}/decision`)).set(as(admin)).send({ decision: 'approved' }).expect(201)).body);
    expect(approved.status).toBe('approved');
    expect(grantContributor).toHaveBeenCalledWith(applicant);
    await http().post(admin_(`/${created.id}/decision`)).set(as(admin)).send({ decision: 'rejected', note: 'late' }).expect(409);

    expect((await http().get(mine).set(as(applicant)).expect(200)).body.application).toMatchObject({ id: created.id, status: 'approved' });
  });

  it('requires a note to reject, and lets the learner reapply afterwards', async () => {
    const created = (await http().post(mine).set(as(rejected)).send({ motivation }).expect(201)).body;
    await http().post(admin_(`/${created.id}/decision`)).set(as(admin)).send({ decision: 'rejected' }).expect(400);
    grantContributor.mockClear();
    await http().post(admin_(`/${created.id}/decision`)).set(as(admin)).send({ decision: 'rejected', note: 'Share a sample lesson.' }).expect(201);
    expect(grantContributor).not.toHaveBeenCalled();
    expect((await http().get(mine).set(as(rejected)).expect(200)).body.application).toMatchObject({ status: 'rejected', reviewNote: 'Share a sample lesson.' });
    await http().post(mine).set(as(rejected)).send({ motivation }).expect(201);
  });

  it('refuses applications from existing contributors and admins', async () => {
    await http().post(mine).set(as(contributor)).send({ motivation }).expect(409);
    await http().post(mine).set(as(admin)).send({ motivation }).expect(409);
  });
});
