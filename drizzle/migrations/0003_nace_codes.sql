CREATE EXTENSION IF NOT EXISTS vector;--> statement-breakpoint
CREATE TABLE "nace_codes" (
	"code" varchar(10) PRIMARY KEY NOT NULL,
	"level" varchar(20) NOT NULL,
	"parent_code" varchar(10),
	"labels" jsonb NOT NULL,
	"embedding" vector(1536),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "nace_codes" ADD CONSTRAINT "nace_codes_parent_code_nace_codes_code_fk" FOREIGN KEY ("parent_code") REFERENCES "public"."nace_codes"("code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_nace_level" ON "nace_codes" USING btree ("level");--> statement-breakpoint
CREATE INDEX "idx_nace_parent" ON "nace_codes" USING btree ("parent_code");