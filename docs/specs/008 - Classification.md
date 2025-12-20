# Classification Specification

## Overview

The core product feature: classify business activity descriptions into NACE Rev. 2 codes. Uses a hierarchical similarity search on vector embeddings. Supports multilingual input and localized output. Returns a list of matches with confidence score, or a division-level fallback when confidence is low.

## NACE Data

**Source:** Eurostat official NACE Rev. 2 classification

**Structure:**

- hierarchy levels:
  - ~20 section-level codes (e.g., "J")
  - ~90 division-level codes (e.g., "62")
  - ~270 group-level codes (e.g., "62.0")
  - ~615 class-level codes (e.g., "62.01")
- descriptions in official EU languages (24 languages)
- "Includes" and "Excludes" clarification text per class code

**Indexing:**

- B-tree on hierarchy level for grouping queries
- HNSW on embedding column for fast similarity search

## Embeddings

**Model:** OpenAI text-embedding-3-small (1536 dimensions)

**What we embed:** English description for hierarchy levels, plus "Includes"
text for class codes only.

**Why only "Includes", not "Excludes"?:** Embeddings capture semantic similarity, not logical meaning. Including "Excludes: translation services" would add "translation" to the vector, potentially increasing false matches.

**Multilingual handling:**

- Embeddings stored once (from English descriptions only)
- User input embedded in any language
- Descriptions stored in JSONB field with language keys for localized output
- OpenAI's multilingual model maps queries across languages to same vector space
  - there is a considerable accuracy drop for non-English inputs, but acceptable
    for initial implementation
  - initial implementation supports English, French, Spanish

## Classification Logic

We return a ranked list of class objects with section-division-group context
included. If confidence is low, we return list of classes at group or division
level depending on the confidence. In this case, we return top matches even if
confidence for individual class is below threshold.

We never return more than 10 class-level matches.

If no good match is found at division level, return error indicating no match.

## Logging and Monitoring

- monitor success rates
- monitor distribution of returned hierarchy levels
- monitor distribution of confidence scores
- monitor latency of embedding and search steps

## Future improvements

- rate limiting for paid subscriptions
- dedicated vectors per language for better accuracy
- LLM fallback for low-confidence cases
  - "Excludes" data could be added to be used with LLM that can reason.
