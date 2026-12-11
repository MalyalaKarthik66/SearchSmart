# AGENTS.md --- Search Smart Implementation Contract

**Project:** Search Smart\
**Authority:** This file is the mandatory implementation contract for AI
coding agents and human contributors.\
**Architecture source:** `architecture.md`\
**Status:** Fixed decisions; no technology or design alternatives are to
be presented during implementation.

------------------------------------------------------------------------

## 1. Mission and operating rules

Build Search Smart as a working, testable e-commerce autocomplete
application that demonstrates exact prefix retrieval with two
independently implemented algorithms:

1.  **Naive Approach:** linear scan over the complete searchable-term
    list.
2.  **Trie Approach:** character-level Trie lookup followed by candidate
    enumeration.

Both implementations must return the same eligible exact-prefix
candidate set before shared ranking. Both must use the same downstream
graph enrichment, session preference, ranking, Top-5 selection, and
response contract. The selected retrieval algorithm is the only
intentional algorithmic difference in the comparison.

Treat `architecture.md` as the source of truth for product scope, data
structures, feature behaviour, metrics, benchmark methodology, and
acceptance criteria. Treat this `AGENTS.md` as the binding engineering
playbook for how to implement it.

### Non-negotiable agent behaviour

-   Inspect the repository, `architecture.md`, this file, package
    manifests, tests, and existing runtime before editing.
-   Preserve working code and established project conventions unless
    they conflict with a binding requirement in these documents.
-   Do not ask the user to choose between frameworks, languages,
    algorithms, styling systems, data stores, or architecture patterns.
    The decisions below are final.
-   Do not silently omit a required feature, replace it with a mock, or
    mark it complete without implementation and tests.
-   Do not add optional features before all mandatory completion gates
    pass.
-   Do not fabricate benchmark results, screenshots, API responses, test
    output, or completion claims.
-   Do not perform a broad rewrite when a focused change is sufficient.
-   Before editing, provide a concise implementation plan and identify
    relevant files. Then implement the current gate, run its tests, and
    report actual outcomes.
-   If a genuine contradiction, missing credential, unavailable
    dependency, destructive operation, or requirement that cannot be met
    safely is found, stop only the affected work, explain the concrete
    blocker, and continue independent work. Do not invent a new
    architecture.
-   Keep code, comments, identifiers, UI labels, and documentation
    professional and technically precise. Avoid promotional claims such
    as "instant" unless backed by measurements.
-   Keep secrets out of source control. No authentication system is
    required for this project.

## 2. Fixed technology decisions

Use this stack throughout the project. Do not introduce competing
frameworks or languages.

### Backend

-   **Language:** Java 21 LTS.
-   **Framework:** Spring Boot 3.x.
-   **Build and dependency management:** Maven with a Maven Wrapper
    committed to the repository.
-   **API style:** Spring MVC REST endpoints returning JSON.
-   **Data representation:** Java records for immutable API DTOs and
    domain value objects where appropriate; ordinary classes for mutable
    Trie nodes and LRU links.
-   **CSV/JSON loading:** Jackson for JSON and Jackson CSV data binding
    for CSV input.
-   **Testing:** JUnit 5, AssertJ, and Spring Boot Test. Use Mockito
    only at external boundaries; prefer direct unit tests for data
    structures.
-   **Microbenchmarking:** JMH in a dedicated benchmark source
    set/module. Never use ad-hoc single-call timings as the formal
    algorithm benchmark.
-   **Logging:** SLF4J through Spring Boot's standard logging
    integration.
-   **Persistence:** Local CSV/JSON files loaded into memory at startup.
    No database server.

### Frontend

-   **Language:** TypeScript with strict compiler settings.
-   **Framework:** React.
-   **Build tooling:** Vite.
-   **Package manager:** pnpm, with the lockfile committed.
-   **Styling:** CSS Modules with plain CSS and CSS custom properties.
    Do not add a component framework or utility-CSS framework.
