import type { IncomingMessage } from 'node:http';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { and, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, ctfChallenges, questOptions, questQuestions, quests, regions, stages, users, zones, type Database } from '@repo/db';
import { BulkApprovalResultsSchema, ContributorDraftSchema, ContributorReviewSchema } from '@repo/contracts';
import { AppModule } from '../../app.module.js';
import { ClerkAuthPort } from '../auth/domain/ports/clerk-auth.port.js';

const databaseUrl = process.env.DATABASE_URL;

describe.skipIf(!databaseUrl)('Zone, Quest and CTF contributor drafts with PostgreSQL', () => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const owner = `dk-owner-${suffix}`;
  const reviewer = `dk-reviewer-${suffix}`;
  const roles: Record<string, 'contributor' | 'admin'> = { [owner]: 'contributor', [reviewer]: 'admin' };
  let app: INestApplication;
  let database: Database;
  let regionId: number;
  let stageId: number;
  const as = (id: string) => ({ authorization: `Bearer ${id}` });
  const http = () => request(app.getHttpServer());
  const api = (path = '') => `/v1/api/contributor/drafts${path}`;
  const review = (id: number, path = '') => `/v1/api/admin/contributor-drafts/${id}${path}`;

  const approve = async (draft: { id: number; revision: number }) => {
    await http().post(api(`/${draft.id}/submit`)).set(as(owner)).send({ revision: draft.revision }).expect(201);
    return (await http().post(review(draft.id, '/review')).set(as(reviewer)).send({ decision: 'approved', reason: 'Looks good' }).expect(201)).body as { publishedId: number };
  };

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
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
    await app.init();
    await database.insert(users).values(Object.keys(roles).map((id) => ({ id, email: `${id}@example.test`, name: id })));
    const [region] = await database.insert(regions).values({ name: 'DK', slug: `dk-${suffix}` }).returning();
    regionId = region!.id;
    const [zone] = await database.insert(zones).values({ regionId, name: 'DK', slug: `dk-${suffix}` }).returning();
    const [stage] = await database.insert(stages).values({ zoneId: zone!.id, title: 'DK', slug: `dk-${suffix}` }).returning();
    stageId = stage!.id;
  });

  afterAll(async () => {
    await app?.close();
    if (database) {
      await database.delete(regions).where(eq(regions.id, regionId)); // cascades zones, stages, quests, challenges and drafts
      for (const id of Object.keys(roles)) await database.delete(users).where(eq(users.id, id));
      await (database as unknown as { $client: { end(): Promise<void> } }).$client.end();
    }
  });

  it('publishes an approved Zone draft into the region', async () => {
    const draft = ContributorDraftSchema.parse((await http().post(api()).set(as(owner)).send({ kind: 'zone', regionId, title: 'Graphs', description: 'BFS and DFS' }).expect(201)).body);
    expect(draft).toMatchObject({ kind: 'zone', regionId, description: 'BFS and DFS' });
    const { publishedId } = await approve(draft);
    const [zone] = await database.select().from(zones).where(eq(zones.id, publishedId));
    expect(zone).toMatchObject({ regionId, name: 'Graphs', description: 'BFS and DFS' });
  });

  it('publishes an approved Quest draft with its questions and correct answers', async () => {
    const questions = [{ id: 'q1', prompt: '2 + 2?', options: [{ id: 'a', text: '4' }, { id: 'b', text: '5' }], correctOptionId: 'a' }];
    const draft = (await http().post(api()).set(as(owner)).send({ kind: 'quest', stageId, title: 'Maths', timeLimitSeconds: 60, passingScore: 50, questions }).expect(201)).body;
    const { publishedId } = await approve(draft);
    const [quest] = await database.select().from(quests).where(eq(quests.id, publishedId));
    expect(quest).toMatchObject({ stageId, title: 'Maths', passingScore: 50, xpReward: 0 });
    const [question] = await database.select().from(questQuestions).where(eq(questQuestions.questId, publishedId));
    const [correct] = await database.select().from(questOptions).where(and(eq(questOptions.questionId, question!.id), eq(questOptions.isCorrect, true)));
    expect(correct?.text).toBe('4');
  });

  it('never returns a CTF flag, keeps it across edits, and publishes its hash', async () => {
    const ctf = { kind: 'ctf', title: 'Hidden', category: 'web', difficulty: 'beginner', brief: 'Find the comment.', artifactName: 'page.html', artifact: '<!-- FLAG{x} -->' };
    const created = (await http().post(api()).set(as(owner)).send({ ...ctf, stageId, flag: 'FLAG{x}' }).expect(201)).body;
    expect(JSON.stringify(created)).not.toMatch(/flag(Hash)?"/i);
    const edited = (await http().put(api(`/${created.id}`)).set(as(owner)).send({ ...ctf, title: 'Hidden 2', revision: 1 }).expect(200)).body;
    const queued = ContributorReviewSchema.parse((await http().post(api(`/${edited.id}/submit`)).set(as(owner)).send({ revision: 2 }).expect(201)).body && (await http().get(review(edited.id)).set(as(reviewer)).expect(200)).body);
    expect(queued).toMatchObject({ kind: 'ctf', title: 'Hidden 2', ownerId: owner });
    const { publishedId } = (await http().post(review(edited.id, '/review')).set(as(reviewer)).send({ decision: 'approved', reason: 'Looks good' }).expect(201)).body;
    const [challenge] = await database.select().from(ctfChallenges).where(eq(ctfChallenges.id, publishedId));
    expect(challenge).toMatchObject({ stageId, title: 'Hidden 2' });

    const solved = await http().post(`/v1/api/ctf/challenges/${publishedId}/attempts`).set(as(owner)).send({ flag: 'FLAG{x}' });
    expect(solved.body).toMatchObject({ correct: true });
  });

  it('rejects a kind switch on edit and a missing parent', async () => {
    const draft = (await http().post(api()).set(as(owner)).send({ kind: 'zone', regionId, title: 'Trees' }).expect(201)).body;
    await http().put(api(`/${draft.id}`)).set(as(owner)).send({ kind: 'stage', title: 'Trees', lessonContent: [], revision: 1 }).expect(400);
    await http().post(api()).set(as(owner)).send({ kind: 'quest', stageId: 999_999_999, title: 'X', timeLimitSeconds: 60, passingScore: 50, questions: [] }).expect(400);
    await http().post(api()).set(as(owner)).send({ kind: 'zone', regionId: 999_999_999, title: 'X' }).expect(404);
  });

  it('keeps submitted drafts pending when their parents close before bulk approval', async () => {
    const questions = [{ id: 'q', prompt: 'Choose', options: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }], correctOptionId: 'a' }];
    const proposals = [
      { kind: 'zone', regionId, title: 'Graphs' },
      { kind: 'quest', stageId, title: 'Quiz', timeLimitSeconds: 60, passingScore: 50, questions },
      { kind: 'ctf', stageId, title: 'Hidden', category: 'web', difficulty: 'beginner', brief: 'Find it', artifactName: 'page', artifact: 'secret', flag: 'secret' },
    ];
    const draftIds: number[] = [];
    for (const proposal of proposals) {
      const { body } = await http().post(api()).set(as(owner)).send(proposal).expect(201);
      await http().post(api(`/${body.id}/submit`)).set(as(owner)).send({ revision: 1 }).expect(201);
      draftIds.push(body.id);
    }
    await database.update(regions).set({ archivedAt: new Date() }).where(eq(regions.id, regionId));
    const result = await http().post('/v1/api/admin/contributor-drafts/bulk-approve').set(as(reviewer))
      .send({ draftIds, reason: 'Ready' }).expect(201);
    expect(BulkApprovalResultsSchema.parse(result.body)).toMatchObject(
      draftIds.map(draftId => ({ draftId, status: 'failed', reason: expect.stringContaining('archived') })),
    );
    for (const id of draftIds) {
      const draft = await http().get(review(id)).set(as(reviewer)).expect(200);
      expect(draft.body.status).toBe('submitted');
    }
  });
});
