# Search Smart --- System Architecture and Design

**Document type:** Architecture and implementation specification\
**Project:** Search Smart\
**Primary use case:** E-commerce product-search autocomplete\
**Status:** Agreed baseline design; optional enhancements explicitly
deferred\
**Core output limit:** Top 5 suggestions (`K = 5`)

------------------------------------------------------------------------

## 1. Project Overview

Search Smart is an autocomplete search engine demonstrated through an
e-commerce-style product search interface.

As a user types a query character by character, the system retrieves
matching product names, brands, categories, and curated search phrases.
It ranks the candidate suggestions using global relevance, product
relationships, and lightweight user/session preferences, then returns no
more than five suggestions.

The project has two primary implementations that can be compared through
the same interface:

1.  **Naive Approach** --- linear scan over the indexed terms.
2.  **Trie Approach** --- prefix-tree retrieval, followed by the agreed
    contextual ranking and caching pipeline.

The purpose is to demonstrate the difference between a brute-force
prefix-search baseline and an indexed approach, while also showing how a
practical autocomplete engine can add ranking, context, personalisation,
and caching.

### 1.1 Core objectives

-   Return suggestions that begin with the exact normalised prefix.
-   Return at most five suggestions.
-   Support character-by-character autocomplete.
-   Demonstrate a naive linear-scan baseline and a Trie-based
    implementation.
-   Use a relationship graph to enrich candidates with product/category
    context.
-   Use lightweight user/session history to personalise ordering.
-   Use an LRU cache to reuse previously computed results.
-   Present identical search experiences for both algorithm tabs so that
    the retrieval algorithm is the meaningful variable.
-   Display live per-query measurements and cumulative benchmark
    comparisons.
-   Provide a full-screen mode for the search application and a way to
    return to the split comparison layout.

### 1.2 Non-goals for the mandatory version

The initial implementation is not intended to be a complete e-commerce
marketplace. It does not require:

-   User registration or login.
-   Payments, carts, checkout, inventory management, or order
    processing.
-   A production database server.
-   A distributed microservice architecture.
-   A neural language model or vector database.
-   External search APIs to make the core autocomplete work.

The product catalogue can initially be loaded from local CSV or JSON
files into memory.

------------------------------------------------------------------------

## 2. Agreed Scope and Priority

### 2.1 Mandatory baseline

The following features are in the agreed initial scope:

1.  Product-search interface resembling a familiar e-commerce search
    experience.
2.  Naive linear-scan implementation.
3.  Trie-based implementation.
4.  Trie candidate retrieval with a strict Top-K result limit of five.
5.  Contextual enrichment using a weighted relationship graph.
6.  Lightweight user/session preference history.
7.  Global and contextual relevance scoring.
8.  LRU caching.
9.  Dropdown suggestions and inline completion.
10. Keyboard navigation and mouse selection.
11. Side-by-side comparison layout with a live metrics panel.
12. Full-screen/restore control for the application panel.
13. Per-query and cumulative benchmark reporting.
14. Correctness tests and reproducible benchmark methodology.

### 2.2 Deferred enhancements

These must not delay the mandatory implementation.

  -------------------------------------------------------------------------
  Enhancement               Priority                Status
  ------------------------- ----------------------- -----------------------
  Debouncing                Later phase             Optional

  Typo tolerance / "Did you Final phase             Optional
  mean?"                                            

  Missing-first-character   Final phase             Optional
  recovery                                          

  Repeated-character        Final phase             Optional
  correction                                        

  Spelling correction       Final phase             Optional

  External product/search   Later phase             Optional
  links                                             

  Live product data from an Later phase             Optional
  external API                                      

  Embedding-based semantic  Future extension        Out of initial scope
  search                                            

  Distributed cache / Redis Future extension        Out of initial scope
  -------------------------------------------------------------------------

The application must work correctly without any deferred enhancement.

------------------------------------------------------------------------

## 3. Terminology and Core Concepts

### 3.1 Prefix

A prefix is a sequence of characters at the beginning of an indexed
term.

For example, `mic` is a prefix of:

-   Microphone
-   Microphone Stand
-   Microsoft
-   Microcontroller

A normal prefix Trie must return only terms that start with the supplied
prefix after normalisation.

### 3.2 Candidate

A candidate is a term retrieved by the search algorithm before final
ranking and Top-K selection.

### 3.3 Top-K

`K` is fixed at **5** for the agreed application behaviour.

The engine must return zero to five suggestions:

\[ ResultCount = `\min`{=tex}(5, NumberOfEligibleSuggestions) \]

The system must not return every matching term to the frontend merely
because the Trie found many matches.

### 3.4 Relevance score

A relevance score is a ranking value used to order candidates. It is not
automatically a probability.

A score of `0.85` must not be described as an 85% probability of
selection unless a separate probabilistic model has been trained and
calibrated.

### 3.5 Relationship graph versus semantic search

A weighted relationship graph represents explicitly modelled
relationships between entities, such as:

-   Product belongs to category.
-   Product is an accessory for another product.
-   Product is offered by a brand.
-   Product is related to another product.

This is not the same as embedding-based semantic search. Embeddings are
not required for the initial implementation.

------------------------------------------------------------------------

## 4. High-Level Architecture

The system has two major workflows:

1.  **Offline/startup indexing workflow** --- prepares the product
    terms, Trie, relationship graph, and global metadata.
2.  **Online search workflow** --- processes a user's prefix, checks
    cache, retrieves candidates, ranks them, caches the final results,
    and returns the Top 5.

### 4.1 Component architecture

``` mermaid
flowchart TD
    A[Product Catalogue and Search Dataset] --> B[Data Loader]
    B --> C[Normalisation and Entity Preparation]
    C --> D[Search Term Records]
    D --> E[Trie / Radix Trie Builder]
    C --> F[Relationship Graph Builder]
    D --> G[Global Frequency and Ranking Metadata]
    E --> H[In-Memory Search Engine]
    F --> H
    G --> H

    U[Search UI] --> I[Search API]
    I --> J[Input Normalisation]
    J --> K{Valid LRU Cache Entry?}
    K -->|Yes| L[Return Cached Top 5]
    K -->|No| M[Candidate Retrieval]
    M --> N[Relationship Enrichment]
    N --> O[User Preference Lookup]
    O --> P[Relevance Scoring]
    P --> Q[Top-5 Selection]
    Q --> R[Update LRU Cache]
    R --> L
    L --> U
    U --> S[Search Interaction Event]
    S --> T[Update Session History]
```

### 4.2 Main components and responsibilities

  -----------------------------------------------------------------------
  Component                           Responsibility
  ----------------------------------- -----------------------------------
  Frontend                            Search input, dropdown, inline
                                      completion, keyboard controls,
                                      tabs, layout, metrics display

  Search API                          Receives query and selected
                                      algorithm; validates and normalises
                                      input

  Linear Search Engine                Baseline prefix candidate retrieval

  Trie Search Engine                  Indexed prefix candidate retrieval

  Relationship Graph                  Provides product, brand, category,
                                      and related-term context

  User Preference Store               Tracks recent searches and
                                      lightweight interests

  Ranking Engine                      Scores and orders candidates

  Top-K Selector                      Returns no more than five
                                      candidates

  LRU Cache                           Reuses valid final suggestion lists

  Index Builder                       Loads data and constructs in-memory
                                      structures

  Benchmark Service                   Measures latency, throughput,
                                      memory, correctness, and other
                                      metrics

  Metrics UI                          Shows per-query measurements and
                                      cumulative comparisons
  -----------------------------------------------------------------------