-   **Icons:** Lucide React.
-   **Unit/component tests:** Vitest and React Testing Library.
-   **Browser-level tests:** Playwright.
-   **API communication:** Native `fetch` behind a typed API client. Do
    not add Redux or another global state library; use React state and
    small, focused hooks.

### Integration and development

-   **API contract:** REST/JSON under `/api/v1`.
-   **Local development:** Run frontend and backend as two local
    processes. Configure Vite development proxy to forward `/api` to
    Spring Boot.
-   **Cross-origin policy:** Use the Vite proxy in development and a
    narrowly scoped Spring configuration for the production frontend
    origin. Never use wildcard CORS as a convenience.
-   **Deployment:** A single Spring Boot application serves the API; the
    built frontend may be served by the same application for a simple
    single-origin deployment. Do not introduce containers,
    orchestration, cloud infrastructure, or microservices unless a later
    explicit project requirement changes scope.
-   **Data source:** Version-controlled, licensed or clearly synthetic
    local dataset files. Document provenance and licence for any
    external dataset.

### Version policy

Use mutually compatible stable releases available when the project is
implemented. Pin resolved versions through Maven dependency management
and the pnpm lockfile. Do not use snapshot, nightly, alpha, beta, or
release-candidate dependencies. Do not upgrade major versions as
incidental cleanup.

## 3. Fixed architecture and module boundaries

Use a modular monolith. Keep algorithm logic independent of Spring
controllers and frontend code.

Backend package structure:

``` text
backend/src/main/java/.../
  api/
    SearchController
    BenchmarkController
    HistoryController
    dto/
  application/
    SearchService
    SearchRequestValidator
    SearchPipeline
  domain/
    Product
    SearchTerm
    SearchSuggestion
    SearchContext
    SearchAlgorithm
  normalization/
    SearchNormalizer
  indexing/
    DatasetLoader
    DatasetValidator
    IndexBuilder
    IndexSnapshot
  algorithms/
    PrefixSearch
    LinearPrefixSearch
    TriePrefixSearch
    TrieNode
    TopKSelector
  graph/
    RelationshipGraph
    Relationship
    GraphEnricher
  history/
    SessionHistoryStore
    SessionPreferences
    PreferenceScorer
  ranking/
    RankingEngine
    RankingFeatures
    RankingWeights
  cache/
    LruSuggestionCache
    CacheKey
    CacheEntry
  benchmark/
    BenchmarkRunner
    BenchmarkMetrics
    BenchmarkReport
  configuration/
  exception/
```

Frontend structure:

``` text
frontend/src/
  app/
  components/
    SearchBar/
    SuggestionDropdown/
    InlineCompletion/
    AlgorithmTabs/
    MetricsDashboard/
    BenchmarkHistory/
    FullscreenToggle/
  features/
    search/
    benchmark/
    session/
  hooks/
  services/
    apiClient.ts
    searchService.ts
    benchmarkService.ts
  types/
  styles/
  test/
```

Keep tests alongside their modules or in the corresponding test package.
Do not create empty classes/directories for deferred features. Do not
create a separate service for every package. Do not put algorithm code
in controllers, React components, or API DTOs.

### Dependency direction

Allowed direction:

`api -> application -> domain/interfaces`

`application -> algorithms, indexing, graph, history, ranking, cache`

`algorithms` may depend on domain search-term types, but must not depend
on Spring, HTTP, React, or UI types.

`frontend -> typed API client -> REST API`

The Trie and linear scan must be invocable directly in unit tests
without starting Spring Boot.

## 4. Fixed domain rules and data contract

### 4.1 Searchable terms

The primary dataset is an e-commerce product catalogue. Each searchable
term must retain:

-   stable `termId`;
-   `displayText` preserving user-facing case and spacing;
-   `normalisedText` used for exact matching;
-   `entityType` (`PRODUCT`, `BRAND`, `CATEGORY`, or `CURATED_PHRASE`);
-   `entityId`;
-   `globalFrequency`;
-   `recencyScore`;
-   `active`.

Product records must retain stable product ID, display name,
brand/category identifiers, optional attributes, popularity/search
count, active status, and optional target URL.

