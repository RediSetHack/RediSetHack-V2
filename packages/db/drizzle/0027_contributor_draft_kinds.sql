ALTER TABLE "contributor_drafts" ALTER COLUMN "zone_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "contributor_draft_reviews" ADD COLUMN "details" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "contributor_draft_reviews" ADD COLUMN "published_id" integer;--> statement-breakpoint
ALTER TABLE "contributor_drafts" ADD COLUMN "kind" text DEFAULT 'stage' NOT NULL;--> statement-breakpoint
ALTER TABLE "contributor_drafts" ADD COLUMN "region_id" integer;--> statement-breakpoint
ALTER TABLE "contributor_drafts" ADD COLUMN "stage_id" integer;--> statement-breakpoint
ALTER TABLE "contributor_drafts" ADD COLUMN "details" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "contributor_drafts" ADD CONSTRAINT "contributor_drafts_region_id_regions_id_fk" FOREIGN KEY ("region_id") REFERENCES "public"."regions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contributor_drafts" ADD CONSTRAINT "contributor_drafts_stage_id_stages_id_fk" FOREIGN KEY ("stage_id") REFERENCES "public"."stages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contributor_drafts" ADD CONSTRAINT "contributor_drafts_parent_check" CHECK (("contributor_drafts"."kind" = 'stage' and "contributor_drafts"."zone_id" is not null) or ("contributor_drafts"."kind" = 'zone' and "contributor_drafts"."region_id" is not null) or ("contributor_drafts"."kind" in ('quest', 'ctf') and "contributor_drafts"."stage_id" is not null));--> statement-breakpoint
UPDATE "contributor_draft_reviews" SET "published_id" = "published_stage_id" WHERE "published_stage_id" IS NOT NULL;
