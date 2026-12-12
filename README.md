# SearchSmart — Context-Aware, Personalised E-commerce Autocomplete & Recommendation Engine

**Team:** Malyala Karthik, Rahul, Vinay Kumar  
**Stack:** Java 21 + Spring Boot 3.4.3 (Maven) · React 18 + TypeScript + Vite (npm)  
**Purpose:** Being Zero DSA project comparing a genuine **Naive Linear Scan** baseline against an **Optimised Trie + Contextual Ranking & Intelligence** autocomplete engine on an identical **12,000-term synthetic e-commerce dictionary**.

---

## 1. Key Capabilities

### Dual Search Engines (Fair Comparison)
- **Naive / Linear Search (`LinearSearchEngine`):** Genuine `O(N * L)` linear scan over the shared canonical dictionary using `startsWith`, returning the first `K` matches in alphabetical dictionary order. Never touches the Trie, cache, graph, ranking, or user profile.
- **Optimised / Smart Search (`SmartSearchEngine` + `SmartSearchIntelligenceImpl`):** Character-level Trie retrieval + incremental session traversal + weighted ranking (`0.40 prefix + 0.25 graph + 0.20 user preference + 0.15 popularity + 0.05 trending`) + bounded `PriorityQueue` Top-K + product deduplication + user/profileVersion-isolated LRU cache + conditional Edit-Distance typo fallback + weighted product relationship graph + intent-aware dynamic budget parameter completion (`"best laptop under 8"`).

### All 14 Core Features + Advanced Extension
1. Character-level Trie exact-prefix autocomplete (`TrieIndex`)
2. Multi-word & phrase autocomplete with spaces as ordinary characters
3. Product, brand, category, alias, and phrase indexing with canonical product deduplication
4. Top-K selection using a bounded min-heap `PriorityQueue`
5. Global search popularity (lifetime counters in shared `SearchStats`)
6. Per-user recent search history using a bounded `Deque`
7. Personalised category/brand/product preferences (`UserProfile`)
8. Weighted product relationship adjacency graph (`RelationshipGraphService`, strictly separated from exact-prefix results)
9. Bounded access-order LRU cache keyed by `(query, limit, userId, profileVersion)`
10. Conditional Levenshtein Edit-Distance typo fallback ("Did you mean?")
11. Sliding-window trending searches derived from the **same** `SearchStats` map as lifetime popularity
12. Dropdown + genuine-prefix inline ghost autocomplete (`Tab` / `→` to accept)
13. Configurable UI debouncing (default `150 ms`, reported as a UI request-volume optimisation)
14. Stateful incremental Trie traversal with node stack for append, backspace, and paste/reset
15. **Advanced Extension:** Intent-aware dynamic budget completion (`"best laptop under 8"`) separating strict numeric-prefix completions (`80k`, `85k`, `88k`) from flexible alternatives (`75k`, `90k`), weighting explicit selection above typing, and verifying real catalogue inventory counts

### Application Experience & Layouts
- **Default Split Layout (2/3 Search + 1/3 Live Dashboard):** Browser-style `Naive / Linear Search` and `Optimised / Smart Search` tabs sharing identical inputs and catalogue.
- **Full-Screen Toggle:** Expands the search workspace and restores the exact previous layout on second click.
- **Side-by-Side Comparison Layout (`Change layout`):** Equal Naive (left) and Optimised (right) panels driven simultaneously by **one centrally aligned shared search bar**, each with its own bottom metrics strip plus comparative live dashboard.
- **Responsive Narrow-Screen Fallback:** Stacks panels cleanly below `1024px`.

---

## 2. Quick Start (Clean Checkout)

### Prerequisites
- Java 21 LTS (`java -version`)
- Apache Maven 3.9+ (`mvn -version`)
- Node.js 20+ & npm (`node -v`, `npm -v`)

### Run Backend (Port 8080)
```bash
cd backend
mvn spring-boot:run
```

### Run Frontend (Port 5173)
```bash
cd frontend
npm install
npm run dev
```

Or on Windows PowerShell:
```powershell
.\scripts\start-dev.ps1
```

Open `http://localhost:5173` in your browser.

---

## 3. Running Tests & Verification

### Backend Tests + Benchmark Generation
```bash
cd backend
mvn clean test
```

### Frontend Tests & Production Build
```bash
cd frontend
npm test
npm run build
```

### Full-Stack Live Smoke Test
With backend (`8080`) and frontend (`5173`) running:
```powershell
.\scripts\smoke-test.ps1
```

---

## 4. Measured Performance Summary (Synthetic Seed `20260412`)

Environment: Java `21.0.8` (Oracle), Windows 11 `amd64`, 16 logical CPUs. Raw outputs saved under `results/`.

| Unique Terms | Linear Median | Trie Median | Median Speedup | Candidate Sets Identical |
|---:|---:|---:|---:|:---:|
| 2,980 | 187.0 µs | 43.7 µs | **4.28×** | Yes |
| 5,036 | 118.4 µs | 24.0 µs | **4.93×** | Yes |
| **10,000** | **277.1 µs** | **22.2 µs** | **12.48×** | **Yes** |
| 25,000 | 968.1 µs | 25.3 µs | **38.26×** | Yes |
| 50,000 | 4.12 ms | 39.4 µs | **104.65×** | Yes |
| 100,000 | 7.79 ms | 40.1 µs | **194.21×** | Yes |

- **End-to-End (12,000 terms):**
  - `LINEAR_END_TO_END`: median `1.35 ms` (`680.7 ops/s`)
  - `SMART_CACHE_MISS`: median `23.07 ms` (includes ranking, graph, profile, intent, and conditional typo scan on miss queries)
  - `SMART_CACHE_HIT`: median **`31.5 µs`** (**`13,151.1 ops/s`**, **42.8× faster than Linear**)

See [`docs/BENCHMARKING.md`](docs/BENCHMARKING.md) for full P95, build times, memory estimates, and labelled relevance metrics (`Precision@5`, `Recall@5`, `MRR`, `NDCG@5`).

---

## 5. Documentation Map
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — System architecture, lifecycle, concurrency, assumptions
- [`docs/DATA_STRUCTURES.md`](docs/DATA_STRUCTURES.md) — Shared dictionary, Trie, incremental stack, typed models
- [`docs/INTELLIGENCE.md`](docs/INTELLIGENCE.md) — Shared stats/trending, profiles, graph, ranking, LRU cache, typo, intent parameters
- [`docs/API.md`](docs/API.md) — REST `/api/v1` contract and JSON payloads
- [`docs/BENCHMARKING.md`](docs/BENCHMARKING.md) — Benchmark methodology, measured tables, and relevance evaluation
- [`docs/TEAM_WORKFLOW.md`](docs/TEAM_WORKFLOW.md) — Three-member sequential PR workflow and ownership boundaries
- [`docs/TEST_REPORT.md`](docs/TEST_REPORT.md) — Actual test execution report
- [`docs/CHANGELOG.md`](docs/CHANGELOG.md) — Central changelog across all three members
