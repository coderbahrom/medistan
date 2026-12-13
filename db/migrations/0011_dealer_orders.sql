ALTER TABLE "order_items" ADD COLUMN "list_unit_price_cents" integer;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "dealer" boolean DEFAULT false NOT NULL;