These can initially be modules within one backend application. Separate
microservices are not required.

------------------------------------------------------------------------

## 5. Data Model and Dataset

The quality of the application depends on the input data. The data
should be structured so that the same catalogue feeds both algorithms
and every supporting component.

### 5.1 Product catalogue

Each product record should have fields similar to:

  -----------------------------------------------------------------------
  Field                   Type                    Purpose
  ----------------------- ----------------------- -----------------------
  `productId`             String/integer          Stable product
                                                  identifier

  `displayName`           String                  Name displayed in
                                                  suggestions

  `normalisedName`        String                  Normalised searchable
                                                  representation

  `brandId`               String                  Brand relationship

  `categoryId`            String                  Category relationship

  `attributes`            List/map                Optional product
                                                  attributes

  `globalSearchCount`     Integer                 Search frequency

  `popularityScore`       Number                  Normalised popularity

  `active`                Boolean                 Whether it can be
                                                  suggested

  `targetUrl`             String, optional        Optional product detail
                                                  or search destination
  -----------------------------------------------------------------------

The display name and normalised name must be separate. Normalisation is
for matching; display text should preserve proper casing and formatting.

### 5.2 Searchable term records

The Trie and linear-scan baseline should operate on a consistent set of
searchable terms.

A term record can contain:

``` text
TermRecord
----------
termId
displayText
normalisedText
entityType       // product, brand, category, curated phrase
entityId
globalFrequency
recencyScore
active
```

A product can contribute more than one searchable term if that is
explicitly part of the dataset design. Avoid accidentally adding
duplicate terms without a defined deduplication policy.

### 5.3 Phrase terms

Phrase autocomplete should be catalogue-driven. Example phrase sources
include:

-   Product names.
-   Brand + product combinations.
-   Category + product combinations.
-   Product + compatible accessory combinations.
-   Curated popular search phrases.
-   Previously completed popular searches.

Spaces are part of the indexed character sequence. A Trie can therefore
index a phrase such as `wireless gaming mouse` and match its beginning
character by character.

Do not generate arbitrary sentences for the e-commerce demonstration.

### 5.4 Dataset sources

Initial options:

1.  A locally prepared synthetic catalogue.
2.  A publicly available product dataset, if its licence and format are
    suitable.
3.  A combination of a small curated dataset and generated records for
    scale testing.

Use the same unique searchable-term dataset for both linear scan and
Trie benchmarks.

Recommended initial scale targets:

  Dataset                      Unique searchable terms
  ------------- --------------------------------------
  Small                                          1,000
  Medium                                        10,000
  Large                                        100,000
  Stress test     500,000, subject to available memory

Do not assume that the largest dataset must be used in the live UI.
Benchmark sizes can be selectable independently.

------------------------------------------------------------------------

## 6. Index Construction Workflow

Index construction must be separated from request handling.

The application must not rebuild the Trie or graph on every keystroke.

### 6.1 Startup/index-build sequence

1.  Load catalogue and search-term data.
2.  Validate required fields.
3.  Normalise searchable text using one shared normalisation function.
4.  Deduplicate terms according to the chosen entity/term policy.
5.  Create stable term and entity IDs.
6.  Build the Trie index.
7.  Build the relationship graph.
8.  Prepare global frequency and recency metadata.
9.  Initialise user/session history storage.
10. Initialise the LRU cache.
11. Mark the search engine ready to accept requests.

### 6.2 Index refresh

For the initial proof of concept, rebuilding indexes at startup is
acceptable.

If catalogue updates are later required:

-   Build a new index snapshot separately.
-   Validate it.
-   Swap the active index reference when ready.
-   Invalidate or version cached results.
-   Avoid exposing a partially built index to requests.

A full dynamic-update subsystem is not mandatory for the first version.

------------------------------------------------------------------------

## 7. Core Algorithm 1 --- Naive Linear Scan

The naive implementation is the baseline against which the Trie approach
is compared.

### 7.1 Data structure

A simple list/array of searchable term records.

### 7.2 Algorithm

For each search request:

1.  Iterate through the searchable terms.
2.  Compare each term's normalised text with the query prefix.
3.  Collect terms that start with the prefix.
4.  Pass matching candidates through the same ranking and Top-K stages
    used by the Trie implementation.
5.  Return no more than five suggestions.

Pseudocode:

``` text
function linearPrefixSearch(prefix, terms):
    candidates = empty list

    for term in terms:
        if term.normalisedText startsWith prefix:
            candidates.add(term)

    return candidates
```

The pseudocode describes candidate retrieval, not the complete request
pipeline.

### 7.3 Complexity

Let:

-   `N` = number of indexed terms.
-   `L` = length of the query prefix.
-   `C` = number of matching candidates.

The scan checks up to `N` terms. Prefix comparison can examine up to `L`
characters per term.

A conservative worst-case bound is:

\[ O(N `\cdot `{=tex}L) \]

Actual cost depends on string implementation and early mismatch
positions.

The candidate list can require up to `O(C)` additional space.

### 7.4 Purpose

The linear implementation is not intended to be the final
high-performance engine. It provides a simple, understandable baseline.

------------------------------------------------------------------------

## 8. Core Algorithm 2 --- Trie Prefix Search

### 8.1 Data structure

A Trie (prefix tree) stores character transitions. Each path from the
root represents a prefix.

A basic node can contain:

``` text
TrieNode
--------
children
isEndOfWord
terminalTermIds
optionalTopKMetadata
```

The actual term text and product metadata should be stored in shared
term records, not duplicated in every intermediate node.

### 8.2 Character-level storage

The standard Trie uses one transition per character. For example,
`microphone` follows the character path:

``` text
root -> m -> i -> c -> r -> o -> p -> h -> o -> n -> e
```

A node does not store the entire word.

`isEndOfWord` identifies whether the path ending at a node is a complete
indexed term. A node may be both a complete term and a prefix of longer
terms.

### 8.3 Child lookup

Do not scan all 26 alphabet characters at every level.

Use a direct child lookup:

``` java
current = current.children.get(character);
```

If the child does not exist, there are no exact-prefix matches.

A HashMap-based child collection has average constant-time lookup. An
array can be faster and more compact for a restricted alphabet, but
needs a defined character mapping and may waste space for sparse nodes.

For a general product catalogue with spaces, digits, punctuation, and
potentially Unicode characters, a map-based or carefully designed
character-map representation is more flexible.

### 8.4 Retrieval workflow

For prefix `mic`:

1.  Start at the root.
2.  Follow `m`.
3.  Follow `i`.
4.  Follow `c`.
5.  If a transition is absent, return no exact-prefix candidates.
6.  If the prefix node exists, enumerate eligible terminal terms below
    it, or use an approved precomputed candidate structure.
7.  Pass candidates to contextual ranking.
8.  Return no more than five final suggestions.

Finding the prefix node costs approximately `O(L)` expected time with
direct child lookup.

