# Improving Classification Confidence Scores

## Executive Summary

Our NACE classification API currently uses semantic search with OpenAI's text-embedding-3-small model and PostgreSQL's pgvector for similarity matching. While functional, the system returns relatively low confidence scores. This document analyzes eight approaches to improve classification confidence, evaluating each by maintenance cost, expected improvement, and implementation complexity.

**Quick Recommendation**: For immediate impact with minimal maintenance, start with **Approach 1** (model upgrade) combined with **Approach 2** (query enhancement). This combination offers 15-30% improvement for moderate cost and low-medium maintenance burden.

---

## Current System Analysis

### Implementation Overview

The current architecture implements a straightforward semantic search pipeline:

1. User submits business activity text (10-256 characters)
2. System generates embedding using text-embedding-3-small
3. PostgreSQL performs cosine similarity search against ~995 NACE class-level codes
4. Returns top 5 matches with similarity scores as confidence values

### Root Causes of Low Confidence

1. **Query-Document Length Mismatch**: User queries are typically 10-100 words, while NACE codes were embedded from comprehensive labels and descriptions
2. **Semantic Ambiguity**: Short queries lack context that longer descriptions provide
3. **Model Limitations**: text-embedding-3-small optimizes for speed over accuracy
4. **No Result Calibration**: Raw cosine similarity doesn't always correlate with classification confidence
5. **Single-Stage Retrieval**: No refinement or re-ranking after initial similarity search

---

## Improvement Approaches

### Approach 1: Upgrade Embedding Model

**Description**: Replace text-embedding-3-small with text-embedding-3-large (3072 dimensions).

**Maintenance Cost**: **Low**
- One-time model parameter change
- Database migration to update vector dimensions
- Re-embedding all 995 NACE codes (one-time operation)
- No ongoing maintenance beyond current state

**Implementation Effort**: 2-4 hours
- Update model name in codebase
- Create migration to alter vector column dimensions
- Run seed script to regenerate embeddings
- No architectural changes required

**Expected Improvement**: **8-12%**

**Improvement Calculation**:
- Based on OpenAI's published MTEB (Massive Text Embedding Benchmark) scores
- text-embedding-3-large shows ~8-12% higher performance on semantic search tasks
- Particularly effective for short-query scenarios (our use case)
- Improvement measured as: (new_model_score - old_model_score) / old_model_score

**Cost Impact**:
- Embedding generation: 4.5x more expensive ($0.13 vs $0.02 per 1M tokens)
- One-time re-embedding cost: ~$5-10 for 995 codes
- Ongoing classification cost: Minimal (only query embedding, not NACE codes)
- Storage: 2x vector storage (3072 vs 1536 dimensions)

**Trade-offs**:
- ✅ Proven improvement with quantifiable benchmarks
- ✅ Minimal code changes required
- ✅ No algorithmic complexity added
- ⚠️ Higher ongoing API costs per classification
- ⚠️ Increased storage requirements
- ❌ Does not address query-document mismatch

---

### Approach 2: Query Enhancement with LLM

**Description**: Use GPT-4 or GPT-4-mini to expand short user queries into richer, more detailed business activity descriptions before embedding.

**Maintenance Cost**: **Medium**
- Initial prompt engineering and validation (ongoing refinement needed)
- Monitoring for prompt quality degradation
- Handling edge cases and query types
- Potential periodic prompt updates as LLM models evolve

**Implementation Effort**: 8-12 hours
- Design and test query expansion prompts
- Add LLM call before embedding generation
- Implement caching to avoid redundant expansions
- Add fallback logic if expansion fails
- Create validation tests for expansion quality

**Expected Improvement**: **15-25%**

**Improvement Calculation**:
- Based on information retrieval research showing query expansion improves retrieval by 15-40%
- Conservative estimate (15-25%) accounts for:
  - Quality of expansion prompt
  - Relevance of expanded content to NACE domain
  - Risk of introducing noise through over-expansion
- Measured as improvement in Mean Reciprocal Rank (MRR) on labeled test set
- Formula: MRR = (1/|Q|) × Σ(1/rank_i) where rank_i is position of first correct result

**Example Transformation**:
- Input: "software development"
- Enhanced: "Custom software development services including web application development, mobile app creation, enterprise software solutions, API development, and software consulting services for business clients"

