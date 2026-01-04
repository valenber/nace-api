# NACE Classification Accuracy Metrics

Last updated: 2026-01-03

## Test Configuration

- **Embedding model**: mxbai-embed-large via Ollama (1024 dimensions)
- **Vector search**: pgvector with HNSW index (cosine similarity)
- **Test cases**: 256 business descriptions across 128 NACE classes covering 87 divisions
- **Embedding content**: label (in English) + descriptions.includes if available

## Summary Results

| Metric                   | Verbose | Concise |
| ------------------------ | ------- | ------- |
| **Top-1 Accuracy**       | 91.4%   | 86.7%   |
| **Top-5 Accuracy**       | 99.2%   | 99.2%   |
| Median Confidence        | 0.757   | 0.812   |
| Median Confidence Spread | 0.110   | 0.143   |

## Accuracy by Category Type

| Category           | Cases | Verbose Top-1 | Concise Top-1 |
| ------------------ | ----- | ------------- | ------------- |
| **Specific codes** | 108   | 94.4%         | 89.8%         |
| N.E.C./Other codes | 20    | 75.0%         | 70.0%         |

N.E.C. (not elsewhere classified) codes are catch-all categories that perform poorly due to vague semantic boundaries.

## Failure Analysis

### Rank Distribution (128 cases)

| Rank         | Verbose | Concise |
| ------------ | ------- | ------- |
| 1 (correct)  | 117     | 111     |
| 2            | 6       | 11      |
| 3            | 3       | 2       |
| 4            | 1       | 1       |
| 5            | 0       | 2       |
| Not in top 5 | 1       | 1       |

Most failures are rank 2 - the correct code is second, not missing.

### Failure Patterns

1. **N.E.C./Other categories (11 codes)**: Inherently ambiguous catch-all codes
   - 82.99 "Other business support service activities n.e.c."
   - 80.09 "Security activities n.e.c."
   - 88.99 "Other social work activities without accommodation n.e.c."

2. **Similar categories (20 codes)**: Confused with semantically close codes
   - 84.30 "Compulsory social security" vs "pension/insurance codes"
   - 43.32 "Joinery installation" vs "other construction finishing"

3. **Intermediation/Platform codes (3 codes)**: New NACE category for digital platforms
   - 43.60 "Intermediation for construction services"
   - 95.40 "Intermediation for repair services"

4. **Completely missing (1 code)**:
   - 74.99 "All other professional activities n.e.c."

## Embedding Optimization History - Top 1 Accuracy

| Run                   | Cases | Verbose | Concise | Changes                            |
| --------------------- | ----- | ------- | ------- | ---------------------------------- |
| baseline              | 36    | 88.9%   | 80.6%   | Original embeddings                |
| +includes             | 36    | 91.7%   | 77.8%   | Added descriptions.includes        |
| -codes                | 36    | 97.2%   | 88.9%   | Stripped code prefixes from labels |
| 128-baseline (OpenAI) | 128   | 82.0%   | 76.6%   | Expanded test set                  |
| 128-mxbai-embed-large | 128   | 91.4%   | 86.7%   | Switched to Ollama mxbai model     |

The switch from OpenAI `text-embedding-3-small` to `mxbai-embed-large` improved top-1 accuracy by ~10% on both verbose and concise queries.

## Statistical Confidence

With 128 test cases:

- Standard error: ~2.5%
- 95% confidence interval: ±5%
- True accuracy likely: 86-96% (verbose), 82-92% (concise)

## Recommendations

1. **Show top 5 suggestions**: Achieves 99% coverage vs 91% for top-1 only

2. **Flag low-confidence results**: When confidence < 0.5 or spread < 0.05, prompt user to refine description

3. **Handle N.E.C. codes differently**: Consider showing multiple suggestions or asking clarifying questions for ambiguous inputs

4. **Re-ranking layer**: An LLM-based re-ranker on top-5 results could improve top-1 accuracy

## Test Coverage

- 128 test cases covering 87 of 88 NACE divisions (99%)
- Mix of verbose (3-4 sentence) and concise (5-10 word) descriptions
- Covers manufacturing, services, construction, transport, IT, finance, healthcare, etc.

## Non-English Language Results

Tested with `nomic-embed-text-v2-moe` model using text normalization. The same 128 test cases were translated to French and Spanish.

| Language | Verbose Top-1 | Verbose Top-5 | Concise Top-1 | Concise Top-5 |
| -------- | ------------- | ------------- | ------------- | ------------- |
| English  | 78.1%         | 94.5%         | 78.1%         | 93.8%         |
| Spanish  | 67.2%         | 86.7%         | 60.9%         | 80.5%         |
| French   | 65.6%         | 85.2%         | 64.1%         | 84.4%         |

### Accuracy by Category Type

**Specific codes (108 cases):**

| Language | Verbose Top-1 | Verbose Top-5 | Concise Top-1 | Concise Top-5 |
| -------- | ------------- | ------------- | ------------- | ------------- |
| English  | 82.4%         | 95.4%         | 82.4%         | 95.4%         |
| Spanish  | 70.4%         | 88.9%         | 63.9%         | 83.3%         |
| French   | 69.4%         | 84.3%         | 68.5%         | 85.2%         |

**N.E.C./Other codes (20 cases):**

| Language | Verbose Top-1 | Verbose Top-5 | Concise Top-1 | Concise Top-5 |
| -------- | ------------- | ------------- | ------------- | ------------- |
| English  | 55.0%         | 90.0%         | 55.0%         | 85.0%         |
| Spanish  | 50.0%         | 75.0%         | 45.0%         | 65.0%         |
| French   | 45.0%         | 90.0%         | 40.0%         | 80.0%         |

### Observations

- Spanish and French achieve ~84% of English accuracy for verbose queries
- Concise queries show more variance: Spanish 78%, French 82% of English
- The accuracy drop stems from NACE reference data being English-only
- Top-5 accuracy remains useful: 80-87% for non-English vs 94% for English
- N.E.C. codes perform poorly across all languages due to vague semantic boundaries
