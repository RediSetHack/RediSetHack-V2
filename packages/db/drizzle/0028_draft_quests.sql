ALTER TABLE "contributor_draft_reviews" ADD COLUMN "xp_reward" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "contributor_draft_reviews" ADD COLUMN "quests" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "contributor_drafts" ADD COLUMN "xp_reward" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "contributor_drafts" ADD COLUMN "quests" jsonb DEFAULT '[]'::jsonb NOT NULL;