**Cost Impact**:
- Additional LLM API call per classification: $0.0001-0.0003 per request (GPT-4-mini)
- Can implement request-level caching to reduce repeated expansions
- Monthly cost increase: ~$10-30 for 100,000 classifications

**Trade-offs**:
- ✅ Addresses core query-document length mismatch
- ✅ Particularly effective for short, ambiguous queries
- ✅ Can incorporate domain knowledge through prompt design
- ⚠️ Adds latency (200-500ms per request)
- ⚠️ Requires prompt maintenance and monitoring
- ❌ May introduce noise if expansion is too aggressive
- ❌ Dependent on external LLM quality and availability

---

### Approach 3: Hybrid Search with BM25 Re-ranking

**Description**: Combine semantic embeddings with traditional keyword-based BM25 scoring, then re-rank results using a weighted combination of both signals.

**Maintenance Cost**: **High**
- Implement and maintain BM25 indexing infrastructure
- Tune weighting parameters between semantic and keyword scores
- Monitor and adjust as vocabulary evolves
- Maintain separate keyword index synchronized with embeddings
- Handle multi-language keyword matching (NACE codes support multiple languages)

**Implementation Effort**: 20-30 hours
- Integrate full-text search capabilities (PostgreSQL tsvector or Elasticsearch)
- Implement BM25 scoring algorithm
- Design score fusion strategy (linear combination, reciprocal rank fusion, etc.)
- Create tuning framework for weight optimization
- Build evaluation harness with labeled test data

**Expected Improvement**: **18-28%**

**Improvement Calculation**:
- Based on BEIR benchmark results showing hybrid search outperforms pure semantic by 15-30%
- Improvement formula: α × semantic_score + (1-α) × BM25_score
  - Optimal α typically ranges 0.6-0.8 (determined through cross-validation)
- Expected improvement measured as NDCG@5 (Normalized Discounted Cumulative Gain)
- Conservative estimate accounts for:
  - Quality of keyword matching in NACE domain
  - Effectiveness of score normalization between different scales
  - Optimal weight tuning

**How It Works**:
1. Semantic search retrieves top N candidates (e.g., N=20)
2. BM25 scores same candidates based on keyword overlap
3. Normalize both scores to 0-1 range
4. Combine using learned weights
5. Return top 5 after re-ranking

**Cost Impact**:
- Infrastructure: Additional indexing storage (5-10% of database size)
- Compute: Minimal (BM25 is fast)
- No additional API costs

**Trade-offs**:
- ✅ Leverages both semantic understanding and exact keyword matching
- ✅ Particularly effective when queries contain specific terminology
- ✅ No external API dependencies for re-ranking
- ⚠️ Significant implementation complexity
- ⚠️ Requires labeled data for weight optimization
- ❌ High maintenance burden for multi-component system
- ❌ More brittle than pure semantic approach (keyword dependence)

---

### Approach 4: Fine-tuned Domain-Specific Embeddings

**Description**: Fine-tune an embedding model specifically on NACE classification task using synthetic or real labeled data.

**Maintenance Cost**: **Very High**
- Maintain training pipeline and infrastructure
- Collect and curate training data (ongoing)
- Periodic retraining as data distribution shifts
- Version control for models
- A/B testing framework for model updates
- Monitoring for model drift