The total cost of enumerating descendants depends on the size of the
matching subtree. If `S` nodes/terms are examined, candidate retrieval
is approximately `O(L + S)`.

The final Top-5 output limit does not automatically make subtree
traversal constant-time. That requires a separate optimisation such as
precomputed Top-K metadata or bounded candidate retrieval.

### 8.5 Top-K policy

The agreed result limit is:

\[ K = 5 \]

The frontend and backend must enforce this contract. The backend is
authoritative.

There are two possible implementations:

**Option A --- Traverse all matches, then rank and select five**

-   Simple and useful as the first correct Trie implementation.
-   Candidate enumeration may be expensive for very broad prefixes.
-   Suitable for initial correctness and baseline benchmarking.

**Option B --- Precompute Top-K candidates at Trie nodes**

-   Store a bounded list of high-quality candidates at selected nodes.
-   A query can obtain a candidate shortlist without traversing the
    entire subtree.
-   Increases index-build work and memory.
-   Requires update/invalidation logic when frequency or ranking
    metadata changes.
-   A global Top-5 list may omit a candidate that would rank highly for
    a particular user.

Recommended progression:

1.  Implement Option A first.
2.  Benchmark it.
3.  Add precomputed global Top-K metadata as an optimisation.
4.  Preserve a fallback or diverse candidate pool so personalisation is
    not restricted to only five global candidates.
5.  Measure the additional memory and index-build cost.

Do not claim `O(L + 5)` merely because the output has five entries. That
bound is justified only if the data structure can obtain a suitable
bounded candidate set without scanning the rest of the subtree.

------------------------------------------------------------------------

## 9. Optional Space Optimisation --- Compressed Radix Trie

A Compressed Radix Trie combines chains of single-child character nodes
into edges containing multiple characters.

Example concept:

``` text
Standard Trie:
m -> i -> c -> r -> o -> p -> h -> o -> n -> e

Compressed representation:
root -> "microphone"
```

The compressed edge is split when terms branch or terminate.

Benefits:

-   Fewer node objects.
-   Fewer references/pointers.
-   Lower structural overhead for long shared paths.
-   Often improved memory use for suitable datasets.

Trade-offs:

-   More complicated insertion, deletion, and prefix matching.
-   Prefixes can end in the middle of an edge.
-   Implementation and testing require additional care.

This is an optimisation to implement after the standard Trie works
correctly. It should be benchmarked rather than assumed to be
universally faster or smaller.

------------------------------------------------------------------------

## 10. Relationship Graph --- Contextual Enrichment

### 10.1 Purpose

The Trie provides exact prefix candidates. The graph provides context
about how catalogue entities relate to one another.

The graph must not replace exact-prefix retrieval in the mandatory
search path.

### 10.2 Recommended representation

Use a weighted adjacency list:

``` java
Map<EntityId, List<Relationship>> graph;
```

A relationship record can contain:

``` text
Relationship
------------
targetEntityId
relationshipType
weight
```

Example relationships:

  Source entity         Relationship    Target entity
  --------------------- --------------- ---------------
  Microphone            belongs_to      Audio
  Microphone Stand      accessory_for   Microphone
  Wireless Microphone   related_to      Microphone
  Microsoft             belongs_to      Technology
  Microsoft 365         offered_by      Microsoft

### 10.3 Why adjacency list?

For a graph with `V` vertices and `E` edges:

-   Adjacency list space: `O(V + E)`.
-   Adjacency matrix space: `O(V²)`.

Product relationship graphs are expected to be sparse, so adjacency
lists avoid storing absent relationships.

### 10.4 How graph enrichment works

1.  Receive the Trie candidates.
2.  Resolve each candidate's entity ID.
3.  Retrieve relevant graph neighbours or relationship metadata.
4.  Calculate a contextual relevance feature for the candidate.
5.  Pass the feature to the ranking engine.

Do not run an unrestricted graph traversal for every candidate. Limit
relationship depth, relationship types, and the number of neighbours
considered.

### 10.5 Relationship weights

Relationship weights represent relative strength or relevance, not
automatically probabilities.

For example:

-   `accessory_for`: strong relationship.
-   `belongs_to`: category association.
-   `related_to`: broader association.

Weights should be defined consistently and tested. Avoid arbitrary graph
expansion that causes unrelated entities to dominate exact-prefix
results.

### 10.6 Alternatives

  Representation             Appropriate use
  -------------------------- -------------------------------------------------
  HashMap + adjacency list   Recommended initial implementation
  Adjacency matrix           Small, dense graph
  Neo4j                      Large graph with complex relationship queries
  Knowledge graph platform   Rich, evolving entity relationships
  Embedding index            Similarity search beyond explicit relationships

No external graph database is required for the initial proof of concept.

------------------------------------------------------------------------

## 11. User History and Personalisation

### 11.1 Design decision

Do not create a complete relationship graph for every user.

Use one shared product relationship graph and lightweight per-user or
per-session preference information.

This avoids duplicating catalogue relationships for every user.

### 11.2 Recommended structures

  Information            Data structure     Purpose
  ---------------------- ------------------ ---------------------------------
  Recent searches        Deque              Maintains recent activity
  Search frequency       HashMap            Tracks repeated searches
  Category preferences   HashMap            Tracks category interest
  Brand preferences      HashMap            Tracks brand interest
  Session context        Small deque/list   Tracks current session sequence

Example:

``` text
Session Preferences
-------------------
recentSearches:
  Microphone
  Wireless Earbuds
  Headphones

categoryCounts:
  Audio: 4
  Electronics: 2

brandCounts:
  ExampleBrand: 3
```

The values above are illustrative.

### 11.3 Update policy

Update history when the user selects or submits a suggestion, not merely
every time a character is typed.

Typing `mic` should not count as a completed search for every
intermediate prefix.

A selected suggestion or submitted query can update:

-   Recent searches.
-   Search frequency.
-   Category interest.
-   Brand interest.

Use recency decay or bounded history so old activity does not dominate
indefinitely.

### 11.4 Personalisation rules

-   Personalisation changes candidate ordering, not exact-prefix
    eligibility.
-   Global results remain the fallback.
-   A single search should not create a permanent assumption about user
    interest.
-   Recent and repeated activity can receive more weight than old,
    isolated searches.
-   Use anonymous session identifiers for the demonstration.
-   Do not collect unnecessary personal or sensitive information.

### 11.5 Alternatives

  Alternative               Trade-off
  ------------------------- ----------------------------------------------
  Recent-search Deque       Simple; captures sequence
  Frequency HashMap         Simple; captures repeated behaviour
  Per-user graph            Richer but more complex and memory-intensive
  Collaborative filtering   Requires broader interaction data
  Embedding-based profile   More advanced; not required initially

------------------------------------------------------------------------

## 12. Ranking Engine

### 12.1 Purpose

The ranking engine combines features from the candidate, graph, user
history, and global catalogue metadata.

It must remain separate from the Trie and graph retrieval logic.

### 12.2 Initial scoring model

Use a weighted relevance score:

\[ Score(q,u)=w_1P(q)+w_2G(q)+w_3H(q,u)+w_4F(q) \]

Where:

-   `P` = prefix relevance.
-   `G` = graph/context relevance.
-   `H` = user-history relevance.
-   `F` = global frequency/popularity.
-   `w` = feature weights.