A product may contribute multiple terms only through explicit dataset
rules. Deduplicate by the canonical normalised term plus entity
identity. Do not silently collapse two distinct entities that happen to
share display text.

### 4.2 Dataset requirements

-   The formal performance corpus must contain **at least 10,000 unique
    searchable terms after normalisation and deduplication**.
-   Smaller fixtures are allowed for unit tests only.
-   Prepare reproducible corpus sizes of 1,000, 5,000, 10,000, 25,000,
    and 100,000 terms where feasible. A 500,000-term stress corpus is
    optional and must not block the project.
-   The same immutable term snapshot must feed both algorithms.
-   The benchmark must report the actual unique term count, not CSV row
    count.
-   Reject malformed required fields and duplicate IDs. Report invalid
    rows with row number and reason. Do not silently discard bad data.
-   Inactive terms must not be suggested.
-   Keep dataset generation/loading outside the timed query section
    unless measuring index construction.

### 4.3 Normalisation policy

Implement one shared `SearchNormalizer` and use it at dataset ingestion
and query time.

The fixed policy is:

1.  Unicode NFKC normalisation.
2.  `Locale.ROOT` case folding via lowercase conversion.
3.  Trim leading/trailing whitespace.
4.  Collapse every internal run of Unicode whitespace to one ordinary
    space.
5.  Preserve accents, punctuation, digits, and meaningful symbols; do
    not transliterate or strip them.
6.  Reject null input; treat a blank normalised query as an empty query
    with no suggestions.
7.  Keep original display text unchanged.

Use Unicode code points for Trie transitions, not UTF-16 `char` units.
Do not create a second normalisation path in the frontend; the backend
is authoritative. The frontend may trim for presentation but must send
the raw query to the API.

### 4.4 Exact-prefix eligibility

A candidate is eligible only if:

`candidate.normalisedText.startsWith(query.normalisedPrefix)`

Graph links, history, popularity, and ranking may reorder eligible
candidates but must never add a term that fails this predicate. No
fuzzy, substring, semantic, or "related item" result may enter the
exact-prefix suggestion list.

## 5. Fixed algorithm decisions

### 5.1 Shared interface

Define one small interface, such as:

``` java
public interface PrefixSearch {
    List<SearchTerm> findCandidates(String normalisedPrefix, IndexSnapshot index);
}
```

Use an enum with exactly `NAIVE` and `TRIE` for the mandatory
user-facing algorithm selector. The service chooses the implementation
through a fixed registry/map. Do not use reflection or user-provided
class names.

### 5.2 Naive linear scan

-   Store terms in an immutable array/list in the index snapshot.
-   Iterate through the complete list for each query.
-   Use `String.startsWith(normalisedPrefix)`.
-   Collect all exact-prefix matches before passing them to the common
    ranking pipeline.
-   Do not sort, rank, use the Trie, or use a hidden index inside this
    implementation.
-   Complexity description: conservative `O(N * P)` character comparison
    work, where `N` is the term count and `P` is query-prefix length;
    candidate storage is `O(C)`.

### 5.3 Standard Trie

-   Implement a standard character-level Trie first.
-   Each node stores `Map<Integer, TrieNode>` children keyed by Unicode
    code point, a terminal marker, and terminal term IDs.
-   Shared `SearchTerm` objects remain in the immutable index map; do
    not duplicate complete product metadata at every Trie node.
-   Insert each unique normalised term once according to the
    deduplication policy.
-   Query by walking one edge per Unicode code point. Missing edge
    returns an empty candidate list.
-   Once the prefix node is found, enumerate terminal terms in its
    subtree and collect all eligible candidates for the initial correct
    implementation.
-   Apply the exact-prefix predicate in tests and, where appropriate,
    defensive assertions.
-   Complexity: prefix navigation is expected `O(P)`; total retrieval
    also includes subtree traversal `O(S)` and candidate collection
    `O(C)`. Never describe the unoptimised full enumeration as
    `O(P + 5)`.
-   Count transitions and visited nodes consistently. For the exercise,
    exclude the root when reporting transitions and include it when
    reporting visited nodes.
