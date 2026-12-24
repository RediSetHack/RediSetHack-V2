import type { IncomingMessage } from 'node:http';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { contributorDrafts, contributorDraftReviews, createDb, deletedUsers, questOptions, questQuestions, quests, readingSessions, regions, stages, users, zones, type Database } from '@repo/db';
import { BulkApprovalResultsSchema, ContributorDraftListResponseSchema, ContributorDraftReviewListSchema, ContributorDraftSchema, ContributorReviewQueueSchema, DiscoveryResponseSchema } from '@repo/contracts';
import { AppModule } from '../../app.module.js';
import { ClerkAuthPort } from '../auth/domain/ports/clerk-auth.port.js';
import { DrizzleUserRepository } from '../auth/infrastructure/drizzle-user.repository.js';

const databaseUrl = process.env.DATABASE_URL;

describe.skipIf(!databaseUrl)('Contributor drafts through HTTP with PostgreSQL', () => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const [owner, other, learner, reviewer] = ['o', 'p', 'l', 'r'].map((n) => `cd-${n}-${suffix}`) as [string, string, string, string];
  const deletedReviewer = `cd-deleted-reviewer-${suffix}`;
  const roles: Record<string, 'contributor' | 'user' | 'admin'> = { [owner]: 'contributor', [other]: 'contributor', [learner]: 'user', [reviewer]: 'admin', [deletedReviewer]: 'admin' };
  let app: INestApplication;
  let database: Database;
  let regionId: number;
  let zoneId: number;
  const as = (id: string) => ({ authorization: `Bearer ${id}` });
  const http = () => request(app.getHttpServer());
  const api = (path = '') => `/v1/api/contributor/drafts${path}`;
  const body = { title: 'Loops', lessonContent: [{ type: 'text', content: 'Hello' }] };
  const create = async (extra = {}) => (await http().post(api()).set(as(owner)).send({ zoneId, ...body, ...extra }).expect(201)).body;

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
    const [region] = await database.insert(regions).values({ name: 'CD', slug: `cd-${suffix}` }).returning();
    regionId = region!.id;
    const [zone] = await database.insert(zones).values({ regionId, name: 'CD', slug: `cd-${suffix}` }).returning();
    zoneId = zone!.id;
  });

  afterAll(async () => {
    await app?.close();
    if (database) {
      await database.delete(regions).where(eq(regions.id, regionId)); // cascades zones and drafts
      for (const id of Object.keys(roles)) {
        await database.delete(users).where(eq(users.id, id));
        await database.delete(deletedUsers).where(eq(deletedUsers.id, id));
      }
      await (database as unknown as { $client: { end(): Promise<void> } }).$client.end();
    }
  });

  it('lets the owner create, list, revise and submit a draft; submitted revisions are immutable', async () => {
    const draft = ContributorDraftSchema.parse(await create());
    expect(draft).toMatchObject({ status: 'draft', revision: 1, submittedRevision: null, zoneId });

    const list = await http().get(api()).set(as(owner)).expect(200);
    expect(ContributorDraftListResponseSchema.parse(list.body).map((d) => d.id)).toContain(draft.id);

    const revised = await http().put(api(`/${draft.id}`)).set(as(owner)).send({ revision: 1, title: 'Loops 2', lessonContent: body.lessonContent }).expect(200);
    expect(ContributorDraftSchema.parse(revised.body)).toMatchObject({ title: 'Loops 2', revision: 2 });

    const submitted = await http().post(api(`/${draft.id}/submit`)).set(as(owner)).send({ revision: 2 }).expect(201);
    expect(ContributorDraftSchema.parse(submitted.body)).toMatchObject({ status: 'submitted', revision: 2, submittedRevision: 2 });

    await http().put(api(`/${draft.id}`)).set(as(owner)).send({ revision: 2, ...body }).expect(409);
    await http().post(api(`/${draft.id}/submit`)).set(as(owner)).send({ revision: 2 }).expect(409);
    const [row] = await database.select().from(contributorDrafts).where(eq(contributorDrafts.id, draft.id));
    expect(row).toMatchObject({ title: 'Loops 2', revision: 2, status: 'submitted' });
  });

  it('denies other contributors and learners, and never exposes drafts to learner APIs', async () => {
    const draft = await create({ title: 'Secret draft title' });
    await http().get(api(`/${draft.id}`)).set(as(other)).expect(403);
    await http().put(api(`/${draft.id}`)).set(as(other)).send({ revision: 1, ...body }).expect(403);
    await http().post(api(`/${draft.id}/submit`)).set(as(other)).send({ revision: 1 }).expect(403);
    expect((await http().get(api()).set(as(other)).expect(200)).body).toEqual([]);
    await http().get(api()).set(as(learner)).expect(403);
    await http().get(api()).expect(401);

    const stages = await http().get(`/v1/api/zones/${zoneId}/stages`).set(as(learner));
    expect(JSON.stringify(stages.body)).not.toContain('Secret draft title');
    expect([404, 200]).toContain(stages.status);
  });

  it('rejects a stale revision and lets only one of two concurrent writes win', async () => {
    const draft = await create();
    await http().put(api(`/${draft.id}`)).set(as(owner)).send({ revision: 1, ...body }).expect(200);
    await http().put(api(`/${draft.id}`)).set(as(owner)).send({ revision: 1, ...body }).expect(409);
    await http().post(api(`/${draft.id}/submit`)).set(as(owner)).send({ revision: 1 }).expect(409);

    const racing = await create();
    const results = await Promise.all([
      http().put(api(`/${racing.id}`)).set(as(owner)).send({ revision: 1, ...body }),
      http().put(api(`/${racing.id}`)).set(as(owner)).send({ revision: 1, ...body }),
      http().post(api(`/${racing.id}/submit`)).set(as(owner)).send({ revision: 1 }),
    ]);
    expect(results.filter((r) => r.status < 300)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(2);
  });

  it('freezes proposed rewards and Quests for review without exposing them to learners', async () => {
    const quest = {
      title: 'Private quiz ' + suffix, description: 'Review only', timeLimitSeconds: 90, passingScore: 70, xpReward: 200,
      questions: [{ id: 'q', prompt: 'Private prompt ' + suffix, options: [{ id: 'a', text: 'Yes' }, { id: 'b', text: 'No' }], correctOptionId: 'a' }],
    };
    const proposal = { xpReward: 100, quests: [quest] };
    const draft = await create();
    expect(draft).toMatchObject({ xpReward: 0, quests: [] });
    const edit = (revision: number) => http().put(api(`/${draft.id}`)).set(as(owner)).send({ revision, ...body, ...proposal });
    expect((await edit(1).expect(200)).body).toMatchObject({ ...proposal, revision: 2 });
    await edit(1).expect(409);
    await http().post(api(`/${draft.id}/submit`)).set(as(owner)).send({ revision: 2 }).expect(201);
    await edit(2).expect(409);
    const detail = await http().get(`/v1/api/admin/contributor-drafts/${draft.id}`).set(as(reviewer)).expect(200);
    expect(detail.body).toMatchObject(proposal);
    for (const path of ['/v1/api/quests', '/v1/api/discover', `/v1/api/zones/${zoneId}/stages`]) {
      const response = await http().get(path).set(as(learner)).expect(200);
      expect(response.text).not.toContain(quest.title);
      expect(response.text).not.toContain(quest.questions[0]!.prompt);
    }
    await http().post(`/v1/api/admin/contributor-drafts/${draft.id}/review`).set(as(reviewer))
      .send({ decision: 'revision-needed', reason: 'Change the reward.' }).expect(201);
    const changed = await http().put(api(`/${draft.id}`)).set(as(owner)).send({ revision: 2, ...body, xpReward: 5, quests: [] }).expect(200);
    expect(changed.body).toMatchObject({ revision: 3, xpReward: 5, quests: [] });
    const history = await http().get(api(`/${draft.id}/reviews`)).set(as(owner)).expect(200);
    expect(ContributorDraftReviewListSchema.parse(history.body)).toMatchObject([{ ...proposal, revision: 2 }]);
  });

  it('gives field-level validation feedback and keeps parents consistent', async () => {
    const bad = await http().post(api()).set(as(owner)).send({ zoneId, title: ' ', lessonContent: [{ type: 'text', content: '' }, { type: 'image', url: 'x', alt: '' }] }).expect(400);
    expect(bad.body.issues.map((i: { path: string }) => i.path)).toEqual(expect.arrayContaining(['title', 'lessonContent.0.content']));
    await http().post(api()).set(as(owner)).send({ zoneId: 999999999, ...body }).expect(404);
    const exercise = [{ type: 'exercise', prompt: 'Do it', language: 'python', starterCode: '', activityId: 999999999 }];
    await http().post(api()).set(as(owner)).send({ zoneId, title: 'T', lessonContent: exercise }).expect(400);
  });

  it('rejects a Stage draft when its selected Zone has since been archived', async () => {
    const [chosen] = await database.insert(zones).values({ regionId, name: 'Retired', slug: `retired-${suffix}` }).returning();
    await database.update(zones).set({ archivedAt: new Date() }).where(eq(zones.id, chosen!.id));

    const response = await http().post(api()).set(as(owner)).send({ zoneId: chosen!.id, ...body }).expect(404);
    expect(response.body.message).toContain('archived');
  });

  it('reviews one submitted revision, publishes it to learners, and unpublishes without deleting learner history', async () => {
    const draft = await create();
    await http().post(api(`/${draft.id}/submit`)).set(as(owner)).send({ revision: 1 }).expect(201);

    const queue = await http().get('/v1/api/admin/contributor-drafts/queue').set(as(reviewer)).expect(200);
    expect(ContributorReviewQueueSchema.parse(queue.body).map((item) => item.id)).toContain(draft.id);
    await http().get('/v1/api/admin/contributor-drafts/queue').set(as(owner)).expect(403);
    await http().get(`/v1/api/zones/${zoneId}/stages`).set(as(learner)).expect(200).then((response) => {
      expect(response.body).toEqual([]);
    });
    const discoverBeforeReview = await http().get('/v1/api/discover').set(as(learner)).expect(200);
    expect(JSON.stringify(discoverBeforeReview.body)).not.toContain(draft.title);

    const requested = await http().post(`/v1/api/admin/contributor-drafts/${draft.id}/review`).set(as(reviewer)).send({ decision: 'revision-needed', reason: 'Clarify the example.' }).expect(201);
    expect(requested.body).toMatchObject({ draftId: draft.id, revision: 1, decision: 'revision-needed', reviewerId: reviewer, reason: 'Clarify the example.' });
    const reopened = await http().put(api(`/${draft.id}`)).set(as(owner)).send({ revision: 1, title: 'Loops revised', lessonContent: body.lessonContent }).expect(200);
    expect(reopened.body).toMatchObject({ status: 'draft', revision: 2, submittedRevision: null });
    await http().post(api(`/${draft.id}/submit`)).set(as(owner)).send({ revision: 2 }).expect(201);
    const discoverBeforeApproval = await http().get('/v1/api/discover').set(as(learner)).expect(200);
    expect(JSON.stringify(discoverBeforeApproval.body)).not.toContain('Loops revised');

    const approved = await http().post(`/v1/api/admin/contributor-drafts/${draft.id}/review`).set(as(reviewer)).send({ decision: 'approved', reason: 'Ready for learners.' }).expect(201);
    expect(approved.body).toMatchObject({ revision: 2, title: 'Loops revised', decision: 'approved', publishedStageId: expect.any(Number) });
    expect(await database.select().from(quests).where(eq(quests.stageId, approved.body.publishedStageId))).toHaveLength(0);
    const discoverAfterApproval = await http().get('/v1/api/discover').set(as(learner)).expect(200);
    const discoveredPublished = DiscoveryResponseSchema.parse(discoverAfterApproval.body).find((i) => i.kind === 'stage' && i.title === 'Loops revised');
    expect(discoveredPublished).toBeDefined();
    expect((discoveredPublished as Record<string, unknown>).lessonContent).toBeUndefined();
    const zoneStagesAfterApproval = await http().get(`/v1/api/zones/${zoneId}/stages`).set(as(learner)).expect(200);
    expect(zoneStagesAfterApproval.body.map((s: { title: string }) => s.title)).toContain('Loops revised');
    await http().put(api(`/${draft.id}`)).set(as(owner)).send({ revision: 2, ...body }).expect(409);
    const lesson = await http().get(`/v1/api/stages/${approved.body.publishedStageId}/lesson`).set(as(learner)).expect(200);
    expect(lesson.body).toMatchObject({ title: 'Loops revised', blocks: body.lessonContent });
    const [reading] = await database.select().from(readingSessions).where(eq(readingSessions.stageId, approved.body.publishedStageId));
    expect(reading).toBeDefined();

    await http().post(`/v1/api/admin/contributor-drafts/${draft.id}/unpublish`).set(as(reviewer)).send({ reason: 'Policy update.' }).expect(201);
    const discoverAfterUnpublish = await http().get('/v1/api/discover').set(as(learner)).expect(200);
    expect(JSON.stringify(discoverAfterUnpublish.body)).not.toContain('Loops revised');
    await http().get(`/v1/api/zones/${zoneId}/stages`).set(as(learner)).expect(200).then((response) => expect(response.body).toEqual([]));
    await http().get(`/v1/api/stages/${approved.body.publishedStageId}/lesson`).set(as(learner)).expect(403);
    const [retained] = await database.select().from(readingSessions).where(eq(readingSessions.stageId, approved.body.publishedStageId));
    expect(retained?.id).toBe(reading?.id);
    const history = await http().get(api(`/${draft.id}/reviews`)).set(as(owner)).expect(200);
    expect(ContributorDraftReviewListSchema.parse(history.body).map((item) => item.decision)).toEqual(['revision-needed', 'approved', 'unpublished']);
    await http().post(`/v1/api/admin/contributor-drafts/${draft.id}/review`).set(as(reviewer)).send({ decision: 'approved', reason: '' }).expect(400);
    expect(await database.select().from(contributorDraftReviews).where(eq(contributorDraftReviews.draftId, draft.id))).toHaveLength(3);
    expect(await database.select().from(stages).where(eq(stages.id, approved.body.publishedStageId))).toHaveLength(1);
  });

  it("deletes a reviewer while preserving the other contributor's moderation history", async () => {
    const draft = await create({ title: 'Retained moderation snapshot' });
    await http().post(api(`/${draft.id}/submit`)).set(as(owner)).send({ revision: 1 }).expect(201);
    const reviewed = await http().post(`/v1/api/admin/contributor-drafts/${draft.id}/review`)
      .set(as(deletedReviewer)).send({ decision: 'rejected', reason: 'Outside the curriculum.' }).expect(201);

    const accounts = new DrizzleUserRepository(database);
    await accounts.deleteUser(deletedReviewer);
    await accounts.deleteUser(deletedReviewer);

    expect(await database.select().from(users).where(eq(users.id, deletedReviewer))).toEqual([]);
    expect(await database.select().from(deletedUsers).where(eq(deletedUsers.id, deletedReviewer))).toEqual([{ id: deletedReviewer }]);
    expect(await database.select().from(contributorDrafts).where(eq(contributorDrafts.id, draft.id))).toHaveLength(1);
    const history = await http().get(api(`/${draft.id}/reviews`)).set(as(owner)).expect(200);
    expect(ContributorDraftReviewListSchema.parse(history.body)).toEqual([{ ...reviewed.body, reviewerId: null }]);
    await http().get('/v1/api/admin/contributor-drafts/queue').set(as(deletedReviewer)).expect(401);
  });

  it('allows moderators to reject submissions without publishing them', async () => {
    const draft = await create({ title: 'Rejected discovery draft' });
    await http().post(api(`/${draft.id}/submit`)).set(as(owner)).send({ revision: 1 }).expect(201);
    await http().post(`/v1/api/admin/contributor-drafts/${draft.id}/review`).set(as(reviewer)).send({ decision: 'rejected', reason: 'Outside the curriculum.' }).expect(201);
    expect(await http().get('/v1/api/admin/contributor-drafts/queue').set(as(reviewer)).expect(200).then((r) => r.body.map((item: { id: number }) => item.id))).not.toContain(draft.id);
    const discoverAfterRejection = await http().get('/v1/api/discover').set(as(learner)).expect(200);
    expect(JSON.stringify(discoverAfterRejection.body)).not.toContain('Rejected discovery draft');
    await http().get(`/v1/api/zones/${zoneId}/stages`).set(as(learner)).expect(200).then((r) => expect(r.body).toEqual([]));
    await http().put(api(`/${draft.id}`)).set(as(owner)).send({ revision: 1, ...body }).expect(409);
  });

  const quiz = {
    title: 'Loop quiz ' + suffix, description: 'Practice', timeLimitSeconds: 90, passingScore: 80, xpReward: 150,
    questions: [{ id: 'q', prompt: 'Repeat?', options: [{ id: 'a', text: 'No' }, { id: 'b', text: 'Yes' }], correctOptionId: 'b' }],
  };
  const submitStage = async (title: string, secondLimit = 60) => {
    const draft = await create({
      title, xpReward: 45,
      quests: [{ ...quiz, title }, { ...quiz, title: 'Bonus ' + suffix, timeLimitSeconds: secondLimit, xpReward: 30 }],
    });
    await http().post(api(`/${draft.id}/submit`)).set(as(owner)).send({ revision: 1 }).expect(201);
    return { id: draft.id, path: `/v1/api/admin/contributor-drafts/${draft.id}` };
  };

  it('publishes the proposed rewards and editable Quests and retires all Stage Quests together', async () => {
    const { path } = await submitStage(quiz.title);
    const approved = await http().post(path + '/review').set(as(reviewer)).send({ decision: 'approved', reason: 'Ready' }).expect(201);
    const stageId = approved.body.publishedStageId;
    const [stage] = await database.select().from(stages).where(eq(stages.id, stageId));
    expect(stage).toMatchObject({ xpReward: 45, archivedAt: null });
    const published = await database.select().from(quests).where(eq(quests.stageId, stageId)).orderBy(quests.id);
    expect(published).toMatchObject([
      { title: quiz.title, description: 'Practice', timeLimitSeconds: 90, passingScore: 80, xpReward: 150, initialAssessment: false, archivedAt: null },
      { title: 'Bonus ' + suffix, timeLimitSeconds: 60, xpReward: 30, initialAssessment: false, archivedAt: null },
    ]);
    for (const quest of published) {
      const questions = await database.select().from(questQuestions).where(eq(questQuestions.questId, quest.id));
      expect(questions).toMatchObject([{ authoringId: 'q', prompt: 'Repeat?', sortOrder: 0 }]);
      const options = await database.select().from(questOptions).where(eq(questOptions.questionId, questions[0]!.id)).orderBy(questOptions.sortOrder);
      expect(options).toMatchObject([
        { authoringId: 'a', text: 'No', isCorrect: false },
        { authoringId: 'b', text: 'Yes', isCorrect: true },
      ]);
    }
    await http().patch(`/v1/api/admin/stages/${stageId}`).set(as(reviewer)).send({ xpReward: 125 }).expect(200);
    await http().patch(`/v1/api/admin/quests/${published[0]!.id}`).set(as(reviewer)).send({ xpReward: 250 }).expect(200);
    await database.insert(quests).values({ stageId, title: 'Added later' });
    await http().post(path + '/unpublish').set(as(reviewer)).send({ reason: 'Retire' }).expect(201);
    const [retired] = await database.select().from(stages).where(eq(stages.id, stageId));
    expect(retired!.archivedAt).toBeInstanceOf(Date);
    const archived = await database.select().from(quests).where(eq(quests.stageId, stageId));
    expect(archived.map((quest) => quest.archivedAt)).toEqual(Array(3).fill(retired!.archivedAt));
  });

  it('rolls back the Stage and first Quest if the second Quest cannot be stored', async () => {
    // The proposal accepts positive integers beyond the catalog integer column range.
    const title = 'Rollback ' + suffix;
    const { path, id } = await submitStage(title, 2 ** 31);
    await http().post(path + '/review').set(as(reviewer)).send({ decision: 'approved', reason: 'Ready' }).expect(500);
    const [draft] = await database.select().from(contributorDrafts).where(eq(contributorDrafts.id, id));
    expect(draft!.status).toBe('submitted');
    expect(await database.select().from(contributorDraftReviews).where(eq(contributorDraftReviews.draftId, draft!.id))).toHaveLength(0);
    expect(await database.select().from(stages).where(eq(stages.title, title))).toHaveLength(0);
    expect(await database.select().from(quests).where(eq(quests.title, title))).toHaveLength(0);
  });

  it('bulk approves in submission order across failures and records the shared note', async () => {
    const path = '/v1/api/admin/contributor-drafts/bulk-approve';
    const [closed] = await database.insert(zones).values({ regionId, name: 'Closed', slug: `closed-${suffix}` }).returning();
    const newer = await create();
    const older = await create();
    const stale = await create();
    const archived = await create({ zoneId: closed!.id });
    for (const draft of [older, archived, newer]) {
      await http().post(api(`/${draft.id}/submit`)).set(as(owner)).send({ revision: 1 }).expect(201);
    }
    await database.update(zones).set({ archivedAt: new Date() }).where(eq(zones.id, closed!.id));
    const input = { draftIds: [newer.id, stale.id, archived.id, older.id], reason: 'Ready together' };
    await http().post(path).set(as(owner)).send(input).expect(403);
    await http().post(path).set(as(reviewer)).send({ ...input, reason: ' ' }).expect(400);
    const result = await http().post(path).set(as(reviewer)).send(input).expect(201);
    expect(BulkApprovalResultsSchema.parse(result.body)).toMatchObject([
      { draftId: older.id, status: 'published', publishedStageId: expect.any(Number) },
      { draftId: archived.id, status: 'failed', reason: expect.stringContaining('Zone') },
      { draftId: newer.id, status: 'published', publishedStageId: expect.any(Number) },
      { draftId: stale.id, status: 'failed', reason: expect.stringContaining('submitted') },
    ]);
    const [pending] = await database.select().from(contributorDrafts).where(eq(contributorDrafts.id, archived.id));
    expect(pending?.status).toBe('submitted');
    expect(await database.select().from(contributorDraftReviews).where(eq(contributorDraftReviews.draftId, archived.id))).toHaveLength(0);
    expect(await database.select().from(stages).where(eq(stages.zoneId, closed!.id))).toHaveLength(0);
    const ordered = await database.select().from(stages).where(eq(stages.zoneId, zoneId)).orderBy(stages.sortOrder);
    expect(ordered.slice(-2).map(stage => stage.id)).toEqual([result.body[0].publishedStageId, result.body[2].publishedStageId]);
    expect(ordered.at(-1)!.sortOrder).toBe(ordered.at(-2)!.sortOrder + 1);
    for (const draft of [older, newer]) {
      const history = await http().get(api(`/${draft.id}/reviews`)).set(as(owner)).expect(200);
      expect(history.body).toMatchObject([{ reason: input.reason, decision: 'approved' }]);
    }
  });
});
