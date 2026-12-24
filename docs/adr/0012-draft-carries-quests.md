# 0012 Draft carries Quests

Status — Accepted

## Context

A reviewer needs to assess a proposed Stage together with its Lesson, questions, correct answers and XP rewards before learners see the content.

## Decision

Embed the ordered Quests in the Stage Draft. Store proposed Stage XP alongside them. Submission freezes the entire revision, and each review snapshots the same fields. Existing records default to zero XP and an empty Quest list. Proposal limits are 100 XP per Stage and 200 per embedded Quest.

## Consequences

Embedded Quests have no separate review. A correction to one answer requires resubmitting the Stage proposal, and each review retains a full copy. This keeps the answer key private and lets reviewers judge the rewards against the Lesson and questions together. Standalone Quest Drafts retain their existing workflow. Publishing embedded Quests is a separate change.
