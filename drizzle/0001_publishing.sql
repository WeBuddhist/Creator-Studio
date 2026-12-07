CREATE TYPE "public"."post_status" AS ENUM('draft', 'scheduled', 'publishing', 'published', 'partial', 'failed');--> statement-breakpoint
CREATE TYPE "public"."post_target_status" AS ENUM('pending', 'queued', 'publishing', 'processing', 'published', 'failed', 'uncertain');--> statement-breakpoint
CREATE TYPE "public"."social_account_status" AS ENUM('active', 'needs_reauth', 'disconnected');--> statement-breakpoint
CREATE TABLE "post_target_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_target_id" uuid NOT NULL,
	"from_status" "post_target_status",
	"to_status" "post_target_status" NOT NULL,
	"detail" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "post_targets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL,
	"social_account_id" uuid NOT NULL,
	"network" text NOT NULL,
	"body_override" text,
	"options" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" "post_target_status" DEFAULT 'pending' NOT NULL,
	"run_at" timestamp with time zone,
	"locked_until" timestamp with time zone,
	"attempt_count" integer DEFAULT 0 NOT NULL,
	"last_attempt_at" timestamp with time zone,
	"remote_handle" jsonb,
	"external_post_id" text,
	"external_url" text,
	"error_code" text,
	"error_message" text,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"status" "post_status" DEFAULT 'draft' NOT NULL,
	"scheduled_at" timestamp with time zone,
	"timezone" text,
	"published_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "posts_scheduled_has_time" CHECK ("posts"."status" <> 'scheduled' or "posts"."scheduled_at" is not null)
);
--> statement-breakpoint
CREATE TABLE "social_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"network" text NOT NULL,
	"external_id" text NOT NULL,
	"handle" text,
	"display_name" text NOT NULL,
	"avatar_url" text,
	"profile_url" text,
	"access_token_enc" text,
	"refresh_token_enc" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scopes" text[],
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"status" "social_account_status" DEFAULT 'active' NOT NULL,
	"status_reason" text,
	"last_refreshed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_accounts_disconnected_has_no_tokens" CHECK ("social_accounts"."status" <> 'disconnected' or ("social_accounts"."access_token_enc" is null and "social_accounts"."refresh_token_enc" is null))
);
--> statement-breakpoint
ALTER TABLE "post_target_events" ADD CONSTRAINT "post_target_events_post_target_id_post_targets_id_fk" FOREIGN KEY ("post_target_id") REFERENCES "public"."post_targets"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_targets" ADD CONSTRAINT "post_targets_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_targets" ADD CONSTRAINT "post_targets_social_account_id_social_accounts_id_fk" FOREIGN KEY ("social_account_id") REFERENCES "public"."social_accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_accounts" ADD CONSTRAINT "social_accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "post_target_events_post_target_id_created_at_idx" ON "post_target_events" USING btree ("post_target_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "post_targets_post_id_social_account_id_idx" ON "post_targets" USING btree ("post_id","social_account_id");--> statement-breakpoint
CREATE INDEX "post_targets_social_account_id_idx" ON "post_targets" USING btree ("social_account_id");--> statement-breakpoint
CREATE INDEX "post_targets_run_at_idx" ON "post_targets" USING btree ("run_at") WHERE "post_targets"."status" in ('queued', 'processing');--> statement-breakpoint
CREATE INDEX "post_targets_locked_until_idx" ON "post_targets" USING btree ("locked_until") WHERE "post_targets"."status" = 'publishing';--> statement-breakpoint
CREATE INDEX "posts_user_id_status_updated_at_idx" ON "posts" USING btree ("user_id","status","updated_at");--> statement-breakpoint
CREATE INDEX "posts_user_id_scheduled_at_idx" ON "posts" USING btree ("user_id","scheduled_at");--> statement-breakpoint
CREATE INDEX "posts_scheduled_at_idx" ON "posts" USING btree ("scheduled_at") WHERE "posts"."status" = 'scheduled';--> statement-breakpoint
CREATE UNIQUE INDEX "social_accounts_user_id_network_external_id_idx" ON "social_accounts" USING btree ("user_id","network","external_id");--> statement-breakpoint
CREATE INDEX "social_accounts_user_id_status_idx" ON "social_accounts" USING btree ("user_id","status");