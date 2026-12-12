package com.searchsmart.service.intelligence;

import com.searchsmart.config.SearchSmartProperties;
import com.searchsmart.data.SearchDataStore;
import com.searchsmart.dto.SearchCandidate;
import com.searchsmart.model.Product;
import com.searchsmart.model.SearchTerm;
import com.searchsmart.model.SuggestionSource;
import jakarta.annotation.PostConstruct;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;
import java.util.Set;

/**
 * Edit-distance typo correction fallback (Feature 10).
 *
 * Performance design:
 * - Pre-buckets dictionary terms by leading character once at startup so typo lookup
 *   checks ~1/20th of the dictionary first without allocating substrings.
 * - Only runs when exact-prefix results fall below the configured threshold and query
 *   length >= 3. Returned strictly in a separate "Did you mean?" section.
 */
@Service
public class TypoCorrectionService {

    private record TypoMatch(SearchTerm term, int distance, double popularity) {
    }

    private final SearchDataStore dataStore;
    private final ActivityStatsService activityStatsService;
    private final SearchSmartProperties properties;
    private volatile Map<Character, List<SearchTerm>> termsByFirstChar = Map.of();

    public TypoCorrectionService(
            SearchDataStore dataStore,
            ActivityStatsService activityStatsService,
            SearchSmartProperties properties
    ) {
        this.dataStore = dataStore;
        this.activityStatsService = activityStatsService;
        this.properties = properties;
    }

    @PostConstruct
    public void buildFirstCharBucketsOnce() {
        List<SearchTerm> dict = dataStore.getDictionary();
        if (dict.isEmpty()) {
            return;
        }
        Map<Character, List<SearchTerm>> buckets = new HashMap<>(64);
        for (int i = 0; i < dict.size(); i++) {
            SearchTerm term = dict.get(i);
            String norm = term.normalizedText();
            if (!norm.isEmpty()) {
                buckets.computeIfAbsent(norm.charAt(0), k -> new ArrayList<>()).add(term);
            }
        }
        Map<Character, List<SearchTerm>> immutable = new HashMap<>(buckets.size() * 2);
        buckets.forEach((k, v) -> immutable.put(k, List.copyOf(v)));
        this.termsByFirstChar = Collections.unmodifiableMap(immutable);
    }

    public boolean shouldTrigger(String normalizedQuery, int exactCount) {
        String trimmed = normalizedQuery == null ? "" : normalizedQuery.trim();
        return trimmed.length() >= 3 && exactCount < properties.getTypo().getTriggerThreshold();
    }

    public List<SearchCandidate> findTypoSuggestions(String normalizedQuery, Set<Integer> excludeProductIds) {
        String query = normalizedQuery == null ? "" : normalizedQuery.trim();
        if (query.length() < 3) {
            return List.of();
        }
        if (termsByFirstChar.isEmpty() && !dataStore.getDictionary().isEmpty()) {
            buildFirstCharBucketsOnce();
        }

        int maxDist = properties.getTypo().getMaxEditDistance();
        int maxSuggestions = properties.getTypo().getMaxSuggestions();

        Comparator<TypoMatch> comparator = Comparator
                .comparingInt(TypoMatch::distance)
                .thenComparing(Comparator.comparingDouble(TypoMatch::popularity).reversed())
                .thenComparing(m -> m.term().normalizedText());

        PriorityQueue<TypoMatch> best = new PriorityQueue<>(comparator);
        int qLen = query.length();
        int[] prevBuf = new int[qLen + maxDist + 3];
        int[] currBuf = new int[qLen + maxDist + 3];

        // 1. Primary fast bucket: same leading character (~15-20x smaller than full scan)
        List<SearchTerm> primaryBucket = termsByFirstChar.getOrDefault(query.charAt(0), List.of());
        scanBucket(primaryBucket, query, qLen, maxDist, prevBuf, currBuf, best);

        // 2. Secondary bucket if first letter was mistyped/transposed and primary had too few hits
        if (best.size() < maxSuggestions && qLen >= 2 && query.charAt(1) != query.charAt(0)) {
            List<SearchTerm> secondaryBucket = termsByFirstChar.getOrDefault(query.charAt(1), List.of());
            scanBucket(secondaryBucket, query, qLen, maxDist, prevBuf, currBuf, best);
        }

        if (best.isEmpty()) {
            return List.of();
        }

        Set<Integer> seenProducts = new HashSet<>(excludeProductIds);
        List<SearchCandidate> results = new ArrayList<>(maxSuggestions);
        while (!best.isEmpty() && results.size() < maxSuggestions) {
            TypoMatch m = best.poll();
            if (!seenProducts.add(m.term().productId())) {
                continue;
            }
            Product product = dataStore.getProduct(m.term().productId());
            double confidence = Math.max(0.1, 1.0 - (m.distance() * 0.30));
            results.add(new SearchCandidate(
                    m.term().id(),
                    m.term().text(),
                    m.term().normalizedText(),
                    m.term().productId(),
                    product != null ? product.name() : m.term().text(),
                    product != null ? product.brand() : "Unknown",
                    product != null ? product.category() : "General",
                    product != null ? product.priceInr() : 0,
                    m.term().type(),
                    SuggestionSource.TYPO_CORRECTION,
                    Math.round(confidence * 1000.0) / 1000.0,
                    null,
                    "Typo fallback (edit distance " + m.distance() + ")",
                    m.distance()
            ));
        }
        return List.copyOf(results);
    }

