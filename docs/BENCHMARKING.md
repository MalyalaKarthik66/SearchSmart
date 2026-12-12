# SearchSmart — Benchmarking & Relevance Evaluation Report

## 1. Measurement Methodology & Integrity Rules
- **Environment:** Java `21.0.8` (Oracle Corporation), Windows 11 (`amd64`), 16 processors, max heap ~4.0 GB.
- **Data Structure:** Direct-indexed array-backed (`TrieNode[38]`) **Compressed Radix (Patricia) Trie** with startup-precomputed `O(P + M)` diverse Top-M metadata (`M = 48`) and exact `subtreeTermCount` per node.
- **Deterministic Synthetic Data:** Seed `20260412` (`SyntheticCatalogGenerator`) across **28 A–Z categories** (`2,115` products, `444` brands, live default `50,000` unique normalized terms). All catalogue items, baseline activity counts, and demo personas are **synthetic**.
- **Fairness Rules:**
  - Both Linear and Radix Trie operate over the **exact same canonical dictionary**, identical 24-query corpus, and identical exact-prefix semantics.
  - Full exact-prefix candidate set equivalence (`findExactPrefixCandidates` == `linearScan`) is programmatically asserted at every scale (`1k` → `100k`) before recording timings.
  - Dictionary build time and Radix Trie construction time are reported separately from per-query latency.
  - JVM/JIT warmup rounds run equally for both engines prior to timed loops (`System.nanoTime()`, zero logging inside timed sections).
- **Raw Machine-Readable Artifacts:**
  - [`results/benchmark-results.json`](../results/benchmark-results.json)
  - [`results/retrieval-scaling.csv`](../results/retrieval-scaling.csv)
  - [`results/relevance-evaluation.json`](../results/relevance-evaluation.json)

---

## 2. Fair Retrieval-Only Scaling Benchmark (1k → 100k Unique Terms)

| Target | Actual Unique Terms | Radix Nodes | Est. Radix Memory | Linear Median | Radix Trie Median | Radix Trie P95 | Avg Scanned vs Nodes | Median Speedup | Equivalent |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|:---:|
| 1,000 | 4,122 | 5,716 | 0.84 MB | 87.1 µs | **2.5 µs** | 5.0 µs | 4,122 vs 4.4 | **34.8×** | True |
| 5,000 | 5,000 | 6,713 | 1.00 MB | 120.4 µs | **2.6 µs** | 7.7 µs | 5,000 vs 4.4 | **46.3×** | True |
| **10,000** | **10,000** | **12,791** | **1.90 MB** | **141.8 µs** | **3.0 µs** | **6.7 µs** | **10,000 vs 4.4** | **47.3×** | **True** |
| 25,000 | 25,000 | 33,728 | 4.95 MB | 301.4 µs | **2.6 µs** | 4.8 µs | 25,000 vs 4.4 | **115.9×** | True |
| **50,000** | **50,000** | **68,141** | **10.17 MB** | **444.1 µs** | **2.9 µs** | **6.7 µs** | **50,000 vs 4.7** | **153.1×** | **True** |
| **100,000** | **100,000** | **143,958** | **22.24 MB** | **1,171.1 µs** | **3.7 µs** | **9.0 µs** | **100,000 vs 4.8** | **316.5×** | **True** |

---

## 3. End-to-End Benchmark (Live 50,000-Term Store — Cache Miss vs Hit Separated)

| Scenario | Samples | Avg Latency | Median Latency | P95 Latency | Throughput | Speedup vs Linear (Median) |
|---|---:|---:|---:|---:|---:|---:|
| `LINEAR_END_TO_END` | 96 | 467.2 µs | 418.7 µs | 741.0 µs | 2,140 ops/s | 1.0× (baseline) |
| `SMART_CACHE_MISS` | 96 | 29.8 µs | **21.2 µs** | 105.0 µs | **33,575 ops/s** | **19.8× faster** |
| `SMART_CACHE_HIT` | 96 | 1.92 µs | **1.50 µs** | 4.90 µs | **520,890 ops/s** | **279.1× faster** |

---

## 4. Relevance Evaluation (Separate from Speed)

Evaluated on the manually labelled synthetic 8-query ground-truth file [`data/relevance-ground-truth.json`](../data/relevance-ground-truth.json):

| Metric | Naive Linear | Optimised Smart |
|---|---:|---:|
| **MRR (Mean Reciprocal Rank)** | 0.688 | **1.000** |
| **Recall@5** | 0.573 | **0.625** |
| Precision@5 | 0.600 | 0.500 |
| NDCG@5 | 0.714 | 0.713 |