Initial experimental weights:

  Feature                    Initial weight
  ------------------------ ----------------
  Prefix relevance                     0.40
  Graph relevance                      0.25
  User-history relevance               0.20
  Global frequency                     0.15
  Total                                1.00

These weights are starting values, not validated constants. Tune them
using a labelled evaluation set.

### 12.3 Normalisation

All features should be mapped to a comparable range, such as `[0, 1]`,
before combining them.

Define how each feature is calculated. For example:

-   Prefix relevance: exact prefix match and optional
    prefix-length/term-length preference.
-   Graph relevance: strongest relevant relationship or a bounded
    aggregate.
-   User-history relevance: recent search/category/brand affinity with
    decay.
-   Frequency: a normalised or log-scaled global count.

Avoid allowing raw search counts to dominate merely because they have a
larger numeric range.

### 12.4 Ranking implementation

For small candidate sets:

-   Use an `ArrayList`.
-   Sort by descending score.
-   Use deterministic tie-breaking.

For Top-K selection from a large candidate set:

-   Use a bounded `PriorityQueue`.
-   Maintain only the best five candidates while processing candidates.
-   Complexity is approximately `O(C log K)` for `C` candidates and
    fixed `K = 5`.

For a small demonstration, full sorting may be simpler. Benchmark both
if ranking itself becomes measurable.

### 12.5 Tie-breaking

When scores are equal, use a deterministic policy such as:

1.  Higher global frequency.
2.  More recent global activity.
3.  Shorter or more exact term match, if part of the product policy.
4.  Stable term ID or alphabetical order.

Deterministic tie-breaking makes tests and benchmark results
reproducible.

### 12.6 Score is not probability

Do not label the score as a probability. A relevance score only
establishes ordering under the selected scoring formula.

A true selection probability would require a separate probabilistic
model trained on interaction outcomes and evaluated for calibration.

------------------------------------------------------------------------

## 13. LRU Cache

### 13.1 Purpose

The LRU cache avoids repeating work for prefixes and contexts that have
already been processed.

### 13.2 Data structures

Use:

-   HashMap for average `O(1)` key lookup.
-   Doubly linked list for `O(1)` recency updates and eviction.

A cache entry can contain:

``` text
CacheEntry
----------
cacheKey
orderedSuggestions
indexVersion
rankingVersion
sessionContextVersion (when personalised)
createdAt / metadata
```

### 13.3 Cache key

A cache key must identify the context that affects the result.

For global results:

``` text
normalisedPrefix + algorithm + indexVersion + rankingVersion
```

For personalised results, include a session/user namespace or preference
version.

Do not use a shared cache key for personalised results from different
users. That could return one user's ordering to another user.

### 13.4 Request behaviour

-   Cache hit: return the cached ordered Top-5 list if it is valid.
-   Cache miss: execute retrieval, enrichment, ranking, and Top-5
    selection; then cache the final list.
-   Cache full: evict the least recently used entry.
-   Index/ranking version changed: invalidate or bypass stale entries.

### 13.5 What to cache

Cache the final ordered suggestions, not only raw Trie candidates.

The result must include enough metadata to validate its version and
context.

### 13.6 Cache policy

Use a configurable maximum capacity. Do not cache every possible prefix.

For the first implementation, a shared global cache is sufficient if
personalisation is disabled or kept outside that cache. Add a separately
namespaced personalised cache only when personalisation is implemented.

### 13.7 Benchmark cache separately

Measure:

-   Cold cache / cache miss.
-   Warm cache / cache hit.
-   Hit rate under a defined query workload.
-   Cache memory.
-   Eviction behaviour.

Do not mix warm-cache results with cold algorithm comparisons without
reporting the distinction.

------------------------------------------------------------------------

## 14. Exact Online Request Workflow

The actual request flow is:

1.  Frontend sends the current query and selected algorithm.
2.  Backend validates the request.
3.  Backend normalises the query.
4.  Backend checks the relevant LRU cache.
5.  If a valid cache entry exists, return its ordered suggestions and
    metrics.
6.  Otherwise, execute the selected candidate retrieval algorithm:
    -   Linear Scan for the Naive tab.
    -   Trie for the Trie tab.
7.  Resolve candidate entity metadata.
8.  Enrich candidates using bounded relationship-graph lookups.
9.  Retrieve session/user preference features.
10. Calculate relevance scores.
11. Select no more than five candidates.
12. Store the final ordered result in the relevant cache.
13. Return suggestions and per-query metrics.
14. Frontend renders dropdown and inline completion.
15. When the user selects/submits a suggestion, record the completed
    interaction in history.

### 14.1 Cache and algorithm-comparison fairness

The cache can make both algorithms appear fast if they repeatedly
receive the same query.

Therefore, the comparison UI and benchmark runner must distinguish:

-   Cold retrieval (cache bypassed or cleared).
-   Warm retrieval (cache enabled).
-   Cache hit latency.
-   Cache miss latency.

For a fair algorithm comparison, run a controlled mode where cache is
bypassed or cleared consistently for both algorithms. Then run a
separate experiment with caching enabled.

### 14.2 Identical downstream processing

Both tabs must use:

-   The same dataset.
-   The same normalisation.
-   The same relationship graph.
-   The same user/session context.
-   The same ranking formula and weights.
-   The same Top-K limit.
-   The same cache policy for the corresponding test mode.
-   The same response schema.

The candidate retrieval implementation is the main algorithmic
difference.

This ensures that differences in results and latency can be attributed
to the retrieval approach rather than unrelated UI or ranking
differences.

------------------------------------------------------------------------

## 15. Frontend Application Design

### 15.1 Overall desktop layout

The default desktop layout is divided into two regions:

-   **Left: two-thirds of the viewport** --- e-commerce-style search
    application.
-   **Right: one-third of the viewport** --- live metrics and benchmark
    comparison dashboard.

Conceptually:

``` text
+--------------------------------------------------------------+
|                         SEARCH SMART                         |
+-------------------------------------------+------------------+
|                                           | BENCHMARK PANEL   |
|  [Naive Approach] [Trie Approach]         |                  |
|                                           | Current Query    |
|  +-------------------------------------+  | Latency           |
|  | Search products...                  |  | Memory            |
|  +-------------------------------------+  | Throughput        |
|                                           | Candidate Count   |
|  Suggestions / Inline Completion         | Cache Status      |
|                                           |                  |
|  Product-search demonstration area       | Algorithm Compare |
|                                           |                  |
|                                           | Accuracy          |
|                                           |                  |
|                                           | Recent Runs       |
+-------------------------------------------+------------------+
```

The two-thirds/one-third ratio is the desktop design target. On smaller
screens, the layout should adapt by stacking or using a dashboard
tab/drawer rather than forcing an unusable narrow split.

### 15.2 Search application panel

The left panel should resemble a modern e-commerce search experience.

Include:

-   Search Smart application header/brand.
-   Search input with search icon.
-   Search dropdown.
-   Inline grey completion.
-   Product/category/brand labels where useful.
-   Clear-search control.
-   Keyboard navigation.
-   Search submission behaviour.
-   Full-screen/restore control.

The UI should be clean and focused on the autocomplete problem. Do not
build unrelated shopping flows.

