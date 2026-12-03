# Phase 1 retro (weeks 1 to 6)

## What I built
- Week 1: Python foundations (aliasing, mutable defaults, decorators, generators, async) and ML basics: overfitting (99% train vs 72% validation), imbalance and ROC-AUC, leakage, temporal CV.
- Week 2: LLM basics and tokens, structured extraction of real-estate listings, local model with Ollama, FastAPI service with Docker (0.78 field accuracy locally).
- Week 3: chunking, bge-m3 embeddings, pgvector, a first RAG, reranking, hybrid BM25 + vectors.
- Week 4: test set from the handbook, retrieval eval, LLM judge (fixed its leniency bias with a stricter rubric), stage timing, error analysis.
- Week 5: tools, an agent loop, the visits API, guardrails and confirmation for write tools, an MCP server, scenario-based agent eval.
- Week 6: ARCD corpus, Arabic normalization, light stemming, Arabizi detection, sentence chunking, doc-level eval: recall@5 0.63 to 0.90 with normalization + stemming.

## What Phase 1 taught me
- Measure before believing: a number needs its context (dataset, sample, k, level).
- For Arabic, cleaning the text beats a bigger model; normalization alone moved recall more than anything else.
- Guardrails belong in the API and the code, not only in the prompt.
- An LLM judge is lenient by default and has to be checked against my own labels.

## What slipped
- Practice: I understand concepts globally but avoid writing code from memory.
- Some reports stayed as templates (day 35) and the vector/hybrid ARCD run was never done.
- Notes got shorter as the weeks went on.

## For Phase 2
- Write code from memory for at least one function each day before opening the solution.
- Finish each "done when" with real numbers before moving on.
- First task: fill the vector and hybrid rows of the ARCD table.