-   Preserve deterministic traversal ordering (code-point ascending) for
    reproducible tests, while final suggestion order is decided by the
    ranking engine.

### 5.4 Top-5 rule

`K = 5` is fixed for the product experience. The backend is
authoritative and must return zero to five suggestions. The frontend
must defensively render at most five.

Start with full candidate enumeration, common ranking, and bounded Top-5
selection. Add precomputed per-node Top-K metadata only after
correctness and baseline benchmarks pass. Any optimisation must preserve
personalised candidate diversity and be measured for index-build time
and memory. Do not claim bounded `O(P + K)` unless candidate retrieval
genuinely avoids scanning the remaining subtree.

### 5.5 Shared downstream pipeline

For both algorithms, execute the same sequence:

1.  validate and normalise query;
2.  resolve cache according to the selected cache mode;
3.  retrieve exact-prefix candidates using the selected algorithm;
4.  apply active-term and exact-prefix eligibility checks;
5.  enrich candidates using the relationship graph;
6.  read session preference features;
7.  compute the same ranking score;
8.  select at most five using the same deterministic tie-break;
9.  cache valid final results;
10. return suggestions and metrics.

No algorithm-specific ranking formula, graph traversal, history logic,
or Top-K behaviour is allowed.

### 5.6 Relationship graph

-   Use an in-memory adjacency-list graph.
-   Nodes represent product, brand, and category entities.
-   Edges are explicit, typed, and weighted (for example `BELONGS_TO`,
    `MADE_BY`, `ACCESSORY_FOR`, `RELATED_TO`).
-   Keep graph data shared and read-only during a query.
-   Graph enrichment may adjust scores only for candidates already
    retrieved by exact prefix.
-   Avoid recursive unbounded graph traversal. Use a bounded one-hop
    enrichment policy for the initial implementation.
-   No graph database and no semantic/vector search.

### 5.7 Session history

-   No account or login system.
-   Use a generated opaque session ID stored by the browser and sent
    with requests.
-   Store a bounded recent-search deque and frequency map per session in
    memory.
-   Update history only after a user explicitly selects or submits a
    suggestion, never on each keystroke.
-   Apply a bounded session store and expiry policy to avoid unbounded
    memory growth.
-   Do not share personalised cache entries across sessions.
-   Do not treat session ID as authentication or sensitive identity.

### 5.8 Ranking

Use the architecture's initial weighted score:

`score = 0.40 * prefix + 0.25 * graph + 0.20 * history + 0.15 * frequency`

All feature values must be normalised to `[0, 1]` using documented,
deterministic rules. Keep weights in one immutable configuration class.
Do not duplicate weights in UI or API code.

These weights are the agreed starting model, not scientifically
validated constants. Do not tune them without a labelled evaluation
dataset and recorded comparison. Do not call the score a probability.

Tie-break in this exact order: 1. higher total score; 2. higher global
frequency; 3. lexicographically smaller normalised text by Unicode
code-point order; 4. lexicographically smaller stable term ID.

This guarantees stable output across runs.

### 5.9 LRU cache

Implement LRU with a `HashMap` plus a custom doubly linked list. Both
lookup/recency update and eviction must be `O(1)` average time.

-   Capacity is bounded and configured centrally.
-   Cache the final ordered Top-5 response, not an incomplete
    intermediate list.
-   Cache key must include normalised prefix, algorithm, index version,
    ranking version, and session/preference version when personalised.
-   Never allow one session's personalised ordering to leak to another
    session.
-   Invalidate or bypass entries when index/ranking versions change.
-   Support explicit `BYPASS`, `ENABLED`, and `CLEAR` benchmark/cache
    modes.
-   Cold algorithm comparisons must use `BYPASS` or a cleared cache for
    both algorithms.
-   Warm cache experiments must be reported separately.

## 6. API contract

All endpoints are versioned under `/api/v1`.

### Search

`POST /api/v1/search`

Request:

``` json
{
  "query": "mic",
  "algorithm": "TRIE",
  "sessionId": "opaque-session-id",
  "cacheMode": "BYPASS"
}
```