### 15.3 Algorithm tabs

At the top of the left application panel, provide two tabs:

1.  **Naive Approach**
2.  **Trie Approach**

Both tabs must have identical:

-   Layout.
-   Search input.
-   Dropdown design.
-   Inline completion.
-   Keyboard controls.
-   Result rendering.
-   Search submission behaviour.

Only the backend candidate-retrieval algorithm changes.

When switching tabs:

-   Preserve or clearly reset the query according to a consistent
    policy.
-   Do not silently mix the two algorithms' cached results.
-   Update the metrics panel to identify the selected algorithm.
-   Make it obvious which approach is currently active.

### 15.4 Full-screen mode

Provide a full-screen/expand control in the search application panel.

Default mode:

-   Application: approximately two-thirds width.
-   Metrics dashboard: approximately one-third width.

Expanded mode:

-   Application takes the full available viewport.
-   Metrics dashboard is hidden.
-   Search interface uses the expanded space.
-   The same control changes to a restore/exit-full-screen action.

On restore:

-   Return to the original split layout.
-   Preserve the current query and selected algorithm.
-   Preserve the current suggestion state where practical.
-   Do not reset benchmark history.

This is an application-panel layout toggle, not necessarily the
browser's native Fullscreen API. The implementation can use CSS layout
state.

### 15.5 Search interaction

The dropdown should show no more than five suggestions.

Example:

``` text
Search: mic

Microphone
Microphone Stand
Microsoft
Microcontroller
Microphone Accessories
```

The first suggestion can be used for inline completion when it begins
with the exact current input.

Example:

``` text
mic[rophone]
```

The typed portion is normal text. The suggested suffix is shown in a
muted/grey style.

### 15.6 Keyboard behaviour

  -----------------------------------------------------------------------
  Key/action                          Expected behaviour
  ----------------------------------- -----------------------------------
  Down Arrow                          Move highlight to next suggestion

  Up Arrow                            Move highlight to previous
                                      suggestion

  Enter                               Accept highlighted suggestion and
                                      submit/search

  Tab                                 Accept inline completion or current
                                      highlighted suggestion according to
                                      the documented UI state

  Escape                              Close dropdown and clear active
                                      suggestion highlight

  Mouse click                         Select the clicked suggestion

  Right Arrow                         Optionally accept inline completion
                                      when the cursor is at the end
  -----------------------------------------------------------------------

Prevent keyboard controls from interfering with normal text editing. For
example, Up/Down should not hijack navigation when the dropdown is
closed.

### 15.7 Product results and optional navigation

The mandatory version only needs to demonstrate autocomplete. It does
not need a live marketplace.

An optional later phase can show a small result panel when the user
submits a term:

-   Static product cards from the local dataset.
-   Product name, category, brand, and sample image if available.
-   A local detail page or a controlled external search link.

If external navigation is added:

-   Prefer known product URLs or official product pages where available.
-   A generic search redirect can be used as a fallback.
-   Do not invent product URLs.
-   Do not require a Google API merely to open a search results page.
-   Keep external navigation separate from the core autocomplete
    benchmark.

This phase is optional and must not delay the mandatory algorithm
demonstration.

------------------------------------------------------------------------

## 16. Live Metrics and Benchmark Dashboard

The right-hand one-third panel is a major part of the demonstration.

It should show both the current request and accumulated comparison data.

### 16.1 Current-query metrics

For each search request, display where measurable:

  -----------------------------------------------------------------------
  Metric                              Meaning
  ----------------------------------- -----------------------------------
  Selected algorithm                  Naive or Trie

  Query                               Normalised current prefix

  Candidate count                     Number of candidates retrieved
                                      before final Top-5 selection

  Returned count                      Number of suggestions, maximum five

  Retrieval latency                   Time for candidate retrieval

  Graph enrichment time               Time spent obtaining contextual
                                      features

  Ranking time                        Time to score/order candidates

  Cache lookup time                   Time spent checking the cache

  Total backend latency               End-to-end backend processing time

  Cache status                        Hit, miss, or bypassed

  Index version                       Active index snapshot

  Correctness status                  Whether results satisfy expected
                                      prefix rules, when a test oracle is
                                      available
  -----------------------------------------------------------------------

Do not display fabricated or hard-coded performance values. All metrics
must be measured or explicitly labelled as illustrative.

### 16.2 Cumulative comparison metrics

Display separate values for each algorithm:

-   Total queries executed.
-   Average latency.
-   Median latency (P50).
-   P95 latency.
-   P99 latency.
-   Maximum latency.
-   Throughput (requests/second).
-   Index construction time.
-   Index memory consumption.
-   Cache hit rate.
-   Correctness rate.
-   Ranking-quality metrics when relevance labels are available.

### 16.3 Timing boundaries

Use clearly defined timing boundaries.

For example:

-   Retrieval time: start immediately before the selected retrieval
    implementation and stop after candidate retrieval.
-   Ranking time: start before scoring and stop after Top-5 selection.
-   Total backend time: start at backend request handling and stop
    before response serialization/transmission, or define another
    consistent boundary.
-   End-to-end UI time: measure separately if desired; do not call it
    backend latency.

The UI must label these measurements accurately.

### 16.4 Throughput

Throughput is measured under a controlled load:

\[ Throughput = `\frac{CompletedRequests}{MeasurementDuration}`{=tex} \]

Report the concurrency level, test duration, and workload. Do not infer
throughput from one interactive keystroke.

### 16.5 Memory

Measure:

-   Index memory.
-   Cache memory.
-   Steady-state application heap.
-   Optional peak memory during index construction.

For Java, use a repeatable JVM measurement approach. Heap usage after
garbage collection is more useful than a single arbitrary memory
reading. Document the measurement method.

### 16.6 Accuracy and ranking quality

Separate correctness from relevance.

**Prefix correctness**

Every exact-prefix result must start with the normalised query.

**Precision@5**

\[ Precision@5 = `\frac{RelevantResultsAmongReturned5}{5}`{=tex} \]

If fewer than five results exist, define whether the denominator is five
or the actual number returned. For the project, report the convention
explicitly; using the actual number returned avoids penalising queries
with fewer than five eligible results.

**Recall@5**

Measures the fraction of all known relevant items retrieved in the first
five.

**MRR**

Measures the reciprocal rank of the first relevant result.

**NDCG@5**

Measures the quality of ordering when relevance labels have graded
values.

Ranking metrics require an evaluation set with expected relevance
labels. Do not report ranking accuracy without such labels.

### 16.7 Per-query execution report

After each query, show a compact report such as:

``` text
Search Execution Report
-----------------------
Algorithm: Trie Approach
Query: mic
Cache: MISS

Candidate retrieval: measured time
Graph enrichment: measured time
User-history lookup: measured time
Ranking: measured time
Total backend latency: measured time

Candidates retrieved: measured count
Suggestions returned: 5
Prefix correctness: PASS
```

The values above are field examples, not benchmark results.

### 16.8 Benchmark history

Maintain a small table or chart showing recent runs:

  Run   Algorithm   Query   Cache       Latency   Returned
  ----- ----------- ------- -------- ---------- ----------
  1     Naive       mic     Bypass     measured          5
  2     Trie        mic     Bypass     measured          5
  3     Trie        mob     Miss       measured          5
  4     Trie        mic     Hit        measured          5

