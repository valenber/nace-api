# NACE Classification Accuracy Metrics

Last updated: 2025-12-27

## Test Configuration

- **Embedding model**: OpenAI text-embedding-3-small (1536 dimensions)
- **Vector search**: pgvector with HNSW index (cosine similarity)
- **Test cases**: 128 business descriptions across 87 NACE divisions
- **Embedding content**: Label (code prefix stripped) + descriptions.includes

## Summary Results

| Metric                   | Verbose | Concise |
| ------------------------ | ------- | ------- |
| **Top-1 Accuracy**       | 82.0%   | 76.6%   |
| **Top-5 Accuracy**       | 97.7%   | 96.1%   |
| Median Confidence        | 0.571   | 0.639   |
| Median Confidence Spread | 0.088   | 0.105   |

## Accuracy by Category Type

| Category           | Cases | Verbose Top-1 | Concise Top-1 |
| ------------------ | ----- | ------------- | ------------- |
| **Specific codes** | 109   | 89.9%         | 81.7%         |
| N.E.C./Other codes | 19    | 36.8%         | 47.4%         |

N.E.C. (not elsewhere classified) codes are catch-all categories that perform poorly due to vague semantic boundaries.

## Failure Analysis

### Rank Distribution (128 cases)

| Rank         | Verbose | Concise |
| ------------ | ------- | ------- |
| 1 (correct)  | 105     | 98      |
| 2            | 14      | 18      |
| 3            | 3       | 4       |
| 5            | 3       | 3       |
| Not in top 5 | 3       | 5       |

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

4. **Completely missing (3-5 codes)**:
   - 02.20 "Logging"
   - 74.99 "All other professional activities n.e.c."

## Embedding Optimization History

| Run          | Cases | Verbose | Concise | Changes                            |
| ------------ | ----- | ------- | ------- | ---------------------------------- |
| baseline     | 36    | 88.9%   | 80.6%   | Original embeddings                |
| +includes    | 36    | 91.7%   | 77.8%   | Added descriptions.includes        |
| +stripped    | 36    | 97.2%   | 88.9%   | Stripped code prefixes from labels |
| max-baseline | 128   | 82.0%   | 76.6%   | Expanded test set                  |

The 36-case test set gave optimistically high results. The 128-case set provides more realistic accuracy estimates.

## Statistical Confidence

With 128 test cases:

- Standard error: ~3.5%
- 95% confidence interval: ±7%
- True accuracy likely: 75-89% (verbose), 70-84% (concise)

## Recommendations

1. **Show top 5 suggestions**: Achieves 97% coverage vs 82% for top-1 only

2. **Flag low-confidence results**: When confidence < 0.5 or spread < 0.05, prompt user to refine description

3. **Handle N.E.C. codes differently**: Consider showing multiple suggestions or asking clarifying questions for ambiguous inputs

4. **Re-ranking layer**: An LLM-based re-ranker on top-5 results could improve top-1 accuracy

## Test Coverage

- 128 test cases covering 87 of 88 NACE divisions (99%)
- Mix of verbose (3-4 sentence) and concise (5-10 word) descriptions
- Covers manufacturing, services, construction, transport, IT, finance, healthcare, etc.
