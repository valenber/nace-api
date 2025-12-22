CREATE EXTENSION IF NOT EXISTS vector;--> statement-breakpoint
CREATE TABLE "nace_codes" (
	"code" varchar(10) PRIMARY KEY NOT NULL,
	"level" varchar(20) NOT NULL,
	"labels" jsonb NOT NULL,
	"embedding" vector(1536),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