Response shape:

``` json
{
  "query": "mic",
  "algorithm": "TRIE",
  "suggestions": [
    {
      "termId": "term-001",
      "displayText": "Microphone",
      "normalisedText": "microphone",
      "entityType": "PRODUCT",
      "score": 0.91
    }
  ],
  "metrics": {
    "candidateCount": 12,
    "returnedCount": 5,
    "retrievalNanos": 12345,
    "graphEnrichmentNanos": 2345,
    "historyLookupNanos": 1234,
    "rankingNanos": 3456,
    "cacheStatus": "BYPASS",
    "indexVersion": "index-v1"
  }
}
```

The numeric values above are schema examples only; never hard-code them
as measurements. Use Java `long` nanoseconds internally and convert to
milliseconds only for display. Avoid exposing internal stack traces.

### Additional endpoints

-   `GET /api/v1/health` --- health/readiness and dataset/index status,
    without exposing secrets or local file paths.
-   `POST /api/v1/history/selection` --- records an explicit
    selected/submitted term for a session.
-   `POST /api/v1/benchmark/run` --- runs a bounded, predefined
    benchmark workload and returns actual summary metrics.
-   `GET /api/v1/benchmark/history` --- returns recorded benchmark runs
    for the current application process.

Validate request sizes and enum values. Return consistent error JSON
with a stable error code and human-readable message. Do not accept
arbitrary filesystem paths, code, query expressions, or benchmark
parameters that can cause unbounded work.

## 7. Frontend interaction contract

### 7.1 Layout

-   Desktop default: application/search panel occupies approximately
    two-thirds of available width; metrics dashboard occupies one-third.
-   Narrow screens: stack panels vertically or move metrics into a
    dedicated drawer/tab. Never squeeze both into unusable columns.
-   The app panel has a CSS-based expand/restore control. Do not invoke
    browser fullscreen APIs.
-   Restore must preserve current query, selected algorithm, and
    benchmark history.

### 7.2 Tabs

Exactly two tabs: - `Naive Approach` - `Trie Approach`

Both tabs share the same React components and interaction state model.
Switching tabs preserves the query and reruns the request with the
selected algorithm. Do not duplicate the entire page for each algorithm.

### 7.3 Search input and suggestions

-   Search on each input change; debouncing is deferred.
-   Dropdown shows no more than five results.
-   Grey inline completion is derived from the first suggestion only
    when its normalised text begins with the current normalised query.
-   Keep display text and typed text distinct so case/spacing do not
    corrupt the user's input.
-   Show a clear-search control.
-   Empty query shows no suggestions.
-   Loading, empty, and error states must be explicit and accessible.
-   Prevent stale network responses from overwriting newer query
    results. Use `AbortController` or a monotonically increasing request
    sequence.
-   Do not render stale suggestions while presenting them as results for
    a newer query.

### 7.4 Keyboard behaviour

-   Down Arrow: move highlight to next suggestion, bounded at the last
    item.
-   Up Arrow: move highlight to previous suggestion, bounded at the
    first item.
-   Enter: select highlighted suggestion; if none is highlighted, submit
    the current query.
-   Tab: accept the inline completion when available; otherwise preserve
    normal browser tab behaviour.
-   Escape: close dropdown and clear highlight without deleting typed
    text.
-   Mouse click: select the clicked suggestion.
-   Right Arrow: do not implement as a separate completion action in the
    mandatory version.
-   Do not intercept keys when the dropdown is closed or when doing so
    would interfere with normal editing/navigation.
-   Implement ARIA combobox/listbox semantics, stable option IDs,
    `aria-expanded`, `aria-controls`, and `aria-activedescendant`.

### 7.5 Selection and history

Selecting or submitting a suggestion updates the session-history
endpoint. Typing alone does not. Keep history updates separate from the
latency-critical prefix query.

### 7.6 Metrics dashboard

Display real per-query values for: - selected algorithm and query; -
candidate count and returned count; - retrieval, graph enrichment,
history lookup, ranking, cache lookup, and total backend time where
instrumented; - cache status and index version; - correctness status
only when validated against a known oracle.

