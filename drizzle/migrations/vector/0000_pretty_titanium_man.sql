CREATE EXTENSION IF NOT EXISTS vector;--> statement-breakpointCREATE TABLE "nace_codes" (
	"code" varchar(8) PRIMARY KEY NOT NULL,
	"labels" jsonb NOT NULL,
	"embeddings_en" vector(768) NOT NULL,
	"embeddings_es" vector(768) NOT NULL,
	"embeddings_fr" vector(768) NOT NULL,
	"embeddings_de" vector(768) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
