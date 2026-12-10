ALTER TABLE "dentist_profiles" DROP CONSTRAINT "dentist_profiles_reviewed_by_users_id_fk";
--> statement-breakpoint
ALTER TABLE "dentist_profiles" ALTER COLUMN "license_number" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "dentist_profiles" ADD COLUMN "professional_confirmed_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "dentist_profiles" DROP COLUMN "license_file_key";--> statement-breakpoint
ALTER TABLE "dentist_profiles" DROP COLUMN "license_file_name";--> statement-breakpoint
ALTER TABLE "dentist_profiles" DROP COLUMN "license_mime";--> statement-breakpoint
ALTER TABLE "dentist_profiles" DROP COLUMN "status";--> statement-breakpoint
ALTER TABLE "dentist_profiles" DROP COLUMN "review_note";--> statement-breakpoint
ALTER TABLE "dentist_profiles" DROP COLUMN "reviewed_at";--> statement-breakpoint
ALTER TABLE "dentist_profiles" DROP COLUMN "reviewed_by";--> statement-breakpoint
DROP TYPE "public"."dentist_status";