CREATE TABLE "product_variants" (
	"id" text PRIMARY KEY NOT NULL,
	"product_slug" text NOT NULL,
	"label" text NOT NULL,
	"sku" text,
	"price_usd_cents" integer,
	"active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "product_variants_product_slug_idx" ON "product_variants" USING btree ("product_slug");