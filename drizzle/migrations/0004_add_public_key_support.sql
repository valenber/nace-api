ALTER TABLE "api_keys" ADD COLUMN "key_type" varchar(10) DEFAULT 'secret' NOT NULL;--> statement-breakpoint
ALTER TABLE "api_keys" ADD COLUMN "allowed_origins" json;
