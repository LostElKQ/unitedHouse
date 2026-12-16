CREATE TABLE "account_deletion_requests" (
	"user_id" integer PRIMARY KEY NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"processed_at" timestamp with time zone,
	"pending_photo_paths" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"processed_by" integer
);
--> statement-breakpoint
CREATE TABLE "password_reset_limits" (
	"key" varchar(64) PRIMARY KEY NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT "users_resident_has_apartment";--> statement-breakpoint
ALTER TABLE "account_deletion_requests" ADD CONSTRAINT "account_deletion_requests_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account_deletion_requests" ADD CONSTRAINT "account_deletion_requests_processed_by_users_id_fk" FOREIGN KEY ("processed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "password_reset_limits_requested_at_idx" ON "password_reset_limits" USING btree ("requested_at");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_resident_has_apartment" CHECK (("users"."role" <> 'resident' OR "users"."apartment_id" IS NOT NULL OR "users"."status" = 'blocked') AND ("users"."role" <> 'executor' OR "users"."apartment_id" IS NULL));