Use actual runtime values.

------------------------------------------------------------------------

## 17. Benchmark Methodology

The benchmark must be reproducible and fair.

### 17.1 Algorithm comparison

Compare:

1.  Linear Scan.
2.  Standard Trie.
3.  Trie with Top-K optimisation.
4.  Optional Compressed Radix Trie.
5.  Optional LRU-enabled full pipeline.

### 17.2 Controlled conditions

Use:

-   Same searchable terms.
-   Same normalisation.
-   Same query set.
-   Same machine and runtime configuration.
-   Same ranking formula.
-   Same graph and user context.
-   Same Top-K limit (`K = 5`).
-   Equivalent cache state for corresponding test runs.

### 17.3 Cold and warm tests

Run two separate modes.

**Cold/algorithmic comparison**

-   Bypass or clear cache consistently.
-   Measure retrieval and downstream processing separately.
-   Compare Linear Scan against Trie fairly.

**Warm/cache comparison**

-   Enable the same cache policy.
-   Replay a defined workload.
-   Measure cache hit rate and hit/miss latency.
-   Report cache effects separately from the underlying algorithm.

### 17.4 JVM benchmarking

If Java is selected:

-   Warm up the JVM before collecting measurements.
-   Prefer JMH for microbenchmarks of retrieval and data-structure
    operations.
-   Avoid treating one `System.nanoTime()` measurement as a reliable
    benchmark.
-   Repeat trials.
-   Report distributions, not only averages.
-   Keep dataset generation/loading outside the timed query section
    unless index-build time is the metric being measured.

### 17.5 Query workload

Include:

-   Very short prefixes (`m`, `a`).
-   Medium prefixes (`mic`, `wire`).
-   Longer prefixes (`micropho`).
-   Popular prefixes.
-   Rare prefixes.
-   Prefixes with no results.
-   Prefixes with very large matching subtrees.
-   Repeated prefixes for cache tests.

The workload should be fixed and shared by all algorithm
implementations.

### 17.6 Result validation

For each query:

1.  Compute expected exact-prefix results using a trusted reference
    implementation.
2.  Verify that every returned suggestion begins with the query.
3.  Verify that no duplicate suggestion is returned.
4.  Verify that the result count is at most five.
5.  Verify deterministic tie-breaking.
6.  Verify that inactive terms are excluded.
7.  Verify that the selected algorithm uses the same downstream ranking
    policy.

------------------------------------------------------------------------

## 18. Debouncing --- Deferred Enhancement

Debouncing is optional and must be implemented only after the core
system is stable.

### 18.1 Problem

A user typing `m`, `mi`, `mic`, `micr` rapidly may trigger a request for
every intermediate input.

### 18.2 Proposed behaviour

Wait for a short idle interval, initially around 100--200 milliseconds,
before issuing the request.

The interval should be configurable and benchmarked.

### 18.3 Additional correctness requirement

Requests can complete out of order. If a response for `mi` arrives after
a response for `mic`, it must not overwrite the newer results.

Use a request sequence/version or cancellation mechanism to ignore stale
responses.

### 18.4 Benchmark impact

Measure:

-   Requests sent before and after debouncing.
-   Search API request reduction.
-   Perceived suggestion delay.
-   End-to-end interaction latency.

Debouncing reduces request volume; it does not make the underlying Trie
lookup algorithm faster.

------------------------------------------------------------------------

## 19. Typo Tolerance --- Final-Phase Enhancement

Typo tolerance is explicitly deferred until exact prefix autocomplete,
ranking, caching, and benchmarks work correctly.

### 19.1 Problem cases to support

The final enhancement may handle:

1.  Missing first character.
    -   Intended: `mango`
    -   Entered: `ango`
    -   Possible correction: `mango`
2.  Missing internal character.
    -   Intended: `microphone`
    -   Entered: `microhone`
3.  Extra repeated character.
    -   Intended: `mango`
    -   Entered: `maango`
4.  Incorrect character.
    -   Intended: `mango`
    -   Entered: `mangp`
5.  Adjacent transposition.
    -   Intended: `mango`
    -   Entered: `magno`

These are different error types and should be evaluated separately.

### 19.2 Do not assume every zero-result query is a typo

A query can legitimately have no matches.

Only invoke correction logic when appropriate, for example:

-   Exact-prefix search returns no candidates.
-   Exact results are extremely weak or insufficient, if that policy is
    explicitly defined.
-   A correction candidate passes a confidence/quality threshold.

Exact matches should always take priority over approximate corrections.

### 19.3 Recommended correction techniques

  -----------------------------------------------------------------------
  Technique               Detects                 Trade-off
  ----------------------- ----------------------- -----------------------
  Levenshtein distance    Insertions, deletions,  Can be expensive over a
                          substitutions           large dictionary

  Damerau-Levenshtein     Also handles adjacent   More complex
                          transpositions          

  Delete-based index      Efficient candidate     Requires additional
                          generation for small    index memory
                          edit distances          

  BK-Tree                 Searches terms within   Useful for approximate
                          an edit-distance        dictionary lookup
                          threshold               

  Character n-gram        Approximate spelling    Needs careful
  similarity              overlap                 thresholding
  -----------------------------------------------------------------------

### 19.4 Recommended staged implementation

**Stage 1 --- Simple edit-distance correction**

-   Only run after exact prefix search fails.
-   Compare against a controlled candidate vocabulary.
-   Start with a maximum edit distance of one for suitable short terms.
-   Use a higher threshold only after evaluation.

**Stage 2 --- Efficient candidate generation**

If scanning every dictionary word becomes expensive, introduce a BK-Tree
or delete-based candidate index.

**Stage 3 --- Correction ranking**

Rank corrections using:

-   Edit distance.
-   Word frequency.
-   Catalogue relevance.
-   Optional user history.

### 19.5 Missing-first-character example

For input `ango`, a correction layer can generate or discover `mango` as
a candidate.

A possible approach is to use a deletion/approximate-match index or a
bounded edit-distance search over the dictionary.

Do not simply prepend every possible alphabet character and assume the
result is correct. Validate the resulting candidate and rank it.

### 19.6 UI behaviour

Display a separate correction message:

``` text
No exact prefix matches.

Did you mean "mango"?
```

Keep correction suggestions visually distinct from exact-prefix
autocomplete.

The correction should be accepted only when the user selects it or
explicitly confirms it.

### 19.7 Typo-correction evaluation

Measure:

-   Correction precision.
-   Correction recall.
-   False correction rate.
-   Correction latency.
-   Number of candidates examined.
-   Performance by error type.

Do not silently replace user input.

------------------------------------------------------------------------

## 20. Optional External Product/Search Navigation

This is not part of the mandatory algorithm implementation.

Possible later approaches:

1.  Use local static product records and product detail pages.
2.  Store known official product URLs in the dataset.
3.  Open a generic external search-results URL when no local detail page
    exists.
4.  Integrate a third-party product API only if a real data source is
    necessary and its terms permit the use.

The core autocomplete must work offline from its local dataset. External
API availability must not affect the algorithm benchmark.

------------------------------------------------------------------------

## 21. Backend API Contract

The backend should expose a small API surface. Exact framework and route
naming can be decided during implementation.

