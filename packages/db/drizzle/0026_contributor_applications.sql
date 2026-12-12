CREATE TABLE "contributor_applications" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"motivation" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"reviewer_id" text,
	"review_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone,
	CONSTRAINT "contributor_applications_state_check" CHECK (("contributor_applications"."status" = 'pending' and "contributor_applications"."reviewed_at" is null) or ("contributor_applications"."status" in ('approved', 'rejected') and "contributor_applications"."reviewed_at" is not null))
);
--> statement-breakpoint
ALTER TABLE "contributor_applications" ADD CONSTRAINT "contributor_applications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contributor_applications" ADD CONSTRAINT "contributor_applications_reviewer_id_users_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contributor_applications_user_id_index" ON "contributor_applications" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "contributor_applications_one_pending_per_user" ON "contributor_applications" USING btree ("user_id") WHERE "contributor_applications"."status" = 'pending';