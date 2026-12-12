import React from 'react';
import { Sparkles, ListOrdered, Link2, AlertCircle, Sliders, CheckCircle2, Info } from 'lucide-react';
import type { ParameterSuggestion, SearchCandidate, SearchResponse } from '../types/search';

interface SuggestionPanelProps {
  response: SearchResponse | null;
  engineLabel: string;
  isSmart: boolean;
  query: string;
  activeIndex?: number;
  listboxId: string;
  onSelectCandidate: (candidate: SearchCandidate) => void;
  onSelectParameter: (param: ParameterSuggestion, category: string) => void;
  onApplyTypoQuery: (correctedText: string) => void;
  dropdownOpen?: boolean;
}

/**
 * Renders clearly separated suggestion groups:
 * 1. Exact-prefix matches (Linear alphabetical vs Smart ranked with explanation)
 * 2. Strict numeric-prefix parameter completions vs Flexible alternatives (inventory verified)
 * 3. Typo fallback ("Did you mean?") when exact results are insufficient
 * 4. Related products from weighted relationship graph (strictly outside exact-prefix list)
 */
export const SuggestionPanel: React.FC<SuggestionPanelProps> = ({
  response,
  engineLabel,
  isSmart,
  query,
  activeIndex = -1,
  listboxId,
  onSelectCandidate,
  onSelectParameter,
  onApplyTypoQuery,
  dropdownOpen = true,
}) => {
  if (!query.trim()) {
    return (
      <div className="empty-state">
        <p className="empty-title">Start typing to compare exact-prefix retrieval</p>
        <p className="empty-sub">
          Try multi-word phrases (<code>wireless h</code>), brand names (<code>sony</code>), typos (
          <code>wirelesz</code>), or budget intent (<code>best laptop under 8</code>).
        </p>
      </div>
    );
  }

  if (!response) {
    return (
      <div className="empty-state">
        <p className="empty-sub">Querying {engineLabel}…</p>
      </div>
    );
  }

  const hasExact = response.suggestions.length > 0;
  const hasStrictParams = response.parameterSuggestions.length > 0;
  const hasFlexParams = response.flexibleParameterSuggestions.length > 0;
  const hasTypos = response.typoSuggestions.length > 0;
  const hasRelated = response.relatedSuggestions.length > 0;

  return (
    <div className="suggestion-panel" data-testid={`results-${response.engine.toLowerCase()}`}>
      <div className={`engine-note ${isSmart ? 'note-smart' : 'note-linear'}`}>
        {isSmart ? <Sparkles size={14} /> : <ListOrdered size={14} />}
        <span>{response.rankingNote}</span>
      </div>

      {/* Section 1: Intent-aware Dynamic Parameter Completions (Strict vs Flexible strictly separated) */}
      {isSmart && response.detectedIntent && (hasStrictParams || hasFlexParams) && (
        <section className="result-section param-section" aria-label="Dynamic Budget Completions">
          <div className="section-header">
            <Sliders size={14} />
            <h4>
              Intent Detected: {response.detectedIntent.category} · {response.detectedIntent.parameter}{' '}
              {response.detectedIntent.operator} "{response.detectedIntent.numericPrefix}"
            </h4>
          </div>

          {hasStrictParams && (
            <div className="param-group" data-testid="strict-param-group">
              <div className="param-group-label">Strict Numeric-Prefix Completions</div>
              <div className="param-chips">
                {response.parameterSuggestions.map((p) => (
                  <button
                    key={`strict-${p.numericValueInr}`}
                    type="button"
                    className="param-chip param-chip-strict"
                    onClick={() => onSelectParameter(p, response.detectedIntent!.category)}
                    title={p.reason}
                  >
                    <span className="param-chip-main">{p.completedQuery}</span>
                    <span className="param-chip-sub">
                      {p.displayValue} ·{' '}
                      {p.inventoryConfirmed ? (
                        <span className="inv-ok">
                          <CheckCircle2 size={11} /> {p.matchingProductCount} items
                        </span>
                      ) : (
                        <span className="inv-none">No catalogue inventory</span>
                      )}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {hasFlexParams && (
            <div className="param-group" data-testid="flexible-param-group">
              <div className="param-group-label">
                Flexible Budget Alternatives (Non-Prefix — Visually Separated)
              </div>
              <div className="param-chips">
                {response.flexibleParameterSuggestions.map((p) => (
                  <button
                    key={`flex-${p.numericValueInr}`}
                    type="button"
                    className="param-chip param-chip-flex"
                    onClick={() => onSelectParameter(p, response.detectedIntent!.category)}
                    title={p.reason}
                  >
                    <span className="param-chip-main">{p.completedQuery}</span>
                    <span className="param-chip-sub">
                      {p.displayValue} · {p.matchingProductCount} items
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Section 2: Exact-Prefix Matches */}
      {dropdownOpen && (
        <section className="result-section" aria-label="Exact-Prefix Matches">
          <div className="section-header">
            <h4>
              Exact-Prefix Matches ({response.suggestions.length} shown of{' '}
              {response.metrics.candidateCount} matched)
            </h4>
            <span className={`source-badge ${isSmart ? 'badge-smart' : 'badge-linear'}`}>
              {isSmart ? 'Trie + Smart Ranked' : 'Linear Dictionary Order'}
            </span>
          </div>

          {hasExact ? (
            <ul id={listboxId} role="listbox" className="candidate-list">
              {response.suggestions.map((item, index) => {
                const isActive = index === activeIndex;
                return (
                  <li
                    key={`${response.engine}-${item.termId}-${index}`}
                    id={`${listboxId}-option-${index}`}
                    role="option"
                    aria-selected={isActive}
                    className={`candidate-item ${isActive ? 'active' : ''}`}
                    onClick={() => onSelectCandidate(item)}
                  >
                    <div className="candidate-main">
                      <div className="candidate-title-row">
                        <span className="candidate-rank">#{index + 1}</span>
                        <span className="candidate-text">{item.text}</span>
                        <span className="term-type-pill">{item.termType}</span>
                      </div>
                      <div className="candidate-meta">
                        <span>{item.brand}</span>
                        <span>·</span>
                        <span>{item.category}</span>
                        <span>·</span>
                        <span className="price-tag">₹{item.priceInr.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="candidate-explanation">
                        <Info size={12} />
                        <span>{item.explanation}</span>
                      </div>
                    </div>
                    {isSmart && item.scoreBreakdown && (
                      <div className="score-box" title="Configurable tuning score (not a probability)">
                        <div className="score-total">{item.score.toFixed(3)}</div>
                        <div className="score-mini">
                          P:{item.scoreBreakdown.prefixRelevance.toFixed(2)} G:
                          {item.scoreBreakdown.graphContext.toFixed(2)} U:
                          {item.scoreBreakdown.userPreference.toFixed(2)} F:
                          {item.scoreBreakdown.globalPopularity.toFixed(2)}
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="no-exact-box">
              No exact-prefix matches found for <code>"{response.normalizedQuery}"</code>.
            </div>
          )}
        </section>
      )}

      {/* Section 3: Separate Typo Corrections ("Did you mean?") */}
      {isSmart && hasTypos && (
        <section className="result-section typo-section" data-testid="typo-section">
          <div className="section-header">
            <AlertCircle size={14} />
            <h4>Did you mean? (Edit-Distance Typo Fallback)</h4>
          </div>
          <div className="typo-list">
            {response.typoSuggestions.map((t) => (
              <button
                key={`typo-${t.termId}`}
                type="button"
                className="typo-chip"
                onClick={() => onApplyTypoQuery(t.text)}
              >
                <span>{t.text}</span>
                <span className="edit-dist-badge">edit dist {t.editDistance}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Section 4: Separate Related Products (Product Relationship Graph) */}
      {isSmart && hasRelated && (
        <section className="result-section related-section" data-testid="related-section">
          <div className="section-header">
            <Link2 size={14} />
            <h4>Related Products (Graph Recommendations — Not Exact Prefix)</h4>
          </div>
          <div className="related-grid">
            {response.relatedSuggestions.map((rel) => (
              <button
                key={`rel-${rel.productId}`}
                type="button"
                className="related-card"
                onClick={() => onSelectCandidate(rel)}
              >
                <div className="related-title">{rel.productName}</div>
                <div className="related-meta">
                  {rel.brand} · {rel.category} · ₹{rel.priceInr.toLocaleString('en-IN')}
                </div>
                <div className="related-reason">{rel.explanation}</div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