Cumulative dashboard must show, separately for each algorithm: - query
count; - average, median/P50, P95, P99, and maximum latency; -
throughput only from a controlled load run; - index build time and
memory; - cache hit rate; - correctness rate; - ranking metrics only
when relevance labels exist.

Clearly distinguish backend latency from browser end-to-end latency.
Label units. Never show placeholder numbers as live metrics.

## 8. Benchmarking contract

Formal benchmarking is a deliverable, not a decorative dashboard
feature.

### Required experiment design

-   Minimum 10,000 unique terms after normalisation/deduplication.
-   Test corpus sizes: 1K, 5K, 10K, 25K, and 100K where feasible.
-   Use the same fixed query list for both algorithms and all corpus
    sizes.
-   Include one-character, medium, and long prefixes; common, rare,
    broad, and zero-match prefixes.
-   Compare cold algorithmic retrieval with cache bypassed.
-   Run warm-cache tests separately.
-   Ensure identical runtime, machine, data snapshot, query order, and
    downstream settings.
-   Warm up the JVM before measurement.
-   Use JMH for microbenchmarks; include warmup, measurement iterations,
    forks, and dataset setup outside the timed method.
-   Also measure index construction time and memory independently.
-   Report average, median/P50, P95, P99, maximum, and throughput only
    under a defined concurrent workload.
-   Identify the observed corpus size where Trie latency becomes
    consistently lower for the tested workload. There is no universal
    crossover size.
-   Store raw results as CSV and a concise reproducible report as
    Markdown under `results/`.
-   Include hardware, OS, Java version, JVM flags, corpus term count,
    query set, warmup/iteration configuration, cache mode, and timing
    boundaries.
-   Do not compare one algorithm with a warm cache and the other with a
    cold cache.
-   Do not claim the Trie is always faster for every prefix or dataset
    size.
-   Do not include index construction in query latency unless explicitly
    measuring startup/index-build cost.
-   Never pre-fill or invent benchmark values.

### Required correctness fixtures

For dictionary `["cat", "car", "cart", "dog", "dot"]`: - prefix `ca`
returns exactly `cat`, `car`, `cart` as an unordered candidate set.

For dictionary `["apple", "app", "application", "apt", "banana"]`: -
`app` returns `app`, `apple`, `application`; - `ap` returns `app`,
`apple`, `application`, `apt`.

For dictionary `["data", "date", "day", "dark", "cat"]`: - `da` returns
`data`, `date`, `day`, `dark`; - `dat` returns `data`, `date`; - `da`
requires two Trie transitions; `dat` requires three; - node-visit counts
include the root, so they are three and four respectively.

Prefix monotonicity invariant:

`matches(prefix + nextCodePoint) ⊆ matches(prefix)`

The final ranked Top-5 lists are not required to be strict subsets
because ranking/context can reorder or displace results; the invariant
applies to the full exact-prefix candidate sets before ranking.

### Benchmark correctness and fairness

Before comparing latency, assert that both algorithms return equal
candidate ID sets for every query. Only then run timing trials. Use a
trusted independent `startsWith` oracle for expected candidates. Keep
candidate retrieval timing separate from graph/ranking/cache timing.

## 9. Testing requirements

Every implementation gate adds tests before the next gate begins.

### Backend unit tests

-   Normalisation: case, whitespace, NFKC, punctuation, accents, Unicode
    supplementary code points, blank input.
-   Dataset: invalid rows, duplicate IDs, deduplication, inactive terms,
    10K unique-term count.
-   Linear scan: exact matches, no matches, empty prefix policy, case
    normalisation, inactive filtering.
-   Trie: insertion, terminal prefix, shared prefixes, missing edge,
    empty prefix, duplicate terms, Unicode code points, deterministic
    traversal.
-   Differential tests: linear and Trie candidate sets match the
    independent oracle over generated datasets and a fixed query corpus.