### 21.1 Search request

Example logical request:

``` json
{
  "query": "mic",
  "algorithm": "trie",
  "sessionId": "demo-session",
  "cacheMode": "enabled"
}
```

`sessionId` can be an anonymous demonstration session identifier. It is
not an authentication credential.

### 21.2 Search response

Example logical response:

``` json
{
  "query": "mic",
  "algorithm": "trie",
  "suggestions": [
    {
      "termId": "T001",
      "text": "Microphone",
      "entityType": "product",
      "score": 0.91
    }
  ],
  "metrics": {
    "cacheStatus": "MISS",
    "candidateCount": 24,
    "returnedCount": 1,
    "retrievalTimeMs": 0.0,
    "graphTimeMs": 0.0,
    "historyTimeMs": 0.0,
    "rankingTimeMs": 0.0,
    "totalBackendTimeMs": 0.0
  },
  "indexVersion": "1"
}
```

The numbers are placeholders showing the response structure. Real
responses must contain measured values.

The backend must enforce `returnedCount <= 5`.

### 21.3 Benchmark API

A separate benchmark operation can accept:

-   Algorithm selection.
-   Dataset size.
-   Query workload.
-   Cache mode.
-   Number of repetitions.
-   Concurrency level, if supported.

It should return aggregated statistics and per-run records.

### 21.4 History update API

A separate operation can record a completed search/selection event.

Do not update completed-search history for every intermediate keystroke.

------------------------------------------------------------------------

## 22. Suggested Repository Structure

The exact framework can be chosen later. The following is a logical
modular structure.

``` text
search-smart/
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── SearchBar
│   │   │   ├── SuggestionDropdown
│   │   │   ├── InlineCompletion
│   │   │   ├── AlgorithmTabs
│   │   │   ├── MetricsDashboard
│   │   │   ├── BenchmarkHistory
│   │   │   └── FullscreenToggle
│   │   ├── pages/
│   │   ├── services/
│   │   └── styles/
│   └── package.json
│
├── backend/
│   ├── algorithms/
│   │   ├── LinearSearch
│   │   ├── StandardTrie
│   │   ├── TrieNode
│   │   ├── RadixTrie
│   │   └── TopKSelector
│   │
│   ├── graph/
│   │   ├── RelationshipGraph
│   │   ├── Relationship
│   │   └── GraphEnricher
│   │
│   ├── history/
│   │   ├── UserSearchHistory
│   │   ├── SessionPreferences
│   │   └── PreferenceScorer
│   │
│   ├── cache/
│   │   ├── LRUCache
│   │   └── CacheEntry
│   │
│   ├── ranking/
│   │   ├── RankingEngine
│   │   ├── RankingFeatures
│   │   └── RankingConfig
│   │
│   ├── indexing/
│   │   ├── DataLoader
│   │   ├── Normaliser
│   │   ├── IndexBuilder
│   │   └── IndexSnapshot
│   │
│   ├── api/
│   │   ├── SearchController
│   │   ├── BenchmarkController
│   │   └── HistoryController
│   │
│   ├── benchmark/
│   │   ├── BenchmarkRunner
│   │   ├── MetricsCollector
│   │   └── ReportGenerator
│   │
│   └── tests/
│
├── data/
│   ├── products.csv
│   ├── search_terms.csv
│   ├── relationships.csv
│   ├── test_queries.csv
│   └── relevance_labels.csv
│
├── results/
│   ├── benchmark.csv
│   ├── benchmark-report.md
│   └── charts/
│
├── docs/
│   ├── architecture.md
│   ├── algorithms.md
│   ├── benchmark-methodology.md
│   └── test-cases.md
│
└── README.md
```

This is a proposed logical structure. Do not create empty modules for
every future feature at the beginning. Implement modules as they become
necessary.

------------------------------------------------------------------------

## 23. Testing Requirements

### 23.1 Trie correctness

Test:

-   Single-character prefixes.
-   Prefixes shared by many terms.
-   Complete terms that are also prefixes of longer terms.
-   No-match prefixes.
-   Empty input.
-   Case differences.
-   Leading/trailing spaces.
-   Duplicate input terms.
-   Terms containing spaces, digits, or punctuation.
-   Long terms.
-   Unicode handling if included in the dataset.

### 23.2 Linear-scan correctness

Verify that it returns the same exact-prefix candidate set as the
trusted reference implementation.

### 23.3 Ranking correctness

Test:

-   Higher relevance score appears first.
-   Tie-breaking is deterministic.
-   User preferences affect order but not exact-prefix eligibility.
-   Graph relationships are bounded and correctly applied.
-   Inactive products are excluded.
-   Result count never exceeds five.

### 23.4 Cache correctness

Test:

-   Cache hit returns the same valid result.
-   Cache miss triggers the normal pipeline.
-   Access moves an entry to most-recently-used position.
-   Least-recently-used entry is evicted.
-   Index/ranking version changes invalidate stale data.
-   Personalised results do not cross session boundaries.

### 23.5 Frontend correctness

Test:

-   Tab switching changes the selected algorithm.
-   Search input and suggestion UI remain identical.
-   Up/Down navigation works.
-   Enter and Tab behave consistently.
-   Escape closes the dropdown.
-   Inline completion only applies to a valid prefix.
-   Full-screen and restore preserve query state.
-   Metrics identify the selected algorithm correctly.
-   No more than five suggestions are displayed.

------------------------------------------------------------------------

## 24. Implementation Order and Completion Gates

The following is the recommended build sequence. Optional features must
not be allowed to block completion of the mandatory stages.

### Gate 1 --- Dataset and baseline

-   Prepare and validate a searchable dataset.
-   Implement normalisation.
-   Implement linear scan.
-   Write reference correctness tests.

**Completion condition:** Linear scan returns correct exact-prefix
candidates.

### Gate 2 --- Standard Trie

-   Implement Trie node and insertion.
-   Implement exact-prefix traversal.
-   Retrieve matching terms.
-   Compare result sets with linear scan.

**Completion condition:** Both algorithms return identical exact-prefix
candidate sets for the test workload.

### Gate 3 --- Top-5 ranking

-   Implement candidate records.
-   Implement global frequency feature.
-   Implement ranking score.
-   Implement Top-5 selector.
-   Add deterministic tie-breaking.

**Completion condition:** Both tabs return no more than five suggestions
using the same ranking policy.

### Gate 4 --- Graph enrichment

-   Build entity IDs.
-   Build adjacency-list relationships.
-   Implement bounded graph lookups.
-   Add graph relevance feature.

**Completion condition:** Graph context affects ordering in documented
test cases without violating exact-prefix eligibility.

### Gate 5 --- User/session preferences

-   Record completed searches.
-   Maintain recent-search deque.
-   Maintain category/brand frequency maps.
-   Add user-history relevance feature.

**Completion condition:** Different session histories can produce
different suggestion ordering without cross-session leakage.

### Gate 6 --- LRU cache

-   Implement HashMap + doubly linked list.
-   Add capacity.
-   Add cache keys and versioning.
-   Add hit/miss metrics.

**Completion condition:** Cache returns correct results and demonstrates
expected eviction behaviour.

### Gate 7 --- Frontend application

