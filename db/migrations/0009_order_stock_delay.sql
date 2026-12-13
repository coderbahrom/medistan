ALTER TABLE "order_items" ADD COLUMN "out_of_stock" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delay_until" date;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delay_note" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "delay_notified_at" timestamp with time zone;