**Implementation Effort**: 60-100 hours initial + ongoing
- Generate synthetic training data (query-code pairs)
- Set up fine-tuning infrastructure (potentially using OpenAI's fine-tuning API)
- Implement model serving and versioning
- Create evaluation framework
- Build retraining automation
- Handle model rollback scenarios

**Expected Improvement**: **25-45%**

**Improvement Calculation**:
- Based on domain adaptation research showing fine-tuned models improve 20-50% over general models
- Calculation methodology:
  - Baseline: Mean Average Precision (MAP) with text-embedding-3-small
  - Fine-tuned: MAP with domain-specific model
  - Improvement = (MAP_finetuned - MAP_baseline) / MAP_baseline × 100%
- Conservative estimate (25-45%) accounts for:
  - Quality and quantity of training data
  - Base model's existing capabilities
  - Domain specificity of NACE classification

**Training Data Requirements**:
- Minimum: 5,000-10,000 query-code pairs
- Ideal: 50,000+ pairs with varying query types
- Can generate synthetically using GPT-4 to create realistic queries for each NACE code

**Cost Impact**:
- Initial fine-tuning: $500-2,000 (depending on approach)
- Ongoing retraining: $200-500 quarterly
- No inference cost increase if self-hosted
- Or use OpenAI fine-tuning service: similar inference costs to base model

**Trade-offs**:
- ✅ Highest potential improvement
- ✅ Model optimized specifically for NACE classification task
- ✅ Can encode domain knowledge directly into embeddings
- ⚠️ Requires significant ML engineering expertise
- ⚠️ Complex infrastructure requirements
- ❌ Very high maintenance burden
- ❌ Risk of overfitting to training data distribution
- ❌ Long feedback loop for improvements (need retraining)

---

### Approach 5: Hierarchical Classification

**Description**: Leverage NACE's hierarchical structure (Section → Division → Group → Class) to perform multi-stage classification, narrowing from broad categories to specific codes.

**Maintenance Cost**: **Medium**
- Maintain hierarchical traversal logic
- Tune confidence thresholds per level
- Monitor performance across hierarchy levels
- Handle edge cases (ties, low confidence at higher levels)

**Implementation Effort**: 16-24 hours
- Implement multi-stage search logic
- Design confidence propagation through hierarchy
- Create fallback strategies when intermediate stages fail
- Optimize to avoid unnecessary database queries
- Build evaluation framework for multi-stage performance

**Expected Improvement**: **12-22%**

**Improvement Calculation**:
- Based on hierarchical classification research showing 10-25% improvement in precision
- Improvement mechanism:
  1. First-stage filtering reduces search space by ~20x (section level)
  2. Second-stage benefits from reduced candidate set
  3. Error propagation reduces gains (false negatives at higher levels)
- Formula: P(correct_class) = P(correct_section) × P(correct_class | correct_section)
  - Typically: 0.92 × 0.85 = 0.782 vs 0.65 single-stage
  - Improvement: ~20%
- Measured using hierarchical precision metrics

**How It Works**:
1. Classify query to NACE Section (top level, ~20 categories)
2. If confidence > threshold, search only within that section's divisions
3. Continue narrowing until reaching class level
4. Fallback to full search if intermediate confidence is low

**Cost Impact**:
- Minimal: 2-3 embedding searches instead of 1 (using same embedding)
- No additional API costs
- Slightly increased database query complexity

**Trade-offs**:
- ✅ Leverages inherent structure of NACE taxonomy
- ✅ Can improve both accuracy and confidence calibration
- ✅ No external dependencies
- ⚠️ Added complexity in classification logic
- ⚠️ Requires careful threshold tuning per level
- ❌ Error propagation: mistakes at higher levels cascade down
- ❌ May increase latency (multiple sequential searches)

---

### Approach 6: Ensemble with Multiple Embedding Models

**Description**: Generate embeddings using multiple models (e.g., text-embedding-3-large, text-embedding-3-small, Cohere embeddings) and combine their similarity scores.

**Maintenance Cost**: **High**
- Manage multiple API integrations
- Monitor performance of each model
- Tune ensemble weights
- Handle failures and fallbacks for each model
- Increased complexity in debugging and troubleshooting

**Implementation Effort**: 24-32 hours
- Integrate additional embedding providers
- Implement parallel embedding generation
- Design score fusion strategy (voting, weighted average, stacking)
- Handle timeout and failure scenarios
- Optimize for latency (parallel calls)
- Create ensemble weight tuning framework

**Expected Improvement**: **20-32%**

**Improvement Calculation**:
- Based on ensemble learning theory: E[accuracy] ≥ max(individual_accuracies)
- Typically 15-35% improvement when base models have low correlation
- Improvement formula (for 3-model ensemble):
  - Single model error rate: ε ≈ 0.35
  - Ensemble error (majority vote): 3ε²(1-ε) + ε³ ≈ 0.22
  - Improvement: (0.35 - 0.22) / 0.35 ≈ 37%
- Conservative estimate (20-32%) accounts for:
  - Model correlation (OpenAI models are similar)
  - Added noise from weaker models
  - Suboptimal weight tuning

**Ensemble Strategies**:
1. **Simple Average**: Average similarity scores across models
2. **Weighted Average**: Learn optimal weights on validation set
3. **Rank Fusion**: Combine based on ranking positions rather than scores
4. **Stacking**: Train meta-model to combine base model outputs

**Cost Impact**:
- 2-3x embedding API costs per classification
- Additional API integration costs (Cohere, Voyage AI, etc.)
- Increased latency if not parallelized

**Trade-offs**:
- ✅ Robust to individual model weaknesses
- ✅ Can combine models with different strengths
- ✅ Well-established theoretical foundation
- ⚠️ Significantly higher API costs
- ⚠️ Complex error handling and monitoring
- ❌ Diminishing returns if models are highly correlated
- ❌ Increased latency without careful parallelization
- ❌ Vendor lock-in to multiple providers

---

### Approach 7: Confidence Calibration

**Description**: Post-process raw similarity scores through a calibration model to produce better-calibrated confidence estimates that reflect true probability of correctness.

**Maintenance Cost**: **Low-Medium**
- Collect ground truth labels for calibration
- Periodic recalibration as data distribution shifts
- Monitor calibration quality metrics
- Minimal code changes after initial implementation

**Implementation Effort**: 12-16 hours
- Collect labeled validation dataset (500-1,000 examples)
- Analyze relationship between similarity scores and accuracy
- Implement calibration function (Platt scaling, isotonic regression, or temperature scaling)
- Create calibration evaluation metrics (Expected Calibration Error)
- Build periodic recalibration workflow

**Expected Improvement**: **Not a direct accuracy improvement**

This approach doesn't improve which NACE codes are returned, but makes confidence scores more meaningful and reliable.

**Calibration Quality Measurement**:
- **Expected Calibration Error (ECE)**:
  - Partition predictions into bins by confidence
  - Measure: ECE = Σ (|bin_confidence - bin_accuracy|) × bin_size
  - Target: ECE < 0.05 (well-calibrated)
- **Reliability Diagrams**: Visual assessment of calibration
- Example: If model reports 0.7 confidence, it should be correct 70% of the time

**How It Works**:
1. Collect examples with ground truth labels
2. Analyze distribution of similarity scores vs. correctness
3. Fit calibration function: calibrated_confidence = f(raw_similarity)
4. Common approaches:
   - **Platt Scaling**: Logistic regression on scores
   - **Isotonic Regression**: Monotonic mapping learned from data
   - **Temperature Scaling**: Single parameter T: score^(1/T)

**Cost Impact**:
- Negligible: Simple mathematical transformation
- One-time labeling cost for calibration data

**Trade-offs**:
- ✅ Makes confidence scores more reliable and interpretable
- ✅ Critical for downstream decision-making
- ✅ Low implementation and maintenance cost
- ✅ Can be combined with any other approach
- ⚠️ Requires labeled ground truth data
- ❌ Doesn't improve ranking quality, only score interpretation
- ❌ May mask underlying model weaknesses

---

### Approach 8: Contextual Query Preprocessing

**Description**: Extract and utilize contextual information from queries (industry sector hints, company size, location) to filter or boost relevant NACE codes.

**Maintenance Cost**: **Medium**
- Maintain entity extraction logic (industry terms, sectors, etc.)
- Update context-to-NACE mapping rules
- Monitor extraction quality
- Handle multi-language contexts

**Implementation Effort**: 16-24 hours
- Implement entity extraction (regex patterns or NER model)
- Build context-to-section/division mapping
- Design boost/filter logic for similarity scores
- Create fallback when no context detected
- Validate on diverse query types

**Expected Improvement**: **8-15%** (when context is present)

**Improvement Calculation**:
- Conditional improvement: only helps when query contains contextual signals
- Estimated context presence: 30-50% of queries
- Improvement on contextual queries: 20-30%
- Overall improvement: 0.4 × 0.25 = 10% average
- Measured as precision improvement on queries with vs. without context
- Formula: Precision_boost = Σ (context_weight_i × context_match_i)

**Example Enhancements**:
- Query: "manufacturing **automotive** parts"
  - Extract: "automotive" → Boost Section C (Manufacturing), Division 29 (Motor vehicles)
- Query: "**retail** clothing store"
  - Extract: "retail" → Boost Section G (Wholesale and retail trade)

**Cost Impact**:
- Minimal computational overhead
- No additional API costs
- Possible NLP library dependencies

**Trade-offs**:
- ✅ Leverages available contextual signals
- ✅ Low cost and complexity
- ✅ Can be implemented incrementally (start with simple rules)
- ⚠️ Only helps subset of queries with clear context
- ⚠️ Requires domain knowledge to build mappings
- ❌ Limited improvement on ambiguous queries
- ❌ May introduce bias if rules are too aggressive

---

## Comparative Analysis

### Summary Matrix

| Approach | Maintenance Cost | Implementation Effort | Expected Improvement | Complexity |
|----------|-----------------|----------------------|---------------------|------------|
| 1. Model Upgrade | Low | 2-4h | 8-12% | Low |
| 2. Query Enhancement | Medium | 8-12h | 15-25% | Medium |
| 3. Hybrid BM25 | High | 20-30h | 18-28% | High |
| 4. Fine-tuning | Very High | 60-100h+ | 25-45% | Very High |
| 5. Hierarchical | Medium | 16-24h | 12-22% | Medium |
| 6. Ensemble | High | 24-32h | 20-32% | High |
| 7. Calibration | Low-Medium | 12-16h | N/A (quality) | Low |
| 8. Context Extraction | Medium | 16-24h | 8-15%* | Medium |

*Conditional on query containing contextual signals

---

## Recommended Implementation Strategy

### Phase 1: Quick Wins (Week 1-2)
**Approaches**: #1 (Model Upgrade) + #7 (Calibration)

**Rationale**:
- Minimal implementation risk
- Quantifiable improvements (8-12% from model)
- Better confidence interpretability (calibration)
- Low maintenance burden
- Fast to implement and validate

**Expected Combined Improvement**: 8-12% accuracy + improved confidence reliability

---

### Phase 2: High-Impact Enhancement (Week 3-5)
**Approach**: #2 (Query Enhancement)

**Rationale**:
- Addresses core issue (query-document mismatch)
- Substantial improvement potential (15-25%)
- Moderate complexity
- Can iterate on prompt quality over time
- Complements Phase 1 improvements

**Expected Cumulative Improvement**: 23-37% over baseline

---

### Phase 3: Advanced Optimization (Month 2-3, Optional)
**Approaches**: #5 (Hierarchical) or #3 (Hybrid BM25)

**Rationale**:
- Choose based on observed weaknesses from Phase 1-2
- **Hierarchical** if errors are distributed across hierarchy levels
- **Hybrid BM25** if queries with specific terminology underperform
- Both require significant implementation but offer substantial gains

**Expected Cumulative Improvement**: 35-50%+ over baseline

---

### Phase 4: Long-term Investment (Quarter 2+, Optional)
**Approach**: #4 (Fine-tuning)

**Rationale**:
- Only pursue if Phases 1-3 don't meet requirements
- Requires ML engineering team and infrastructure
- Highest potential improvement but highest cost
- Best for production systems with large user bases

**Expected Improvement**: 50-70%+ over baseline

---

## Measurement and Validation

### Metrics to Track

1. **Mean Average Precision (MAP)**: Overall ranking quality
2. **Recall@5**: Percentage of queries where correct code is in top 5
3. **Mean Reciprocal Rank (MRR)**: Average position of first correct result
4. **Expected Calibration Error (ECE)**: Confidence score reliability
5. **User Acceptance Rate**: Percentage of users accepting top suggestion (if available)

### Evaluation Dataset Requirements

- **Minimum**: 200 labeled query-code pairs
- **Ideal**: 1,000+ pairs covering diverse industries and query types
- **Sources**:
  - Manual labeling by domain experts
  - User feedback from production (implicit labels)
  - Synthetic generation validated by experts

### A/B Testing Framework

Before production deployment of any approach:
1. Implement shadow mode (run new system alongside old)
2. Compare metrics on live traffic
3. Ensure improvements are statistically significant (p < 0.05)
4. Monitor latency and cost metrics
5. Gradual rollout (10% → 50% → 100%)

---

## Conclusion

The classification confidence issue stems primarily from query-document length mismatch and model selection. A phased approach starting with model upgrade and query enhancement offers the best balance of impact and maintainability.

**For immediate action**: Implement Approach #1 + #2 for 23-37% improvement with low-medium maintenance cost.

**For advanced needs**: Add hierarchical classification or hybrid search for 35-50%+ total improvement.

**For maximum performance**: Consider fine-tuned embeddings only if required by business needs and ML infrastructure is available.

All improvement calculations are estimates based on published research and should be validated with a labeled test set specific to this NACE classification task.
