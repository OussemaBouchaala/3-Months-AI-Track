# Phase 1 report: Arabic RAG prototype

## Summary
In Phase 1 (weeks 1 to 6) I went from Python and ML fundamentals to an Arabic retrieval pipeline with its own evaluation harness, tested on ARCD, a real Arabic reading-comprehension dataset. On 100 ARCD questions (seed 0, document level), keyword search with Arabic normalization and light stemming finds the right paragraph in the top 5 for **0.90** of the questions, up from **0.63** with raw tokens. The vector and hybrid variants are built but not yet measured on ARCD.

## Corpus
- ARCD (Arabic Reading Comprehension Dataset), Modern Standard Arabic, Wikipedia paragraphs.
- 1,395 questions over 460 unique paragraphs after deduplication by exact context text (day 36).
- 460 paragraphs became 804 chunks with the sentence-aware chunker (day 40).
- Evaluation sample: 100 questions, `random.Random(0)`, recall counted at document level.

## Pipeline
- Normalization (day 37): diacritics, tatweel, alef variants (أ إ آ to ا), taa marbuta, ى, Arabic-Indic digits.
- Keywords (day 38): light stemming of prefixes like وال / بال / ال with a minimum stem length, BM25 from Week 3.
- Mixed text (day 39): detection of Arabizi and French in Tunisian messages ("9adeh 2 dyar").
- Chunking (day 40): whole sentences (Arabic ؟ and ؛ included), max 500 characters, 1 sentence of overlap, ids `d12-c3` that keep the document.
- Embeddings (day 16): bge-m3 through Ollama; hybrid = BM25 + vectors fused with RRF (day 20); reranking (day 19).
- Answer and judging (weeks 3 to 4): answer from the chunks only, LLM judge checked against my labels.

## Results
100 ARCD questions, seed 0, document-level recall (`work/day41/arabic_results.md`):

| variant | recall@1 | recall@5 | Δ recall@5 |
|---|---|---|---|
| bm25 raw tokens | 0.45 | 0.63 | +0.00 |
| bm25 normalized + stemmed | 0.60 | 0.90 | +0.27 |
| vector bge-m3 | not run | not run | |
| hybrid (stemmed + vector, RRF) | not run | not run | |

Earlier numbers from the same phase:
- Week 2 extraction service (8 multilingual listings): local qwen2.5:3b reached 0.78 field accuracy, p50 4.62 s, p95 10.21 s.
- Week 4 handbook RAG: reranking was the slowest stage, p95 about 2.5 s; error analysis found 3 retrieval misses (for example "Do you deliver to Sfax?", "Parking nearby?").

## What worked
- Normalization plus light stemming is the biggest gain measured so far: +0.27 recall@5 and +0.15 recall@1 on ARCD, with no model at all. Questions and paragraphs spell alef, taa marbuta and the ال prefix differently, and raw tokens never match.
- Keeping the document id in every chunk id made document-level recall trivial to compute, so 3 chunks of one wrong paragraph can't push the right one out of the top 5.
- The fixed-seed sample means every variant is tested on the same 100 questions, so the table compares like with like.

## What didn't
- The vector and hybrid rows are empty: bge-m3 is not pulled on this machine and `arcd_embeddings.npy` was never generated, so I can't yet say whether embeddings beat stemmed BM25 on Arabic.
- Answer accuracy (`answer_found`) was not measured on ARCD; only retrieval is.
- Over-stemming: some words lose real letters, for example كبيره became بيره, which can create false matches.
- Arabizi and dialect ("n7ab nekri dar fil marsa", "9adeh 2 dyar") are detected but not handled; ARCD is pure MSA, so these numbers say nothing about real client messages.
- Week 2: the API column (0.10 field accuracy at 0.29 s) looks like failed calls rather than a real result and should be re-run before it is quoted.
- The Week 5 agent report (`day35/agent_report.md`) is still the example text, not results from my own 10 scenarios.

## Next
Phase 2 keeps normalization, the stemmed BM25, the sentence chunker and the evaluation harness. First steps: pull bge-m3, run `index_arcd()` and `run_on_arcd()` to fill the vector and hybrid rows, add `answer_found` with the normalizer, fix over-stemming with a stem whitelist or a longer minimum length, and build a small Tunisian/Arabizi test set from real client messages.