-   Prefix progression monotonicity.
-   Top-5 limit and deterministic tie-break.
-   Graph: typed edges, bounded traversal, no candidate injection.
-   History: update only on selection/submission, bounded deque, expiry,
    session isolation.
-   LRU: hit, miss, recency update, eviction, capacity,
    invalidation/versioning, session isolation.
-   API: validation, error contract, response count, algorithm
    selection.
-   Benchmark: cache bypass, warm cache isolation, identical query
    corpus and candidate-set equality.

### Frontend tests

-   Tab switching preserves query and changes selected algorithm.
-   Input triggers requests and stale responses are ignored.
-   Dropdown has at most five results.
-   Inline completion only appears for valid prefix continuation.
-   Keyboard navigation and selection.
-   Escape closes without deleting input.
-   Clear search resets query and suggestions.
-   Full-screen/restore preserves query and algorithm.
-   Metrics display actual API values and correct units.
-   Loading, no-results, and error states.
-   Accessible combobox semantics.

### End-to-end tests

Use Playwright for the main user journey: 1. load the application and
verify dataset readiness; 2. search a known prefix under Naive; 3.
search the same prefix under Trie; 4. verify equal candidate correctness
and Top-5 cap; 5. switch tabs while retaining the query; 6. use keyboard
to select a suggestion; 7. verify history changes only after selection;
8. toggle expand/restore; 9. run the benchmark and inspect generated
report availability.

No test may depend on real external APIs or network access.

## 10. Mandatory implementation gates

Work in this order. Do not skip or combine gates merely to produce a
larger initial code dump.

### Gate 0 --- Repository reconnaissance

-   Inspect all files, git status, current branches, manifests, scripts,
    README, architecture, and existing tests.
-   Identify what already works and what is incomplete.
-   Do not overwrite existing work.
-   Produce a short file-level implementation plan and note any
    conflicts with this contract.

**Exit condition:** repository map and safe implementation plan exist.

### Gate 1 --- Dataset and normalisation

-   Implement domain records, normaliser, CSV/JSON loader, validation,
    deduplication, and immutable index snapshot.
-   Supply a deterministic e-commerce dataset with at least 10,000
    unique terms for formal benchmarking.
-   Add dataset provenance/licence documentation.

**Exit condition:** loader tests pass and startup reports actual unique
term count.

### Gate 2 --- Linear baseline

-   Implement the simple full-list scan.
-   Add exact-prefix oracle tests and candidate count metrics.
-   No ranking/cache/UI dependency.

**Exit condition:** linear implementation matches oracle for all
fixtures and generated cases.

### Gate 3 --- Standard Trie

-   Implement Unicode-code-point transitions and subtree candidate
    enumeration.
-   Add traversal/node-count diagnostics for tests.
-   Differential-test against linear scan.

**Exit condition:** all Trie tests pass and candidate ID sets equal
linear/oracle results.

### Gate 4 --- Shared Top-5 pipeline

-   Implement exact-prefix guard, graph enrichment, session preference
    lookup, scoring, deterministic tie-break, and Top-5.
-   Keep candidate retrieval algorithm-specific and everything after it
    shared.
-   Add ranking and pipeline tests.

**Exit condition:** both algorithms return identical eligible candidate
sets and use the same pipeline; no more than five results.

### Gate 5 --- Session history and LRU

-   Implement bounded in-memory session history.
-   Implement custom HashMap + doubly linked list LRU.
-   Implement cache modes and version-safe keys.

**Exit condition:** all isolation, eviction, invalidation, and
selection-update tests pass.

### Gate 6 --- REST API

-   Implement typed DTOs, controllers, validation, error handling,
    health endpoint, search, history, and benchmark routes.
-   Keep HTTP layer thin.

**Exit condition:** API integration tests pass and OpenAPI or endpoint
documentation is current.

### Gate 7 --- Frontend shell and search UX

-   Build the shared two-tab interface, search bar, dropdown, inline
    completion, keyboard interactions, responsive split layout, and
    expand/restore.
-   Connect through typed API client.
-   Implement stale-request protection.

**Exit condition:** component and browser tests pass for all required
interactions.

