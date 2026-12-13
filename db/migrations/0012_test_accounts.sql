ALTER TABLE "users" ADD COLUMN "test" boolean DEFAULT false NOT NULL;--> statement-breakpoint
-- The admins of the day are the shop's own people: what they ordered so far was to try the shop out.
UPDATE "users" SET "test" = true WHERE "role" = 'admin';