-   Build the e-commerce-style search interface.
-   Add Naive and Trie tabs.
-   Add dropdown and inline completion.
-   Add keyboard navigation.
-   Add full-screen/restore layout.

**Completion condition:** Both algorithms are demonstrable through the
same interface.

### Gate 8 --- Live metrics and benchmark reporting

-   Instrument backend stages.
-   Build the one-third metrics panel.
-   Add per-query reports.
-   Add cumulative comparison.
-   Export benchmark results.

**Completion condition:** All displayed metrics are measured, labelled,
and reproducible.

### Gate 9 --- Optimisation

-   Add precomputed Top-K metadata.
-   Evaluate Compressed Radix Trie.
-   Compare index build time and memory.
-   Evaluate cache performance.

**Completion condition:** Optimisations have evidence showing their
benefits and trade-offs.

### Gate 10 --- Optional final enhancements

Only after all mandatory gates pass:

-   Debouncing.
-   Stale-response handling.
-   Typo tolerance.
-   "Did you mean?" suggestions.
-   Optional product/search navigation.
-   Other enhancements justified by evaluation.

------------------------------------------------------------------------

## 25. Do's and Don'ts

### Do

-   Keep exact-prefix retrieval as the core requirement.
-   Use the same dataset and ranking policy for both algorithm tabs.
-   Keep candidate retrieval, graph enrichment, user history, ranking,
    and caching modular.
-   Enforce `K = 5` on the backend.
-   Use stable term and entity IDs.
-   Measure index construction separately from query latency.
-   Benchmark cache hit and miss separately.
-   Use actual measurements in the dashboard.
-   Keep user history lightweight.
-   Version or invalidate cached results when relevant data changes.
-   Make the UI behaviour identical across the two algorithm tabs.
-   Document benchmark hardware, runtime, workload, and cache
    conditions.

### Don't

-   Traverse all 26 alphabet branches for every Trie character.
-   Store a complete word in every intermediate Trie node.
-   Rebuild the index on every keystroke.
-   Return every matching term to the frontend.
-   Call a relevance score a probability.
-   Let graph relationships introduce unrelated terms into exact-prefix
    results.
-   Create a separate full product graph for every user.
-   Share personalised cached results between users.
-   Claim that Top-5 output alone guarantees `O(L + 5)` retrieval.
-   Compare one algorithm with a warm cache against another with a cold
    cache.
-   Display fabricated latency or throughput.
-   Add typo tolerance or debouncing before the mandatory pipeline is
    stable.
-   Add external APIs or databases without a demonstrated need.

------------------------------------------------------------------------

## 26. Final Agreed Design Decisions

  -----------------------------------------------------------------------
  Area                                Decision
  ----------------------------------- -----------------------------------
  Application name                    Search Smart

  Demonstration domain                E-commerce product search

  Baseline algorithm                  Naive Linear Scan

  Main algorithm                      Trie

  Result limit                        Exactly up to Top 5 (`K = 5`)

  Candidate ranking                   Weighted relevance score

  Context layer                       Weighted relationship graph using
                                      adjacency lists

  Personalisation                     Shared graph + lightweight
                                      per-session preference store

  Cache                               LRU using HashMap + doubly linked
                                      list

  Ranking selection                   Bounded Priority Queue or sorting,
                                      based on candidate volume

  UI comparison                       Naive Approach and Trie Approach
                                      tabs

  UI layout                           Two-thirds search application,
                                      one-third metrics dashboard

  Full-screen                         Expand application panel and
                                      restore split layout

  Search interaction                  Dropdown, grey inline completion,
                                      keyboard navigation

  Benchmarking                        Per-query metrics + cumulative
                                      controlled comparisons

  Debouncing                          Optional later phase

  Typo tolerance                      Final optional phase

  External product links              Optional later phase

  Authentication                      Not required

  Initial persistence                 Local CSV/JSON data loaded into
                                      memory

  Microservices                       Not required
  -----------------------------------------------------------------------

------------------------------------------------------------------------

## 27. Acceptance Criteria

The mandatory project can be considered complete when all of the
following are true:

-   [ ] The application loads a validated product/search dataset.
-   [ ] The Naive Approach performs linear prefix matching.
-   [ ] The Trie Approach performs indexed prefix retrieval.
-   [ ] Both approaches return equivalent exact-prefix candidate sets
    before ranking.
-   [ ] Both approaches use the same graph, user-history, ranking, and
    Top-K policy.
-   [ ] The backend returns no more than five suggestions.
-   [ ] The graph provides contextual relevance without violating prefix
    eligibility.
-   [ ] User/session history affects ranking in controlled test cases.
-   [ ] LRU cache hit, miss, and eviction work correctly.
-   [ ] The two frontend tabs use identical UI behaviour.
-   [ ] Dropdown and inline autocomplete work.
-   [ ] Keyboard navigation and selection work.
-   [ ] Full-screen and restore work without losing search state.
-   [ ] The metrics panel shows measured per-query values.
-   [ ] Cumulative benchmark comparisons are reproducible.
-   [ ] Cold-cache and warm-cache results are reported separately.
-   [ ] Correctness, latency, throughput, memory, and ranking quality
    are evaluated using appropriate methods.
-   [ ] Optional features remain disabled or absent until the mandatory
    implementation passes.

------------------------------------------------------------------------

## 28. Guidance for AI-Assisted Implementation

Any AI coding agent working on this repository should follow these
constraints:

1.  Read this architecture document and the existing repository before
    making changes.
2.  Inspect the current project structure, dependencies, runtime, and
    available scripts.
3.  Do not replace existing working code without first explaining why.
4.  Implement the mandatory scope before optional enhancements.
5.  Keep Linear Scan and Trie implementations independently testable.
6.  Keep the downstream ranking pipeline common to both algorithm tabs.
7.  Do not fabricate benchmark measurements.
8.  Add tests alongside each data structure and algorithm.
9.  Keep `K = 5` configurable internally but set to five by default and
    in the agreed demonstration.
10. Keep debouncing and typo tolerance out of the initial
    implementation.
11. Do not add authentication, external databases, graph databases,
    vector databases, or external product APIs unless explicitly
    approved.
12. Record architectural deviations and explain their impact before
    implementing them.
13. Preserve a clear separation between exact-prefix candidates and
    optional approximate/semantic suggestions.
14. Ensure the UI displays the selected algorithm and accurate benchmark
    conditions.
15. Do not claim a performance improvement until it has been measured
    under controlled conditions.

------------------------------------------------------------------------

## Conclusion

Search Smart is an autocomplete engine built around a clear separation
of responsibilities:

-   **Linear Scan:** establishes the brute-force baseline.
-   **Trie:** retrieves exact-prefix candidates efficiently.
-   **Relationship Graph:** adds explicit product and category context.
-   **User Preference Store:** adjusts ordering based on lightweight
    search history.
-   **Ranking Engine:** calculates relevance and selects the Top 5.
-   **LRU Cache:** avoids repeating work for valid repeated requests.
-   **Frontend and Metrics Dashboard:** demonstrate identical search
    behaviour and measurable differences between the algorithms.

The mandatory implementation should prioritise correctness, fair
comparison, and transparent measurement. Debouncing, typo tolerance, and
external product navigation are deliberately deferred until the core
system is complete and benchmarked.