### Gate 8 --- Live metrics

-   Connect actual backend timing fields and cumulative client-side run
    history.
-   Distinguish per-query timing, backend total, UI end-to-end, cold,
    warm, and bypassed measurements.
-   No placeholder metrics.

**Exit condition:** metrics reconcile with API responses and units are
correct.

### Gate 9 --- Formal benchmark and report

-   Add JMH benchmarks and fixed query/corpus configuration.
-   Run corpus sizes and prefix classes.
-   Verify candidate equality before timing.
-   Generate CSV and Markdown report with environment and methodology.

**Exit condition:** reproducible report identifies observed crossover
and includes real raw measurements.

### Gate 10 --- Optional enhancements

Only after all previous gates pass: - optional debouncing; - optional
Trie node Top-K metadata or Radix Trie; - optional typo correction; -
optional external product navigation/data.

Do not implement embeddings, vector databases, Redis, authentication,
payments, or microservices as part of this project.

## 11. Engineering quality rules

-   Use meaningful names and small cohesive methods.
-   Prefer immutable data and constructor injection.
-   Keep configuration centralised and validated at startup.
-   Avoid static mutable global state.
-   Avoid broad exception catches; map known failures to stable API
    errors and log unexpected failures with correlation context.
-   Never log full session histories or sensitive request data.
-   Use bounded collections for cache, session state, and benchmark
    history.
-   Avoid premature abstractions and speculative plugin systems.
-   Do not add a dependency when the JDK or selected stack already
    provides the required capability.
-   Keep API DTOs separate from internal domain objects.
-   Keep the frontend typed; do not use `any` to silence compiler
    errors.
-   Make components accessible and keyboard-operable.
-   Ensure empty, loading, error, and success states are implemented.
-   Keep generated benchmark output out of source code; commit only the
    report/data artefacts intended for project evidence.
-   Add or update README instructions whenever setup, commands, or API
    behaviour changes.
-   Ensure `.gitignore` excludes build outputs, `node_modules`, local
    environment files, IDE files, logs, and generated temporary
    datasets, but does not exclude source datasets or committed
    benchmark evidence.
-   Do not add Docker, Kubernetes, Terraform, cloud services, or CI
    complexity unless explicitly required later.

## 12. Required developer commands and scripts

Provide a root-level README with the exact commands actually supported
by the repository. At minimum, maintain scripts for:

-   backend tests;
-   backend application run;
-   frontend development server;
-   frontend unit tests;
-   frontend production build;
-   Playwright end-to-end tests;
-   formal JMH benchmark execution;
-   benchmark report generation.

Use Maven Wrapper and pnpm scripts. Do not document commands that have
not been verified.

## 13. Completion and reporting protocol

At the end of each gate, report:

1.  **Implemented:** exact behaviour and modules added/changed.
2.  **Validation:** commands executed and actual pass/fail counts.
3.  **Evidence:** benchmark files, screenshots, API examples, or test
    outputs that genuinely exist.
4.  **Known limitations:** concrete remaining work.
5.  **Next gate:** the next single implementation objective.

Never state "complete" if tests were not run. If a command cannot run
because of the environment, state that precisely and do not substitute a
guessed success.

## 14. Final definition of done

Search Smart is complete only when:

-   all mandatory gates pass;
-   both algorithms return equivalent exact-prefix candidate sets;
-   Trie and linear implementations are independently testable;
-   all shared ranking/context/cache stages are identical;
-   the backend enforces Top-5;
-   the UI implements both tabs and all required interactions;
-   metrics are measured and labelled correctly;
-   the formal benchmark uses at least 10,000 unique terms;
-   cold comparisons and warm-cache measurements are separate;
-   the report contains real latency distributions, memory/index-build
    measurements, environment details, and the observed crossover for
    the tested workload;
-   correctness, accessibility, and end-to-end tests pass;
-   optional features have not displaced or compromised the required
    baseline.

**Final instruction:** Implement the architecture as written. Make
engineering decisions only within the fixed constraints above. Do not
turn settled requirements into questions, alternatives, or preference
menus.