    private void scanBucket(
            List<SearchTerm> bucket,
            String query,
            int qLen,
            int maxDist,
            int[] prevBuf,
            int[] currBuf,
            PriorityQueue<TypoMatch> best
    ) {
        for (int i = 0; i < bucket.size(); i++) {
            SearchTerm term = bucket.get(i);
            String candidate = term.normalizedText();
            int cLen = candidate.length();
            if (cLen < qLen - maxDist || candidate.startsWith(query)) {
                continue;
            }

            int dist;
            if (Math.abs(cLen - qLen) <= maxDist) {
                dist = boundedLevenshteinPrefix(query, qLen, candidate, cLen, maxDist, prevBuf, currBuf);
            } else {
                // Compare against prefix slice of length qLen and qLen+1 with zero substring allocation
                dist = boundedLevenshteinPrefix(query, qLen, candidate, qLen, maxDist, prevBuf, currBuf);
                if (dist > 1 && cLen > qLen) {
                    int dPlus = boundedLevenshteinPrefix(query, qLen, candidate, qLen + 1, maxDist, prevBuf, currBuf);
                    if (dPlus < dist) {
                        dist = dPlus;
                    }
                }
            }

            if (dist >= 1 && dist <= maxDist) {
                double pop = activityStatsService.getNormalizedPopularity(term.id());
                best.offer(new TypoMatch(term, dist, pop));
            }
        }
    }

    /**
     * Zero-allocation bounded Levenshtein Edit Distance over prefix [0, lenB) of string b.
     */
    private static int boundedLevenshteinPrefix(
            String a,
            int lenA,
            String b,
            int lenB,
            int maxDist,
            int[] prev,
            int[] curr
    ) {
        if (Math.abs(lenA - lenB) > maxDist) {
            return maxDist + 1;
        }
        for (int j = 0; j <= lenB; j++) {
            prev[j] = j;
        }
        for (int i = 1; i <= lenA; i++) {
            curr[0] = i;
            int rowMin = i;
            char ca = a.charAt(i - 1);
            for (int j = 1; j <= lenB; j++) {
                int cost = (ca == b.charAt(j - 1)) ? 0 : 1;
                int val = Math.min(
                        Math.min(curr[j - 1] + 1, prev[j] + 1),
                        prev[j - 1] + cost
                );
                curr[j] = val;
                if (val < rowMin) {
                    rowMin = val;
                }
            }
            if (rowMin > maxDist) {
                return maxDist + 1;
            }
            int[] tmp = prev;
            prev = curr;
            curr = tmp;
        }
        return prev[lenB];
    }

    /**
     * Standalone bounded Levenshtein helper retained for direct unit testing.
     */
    public static int boundedLevenshtein(String a, String b, int maxDist) {
        int lenB = b.length();
        return boundedLevenshteinPrefix(a, a.length(), b, lenB, maxDist, new int[lenB + 1], new int[lenB + 1]);
    }
}
